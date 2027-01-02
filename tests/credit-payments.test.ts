import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { isPaymentsConfigured, paymentPlatform, resetPaymentsForTests, usesNativeIap } from "@sudobility/payments";
import { configureCreditPayments, createCreditAdapter, hasCreditUser } from "@sudobility/consumables_pages";

describe("credit payments wiring (web)", () => {
  beforeEach(() => resetPaymentsForTests());

  it("is RevenueCat Web Billing, configured by the web key alone", () => {
    expect(paymentPlatform()).toBe("web");
    expect(usesNativeIap()).toBe(false);
    configureCreditPayments({ keys: { web: "rcb_web", ios: "appl_x", android: "goog_x", windows: "rcb_win" } });
    expect(isPaymentsConfigured()).toBe(true);
    expect(hasCreditUser()).toBe(false);
    expect(typeof createCreditAdapter().purchase).toBe("function");
  });

  it("sells nothing without a key (a fresh clone)", () => {
    configureCreditPayments({ keys: { web: undefined } });
    expect(isPaymentsConfigured()).toBe(false);
    configureCreditPayments({ keys: { web: "", ios: "appl_x" } });
    expect(isPaymentsConfigured()).toBe(false);
  });

  it("is what services.ts calls, with no store named", () => {
    const source = readFileSync(resolve(process.cwd(), "src/services.ts"), "utf8");
    expect(source).toContain("configureCreditPayments({ keys: { web: REVENUECAT_API_KEY } })");
    expect(source).toContain("adapter: createCreditAdapter()");
    expect(source).not.toMatch(/Consumables(Web|RN)Adapter/);
  });
});
