import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LanguageSelect } from "~/components/LanguageSelect";
import { StageRail } from "~/components/StageRail";
import { TreeView } from "~/components/TreeView";
import { Dashboard } from "~/components/Dashboard";
import type { Snapshot } from "~/client";
import { buildOrder, buildSession, buildSnapshot, buildStage } from "../test-utils";
import { detectLocale, setLocale, translateStatus, useT } from ".";
import { messages } from "./messages";

let mockSnapshot: Snapshot = buildSnapshot();

vi.mock("~/client", async () => ({
  ...(await vi.importActual<object>("~/client")),
  useSuspenseSnapshot: () => ({ data: mockSnapshot }),
}));

vi.mock("@tanstack/react-router", async () => ({
  ...(await vi.importActual<object>("@tanstack/react-router")),
  useNavigate: () => vi.fn(),
  Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));

function StatusText({ status }: { status: string }) {
  return <p>{translateStatus(useT(), status)}</p>;
}

function blocked(): never {
  throw new DOMException("blocked", "SecurityError");
}

function placeholders(text: string): string[] {
  return (text.match(/\{\w+\}/g) ?? []).toSorted();
}

afterEach(() => {
  act(() => setLocale("en"));
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("i18n", () => {
  it("prefers the saved locale, then the browser language, then English", () => {
    expect(detectLocale("en", "zh-CN")).toBe("en");
    expect(detectLocale("zh", "en-US")).toBe("zh");
    expect(detectLocale(null, "zh-TW")).toBe("zh");
    expect(detectLocale(null, "fr-FR")).toBe("en");
    expect(detectLocale("unknown", "en-US")).toBe("en");
  });

  it("switches rendered text and remembers the choice", async () => {
    render(
      <>
        <LanguageSelect />
        <StageRail stages={[buildStage()]} />
      </>,
    );
    expect(screen.getByText("Stage 1")).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Language" }), "中文");

    expect(screen.getByText("阶段 1")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "语言" })).toHaveValue("zh");
    expect(document.documentElement.lang).toBe("zh-CN");

    // A reload starts from a fresh module and must pick up the saved choice.
    vi.resetModules();
    await import(".");
    expect(document.documentElement.lang).toBe("zh-CN");
  });

  it("translates known statuses and shows unknown ones as-is", () => {
    act(() => setLocale("zh"));
    render(
      <>
        <StatusText status="running" />
        <StatusText status="mystery" />
      </>,
    );
    expect(screen.getByText("运行中")).toBeInTheDocument();
    expect(screen.getByText("mystery")).toBeInTheDocument();
  });

  it("translates every stage status the backend sends", () => {
    // Mirrors StageLifecycleStatus in internal/state/state.go.
    const statuses = [
      "pending",
      "dispatching",
      "running",
      "merging",
      "review",
      "completed",
      "failed",
      "skipped",
      "cancelled",
    ];
    for (const status of statuses) {
      expect(messages.zh).toHaveProperty([`status.${status}`]);
    }
  });

  it("still loads and switches when localStorage is blocked", async () => {
    vi.spyOn(console, "warn").mockReturnValue();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);

    vi.resetModules();
    await expect(import(".")).resolves.toBeDefined();

    render(<StageRail stages={[buildStage()]} />);
    act(() => setLocale("zh"));
    expect(screen.getByText("阶段 1")).toBeInTheDocument();
  });

  it("translates placeholder names in the tree and dashboard", () => {
    act(() => setLocale("zh"));
    mockSnapshot = buildSnapshot({
      active: [buildSession({ remote_host: undefined })],
      orders: [buildOrder({ stages: [buildStage(), buildStage({ task_key: "stage" })] })],
    });

    const { container } = render(<TreeView />);
    const names = [...container.querySelectorAll(".tree-node-name")].map((el) => el.textContent);
    expect(names).toContain("阶段");
    expect(names).toContain("stage");

    render(<Dashboard />);
    expect(screen.getByText("本地")).toBeInTheDocument();
  });

  it("uses the same placeholders in every language", () => {
    for (const [key, text] of Object.entries(messages.en)) {
      const translated = messages.zh[key as keyof typeof messages.zh];
      expect(placeholders(translated), key).toEqual(placeholders(text));
    }
  });
});
