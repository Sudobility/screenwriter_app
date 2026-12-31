import { createContext, useContext, type ReactNode } from "react";
import type { ConsumablesApiClient } from "@sudobility/consumables_client";

/**
 * Host service instances the UI needs but the app shell owns (built in the app's `services.ts` composition
 * root). Injected via {@link HostServicesProvider}; the UI never imports the app's `services.ts`. Config values
 * (brand strings, keys) go through {@link AppConfig} instead — this is only for live service objects.
 */
export interface HostServices {
  /** Resolves the current auth bearer token (for the UI's own authed `fetch`es), or null when signed out. */
  getAuthToken(): Promise<string | null>;
  /** The configured consumables API client (admin credit-coupon operations on the dashboard). */
  consumablesApiClient: ConsumablesApiClient;
}

const HostServicesContext = createContext<HostServices | null>(null);

export function HostServicesProvider({ services, children }: { services: HostServices; children: ReactNode }) {
  return <HostServicesContext.Provider value={services}>{children}</HostServicesContext.Provider>;
}

export function useHostServices(): HostServices {
  const ctx = useContext(HostServicesContext);
  if (!ctx) throw new Error("useHostServices must be used inside HostServicesProvider");
  return ctx;
}
