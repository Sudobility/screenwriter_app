import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ScreenwriterClientProvider } from "@sudobility/screenwriter_client";
import { ScreenwriterProvider } from "@sudobility/screenwriter_lib";
import { SEOHead, SEOHeadProvider } from "@sudobility/seo_lib";
import {
  App,
  AppConfigProvider,
  AuthProvider,
  SignInProvider,
  CreditPaywallProvider,
  HostServicesProvider,
  type AppConfig,
  type HostServices,
} from "./shell";
import { seoHeadConfig } from "./seoHead";
import { AppLocalizationProvider } from "./app/LocalizationAdapter";
import { ErrorBoundary } from "./app/ErrorBoundary";
import { ScreenwriterUiHost } from "./config/screenwriterUi";
import { WritingUiHost } from "./config/writingUi";
import { createServices } from "./services";
import {
  API_URL,
  SHOW_ENTITIES,
  REVENUECAT_API_KEY,
  DEV_AUTH,
  APP_NAME,
  APP_DOMAIN,
  COMPANY_NAME,
  SUPPORT_EMAIL,
} from "./config";
import "./i18n";
import "./index.css";
// The script editor's and page view's styles and the Courier Prime faces ship with @sudobility/writing_ui (the
// web side of its `ScriptEditor` / `PageView` platform pairs). A file path, because the package's `exports`
// has no CSS entry.
import "../node_modules/@sudobility/writing_ui/src/platform/styles/editor.css";

const services = createServices();
// One QueryClient for the whole app: the client library's hooks read it from context.
const queryClient = new QueryClient();

// The shell derives the UI lib's host config from this app's build-time env and injects it (see AppConfig).
const appConfig: AppConfig = {
  apiUrl: API_URL,
  showEntities: SHOW_ENTITIES,
  devAuth: DEV_AUTH,
  revenueCatApiKey: REVENUECAT_API_KEY,
  appName: APP_NAME,
  appDomain: APP_DOMAIN,
  companyName: COMPANY_NAME,
  supportEmail: SUPPORT_EMAIL,
};

// Live service objects the UI needs but the shell owns (built in services.ts).
const hostServices: HostServices = {
  getAuthToken: () => services.auth.getToken(),
  consumablesApiClient: services.consumablesApiClient,
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ScreenwriterClientProvider client={services.screenwriter.client}>
          <ScreenwriterProvider screenwriter={services.screenwriter}>
            {/* Inject the UI lib's host config (brand/legal strings, RevenueCat key) from this shell's env. */}
            <AppConfigProvider config={appConfig}>
            {/* Inject the live service objects the UI needs (auth token getter, consumables client). */}
            <HostServicesProvider services={hostServices}>
            {/* Injects the react-i18next-backed Localizer that @sudobility/screenwriter_ui reads. Mounted ABOVE the
                context providers below because SignInProvider/CreditPaywallProvider call useLocalization. */}
            <AppLocalizationProvider>
            {/* The app shell owns the auth backend (Firebase + dev); the UI's AuthProvider subscribes to it. */}
            <AuthProvider auth={services.auth}>
              {/* The one sign-in modal, opened over whatever page needs an account (see App.tsx / CLAUDE.md). */}
              <SignInProvider>
                {/* The one out-of-credits paywall, opened by useAiActions when a
                    job is refused for want of credits. */}
                <CreditPaywallProvider>
                  <BrowserRouter>
                    {/* One root-level SEOHead emits the per-route <link rel="canonical"> + meta that
                        scripts/prerender.mjs waits for; pages may still render their own SEOHead to override. */}
                    <SEOHeadProvider config={seoHeadConfig}>
                      <SEOHead title={seoHeadConfig.appName} description={seoHeadConfig.appName} />
                      {/* Host services of @sudobility/writing_ui (icons, links, navigation): once, inside the
                          router and i18n. */}
                      <WritingUiHost>
                        {/* Host services of @sudobility/screenwriter_ui (the editor's controls, panels,
                            catalog and AI sections): once, beside the writing_ui host. */}
                        <ScreenwriterUiHost>
                          <App />
                        </ScreenwriterUiHost>
                      </WritingUiHost>
                    </SEOHeadProvider>
                  </BrowserRouter>
                </CreditPaywallProvider>
              </SignInProvider>
            </AuthProvider>
            </AppLocalizationProvider>
            </HostServicesProvider>
            </AppConfigProvider>
          </ScreenwriterProvider>
        </ScreenwriterClientProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
