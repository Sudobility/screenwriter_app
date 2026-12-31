/**
 * The one place this app plugs into `@sudobility/writing_ui` (the scene navigator, index cards and element
 * style picker that `@sudobility/screenwriter_ui` renders): the app's icons, links with the language prefix
 * and React Router navigation. Mounted once in `main.tsx`, inside the router and the i18n provider.
 *
 * Texts: the editor chrome is not localized in this app yet. `public/locales/en/app.json` has no key for any
 * of the library's text groups (`scenes`, `navigator`, `cards`, `stylePicker`), so all of them stay on the
 * library's English defaults; map them in `useWritingUiTexts` when the keys exist. Toasts: this app has no
 * info service, so `notify` is left out (the library shows none today).
 */
import { useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowTopRightOnSquareIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  EllipsisHorizontalIcon,
  PlusIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { isLanguageSupported } from "../shell";
import {
  WritingUiProvider,
  type IconComponent,
  type WritingIconName,
  type WritingTextsOverride,
} from "@sudobility/writing_ui";

const ICONS: Record<WritingIconName, IconComponent> = {
  check: CheckIcon,
  close: XMarkIcon,
  add: PlusIcon,
  more: EllipsisHorizontalIcon,
  open: ArrowTopRightOnSquareIcon,
  moveUp: ChevronUpIcon,
  moveDown: ChevronDownIcon,
  moveEarlier: ChevronLeftIcon,
  moveLater: ChevronRightIcon,
};

/** The library's texts in the current language: none mapped yet (see the note at the top of this file). */
function useWritingUiTexts(): WritingTextsOverride {
  const { i18n } = useTranslation();
  // `i18n.language` re-maps the texts when the language changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => ({}), [i18n.language]);
}

export function WritingUiHost({ children }: { children: ReactNode }) {
  const texts = useWritingUiTexts();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { i18n } = useTranslation();
  // The language is the first path segment (`/:lang/...`); this host sits above the routes, so it reads the
  // location instead of the `:lang` param.
  const segment = pathname.split("/")[1] ?? "";
  const lang = isLanguageSupported(segment) ? segment : isLanguageSupported(i18n.language) ? i18n.language : "en";
  const href = useMemo(() => (path: string) => `/${lang}${path}`, [lang]);
  return (
    <WritingUiProvider texts={texts} icons={ICONS} href={href} navigate={path => navigate(href(path))}>
      {children}
    </WritingUiProvider>
  );
}
