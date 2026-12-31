import type { AuthUser } from "@sudobility/screenwriter_lib";

/**
 * The auth surface the UI consumes, injected by the app shell (which implements it with Firebase + the dev
 * bypass — see the app's `src/auth/backend.ts`). Kept here so {@link AuthProvider}/`useAuth` and the app's backend
 * agree on one contract without the UI importing the app or Firebase. Matches music_app's `AuthBackend` shape plus
 * `devSignIn`; sign-in calls resolve to the resulting `AuthUser` so the lib's `AuthPort.signIn` can return it.
 */
export interface AuthBackend {
  observe(cb: (user: AuthUser | null) => void): () => void;
  getToken(forceRefresh?: boolean): Promise<string | null>;
  signInEmail(email: string, password: string): Promise<AuthUser>;
  signUpEmail(email: string, password: string): Promise<AuthUser>;
  /** Sends the provider's password-reset link to `email`. */
  sendPasswordReset(email: string): Promise<void>;
  signInGoogle(): Promise<AuthUser>;
  devSignIn(email: string): Promise<AuthUser>;
  signOut(): Promise<void>;
  /** Whether Google sign-in is offered at all. Static for the process lifetime. */
  readonly hasGoogle: boolean;
  /** Whether email/password sign-in, sign-up and reset are offered. */
  readonly hasEmailPassword: boolean;
  /** Whether the dev email-only bypass is offered. Static for the process lifetime. */
  readonly hasDevAuth: boolean;
}
