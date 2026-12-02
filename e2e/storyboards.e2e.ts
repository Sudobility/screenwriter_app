import { expect, test, type Page } from "@playwright/test";

/**
 * Shots, beats and storyboards. Under the e2e fixtures (AI_FIXTURE=1) the TEXT actions are deterministic — breaking a
 * scene into shots, assigning a scene to a beat — while image generation needs a real provider, so this exercises the
 * fixture-safe parts: insert shots (they appear in the script and in the storyboard section), create a beat and let
 * the AI assign the scene to it, then see that beat's scenes on the beats page.
 */
const newEmail = () => `e2e-sb-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
const synced = (page: Page) => expect(page.getByTestId("sync-status")).toHaveAttribute("data-state", "synced");

async function login(page: Page) {
  await page.goto("/en/login");
  await page.getByLabel("Dev login (email, no password)").fill(newEmail());
  await page.getByLabel("Password", { exact: true }).fill("x");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Projects", level: 1 })).toBeVisible();
}
async function createDoc(page: Page, title: string) {
  await page.getByLabel("New project name").fill("Storyboard project");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByRole("heading", { name: "Documents" }).first()).toBeVisible();
  await page.getByLabel("Title", { exact: true }).fill(title);
  await page.getByRole("button", { name: "Create document" }).click();
  await expect(page).toHaveURL(/\/d\/doc_/);
  await expect(page.getByTestId("script-editor")).toBeVisible();
  await synced(page);
}
async function seedScene(page: Page) {
  await page.evaluate(() => {
    const s = (window as any).__fadewright.session;
    const starter = s.model.elements()[0].id as string;
    s.execute([{ id: "element.setStyle", params: { elements: [starter], style: "st_scene_heading" } }], { kind: "local-command" });
    const range = { anchor: { elementId: starter, offset: 0 }, head: { elementId: starter, offset: 0 } };
    s.execute([{ id: "text.replaceRange", params: { range, text: "INT. OFFICE - DAY" } }], { kind: "local-command" });
    for (const [style, text] of [
      ["st_action", "Charlotte sets a photograph on the desk."],
      ["st_character", "CHARLOTTE"],
      ["st_dialogue", "You think his wife is cheating on him."],
    ] as const) {
      s.execute([{ id: "element.insert", params: { style, text } }], { kind: "local-command" });
    }
  });
  await synced(page);
}

test("break a scene into shots, assign it to a beat, and see the beat's scenes", async ({ page }) => {
  await login(page);
  await createDoc(page, "Boarded");
  await seedScene(page);

  // Put the caret in the scene, then break it into shots from the AI panel.
  await page.locator(".wui-el", { hasText: "Charlotte sets a photograph" }).click();
  await page.getByTestId("ai-button").click();
  await page.getByTestId("ai-action-insert-shots").click();
  await page.getByTestId("ai-insert-shots-run").click();
  // First AI use asks for consent; accepting lets the queued call go ahead.
  await expect(page.getByTestId("ai-consent")).toBeVisible();
  await page.getByTestId("ai-consent-accept").click();
  await expect(page.getByTestId("ai-insert-shots-result")).toBeVisible();

  // The fixture inserts two SHOT headings; they appear in the script.
  await expect(page.locator(".wui-el", { hasText: "WIDE - THE SCENE" })).toBeVisible();
  await synced(page);

  // Add a beat from the Beats rail (its board fills the main pane), then let the AI assign the scene to it.
  await page.getByTestId("ai-button").click(); // close the panel
  await page.getByTestId("rail-beats").click();
  await expect(page.getByTestId("beats-board")).toBeVisible(); // the board replaces the script editor
  await page.getByTestId("beats-add-rail").click();
  await page.getByTestId("beat-name-input").press("Enter"); // commit the default beat name (leaves it expanded)
  await expect(page.getByTestId("beat-group")).toHaveCount(1);

  // Back to the script to put the caret in the scene, then AI-assign it to the beat.
  await page.getByTestId("rail-scenes").click();
  await expect(page.getByTestId("script-editor")).toBeVisible();
  await page.locator(".wui-el", { hasText: "Charlotte sets a photograph" }).click();
  await page.getByTestId("ai-button").click();
  await page.getByTestId("ai-action-assign-beat").click();
  await page.getByTestId("ai-assign-beat-run").click();
  await expect(page.getByTestId("ai-assign-beat-result")).toBeVisible();

  // Back in the Beats rail, the beat (still expanded) shows its one assigned scene.
  await page.getByTestId("ai-button").click();
  await page.getByTestId("rail-beats").click();
  await expect(page.getByTestId("beat-scene-row")).toHaveCount(1);
  await expect(page.getByTestId("beat-scene-row")).toContainText("INT. OFFICE - DAY");
});
