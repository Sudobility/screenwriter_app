import { createContext, useContext, type ReactNode } from "react";

/**
 * Host configuration the UI needs but cannot read itself. The app shell derives these from its build-time
 * environment (Vite `VITE_*`) and injects them via {@link AppConfigProvider}; screenwriter_ui never touches
 * `import.meta.env`. Brand/legal strings and the public RevenueCat key live here; Firebase config and the dev-auth
 * flag stay in the app (they feed the auth backend, which also stays in the app).
 */
export interface AppConfig {
  /** Screenwriter API base URL (used by the MCP config snippet shown on the Keys page). */
  apiUrl: string;
  /** Whether the workspace switcher and workspace/member/invitation dashboard pages are shown. */
  showEntities: boolean;
  /** Whether the dev email-only auth bypass is enabled (gates dev-only editor affordances). */
  devAuth: boolean;
  /** RevenueCat Web public key (sandbox or live, chosen by the shell); undefined disables the paywall. */
  revenueCatApiKey: string | undefined;
  /** Product brand name, e.g. "ViaInk". */
  appName: string;
  /** Product domain, e.g. "viaink.app". */
  appDomain: string;
  /** Legal/company name shown in the footer. */
  companyName: string;
  /** Support contact address. */
  supportEmail: string;
}

const AppConfigContext = createContext<AppConfig | null>(null);

export function AppConfigProvider({ config, children }: { config: AppConfig; children: ReactNode }) {
  return <AppConfigContext.Provider value={config}>{children}</AppConfigContext.Provider>;
}

export function useAppConfig(): AppConfig {
  const ctx = useContext(AppConfigContext);
  if (!ctx) throw new Error("useAppConfig must be used inside AppConfigProvider");
  return ctx;
}
