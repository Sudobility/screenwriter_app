import { createTailwindPreset } from "@sudobility/design";

/** @type {import('tailwindcss').Config} */
export default {
  presets: [createTailwindPreset()],
  // Tailwind purges classes it can't see referenced in source — the sudobility UI packages' own compiled output
  // must be scanned too, or their classes get dropped from the build (music_app's own tailwind.config.js does the
  // same for the packages it consumes).
  content: [
    "./index.html",
    "./src/**/*.{ts,tsx}",
    // screenwriter_ui (editor panels, toolbar, catalog, AI) is consumed as a built package: scan its output.
    "./node_modules/@sudobility/screenwriter_ui/dist/**/*.js",
    "./node_modules/@sudobility/components/**/*.{js,jsx,ts,tsx}",
    "./node_modules/@sudobility/building_blocks/dist/**/*.{js,jsx}",
    "./node_modules/@sudobility/design/**/*.{js,jsx,ts,tsx}",
    "./node_modules/@sudobility/auth-components/**/*.{js,jsx,ts,tsx}",
    // MCP approval page + connect panel (rendered by screenwriter_ui).
    "./node_modules/@sudobility/mcp_pages/dist/**/*.js",
    // Scene navigator, index cards, style picker, script editor and page view, compiled output.
    "./node_modules/@sudobility/writing_ui/dist/**/*.js",
  ],
  darkMode: "class",
  theme: { extend: {} },
  plugins: [],
};
