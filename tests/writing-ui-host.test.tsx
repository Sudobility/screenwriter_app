import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, useLocation } from "react-router-dom";
import i18n from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import {
  DEFAULT_WRITING_TEXTS,
  IndexCards,
  Navigator,
  useIcon,
  useNavigation,
  useTexts,
  type WritingTexts,
} from "@sudobility/writing_ui";
import { WritingUiHost } from "../src/config/writingUi";
import { createMemoryHost } from "./memory-host";
import en from "../public/locales/en/app.json";

const instance = i18n.createInstance();
await instance.use(initReactI18next).init({ lng: "en", resources: { en: { app: en } }, defaultNS: "app", ns: ["app"] });

/**
 * The text groups of the library this app has i18n keys for. None today: the editor chrome is English only in
 * `public/locales/en/app.json`. When a group gets keys, map it in `src/config/writingUi.tsx` and list it here;
 * the test below then requires a non-default value from the host for it.
 */
const GROUPS_WITH_APP_I18N: (keyof WritingTexts)[] = [];

let seen: WritingTexts | null = null;
function Probe() {
  seen = useTexts();
  const nav = useNavigation();
  const More = useIcon("more");
  const { pathname } = useLocation();
  return (
    <div>
      <span data-testid="href">{nav.href("/scripts")}</span>
      <span data-testid="path">{pathname}</span>
      <span data-testid="icon">
        <More className="h-4 w-4" />
      </span>
      <button type="button" onClick={e => nav.go("/scripts", e)}>
        go
      </button>
    </div>
  );
}

const mount = (ui: React.ReactNode, at = "/en/documents/1") =>
  render(
    <I18nextProvider i18n={instance}>
      <MemoryRouter initialEntries={[at]}>
        <WritingUiHost>{ui}</WritingUiHost>
      </MemoryRouter>
    </I18nextProvider>,
  );

afterEach(cleanup);

describe("WritingUiHost", () => {
  it("passes a non-default text for every group that has app i18n, and the defaults for the others", () => {
    mount(<Probe />);
    const texts = seen!;
    for (const group of Object.keys(DEFAULT_WRITING_TEXTS) as (keyof WritingTexts)[]) {
      const mapped = Object.keys(texts[group]).some(
        key => (texts[group] as Record<string, string>)[key] !== (DEFAULT_WRITING_TEXTS[group] as Record<string, string>)[key],
      );
      expect([group, mapped]).toEqual([group, GROUPS_WITH_APP_I18N.includes(group)]);
    }
  });

  it("the locale file has no key for the library's texts (so nothing can be mapped yet)", () => {
    const flat = JSON.stringify(en);
    for (const text of ["Add card", "Cards across", "Omit scene", "Restore scene", "No scenes yet", "Add synopsis"]) {
      expect(flat.includes(text)).toBe(false);
    }
  });

  it("prefixes links with the language of the path, navigates with React Router and draws the app's icons", () => {
    mount(<Probe />, "/en/documents/1");
    expect(screen.getByTestId("href").textContent).toBe("/en/scripts");
    // the app's heroicon (an svg), not the library's text glyph
    expect(screen.getByTestId("icon").querySelector("svg")).toBeTruthy();
    fireEvent.click(screen.getByText("go"));
    expect(screen.getByTestId("path").textContent).toBe("/en/scripts");
  });

  it("renders the library's components through the host", () => {
    const host = createMemoryHost({
      seed: [
        { style: "st_scene_heading", text: "int. lab - day" },
        { style: "st_action", text: "Dust." },
      ],
    });
    mount(
      <>
        <Navigator host={host} />
        <IndexCards host={host} onOpenScene={() => {}} />
      </>,
    );
    expect(screen.getByTestId("nav-heading").textContent).toBe("int. lab - day");
    expect(screen.getByTestId("card-heading").textContent).toBe("int. lab - day");
    expect(screen.getByText("Add card")).toBeTruthy();
    host.dispose();
  });
});
