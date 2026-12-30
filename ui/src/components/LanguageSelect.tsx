import { LOCALES, setLocale, useLocale, useT } from "~/i18n";
import type { Locale } from "~/i18n";

export function LanguageSelect() {
  const locale = useLocale();
  const t = useT();

  return (
    <label className="sidebar-language">
      <span className="footer-label">{t("language.label")}</span>
      <select value={locale} onChange={(e) => setLocale(e.target.value as Locale)}>
        {LOCALES.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
