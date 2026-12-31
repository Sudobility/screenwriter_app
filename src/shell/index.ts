// The web app's own shell: routing, pages, auth, contexts and browser glue (print, breadcrumbs, RevenueCat
// paywall). The editor's components are NOT here: they come from `@sudobility/screenwriter_ui` (one library
// for web and React Native) and `@sudobility/writing_ui`.

// Localization seam — the consuming app injects a `Localizer` (e.g. react-i18next backed).
export {
  LocalizationProvider,
  useLocalization,
  type Localizer,
  type LocalizeOptions,
} from "./localization/localization";

// UI utilities (presentation/browser-coupled; depend on writing_ui/printing/building_blocks + lib logic).
export * from "./util/print-item";
export * from "./util/breadcrumbs";
export * from "./util/mcp-config";

// Injected host config (the app shell derives these from VITE_* env and provides them).
export { AppConfigProvider, useAppConfig, type AppConfig } from "./config/app-config";
export { HostServicesProvider, useHostServices, type HostServices } from "./config/host-services";

// Auth: the contract the app shell implements, plus the UI's own auth context.
export type { AuthBackend } from "./auth/auth-backend";
export { AuthProvider, useAuth, type AuthContextValue } from "./contexts/AuthContext";
export { SignInProvider, useSignIn, type SignInContextValue } from "./contexts/SignInContext";

// Credits / AI-paywall feature.
export {
  CreditPaywallProvider,
  useCreditPaywall,
  type CreditPaywallContextValue,
} from "./features/credits/CreditPaywall";
export { CreditBadge } from "./features/credits/CreditBadge";
export { useCreditStore, type UseCreditStoreOptions } from "./features/credits/useCreditStore";

// The whole routed app (LanguageValidator + <Routes> + layout shell). The host mounts this under its providers.
export { App } from "./App";

// Supported-language set used by routing; the host shell also reads it for i18n init + SEO.
export { SUPPORTED_LANGUAGES, isLanguageSupported, type SupportedLanguage } from "./config/languages";

// Editor adapter: turns a lib DocumentSession into writing_core's ScriptEditorHost.
export { sessionToHost } from "./adapter/session-host";

// Shared hooks.
export { useLang } from "./hooks/useLang";
export { useLoginHandlers } from "./hooks/useLoginHandlers";
