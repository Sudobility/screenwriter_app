import { useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { LocalizationProvider, type Localizer } from "@sudobility/screenwriter_ui";
import { translatedArray } from "../util/i18n-array";

/**
 * Adapts the app's react-i18next instance to the i18n-free `Localizer` seam that
 * `@sudobility/screenwriter_ui` pages translate through (see that package's `useLocalization`). This is the
 * ONLY place react-i18next meets the UI library; the library itself never imports i18next.
 *
 * Mounted in `main.tsx` above `<App/>`, so every (migrated) screenwriter_ui page can call `useLocalization()`.
 */
export function AppLocalizationProvider({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const localizer: Localizer = useMemo(
    () => ({
      // react-i18next's `t` already accepts every form the Localizer declares — t(key), t(key, default),
      // t(key, options), t(key, default, options) — so forward the arguments through unchanged.
      t: ((key: string, a?: unknown, b?: unknown) =>
        (t as unknown as (...args: unknown[]) => unknown)(key, a, b) as string) as Localizer["t"],
      tArray: (key) => translatedArray(t, key),
      language: i18n.language,
    }),
    [t, i18n.language],
  );
  return <LocalizationProvider localizer={localizer}>{children}</LocalizationProvider>;
}
