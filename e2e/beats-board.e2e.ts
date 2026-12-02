import { expect, test, type Page } from "@playwright/test";

/**
 * Beats board: dragging from one beat's RIGHT (out) port onto another beat creates a directed dependency
 * link (a curved arrow), the drag de-dupes, and a selected link is removed with the toolbar trash button.
 */
const newEmail = () => `e2e-bb-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
const synced = (page: Page) => expect(page.getByTestId("sync-status")).toHaveAttribute("data-state", "synced");

async function login(page: Page) {
  await page.goto("/en/login");
  await page.getByLabel("Dev login (email, no password)").fill(newEmail());
  await page.getByLabel("Password", { exact: true }).fill("x");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Projects", level: 1 })).toBeVisible();
}
async function createDoc(page: Page, title: string) {
  await page.getByLabel("New project name").fill("Board project");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByRole("heading", { name: "Documents" }).first()).toBeVisible();
  await page.getByLabel("Title", { exact: true }).fill(title);
  await page.getByRole("button", { name: "Create document" }).click();
  await expect(page).toHaveURL(/\/d\/doc_/);
  await expect(page.getByTestId("script-editor")).toBeVisible();
  await synced(page);
}
async function seedTwoBeats(page: Page) {
  await page.evaluate(() => {
    const s = (window as any).__fadewright.session;
    s.execute([{ id: "beat.create", params: { title: "Setup", board: { x: 60, y: 120, w: 184, h: 96, z: 1 } } }], { kind: "local-command" });
    s.execute([{ id: "beat.create", params: { title: "Payoff", board: { x: 460, y: 120, w: 184, h: 96, z: 1 } } }], { kind: "local-command" });
  });
  await synced(page);
}

/** Drag from an element's center-ish point to another, as a real pointer drag (so setPointerCapture engages). */
async function dragPortToNode(page: Page, fromSel: string, toSel: string) {
  const from = await page.getByTestId(fromSel).first().boundingBox();
  const to = await page.getByTestId(toSel).nth(1).boundingBox();
  if (!from || !to) throw new Error("missing boxes");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();
}

test("drag a dependency between two beats, dedupe, then delete it", async ({ page }) => {
  await login(page);
  await createDoc(page, "Board");
  await seedTwoBeats(page);

  await page.getByTestId("rail-beats").click();
  await expect(page.getByTestId("beats-board")).toBeVisible();
  await expect(page.getByTestId("beat-node")).toHaveCount(2);

  // Drag Setup's right port onto Payoff → one dependency arrow appears live.
  await dragPortToNode(page, "beat-port-out", "beat-node");
  await expect(page.getByTestId("beat-link")).toHaveCount(1);

  // Dragging the same direction again must NOT create a duplicate.
  await dragPortToNode(page, "beat-port-out", "beat-node");
  await expect(page.getByTestId("beat-link")).toHaveCount(1);

  // Select the link by clicking the midpoint of the two ports (a point on the curve), then delete via the
  // toolbar. (Clicking the thin SVG path element directly is unreliable in Playwright, so use a raw click.)
  const p1 = await page.getByTestId("beat-port-out").first().boundingBox();
  const p2 = await page.getByTestId("beat-port-in").nth(1).boundingBox();
  if (!p1 || !p2) throw new Error("missing port boxes");
  await page.mouse.click((p1.x + p1.width / 2 + p2.x + p2.width / 2) / 2, (p1.y + p1.height / 2 + p2.y + p2.height / 2) / 2);
  await expect(page.getByTestId("beat-link-delete")).toBeEnabled();
  await page.getByTestId("beat-link-delete").click();
  await expect(page.getByTestId("beat-link")).toHaveCount(0);
});
