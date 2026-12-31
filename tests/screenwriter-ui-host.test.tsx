import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, useLocation } from "react-router-dom";
import i18n from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import {
  DEFAULT_SCREENWRITER_TEXTS,
  DualDialogueToggle,
  IconButton,
  PanelFrame,
  TitlePagePanel,
  useIcon,
  useNavigation,
  useTexts,
  type ScreenwriterTexts,
} from "@sudobility/screenwriter_ui";
import { ScreenwriterUiHost } from "../src/config/screenwriterUi";
import { createMemoryHost } from "./memory-host";
import en from "../public/locales/en/app.json";

const make = async (resources: typeof en) => {
  const instance = i18n.createInstance();
  await instance.use(initReactI18next).init({ lng: "en", resources: { en: { app: resources } }, defaultNS: "app", ns: ["app"] });
  return instance;
};
const english = await make(en);
// The same catalogue with the one mapped key reworded, to prove the mapping is live (in English the app's word
// and the library's default are both "Close").
const reworded = await make({ ...en, common: { ...en.common, closeDialog: "Shut" } });

/** The library texts this app has an i18n key for: `group.key` → the app's key. Everything else is English. */
const MAPPED: Record<string, string> = { "panelFrame.close": "common.closeDialog" };

let seen: ScreenwriterTexts | null = null;
function Probe() {
  seen = useTexts();
  const nav = useNavigation();
  const Sparkles = useIcon("sparkles");
  const { pathname } = useLocation();
  return (
    <div>
      <span data-testid="href">{nav.href("/d/1")}</span>
      <span data-testid="path">{pathname}</span>
      <span data-testid="icon">
        <Sparkles className="h-4 w-4" />
      </span>
      <button type="button" onClick={e => nav.go("/d/2", e)}>
        go
      </button>
    </div>
  );
}

const mount = (ui: React.ReactNode, instance = english, at = "/en/d/1") =>
  render(
    <I18nextProvider i18n={instance}>
      <MemoryRouter initialEntries={[at]}>
        <ScreenwriterUiHost>{ui}</ScreenwriterUiHost>
      </MemoryRouter>
    </I18nextProvider>,
  );

afterEach(cleanup);

describe("ScreenwriterUiHost", () => {
  it("leaves every text on the library's English default except the mapped ones", () => {
    mount(<Probe />, reworded);
    const texts = seen as unknown as Record<string, Record<string, string>>;
    const defaults = DEFAULT_SCREENWRITER_TEXTS as unknown as Record<string, Record<string, string>>;
    const changed: string[] = [];
    for (const group of Object.keys(defaults))
      for (const key of Object.keys(defaults[group]!)) if (texts[group]![key] !== defaults[group]![key]) changed.push(`${group}.${key}`);
    expect(changed).toEqual(Object.keys(MAPPED));
    expect(texts.panelFrame!.close).toBe("Shut");
  });

  it("supplies the app's icons, language-prefixed links and router navigation", () => {
    mount(<Probe />);
    expect(screen.getByTestId("href").textContent).toBe("/en/d/1");
    expect(screen.getByTestId("icon").querySelector("svg")).not.toBeNull();
    fireEvent.click(screen.getByText("go"));
    expect(screen.getByTestId("path").textContent).toBe("/en/d/2");
  });

  it("renders library components through the host", () => {
    const host = createMemoryHost();
    const onClose = vi.fn();
    mount(
      <PanelFrame title="Title page" testId="title-panel" onClose={onClose}>
        <TitlePagePanel host={host} />
        <DualDialogueToggle host={host} />
        <IconButton icon="magnifyingGlass" label="Find" onClick={() => {}} testId="find-button" />
      </PanelFrame>,
    );
    expect(screen.getByTestId("title-panel")).toBeTruthy();
    // A named icon resolves to the app's heroicon (an svg), not the library's fallback glyph.
    expect(screen.getByTestId("find-button").querySelector("svg")).not.toBeNull();
    expect(screen.getByTestId("panel-close").getAttribute("aria-label")).toBe("Close");
    expect(screen.getByTestId("dual-toggle")).toBeTruthy();
    fireEvent.click(screen.getByTestId("panel-close"));
    expect(onClose).toHaveBeenCalled();
  });
});
