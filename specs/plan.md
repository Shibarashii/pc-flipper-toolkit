# Implementation Plan: PC Flipper Toolkit v1

## Overview

The scaffold is done and on `main`: Django + DRF + Postgres, React + Vite + Tailwind, a
`Build` model, `GET/POST /api/builds/`, and a read-only builds list page. This plan builds
the rest of [specs/app.md](app.md) in small vertical slices. Each slice ends with something
you can click, in the spirit of "smallest working page first, then one feature at a time".

Full task details (acceptance criteria, verification, files) are in [todo.md](todo.md).

## Architecture Decisions

- **React Router (`react-router` v8, declarative mode).** `<BrowserRouter>` with two
  `<Route>`s (`/` and `/builds/:id`), plus `<Link>`, `useNavigate` and `useParams`. Chosen
  over hand-rolled routing because it's the industry standard and reads well on a resume.
  No data loaders or framework mode, since plain fetch in components is enough for v1.
- **Totals are computed on the model, in Python with Decimal** (SPEC: Code Style). The list
  endpoint uses `prefetch_related("parts", "extra_costs")` so the totals don't cause one
  query per build (N+1). Percentages are rounded to 2 places with `ROUND_HALF_UP`.
- **Two serializers.** Both return `totals`. The detail one also nests `parts` and
  `extra_costs`. The list one leaves out the nesting, since the list only shows totals.
- **Parts and extra costs have their own endpoints** (`/api/parts/`, `/api/extra-costs/`),
  using a plain `ModelViewSet` each, as in the SPEC. After a write, the frontend refetches the
  build so the totals always come from the server. No client-side math except the
  part-slot checklist, which the SPEC says lives in the frontend.
- **Accounts use DRF token auth** (`rest_framework.authtoken`, part of DRF). Each build has an
  `owner`, and every queryset is filtered to the logged-in user. Tokens rather than session
  cookies, because the frontend and API are on different sites, where browsers restrict
  cookies. This replaced the single-user access key (T11) once the app became multi-user.
  ponytail: DRF tokens never expire; logging out deletes them. Add expiry if that matters.
- **One branch per task** (`feat/<n>-<slug>`). It gets fast-forwarded into `main` once the
  task's verification passes.

## Dependency Graph

```
Build model (done)
 ├─ T1 routing + create build ─────────────── frontend only
 └─ T2 Part + ExtraCost models + totals
      └─ T3 detail API (nested + totals) + parts / extra-costs endpoints
           ├─ T4 detail page: parts + summary (read + add)
           │    ├─ T5 edit / delete parts
           │    ├─ T6 extra costs
           │    ├─ T7 header: status, selling price, sold date, notes
           │    ├─ T9 delete build
           │    └─ T10 build checklist
           └─ T8 list shows total cost + profit
                 └─ T11 access key (superseded) → T12 accounts API → T13 log in screens
                      └─ T14 deploy → T15 README
```
T1 and T2 are independent of each other. T5–T10 all depend on T4 but not on each other,
so their order is flexible.

## Task List

### Phase 1: Foundation
- [x] T1: Create a build from the list and land on its (stub) detail page
- [x] T2: Part and ExtraCost models with build totals
- [x] T3: Build detail API with nested parts, extra costs and totals

**Checkpoint 1:** all tests pass. You can create a build in the UI. `curl /api/builds/1/` shows `parts`, `extra_costs` and `totals`.

### Phase 2: Core flow, enough to log a real flip
- [x] T4: Detail page shows parts and the summary, and can add a part
- [x] T5: Edit and delete parts inline
- [x] T6: Extra costs: add, edit, delete
- [x] T7: Header: status, selling price, sold date, name, notes

**Checkpoint 2:** enter one real flip (≥ 6 parts, ≥ 2 extra costs). Profit matches your hand calculation to the centavo (SPEC success criterion 1). Review the UI together.

### Phase 3: Complete v1 locally
- [x] T8: Builds list shows total cost and profit
- [x] T9: Delete a build with confirmation
- [x] T10: Build checklist (part slots + case diagram)

**Checkpoint 3:** every user story in the SPEC works locally. Both screens are usable at 375px with no horizontal scroll.

### Phase 4: Accounts and ship
- [x] T11: Access key on the API (superseded by T12)
- [x] T12: Accounts on the API (owner, token auth, isolation)
- [x] T13: Log in and sign up screens
- [x] T14: Deploy (Neon + Render + Vercel)
- [x] T15: README with screenshot, live links, setup

**Checkpoint 4 (done):** all six SPEC success criteria pass on the live site.

### Phase 5: After v1
- [x] T16: CI on GitHub Actions (tests on every push; Render deploys only after they pass)
- [x] T17: Cooler label no longer hidden behind the CPU
- [x] T18: Skeleton loading
- [x] T19: Light / dark mode button

### Phase 6: Part bundles
- [x] T20: Bundles in the API (model, totals, validation, endpoints)
- [x] T21: Show bundles in the parts table (read-only grouping)
- [x] T22: Add, edit and delete bundles and their parts

**Checkpoint 5:** SPEC success criterion 7 passes on the live site.

### Phase 7: Maintenance
- [x] T23: End-to-end test of the main flow in CI (Playwright)

### Phase 8: Demo account
- [x] T24: Demo accounts in the API (endpoint, sample builds, 24-hour expiry, lazy cleanup)
- [x] T25: "Try the demo" and the demo banner in the UI

**Checkpoint 6 (done):** SPEC success criterion 8 passes on the live site.

### Phase 9: Price lookup ([specs/price-lookup.md](price-lookup.md))
- [x] T26: Shop catalogue copy (`ShopProduct`, `refresh_shop_prices`)
- [x] T27: Search API (`GET /api/prices/`)
- [x] T28: "Find prices" in the part form
- [x] T29: Daily refresh on GitHub Actions

```
T26 copy + command ─┬─ T27 search API ── T28 part form UI
                    └─ T29 daily workflow (needs T26's migration live on Neon)
```
T27 → T28 and T29 are independent, so T29 can go any time after T26 is deployed.
Render's build runs `migrate`, so merging T26 creates the table on Neon before T29 needs it.

**Checkpoint 7 (done):** price lookup spec success criteria 1–6 pass on the live site. The scheduled runs of 2026-10-29 and 2026-10-30 were green.

### Phase 10: Part search pop-up ([specs/price-lookup.md, part 2](price-lookup.md#part-2-part-search-pop-up))
- [x] T30: Short names in the search API (`shorten()`, `short_title`)
- [x] T31: The Part box's search pop-up

```
T30 shorten() + short_title ── T31 Part combobox
```
T31's tests use fixtures, so it can be built before T30 is deployed, but it's only useful
live once T30 is on Render. No new dependencies (the combobox is hand-written), no migration.

**Checkpoint 8:** part 2's success criteria 1–5 pass on the live site.

### Phase 11: Builds summary ([specs/builds-summary.md](builds-summary.md))
- [x] T32: Summary API (`GET /api/builds/summary/`) and the demo's sale dated today
- [x] T33: The summary line on the builds list

```
T32 summary API ── T33 builds list line
```
T33's tests use fixtures, so it can be built before T32 is deployed, but it's only useful
live once T32 is on Render. No migration, no new dependencies.

**Checkpoint 9 (done):** the builds summary spec's success criteria 1–4 pass on the live site.

### Phase 12: CI speedups ([specs/ci-speedups.md](ci-speedups.md))
- [x] T34: Cache Playwright's Chromium, cancel superseded PR runs, job time limits

**Checkpoint 10:** the CI speedups spec's success criteria 2–4 hold on the next PRs.

### Phase 13: Copy listing ([specs/copy-listing.md](copy-listing.md))
- [x] T35: Copy listing: the post, the dialog and the header button

One task: the post is only useful through the dialog, and the whole feature is a pure
function, one dialog and one button. Frontend only: no API, migration or dependency.

**Checkpoint 11 (done):** the copy listing spec's success criteria 1–4 pass on the live site.

### Phase 14: Public ids ([specs/public-ids.md](public-ids.md))
- [x] T36: The frontend takes any id, as a string
- [x] T37: Public UUIDs in the database and the API

```
T36 frontend takes any id ── (deployed) ── T37 UUIDs in the database and API
```
T36 goes first and is deployed on its own: it works with today's integer API, so when T37
lands, the frontend is already live and there's no window where the two disagree. T37 is one
task because the four models share one migration, and the children's `build`/`bundle`
fields must switch at the same time as the builds' ids. No new dependencies.

**Checkpoint 12 (done):** the public ids spec's success criteria 1–4 pass on the live site.

### Phase 15: Part condition ([specs/part-condition.md](part-condition.md))
- [x] T38: Set and see a part's condition (field, API, form, table)
- [x] T39: Condition in the Copy listing post, and on the demo's parts

```
T38 set and see a condition ── T39 in the post + demo
```
T38 is the whole path from the form to the table, so it's useful on its own. T39 only reads
the field. One migration (one column with a database default), no new dependencies. Either
order of deploy is safe: DRF ignores a `condition` the old API doesn't know, and the
frontend treats a missing `condition` as blank.

**Checkpoint 13 (done):** the part condition spec's success criteria 1–4 pass on the live site.

### Phase 16: Google sign-in ([specs/google-sign-in.md](google-sign-in.md))
- [x] T40: Sign in with Google (new and returning users)
- [x] T41: The Account page: connect and disconnect Google
- [x] T42: Privacy page, and publishing the Google app

```
(author) Google Cloud client ─┐
T40 sign in with Google ──────┴── T41 Account page: connect / disconnect
T42 privacy page ──── (author) publish the Google app
```
T40 is the whole path from Google's button to a logged-in builds list, and it brings the
`GoogleAccount` table. T41 adds the second way into that table (linking an existing account)
and the page around it. Each task ships on its own. Without a client id set, neither shows a
Google button and the API says "isn't set up", so merging before Render and Vercel have the
id is safe. The only new dependency is `google-auth` (with `requests`), added in T40 once
approved. T42 (added 2026-11-08) is a static page Google needs before the app can leave
Testing; it doesn't depend on T41, but both come before Checkpoint 14.

**Before T40's manual check:** the author creates the Google Cloud consent screen and the
OAuth client (the spec's "Setup outside the code"), and puts the client id in both `.env`
files.

**Checkpoint 14 (done):** the Google sign-in spec's success criteria 1–5 pass on the live site, with
the client id set on Render and Vercel (Vercel builds it in, so it needs a redeploy after
setting it).

### Phase 17: Footer ([specs/footer.md](footer.md))
- [x] T43: A footer on every page, at the bottom of the window on short pages

```
T43 footer (layout + Footer + Login's link goes) ── Checkpoint 15
```
One task: the footer is a few lines, and it only makes sense with the layout that holds it at
the bottom, so they ship together. Frontend only; no API, data or dependency change. It also
makes Privacy reachable when logged in, which T42 left out.

**Checkpoint 15:** the footer spec's success criteria 1–4 pass on the live site, at desktop
and on the author's phone.

### Phase 18: Row inset ([specs/row-inset.md](row-inset.md))
- [x] T44: Every hairline row insets its content 12px from both ends

```
T44 row inset (build page rows + builds list cards + brand rule) ── Checkpoint 16
```
One task, though it touches 8 components: each change is the same class on a row, and
shipping only some of the rows would leave the app inconsistent between merges. Frontend
only; no API, data, token or dependency change. No new tests (spacing), so the screenshots
are the check.

**Checkpoint 16:** the row-inset spec's success criteria 1–5 pass on the live site, at
desktop and on the author's phone.

### Phase 19: Share card ([specs/share-card.md](share-card.md))
- [x] T45: A shared link shows a card; search shows the name and line

```
T45 share card (index.html tags + og-image.png + robots.txt + one test) ── Checkpoint 17
```
One task: the tags point to the image, so neither works without the other, and `robots.txt`
is two lines. Frontend only; no code, API, data or dependency change. The image is a fresh
screenshot of a local demo account's builds list at a 1200×630 viewport. Previews are made by
the platforms' crawlers, so the real check is on the live site.

**Checkpoint 17:** the share-card spec's success criteria 1–5 pass on the live site, checked
by the author in Facebook's Sharing Debugger, LinkedIn's Post Inspector and Messenger.

### Phase 20: Account management, part 1 ([specs/account-management.md](account-management.md))
- [x] T46: Change your username on Account
- [x] T47: Change your password on Account

```
T46 rename ──┐
T47 password ┴── Checkpoint 18
```
Username and password first: they need no email, so they ship and are checked live before any
email work. Each task is the endpoint, its tests and its Account section together. No migration,
no dependency.

**Checkpoint 18:** the account-management spec's success criterion 1 passes on the live site
(a second browser is logged out after a password change), at desktop and 375px, light and dark.

### Phase 21: Account management, part 2 (email)
- [x] S1: Brevo set up and tested (the author, outside the code)
- [x] T48: Confirm-email API
- [x] T49: Add or change your email on Account
- [x] T50: Sign-up needs an email; new Google accounts take a verified Gmail

```
S1 Brevo (author) ──┐
T48 email API ──────┴── T49 Account's Email ── T50 sign-up email ── Checkpoint 19
```
T48 is backend only (settings, sending, the unique index, the two endpoints), so it can merge
before Brevo is ready: nothing in the app calls it yet. T49 is the first change that lets users
trigger an email, so it merges only after S1 shows Brevo's emails land in an inbox. T50 then
makes the email required, last, so sign-up never asks for something that can't be confirmed.

**Checkpoint 19:** the spec's success criterion 2 passes on the live site, with real emails in
an inbox.

### Phase 22: Account management, part 3 (forgot username or password)
- [x] T51: Reset API
- [x] T52: Forgot and reset pages

```
T51 reset API ── T52 forgot + reset pages ── Checkpoint 20
```
Needs part 2's emails. The API ships first with its OWASP tests (same answer either way, link
once and for an hour, token deleted); the pages follow.

**Checkpoint 20:** the spec's success criteria 3–5 pass on the live site, with a real reset
email.

### Phase 23: Portfolio polish ([specs/portfolio-polish.md](portfolio-polish.md))
- [x] T53: Icon buttons and tooltips
- [x] T54: Summary words
- [x] T55: Account page regrouped

```
T53 icon buttons ─┐
T54 summary words ├── Checkpoint 21
T55 account page ─┘
```
Frontend only, no API change. The three tasks touch different files and can go in any order;
each is its own PR. Built from the Portfolio polish section on Ready for development (approved 2026-11-19).

**Checkpoint 21:** the spec's success criteria 1–4 pass on the live site, at desktop and 375px,
light and dark.

### Phase 24: A password for Google-only accounts ([specs/google-only-password.md](google-only-password.md))
- [x] T56: Reset link for Google-only accounts
- [x] T57: Set password on Account

```
T56 reset link ── T57 Set password ── Checkpoint 22
```
No new endpoint, no migration, no new dependency. T56 alone already lets a Google-only account
set a password from "Forgot your username or password?"; T57 adds the button on Account, which
calls the same endpoint. Each is its own PR. Built from the Google-only password section on
Ready for development (approved 2026-11-19).

**Checkpoint 22:** the spec's success criteria 1–4 pass on the live site, with a real email to
a Google-only account.

### Phase 25: Ask before every action that can't be taken back ([specs/confirm-dialogs.md](confirm-dialogs.md))
- [x] T58: Delete a part or an extra cost asks first
- [x] T59: Disconnect Google and Exit demo ask first

```
T58 ConfirmDialog + part and cost ── T59 Disconnect and Exit demo ── Checkpoint 23
```
Frontend only: no API change, no migration, no new dependency. T58 turns `DeleteDialog` into
`ConfirmDialog` and uses it on the build page; T59 reuses it on Account and in the header. Each
is its own PR. Built from the Confirm dialogs section on Ready for development (approved
2026-11-21).

**Checkpoint 23:** the spec's success criteria 1–4 pass on the live site, at desktop and 375px,
light and dark.

### Phase 26: A landing page, and pages Google can tell apart ([specs/landing-page.md](landing-page.md))
- [x] T60: Unknown URLs return 404, private pages ask not to be indexed
- [x] T61: Each page names itself (titles, canonicals)
- [x] T62: A sitemap and the site's name for Google
- [x] T63: The landing page's hero at `/`
- [x] T64: The landing page below the hero
- [x] T65: The blocks below the hero fade in as they scroll into view
- [x] T66: On desktop the hero fills the first screen

```
T60 404s + noindex ── T61 titles + canonicals ── T62 sitemap + site name ──┐
T63 hero at / ── T64 below the hero ───────────────────────────────────────┴── Checkpoint 24
```
Frontend and Vercel only: no API change, no migration, no new dependency. Part 1 (T60–T62) and
Part 2 (T63–T64) don't depend on each other; T60 goes first because a missing rewrite would
404 a real page. Each task is its own PR. The landing page is built from the "Landing page"
section on Ready for development (approved 2026-11-21); its pictures are the app's own
components from fixed demo data, not screenshots. After the deploy, the author submits the
sitemap in Search Console and requests indexing; the repo's description changes with
`gh repo edit` only on the author's yes.

**Checkpoint 24:** the spec's success criteria 1–5 pass on the live site, at desktop and 375px,
light and dark; criterion 6 (the name search) is looked at 1–2 weeks after the indexing request.

### Phase 27: Say when the API is waking up ([specs/waking-note.md](waking-note.md))
- [x] T67: A spinner while you get in, and the waking note after 5 seconds

```
T67 spinner + waking note ── Checkpoint 25
```
Frontend only: no API change, no migration, no new dependency. One task, one PR: the buttons
(log-in page, landing page) and the page skeletons share `components/Waiting.tsx`. Built from
the "Waking note" section on Ready for development (approved 2026-11-21).

**Checkpoint 25:** the spec's success criteria 1–4 pass on the live site after a cold start
(15+ minutes idle), at desktop and 375px, light and dark.

### Phase 28: A 35-second demo video ([specs/demo-video.md](demo-video.md))
- [x] T68: `video/` records steps 1–2 on the live site and plays them with the cursor
- [x] T69: The camera follows the cursor
- [x] T70: Steps 3–4: the bundle and the price lookup
- [x] T71: Steps 5–6: the profit and copying the listing
- [x] T72: Captions, the end card and the final render

```
T68 recorder + cursor ── T69 camera ── T70 steps 3–4 ── T71 steps 5–6 ── T72 captions + render ── Checkpoint 26
```
A new package in `video/` (Remotion 4.0.547 and Playwright 1.64.1, pinned), outside `frontend/`
and `backend/`, so Vercel, Render and CI never build it. No change under `frontend/` or
`backend/`; no API change, no migration. T68 proves the risky parts first: a sharp enough
recording of the live site, and a cursor drawn from the event log that lands exactly on what was
clicked. The tasks run in order because each one adds to `record.ts` and `steps.ts`. One PR per
task. Each recording makes one demo account on the live site (deleted after 24 hours); a few
runs a minute at most.

**Checkpoint 26:** the author watches the final MP4 muted, at full size and on a phone, and would
post it as it is (the spec's success criteria 1–6).

### Phase 29: Slow zooms on the video's details ([specs/demo-video.md](demo-video.md))
- [x] T73: The camera eases in on the profit and holds while the page is still
- [x] T74: Focus beats on the bundle row, the shop results and the listing; the final render

```
T73 camera + profit beat ── T74 three more beats + render ── Checkpoint 27
```
Only `video/` changes: no change under `frontend/` or `backend/`, no new dependency. T73 builds
the whole path on one beat first (the recorder's `focus` event, `camera.ts` from those events
only, the hold in `Demo.tsx`), replacing the profit's `lookAt`; T74 adds the other three and
re-records. The camera is new code: the first camera (T69) followed every click on a spring,
and that is what the author found distracting. One PR per task; each recording makes one demo
account.

**Checkpoint 27:** the author watches the final MP4 muted, at full size and on a phone, and
would post it as it is. It replaces Checkpoint 26, whose video it changes.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Decimal rounding drifts from the hand calculation | High (it's the core feature) | All math in Decimal, percentages quantized once, edge-case tests in T2 |
| `Authorization` blocked by CORS in production | High (nothing works on the live site) | It's in django-cors-headers' default allowed headers. T14 verifies sign-up and a write from the Vercel domain |
| One user reads or changes another's data | High | Every queryset filters by owner; T12 tests each endpoint as a second user |
| Deep link `/builds/3` returns 404 on Vercel | Med | T14 adds a `vercel.json` SPA rewrite |
| Render's free tier sleeps, so the first load takes ~30–60 s | Med (bad first impression) | Accept it for v1. Show a clear loading state, and mention it in the README |
| Totals cause one query per build on the list (N+1) | Low at this scale | `prefetch_related` in T3. A test asserts the query count is constant |
| Scope creep from the spec's extra UI (diagram, dialogs) | Med | The diagram is isolated in T10, last in Phase 3, and can slip without blocking deploy |
| A shop blocks us, changes its JSON, or its robots.txt (price lookup) | Med | A failed refresh keeps the old copy and turns the run red (T26). We stop and talk, never work around a block |
| A half-downloaded catalogue wipes a shop's prices | Med | Rows are replaced in one transaction only after every page downloaded; zero products counts as a failure (T26 tests) |
| GitHub turns off the schedule after 60 days without activity | Low | The results show "Prices from <date>"; README says how to re-enable it (T29) |
| The Neon URL leaks from the workflow | High | Only as a repository secret; the workflow never prints it (T29) |
| "rtx 3060" also matches "3060 Ti" | Low | Results show the full product name and stock; the user picks (T28) |
| A short name drops something that matters (colour, "OC") | Low | The pop-up shows the full shop name under it, and the name stays editable (T31); each bad case becomes a `shorten()` test (T30) |
| The pop-up breaks fast entry (Enter picks instead of saving) | High | Enter picks only an active row; a browser e2e test proves Enter with no active row saves (T31) |
| A request on every typing pause loads Render and Neon | Low | 300 ms pause, 2+ characters, results capped at 20, and the search reads only our ~10k-row table |
| "This month" uses the server's or browser's month instead of Manila's | Med (wrong numbers near midnight on the 1st) | `timezone.localdate()` (`TIME_ZONE = Asia/Manila`); a test with the date mocked on both sides of the boundary (T32) |
| The summary disagrees with the list (bundles, extra costs) | High (the feature is trust in the numbers) | It sums the model's own `profit` and `total_cost`, never a second formula; a test with a bundle and extra costs (T32) |
| A demo opened on the 1st–3rd shows ₱0 this month | Low | The demo's sale is dated today (T32) |
| The post leaks what was paid, a shop or a note | High (a buyer sees the margin) | `listingText` reads only names, categories and the selling price; a test fills in every other field and checks none appear (T35) |
| Copying fails on a phone or an insecure page | Med | The text is selected and the dialog says to press Ctrl+C or use Copy; a test covers the failed path, and a manual paste on a phone (T35) |
| The migration fails or locks the live database | High (the app is down until it's fixed) | One `ADD COLUMN` per table with a database default, on a few hundred rows; run on a copy of the schema in CI first; the migration is reversible (T37) |
| Old code inserts during the deploy and fails on the new column | Med | The column's database default (`gen_random_uuid()`) fills it; a test inserts without it (T37) |
| An integer id slips through somewhere (a nested field, a docs example) | Med (the point of the change) | A test walks every response of all four resources and fails on any integer `id`, `build` or `bundle` (T37) |
| New frontend and old API (or the reverse) disagree mid-deploy | Med | T36 ships first and works with integer ids; it never checks an id's format (T36) |
| Old code inserts during the deploy and fails on `condition` | Med | The column has a database default (`''`); a test inserts without it (T38) |
| The condition label crowds a long name on a phone | Low | It wraps with the name, no new column; checked at 375px (T38) |
| Condition changes the post for builds that have none | Med (posts people already copy) | A test: a build without conditions gives exactly today's post (T39) |
| A forged or someone else's ID token signs someone in | High | Every token goes through `google-auth`'s verification with our client id as the audience; one test runs that real verification on a token signed by a test key, the rest mock it (T40) |
| Tests mock Google, so the real flow breaks only live (CSP, referrer, origins) | Med | The manual check on localhost with a real client id before the PR, and Checkpoint 14 on the live site (T40, T41) |
| A Google sign-in takes over the wrong account | High | Users are found by `sub` only, never by email; connecting needs the user's own token (T40, T41) |
| Someone locks themselves out by disconnecting Google | Med | Disconnect is refused without a usable password (T41) |
| Demo cleanup deletes a Google-only account (no password, like a demo) | High | Google usernames never start with `demo-`; a test with an old Google-only account (T40) |
| Two Google sign-ins pick the same new username at once | Low | Catch the unique-name error and try the next number, as sign-up already does (T40) |
| A page that sets its own height breaks the column, leaving a gap or a scrollbar under the footer | Low | Only the wrapper sets a height (`min-h-dvh`); the flip e2e test checks the footer touches the window's bottom at desktop and 375px (T43) |
| The 24px the inset takes makes a phone row wrap or a page scroll sideways at 320px | Medium | Screenshots at 375px and 320px of a build page and the builds list; tighten a row's own gaps if it wraps, never drop the inset on one row (T44) |
| Brevo's emails land in spam when sent from a free address | High (parts 2–3 don't work for users) | S1 tests delivery to Gmail and one other provider before T49 merges; stop and decide (a domain of our own, another sender) if they land in spam. 2026-11-18: Gmail inbox, mail-tester 5.5/10; accepted, "check your spam folder" in the messages, a domain parked |
| An email sent from a background thread is lost when Render restarts | Low (the user asks again) | A `ponytail:` comment in `emails.py`; a task queue only if it's ever seen (T48) |
| Sign-up needing an email breaks the e2e flow | Med | T50 fills in the email in the flip test; the demo doesn't use sign-up |
| Whoever reads a Google-only account's recovery email can add a password to it | Med | The same as a reset for any password account today; the email is confirmed before it's saved, and setting the password emails a notice and logs every device out (T56) |
| The public reset endpoint gives away which accounts are Google-only | Med | The same 202 answer and timing for every address; the existing "same answer" test now includes a Google-only account (T56) |
| A demo account gets a reset link | Low | Demos can't have an email; a test asks with a demo's (empty) email (T56) |
| A dialog slows fast editing of a build's parts | Low | One extra click only on delete; Cancel is focused and Esc closes it, as with the build's dialog; the spec accepts it (T58) |
| A part inside a bundle still deletes at once | Med | It goes through the same `PartsTable` path; a test deletes a bundled part (T58) |
| Exit demo's dialog doesn't fit a 320px phone | Low | The dialog is `calc(100% - 32px)` wide, like the others; checked at 375px and 320px (T59) |
| A route missing from `vercel.json`'s rewrites 404s a real page live | High | A test matches every `path` in `App.tsx` to a rewrite; the Vercel preview's deep links are opened before merging (T60) |
| `noindex` lands on `/` or `/privacy` by a too-broad pattern | High (the page stops being found) | The paths are listed one by one, never a negative regex; the live headers are checked with `curl` (T60, Checkpoint 24) |
| A page keeps a second canonical (the old static one, or two components) | Med | The static one leaves `index.html` and a test checks it stays out; only Landing and Privacy render one (T61) |
| The JSON-LD `<script>` confuses the CSP hash test, or the CSP blocks it | Low | It's `type="application/ld+json"`, which the test's `<script>` match skips and browsers don't run; checked in the console (T62) |
| The landing page's demo numbers drift from what the demo account really shows | Med (a page about trusting the numbers) | `landingDemo.ts` holds the values the backend's demo test already asserts, with a comment pointing at `builds/demo.py`; a frontend test checks its totals add up (T63) |
| The pictures can be clicked or tabbed into (they're real components) | Med | Each sits in an `inert` wrapper with one `aria-label`; a test checks no control in them can be focused (T63, T64) |
| The header's new Log in button crowds a 320px phone | Low | Checked at 375px and 320px; the name already hides below 410px when logged in, the same rule applies (T63) |
| Google indexes `/` before the landing page ships and keeps the log-in text for a while | Low | Indexing is requested only after T64 is live (Checkpoint 24) |
| A page's tests wait on real time for the 5 seconds | Low (slow, flaky tests) | Fake timers in every test of the note (T67) |
| The note shows on every fast answer too | Med (noise on every visit) | It shows only after 5 s; a test answers at 4.9 s and checks it never appears (T67) |
| Playwright's recording is too soft once the camera zooms in 1.8× | High (the point is a polished look) | T68 records first and checks a zoomed still; if it's soft, try a 2× device scale factor, then screenshots per frame, and write the choice into the spec |
| The drawn cursor drifts from what was really clicked | High (it looks fake) | The recorder logs each click's position and time from the element it clicked; T68 checks stills at clicks, and a test checks the cursor sits at the logged position on a click (T69) |
| The live site changes and the recording breaks or shows something else | Med | The recorder finds everything by role and name, like the e2e tests, and fails loudly when a step's element is missing |
| Today's shop copy has no in-stock "B660M" (it happened on 2026-11-28: H610M instead) | Low | The recorder fails with a clear message; the author picks another search word in `record.ts` (T70) |
| Render is asleep, so the waking note shows in the recording | Med | The recorder asks the API until it answers before opening the site (T68) |
| Repeated recordings hit the limit of 10 log-ins a minute | Low | One demo per run; the recorder stops on a 429 instead of retrying |
| Clipboard access is refused in headless Chromium, so "Copied" never shows | Low | The recorder grants `clipboard-write` to the site's origin (T71) |
| The zooms feel as distracting as the first camera's | High (the reason it was removed) | The camera moves only at the four logged beats, eased over ~1 s with the page still on both sides; nothing else moves it, and a test checks 1× outside the beats (T73) |
| 1.5× still leaves the shop results too small on a phone | Med | Stills at 390 px wide of each beat; if one blurs, raise that beat's zoom in `steps.ts` (1.8× at most) (T74) |
| The video grows past 60 s | Low | The hold lengths live in `steps.ts`; T74 checks the length with `ffprobe` and trims holds first, then pauses |

## Open Questions

1. **Production server (T14):** `gunicorn`, explained to the author on 2026-10-26. Confirm it before adding it in T14.

Resolved: React Router (yes).
