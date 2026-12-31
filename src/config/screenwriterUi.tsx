/**
 * The one place this app plugs into `@sudobility/screenwriter_ui` (the editor's toolbar controls, panels,
 * catalog and AI sections, one source for web and React Native): the app's heroicons, links with the language
 * prefix and React Router navigation. Mounted once in `main.tsx`, inside the router and the i18n provider.
 *
 * Texts: see `useScreenwriterUiTexts` below. Toasts: this app has no info service, so `notify` is left out.
 */
import { useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowDownTrayIcon,
  BoltIcon,
  BookOpenIcon,
  BuildingOffice2Icon,
  CalendarDaysIcon,
  CameraIcon,
  ChatBubbleLeftRightIcon,
  CheckIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  ClockIcon,
  CogIcon,
  Cog6ToothIcon,
  CubeIcon,
  DocumentTextIcon,
  EnvelopeIcon,
  EyeSlashIcon,
  FilmIcon,
  FireIcon,
  HomeIcon,
  KeyIcon,
  ListBulletIcon,
  MagnifyingGlassIcon,
  MapPinIcon,
  MusicalNoteIcon,
  PaintBrushIcon,
  PencilSquareIcon,
  PlusIcon,
  PrinterIcon,
  RectangleGroupIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SpeakerWaveIcon,
  Squares2X2Icon,
  SwatchIcon,
  TagIcon,
  TicketIcon,
  TrashIcon,
  TruckIcon,
  UserPlusIcon,
  UsersIcon,
  ViewColumnsIcon,
  WalletIcon,
  WrenchIcon,
  WrenchScrewdriverIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import {
  ScreenwriterUiProvider,
  type IconComponent,
  type ScreenwriterIconName,
  type ScreenwriterTextsOverride,
} from "@sudobility/screenwriter_ui";
import { isLanguageSupported } from "../shell";

const ICONS: Record<ScreenwriterIconName, IconComponent> = {
  arrowDownTray: ArrowDownTrayIcon,
  bolt: BoltIcon,
  bookOpen: BookOpenIcon,
  buildingOffice2: BuildingOffice2Icon,
  calendarDays: CalendarDaysIcon,
  camera: CameraIcon,
  chatBubbleLeftRight: ChatBubbleLeftRightIcon,
  check: CheckIcon,
  checkCircle: CheckCircleIcon,
  chevronDown: ChevronDownIcon,
  chevronLeft: ChevronLeftIcon,
  chevronRight: ChevronRightIcon,
  chevronUp: ChevronUpIcon,
  clock: ClockIcon,
  cog: CogIcon,
  cog6Tooth: Cog6ToothIcon,
  cube: CubeIcon,
  documentText: DocumentTextIcon,
  envelope: EnvelopeIcon,
  eyeSlash: EyeSlashIcon,
  film: FilmIcon,
  fire: FireIcon,
  home: HomeIcon,
  key: KeyIcon,
  listBullet: ListBulletIcon,
  magnifyingGlass: MagnifyingGlassIcon,
  mapPin: MapPinIcon,
  musicalNote: MusicalNoteIcon,
  paintBrush: PaintBrushIcon,
  pencilSquare: PencilSquareIcon,
  plus: PlusIcon,
  printer: PrinterIcon,
  rectangleGroup: RectangleGroupIcon,
  shieldCheck: ShieldCheckIcon,
  sparkles: SparklesIcon,
  speakerWave: SpeakerWaveIcon,
  squares2X2: Squares2X2Icon,
  swatch: SwatchIcon,
  tag: TagIcon,
  ticket: TicketIcon,
  trash: TrashIcon,
  truck: TruckIcon,
  userPlus: UserPlusIcon,
  users: UsersIcon,
  viewColumns: ViewColumnsIcon,
  wallet: WalletIcon,
  wrench: WrenchIcon,
  wrenchScrewdriver: WrenchScrewdriverIcon,
  xMark: XMarkIcon,
};

/**
 * The library's texts in the current language. The editor chrome is not localized in this app:
 * `public/locales/en/app.json` has keys for one of the library's texts only (`panelFrame.close`, the app's
 * `common.closeDialog`). Every other group stays on the library's English defaults (asserted in
 * `tests/screenwriter-ui-host.test.tsx`). Map a group here when its keys exist; never invent keys for it.
 */
function useScreenwriterUiTexts(): ScreenwriterTextsOverride {
  const { t, i18n } = useTranslation();
  // `i18n.language` re-maps the texts when the language changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => ({ panelFrame: { close: t("common.closeDialog") } }), [t, i18n.language]);
}

export function ScreenwriterUiHost({ children }: { children: ReactNode }) {
  const texts = useScreenwriterUiTexts();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { i18n } = useTranslation();
  // The language is the first path segment (`/:lang/...`); this host sits above the routes, so it reads the
  // location instead of the `:lang` param.
  const segment = pathname.split("/")[1] ?? "";
  const lang = isLanguageSupported(segment) ? segment : isLanguageSupported(i18n.language) ? i18n.language : "en";
  const href = useMemo(() => (path: string) => `/${lang}${path}`, [lang]);
  return (
    <ScreenwriterUiProvider texts={texts} icons={ICONS} href={href} navigate={path => navigate(href(path))}>
      {children}
    </ScreenwriterUiProvider>
  );
}
