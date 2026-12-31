/**
 * Approval page for AI assistants connecting over MCP. The API sends the browser here
 * (`/oauth/authorize?request_id=`) when an MCP client asks to act for a user. The page body and its calls to the
 * API come from `@sudobility/mcp_pages`; this file supplies the app's auth state and its sign-in modal.
 *
 * The route sits outside the `/:lang` prefix on purpose (see App.tsx): the API redirects to one fixed URL. It is
 * not wrapped in `RequireSignIn` either — it must render signed out, and signing in happens in the `LoginModal`
 * over this page (`useSignIn`), so the `request_id` in the URL is never lost.
 */
import { useSearchParams } from "react-router-dom";
import { McpAuthorizePage } from "@sudobility/mcp_pages";
import { useAppConfig } from "../config/app-config";
import { useHostServices } from "../config/host-services";
import { useAuth } from "../contexts/AuthContext";
import { useSignIn } from "../contexts/SignInContext";

export function OAuthAuthorizePage() {
  const [params] = useSearchParams();
  const { apiUrl, appName } = useAppConfig();
  const { getAuthToken } = useHostServices();
  const { user, loading, signOut } = useAuth();
  const { openSignIn } = useSignIn();

  return (
    <McpAuthorizePage
      apiUrl={apiUrl}
      requestId={params.get("request_id")}
      productName={appName}
      isSignedIn={!!user}
      isAuthLoading={loading}
      userEmail={user?.email ?? null}
      getToken={() => getAuthToken()}
      onSignIn={() => openSignIn()}
      onSwitchAccount={() => void signOut()}
      className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-12 dark:bg-neutral-950"
    />
  );
}
