# MYFood: Next Steps

Backlog for improving functionality and user experience, with a focus on the UI. Reviewed 25 December 2026 at commit `fedba32`, using the source and screenshots of the running app (desktop and Pixel 7, light theme, sample data).

The previous backlogs (the old `next-steps.md` and `current-work.md`) are complete apart from follow-ups, and remain in git history. Open follow-ups are carried over at the end.

**Effort:** S = under half a day, M = 1-2 days, L = more than 2 days.

## Where things stand

The foundations are good: responsive layout, dark mode, loading and empty states, toasts, accessibility tests and a solid API. Two things hold the experience back:

1. **The web app uses only part of the backend.** Partial consume, restore, history, waste stats, settings, favourites, the saved shopping list, shelf-life suggestions, export, sorting and status filters all exist in the API with no UI.
2. **The interface is tidy but plain.** It reads as an admin tool: white boxes, small text badges, little hierarchy and no food-related visual identity.

---

## Phase 1: Fix daily friction (quick wins)

**Status:** DONE (all items 1-7).

Final state: lint, typecheck and build pass; 738 backend and 200 web tests pass (also under Auckland and Los Angeles time zones); e2e 12 passed, 6 skipped (mobile-only tests on desktop). `web` `format:check` still warns on `README.md` and `test-results/.last-run.json`, as before this work.

Decisions:
- Consumed/Discarded are one tap, with an Undo toast that stays until dismissed (there is no History screen yet). Remove keeps its confirmation.
- Users with no saved alert window get the server default (7 days unless configured) instead of 3. Badge colours stay fixed: red for today or expired, amber for 1-3 days.
- Expiry counts calendar days: local dates in the browser, UTC dates on the server. This also changed the `status` filters and the meaning of a 0-day window (today or expired).

Deploy notes: new `GET /api/v1/alerts/window`; no migrations or new environment variables.

Follow-ups (not fixed):
- **Dates:** best-before is saved as local 23:59, so west of UTC (or early morning east of it) server alerts and notifications can differ from the web app by a day. Fix by sending the client's time zone or storing plain dates.
- **Dates:** a date-only "today" is still rejected on create, and Remove offers no Undo for an item whose saved time has passed.
- **Undo:** a failed Undo after Remove or Update cannot be retried. Those toasts still expire after 8 s.
- **Toasts:** expanded or stacked toasts can cover the last rows; only three are visible. They are hidden while the item dialog is open, so a timed one can expire unseen.
- **Touch:** the expiry badge and toast close button are oversized because of the 44px tap-target rule.
- **iOS Safari:** the keyboard can cover Save and Cancel until dismissed.
- **Shopping:** suggestions still use their own 3-day window, not the user's setting.
- **Privacy:** after a session expires, the `?next=` link can carry the previous user's search text to the next sign-in.
- **Tests:** dashboard labels for a 0-day or unavailable alert window are untested. `e2e/flows.spec.ts` may be flaky (clicks "Add item" without waiting for the page). Stop tracking `web/test-results/.last-run.json`.

| # | Improvement | Why | Effort |
|---|---|---|---|
| 1 | Format quantities properly ("1 L", "500 g", "2 eggs" or "2 units") | The app shows "1 Litres", "1 Units", "500 Grams". Use one shared formatter. | S |
| 2 | Say expiry once per inventory row | Rows show both "Tomorrow" and "Expires in 1d". Keep one plain phrase, with the date on hover or tap. | S |
| 3 | Use warning colours for expiry badges | "Expires in 1d" uses a pale green badge, which reads as "fine". Use amber for soon and red for today or expired, keeping icon and text. | S |
| 4 | Keep Save and Cancel visible in the item dialog | On mobile the form is taller than the screen and the buttons are below the fold. Add a sticky footer, or use a full-height sheet. | S |
| 5 | Undo for Consumed and Discarded | `POST /food-items/:id/restore` exists. With Undo in the toast, the confirmation dialog can go, making this a one-tap action. | S |
| 6 | Remove the duplicate button row on the dashboard | "View alerts", "Shopping list" and "Recipe ideas" repeat the navigation and wrap awkwardly on mobile. | S |
| 7 | Respect the user's alert window | The dashboard and Alerts page always send `withinDays` (default 3), which overrides the saved setting. | S |

## Phase 2: Visual refresh (look and feel)

Do items 8 and 9 first, so that later screens are built in the new style.

**Status:** IN PROGRESS.

Paused after item 13. The independent review, fix and final verification stages have **not** been run.

| Items | State |
|---|---|
| 8-13 | Implemented; review pending |
| 14 | Partly written and not committed; one unit test was failing |

To resume: finish item 14 (`useListMotion`, its use in `RowList`, the shopping tick transition), then review and test items 8-14.

Follow-ups from wave B so far:
- Tab bar, safe areas, keyboard hiding and swipe are untested on real iOS and Android devices.
- At 320px, inventory rows wrap to about three lines; at 768px the toolbar wraps unevenly.
- Location grouping is complete only up to 100 items; a server-side location sort would fix it (fits item 16).
- Grid view grouped by expiry leaves a lot of empty space on desktop when groups are small.
- Focus after an edit moves an item to another group has not been checked.
- "Recipe" on the dashboard only reorders the general suggestions; searching for one item needs an `ingredient` parameter on `/recipes/suggestions`.
- The waste insight counts items, not quantities, leaves out partial consumes and removed items, and says "90 days" even if retention is set lower.

Wave A: lint, typecheck, build and 227 web tests pass; e2e 12 passed, 6 skipped on the last two full runs (the `flows.spec.ts` flake noted under Phase 1 failed once before that).

Wave A decisions:
- The freshness bar is a fixed 14-day scale, not a share of shelf life (there is no purchase date). It always sits beside the expiry text.
- Red, amber, orange and yellow are reserved for expiry; category tints use other hues.
- Lists are one card with divided rows (`RowList`); the logo is an inline SVG mark with a text wordmark.

### 8. Design foundations (M)
- A warmer palette: an off-white background with white cards for depth, keeping green as the brand colour. Check contrast in both themes.
- A clear type scale: larger page titles and numbers, quieter metadata.
- One list-row and card style. Dashboard, Inventory, Alerts and Shopping currently each look different.
- A logo and wordmark, and a matching favicon.

### 9. Food identity (M)
- An icon and tint for each category (dairy, meat, vegetables and so on), and icons for Fridge, Freezer and Pantry.
- A shared freshness indicator (a small bar or ring showing time left) on inventory, alerts and dashboard.
- Friendly illustrations for empty states.

### 10. Dashboard as a "what should I do today?" screen (M)
- Lead with an "Eat soon" panel with inline actions: consume, discard, find a recipe.
- Compact stats. On mobile, three stacked cards fill most of the first screen, so use a 3-across row.
- Turn "By location" into visual tiles or a segmented bar.
- Add a waste insight from `/stats/waste`.
- A greeting and first-run onboarding for an empty account.

### 11. Inventory layout (M)
- Denser rows. Seven items overflow a desktop screen today.
- A grid or compact view toggle, and group by location or expiry.
- A single toolbar with a search icon and filter chips. On mobile, move filters into a bottom sheet.
- Show location and category as icons with text, not identical outline pills.

### 12. Mobile-first navigation (M)
- Replace the hamburger menu with a bottom tab bar.
- A floating "Add" button reachable from every page.
- Swipe actions on rows, with the menu kept as the accessible alternative.

### 13. Sign-in screen (S)
- Show the brand, a one-line pitch and a short list of benefits. It is currently an unbranded form on a blank page.
- State the password rules before the user submits the registration form.

### 14. Motion and polish (S)
- Subtle transitions when items are added or removed, and when a shopping item is ticked.
- Respect `prefers-reduced-motion` (the global rule already exists).

## Phase 3: Surface what the backend already does

| # | Feature | Notes | Effort |
|---|---|---|---|
| 15 | **Use some** (partial consume) | `/consume`. A stepper or "quarter / half / all" buttons. | S |
| 16 | **Sort and status filters** | Sort by date, name, added or quantity. Chips for Expired, Expiring, Fresh and Low stock. Keep them in the URL. | S |
| 17 | **Real shopping list** | Use `/shopping/list*`: add your own entries, edit, clear ticked, import suggestions. Replaces ticks stored only in one browser. Separate "Suggested" from "My list", because expiring items are currently counted as "To buy". | M |
| 18 | **Settings page** | Alert window, diet, intolerances, theme. Offer the notification channel only if it means something to an end user (today: console or webhook). | M |
| 19 | **History and waste insights** | Disposal history with restore, and simple charts from `/stats/waste`. | M |
| 20 | **Favourite recipes** | A heart on each card and a Favourites tab. | S |
| 21 | **Shelf-life suggestions** | Pre-fill "Best before" from the name or category, clearly marked as a suggestion. | S |
| 22 | **Export** | Download CSV or JSON from Settings. | S |
| 23 | **Edit conflict handling** | Send `If-Match`. On 412, offer to reload. Undo must use the version returned by the first edit. | S |

## Phase 4: Make adding and using food easier

| # | Feature | Notes | Effort |
|---|---|---|---|
| 24 | **Faster add form** | Ask for name, quantity and date first, with the rest under "More options". Add "Save and add another" and name suggestions from history (which also set category, unit and location). | M |
| 25 | **Add already-expired food** | The API rejects past dates on create, so users cannot record what is really in the fridge. Decide whether to allow it with a warning. | S |
| 26 | **Restock flow** | Ticking a bought item offers to add it to inventory, pre-filled. | M |
| 27 | **Bulk add and bulk actions** | A bulk endpoint with per-item results, and multi-select in the list. | M |
| 28 | **Barcode scanning** | Camera scan with Open Food Facts lookup, following the recipe-provider adapter pattern. Needs CSP and camera permission changes. | L |
| 29 | **Better recipes page** | Load saved or last results instead of a blank page with one button. Explain missing configuration. Highlight expiring ingredients, filter by time, add missing ingredients to the shopping list. Hide "0 min / 0 servings" when details are unavailable. | M |
| 30 | **Installable app (PWA)** | Manifest, icons and offline shell. Offline editing would be a separate, larger piece. | M |

## Phase 5: Accounts, notifications and sharing

| # | Feature | Notes | Effort |
|---|---|---|---|
| 31 | **Stay signed in** | The token is in `sessionStorage`, so closing the tab signs users out. Consider an `HttpOnly` cookie session, with CSRF protection. | M |
| 32 | **Token revocation** | Needed before items 33 and 34. | M |
| 33 | **Account self-service** | Change password and delete account (including all user data). | M |
| 34 | **Email: password reset and expiry digest** | Users who forget a password are currently locked out, and notifications reach no one by default. | L |
| 35 | **Household sharing** | Shared inventory and shopping list. Touches most repository methods, so write a design note first. | L |

---

## Engineering follow-ups

Carried over from earlier reviews and not re-verified in this one.

- **Concurrency:** only `PATCH` honours `If-Match`; consume, dispose and restore do not. A 412 response has no `ETag`.
- **Auth:** the login limiter is per IP and email, with no per-email cap. Add a `lower(email)` unique index (migration 014 is free).
- **Recipes:** no negative caching or circuit breaker on the search path, so a Spoonacular outage costs about 8 s per new request.
- **Performance:** the dashboard makes one request per location for counts. A stats endpoint would replace them.
- **Operations:** `/metrics`, coverage upload in CI, and a decision on single-instance SQLite versus Postgres.
- **Dependencies:** plan `zod` 4, `express` 5, `vitest` (backend) and `better-sqlite3` upgrades. Consider moving `shadcn` to web `devDependencies`.

## Definition of done for UI work

- Works at mobile and desktop widths, in light and dark themes.
- Keyboard accessible, with no new axe violations. Status is never shown by colour alone.
- Has loading, empty and error states.
- Web tests and e2e updated; `web/src/api/schema.d.ts` regenerated if the API changed.

## Not covered by this review

Dark theme appearance, real recipe results (no API key was used), non-Chromium browsers, real devices and testing with users.

## Suggested order

Phase 1, then items 8-9, then 15-17 and 10-11. These give the most visible improvement for the least new backend work.
