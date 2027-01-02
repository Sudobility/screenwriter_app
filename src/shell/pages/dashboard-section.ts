/**
 * The dashboard's sections, and the one a link can open.
 *
 * The dashboard is one page (`/:lang/projects`) whose sections are local state, so a section has no
 * address of its own. `?section=<id>` opens the dashboard on that section: it is how the Windows app
 * sends a buyer to the credit store (`/:lang/projects?section=credits`), since React Native cannot run
 * the web checkout itself.
 */
export const DASHBOARD_SECTIONS = [
  "projects",
  "entities",
  "members",
  "invitations",
  "credits",
  "history",
  "redeem",
  "manage-coupons",
  "api-keys",
] as const;

export type DashboardSection = (typeof DASHBOARD_SECTIONS)[number];

/** The query parameter naming the section to open. */
export const DASHBOARD_SECTION_PARAM = "section";

/**
 * The section a link asks for, or null when it asks for none (or for one that does not exist): the
 * dashboard then opens where it always has, on the projects.
 */
export function dashboardSectionFromSearch(
  search: string | URLSearchParams,
): DashboardSection | null {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  const wanted = params.get(DASHBOARD_SECTION_PARAM);
  return DASHBOARD_SECTIONS.find((section) => section === wanted) ?? null;
}
