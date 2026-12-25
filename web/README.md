# MYFood web

React 19 + TypeScript SPA for the MYFood API (Vite, Tailwind 4, shadcn/ui, TanStack Query).

## Commands (run from `web/`)
- `npm run dev` — Vite on :5173, proxies `/api` to `http://localhost:3000` (override with `VITE_API_PROXY_TARGET`)
- `npm run build` / `npm run lint` / `npm run typecheck` / `npm test` / `npm run format:check`
- `npm run openapi:generate` — regenerate `src/api/schema.d.ts` from a running backend; commit the result
- `npm run e2e` — Playwright against a real backend (`DB_PATH=:memory:`, port 3100) and Vite (port 5174), both started automatically. First run: `npx playwright install chromium`

## Design foundations
- Colour tokens live in `src/index.css`; `src/shell/tokens.test.ts` checks their contrast in both themes.
- Type: `type-title`, `type-section`, `type-stat`, `type-row`, `type-meta`.
- Building blocks: `RowList`/`ListRow`, `Section`, `IconTile`, `CategoryIcon`, `FreshnessBar` (14-day scale), `Logo`, and illustrations for `EmptyState`.

## Dashboard
Top to bottom: greeting, "Eat soon" (Consumed, Discarded, Recipe), compact stats, location tiles, food waste (last 90 days) and running low. An account with no stock and no history sees onboarding instead. `/recipes?item=<name>` fetches suggestions and lists those using the item first; the API cannot search by ingredient.

## Navigation
Below `md`: a bottom tab bar and a floating Add button. From `md`: links and "Add item" in the header. Open the add dialog with `useAddItem()`; pages have no Add button of their own. Anything fixed or padded at the bottom must allow for `--tab-bar-h`. In the inventory list view, swiping a row right marks it Consumed and left Discarded; every swipe action also needs a button or menu item.

## Deployment
`Dockerfile` builds the SPA and serves it with nginx (`nginx.conf`): SPA fallback, `/api/` proxied to `myfood-service:3000`, CSP with `connect-src 'self'`. Same-origin, so no CORS is needed; the API runs with `TRUST_PROXY=1`. See the root README ("Running with Docker").

## Accessibility
- One `<main id="main-content">` per screen (provided by `AppLayout`), a "Skip to content" link, and route changes update `document.title`, announce "Navigated to …" and move focus to the main region (`shell/RouteAnnouncer.tsx`).
- Form errors use `FormError` (`role="alert"`) and the first invalid field is focused after server-side validation errors.
- Honours `prefers-reduced-motion`; touch targets are at least 44px on coarse pointers.
- Checks: axe in unit tests (`src/test/axe.ts`, no colour contrast in jsdom) and `e2e/a11y.spec.ts` (`@axe-core/playwright`, includes colour contrast) on desktop and mobile Chromium projects.
