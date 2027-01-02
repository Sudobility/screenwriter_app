/**
 * `/:lang/checkout`: where the Windows app sends a buyer
 * (`/<lang>/checkout?kind=credits&workspace=<id>&package=<id>&offering=<id>`, built by `@sudobility/payments`).
 *
 * ViaInk has no page for the store alone: it is the "Credits" section of the dashboard, so the buyer goes on
 * to `/:lang/projects?section=credits` with the request kept in the query. The dashboard is gated in place
 * (`RequireSignIn`: the sign-in modal over the page, same URL), so a signed-out buyer signs in and is on the
 * store; it then makes the named workspace the current one and marks the package (`UserDashboardPage`).
 * Nothing is bought by arriving.
 */
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { CheckoutRoute } from "@sudobility/consumables_pages";
import { DASHBOARD_SECTION_PARAM } from "./dashboard-section";

/** The credit store's path after the language. */
export const CREDIT_STORE_PATH = `projects?${DASHBOARD_SECTION_PARAM}=credits`;

export function CheckoutPage() {
  const location = useLocation();
  const navigate = useNavigate();
  // The route's own language, so a URL that is no request still lands on this language's home.
  const { lang } = useParams<{ lang: string }>();
  return (
    <CheckoutRoute
      location={location}
      creditsPath={CREDIT_STORE_PATH}
      language={lang}
      navigate={(path) => navigate(path, { replace: true })}
    />
  );
}
