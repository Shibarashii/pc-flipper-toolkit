# Tasks: PC Flipper Toolkit v1

Plan: [plan.md](plan.md) · Spec: [specs/app.md](app.md) · Design: [specs/design/brand.md](design/brand.md)

**Standard verification** (every task, before committing):
- Backend: `cd backend && .venv/bin/python manage.py test && .venv/bin/ruff check . && .venv/bin/ruff format --check .`
- Frontend: `cd frontend && npm test && npm run lint && npm run build`

Each task gets its own branch, `feat/<n>-<slug>`, which is fast-forwarded into `main` once verification passes.

---

## Phase 1: Foundation

### - [x] T1: Create a build from the list and land on its detail page

**Description:** Install `react-router` and set up `<BrowserRouter>` with two routes (`/` and `/builds/:id`).
"New build" on the list opens a dialog that asks only for a name, POSTs it, and navigates to
`/builds/:id`. For now the detail page is a stub: it shows `Build 01` and the build's name,
and has loading and error states.

**Acceptance criteria:**
- [x] "New build" opens a dialog. Submitting with an empty name is blocked. Submitting a name creates the build and goes to `/builds/<id>`.
- [x] Clicking a build row (desktop) or card (mobile) goes to its detail page. Browser back returns to the list.
- [x] Reloading `/builds/<id>` in dev loads that build. An unknown id shows a "Build not found" state.

**Verification:**
- [x] Standard verification passes
- [x] Manual (author, in a browser): create 2 builds, click between list and detail, use back/forward, reload on a detail URL

**Dependencies:** None
**Files:** `frontend/package.json`, `frontend/src/main.tsx`, `frontend/src/App.tsx`, `frontend/src/api.ts`, `frontend/src/pages/BuildsList.tsx`, `frontend/src/pages/BuildDetail.tsx`, `frontend/src/components/NewBuildDialog.tsx`
**Scope:** M

### - [x] T2: Part and ExtraCost models with build totals

**Description:** Add the `Part` and `ExtraCost` models from the SPEC (FK to Build, cascade on
delete, prices ≥ 0) and a migration. Add totals properties on `Build`: listed_total,
parts_cost, extra_costs_total, total_cost, profit, profit_margin, below_market,
below_market_pct and voucher_savings. Everything uses Decimal, with percentages rounded to 2 places.

**Acceptance criteria:**
- [x] The migration applies cleanly on the local Postgres. Deleting a build deletes its parts and extra costs.
- [x] Every total matches the SPEC's example JSON for that example's inputs.
- [x] Edge cases are tested: no parts, no selling price (the four selling-price fields are `None`), a selling price of 0 (profit margin is `None`, profit is negative), no listed prices (below-market % is `None`), a loss, and rounding (e.g. 1/3 → `33.33`).

**Verification:**
- [x] Standard verification (backend) passes
- [x] `python manage.py makemigrations --check` reports no changes

**Dependencies:** None
**Files:** `backend/builds/models.py`, `backend/builds/migrations/0002_*.py`, `backend/builds/tests.py`
**Scope:** S

### - [x] T3: Build detail API with nested parts, extra costs and totals

**Description:** `GET /api/builds/{id}/` returns the build with nested `parts`, `extra_costs`
and a read-only `totals` object (money as strings). The list returns `totals` without nesting.
Add `ModelViewSet`s at `/api/parts/` and `/api/extra-costs/` (POST, PATCH and DELETE; the
build id goes in the body). Use `prefetch_related` to avoid N+1 queries.

**Acceptance criteria:**
- [x] Detail and list responses match the SPEC's API section, including `null` for the selling-price-dependent fields.
- [x] Create, update and delete work for parts and extra costs, and a negative price returns 400 with the field name.
- [x] The list (N builds) and the detail endpoint each take a constant number of queries (`assertNumQueries`). The prefetch lives on the viewset `queryset`, so both endpoints get it.

**Verification:**
- [x] Standard verification (backend) passes
- [x] Manual: `curl localhost:8000/api/builds/<id>/` after adding a part with `curl -X POST`

**Dependencies:** T2
**Files:** `backend/builds/serializers.py`, `backend/builds/views.py`, `backend/config/urls.py`, `backend/builds/tests.py`
**Scope:** M

### Checkpoint 1
- [x] All backend and frontend tests pass, and lint and build are clean
- [x] A build can be created in the UI, and its detail URL works
- [x] `/api/builds/<id>/` shows `parts`, `extra_costs` and `totals`
- [x] Review with the human before Phase 2

---

## Phase 2: Core flow

### - [x] T4: Detail page shows parts and the summary, and can add a part

**Description:** Replace the stub with the real detail page layout (brand guidelines and
Figma). It has the Summary panel with every total, a parts table (desktop) or stacked cards
(mobile), and an add-part row (name, category, shop, listed price, bought for). After
saving, the page refetches the build so the totals update from the server.

**Acceptance criteria:**
- [x] Summary shows all 8 totals from user story 5. `null` shows as "—", and a negative profit is red with a true minus sign.
- [x] A negative `below_market` (selling above market) reads as "₱X above market", not "−₱X below market".
- [x] Adding a part updates the table and the totals without a page reload. A server validation error (e.g. a negative price) is shown on that field.
- [x] The empty state ("no parts yet") and the loading and error states render.

**Verification:**
- [x] Standard verification passes, including a Vitest test that `Summary` renders the given totals and `null` → "—"
- [x] Manual (headless screenshots vs. Figma, desktop + 375px, incl. add-part error state)
- [x] Manual (author, in a browser): add 3 real parts and check the totals by hand

**Dependencies:** T1, T3
**Files:** `frontend/src/api.ts`, `frontend/src/pages/BuildDetail.tsx`, `frontend/src/components/PartsTable.tsx`, `frontend/src/components/Summary.tsx`, `frontend/src/components/Summary.test.tsx`
**Scope:** M

### - [x] T5: Edit and delete parts inline

**Description:** The pencil turns a part row into inputs with Save/Cancel. Enter saves and
Esc cancels. The row also gets a delete action. It's the same input row component as the add row.

**Acceptance criteria:**
- [x] Editing any field and pressing Enter saves it (PATCH) and the totals update. Esc restores the original values.
- [x] Delete removes the part and the totals update.
- [x] Only one row is in edit mode at a time.

**Verification:**
- [x] Standard verification passes
- [x] Manual: edit and delete parts by keyboard and by mouse, on desktop and mobile

**Dependencies:** T4
**Files:** `frontend/src/components/PartsTable.tsx`, `frontend/src/api.ts`
**Scope:** S

### - [x] T6: Extra costs: add, edit, delete

**Description:** An extra costs list under the parts, with label and amount. It uses the
same inline add/edit/delete pattern as parts.

**Acceptance criteria:**
- [x] Adding, editing and deleting an extra cost updates "Extra costs" and "Total cost" in the summary.
- [x] A negative amount shows a field error. The empty state renders.

**Verification:**
- [x] Standard verification passes
- [x] Manual: add shipping plus a platform fee, and check that total cost = parts cost + extras

**Dependencies:** T4
**Files:** `frontend/src/components/ExtraCosts.tsx`, `frontend/src/pages/BuildDetail.tsx`, `frontend/src/api.ts`
**Scope:** S

### - [x] T7: Header: status, selling price, sold date, name, notes

**Description:** The build header lets you edit the name, set the status, and enter a selling
price. The sold date shows only when the status is Sold: switching to Sold fills in today's
date (editable), and switching away clears it. The notes textarea under Extra costs saves on blur.

**Acceptance criteria:**
- [x] Setting a selling price fills in profit, margin and below market. Clearing it shows "—" again.
- [x] The sold date behaves as described above and is saved to the server.
- [x] Notes persist after a reload.

**Verification:**
- [x] Standard verification passes
- [x] Manual: take a build through planning → sold and back, and reload after each step

**Dependencies:** T4
**Files:** `frontend/src/pages/BuildDetail.tsx`, `frontend/src/components/BuildHeader.tsx`, `frontend/src/api.ts`
**Scope:** S

### Checkpoint 2
- [x] One real flip entered (≥ 6 parts, ≥ 2 extra costs), and its profit matches the hand calculation to the centavo
- [x] All tests pass
- [x] Review the UI with the human before Phase 3

---

## Phase 3: Complete v1 locally

### - [x] T8: Builds list shows total cost and profit

**Description:** Add "Total cost" and "Profit" (signed, green/red) to the desktop table and the mobile cards, using the list's `totals`.

**Acceptance criteria:**
- [x] Each row shows total cost, selling price and profit, and a build with no selling price shows "—" for profit.
- [x] The mobile cards show the same values without horizontal scroll at 375px.

**Verification:**
- [x] Standard verification passes
- [x] Manual: compare the list values with each build's detail summary

**Dependencies:** T3
**Files:** `frontend/src/pages/BuildsList.tsx`, `frontend/src/api.ts`
**Scope:** S

### - [x] T9: Delete a build with confirmation

**Description:** A "Delete build" action on the detail page opens a dialog that names how many
parts and extra costs will be deleted with it. Confirming deletes the build and returns to the list.

**Acceptance criteria:**
- [x] The dialog text includes the correct counts (e.g. "7 parts and 2 extra costs").
- [x] Cancel does nothing. Confirm deletes the build and navigates to `/`, and the build is gone from the list.

**Verification:**
- [x] Standard verification passes
- [x] Manual: delete a build that has parts, then check `curl /api/parts/` no longer shows them

**Dependencies:** T4
**Files:** `frontend/src/pages/BuildDetail.tsx`, `frontend/src/components/ConfirmDialog.tsx`, `frontend/src/api.ts`
**Scope:** S

### - [x] T10: Build checklist (part slots + case diagram)

**Description:** The Build section above Parts shows a case diagram and a checklist of the 8
slots, computed in the frontend from the parts list. Six slots are required (CPU, Motherboard,
RAM, Storage, PSU, Case); Cooler and GPU are optional. It shows "N of 6 required parts" with a
progress bar. An "Add" link opens the add-part row with that category preselected.

**Acceptance criteria:**
- [x] A slot is filled when there's ≥ 1 part in its category. `other` parts don't appear. Optional slots never count as missing.
- [x] The count and progress bar are correct for 0, some, and all 6 required parts.
- [x] "Add" on a slot opens the add row with the category preselected.

**Verification:**
- [x] Standard verification passes, including a Vitest test of the slot computation (pure function)
- [x] Manual: compare with the Figma frame at desktop and mobile widths

**Dependencies:** T4
**Files:** `frontend/src/components/BuildChecklist.tsx`, `frontend/src/slots.ts`, `frontend/src/slots.test.ts`, `frontend/src/pages/BuildDetail.tsx`
**Scope:** M

### Checkpoint 3
- [x] Every user story in the SPEC works locally
- [x] Both screens are usable at 375px with no horizontal scroll, in light and dark mode
- [x] Review with the human before Phase 4

---

## Phase 4: Accounts and ship

### - [x] T11: Access key on the API

> **Superseded by T12 (multi-user accounts).** The access key is removed there; the
> no-moving-parts/costs check stays.

**Description:** A DRF permission class lets GET/HEAD/OPTIONS through, and requires the
`X-Access-Key` header to equal `settings.ACCESS_KEY` for writes (compared with
`secrets.compare_digest`). If `ACCESS_KEY` is unset, every write is refused. The header is
added to `CORS_ALLOW_HEADERS`.

**Acceptance criteria:**
- [x] A write without the key or with the wrong key returns 403. With the right key, it succeeds. Reads never need a key.
- [x] An empty or unset `ACCESS_KEY` refuses all writes, so there's no "open by accident" state.
- [x] A CORS preflight allows `X-Access-Key`.
- [x] A part or extra cost can't be moved to another build: `build` is ignored or rejected on PATCH (checkpoint 1 review, #2).

**Verification:**
- [x] Standard verification (backend) passes. Existing write tests send the key.

**Dependencies:** T3
**Files:** `backend/builds/permissions.py`, `backend/config/settings.py`, `backend/builds/tests.py`
**Scope:** S

### - [x] T12: Accounts on the API (owner, token auth, isolation)

**Description:** `Build.owner` (FK to Django's `User`, cascade). A migration adds it and gives
existing builds to the first superuser. DRF token auth (`rest_framework.authtoken`, already
installed with DRF, no new dependency) replaces the access key: `POST /api/auth/signup/`,
`/login/`, `/logout/` and `GET /api/auth/me/`. Every other endpoint needs a token. Querysets
are filtered to the user's own builds (parts and costs through their build), and the `build`
field only accepts the user's own builds. Sign-up and log-in are throttled per IP. The access
key permission, `ACCESS_KEY` and the `X-Access-Key` CORS header are removed.

**Acceptance criteria:**
- [x] Sign up returns a token. Log in with the right password returns one; a wrong one is 400. Log out deletes the token, so it then gets 401.
- [x] Without a token, every builds/parts/extra-costs endpoint returns 401.
- [x] User B gets 404 for user A's build, part and extra cost (read, PATCH, DELETE), sees none of them in lists, and gets 400 adding a part or cost to A's build.
- [x] New builds belong to whoever created them. Existing builds now belong to the superuser.
- [x] Too many log-in attempts return 429. Password validator messages come back under `password`.
- [x] The auth endpoints are documented in `/api/docs/` (schema test passes).

**Verification:**
- [x] Standard verification (backend) passes
- [x] Manual: `curl` sign up two users and check each sees only their own builds

**Dependencies:** T11
**Files:** `backend/builds/models.py` + migration, `backend/builds/views.py`, `backend/builds/serializers.py`, `backend/builds/auth.py` (new), `backend/config/settings.py`, `backend/config/urls.py`, `backend/builds/tests.py`; delete `backend/builds/permissions.py`
**Scope:** M

### - [x] T13: Log in and sign up screens

**Description:** `/login` and `/signup` pages (username, password; linking to each other).
Logged out, every other route redirects to `/login`. The token is kept in `localStorage`
(wrapped in try/catch) and sent as `Authorization: Token …`. A 401 logs out and returns to
`/login` with "Your session ended. Log in again." The header shows the username and "Log out".
There are no Figma frames for these, so they follow the brand guidelines and the existing
dialogs' form style. Replaces the read-only mode / "Unlock editing" work (the unmerged
`feat/12-read-only-mode` branch); its `request()` header merging is kept.

**Acceptance criteria:**
- [x] Logged out, `/` and `/builds/:id` redirect to `/login`. After logging in, the builds list shows only that user's builds.
- [x] Sign-up and log-in errors show under the right field (wrong password, username taken, weak password); a 429 shows "Too many attempts. Wait a minute and try again."
- [x] `request()` in `api.ts` merges headers (`Content-Type` plus `Authorization`) instead of replacing them (checkpoint 1 review, #3).
- [x] Logging in persists after a reload. Log out returns to `/login`. A 401 mid-session logs out with the message.

**Verification:**
- [x] Standard verification passes
- [x] Manual: two accounts in two browsers (normal + private window) never see each other's builds; check at 375px

**Dependencies:** T12
**Files:** `frontend/src/api.ts`, `frontend/src/auth.ts`, `frontend/src/App.tsx`, `frontend/src/pages/Login.tsx` (log in + sign up), tests
**Scope:** M

### - [x] T14: Deploy (Neon + Render + Vercel)

**Description:** Postgres on Neon, Django on Render (migrations in the build step, `DEBUG`
off, new production `SECRET_KEY`), React on Vercel with `VITE_API_URL` and
a SPA rewrite in `vercel.json`. The admin needs its CSS/JS served in production (`collectstatic`
plus WhiteNoise, a new dependency to ask about), a production superuser, and
`SECURE_PROXY_SSL_HEADER` so the admin login's CSRF check accepts Render's HTTPS proxy. Set `NUM_PROXIES` from the `X-Forwarded-For` Render actually sends, so the log-in rate limit counts real client IPs. You'll need to create the accounts yourself, and I'll walk
through each dashboard step with you.

**Acceptance criteria:**
- [x] The live frontend loads builds from the live API, and a deep link to `/builds/<id>` works on refresh.
- [x] A request without a token returns 401 on the live API. Signing up and adding a build from the Vercel site works (CORS ok).
- [x] Data survives a Render redeploy.

**Verification:**
- [x] `curl <api>/api/builds/` → 401. With a token from `curl -X POST <api>/api/auth/login/` → 200
- [x] Manual: phone plus desktop on the live URLs

**Dependencies:** T13
**Files:** `backend/requirements.txt` (WSGI server, asks first), `backend/config/settings.py`, `frontend/vercel.json`, `render.yaml` (optional)
**Scope:** M

### - [x] T15: README with screenshot, live links, setup

**Acceptance criteria:**
- [x] The README has a one-paragraph pitch, a screenshot, the live app and API links, the stack, and setup steps.
- [x] The setup steps work on a fresh clone into a temp directory (backend tests and the frontend build pass).
- [x] It mentions the Render cold start.

**Verification:**
- [x] Manual: follow the README from a fresh `git clone` in a scratch directory

**Dependencies:** T14
**Files:** `README.md`, `img/*.png`
**Scope:** S

### Checkpoint 4: Done
- [x] All six SPEC success criteria pass on the live site
- [x] All tests pass on `main`

---

## Phase 5: After v1

### - [x] T16: CI on GitHub Actions

**Description:** One workflow, `.github/workflows/ci.yml`, on every push and pull request.
Backend job: Python 3.14 with a PostgreSQL service, `ruff check`, `ruff format --check`,
`manage.py test`. Frontend job: Node 24, `npm ci`, `tsc -b` (in the build), lint, tests, build.
No new dependencies. Render's auto-deploy is then set to wait for the checks.

**Acceptance criteria:**
- [x] Pushing to `main` shows a CI check next to Vercel's on GitHub, and it passes.
- [x] A failing test turns the check red (tried on a throwaway branch).
- [x] Render's Auto-Deploy is set to "After CI Checks Pass". The README has a CI badge.

**Verification:**
- [x] The workflow's commands pass locally first
- [x] Manual: the green run on GitHub, and the red run on the throwaway branch

**Dependencies:** T15
**Files:** `.github/workflows/ci.yml`, `README.md`
**Scope:** S

### - [x] T17: Cooler label no longer hidden behind the CPU

**Description:** In the case diagram the cooler circle and the CPU box share a centre, so
the "Cooler" label sits under "CPU" (and shows through when the CPU isn't filled). Move
the label to the top of the cooler ring.

**Acceptance criteria:**
- [x] "Cooler" and "CPU" never overlap, whatever state each slot is in.

**Verification:**
- [x] Manual: diagram with CPU missing, filled; cooler optional, filled

**Files:** `frontend/src/components/BuildChecklist.tsx`
**Scope:** XS

### - [x] T18: Skeleton loading

**Description:** Replace the "Loading…" text on the builds list and build detail with
skeletons shaped like the content that's coming, so the page doesn't jump when it loads.
Screen readers still hear that it's loading.

**Acceptance criteria:**
- [x] The builds list shows placeholder rows (table on desktop, cards on phone) while loading.
- [x] The build detail shows placeholder title, checklist, parts and summary blocks.
- [x] Skeletons are announced as loading (`role="status"`, hidden text) and stop pulsing with reduced motion.

**Verification:**
- [x] Tests: each page shows a loading status before the data arrives
- [x] Manual: throttle the network in DevTools and watch both pages load, light and dark

**Files:** `frontend/src/components/Skeleton.tsx`, `frontend/src/pages/BuildsList.tsx`, `frontend/src/pages/BuildDetail.tsx`, tests
**Scope:** S

### - [x] T19: Light / dark mode button

**Description:** A button in the header switches between light and dark. It starts from
the device setting and remembers the choice in this browser. The tokens move to CSS
`light-dark()`, so each colour is written once and the theme is just `color-scheme`.

**Acceptance criteria:**
- [x] The header button switches the theme at once, on every page (logged in or out).
- [x] The choice survives a reload, with no flash of the other theme.
- [x] With no choice saved, the app follows the device setting, as now.
- [x] The button has an accessible name saying what it switches to.

**Verification:**
- [x] Tests: the toggle switches and saves the theme
- [x] Manual: toggle, reload, both themes on desktop and phone

**Files:** `frontend/src/index.css`, `frontend/index.html`, `frontend/src/components/ThemeToggle.tsx`, `frontend/src/App.tsx`, tests
**Scope:** S

---

## Phase 6: Part bundles

Spec: specs/app.md user story 9 and the Bundles notes; idea: [specs/ideas/part-bundles.md](ideas/part-bundles.md).

### - [x] T20: Bundles in the API

**Description:** A `Bundle` model (build, name, shop, bought_for) and a nullable `Part.bundle`.
`Part.bought_for` becomes nullable, allowed only for bundled parts (DB check constraint).
Totals count each bundle's price once and skip bundled parts' own bought-for. `/api/bundles/`
endpoints, `bundles` (with `listed_total` and `unassigned`) in the build detail, per-user
isolation like parts, and the admin. The migration is additive: existing parts are untouched.

**Acceptance criteria:**
- [x] Totals for a build with a bundle match a hand calculation (bundle price counted once, typed part amounts ignored).
- [x] 400s, under the right field: a loose part without bought-for, bundled amounts over the bundle price (from either side), a bundle from another build.
- [x] Another user's bundle is 404; bundles can't be added to their builds or moved between builds; deleting a bundle deletes its parts.

**Verification:**
- [x] Tests: `manage.py test` (totals, validation, isolation, cascade), ruff
- [x] `/api/docs/` shows the bundle endpoints and fields; the migration applies to a copy of real data

**Dependencies:** None
**Files:** `backend/builds/models.py`, migration, `serializers.py`, `views.py`, `config/urls.py`, `admin.py`, `tests.py`
**Scope:** M

### - [x] T21: Show bundles in the parts table

**Description:** First move the part row and part form out of `PartsTable.tsx` (470 lines)
into their own file, with no behaviour change. Then, read-only: the parts table groups bundled parts under their bundle row
(name, shop, listed total, price), with "—" for blank bought-for and "₱X not assigned" when
typed amounts don't cover the price. Desktop rows and phone cards. API types for bundles.

**Acceptance criteria:**
- [x] A build with a bundle shows the bundle row with its parts under it, desktop and phone.
- [x] Blank bought-for shows "—"; an under-assigned bundle shows the remainder.
- [x] The checklist fills from bundled parts with no change to its logic.

**Verification:**
- [x] Tests: grouping, "—", not-assigned amount
- [x] Screenshots: desktop and 375px, light and dark

**Dependencies:** T20
**Files:** `frontend/src/api.ts`, `frontend/src/components/PartsTable.tsx`, `frontend/src/components/PartRow.tsx` (split out), tests
**Scope:** M

### - [x] T22: Add, edit and delete bundles and their parts

**Description:** "Add bundle" next to "Add part"; a bundle row's own "Add part", edit and
delete (confirmation naming its parts). The part form gets a "Bundle" select; bought-for is
optional only when a bundle is picked. Server errors show under their field.

**Acceptance criteria:**
- [x] You can create a bundle, add parts inside it, edit both, and move a part in or out of it.
- [x] Deleting a bundle asks first, naming its parts; the totals update after every change.
- [x] An over-assigned amount or a loose part with no bought-for shows the server's message under the field.

**Verification:**
- [x] Tests: add bundle, add part in it, move a part out (bought-for required), delete with confirmation
- [x] Manual: SPEC success criterion 7 on the live site after merge

**Dependencies:** T21
**Files:** `frontend/src/components/PartsTable.tsx`, `PartRow.tsx`, a new `BundleRow.tsx`, `frontend/src/api.ts`, tests
**Scope:** M

### Checkpoint 5: Bundles
- [x] SPEC success criterion 7 passes on the live site
- [x] All tests pass on `main`

## Phase 7: Maintenance

### - [x] T23: End-to-end test of the main flow in CI

**Description:** One Playwright test replaces the manual click-through after changes: sign
up, create a build, add loose parts, add a bundle with parts inside, set a selling price,
check totals, profit and the checklist, delete the build. Runs at desktop and 375px, against
Django and Vite on a throwaway Postgres, as a third required CI check.

**Acceptance criteria:**
- [x] `npm run e2e` passes locally at both widths.
- [x] The `e2e` CI job passes and is required on `main`; a failure uploads the trace and report.
- [x] Breaking the totals on the server (e.g. counting a bundled part's amount) turns it red.

**Verification:**
- [x] Repeated local runs pass (within the sign-up rate limit)
- [x] Unit tests, lint and build still pass; Vitest doesn't pick up `e2e/`

**Dependencies:** None (new dev dependency `@playwright/test`, approved)
**Files:** `frontend/playwright.config.ts`, `frontend/e2e/flip.spec.ts`, `.github/workflows/ci.yml`, `frontend/package.json`, configs, README
**Scope:** M

## Phase 8: Demo account

### - [x] T24: Demo accounts in the API

**Description:** `POST /api/auth/demo/` makes a user named `demo-<random>` with no usable
password, fills it with the two sample builds, and returns `{token, username}` (201). It shares
the auth rate limit. Before creating one, it deletes demo users older than 24 hours. Token auth
refuses a demo user older than 24 hours (401), whatever the token's age. Sign-up refuses
usernames starting with `demo-`. Documented in the API docs and SPEC.

**Acceptance criteria:**
- [x] A demo request returns a working token; the account has a sold build (all six required
      slots, a bundle, two extra costs, a profit) and an in-progress build (required slots
      missing, no selling price).
- [x] Two demo accounts never see each other's builds; a demo account can edit and delete its own.
- [x] A demo user older than 24 hours gets 401, and is deleted (with its builds) by the next
      demo request; a real user named like `demo-…` with a password is never deleted.

**Verification:**
- [x] Tests: sample totals match hand-calculated values; expiry; cleanup; sign-up refuses `demo-`; rate limit shared
- [x] `spectacular --validate --fail-on-warn` passes

**Dependencies:** None
**Files:** `backend/builds/auth.py`, `backend/builds/authentication.py`, a new `backend/builds/demo.py` (sample data), `backend/config/urls.py`, tests
**Scope:** M

### - [x] T25: "Try the demo" in the UI

**Description:** A "Try the demo" button on the log-in and sign-up pages calls the endpoint and
saves the session like a log-in. While the username starts with `demo-`, a banner under the
header says it's a demo, deleted after 24 hours, with a "Sign up" button that ends the demo and
opens `/signup`. A second e2e test clicks "Try the demo" and checks both sample builds appear.

**Acceptance criteria:**
- [x] One click from `/login` or `/signup` lands on the builds list with both sample builds.
- [x] The banner shows only for demo accounts, at desktop and 375px; its "Sign up" opens sign-up logged out.
- [x] Errors (rate limit, server asleep) show the same messages as log-in.

**Verification:**
- [x] Tests: button calls the endpoint and saves the session; banner only for `demo-` users
- [x] e2e: demo test passes at both widths
- [x] Screenshots: log-in page and banner, desktop and 375px, light and dark

**Dependencies:** T24
**Files:** `frontend/src/api.ts`, `frontend/src/pages/Login.tsx`, `frontend/src/App.tsx`, tests, `frontend/e2e/`
**Scope:** M

### Checkpoint 6: Demo account
- [x] SPEC success criterion 8 passes on the live site
- [x] All tests pass on `main`

## Phase 9: Price lookup

Spec: [specs/price-lookup.md](price-lookup.md). No new dependencies.

### - [x] T26: Shop catalogue copy

**Description:** A `ShopProduct` model (shop, title, url, price, in_stock, updated_at; unique
shop + url) and `builds/prices.py`, which pages through a shop's `/products.json?limit=250`
with `urllib.request` (honest user-agent, 1 s apart, 30 s timeout) and keeps only those
fields: the cheapest variant's price as `Decimal`, `in_stock` if any variant is available.
`manage.py refresh_shop_prices [--shop NAME]` replaces each shop's rows in one transaction
only after every page downloaded. Read-only in the admin, so the copy can be checked.

**Acceptance criteria:**
- [x] A failed page, or zero products, keeps the shop's old copy and the command exits non-zero.
- [x] One shop failing still refreshes the other.
- [x] Only `/products.json` is requested, always with the app's user-agent.
- [x] Prices are `Decimal`, parsed from the JSON's strings.

**Verification:**
- [x] Tests (with `urlopen` mocked, no real shop): parsing, paging until an empty page, replace, failure keeps the copy, user-agent and path
- [x] Manual: run the command once locally against both shops; note PC Express's size and time; check the copy in the admin

**Dependencies:** None
**Files:** `backend/builds/models.py`, a new migration, `backend/builds/prices.py`, `backend/builds/management/commands/refresh_shop_prices.py`, `backend/builds/admin.py`, tests
**Scope:** M

### - [x] T27: Search API

**Description:** `GET /api/prices/?q=` returns up to 20 products whose title contains every
word of `q` (case-insensitive), in stock first, then cheapest first, plus `updated_at` (the
oldest shop refresh, or `null`). Needs a token. Documented with drf-spectacular. specs/app.md's API
table and out-of-scope line point to the price lookup spec.

**Acceptance criteria:**
- [x] `q` under 2 characters (trimmed) → 400 under `q`; no token → 401.
- [x] Matching, ordering, the 20 limit and `updated_at` behave as in the spec.

**Verification:**
- [x] Tests: each criterion above
- [x] `spectacular --validate --fail-on-warn` passes

**Dependencies:** T26
**Files:** `backend/builds/views.py`, `backend/builds/serializers.py`, `backend/config/urls.py`, tests, `specs/app.md`
**Scope:** S

### - [x] T28: "Find prices" in the part form

**Description:** A "Find prices" link-style button next to Listed price in `PartForm` opens
`PriceLookup`: a search prefilled with the part's name, results (name, shop, price, "Out of
stock", a "View" link in a new tab), "Prices from <date>", and the no-matches, failed and
not-loaded-yet messages. Choosing a result fills Listed price and Shop and closes the panel,
without saving. Esc or Close closes it without cancelling the part edit.

**Acceptance criteria:**
- [x] Works when adding and editing a part, including a bundled part.
- [x] Typing a price by hand works exactly as before.
- [x] Usable at 375px without horizontal scrolling; keyboard-only works.

**Verification:**
- [x] Vitest: prefill; choosing fills price and shop without saving; failed and no-matches messages; Esc keeps the edit open; manual price still works
- [x] Screenshots: desktop and 375px, light and dark, against a local copy from T26

**Dependencies:** T27
**Files:** `frontend/src/api.ts`, a new `frontend/src/components/PriceLookup.tsx`, `frontend/src/components/PartRow.tsx`, tests
**Scope:** M

### - [x] T29: Daily refresh on GitHub Actions

**Description:** `.github/workflows/refresh-prices.yml` runs `refresh_shop_prices` daily at
18:00 UTC and on `workflow_dispatch`, with `DATABASE_URL` from a repository secret (already set
by the user on 2026-10-29 in the repo's Settings → Secrets → Actions). README covers
the job, the secret, and re-enabling it after GitHub's 60-day pause.

**Acceptance criteria:**
- [x] A manual run fills the production copy, and the live search returns both shops.
- [x] The run's log never shows the connection string.

**Verification:**
- [x] `gh workflow run refresh-prices.yml`, then `gh run watch`: green
- [x] Search "rtx 3060" on the live site

**Dependencies:** T26 deployed (its migration live on Neon)
**Files:** `.github/workflows/refresh-prices.yml`, `README.md`
**Scope:** S

### Checkpoint 7: Price lookup
- [x] price lookup spec success criteria 1–6 pass on the live site (criterion 5: the scheduled runs of 2026-10-29 and 2026-10-30 were green)
- [x] All tests pass on `main`

## Phase 10: Part search pop-up

Spec: [specs/price-lookup.md, part 2](price-lookup.md#part-2-part-search-pop-up).
No new dependencies, no migration.

### - [x] T30: Short names in the search API

**Description:** `shorten(title)` in `builds/prices.py` applies the spec's rules in order:

1. Drop the symbols.
2. Cut at the first separator.
3. Drop the noise words and codes.
4. Keep at most 10 words.

`ShopProductSerializer` gains a read-only `short_title` from it, documented like the other
fields. `api.ts`'s `ShopProduct` type gets `short_title`. Nothing is stored.

**Acceptance criteria:**
- [x] The spec's example table passes, plus one case per rule (separator cut, brackets, 2+
  hyphen codes, long SKUs, GDDR, bus width, GHz, filler words, "Solid State Drive" → "SSD",
  the 10-word cap).
- [x] A title that would shorten to nothing falls back to the full title.
- [x] `/api/prices/` results include `short_title`; matching, order and the 20 cap are unchanged.

**Verification:**
- [x] Backend tests: the table above, the empty fallback, `short_title` in the response
- [x] `spectacular --validate --fail-on-warn` passes
- [x] Manual: run `shorten()` over the local copy and skim a sample of graphics cards, RAM,
  power supplies and motherboards (no shop is fetched)

**Dependencies:** None
**Files:** `backend/builds/prices.py`, `backend/builds/serializers.py`, `backend/builds/test_prices.py`, `frontend/src/api.ts`
**Scope:** S

### - [x] T31: The Part box's search pop-up

**Description:** A `PartSearch` component replaces the Part input in `PartForm`. It's a
WAI-ARIA 1.2 combobox with a listbox pop-up.

- **Search:** 300 ms after typing stops, with 2+ characters, it calls `findPrices`. Only the
  newest answer counts.
- **Rows:** up to 8, each showing:
  - the short name, with the shop's full name under it in muted text
  - the price, the shop and "Out of stock"
- **Keys:**
  - Down/Up move through the rows.
  - Enter picks only an active row; otherwise it saves the part.
  - Esc closes only the pop-up.
  - Tab or clicking away closes it.
- **Picking** fills Part, Listed price and Shop, closes the pop-up and leaves the cursor at
  the end of Part.
- **Failures:** a failed or empty search shows nothing.
- **Style:** `surface` background, `line-strong` border, 4px radius, no shadow.

**Acceptance criteria:**
- [x] Works when adding and editing, including a bundled part; the add row's pop-up is closed after a save.
- [x] Typing a name and pressing Enter (no active row) saves, exactly as before; Esc twice cancels.
- [x] Opens only from typing, never just from focus.
- [x] Keyboard-only works; `aria-expanded`, `aria-controls`, `aria-activedescendant` and the option roles are right.
- [x] Usable at 375px without horizontal scrolling, light and dark.

**Verification:**
- [x] Vitest (fake timers):
  - no request under 2 characters or before the pause
  - row contents
  - Down + Enter fills the three fields and doesn't save
  - Enter with no active row saves
  - Esc closes only the pop-up
  - a stale answer is ignored
  - a failure shows nothing
- [x] E2E (`e2e/prices.spec.ts`, `/api/prices/*` routed to a fixture): Enter with no active
  row saves the part; Down + Enter fills and doesn't save
- [x] Screenshots: desktop add row, desktop edit, 375px, light and dark, against the local copy

**Dependencies:** T30 (for `short_title`; deploy T30 first so the live pop-up has it)
**Files:** a new `frontend/src/components/PartSearch.tsx`, `frontend/src/components/PartRow.tsx`, a new `frontend/src/components/PartSearch.test.tsx`, `frontend/e2e/prices.spec.ts`
**Scope:** M

### Checkpoint 8: Part search pop-up
- [x] part 2's success criteria 1–5 pass on the live site (by the author, 2026-11-19; for
  criterion 3, the keyboard alone, with the screen reader left to the box below)
- [ ] Manual, by the author: with Orca on, typing in Part announces the rows found, and Down reads each row (criterion 3)
- [x] All tests pass on `main` (CI on 7d511d6)

## Phase 11: Builds summary

Spec: [specs/builds-summary.md](builds-summary.md). No migration, no new
dependencies.

### - [x] T32: Summary API and the demo's sale dated today

**Description:** `BuildViewSet.summary`, an `@action(detail=False)` at `GET
/api/builds/summary/`. It reuses the viewset's owner filter and prefetching, and sums the
model's `profit` and `total_cost` in Python (the spec's [The numbers](builds-summary.md#the-numbers)):

- `this_month`: Sold builds whose `sold_at` is in `timezone.localdate()`'s month
- `all_time`: every Sold build
- `tied_up`: unsold builds with `total_cost` above ₱0

A `BuildsSummarySerializer` gives the response its shape and drf-spectacular schema (summary,
description, example). `demo.py` dates the sample sale `timezone.localdate()`. `api.ts` gets
`getBuildsSummary()` and the `BuildsSummary` type.

**Acceptance criteria:**
- [x] On a mix of builds, each figure matches the spec's rules: a sold build without a price
  counts in "sold" but adds ₱0, one without a date counts only in All time, a loss is
  negative, and an empty Planning build isn't in Tied up.
- [x] With the date mocked in Manila time, a sale on the last day of last month isn't in This
  month, and one on the 1st is.
- [x] Bundles count once and extra costs are included, the same as `totals`.
- [x] Only the user's own builds count; 401 without a token; the query count doesn't grow
  with the number of builds.
- [x] A new demo's summary has its sold build in This month.

**Verification:**
- [x] `python manage.py test` and `ruff check . && ruff format --check .`
- [x] `python manage.py spectacular --validate --fail-on-warn`
- [x] Manual: `curl` the endpoint for a local demo account

**Dependencies:** None
**Files:** `backend/builds/views.py`, `backend/builds/serializers.py`, `backend/builds/demo.py`, `backend/builds/tests.py`, `frontend/src/api.ts`
**Scope:** S

### - [x] T33: The summary line on the builds list

**Description:** A `BuildsSummary` component between the builds list's header and table,
loaded at the same time as the list:

- Three labelled figures in a row: "This month", "All time", "Tied up". Each has the amount
  in tabular figures and a small muted line ("2 sold", "in 3 builds").
- Profit uses `formatSignedMoney` and `profitColor`, like the table. Hairlines only: no
  card, shadow or accent colour.
- While loading, a placeholder of the same height. If the request fails, the summary is left
  out and the list works as usual.
- With no builds, no summary: the empty state stays as it is.

**Acceptance criteria:**
- [x] The figures and small lines come from the API, with no money math in the browser.
- [x] Singular and plural: "1 sold", "in 1 build".
- [x] A loss shows a sign in the loss colour.
- [x] Usable at 375px without horizontal scrolling, light and dark.

**Verification:**
- [x] Vitest: figures from a fixture; a loss; singular and plural; no summary with no
  builds; a failed summary request leaves the list working
- [x] `npm test`, `npm run lint`, `npx tsc -b`
- [x] Screenshots: desktop and 375px, light and dark, with a local demo

**Dependencies:** T32 (for the endpoint; deploy T32 first so the live line has data)
**Files:** a new `frontend/src/components/BuildsSummary.tsx`, a new `frontend/src/components/BuildsSummary.test.tsx`, `frontend/src/pages/BuildsList.tsx`
**Scope:** S

### Checkpoint 9: Builds summary
- [x] The spec's success criteria 1–4 pass on the live site (2026-11-07: a fresh demo shows
  This month +₱4,200.00 / 1 sold and Tied up ₱21,300.00 / in 1 build, matching both build
  pages; no sideways scrolling at 375px or 320px. Criterion 4, a failed summary, is proven
  by the frontend tests rather than by breaking the live API.)
- [x] All tests pass on `main` (CI on `acd24ec`)

## Phase 12: CI speedups

Spec: [specs/ci-speedups.md](ci-speedups.md). Only
`.github/workflows/ci.yml` changes; the job names stay.

### - [x] T34: Cache Playwright's Chromium, cancel superseded PR runs, job time limits

**Acceptance criteria:**
- [x] The e2e job caches `~/.cache/ms-playwright` under the installed Playwright version, and
  on a hit installs only the system packages.
- [x] A new push to a PR cancels its older run; runs on `main` are never grouped.
- [x] Time limits: backend 10, frontend 10, e2e 20 minutes.
- [x] The jobs are still `backend`, `frontend` and `e2e`.

**Verification:**
- [x] This PR's three checks pass; its e2e log shows a cache miss and the full install

**Dependencies:** None
**Files:** `.github/workflows/ci.yml`
**Scope:** XS

### Checkpoint 10: CI speedups (done)
- [x] After the merge, the next PR's e2e log shows a Chromium cache hit (PR #51, 2026-11-06:
  `Cache hit for: playwright-ubuntu24-1.64.1`)
- [x] A PR that gets a second push mid-run ends with only the newest run finished (PR #79,
  2026-11-12: the run for `7e62498` was cancelled by the second push; `e4742a6`'s passed)
- [x] Every merge on `main` keeps its own run, and Render still deploys after it (#76–#80 each
  have their own passing run on `main`, none cancelled; after #50, the public-ids and
  part-condition migrations reached the live API, Checkpoints 12 and 13)

## Phase 13: Copy listing

Spec: [specs/copy-listing.md](copy-listing.md). Frontend only: no API,
migration or new dependency.

### - [x] T35: Copy listing: the post, the dialog and the header button

**Description:**
- `listingText(build)` in a new `frontend/src/listing.ts` writes the post from the build the
  page already has: the name, a blank line, one `Label: name` line per filled slot in
  `buildSlots()` order, then "Other", then a blank line and `Price: ₱32,000`.
- A new `ListingDialog`, built like `NewBuildDialog` with `useModal()`: a "Listing" text box
  holding the post, Close, and Copy (primary, focused). Copy writes the box's current text
  with `navigator.clipboard.writeText` and says "Copied"; if that fails, it selects the text
  and says to press Ctrl+C or use the phone's Copy.
- A **Copy listing** button (secondary) beside Delete build in `BuildHeader`. The dialog is
  rendered only while open, so each open starts from a freshly made post.

**Acceptance criteria:**
- [x] The demo's sold build gives exactly the spec's example post.
- [x] Empty slots are left out; the same name twice is `2× name`; different names in a slot are
  joined with ` + `; a bundle's parts are listed; "Other" comes last.
- [x] `₱32,000` for whole pesos, `₱32,000.50` otherwise; no price line (and no blank line before
  it) without a selling price.
- [x] Bought-for, listed prices, shops, bundle prices, extra costs, profit, status and notes
  never appear.
- [x] An edited text is what gets copied; closing and reopening shows the generated post again.
- [x] A failed copy selects the text and shows the Ctrl+C message.
- [x] Usable at 375px without horizontal scrolling, light and dark.

**Verification:**
- [x] Vitest: `listing.test.ts` for each rule above, including a build with every private field
  set; `ListingDialog.test.tsx` with `navigator.clipboard` stubbed (opens with the post and Copy
  focused, edit then copy, "Copied", failed copy, reopen resets)
- [x] `npm test`, `npm run lint`, `npx tsc -b`
- [x] Screenshots: desktop and 375px, light and dark, with a local demo
- [x] Manual: copy from a local demo in Chromium; the clipboard held exactly the spec's post,
  and Enter copied straight away (Copy had the focus)

**Dependencies:** None
**Files:** a new `frontend/src/listing.ts`, a new `frontend/src/listing.test.ts`, a new `frontend/src/components/ListingDialog.tsx`, a new `frontend/src/components/ListingDialog.test.tsx`, `frontend/src/components/BuildHeader.tsx`
**Scope:** S

### Checkpoint 11: Copy listing
- [x] The spec's success criteria 1–4 pass on the live site (including a paste on a phone)
  (2026-11-07: on a fresh demo's sold build, Copy had the focus and the clipboard held exactly
  the spec's post; no sideways scrolling at 1280px or 375px, light and dark; the author's
  phone copied it correctly. Criterion 2, edits copied and reset on reopen, is proven by the
  frontend tests.)
- [x] All tests pass on `main` (CI on `8518651`)

## Phase 14: Public ids

Spec: [specs/public-ids.md](public-ids.md). One migration, no new
dependencies.

### - [x] T36: The frontend takes any id, as a string

**Description:** ids become strings in `api.ts` (`id`, `build`, `bundle`) and in the test
fixtures. `BuildDetail` drops its "positive integer" check and sends whatever is in the URL
to the API; a 404 shows "Build not found". Nothing checks an id's format, and ids are compared
as strings, so this works with today's integer API and with UUIDs.

**Acceptance criteria:**
- [x] `/builds/abc` asks the API and shows "Build not found" after its 404.
- [x] Against today's integer API, every page works as before (the build page loads, saves,
  refetches and doesn't get stuck on "loading" when the param is "12" and the build's id is 12).
- [x] No `Number(...)` on an id anywhere in the frontend.
- [x] The URL's id is encoded into the API path, so a crafted link can't reach another
  endpoint (found while building: `Number()` used to clean it)

**Verification:**
- [x] `npm test`, `npm run lint`, `npx tsc -b`
- [x] e2e against the real, still-integer API passes unchanged (locally, 14/14; CI on the PR)

**Dependencies:** None
**Files:** `frontend/src/api.ts`, `frontend/src/pages/BuildDetail.tsx`, `frontend/src/pages/BuildDetail.test.tsx`, `frontend/src/test/fixtures.ts`, the other `*.test.tsx` with numeric ids
**Scope:** S (mostly mechanical: about 48 numeric ids in 11 test files)

### - [x] T37: Public UUIDs in the database and the API

**Description:**
- `public_id = UUIDField(unique=True, editable=False, db_default=RandomUUID())` on `Build`,
  `Part`, `Bundle` and `ExtraCost`, in one migration.
- Serializers: `id` reads `public_id`; `build` and `bundle` are slug fields on `public_id`,
  keeping the owner-filtered querysets.
- Viewsets: `lookup_field = "public_id"`, `lookup_url_kwarg = "id"`.
- API docs examples use UUIDs.
- specs/app.md's API table and data model say UUID.

**Acceptance criteria:**
- [x] No response of the four resources (list, detail, create, update, and nested in the
  build detail) has an integer `id`, `build` or `bundle`.
- [x] Integer and malformed ids give 404 on every detail path; another user's UUID gives 404,
  and in a body it's "object does not exist".
- [x] Rows that existed before the migration each get a different UUID; an insert without
  `public_id` gets one from the database.
- [x] `number`, totals, the builds summary and the query counts are unchanged. (Naming a
  related record by UUID needs its row: joined in every queryset, and the parts, bundles
  and extra costs lists now have query-count tests too.)
- [x] A malformed `build`/`bundle` in a body is a 400, not a 500 (DRF's slug field doesn't
  catch Django's own UUID error; `PublicIdField` does)

**Verification:**
- [x] `python manage.py test`, `ruff check . && ruff format --check .`,
  `python manage.py makemigrations --check`, `python manage.py spectacular --validate --fail-on-warn`
- [x] `python manage.py migrate` then `migrate builds 0006` then `migrate` on local data (359
  rows): every row got its own UUID, and it reverses and re-applies cleanly
- [x] e2e locally against the new API (14/14; the flip spec's URL check now requires a UUID);
  a local demo opens builds at UUID URLs, `/builds/1` is not found, and no API response
  carried an integer id

**Dependencies:** T36 deployed
**Files:** `backend/builds/models.py`, a new `backend/builds/migrations/0007_*.py`, `backend/builds/serializers.py`, `backend/builds/views.py`, `backend/builds/tests.py`, `specs/app.md`
**Scope:** M

### Checkpoint 12: Public ids
- [x] The spec's success criteria 1–4 pass on the live site: an existing build opens at its
  UUID URL, its old integer URL shows not found, and no request failed during the deploy
  (2026-11-07: a demo made just before the merge had builds 57 and 56; after the deploy they
  were `d2e586b6-…` and `3447f38f-…` with their numbers and totals unchanged. The build opened
  and saved at its UUID URL in the browser, `/builds/57` showed not found, `/api/builds/57/`
  and `/api/builds/nope/` were 404, and the detail and the parts, bundles and extra costs
  lists carried no integer ids. No 5xx in the browser session; Render's own deploy log
  wasn't checked.)
- [x] All tests pass on `main` (CI on `c76675f`)

## Phase 15: Part condition

Spec: [specs/part-condition.md](part-condition.md). One migration, no new
dependencies.

### - [x] T38: Set and see a part's condition (field, API, form, table)

**Description:**
- `Part.Condition` (`new`, `like_new`, `good`, `fair`, with Facebook's labels) and
  `Part.condition`, a `CharField` with `blank=True, db_default=""`; migration `0008` adds the
  column with `DEFAULT ''`.
- `condition` in `PartSerializer`, optional, with help text listing the values.
- `CONDITIONS` and `PartCondition` in `api.ts`; `Part.condition: PartCondition | ""`.
- `PartForm`: a Condition select after Category ("Not set", then the four labels); it's sent
  on save and cleared after adding, like the other fields.
- `PartItem`: the short label ("New", "Like new", "Good", "Fair") muted, right after the
  name, on the phone card and the desktop row. Nothing when blank or missing.

**Acceptance criteria:**
- [x] Create without `condition` gives `""`; each value saves on create and `PATCH`; `""`
  clears it; an unknown value is a 400 on `condition`.
- [x] A raw insert that leaves out `condition` gets `""`.
- [x] Picking a condition and saving shows its short label after the part's name; editing
  shows the saved condition; "Not set" clears it.
- [x] After adding a part, the form's condition is back to "Not set".
- [x] A part without a condition (or from an API that doesn't send one) looks as it does today.
- [x] Fits 375px without horizontal scrolling, light and dark, with a long name.
- [x] "Used – Like New" shows in full in its select at 375px (found in review: beside
  Category it was cut to "Used – Like N"; on phones Condition now has its own line)

**Verification:**
- [x] `python manage.py test`, `ruff check . && ruff format --check .`,
  `python manage.py makemigrations --check`, `python manage.py spectacular --validate --fail-on-warn`
- [x] `npm test`, `npm run lint`, `npx tsc -b`
- [x] e2e: the flip spec picks a condition for one part and sees its label (locally 14/14;
  CI runs on the PR)
- [x] `migrate` then `migrate builds 0007` then `migrate` on local data: all 357 existing
  parts are `""`, and it reverses cleanly
- [x] Screenshots: the form and the table, desktop and 375px, light and dark, with a long
  name (on a 1280px desktop the extra select moves Cancel/Save onto their own line, as the
  row already wraps)

**Dependencies:** None
**Files:** `backend/builds/models.py`, a new `backend/builds/migrations/0008_*.py`, `backend/builds/serializers.py`, `backend/builds/tests.py`, `frontend/src/api.ts`, `frontend/src/components/PartRow.tsx`, `frontend/src/components/PartsTable.test.tsx`, `frontend/src/test/fixtures.ts`, `frontend/e2e/flip.spec.ts`, `specs/app.md`
**Scope:** M

### - [x] T39: Condition in the Copy listing post, and on the demo's parts

**Description:**
- `listingText` writes each part as `name` or `name (label)` with Facebook's full label,
  then groups those strings as it does now, so repeated parts group only when name and
  condition match.
- The demo's sample parts get conditions: the bundle's parts from Facebook Marketplace are
  used, the parts from shops are new.

**Acceptance criteria:**
- [x] `GPU: RX 6600 8GB (Used – Like New)`; no brackets for a part without a condition.
- [x] Two "8GB DDR4" with the same condition give `2× 8GB DDR4 (New)`; with different ones,
  `8GB DDR4 (New) + 8GB DDR4 (Used – Good)`.
- [x] A build without conditions gives exactly today's post (the spec's example).
- [x] A new demo's builds have both new and used parts.

**Verification:**
- [x] Vitest: `listing.test.ts` for each rule above
- [x] The demo test checks the conditions; `python manage.py test`
- [x] `npm test`, `npm run lint`, `npx tsc -b`
- [x] Manual: a local demo's sold build copies a post with conditions (the bundle's three
  parts "(Used – Good)", the other four "(New)")

**Dependencies:** T38
**Files:** `frontend/src/listing.ts`, `frontend/src/listing.test.ts`, `backend/builds/demo.py`, `backend/builds/tests.py`, `specs/copy-listing.md` (its condition line points to the new spec)
**Scope:** S

### Checkpoint 13: Part condition
- [x] The spec's success criteria 1–4 pass on the live site: a condition set, changed and
  cleared on a demo part shows in the table and the post; parts from before the deploy are
  blank and their posts unchanged; no request failed during the deploy
  (2026-11-07: on a fresh demo at 375px, "Used – Fair", then "Used – Like New", then "Not set"
  on the RX 6600 saved as `fair`, `like_new` and `""`, and the table followed; the post read
  `GPU: RX 6600 8GB (Used – Like New)`; with every condition cleared it was exactly the post
  from before conditions. No sideways scrolling, no 5xx. The author's own parts from before
  the deploy show no labels. Render's deploy log wasn't checked.)
- [x] All tests pass on `main` (CI on the PR's head `443562d`, squashed as `ab36257`)

## Phase 16: Google sign-in

Spec: [specs/google-sign-in.md](google-sign-in.md). One new table, one new
dependency (`google-auth`, approved 2026-11-07).

### - [x] T40: Sign in with Google (new and returning users)

**Description:**
- `google-auth` (with `requests`) pinned in `requirements.txt`; `GOOGLE_CLIENT_ID` from the
  environment in `settings.py`.
- `GoogleAccount` (user one-to-one, unique `sub`, email, connected_at) and migration `0009`.
- `builds/google.py`: `verify(credential)` returns `sub` and `email` via
  `id_token.verify_oauth2_token` with our client id, or raises; `username_for(email)` makes
  the username (allowed characters, numbered when taken, never `demo-`, `user` when empty).
- `GoogleView` at `POST /api/auth/google/`, under the `auth` rate limit:
  - A known `sub` logs that user in (200).
  - A new one creates a user with no usable password plus its `GoogleAccount` (201).
  - Both answer like log-in.
- Frontend:
  - `src/google.ts` loads Google's script once and renders its button.
  - `Login.tsx` shows the button under the form when `VITE_GOOGLE_CLIENT_ID` is set, posts
    the credential, saves the session and goes where a log-in goes.
  - `vercel.json`'s CSP gets Google's GIS origins; `.env.example` gets the id.

**Acceptance criteria:**
- [x] A new Google account gets an account named from its email, and signing in again opens
  the same one.
- [x] Usernames: taken names are numbered, case-insensitively; symbols are dropped; a
  `demo-` start becomes `user-demo-…`; an empty name becomes `user`.
- [x] A bad, expired or wrong-audience token is a 400 on `credential` and creates nothing;
  with no `GOOGLE_CLIENT_ID` it's 400 "isn't set up".
- [x] Google sign-ins count toward the same 10-a-minute limit as log-in.
- [x] Demo cleanup never deletes a Google-only account.
- [x] Without `VITE_GOOGLE_CLIENT_ID`, the log-in and sign-up page looks exactly as today.
- [x] With it, on localhost, signing in with a real Google account lands on the builds list
  (2026-11-08, the author's browser: a new account `seanrei.ethan23`; logging out and in
  with Google again opened the same one. On the iPhone Google refuses localhost's network
  address, as it should: checked live instead.)

**Verification:**
- [x] Backend tests, with Google's verification mocked, plus one that runs `google-auth`'s
  real verification on a token signed by a test key (its key fetch patched)
- [x] `python manage.py test`, `ruff check . && ruff format --check .`,
  `python manage.py makemigrations --check`, `python manage.py spectacular --validate --fail-on-warn`
- [x] Frontend tests with `window.google` stubbed (no id: no button; a credential signs in
  and navigates; an API error shows); `npm test`, `npm run lint`, `npx tsc -b`; the CSP test
- [x] e2e unchanged and passing (no client id in CI): locally 14/14
- [x] Manual: a real Google sign-in on localhost with the author's client id, and the button
  reads "Continue with Google". Found by the author: the script's stand-in button flashed in
  Tagalog first (fixed: the script loads with `?hl=en`), and in dark mode the frame had a
  white backdrop (fixed: its container is `color-scheme: light`)
- [x] Found while building: Google's setup guide recommends `Referrer-Policy:
  strict-origin-when-cross-origin` (was `same-origin`), and the OAuth client needs plain
  `http://localhost` as well as each port; both are in the spec. The button is pinned to
  English (`locale: "en"`), since Google otherwise picked Tagalog/Cebuano from the location.

**Dependencies:** the author's Google Cloud client (for the manual check only)
**Files:** `backend/requirements.txt`, `backend/config/settings.py`, `backend/config/urls.py`, `backend/builds/models.py`, a new `backend/builds/migrations/0009_*.py`, a new `backend/builds/google.py`, `backend/builds/auth.py`, `backend/builds/tests.py`, a new `frontend/src/google.ts`, `frontend/src/api.ts`, `frontend/src/pages/Login.tsx` and its test, `frontend/vercel.json`, `frontend/.env.example`, `README.md`, `specs/app.md`
**Scope:** L (about 15 files, but one path: button to token to session)

### - [x] T41: The Account page: connect and disconnect Google

**Description:**
- `GET /api/auth/me/` adds `google` (`{email}` or `null`), `has_password` and `is_demo`.
- `GoogleConnectView` at `/api/auth/google/connect/`:
  - `POST` links a verified `sub` to the current user, refusing one connected elsewhere, a
    second Google account, and demo users.
  - `DELETE` unlinks it, refusing an account without a password.
- `/account` (`Account.tsx`):
  - Shows the username and a Google row: Google's button to connect, or "Connected as …"
    with Disconnect.
  - Disconnect is only offered with a password.
  - A demo user sees "Sign up for your own account first".
- The header's username links to `/account`.

**Acceptance criteria:**
- [x] A password account connects Google, then a Google sign-in opens that same account.
- [x] A `sub` connected to another user, a second Google account, and a demo user are each
  refused with the spec's message, shown on the page.
- [x] Disconnect works with a password, and is refused (and not offered) without one.
- [x] The username in the header opens Account; Account fits 375px, light and dark.

**Verification:**
- [x] Backend tests for each connect and disconnect case and the new `me` fields
- [x] Frontend tests for each Account state and error; the header link
- [x] All the commands from T40; e2e unchanged and passing
- [x] Manual on localhost with a real Google account: connect, log out, sign in with Google
  (same builds), disconnect
- [x] Screenshots: desktop and 375px, light and dark

**Dependencies:** T40
**Files:** `backend/builds/auth.py`, `backend/config/urls.py`, `backend/builds/tests.py`, `frontend/src/api.ts`, a new `frontend/src/pages/Account.tsx` and its test, `frontend/src/App.tsx`, `specs/app.md`
**Scope:** M

### - [x] T42: Privacy page, and publishing the Google app

**Description:**
- A `/privacy` page anyone can open, logged in or not: what the app stores (the username,
  the Google account's email and id, the builds), that nothing is shared or sold, and how to
  ask for an account to be deleted.
- A "Privacy" link in the log-in page's footer.
- Then the author publishes the Google app: the live site as the homepage URL, `/privacy` as
  the privacy policy URL, verifying the domain if Google asks.

**Acceptance criteria:**
- [x] `/privacy` opens logged out and logged in, and from the log-in page's link.
- [x] It fits 375px, light and dark, and follows the brand guidelines.
- [x] (author) The Google app is published, so any Google account can sign in.

**Verification:**
- [x] Frontend tests for the page and the link
- [x] All the commands from T40; e2e unchanged and passing
- [x] Screenshots: desktop and 375px, light and dark

**Dependencies:** none (publishing needs it live)
**Files:** a new `frontend/src/pages/Privacy.tsx` and its test, `frontend/src/App.tsx`, `frontend/src/pages/Login.tsx`
**Scope:** S

### Checkpoint 14: Google sign-in (done)
- [x] The Google app is published (T42)
- [x] Render has `GOOGLE_CLIENT_ID`; Vercel has `VITE_GOOGLE_CLIENT_ID` and was redeployed
- [x] The spec's success criteria 1–5 pass on the live site: a new Google sign-in, connecting
  a password account and signing in with Google to its builds, disconnecting, a second
  account refused, and password log-in, sign-up and the demo unchanged (checked by the author, including on an iPhone, 2026-11-10)
- [x] All tests pass on `main`

## Phase 17: Footer

Spec: [specs/footer.md](footer.md). Frontend only.

### - [x] T43: A footer on every page, at the bottom of the window on short pages

**Description:**
- `App.tsx`: the header, demo banner, page and footer in a column at least as tall as the
  window (`min-h-dvh`); the page part grows.
- `Footer` in `App.tsx`: a hairline above; "© 2026 Seanrei Valdeabella" left, "Privacy ·
  GitHub" right from 640px, stacked (links first) below; small, muted, focus rings; the same
  side padding as the header.
- `Login.tsx`: its own Privacy link goes.
- `specs/app.md` (Screens) and `specs/design/brand.md` (Components) mention the footer.

**Acceptance criteria:**
- [x] Every page, logged in or out, shows the footer with the © line, Privacy (`/privacy`) and
  GitHub (the repo).
- [x] On short pages it sits at the bottom of the window; on long pages after the content;
  it's never fixed.
- [x] The log-in page has exactly one Privacy link, in the footer.
- [x] It fits at 375px (stacked) and desktop (one line), light and dark.

**Verification:**
- [x] Frontend tests: the footer logged out and logged in, with both links; the privacy test
  uses the footer's link
- [x] The flip e2e test checks the footer's bottom is the window's bottom on the sign-up page
  (desktop and 375px)
- [x] `npm test`, `npm run lint`, `npx tsc -b`, `npx prettier --check src`, `npx playwright test`
- [x] Screenshots: Log in, a builds list and a long build page; desktop and 375px; light and
  dark

**Dependencies:** none
**Files:** `frontend/src/App.tsx`, `frontend/src/pages/Login.tsx`, `frontend/src/App.test.tsx`, `frontend/e2e/flip.spec.ts`, `specs/app.md`, `specs/design/brand.md`
**Scope:** S

### Checkpoint 15: Footer (done)
- [x] The footer spec's success criteria 1–4 pass on the live site, at desktop and on the
  author's phone (checked by the author, 2026-11-10, with the new favicon and the GitHub and
  LinkedIn logos from #71)
- [x] All tests pass on `main` (CI on 330581b)

## Phase 18: Row inset

Spec: [specs/row-inset.md](row-inset.md). Frontend only.

### - [x] T44: Every hairline row insets its content 12px from both ends

**Description:**
- `px-3` on the rows of: the build checklist (`BuildChecklist.tsx`); the Summary's Profit
  block and amounts (`Summary.tsx`); the Parts column heads and Total row (`PartsTable.tsx`),
  part rows (`PartRow.tsx`) and bundle rows (`BundleRow.tsx`) in view mode; extra cost rows
  (`ExtraCosts.tsx`); the "Find prices" results (`PriceLookup.tsx`); the builds list's phone
  cards and loading rows (`BuildsList.tsx`, `sm:px-3` becomes `px-3`).
- Edit boxes keep the full row width; headings, the progress bar, heading buttons and the
  builds summary's stat strip stay flush.
- `specs/design/brand.md`: rows inset 12px from their hairlines; headings flush.
- Found while building: the Summary's Profit figure (no wrap) no longer fit its narrower box,
  so it sizes itself to the box (`min(60px, N cqi)`, N by its length) instead of 60/48px by
  length. The empty states under the lines get the inset too.

**Acceptance criteria:**
- [x] No row text touches either end of its hairlines, at 1280px and 375px
- [x] Headings, the progress bar and the heading buttons haven't moved
- [x] The Parts column heads, rows and Total row still line up
- [x] An open edit box still spans the row's full width
- [x] Nothing wraps newly or scrolls sideways at 375px; at 320px the build page now fits
  (before, the Profit figure pushed it wider and cut off "Add" and the delete icons), so
  "Add bundle" and long part names wrap there instead. Every page still scrolled 11px
  sideways at 320px, as before; that was the header, fixed in #74

**Verification:**
- [x] `npm test` (153), `npm run lint`, `npx tsc -b`, `npx prettier --check src`,
  `npx playwright test` (14), unchanged tests, all passing
- [x] Screenshots before and after: a build page with parts, a bundle, an extra cost and a
  selling price; a part being edited with prices found; the builds list. 1280px and 375px,
  light and dark; 320px for the wrap check

**Dependencies:** none
**Files:** `frontend/src/components/BuildChecklist.tsx`, `Summary.tsx`, `PartsTable.tsx`, `PartRow.tsx`, `BundleRow.tsx`, `ExtraCosts.tsx`, `PriceLookup.tsx`, `frontend/src/pages/BuildsList.tsx`, `specs/design/brand.md`
**Scope:** S (one class per row)

### Checkpoint 16: Row inset (done)
- [x] The row-inset spec's success criteria 1–5 pass on the live site, at desktop and on the
  author's phone (checked by the author, 2026-11-12)
- [x] All tests pass on `main` (CI on 519b8c7)

## Phase 19: Share card

Spec: [specs/share-card.md](share-card.md). Frontend only.

### - [x] T45: A shared link shows a card; search shows the name and line

**Description:**
- `frontend/index.html`: after `<title>`, the description, the canonical link, and `og:type`,
  `og:site_name`, `og:title`, `og:description`, `og:url`, `og:image` (+ width, height, alt),
  as in the spec. Absolute URLs; the description and `og:description` are the same line.
- `frontend/public/og-image.png`: a fresh screenshot of a local demo account's builds list,
  light theme, at a 1200×630 viewport (the README's is from 2026-10-27, before the summary,
  logo and row inset). Under 1 MB.
- `frontend/public/robots.txt`: `User-agent: *` / `Allow: /`.
- `frontend/src/csp.test.ts`: one test, written first, that the tags are in `index.html`,
  `og:image` is the absolute URL of `/og-image.png`, and the PNG exists at 1200×630 (read
  from its header).
- Found while building: the image is 48 KB; the demo banner and a `demo-…` username show,
  as the spec allows.

**Acceptance criteria:**
- [x] `npm run build` puts `og-image.png` and `robots.txt` in `dist/`, and `dist/index.html`
  has every tag
- [x] The image shows the two sample builds and the summary, nothing personal, light theme
- [x] The description is under 155 characters and ends "Try the demo, no sign-up needed."

**Verification:**
- [x] `npm test` (155), `npm run lint`, `npx tsc -b`, `npx prettier --check src index.html`,
  `npm run build`, `npx playwright test` (14), all passing
- [x] The new test failed before the tags and image existed (no description)
- [x] Look at `og-image.png` at full size and as a ~500px-wide card

**Dependencies:** none
**Files:** `frontend/index.html`, `frontend/public/og-image.png`, `frontend/public/robots.txt`, `frontend/src/csp.test.ts`, `specs/share-card.md`
**Scope:** S

### Checkpoint 17: Share card (done)
- [x] The share-card spec's success criteria 1, 2, 4 and 5 pass on the live site; criterion 3
  couldn't be seen (by the author, 2026-11-12). Facebook's Sharing Debugger and LinkedIn's
  Post Inspector show the card. Messenger (web) shows links as their bare domain in that
  chat (ours and a GitHub link), so criterion 3 depends on Messenger; Meta's crawlers get
  the page with every tag (checked with their user agents)
- [x] All tests pass on `main` (CI on 6fc80f0)

## Phase 20: Account management, part 1

Spec: [specs/account-management.md](account-management.md). No migration, no
new dependencies.

### - [x] T46: Change your username on Account

**Description:**
- `PATCH /api/auth/me/ {username}` (`backend/builds/auth.py`): the sign-up rules, reusing
  `SignupSerializer.validate_username`, except that the user's own account doesn't count as
  taken, so changing only the case works. Demo users `403`. Documented with `extend_schema`.
- Account (`Account.tsx`): a Username section above Google: the name and "Change", which opens
  one field with Save and Cancel. On save, the stored session's username (`auth.ts`) updates so
  the header follows.
- specs/app.md's auth table gets the endpoint.
- Tests first, in `tests.py` and `App.test.tsx`.
- Built 2026-11-17: sign-up and rename share `UsernameSerializer`. A taken name gets sign-up's
  "That username is taken.", not the design caption's Django text. Demo accounts see the
  approved "can’t change their account" line in place of every section, Google's included.
  The schema shows the PATCH body as `PatchedUsernameRequest` (drf-spectacular makes every
  PATCH body partial); the API still requires `username`.

**Acceptance criteria:**
- [x] A new username shows in the header at once, and logging in works with it, not the old one
- [x] A name taken by another account in any case, or one starting with `demo-`, is refused
  with the sign-up message; changing only your own name's case works
- [x] A demo user gets `403`, and the page shows the existing "sign up first" line

**Verification:**
- [x] Standard verification, plus `makemigrations --check` and `spectacular --validate
  --fail-on-warn`
- [x] Manual: rename on the local copy at desktop and 375px, light and dark

**Dependencies:** none
**Files:** `backend/builds/auth.py`, `backend/builds/tests.py`, `frontend/src/api.ts`, `frontend/src/pages/Account.tsx`, `frontend/src/App.test.tsx`, `specs/app.md`, `specs/account-management.md`
**Scope:** S

### - [x] T47: Change your password on Account

**Description:**
- `POST /api/auth/password/ {current_password, new_password}`: `check_password`, Django's
  `validate_password`, `set_password`, then the user's `Token` is deleted and a new one returned
  through `token_response`, so every other device is logged out. The `auth` rate limit. An
  account without a usable password (Google-only) `400`; demo `403`.
- Account: a Password section: "Change" opens Current password and New password
  (`current-password`, `new-password` autocomplete). On save the new token is stored. Google-only
  accounts see "You log in with Google" instead.
- specs/app.md's auth table gets the endpoint. Tests first.
- Built 2026-11-17: Account's sections are now regions named by their headings (both rows
  have a "Change" button). Tabs follow each other's session through the `storage` event;
  without it, a second tab's 401 on the old token cleared the stored session, so this browser
  was logged out on reload. The manual check used a second tab plus `curl` with the old
  token as the other device.

**Acceptance criteria:**
- [x] A wrong current password is refused on `current_password`; a weak new one gets the
  validators' messages on `new_password`
- [x] After a change, the old token gets `401` and this browser stays logged in
- [x] Google-only accounts can't change a password (`400`, and no form); demo `403`

**Verification:**
- [x] Standard verification, plus `spectacular --validate --fail-on-warn`
- [x] Manual: two browsers logged in locally; a change in one logs the other out

**Dependencies:** none (after T46 only to avoid conflicts in `Account.tsx`)
**Files:** `backend/builds/auth.py`, `backend/config/urls.py`, `backend/builds/tests.py`, `frontend/src/api.ts`, `frontend/src/pages/Account.tsx`, `frontend/src/App.test.tsx`, `specs/app.md`
**Scope:** S

### Checkpoint 18: Account management, part 1 (done)
- [x] The spec's success criterion 1 passes on the live site (a second browser is logged out
  after a password change), at desktop and 375px, light and dark (by the author, 2026-11-18)
- [x] All tests pass on `main` (CI on c6d77f6)

## Phase 21: Account management, part 2

Spec: [specs/account-management.md](account-management.md). One migration
(`0010`, an index); no new Python package (Brevo over Django's SMTP backend).

### - [x] S1: Brevo set up and tested (the author, outside the code)

- [x] A Brevo account, with the sender address verified (`pcflippertoolkit@gmail.com`,
  2026-11-18)
- [x] An SMTP key; Render's environment has `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`,
  `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL` and `SITE_URL`. (Key made
  2026-11-18; it expires on 2027-11-18, or after 90 days unused, so a quiet stretch can stop
  emails until a new key is made. Set in Render and redeployed by the author, 2026-11-18.)
- [x] A test email lands in a Gmail inbox and one other provider's inbox, not spam. If not,
  stop and decide (a domain of our own, another sender) before T49 merges. **Decided
  2026-11-18:** the Gmail inbox got it; mail-tester scored 5.5/10. Brevo can't sign as
  gmail.com, so it sends from its own `brevosend.com` address with the Gmail one as Reply-To,
  and SpamAssassin takes about 2.75 points for that. Accepted for now: the emails aren't
  critical and most users are on Gmail. "Check your spam folder" goes in each "we sent a link"
  message, the emails get a text and an HTML version (Brevo turns text-only into HTML with a
  tracking image, which costs points), and a domain of our own is
  [parked](ideas/backlog.md#parked).

**Blocks:** the merge of T49

### - [x] T48: Confirm-email API

**Description:**
- `settings.py`: the email settings and `SITE_URL` from the environment; Django's console
  backend when `EMAIL_HOST` is empty (local, CI). `.env.example` documents each one.
- `emails.py` (new): the emails (confirm, "your email was changed"), each with a text and an
  HTML version (S1's test), sent in a
  background thread, with a `ponytail:` comment: lost if Render restarts mid-send; a task queue
  if that's ever seen.
- Migration `0010`: `RunSQL` for a unique index on `lower(email)` where `email <> ''`, with its
  reverse.
- `POST /api/auth/email/ {email}` (logged in): sends a link (`202`); another account's email
  `400`. `POST /api/auth/email/confirm/ {token}` (public, `auth` rate limit): a
  `django.core.signing` token (salted, 24 hours) holding the user's id, the new email and the
  account's current email; saves the email if the current one is unchanged and no other account
  took it. `GET /api/auth/me/` gains `email`. Demo `403`.
- specs/app.md's auth table. Tests first.
- Built 2026-11-18: the token carries a keyed hash of the account's current email, not the
  email itself (a token can be decoded, and its address isn't confirmed yet), and the
  confirmation email says "Hi," without the username for the same reason. Sending again to
  your own email is a 400; sending has its own limit, 5 an hour per user (review: 10 a minute
  could use up Brevo's 300 a day), and an empty `DEFAULT_FROM_EMAIL` or `SITE_URL` falls back
  to the default. Production still has no `EMAIL_HOST`, so until Render's environment
  is set (S1), any email prints in Render's log instead of being sent.

**Acceptance criteria:**
- [x] Nothing is saved until the link is opened; then `me.email` is the new address
- [x] A link works once, not after 24 hours (frozen clock), and not after another change
- [x] Another account's email is refused at sending and at confirming, in any case
- [x] Changing an existing email sends the old address a notice once the new one is confirmed
- [x] The database refuses two accounts with the same email in different case; many can have
  none

**Verification:**
- [x] Standard verification, plus `makemigrations --check`, `spectacular --validate
  --fail-on-warn`, and `migrate` then `migrate builds 0009` locally (the reverse works)
- [x] Manual: the console backend prints the email in `runserver`'s output

**Dependencies:** none (Brevo isn't needed: nothing in the app calls this yet)
**Files:** `backend/config/settings.py`, `backend/.env.example`, `backend/builds/emails.py`, `backend/builds/migrations/0010_…`, `backend/builds/auth.py`, `backend/config/urls.py`, `backend/builds/tests.py`, `specs/app.md`
**Scope:** M

### - [x] T49: Add or change your email on Account

**Description:**
- Account: an Email section between Username and Password: the email and "Change", or "No email
  yet. Add one so you can get back in if you forget your password." and "Add email". After
  sending: "We sent a link to …. It works for 24 hours. If it doesn’t arrive, check your spam
  folder."
- `/verify-email?token=…` (new page, logged in and out): confirms on load, then "Email
  confirmed" with a link to Account, or why not.
- `vercel.json`: `Referrer-Policy: no-referrer` for `/verify-email`; `csp.test.ts` checks it.
- Privacy page: the app stores your email and sends it to Brevo only to deliver these emails.
- Tests first.
- Built 2026-11-18: after "Send link" the status shows above the row, which stays as it was
  (the design shows the status alone), so a typo can be fixed at once, like Password's "changed"
  state. The author approved this difference from the design on 2026-11-18. The page sends its link once, even under StrictMode or when you log out on it (a
  test each). An email another account took meanwhile is "Couldn’t confirm your email" with
  that message. `vercel.json` splits Referrer-Policy into two rules that never both match,
  since Vercel doesn't document which of two would win.

**Acceptance criteria:**
- [x] An account without an email sees the prompt, adds one, and after opening the link sees
  it on Account
- [x] A used, expired or broken link explains itself and points back to Account
- [x] The page works logged in and logged out; fits 375px, light and dark

**Verification:**
- [x] Standard verification
- [x] Manual: the whole flow locally (the link minted in a Django shell, since the console
  backend prints in runserver's own terminal)

**Dependencies:** T48; S1 before merging
**Files:** `frontend/src/api.ts`, `frontend/src/pages/Account.tsx`, `frontend/src/pages/VerifyEmail.tsx`, `frontend/src/App.tsx`, `frontend/src/pages/Privacy.tsx`, `frontend/vercel.json`, `frontend/src/App.test.tsx`, `frontend/src/csp.test.ts`
**Scope:** S

### - [x] T50: Sign-up needs an email; new Google accounts take a verified Gmail

**Description:**
- `SignupSerializer` gains a required `email`; sign-up sends the confirmation link and the
  account works at once.
- `google.verify` also returns `email_verified` and `hd`. A **new** Google account takes the
  email only when it's verified, a Gmail or Workspace (`hd`) address, and no other account has
  it. Existing users are never matched by email.
- `Login.tsx`: sign-up gets Email (`type="email"`, `autocomplete="email"`, required), and the
  builds list it opens says "We sent a link to … to confirm your email. If it doesn’t arrive,
  check your spam folder."
- The e2e flip test fills in an email. Tests first.
- Built 2026-11-18: sign-up with an email another account has creates the account but sends
  no link, with the same answer (sign-up is public, and the owner would only get a confusing
  link). `google.verify` returns an `Identity(sub, email, vouched)`; only `email_verified` of
  `true` (not the text "true") counts. The builds list shows the sign-up notice once (a session
  notice, cleared when the list opens), as plain text: the design's bold email is left out.
- Sign-up's emails share only the `auth` limit (10 a minute per IP), so one IP could use up
  Brevo's 300 a day. The author chose on 2026-11-18 to leave it; an hourly limit on sign-up is
  the fix if it's ever seen (it would also slow local e2e runs).

**Acceptance criteria:**
- [x] Sign-up without a valid email is refused on `email`; with one, the link is sent
- [x] A new Google account with a verified Gmail address has it on Account; an unverified,
  non-Gmail or taken one starts with none
- [x] An existing account with the same email is never logged into through Google

**Verification:**
- [x] Standard verification, plus `spectacular --validate --fail-on-warn`
- [x] Manual: sign up locally and confirm (the link's token minted in a Django shell, since
  the console backend prints in runserver's own terminal)

**Dependencies:** T49
**Files:** `backend/builds/auth.py`, `backend/builds/google.py`, `backend/builds/tests.py`, `backend/builds/test_google.py`, `frontend/src/pages/Login.tsx`, `frontend/e2e/flip.spec.ts`, `specs/app.md`
**Scope:** S

### Checkpoint 19: Account management, part 2 (done)
- [x] The spec's success criterion 2 passes on the live site, with the real emails in an inbox
  (by the author, 2026-11-18)
- [x] All tests pass on `main` (CI on 686e743)

## Phase 22: Account management, part 3

Spec: [specs/account-management.md](account-management.md). No migration, no
new dependencies.

### - [x] T51: Reset API

**Description:**
- `POST /api/auth/password-reset/ {email}` (public, `auth` rate limit): always `202` with
  "If an account has that email, we've sent it a link." Only an active user with that email
  (ignoring case) and a usable password gets the email: the username and a link built from
  `SITE_URL`, sent in the background thread. One email per address per 15 minutes, silently,
  through Django's cache. Never a lockout.
- `POST /api/auth/password-reset/confirm/ {uid, token, new_password}`: Django's
  `default_token_generator`, `PASSWORD_RESET_TIMEOUT = 3600`, the password validators; sets the
  password, deletes the token, emails "Your password was changed", `204`. No log-in.
- specs/app.md's auth table. Tests first.
- Built 2026-11-18: the 15-minute wait is marked only when an email goes out, under a keyed hash
  of the address (never the address itself); the review found that marking every address let
  300 made-up ones push real marks out of the 300-entry cache. The answer never differs. The wait lives
  in each process's memory, like the rate limit (a `ponytail:` comment). The email's subject
  names both ("Your PC Flipper Toolkit username, and a link to set a new password"). A uid too
  big for the id column is a 400 on `token` (a test; CI's Postgres runs it).

**Acceptance criteria:**
- [x] A known email, an unknown one, a Google-only account and an inactive one get the same
  status and body; only the first gets an email
- [x] The email names the username, and its link starts with `SITE_URL`
- [x] A link works once, not after an hour, and not after the password changes; a reset
  deletes the token and sends the notice
- [x] A second request for the same address within 15 minutes sends nothing; the account still
  logs in

**Verification:**
- [x] Standard verification, plus `spectacular --validate --fail-on-warn`

**Dependencies:** Phase 21
**Files:** `backend/config/settings.py`, `backend/builds/auth.py`, `backend/config/urls.py`, `backend/builds/emails.py`, `backend/builds/tests.py`, `specs/app.md`
**Scope:** S

### - [x] T52: Forgot and reset pages

**Description:**
- Log-in: "Forgot your username or password?" under the form, to `/forgot`.
- `/forgot`: one email field, then the same message whatever happens.
- `/reset-password?uid=…&token=…` (logged in and out): New password, then "Password changed.
  Log in with your new password." with a link; a bad link offers `/forgot`.
- `vercel.json`: `Referrer-Policy: no-referrer` for `/reset-password`. Tests first.
- Built 2026-11-18 from the approved Recovery designs. The pages' copy uses curly apostrophes
  like the rest of the app; the sent message adds the spec's spam-folder sentence, which the
  design leaves out. A reset link is checked only when the new password is sent (the API has
  no separate check), so a dead link shows its page after "Set password". Checked locally
  (the link made with Django's token generator, since the console email wasn't readable):
  forgot → link → a weak password, then a good one → log in with it; the used link again
  offers a new one; 375px light and dark.

**Acceptance criteria:**
- [x] The whole reset works from the log-in page to logging in with the new password
- [x] A bad, used or expired link offers a new one
- [x] Fits 375px, light and dark

**Verification:**
- [x] Standard verification, `npx playwright test`
- [x] Manual: the whole flow locally with the console backend's link

**Dependencies:** T51
**Files:** `frontend/src/api.ts`, `frontend/src/pages/Login.tsx`, `frontend/src/pages/Forgot.tsx`, `frontend/src/pages/ResetPassword.tsx`, `frontend/src/App.tsx`, `frontend/vercel.json`, `frontend/src/App.test.tsx`
**Scope:** S

### Checkpoint 20: Account management, part 3 (done)
- [x] The spec's success criteria 3–5 pass on the live site, with a real reset email
  (by the author, 2026-11-18)
- [x] All tests pass on `main` (CI on c10bd1c)

## Phase 23: Portfolio polish

Spec: [specs/portfolio-polish.md](portfolio-polish.md). Designs: the
Portfolio polish section on Figma's Ready for development (approved 2026-11-19). Frontend only: no
migration, no API change, no new dependencies.

### - [x] T53: Icon buttons and tooltips

**Description:**
- `IconButton` (`form.tsx`): the `listing` icon and a `bordered` 38px look; `aria-label` and
  `title` from one `label`, as today.
- Build header: Copy listing and Delete build become those icon buttons, on desktop and phones,
  opening the same dialogs.
- `title` on the header's username link (the full name) and on the build checklist's marks
  ("Added", "Missing", "Optional"). Tests first.
- Built 2026-11-19: every `IconButton` icon is drawn inline in `currentColor` (`text-muted`,
  `text-loss`, `text-ink`), so it follows the theme; `pencil.svg` and `trash.svg` carried the
  light theme's colours (a dim red bin in dark mode) and are deleted. The review moved the row
  icons over too, so `bordered` only sets the size and border. Opening the dialogs stays covered by their own tests. Checked locally on a
  demo build at desktop and 375px, light and dark.

**Acceptance criteria:**
- [x] Buttons named "Copy listing" and "Delete build" show no text, have a matching `title`,
  and open their dialogs
- [x] The username link and the checklist marks have their `title`
- [x] Matches the Figma header at desktop and 375px, light and dark

**Verification:**
- [x] Standard verification, `npx playwright test`
- [x] Manual: hover each icon locally; tab to each and press Enter

**Dependencies:** None
**Files:** `frontend/src/ui.ts`, `frontend/src/components/form.tsx`, `frontend/src/components/BuildHeader.tsx`, `frontend/src/components/BuildChecklist.tsx`, `frontend/src/App.tsx`, `frontend/src/assets/{pencil,trash}.svg` (deleted), + their tests
**Scope:** S

### - [x] T54: Summary words

**Description:**
- Build summary: Listed total → Parts at shop prices, Below/Above market → Under/Over shop
  prices, Voucher savings → Saved on parts. Bundle row: Listed total → Parts at shop prices.
  "Tied up" stays.
- specs/app.md's definitions take the new names. Tests first (rename the labels the tests look for).
- Built 2026-11-19: specs/app.md keeps each API field's name beside its new label
  (`listed_total`, `below_market`, `voucher_savings`), since the API doesn't change. The flip
  e2e test reads the renamed label, and the bundle test now checks the phone card's label.

**Acceptance criteria:**
- [x] The summary and bundle row show the new labels with the same values and edge cases
- [x] specs/app.md uses the new names; no "Listed total", "market" or "Voucher savings" left in the UI

**Verification:**
- [x] Standard verification, `npx playwright test`

**Dependencies:** None
**Files:** `frontend/src/components/Summary.tsx`, `frontend/src/components/BundleRow.tsx`, `frontend/src/components/Summary.test.tsx`, `frontend/src/components/PartsTable.test.tsx`, `frontend/e2e/flip.spec.ts`, `specs/app.md`
**Scope:** XS

### - [x] T55: Account page regrouped

**Description:**
- `/account` as in the spec's Part 3: "Logged in as" goes; Username; Ways to log in (Password
  and Google rows, "Keep at least one way to log in." or the Google-only line); Recovery email
  (with its muted line, which drops "or password" for Google-only accounts); the new demo
  line and the new sent and password-changed messages. One verb: "log in".
- No API change: `me.has_password`, `me.google` and `me.email` already say everything.
  Tests first, one per state.
- Built 2026-11-19: each state's test reads its section word for word (which also catches
  anything said twice) and checks the page for "sign in" and "Logged in as". The rows share
  one `Row` (label left, action right). From the review: Google's load error reads "Couldn't load
  Google's button." (was "Google sign-in"), and the older specs say their Account words changed. Checked locally on a password account (Google connected, then
  disconnected), a Google-only one and the demo, at 375px and desktop, light and dark.

**Acceptance criteria:**
- [x] Every state reads word for word as in the spec and the Figma states frame
- [x] No "sign in" on the page outside Google's own button, and nothing said twice
- [x] Fits 375px, light and dark

**Verification:**
- [x] Standard verification, `npx playwright test`
- [x] Manual: a password account, a Google-only one and the demo, locally

**Dependencies:** None
**Files:** `frontend/src/pages/Account.tsx`, `frontend/src/App.test.tsx` (or a new `Account.test.tsx`)
**Scope:** S

### Checkpoint 21: Portfolio polish
- [x] The spec's success criteria 1–4 pass on the live site, at desktop and 375px, light and dark
- [x] All tests pass on `main`

Checked 2026-11-19 on the live site (`541c29f`) with a demo build: the two header icons (38px,
named, matching titles, opening Copy listing and Delete this build?), titles on every icon-only
control, the username link and the checklist marks, the new summary and bundle-card labels, and
the demo's Account line, at desktop and 375px, light and dark, with no sideways scrolling.
Account's other states (Password, Google, Recovery email) need a real account, so they were
checked locally before the merge (a password account, a Google-only one), as the author agreed.

## Phase 24: A password for Google-only accounts

Spec: [specs/google-only-password.md](google-only-password.md). Designs: the
Google-only password section on Figma's Ready for development (approved 2026-11-19). No
migration, no new endpoint, no new dependencies.

### - [x] T56: Reset link for Google-only accounts

**Description:**
- `ResetRequestView` (`builds/auth.py`): drop `user.has_usable_password()` from the condition,
  with the spec's comment; its API description stops saying "and a password".
- `emails.reset_password`: "To set a new password, open this link:" and "…you can ignore this
  email; nothing changes."
- specs/app.md's `/api/auth/password-reset/` row; a "(Changed 2026-11-19 …)" note on the
  out-of-scope line in google-sign-in.md and account-management.md. Tests first.
- Built 2026-11-19: the reset tests now expect a Google-only account's email, its first
  password set from the link (once), log-in with it, Google still connected and Disconnect
  allowed, the email's new words, and no link for a demo. Checked locally: `/forgot` for a
  Google-only account, the console email, the link, then log-in with the new password.

**Acceptance criteria:**
- [x] A Google-only account with an email gets the reset email; the answer is the same 202 for
  every address, and inactive or unknown ones still get nothing
- [x] The link sets its first password; it then logs in with it, Google stays connected,
  Disconnect works, and the link doesn't work twice
- [x] The email reads right for an account that never had a password

**Verification:**
- [x] `python manage.py test` and `ruff check .` in `backend/`
- [x] Manual: a local Google-only account with an email asks at `/forgot`, opens the link from
  the console email, sets a password and logs in with it

**Dependencies:** None
**Files:** `backend/builds/auth.py`, `backend/builds/emails.py`, `backend/builds/tests.py`, `specs/app.md`, `specs/google-sign-in.md`, `specs/account-management.md`
**Scope:** XS

### - [x] T57: Set password on Account

**Description:**
- The Google-only Password row (`Account.tsx`): "Password" over muted "Not set", and "Set
  password" when there's a recovery email; it calls `askForResetLink(me.email)`.
- After it: "We sent a link to x@y.com. Open it within 1 hour to set your password. Not
  there? Check your spam folder." above the row; errors (429, server down) under the heading.
- Without a recovery email: no button, and the hint adds "Add a recovery email to set a
  password."
- specs/app.md's Account screen mentions Set password. Tests first, one per state.
- Built 2026-11-19: four Account tests (with an email, after Set password, a 429 under the
  heading, without an email). Checked locally at 375px: Set password, the console email's
  link, log-in with the new password (then Change and Disconnect), and the no-email hint in
  dark.

**Acceptance criteria:**
- [x] The three states read word for word as in the spec and the Figma section
- [x] "Set password" posts `{email}` to `/auth/password-reset/`; a 429 shows under the heading
- [x] Still one verb on the page; fits 375px, light and dark

**Verification:**
- [x] Standard verification, `npx playwright test`
- [x] Manual: a local Google-only account, with and without a recovery email

**Dependencies:** T56
**Files:** `frontend/src/pages/Account.tsx`, `frontend/src/App.test.tsx`, `specs/app.md`
**Scope:** XS

### Checkpoint 22: A password for Google-only accounts
- [x] The spec's success criteria 1–4 pass on the live site, with a real email to a
  Google-only account
- [x] All tests pass on `main`

Checked 2026-11-19 on the live site (`07c8bf3`) by the author, with a new Google-only account:
first without a recovery email (the hint, no Set password), then with one: Set password, the
email's new words, the link, log-in with the new password, then Password with Change and
Google with Disconnect. A Forgot right after Set password for the same address sent nothing:
the two share the 15-minute wait per address, as specced.

## Phase 25: Ask before every action that can't be taken back

Spec: [specs/confirm-dialogs.md](confirm-dialogs.md). Designs: the Confirm
dialogs section on Figma's Ready for development (approved 2026-11-21). Frontend only: no API
change, no new dependencies.

### - [x] T58: Delete a part or an extra cost asks first

**Description:**
- `DeleteDialog.tsx`: `ConfirmDialog` takes the title, message, action, its running label and
  the error; `DeleteDialog` stays on top of it with the delete words, so the build and bundle
  dialogs don't change.
- `PartsTable` and `ExtraCosts`: the trash icon opens "Delete this part?" / "Delete this extra
  cost?" (the `confirming` state the bundle's dialog already uses) instead of deleting at once;
  the inline "Couldn’t delete…" lines go, the dialog shows the error.
- specs/app.md's Build detail lines say deleting a part or a cost asks first. Tests first.
- Built 2026-11-21: `DeleteDialog` already gives the spec's words for "part" and "extra cost",
  so `ConfirmDialog` waits for T59, the first dialog that isn't a delete. The jsdom modal stub
  moved into `test/setup.ts` (it was copied in three test files). Seven new tests (asks first,
  Cancel, a failed delete, a bundled part). Checked locally on a demo build: Esc keeps the part
  (desktop, light), and confirming deletes a cost (375px, dark).

**Acceptance criteria:**
- [x] Each dialog reads word for word as in the spec; Cancel and Esc close it and send nothing
- [x] The action sends the DELETE and closes it; a failure keeps it open with its error
- [x] A part inside a bundle gets the same dialog; the build and bundle dialogs are unchanged

**Verification:**
- [x] Standard verification, `npx playwright test`
- [x] Manual: both dialogs at desktop and 375px, light and dark

**Dependencies:** None
**Files:** `frontend/src/components/DeleteDialog.tsx`, `PartsTable.tsx`, `ExtraCosts.tsx`, their tests, `frontend/src/pages/BuildDetail.test.tsx`, `specs/app.md`
**Scope:** S

### - [x] T59: Disconnect Google and Exit demo ask first

**Description:**
- Account's Disconnect opens "Disconnect Google?"; confirming disconnects as today, a failure
  keeps the dialog open with "Couldn’t disconnect Google. Check your connection and try again."
- The header's Exit demo opens "Exit the demo?"; confirming logs out as today (even when the
  server can't be reached), so it has no error. Log out and the banner's "Sign up for your own
  account" stay one click.
- specs/app.md's header and Account lines. Tests first.
- Built 2026-11-21: `ConfirmDialog` (title, message, action, its running label, an optional
  error) with `DeleteDialog` on top of it. Three new tests (Exit demo asks first and Cancel,
  Disconnect asks first, a failed Disconnect); the Exit demo log-out test clicks through.
  Checked locally with the pane hidden, so by script: Disconnect on a password + Google
  account (Cancel focused, words, then "Not connected"), and Exit demo at 320px (288px dialog,
  no sideways scroll, then Log in).

**Acceptance criteria:**
- [x] Both dialogs read word for word as in the spec; Cancel and Esc change nothing
- [x] Confirming disconnects (`DELETE /auth/google/connect/`) or exits the demo as before
- [x] Still one verb on Account; Log out doesn't ask

**Verification:**
- [x] Standard verification, `npx playwright test`
- [x] Manual: both dialogs at desktop, 375px and 320px, light and dark

**Dependencies:** T58
**Files:** `frontend/src/pages/Account.tsx`, `frontend/src/App.tsx`, `frontend/src/App.test.tsx`, `specs/app.md`
**Scope:** S

### Checkpoint 23: Ask before every action that can't be taken back
- [x] The spec's success criteria 1–4 pass on the live site, at desktop and 375px, light and
  dark
- [x] All tests pass on `main`

Checked 2026-11-21 on the live site (`70649a3`) with a demo build: a bundled part (Cancel
focused and kept it, Esc too, confirming deleted it), an extra cost, Delete build unchanged, and
Exit demo (then Log in), at desktop light and 375px dark. Disconnect checked by the author on
their own account. In dark, every dialog's backdrop is light grey (`backdrop:bg-ink/45`, `ink`
being light there): it was so before this phase and is left for a fix of its own. Fixed in
#114 (a `scrim` token, the same in both themes).

## Phase 26: A landing page, and pages Google can tell apart

Spec: [specs/landing-page.md](landing-page.md). Designs: the Landing page
section on Figma's Ready for development (approved 2026-11-21). Frontend and Vercel only: no API
change, no migration, no new dependencies. T60–T62 and T63–T64 don't depend on each other.

### - [x] T60: Unknown URLs return 404, private pages ask not to be indexed

**Description:**
- `vercel.json` rewrites only the app's routes (`/`, `/login`, `/signup`, `/privacy`,
  `/account`, `/forgot`, `/reset-password`, `/verify-email`, `/builds/:id`) to `index.html`;
  everything else gets Vercel's 404 with `public/404.html` and `public/404.css`, words and look
  as in the spec and the design.
- `X-Robots-Tag: noindex` on `/(login|signup|account|forgot|reset-password|verify-email)` and
  `/builds/(.*)`, listed one by one.
- `src/seo.test.ts`: every `path` in `App.tsx` (but `*`) matches a rewrite. Tests first.
- Built 2026-11-21: three rewrites (`/`, the seven named pages in one pattern, `/builds/:id`),
  two `X-Robots-Tag` rules. `seo.test.ts` reads the routes from `App.tsx`, checks unknown paths
  (`/anything`, `/builds/a/b`) aren't rewritten, and that `/`, `/privacy` and `/sitemap.xml` get
  no `noindex`. The 404 page checked locally at 1280 light and 375 dark. On the preview (signed
  in, by `fetch`): every page and `/builds/abc` 200 with the app; `/anything`, `/sitemap` and
  `/builds/a/b` 404 with the not-found page; the verification file, `robots.txt` and the share
  image 200. Vercel sends `noindex` on every preview URL, so which pages get it is checked live
  (Checkpoint 24).

**Acceptance criteria:**
- [x] Every app page still opens by its URL, including a build's; `google0717eefd8353a321.html`
  and the other files in `public/` are served as before
- [x] An unknown path gets the not-found page with status 404, light and dark by the browser
- [x] The private paths send `noindex`; `/` and `/privacy` don't

**Verification:**
- [x] Standard verification
- [x] On the Vercel preview: deep links to each page and a build, `curl -sI` on `/anything`,
  `/login` and `/`
- [x] Manual: the 404 page at desktop and 375px, light and dark

**Dependencies:** None
**Files:** `frontend/vercel.json`, `frontend/public/404.html`, `frontend/public/404.css`, `frontend/src/seo.test.ts`
**Scope:** S

### - [x] T61: Each page names itself (titles, canonicals)

**Description:**
- `src/site.ts` exports `SITE_URL`.
- Each page renders React's own `<title>` with the spec's title (the builds list, a build by its
  name, Privacy, Log in, Sign up, Account, the recovery pages).
- Privacy renders its canonical; the static canonical leaves `index.html` (`og:url` stays).
- `seo.test.ts`: `index.html` has no canonical. Tests first.

- Built 2026-11-21: one `<title>` line per page, inside its `<main>`; a build's says "Build"
  until it loads. Privacy's canonical uses `SITE_URL`. The share card test (`csp.test.ts`) no
  longer expects the static canonical. `titles.test.tsx` renders each route, logged out and in,
  and checks the title and the canonicals. In the browser React's `<title>` comes before
  `index.html`'s, which stays as the fallback before the app runs.

**Acceptance criteria:**
- [x] Each page's tab shows its title from the spec, and a build's shows its name
- [x] `/privacy` has exactly one canonical, to itself; no other page has one yet
- [x] The share card is unchanged

**Verification:**
- [x] Standard verification
- [x] Manual: tab titles on each page; `document.querySelectorAll('link[rel=canonical]')` on
  `/privacy` and `/login`

**Dependencies:** None (T60 first by order only)
**Files:** `frontend/src/site.ts`, `frontend/index.html`, `frontend/src/pages/*.tsx` (one line each), `frontend/src/seo.test.ts`, `frontend/src/titles.test.tsx`, `frontend/src/csp.test.ts`
**Scope:** M

### - [x] T62: A sitemap and the site's name for Google

**Description:**
- `public/sitemap.xml` with `/` and `/privacy`; `robots.txt` gets its `Sitemap:` line.
- `index.html` gets the `WebSite` structured data from the spec.
- `seo.test.ts`: every absolute URL in `index.html`, `sitemap.xml` and `robots.txt` starts with
  `SITE_URL`. Tests first.

- Built 2026-11-21: the URL test leaves out third-party hosts (fonts, Google sign-in,
  schema.org, the sitemap's namespace) and checks that each file has at least one URL of ours.
  Two more tests: the sitemap's two `<loc>`s and the `Sitemap:` line, and the structured data
  parsed as JSON. On the preview: `/sitemap.xml` 200 `application/xml`, `/robots.txt` 200
  with its `Sitemap:` line, the structured data parsed in the page, no CSP error from it (the
  only one is Vercel's preview toolbar, `vercel.live`). Not run: the Rich Results Test, as
  `WebSite` isn't a rich result type and it would show nothing. Google's own reading of the
  site name is checked in Search Console (Checkpoint 24).

**Acceptance criteria:**
- [x] `/sitemap.xml` and `/robots.txt` serve with the right contents
- [x] The structured data parses (Google's Rich Results Test) and the console shows no CSP error
- [x] The CSP hash test still passes

**Verification:**
- [x] Standard verification
- [x] On the preview: the two files, and the Rich Results Test on the page's code

**Dependencies:** T61 (`SITE_URL`)
**Files:** `frontend/public/sitemap.xml`, `frontend/public/robots.txt`, `frontend/index.html`, `frontend/src/seo.test.ts`
**Scope:** S

### - [x] T63: The landing page's hero at `/`

**Description:**
- Logged out, `/` renders `pages/Landing.tsx` (other paths still redirect to `/login` and come
  back); the header shows a **Log in** button there, not on `/login` or `/signup`.
- The hero: label, heading, line, Try the demo (the log-in page's `tryDemo()` and error),
  Sign up, the note, and the picture: `BuildDiagram` (moved out of `BuildChecklist`, which uses it
  unchanged) with the price tags and the profit card, in an `inert` wrapper with one
  `aria-label`. Data from `src/landingDemo.ts` (the demo's sold build).
- Landing's `<title>` and canonical (`SITE_URL/`). `demo.spec.ts` starts from the landing
  page's Try the demo. specs/app.md's Screens. Tests first.

- Built 2026-11-21: `BuildDiagram` takes the slots and is scaled with a CSS transform (1.3×
  desktop, 0.95× phone); the hairlines and dots are tokens (`line-strong`, `accent`), not the
  Figma SVGs, so dark mode follows. Three layouts: phone art below 768px, the desktop art under
  the text from 768px, side by side from 1280px. `landingDemo.ts` copies `demo.py`'s sold build
  by hand (no test ties them). Two changes from the design: the Cooler slot is dotted
  (optional), as the app shows this build, since the demo has no cooler; and beside the header's
  Log in the name hides below 330px, as it does logged in below 410px. One decision: once a
  session ends in the tab, `/` still goes to Log in, where "Your session ended" and "Your demo
  ended" show. Checked locally: 1280×720 light and dark (the hero ends at 703px), 375, 320 (no
  sideways scroll), 900; the build page's diagram still 300×380.

**Acceptance criteria:**
- [x] Logged out, `/` shows the hero as designed at 1280 and 375, light and dark; at 1280×720 it
  fits without scrolling
- [x] Try the demo opens the demo's builds; a failure shows the log-in page's error
- [x] Logged in, `/` is the builds list; the build page's diagram looks as before

**Verification:**
- [x] Standard verification, `npx playwright test`
- [x] Manual: desktop, 375px and 320px, light and dark, against the Figma frames

**Dependencies:** None
**Files:** `frontend/src/pages/Landing.tsx` (+ test), `frontend/src/landingDemo.ts`, `frontend/src/components/BuildDiagram.tsx`, `BuildChecklist.tsx`, `frontend/src/App.tsx` (+ test), `frontend/e2e/demo.spec.ts`, `specs/app.md`
**Scope:** M

### - [x] T64: The landing page below the hero

**Description:**
- The blocks from the spec, in order: the build page panel (`BuildChecklist` and `Summary` from
  `landingDemo.ts`, cut off at 440px; phones show only the Summary), What it tracks (three small
  pictures), the profit equation, four questions as `<details>` (the first open), and the closing
  band with both buttons.
- Pictures `inert`, as in T63. Tests first.

- Built 2026-11-21: the build panel is the real `BuildChecklist` and `Summary` at natural size
  (Figma shrank them to 94.6%), so the Cooler note wraps; below 1280px, where the build page
  stacks, the panel shows the Summary only. Try the demo and Sign up are one `WaysIn`
  component used twice, each with its own state, so an error shows under the button pressed.
  The questions' plus and minus are inline SVG in `currentColor`; `<details>` gives the
  keyboard. `demo.spec.ts` clicks the hero's Try the demo (`.first()`). Checked locally: 1280
  light, 375 dark, 320 (no sideways scroll), Enter opens a question.

**Acceptance criteria:**
- [x] Every block reads word for word as in the spec and looks as designed, desktop and 375px,
  light and dark
- [x] The questions open and close with the keyboard; all four answers are in the page's HTML
- [x] Nothing in the pictures can be clicked or focused

**Verification:**
- [x] Standard verification
- [ ] Manual: desktop, 375px and 320px, light and dark, against the Figma frames; Lighthouse
  (SEO and accessibility) on the preview (the frames checked locally; Lighthouse not yet run)

**Dependencies:** T63
**Files:** `frontend/src/pages/Landing.tsx` (+ test), `frontend/src/landingDemo.ts`
**Scope:** M

### - [x] T65: The blocks below the hero fade in as they scroll into view

**Description:** Asked for on 2026-11-21 ("lazy loading, just like how developers do it"); the
author picked a fade-in on scroll over loading the code or the blocks later, so every block
stays in the HTML for search. Each block and the closing band starts 16px lower and
transparent, and eases in once when it enters the viewport (`IntersectionObserver`).

- Built 2026-11-21: one `FadeIn` section in `Landing.tsx`, used by `Block` and the band. Only
  opacity and position animate, so a theme switch doesn't fade the band's background; print
  shows every block. Checked at 1280 (fades as you scroll, all shown at the end); 375 and
  reduce motion not yet watched in a browser.

**Acceptance criteria:**
- [x] A block below the hero is hidden until it scrolls into view, then shows and stays shown
- [x] All the blocks' text is in the page from the start
- [x] With reduce motion set, or without `IntersectionObserver`, the blocks show at once

**Verification:**
- [x] `npx vitest run src/pages/Landing.test.tsx`, lint, build, e2e
- [ ] Manual: scroll the page at 1280 and 375; reduce motion shows everything at once

**Dependencies:** T64
**Files:** `frontend/src/pages/Landing.tsx` (+ test)
**Scope:** S

### - [x] T66: On desktop the hero fills the first screen

**Description:** Asked for on 2026-11-21 ([intent](intent/landing-hero-height.md)): on a
desktop screen taller than 720px, the next block's heading peeked into the first screen. The
hero (1280px and wider) now takes the screen's height below the header, up to 960px, and
centers its content as one block; shorter screens keep its own height.

- Built 2026-11-21: the hero (`xl`) has `min-height: min(100svh − 65px header, 960px)` and
  centers its row; the picture's top margin became the hero's padding, so at 1280×720 nothing
  moves (picture ends at 703px). Measured: 1875×935, 133px above and 137px below, next heading
  at 1061; 2560×1440, capped, next heading at 1135 (in view, as agreed); 375 unchanged.
  `e2e/landing.spec.ts` checks all three desktop sizes. Not watched by eye in dark at 2560.

**Acceptance criteria:**
- [x] At 1875×935 the first block's heading starts below the first screen, and the hero's
  content has about the same space above and below
- [x] At 1280×720 the hero still fits, as before
- [x] Phones and tablets are unchanged

**Verification:**
- [x] e2e (desktop project), Vitest, lint, build
- [ ] Manual: 1875×935, 1280×720, 2560×1440, 375, light and dark

**Dependencies:** T63
**Files:** `frontend/src/pages/Landing.tsx`, `frontend/e2e/landing.spec.ts`
**Scope:** S

### Checkpoint 24: A landing page, and pages Google can tell apart
- Checked live 2026-11-21 (after #121): criteria 1–4 pass. `/` at 1280×720 fits the hero in
  light and dark; 375 light and dark, no sideways scroll; Try the demo opens the demo's two
  builds (+₱4,200.00 sold). Logged in, `/` is Builds. `/nope-xyz` returns 404 with the
  not-found page; the seven private paths send `X-Robots-Tag: noindex`; the sitemap lists `/`
  and `/privacy`; each page has its own title, and only `/` and `/privacy` a canonical.
  Still open: criterion 5 and the indexing request (the author, in Search Console),
  Lighthouse (not installed here), and `gh repo edit` on the author's yes.
- [ ] The spec's success criteria 1–5 pass on the live site, at desktop and 375px, light and
  dark
- [x] All tests pass on `main`
- [ ] The author submits `sitemap.xml` and requests indexing of `/` and `/privacy` in Search
  Console; the repo's description and topics change (`gh repo edit`) on the author's yes
- [ ] 1–2 weeks later: what searching "pc flipper toolkit" shows (criterion 6), noted here

## Phase 27: Say when the API is waking up

Spec: [specs/waking-note.md](waking-note.md). Design: the "Waking note" section on Figma's Ready
for development (approved 2026-11-21). Frontend only: no API change, no migration, no new
dependency.

### - [x] T67: A spinner while you get in, and the waking note after 5 seconds

**Description:**
- `components/Waiting.tsx`: `Spinner` (14px, `currentColor`, `animate-spin`, still under reduced
  motion), `useSlow(active)` (true once `active` has held 5 s), `WakingNote` (the spec's words,
  `small` in `muted`, `role="status"`).
- Log in: the pressed way in shows its working words ("Logging in…", "Creating account…",
  "Starting the demo…", "Signing in with Google…") and the spinner on our buttons; the pressed
  button stays at full strength, the others fade. After 5 s, the note under it.
- Landing: the same for both copies of Try the demo.
- `Skeleton` shows the note above its blocks after 5 s; `BuildsSummary`'s doesn't, so the
  builds list shows it once.
- Tests first, with fake timers.
- Built 2026-11-21: the pressed button keeps `aria-disabled` instead of `disabled`, so it stays
  at full strength; `start` ignores a second press. Inside a skeleton the note isn't a second
  live region (`live={false}`) and has 12px above and below, as the builds list's skeleton
  starts with a hairline. Seven Vitest tests (log in, sign up, the demo on both pages, Google,
  a fast answer, the builds list). Checked on Vite with requests held: the log-in page (desktop,
  dark) and the landing hero (desktop, dark) after 5 s; the builds list at 375 light.
  Not checked by eye: reduced motion, a build's and Account's skeletons.

**Acceptance criteria:**
- [x] Each way in shows its working words at once and the note after 5 s, not before
- [x] The builds list, a build, Account and verify email show the note above the skeleton after
  5 s, once
- [x] A fast answer never shows the note

**Verification:**
- [x] Standard verification (Vitest, lint, `tsc -b`, build, e2e)
- [ ] Manual: a slowed request on Log in, the landing page and the builds list, at desktop and
  375px, light and dark, and with reduced motion

**Dependencies:** None
**Files:** `frontend/src/components/Waiting.tsx`, `Waiting.test.tsx`, `Skeleton.tsx`, `BuildsSummary.tsx`, `frontend/src/pages/Login.tsx`, `Landing.tsx`, their tests, `specs/app.md`
**Scope:** M

### Checkpoint 25: Say when the API is waking up
- Checked live 2026-11-21 (after #131): the author confirmed it works on the live site. CI is
  green on `main` (`1e1fdaa`). Reduced motion wasn't reported on separately.
- [x] The spec's success criteria 1–4 pass on the live site after a cold start, at desktop and
  375px, light and dark
- [x] All tests pass on `main`


## Phase 28: A 35-second demo video

Spec: [specs/demo-video.md](demo-video.md) (approved 2026-11-28). Intent:
[specs/intent/demo-video.md](intent/demo-video.md). A new `video/` package only: no change under
`frontend/` or `backend/`, no API change, no migration. The new dependencies are the ones the spec
lists (approved with it).

### - [x] T68: `video/` records steps 1–2 on the live site and plays them with the cursor

**Description:**
- `video/` with its own `package.json` (pinned: `remotion`, `@remotion/cli`,
  `@remotion/google-fonts` 4.0.547, `@playwright/test` 1.64.1, `react`/`react-dom` 19.3.1,
  `typescript` 6.0.3, `vitest` 5.0.5), `tsconfig.json`, `remotion.config.ts` and a `.gitignore`
  for `recording/`, `out/` and `node_modules/`.
- `record.ts`: asks the API until it answers, then opens the live site in Chromium at 1280×720,
  light colour scheme, recording video. Step 1: the landing page, the cursor moves to the hero's
  Try the demo and clicks. Step 2: the builds list, a click on "i5-12400F + RTX 3060". The cursor
  moves with `mouse.move` in steps; every move, click and step start goes into
  `recording/events.json` with its time from the start of the video.
- `src/`: one 1920×1080, 30 fps composition that plays the recording inside `Window.tsx` (paper
  background, hairline border, rounded corners, a thin bar with the address) and draws
  `Cursor.tsx` from the event log, with a ripple on each click. No camera or captions yet.
- **Sharpness:** a still at a click, scaled to 1.8×, is checked by eye. If it's too soft, try a
  2× device scale factor, then screenshots per frame; write the choice into the spec's Open
  Questions.
- Commands as in the spec: `npm run record`, `studio`, `render`, `test`, `lint`.
- Built 2026-11-28: Playwright's video, Chrome's screencast and plain CDP screenshots all came
  out 1280×720 at a 2× scale, soft at 1.8×. Screenshots with a 2× `clip` are 2560×1440 at
  ~15 a second and sharp, so the recorder takes those and stitches a 30 fps MP4 with
  `npx remotion ffmpeg` (decision in the spec). Capture starts once the landing page has
  loaded; a screenshot that fails mid-paint is skipped. The cursor's maths is in
  `src/events.ts` with 5 Vitest tests (written first). Checked: zoomed stills at 1× and 2×,
  stills at both clicks (the tip on Try the demo and on the build's row, ripples showing),
  and a 7.8 s 1920×1080 render. npm blocks esbuild's postinstall; rendering works without it.

**Acceptance criteria:**
- [x] `npm run record` then `npm run render` give an MP4 of steps 1–2 on the live site, with no
  waking note
- [x] In stills at each click, the drawn cursor's tip is on what was clicked, and the ripple shows
- [x] A zoomed still is sharp enough, or the spec says which fallback was chosen and it is

**Verification:**
- [x] `npm run lint` and `npm run render` succeed
- [x] Stills of each click checked by eye
- [x] CI is unchanged (`backend`, `frontend`, `e2e` pass on the PR)

**Dependencies:** None
**Files:** `video/package.json`, `video/package-lock.json`, `video/src/{events.ts,events.test.ts,theme.ts,fonts.ts}`, `specs/demo-video.md`, `specs/app.md`, `video/tsconfig.json`, `video/remotion.config.ts`, `video/.gitignore`, `video/record.ts`, `video/src/{index.ts,Root.tsx,Demo.tsx,Window.tsx,Cursor.tsx}`
**Scope:** M

### - [x] T69: The camera follows the cursor

**Description:**
- `src/steps.ts`: per step, where the camera looks and how far in (1× to about 1.8×), keyed to
  the step starts in the event log.
- `src/camera.ts`: `cameraAt(frame, events, fps)`, a plain function. It eases toward each
  click and typing area with `spring` (no bounce) or eased `interpolate`, and never shows past
  the window's edges. `Demo.tsx` applies it to the window, cursor and ripples together.
- Tests first (Vitest): the camera is 1× at frame 0; at every frame of a sample log the view
  stays inside the window; on a click the cursor is at the logged position on screen.

**Acceptance criteria:**
- [x] Steps 1–2 push in on Try the demo and on the build's row, and back out between them,
  with no jump
- [x] The view never shows past the window's edges
- [x] The cursor and its ripples move with the camera and stay on what was clicked

**Verification:**
- [x] `npm test` and `npm run lint` pass
- [x] Stills before, during and after each zoom checked by eye

**Dependencies:** T68
**Files:** `video/src/steps.ts`, `video/src/camera.ts`, `video/src/camera.test.ts`, `video/src/Demo.tsx`
**Scope:** S

### - [x] T70: Steps 3–4: the bundle and the price lookup

**Description:**
- `record.ts`, step 3: Add bundle, "Board + PSU", Facebook Marketplace, ₱7,500, Save.
- Step 4: Add part to Board + PSU, type "B660M", Find prices, pick the first in-stock result
  (fails with a clear message if there's none), Save. Then "650W 80+ Bronze" (PSU), listed
  ₱3,000, filled at once instead of typed key by key; Save.
- `steps.ts`: camera targets for both steps, out a little at the end of step 4 to show both
  parts inside the bundle.

- Built 2026-11-28: no in-stock "B660M" that day, so "H610M" (it fits the i5-12400F too).
  Typing the name already pops up the shop results, so the recorder picks from that pop-up
  instead of Find prices (spec updated). After a save the app opens a fresh form in the same
  bundle, so the PSU goes into it and Escape closes the last one. The camera now also stays in
  on typing (a `type` event per key; one more Vitest test, written first). The recorder
  scrolls with the wheel, offsets the screenshot clip by the scroll (it was blank below the
  fold), paces each move by the clock (moves had taken twice as long behind the screenshots),
  and saves `recording/failed.png` when a step fails. Steps 3–4 take about 16 s.

**Acceptance criteria:**
- [x] The recording shows the bundle saved with both parts inside it, the motherboard's price
  and shop filled from a real result
- [x] Steps 3–4 together last about 13 seconds (16 s; the spec notes it)
- [x] The camera follows the typing and the picked result

**Verification:**
- [x] `npm test`, `npm run lint` and `npm run render` pass
- [x] The rendered steps 1–4 watched by eye

**Dependencies:** T69
**Files:** `video/record.ts`, `video/src/steps.ts`
**Scope:** S

### - [x] T71: Steps 5–6: the profit and copying the listing

**Description:**
- `record.ts`, step 5: set a selling price in the build header that gives a positive profit
  (above the build's total cost after step 4), Save; the Summary shows the profit and margin.
- Step 6: Copy listing, then Copy; "Copied" shows. The context grants `clipboard-write` to the
  site's origin.
- `steps.ts`: in on the selling price, a pan to the profit, then in on the dialog.

- Built 2026-11-28: ₱33,000 against a total cost of ₱28,800 gives +₱4,200.00 at 12.73%.
  The camera goes in on the profit through a new `look` event (the cursor resting just right
  of the number, so it doesn't hide it; one more Vitest test, written first). The context
  grants clipboard access to the site. Steps 5–6 take about 8 s; the whole recording 29.3 s.

**Acceptance criteria:**
- [x] The recording shows a positive profit and margin, then "Copied"
- [x] Steps 5–6 together last about 10 seconds

**Verification:**
- [x] `npm test`, `npm run lint` and `npm run render` pass
- [x] The rendered steps 1–6 watched by eye

**Dependencies:** T70
**Files:** `video/record.ts`, `video/src/steps.ts`
**Scope:** S

### - [x] T72: Captions, the end card and the final render

**Description:**
- `Caption.tsx`: the step's caption from `steps.ts` in Newsreader on a paper pill at the bottom,
  outside the camera, fading between steps.
- `EndCard.tsx`: the logo, "Try the demo, no sign-up needed" and pc-flipper-toolkit.vercel.app
  on paper, for about 5 seconds after the recording.
- The composition's length comes from the recording plus the end card; the final render to
  `out/demo.mp4`.

**Acceptance criteria:**
- [x] The MP4 is 1920×1080, 30 fps, 32–37 seconds (spec criterion 1)
- [x] Every caption is readable on a phone in the feed, and on screen long enough to read
- [x] The end card shows only the logo, the line and the link

**Verification:**
- [x] `npm test`, `npm run lint` and `npm run render` pass
- [x] `ffprobe out/demo.mp4` shows the size, frame rate and length
- [ ] Watched muted on a desktop and on a phone

**Dependencies:** T71
**Files:** `video/src/Caption.tsx`, `video/src/EndCard.tsx`, `video/src/Demo.tsx`, `video/src/Root.tsx`, `video/src/steps.ts`
**Scope:** S
- Built 2026-11-28: 1920×1080, 30 fps, 34.4 s at first (29.3 s of recording and the 5 s end card).
  Captions in Newsreader 56 px on a paper pill under the window, fading out 0.3 s before a
  step ends and in 0.3 s after the next starts (5 Vitest tests, written first). The end card
  fades in over the last half second of the recording. Checked as frames at phone width (390
  px), where the captions still read; watching the whole video is Checkpoint 26's.
- Changed 2026-11-28: the author found the zooms too distracting, so the camera (T69's
  `camera.ts` and its 8 tests) was removed; the whole window stays on screen. Spec criterion 4
  is dropped.
- Changed 2026-11-28: each step now lasts at least its caption's reading time (1 s + 3 words
  a second + the fades; 2 Vitest tests, written first). The first caption has 4.6 s, not 2.8.
  Re-recorded: 31.4 s, rendered 36.4 s.

### Checkpoint 26: A 35-second demo video
- [ ] The spec's success criteria 1–5 pass on the final MP4
- [ ] The author watches it muted, at full size and on a phone, and would post it as it is
  (criterion 6)
- [ ] CI is green on `main`

## Phase 29: Slow zooms on the video's details

Spec: [specs/demo-video.md](demo-video.md) (changed and approved 2026-11-29). Idea:
[specs/ideas/video-detail-zooms.md](ideas/video-detail-zooms.md). Only `video/` changes: no
change under `frontend/` or `backend/`, no new dependency.

### - [x] T73: The camera eases in on the profit and holds while the page is still

**Description:**
- `record.ts`: a `focus(page, target, hold)` step: the cursor rests just beside the element
  (as `lookAt` does now), ½ s of stillness, then a `focus` event with the element's box and the
  hold's start and end; the page and cursor wait through the zoom in, the hold and the zoom out,
  then ½ s more. It replaces step 5's `lookAt` on the profit, which is removed if nothing else
  uses it.
- `src/camera.ts`: `cameraAt(t, events)` from `focus` events only: 1× on the whole window
  outside them; an eased (in-out, no bounce) move over about 1 s to frame the box at the beat's
  zoom; still during the hold; the same back out. Clamped inside the window's edges.
- `steps.ts`: the zoom (1.5×), the move time (1 s) and each beat's hold, next to the captions.
  `Demo.tsx` puts the camera back between the window and the recording and cursor.

**Acceptance criteria:**
- [x] The camera is at 1× except around a focus beat; it eases in and out over about 1 s and
  holds still in between, with the profit and margin fully in view
- [x] The page and cursor don't move while the camera does or while it holds
- [x] The profit reads clearly in a still at phone width (390 px)

**Verification:**
- [x] Vitest tests first: 1× before, between and after beats; in at the zoom with the box in view
  during a hold; never past the edges; no frame-to-frame jump in zoom
- [x] `npm test`, `npm run lint`, `npm run record` and `npm run render` pass
- [x] Stills before, during and after the beat, and one at 390 px

**Dependencies:** T72
**Files:** `video/record.ts`, `video/src/camera.ts`, `video/src/camera.test.ts`, `video/src/events.ts`, `video/src/steps.ts`, `video/src/Demo.tsx`
**Scope:** M
- Built 2026-11-29: the beat frames the profit's box (its label, the figure and the margin,
  320×137 px) at 1.5×; near the window's right edge, so the view is clamped there. `lookAt`
  and the `look` event are gone. The camera is a plain eased move between fixed framings, no
  spring (5 Vitest tests, written first). Recording 34.4 s, render 39.4 s; T74's three beats
  bring it to the spec's 48–60 s.

### - [x] T74: Focus beats on the bundle row, the shop results and the listing; the final render

**Description:**
- `record.ts`: three more `focus` steps: the new bundle's row after Save (step 3), the shop
  results pop-up before one is picked (step 4, a 3 s hold), and the dialog's listing text once
  "Copied" shows (step 6).
- Re-record and render the final MP4.

**Acceptance criteria:**
- [x] Exactly four zooms, at the four beats in the spec's table, and no other camera move
- [x] Each beat's text reads in a still at 390 px wide (raise that beat's zoom, 1.8× at most,
  if not)
- [x] The MP4 is 1920×1080, 30 fps, 48–60 seconds (spec criterion 1)

**Verification:**
- [x] `npm test`, `npm run lint`, `npm run record` and `npm run render` pass
- [x] `ffprobe out/demo.mp4` shows the size, frame rate and length
- [x] A still of each beat at 390 px

**Dependencies:** T73
**Files:** `video/record.ts`, `video/src/steps.ts`
**Scope:** S
- Built 2026-11-29: 1920×1080, 30 fps, 55.9 s (50.9 s of recording and the end card). The
  bundle beat frames the name and "₱7,500.00 not assigned" together (`focus` takes several
  elements and frames the box around them). The listing beat frames the text and "Copied",
  not the whole dialog, which is taller than the window allows. At 1.5× the shop results'
  prices were too small at 390 px, so that beat is 1.8× (`steps.ts`, no re-record needed).
  One more Vitest test, written first: only steps 3–6 have a beat, the shop results hold
  longest.
- Changed 2026-11-29: the profit beat frames the whole Summary (320×419 px, from its heading
  to "Saved on parts"), not just the profit, which cut the totals off. Render 56.9 s.

### Checkpoint 27: Zooms only where they help
- [ ] The spec's success criteria 1–5 pass on the final MP4
- [ ] The author watches it muted, at full size and on a phone, and would post it as it is
  (criterion 6). This replaces Checkpoint 26.
- [ ] CI is green on `main`
