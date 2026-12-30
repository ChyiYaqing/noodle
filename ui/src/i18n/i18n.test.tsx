import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LanguageSelect } from "~/components/LanguageSelect";
import { StageRail } from "~/components/StageRail";
import { buildStage } from "../test-utils";
import { detectLocale, setLocale, translateStatus, useT } from ".";
import { messages } from "./messages";

function StatusText({ status }: { status: string }) {
  return <p>{translateStatus(useT(), status)}</p>;
}

function placeholders(text: string): string[] {
  return (text.match(/\{\w+\}/g) ?? []).toSorted();
}

afterEach(() => {
  act(() => setLocale("en"));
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

  it("uses the same placeholders in every language", () => {
    for (const [key, text] of Object.entries(messages.en)) {
      const translated = messages.zh[key as keyof typeof messages.zh];
      expect(placeholders(translated), key).toEqual(placeholders(text));
    }
  });
});
