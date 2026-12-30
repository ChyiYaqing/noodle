import { useSyncExternalStore } from "react";
import { messages } from "./messages";
import type { MessageKey } from "./messages";

export type { MessageKey } from "./messages";
export type Locale = keyof typeof messages;
export type Translate = (key: MessageKey, params?: Record<string, string | number>) => string;

export const LOCALES: { value: Locale; label: string }[] = [
  { value: "en", label: "English" },
  { value: "zh", label: "中文" },
];

const STORAGE_KEY = "noodle.locale";
const HTML_LANG: Record<Locale, string> = { en: "en", zh: "zh-CN" };

function createTranslate(locale: Locale): Translate {
  return (key, params = {}) =>
    messages[locale][key].replaceAll(/\{(\w+)\}/g, (_, name: string) => String(params[name]));
}

// One stable function per locale: its identity changes only with the locale.
const translators: Record<Locale, Translate> = {
  en: createTranslate("en"),
  zh: createTranslate("zh"),
};

/** The saved choice wins; otherwise follow the browser language. */
export function detectLocale(saved: string | null, browserLanguage: string): Locale {
  if (saved === "en" || saved === "zh") {
    return saved;
  }
  return browserLanguage.toLowerCase().startsWith("zh") ? "zh" : "en";
}

// Browsers can block localStorage, and writes fail when it is full. The language
// then applies only to the current page.
function readSavedLocale(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveLocale(locale: Locale) {
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch (error) {
    console.warn("language choice not saved", error);
  }
}

let currentLocale = detectLocale(readSavedLocale(), navigator.language);
document.documentElement.lang = HTML_LANG[currentLocale];

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(locale: Locale) {
  currentLocale = locale;
  saveLocale(locale);
  document.documentElement.lang = HTML_LANG[locale];
  for (const listener of listeners) {
    listener();
  }
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribe, getLocale);
}

export function useT(): Translate {
  return translators[useLocale()];
}

/** Translate a backend status, showing unknown values as-is. */
export function translateStatus(t: Translate, status: string): string {
  const key = `status.${status.toLowerCase()}`;
  return key in messages.en ? t(key as MessageKey) : status;
}
