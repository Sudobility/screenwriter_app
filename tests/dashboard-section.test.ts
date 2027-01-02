import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DASHBOARD_SECTIONS,
  dashboardSectionFromSearch,
} from "../src/shell/pages/dashboard-section";

describe("dashboard section links", () => {
  it("opens the credit store from ?section=credits (the Windows app's checkout link)", () => {
    expect(dashboardSectionFromSearch("?section=credits")).toBe("credits");
    expect(dashboardSectionFromSearch(new URLSearchParams("a=1&section=credits"))).toBe("credits");
  });

  it("opens any section by its id", () => {
    for (const section of DASHBOARD_SECTIONS) {
      expect(dashboardSectionFromSearch(`?section=${section}`)).toBe(section);
    }
  });

  it("asks for nothing without the parameter, or with a section that does not exist", () => {
    expect(dashboardSectionFromSearch("")).toBeNull();
    expect(dashboardSectionFromSearch("?settings=1")).toBeNull();
    expect(dashboardSectionFromSearch("?section=")).toBeNull();
    expect(dashboardSectionFromSearch("?section=Credits")).toBeNull();
    expect(dashboardSectionFromSearch("?section=billing")).toBeNull();
  });

  it("is what the dashboard starts from", () => {
    const page = readFileSync(
      resolve(process.cwd(), "src/shell/pages/UserDashboardPage.tsx"),
      "utf8",
    );
    expect(page).toContain("dashboardSectionFromSearch(searchParams)");
    expect(page).toMatch(/useState<Section>\(\s*linkedSection \?\? "projects"/);
  });
});
