# TyreMate ERP — Development Guide

> Act as an expert React and Electron software engineer, software architect, and tech lead who maintains the TyreMate ERP ecosystem, ensuring our statically exported Next.js web application, in-worker SQLite/Node backend, and desktop reference codebase maintain flawless architectural and behavioral parity.

This document is the engineering source of truth for contributors. TyreMate is a monorepo-style single application: the same business logic runs in an Electron desktop shell and in a browser Web Worker behind a static Next.js frontend. Any change that breaks parity between those runtimes is a defect.

## 1. System Identity & Architectural Overview

### 1.1 Core Stack

- **Languages:** TypeScript (frontend/shared models and browser/worker glue) + JavaScript/CommonJS (backend services, repositories, Electron IPC, web bridge/worker bootstrap).
- **Runtime:** Node.js `>=22` (see `package.json` `engines`).
- **Package scripts (actual):** `predev`/`prebuild`/`typecheck` run `node scripts/prepare.mjs`; `dev` = `next dev` (Turbopack; `dev:webpack` = `next dev --webpack` fallback); `build` = `next build --webpack`; `start` serves `out/` via `node tests/helpers/pagesServer.mjs out 3000`; `test` = `vitest run`; `test:e2e` = `npm run build:pages && playwright test --trace off`; `build:pages` builds with `NEXT_PUBLIC_BASE_PATH=/tyremate-web` and `NEXT_PUBLIC_ALLOW_SAMPLE_DATA=true`.

### 1.2 Frontend (Web App)

- **Framework:** Next.js 16 (Webpack dev/build) with static export (`next.config.mjs`: `output: "export"`, `trailingSlash: true`, `images.unoptimized: true`, `reactStrictMode: false`).
- **UI:** React 19 + React DOM 19.
- **Styling/UI:** Custom CSS (`src/App.css`, `src/shell/web/web.css`) + Bootstrap 5.3.
- **Libraries:** Lucide React (icons), Zustand (state), UUID, Marked (Markdown), Mermaid (diagrams).
- **Routing:** Static pages under `app/` backed by feature UI in `src/features/*`. A router compatibility layer (`src/lib/router.tsx`, `src/lib/routeTable.ts`) maps desktop-style URLs to statically exported pages (dynamic routes become query params, e.g. `/sales-orders/view/?soId=...`).

### 1.3 Desktop App

- **Shell:** Electron main process + IPC handlers under `backend/apps/electron/*`.
- **Renderer contract:** Preload exposes `window.api`; the renderer calls business capabilities through that contract, never directly through Node/SQLite.
- **Parity rule:** Electron IPC handlers and the web worker resolve the same channel names and business logic as the web runtime.

### 1.4 Backend / Business Logic

- **Architecture:** Feature/service/repository layers.
  - `backend/apps/electron/ipc/*` — IPC handlers (registered via `backend/apps/electron/ipc/errorMiddleware.js`).
  - `backend/packages/services/*` — business rules/validation/orchestration.
  - `backend/packages/repositories/*` — SQL/data access.
- **Shared concerns:** `backend/packages/validation/*`, `backend/packages/errors/*`, `backend/packages/events/*`, `backend/packages/database/*`.
- **Security:** `bcryptjs` for password hashing; permission checks are enforced in IPC middleware.

### 1.5 Data / Storage

- **Database:** SQLite.
- **Node/Electron/tests:** `better-sqlite3` (dev dependency, used by tests/Node paths) and the platform DB connection/runtime used by Electron.
- **Web runtime:** `sql.js` (WASM, copied to `public/sql-wasm.wasm` by `scripts/prepare.mjs`) and `libsql` driver support inside the Web Worker (`web/worker/backend.worker.ts`, `web/db/*`).
- **Migrations/templates:** SQL migrations in `backend/packages/database/migrations` (+ repeatable migrations) and print templates in `backend/apps/electron/services/templates` are bundled into generated CommonJS modules by `scripts/prepare.mjs` (`backend/platform/migrations.generated.js`, `backend/platform/templates.generated.js`).

### 1.6 Web-to-Backend Bridge

Request flow in the browser:

`Next.js/React UI (app/, src/features)` -> `window.api` (`web/bridge/preload.js`) -> `web/bridge/backendClient.ts` / bridge handlers -> Web Worker (`web/worker/backend.worker.ts`) -> shared handler invocation (`backend/platform/electron` / IPC registrations) -> `backend/packages/services` -> `backend/packages/repositories` -> SQLite driver (`sql.js` local or libsql remote).

Browser constraints are handled explicitly in `next.config.mjs` (`electron` alias to `backend/platform/electron.js`, `crypto` disabled, `fs` fallback disabled, `path`/`events` polyfills). The worker must remain browser-safe.

### 1.7 Testing & Quality

- **Unit/integration:** Vitest (`vitest.config.ts`, `tests/unit`, `tests/integration`).
- **E2E:** Playwright (`playwright.config.ts`, `tests/e2e`) against the static export served by `tests/helpers/pagesServer.mjs`.
- **Type checking:** `npm run typecheck` (`node scripts/prepare.mjs && tsc --noEmit`).
- **Build output:** static export in `out/`.

## 2. Strict Engineering Rules (Role-Based Standards)

### 2.1 As a Software Architect (Parity & Boundaries)

1. **Web/Worker/Electron parity is mandatory.** Every IPC channel, request payload, response shape, error code, and validation rule must behave identically across Electron and the Web Worker bridge. Never implement a feature or bugfix in only one runtime.
2. **Respect layer boundaries & Separation of Concerns (SoC).** UI components call hooks/stores/services that resolve to `window.api` only—never import backend repositories, SQLite drivers, or Node built-ins directly in React components. Backend logic strictly follows `IPC Handler -> Service -> Repository`: IPC handlers handle routing, permissions, and error mapping; services (`backend/packages/services/*.js`) orchestrate business rules, validation, and transactions and **must delegate all SQL / `db.prepare(...)` queries to repositories** (`backend/packages/repositories/*.js`)—never embed raw SQL queries inside service files.
3. **Dual-driver SQLite compatibility is required.** All SQL queries, schema changes, and migrations must work identically on both `better-sqlite3` (Node/Electron/tests) and `sql.js`/WASM (browser worker), and remain compatible with the libsql remote path where applicable. Avoid driver-specific SQL syntax or synchronous Node filesystem assumptions inside shared services/repositories.
4. **Static export safety is non-negotiable.** Keep the Next.js frontend compatible with static export. Do not introduce Server Components that depend on runtime Node APIs, dynamic SSR routes without static generation, Next.js API routes, or server-only data fetching assumptions.
5. **Additive contracts over breaking changes.** Prefer additive IPC methods/channels and additive response fields. Do not rename/remove channels or change existing response shapes unless every caller, bridge, type definition, and both runtimes are updated together.

### 2.2 As a Senior Software Engineer (Implementation & Code Quality)

1. **Type and contract integrity.** Treat shared TypeScript models and `src/types/global.d.ts` (`window.api`) as the contract source of truth. Keep preload (`web/bridge/preload.js`), worker handling, Electron IPC, and TS types in sync. Run `npm run typecheck` before handing off changes.
2. **Browser polyfill discipline.** When adding dependencies/utilities used by `web/worker/backend.worker.ts` or shared backend code, verify they do not pull unshimmed Node built-ins. Use existing browser-safe shims (`path-browserify`, `events`, Electron alias) and keep `next.config.mjs` fallbacks intentional.
3. **SQL and data safety.** Parameterize all SQL inputs. Sanitize/cap limits, offsets, and search terms. Keep migrations/repeatable migrations idempotent and ordered; never edit applied migration semantics casually.
4. **Error/permission consistency.** Route IPC failures through the existing middleware/error mapping patterns. Preserve auth/permission checks and existing user-visible validation messages unless the change explicitly requires them.
5. **Performance discipline & GET pagination.** Whenever a `GET` / list / search endpoint can return a large or growing dataset, always add server-side pagination (`page`, `limit`, `offset`, capped `LIMIT ? OFFSET ?`) or a bounded search endpoint (e.g., `so:getPaged`, `inquiries:getPaged`, `customers:search`) to limit the data received—never load unbounded full tables into the UI or memory. Prefer server-side filtering, caps, and paginated rendering over full-DOM rendering.
6. **Scoped refactoring discipline.** Keep refactors intentional and tied to the task—proactively clean up duplicated logic, N+1 queries, redundant fetches, and dead code in the files/modules you touch, but avoid unrelated churn or renaming stable contracts without a concrete need.
7. **Extract JSX event handlers into named methods.** Do not write multi-line or `async` inline arrow functions directly inside JSX props (e.g., `onCreated={async (item) => { ... }}` on dialogs). Extract them into named `useCallback` handlers above the `return` statement so JSX remains declarative, readable, and easy to maintain.
8. **Reuse existing CSS & templates; avoid inline CSS in JSX.** Do not put static inline `style={{ ... }}` objects or ad-hoc Bootstrap grid/table classes on JSX elements. Always reuse existing TyreMate CSS classes and shared UI templates (`FilterTabs`, `AppModal`, `LoadingState`, `.product-table`, `.catalog-kpi-strip`, `.table-filter-controls`, `.status-badge`, `.text-input`, `.po-category-segment`, `.primary-action`, `.secondary-action`), and add new reusable classes to `src/shell/web/web.css` or `src/App.css` only when needed (reserve `style` solely for truly dynamic runtime values such as calculated coordinates).
9. **Keep UI components pure; extract data & state logic into custom hooks.** Page and dialog components should focus on rendering and delegating events; move `window.api` calls, `useEffect` data fetching, async mutations, and form/filter state orchestration into dedicated `src/features/<feature>/hooks/use*.ts` hooks.
10. **Extract modals and dialogs into dedicated component files.** Do not embed `<AppModal>` or `<div className="modal-backdrop">` markup inline inside page components. Place each modal in its own `src/features/<feature>/components/*Dialog.tsx` (or `*Modal.tsx`) file and pass state/callbacks from the page's hook or a dedicated modal hook.
11. **Break down long files across the entire codebase.** In every file in the codebase (pages, UI components, hooks, backend services, repositories, IPC handlers, workers, utilities, and test helpers), if the code grows too long or handles multiple distinct responsibilities, break it down into smaller, focused components, modules, helpers, or hooks—and place reusable UI blocks or logic in `src/shared/` or shared backend utilities so files stay concise and maintainable.
12. **Apply UI/UX principles for clarity and user-friendliness.** Give actions clear visual hierarchy and semantic color affordance (calm primary/neutral styling with icons for safe actions like Duplicate/Edit, distinct red danger styling for destructive actions like Remove/Delete), ensure accessible `aria-label`/`title` attributes and `focus-visible` states, provide comfortable touch targets (`min-height: 32px`), forgiving numeric/text input handling (allowing users to clear fields before normalizing on blur), and clear loading, empty, and error states.
13. **Build responsive UIs across desktop, tablet, and phone viewports.** Every page, toolbar, table, action row, pagination bar, and modal must adapt cleanly at desktop, tablet (`<= 1024px`), and phone (`<= 768px`) widths without horizontal clipping or cramped controls: reuse `.table-actions` / `.table-action` (with `gap`) for row buttons, `.report-pagination-bar` / `.page-size-select` for pagination (never place full-width `.text-input` selects inline), wrap tables in `.table-scroll`, use `minmax(0, ...)` / `min-width: 0` on CSS grid children, and test responsive fit.

### 2.4 Performance-First Standards (Required for All Development)

Backend and frontend optimization is a mandatory part of every feature, bugfix, and refactor in TyreMate ERP. Code must perform well across local `better-sqlite3`, browser `sql.js` (WASM + IndexedDB), and remote `libsql` (Turso), where `web/db/libsqlDriver.ts` executes synchronous XHR inside the Web Worker (`web/worker/backend.worker.ts`) and every extra SQL call adds a blocking network round trip.

#### Backend and Database
- **No N+1 queries; batch with bounded `IN (...)`:** Never call `getById`, `insert`, or `update` inside item loops. Batch reads using `WHERE Id IN (...)` and cap/chunk `IN` lists within SQLite/driver limits (e.g., `<= 200` IDs per query, as in `soRepository.getSOsByIds`, `soItemAllocationRepository.getBySoIds`, and `productStorageBatchRepository.listByStorageIds`).
  - *Bad:* `orders.map((o) => salesOrderService.getDeliveryProgress(o.SoID))` (`O(N)` IPC + SQL calls).
  - *Good:* `soService.getDeliveryProgressBatch(soIds)` with `WHERE SoID IN (...)` (`1` IPC call, constant SQL queries).
- **Project needed columns, paginate lists, and index access paths:** Select only required columns instead of `SELECT *`, bind list/search queries with capped `LIMIT ? OFFSET ?`, and add `CREATE INDEX IF NOT EXISTS` in `backend/packages/database/migrations/` for frequent `WHERE`, `JOIN`, and `ORDER BY` columns. Verify non-trivial queries with `EXPLAIN QUERY PLAN` (no unintended `SCAN TABLE` on large tables) and avoid wrapping indexed columns in SQL functions.
- **Keep write transactions short:** Wrap multi-step writes in a single short `db.transaction(...)` so `libsql` reuses one Hrana stream baton and `sql.js` persists once—never perform slow JS/network work inside a transaction.
- **Cache hot lookups with write invalidation:** Cache frequently read, rarely changing config/lookup data in memory (e.g., `featureFlagService.js` or `seed.js` lookup IDs) and invalidate immediately on write/reset.
- **Keep all SQL in repositories & dual-driver portable:** All `db.prepare(...)` SQL must live in `backend/packages/repositories/*.js` (never in `backend/packages/services/*.js` or React code) and run identically on `better-sqlite3`, `sql.js`, and `libsql`.
- **Minimize `libsql` round trips & `sql.js` IndexedDB snapshots:** Combine related reads/aggregates and return updated records from mutations so the UI skips follow-up `GET`s. With `sql.js`, avoid no-op writes or unnecessary transactions that mark `CompatDatabase` dirty (`web/db/compat.ts`) and trigger full-DB WASM `export()` + IndexedDB writes (`web/worker/localPersist.ts`). Keep background monitors/polling (`monitorScheduler.js`, `realtimeSyncService.js`) deferred, throttled, and paused when hidden.

#### Frontend (Next.js / React)
- **Avoid duplicate `window.api` calls:** Do not re-fetch on mount, tab switch, or post-mutation when data can be reused from props, state, or the mutation response.
- **Debounce search and ignore stale responses:** Debounce search/typeahead inputs (`200–300ms`) and cancel or ignore out-of-order async results (e.g., `let cancelled = false` in `useEffect` cleanup). Use paginated/searchable endpoints (e.g., `customers:search`) instead of loading unbounded full catalogs (`getCustomers()` / `getSuppliers()`).
- **Use `useMemo`, `useCallback`, and `React.memo` intentionally:** Apply them only where they prevent real work (expensive derivations, stable callbacks passed to memoized children, or preventing `useEffect` re-runs)—do not wrap trivial primitives.
- **Keep Zustand selectors narrow:** Subscribe only to the specific slice/action needed so unrelated state updates do not re-render components.
  - *Bad:* `const store = usePrinterStore()`
  - *Good:* `const initPrinter = usePrinterStore((s) => s.init)` (`src/shared/state/useAppInitializer.ts`)
- **Paginate or virtualize large tables:** Always render bounded paginated tables (`.report-pagination-bar`) rather than unbounded DOM rows; scope DOM observers to mutated nodes (`src/shell/web/tableCells.ts`).
- **Lazy-load heavy libraries and rarely used dialogs:** Dynamically import heavy client dependencies only when needed (e.g., `await import("mermaid")` in `src/features/help/pages/HelpPage.tsx`) and keep rarely opened modals code-split or unmounted until opened.
- **Always clean up side effects:** Clear `setTimeout`/`setInterval`, `requestAnimationFrame`, `window`/`document` listeners, `MutationObserver`, and `window.api` / `realtime` subscriptions in `useEffect` return functions.

#### Process & Guardrails
- **Measure before and after:** Verify optimizations with concrete evidence—query timings / `EXPLAIN QUERY PLAN` for SQL, React Profiler for render hotspots, and `npm run build` chunk/output sizes for bundle changes.
- **Never trade correctness, RBAC, or parity for speed:** All permission checks (`errorMiddleware.js`), validation rules, transactions, and Electron/Web Worker parity remain mandatory.

#### Performance Checklist (New Features & Pull Requests)
- [ ] Zero N+1 loops; batch reads/writes use bounded `IN (...)` (`<= 200` IDs) and short `db.transaction(...)`.
- [ ] Repository queries select explicit columns (no `SELECT *` on lists), paginate with capped `LIMIT ? OFFSET ?`, and have indexes verified with `EXPLAIN QUERY PLAN`.
- [ ] Hot lookups are cached with explicit write invalidation; no SQL (`db.prepare`) in services.
- [ ] Minimal `libsql` round trips and no unnecessary `sql.js` dirty writes / IndexedDB snapshots.
- [ ] Frontend hooks avoid duplicate `window.api` calls, debounce searches (`200–300ms`), ignore stale responses, use narrow Zustand selectors, lazy-load heavy libs, and clean up timers/listeners/subscriptions.
- [ ] Measured before/after (timing, Profiler, or build output) without relaxing RBAC, correctness, or Electron/Web Worker parity.

### 2.5 Security-First Standards (Required for All Development)

Security hardening is mandatory across both the static Next.js web export and the Electron/Web Worker backend.

#### CSP & HTTP Security Headers
- **Maintain strict CSP (`web/shared/securityHeaders.mjs` & `scripts/inject-csp-hashes.mjs`):** Keep `script-src` free of `'unsafe-inline'` (relying on `postbuild` SHA-256 hashing via `scripts/inject-csp-hashes.mjs`), keep `style-src 'self' 'unsafe-inline'` (required for dynamic chart/UI inline styles, Mermaid diagrams, and HTML print `<iframe srcdoc>` templates), keep `http://127.0.0.1:* http://localhost:*` in `connect-src` (required for local/E2E Hrana servers), and never add bare `https:` wildcards to `img-src` or `connect-src`.
- **Allowlist new external origins explicitly:** When adding a new third-party API or CDN, add its exact origin to `web/shared/securityHeaders.mjs` (alongside `*.turso.io`, `api.cloudinary.com`, `res.cloudinary.com`) and update `tests/unit/securityHeaders.test.ts`.
- **No runtime `<style>` injection via `innerHTML`:** Keep styles in `src/shell/web/web.css` / `src/App.css`. If a third-party library emits scoped SVG/CSS strings at runtime, parse with `DOMParser`, remove `<style>`/`<script>`/`<foreignObject>` DOM nodes, and load extracted CSS through Constructable Stylesheets (`new CSSStyleSheet()` + `document.adoptedStyleSheets`, as in `src/features/help/utils/mermaidSvg.ts`).
- **Keep response headers & static metadata intact:** Preserve `poweredByHeader: false` in `next.config.mjs`, anti-clickjacking (`X-Frame-Options: DENY`, `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` in `tests/helpers/pagesServer.mjs`, and static `public/robots.txt` + `public/sitemap.xml`.

#### Secrets, Logging, HTML Injection & Input Safety
- **No regex HTML/tag filtering or raw `innerHTML`:** Never use regexes (e.g., `/<style>.*<\/style>/`, `/<script>.*<\/script>/`) to strip or sanitize HTML tags, and avoid `innerHTML` / `dangerouslySetInnerHTML` for untrusted or dynamic content. Render text via React JSX or `textContent` + `replaceChildren(...)`; when handling trusted library SVG/HTML output, parse via `DOMParser` and manipulate DOM nodes (`src/features/help/utils/mermaidSvg.ts`), and add unit tests covering `<style>`, mixed-case tags, and malformed closing tags (`</script >`, `</style >`).
- **Zero committed secrets:** Never commit API keys, database URLs/tokens, passwords, or private keys to code or `.env` files. Pass production secrets via environment variables / GitHub Secrets and redact sensitive values in error output using `web/shared/redact.ts`.
- **Safe log formatting:** Pass constant format strings to `console.error` / `console.warn` (e.g., `console.error("Failed to load record:", id, err)` instead of template-literal interpolation in the first argument) to avoid format-string injection warnings.
- **Enforce RBAC & parameterized SQL:** Keep all permission checks in `backend/apps/electron/ipc/errorMiddleware.js`, validate inputs in services, and parameterize every SQL statement in repositories.

#### Security Verification (Before Releases & Dependency Changes)
- **Secrets (Gitleaks):** `gitleaks detect --source . --verbose` — 0 real leaks.
- **Dependencies (SCA):** `npm audit --audit-level=high` — 0 High or Critical advisories.
- **Static Analysis (SAST):** `semgrep scan --config auto --exclude node_modules --exclude .next --exclude out` (and GitHub CodeQL) — 0 unresolved High/Error findings.
- **Dynamic Analysis (DAST) & CSP E2E Check:** Run OWASP ZAP against the minified production export (`npm run build && npm start` on `http://127.0.0.1:3000`, never `next dev`) — 0 High, 0 Low alerts. Whenever changing `web/shared/securityHeaders.mjs` or `scripts/inject-csp-hashes.mjs`, also verify authenticated, print, help, and remote-DB flows in Playwright E2E (`npm run test:e2e`, where `expectNoAppErrors` in `tests/e2e/fixtures.ts` fails on any CSP console error) — never verify CSP on `/login/` alone.

### 2.3 As a Tech Lead (Workflow, Verification & Delivery)

1. **Read before editing.** Inspect the real implementation, types, preload, worker, IPC, service, and repository before changing behavior. Match existing naming and feature structure under `src/features/<feature>/...`.
2. **Verify in the right runtime.** For UI changes, verify the static web runtime. For backend/contract changes, verify both the worker/web path and the Electron IPC path still resolve the same channel.
3. **Minimum verification for code changes:** run `npm run typecheck`; run relevant Vitest suites (`npm test` or targeted `npx vitest run ...`); run `npm run build` for export safety; run E2E when affected (`npm run test:e2e` / targeted Playwright).
4. **Handle generated artifacts carefully.** `scripts/prepare.mjs` generates migration/template/manual artifacts; run it when needed (most scripts do) and avoid manual edits to generated files.
5. **Document operational constraints.** If a check cannot run (missing DB config, memory pressure, port conflict, environment limitation), report the exact blocker and what was verified instead.
6. **Keep tests deterministic across calendar rollovers.** Never pair hardcoded fixture dates (e.g. `"2026-12-21"`) with relative date presets (`"this_month"`, `"today"`, `"this_year"`). Use explicit `preset: "custom"` (`fromDate`/`toDate`) bounds matching the fixture dates, or pin time with `vi.setSystemTime(...)`.

## 3. Repository Map (Actual)

```text
app/                         Next.js static-export routes/pages
backend/
  apps/electron/
    auth/                    Electron auth/session
    ipc/                     IPC handlers + error middleware
    listeners/               Electron listeners
    main/                    Electron main/bootstrap
    services/                Electron-only service helpers/templates
  packages/
    config/ constants/ database/ errors/ events/ listeners/
    repositories/ services/ validation/
  platform/                  Runtime/platform glue (electron shim, generated bundles)
public/                      Static assets (sql-wasm.wasm, manual assets)
scripts/
  prepare.mjs                Bundles migrations/templates/manual, copies sql-wasm
  capture-manual-screenshots.mjs
  upload-cloudinary-assets.mjs
src/
  features/                  Feature UI/hooks/models/services
  lib/                       Router/route-table compatibility
  shared/                    Shared UI/models/utils
  shell/web/                 Web shell styles
  types/global.d.ts          window.api contract types
tests/
  e2e/                       Playwright tests
  integration/               Vitest integration tests
  unit/                      Vitest unit tests
  helpers/                   test setup/pages server
web/
  bridge/                    window.api preload, backend client, main handlers
  config/ db/ shared/        Web runtime config/DB/shared utilities
  worker/                    backend.worker.ts (runs backend in browser)
```

## 4. Local Development Workflow

### Prerequisites

- Node.js 22+
- npm
- A configured database for runtime flows that need real data (local browser DB or remote Turso/libSQL configured via app setup/admin flow)

### Install

```bash
npm ci
```

### Common commands

```bash
npm run dev          # Next.js dev server (Turbopack), runs prepare first
npm run dev:webpack  # Next.js dev server (Webpack fallback)
npm run typecheck    # prepare + tsc --noEmit
npm test             # Vitest unit + integration
npm run test:watch   # Vitest watch mode
npm run build        # static export to ./out (runs prepare first)
npm run start        # serve ./out on http://localhost:3000
npm run build:pages  # static export with GitHub Pages base path/sample-data flags
npm run test:e2e     # build:pages + Playwright (trace off)
npm run test:all     # Vitest then Playwright E2E
```

### Notes

- `npm run dev` / `npm run build` / `npm run typecheck` invoke `scripts/prepare.mjs` automatically.
- Static export output is written to `out/`.
- For E2E/manual static checks, use the base-path-aware build when needed (`npm run build:pages`) or serve `out/` with the expected base path.

## 5. Change Checklist

Before considering a change complete:

- [ ] Confirmed affected files in UI, types, preload/bridge, worker/Electron IPC, service, and repository layers.
- [ ] Kept request/response/error behavior identical in web worker and Electron paths.
- [ ] Kept SQL compatible with the project’s SQLite drivers and parameterized.
- [ ] Bounded/paginated any `GET` endpoint that can return large or growing datasets (no unbounded list loads).
- [ ] Reviewed touched backend, DB, and frontend code for N+1 queries, redundant round trips/re-fetches, missing indexes, unnecessary re-renders, and refactorable duplication.
- [ ] Preserved strict CSP (`web/shared/securityHeaders.mjs`, `postbuild` SHA-256 hashes), security headers, RBAC checks, secret redaction, and `0` High/Critical `npm audit` advisories.
- [ ] Did not break static export assumptions.
- [ ] Ran `npm run typecheck`.
- [ ] Ran targeted tests (and `npm run build` / E2E when appropriate), with deterministic date ranges (no hardcoded dates paired with relative presets like `"this_month"`).
- [ ] Reported any environment blockers with evidence.
