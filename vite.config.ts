import { existsSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const p = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));
const stub = (name: string) => p(`./src/stubs/${name}.ts`);

// The co-developed sibling repos (screenwriter_lib/client/types, writing_core) are ALSO published
// to npm (package.json dependencies). Locally they are checked out next to this repo, so each alias
// below points Vite at the sibling's live source — but ONLY when that sibling is actually present.
// In a single-repo clone (e.g. Cloudflare Pages), the ../sibling dirs are absent, the alias is dropped,
// and the import falls through to the published package in node_modules instead. Keep this list in sync
// with tsconfig.json `paths` (tsc already falls back to node_modules when a path target is missing).
// yjs/lib0 MUST be a single copy: locally they are pinned to writing_core's copy; without the sibling
// they resolve from node_modules (writing_core's transitive dep) and `resolve.dedupe` keeps one copy.
const siblingAlias = (name: string, rel: string) =>
  existsSync(p(rel)) ? [{ find: new RegExp(`^@sudobility/${name}$`), replacement: p(rel) }] : [];
const writingCoreNm = p("../writing_core/node_modules");
const hasWritingCore = existsSync(writingCoreNm);

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      ...siblingAlias("screenwriter_lib", "../screenwriter_lib/src/index.ts"),
      ...siblingAlias("screenwriter_client", "../screenwriter_client/src/index.ts"),
      ...siblingAlias("screenwriter_types", "../screenwriter_types/src/index.ts"),
      // writing_core's heavy layout/font engine lives behind a subpath so the root barrel stays light (see
      // writing_core/src/engine.ts). writing_ui's lazy layout-engine imports it; alias it to source too (the
      // exact-match `siblingAlias` regex above does not cover subpaths), falling through to the published package
      // in a single-repo clone.
      ...(existsSync(p("../writing_core/src/engine.ts"))
        ? [{ find: /^@sudobility\/writing_core\/engine$/, replacement: p("../writing_core/src/engine.ts") }]
        : []),
      ...siblingAlias("writing_core", "../writing_core/src/index.ts"),
      ...(hasWritingCore
        ? [
            { find: /^yjs$/, replacement: p("../writing_core/node_modules/yjs/dist/yjs.mjs") },
            { find: /^lib0\/(.*)$/, replacement: p("../writing_core/node_modules/lib0/") + "$1" },
          ]
        : []),
      // building_blocks' optional peer deps this app doesn't install for real (the sudobility "stubs system" —
      // see ~/projects/music_app's vite.config.ts/CLAUDE.md for the precedent).
      { find: /^@sudobility\/subscription-components$/, replacement: stub("subscription-components") },
      { find: /^@sudobility\/devops-components$/, replacement: stub("devops-components") },
      { find: /^@sudobility\/subscription_lib$/, replacement: stub("subscription_lib") },
    ],
    dedupe: [
      "yjs",
      "lib0",
      "react",
      "react-dom",
      // react-router's Router context must be ONE copy: main.tsx mounts <BrowserRouter> and the shell's App calls
      // useRoutes().
      "react-router",
      "react-router-dom",
      "@tanstack/react-query",
      "zustand",
      // building_blocks is bun-linked (a symlink) in local dev; without these
      // its own imports resolve into the sibling's node_modules (a 2nd copy).
      "@sudobility/building_blocks",
      "@sudobility/components",
      "@sudobility/screenwriter_ui",
      // @sudobility/writing_ui and @sudobility/screenwriter_ui are consumed as built packages (node_modules;
      // dev-sync them from the siblings). ONE copy of each: their host contexts and writing_ui's per-host
      // selection store must be shared by the app and by screenwriter_ui's components.
      "@sudobility/writing_ui",
      "@sudobility/ui",
      // resolve the app's one copy
      "@sudobility/mcp_pages",
      "@sudobility/di_web",
      "@sudobility/di",
      "@sudobility/types",
    ],
  },
  build: {
    // The app's own code is small; its weight is writing_core's layout engine + ~10 MB of generated font/layout
    // tables. The editor route is already code-split (lazy `EditorPage`, src/shell/App.tsx) and the engine
    // itself sits behind writing_ui's dynamic `import('./layout-engine')` → the `@sudobility/writing_core/engine`
    // subpath. That alone is NOT enough: the engine still leaked into the initial bundle because writing_core's
    // `commands/locking.ts` statically imported `layoutDocument` (now fixed — it goes through a runtime hook,
    // layout/engine-hook.ts) AND because Rollup, treating the pure re-export library as side-effectful, would not
    // drop the engine modules the giant root barrel re-exports. The treeshake override below is what lets Rollup
    // move all ~10 MB into the lazy `layout-engine` async chunk; Vite then keeps it out of index.html's
    // modulepreload set, so first paint downloads ~1.9 MB, not ~12 MB.
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      treeshake: {
        // writing_core is a pure re-export + lookup-table library (a huge root barrel of the model, commands,
        // schema, layout engine and generated font tables, with no import-time side effects). Mark it
        // side-effect-free so Rollup can tree-shake the engine + font tables out of the eager graph — the app's
        // eager code pulls only light symbols (ids, model, commands) from the barrel; the tables are reached only
        // via the lazy editor route. EXCEPTION: layout/layout-document.ts must stay side-effectful so its top-level
        // `provideLayoutEngine(layoutDocument)` self-registration (into layout/engine-hook.ts, which the sync
        // `page.lock` command calls) is NOT dropped as dead code. That module is still reached only lazily, so the
        // exception does not pull the tables back into the initial bundle. Match local source (../writing_core/src)
        // AND the published package (node_modules/.../dist) so the Cloudflare single-repo build behaves identically.
        moduleSideEffects: (id) =>
          /[\\/]writing_core[\\/](src|dist)[\\/]layout[\\/]layout-document\.(ts|js)$/.test(id) ||
          !/[\\/]writing_core[\\/](src|dist)[\\/]/.test(id),
      },
      // No manualChunks: once the engine is tree-shaken out of the eager graph, Rollup naturally isolates it into a
      // single lazy `layout-engine` chunk. Forcing a `font-tables` manualChunk here actually REGRESSES this —
      // Rollup co-locates eagerly-shared writing_core modules (units/hash/schema/text) into the named chunk,
      // dragging the whole 10 MB back into the initial bundle.
      output: { manualChunks: undefined },
    },
  },
  server: {
    port: 5143,
    strictPort: true,
    fs: { allow: [p("."), p(".."), p("../writing_core")] },
  },
  optimizeDeps: { exclude: ["yjs", "lib0"] },
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.{ts,tsx}"],
    testTimeout: 30000,
    hookTimeout: 30000,
    // Node/Vitest ESM interop for the sudobility UI packages (matches music_app's own vitest config).
    server: {
      deps: {
        // writing_ui (and the @sudobility/ui it is built on) too: inlined, its imports of writing_core / yjs go
        // through the aliases above, so the tests run ONE writing_core and ONE Yjs.
        inline: [/@sudobility\/(building_blocks|components|auth-components|design|writing_ui|screenwriter_ui|ui)/],
      },
    },
  },
});
