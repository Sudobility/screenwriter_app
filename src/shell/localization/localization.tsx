import { createContext, useContext, type ReactNode } from "react";

/**
 * The localization seam for `@sudobility/screenwriter_ui`.
 *
 * This package ships NO i18n dependency (no i18next, no react-i18next). Instead:
 *
 *  - Leaf / highly-reusable components take their strings as explicit props
 *    (a `labels` object or `*Label` props) — the consumer localizes them.
 *  - Larger pages, which reference many strings, call {@link useLocalization}
 *    and translate at render time through an injected {@link Localizer}. The
 *    consuming app supplies the concrete implementation (e.g. one backed by
 *    react-i18next) via {@link LocalizationProvider}.
 *
 * The interface is intentionally a small subset of i18next's `t`, so an app can
 * adapt its existing `t` in a couple of lines without this package ever
 * importing i18next.
 */

/** Interpolation / fallback options — a deliberately small subset of i18next's `TOptions`. */
export interface LocalizeOptions {
  /** Default (fallback) string if the key is missing. */
  defaultValue?: string;
  /** Interpolation values, e.g. `t("greeting", { name })`. */
  [key: string]: unknown;
}

/**
 * A translation function. Mirrors the call forms of `i18next`/`react-i18next`'s `t` this UI uses, so a page's
 * existing `t(...)` calls move here verbatim:
 *  - `t(key)`
 *  - `t(key, defaultValue)` — string fallback
 *  - `t(key, options)` — interpolation values (and/or `defaultValue`)
 *  - `t(key, defaultValue, options)`
 */
export interface Localizer {
  /** Translate `key`, with an interpolation/options object (optionally carrying `defaultValue`). */
  t(key: string, options?: LocalizeOptions): string;
  /** Translate `key`, with a string fallback and optional interpolation values. */
  t(key: string, defaultValue: string, options?: LocalizeOptions): string;
  /**
   * Translate `key` to an array of strings (i18next `returnObjects: true`). Used for lists rendered
   * with `.map`. Implementations should return `[]` (never throw) before resources have loaded.
   */
  tArray(key: string): string[];
  /** Active language code, e.g. `"en"`. */
  language: string;
}

const LocalizationContext = createContext<Localizer | null>(null);

/**
 * Provide the {@link Localizer} that this package's pages translate through.
 * Mount it (in the consuming app) above any screenwriter_ui routes/pages.
 */
export function LocalizationProvider({
  localizer,
  children,
}: {
  localizer: Localizer;
  children: ReactNode;
}) {
  return <LocalizationContext.Provider value={localizer}>{children}</LocalizationContext.Provider>;
}

/**
 * Read the injected {@link Localizer}. Throws if no {@link LocalizationProvider} is mounted — a
 * missing provider is a wiring bug in the host app, not a runtime condition to tolerate.
 */
export function useLocalization(): Localizer {
  const localizer = useContext(LocalizationContext);
  if (!localizer) {
    throw new Error(
      "useLocalization must be used within a <LocalizationProvider>. The host app injects the localizer (see @sudobility/screenwriter_ui).",
    );
  }
  return localizer;
}
