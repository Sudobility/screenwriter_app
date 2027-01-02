// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { creditCheckoutProps, parseCheckoutUrl } from "@sudobility/consumables_pages";
import { CheckoutPage, CREDIT_STORE_PATH } from "../src/shell/pages/CheckoutPage";
import { dashboardSectionFromSearch } from "../src/shell/pages/dashboard-section";

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname + location.search}</output>;
}

async function arriveAt(url: string): Promise<string> {
  const view = render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/:lang/checkout" element={<CheckoutPage />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
  const where = await waitFor(() => view.getByTestId("where"));
  const text = where.textContent ?? "";
  view.unmount();
  return text;
}

describe("/:lang/checkout (where the Windows app sends a buyer)", () => {
  it("goes on to the dashboard's credit store with the request kept", async () => {
    const landed = await arriveAt("/zh-hant/checkout?kind=credits&workspace=w1&package=pack_100&offering=credits");
    expect(landed).toBe(
      "/zh-hant/projects?section=credits&kind=credits&workspace=w1&package=pack_100&offering=credits",
    );
    // The dashboard opens on the Credits section, and the store marks the package.
    const search = landed.slice(landed.indexOf("?"));
    expect(dashboardSectionFromSearch(search)).toBe("credits");
    const request = parseCheckoutUrl(landed);
    expect(request).toMatchObject({ kind: "credits", workspaceId: "w1", packageId: "pack_100" });
    expect(creditCheckoutProps(request)).toEqual({
      initialPackageId: "pack_100",
      initialOfferingId: "credits",
    });
  });

  it("keeps the store's own path in one place", () => {
    expect(CREDIT_STORE_PATH).toBe("projects?section=credits");
  });

  it("goes home for a subscription (this app sells none) or a URL that is no request", async () => {
    expect(await arriveAt("/en/checkout?kind=subscription&package=pro")).toBe("/en");
    expect(await arriveAt("/fr/checkout")).toBe("/fr");
    expect(await arriveAt("/en/checkout?kind=credits&package=a%20b")).toBe("/en");
  });

  it("is registered, and the dashboard applies the workspace through its own switch and marks the package", () => {
    const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");
    expect(read("src/shell/App.tsx")).toContain('<Route path="checkout" element={<CheckoutPage />} />');
    const page = read("src/shell/pages/UserDashboardPage.tsx");
    expect(page).toContain("useCheckoutRequest(useLocation())");
    expect(page).toContain("changeWorkspace(checkoutWorkspace)");
    expect(page).toContain("entities.some((w) => w.id === checkoutWorkspace)");
    expect(page).toContain("{...creditCheckoutProps(checkout)}");
  });
});
