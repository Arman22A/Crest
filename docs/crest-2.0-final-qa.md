# Crest 2.0: final local acceptance

Scope: Crest 2.0 in `crest-2.0`, based on `7126ab4`, the original specification and the accepted stage 1–12 changes. This document does not authorize release. No repository push, Pages update, production DDL, Edge deploy or access to real user records was needed. API/MCP is deferred.

## Functional matrix

| Area | Status | Evidence and limits |
| --- | --- | --- |
| Calendar and progress | Implemented | Six scales, previous/next, device position, empty/planned/partial/completed progress, range selection and context controls. Calendar and gesture unit tests; date navigation, progress and keyboard menu in Chromium/WebKit. |
| Agenda and tasks | Implemented | Add/edit/complete/delete from the real browser and local API; task categories, time overlap, past/future moves and linked-task history have regressions. Challenge warning exercised during task creation. |
| Habits | Implemented | Five recurrence modes, three measurements, history, archives and dated rules. Unit tests cover quotas, mixed units and linked marks; live sync smoke creates an automatic habit and checks the persisted completion. |
| Analytics | Implemented | Five blocks, period comparison, overlapping and overnight time, no-data versus zero, rest days and KPI method version tested. Plot navigation and drawing tested in both engines; no new Figma pixel audit. |
| Rest and discipline | Implemented | Conflict and period boundaries tested at logic and database layers; history, closed Moscow day, three flame colors and motion tested in both engines. |
| Search | Implemented | Full-screen filters, hidden rest context, archives, keyboard focus, 3,700 matches across 74 pages and oldest match in both engines. |
| Settings, profile, localization | Implemented | RU/EN, persisted values, time zone, system theme and six accents in both engines. Profile settings reachable; protected browser screens and preference conflicts checked. |
| Account, devices, recovery | Implemented; device checks pending | Local GoTrue, owner/RLS, empty-owner first write, device revocation, real PKCE recovery via Mailpit. Lock and audit UI checked; virtual authenticator is not an iPhone or hosted Passkey test. |
| Offline, PWA, sync | Implemented; iOS check pending | Chromium cold offline reload plus independent device conflict through real HTTP. WebKit has a separate backend-outage test; full offline Service Worker navigation is not established on Windows WebKit. |
| Existing restore and persistence | Implemented | Existing isolated app/HTTP regressions: large history, restore receipt, later revisions, hidden history and reload. No production data used. |
| Notifications and Cron | Implemented; delivery check pending | Locale and confirmed preference SQL tests, subscribe/unsubscribe and protected dispatcher on the real local stack. No external notifications sent. Native iPhone delivery not verified. |
| Adaptation and animation | Implemented | 390×850 and 1440×900, Chromium/WebKit, both themes, focus, reduced motion, key interactions. No native gesture, vibration or installed iOS assertion. |
| Agent API/MCP | Deferred | No production deployment of `crest-agent-api` in the earlier read-only inventory. Do not deploy it or use bulk function deployment. |

## Fixes and regression coverage

- The owner API verifies ownership and the live session independently of a user's progress row. First pull can return revision zero and first push can initialize progress; nonowners are still denied.
- Cached V1 writers cannot replace a V2 snapshot. The two write gateways distinguish client generations; the normal gateway binds that decision to the exact revision it inspected. V1 can still write V1 before promotion. The V2 app marks its snapshots and signals updates without clearing the pending outbox. The local HTTP test exercises both paths.
- Updated the static asset and Service Worker cache versions. The preference test waits for the animated streak value instead of requiring the final number before animation completes.
- The Service Worker no longer intercepts API writes or cross-origin requests, and returns a valid network error when there is no cached resource. The locale migration grants the server role explicit access to reminder configuration and subscriptions without exposing server configuration to user roles.
- Added a V1→V2 PostgreSQL fixture and assertion SQL plus a browser smoke with two independent sessions, deployed local Edge Functions and a real database. The browser harness changes connection constants only and blocks external access via CSP; its loopback proxy never fabricates an API response.

## Evidence

- PostgreSQL 17.6 and GoTrue 2.195.0 in disposable Docker: the three checked-in V1 baseline files followed by all nine V2 migrations. Compared current and legacy progress, IDs/revisions/timestamps, reminder settings, history and Auth. Exercised existing-session RLS and optimistic concurrency after upgrade. This is a baseline rehearsal, not proof that production has identical rows.
- Local Supabase CLI 2.115.0: four pgTAP files, 62 assertions. Node: 108 tests. HTTP: local Auth, PostgREST and Edge runtime; no simulated backend in the HTTP suite.
- Browser scripts: motion/maps, localization, search/streak, preferences, account protection, large-history app recovery, and the real local HTTP CRUD/sync smoke. Chromium and Playwright WebKit on Windows; no physical iPhone.
- Reproduce using `supabase start`, `supabase test db`, `node --experimental-strip-types --test tests/*.test.mjs`, `node tests/supabase-http-smoke.mjs` and `node tests/browser-sync-smoke.mjs`. Set `CREST_TEST_SUPABASE` to the CLI executable if not on PATH, and `CREST_PLAYWRIGHT` to the installed package path if not available locally. On Windows with no native psql, set `CREST_TEST_DB_CONTAINER=supabase_db_crest` to run HTTP fixtures through the local container. The V1 upgrade SQL runs only in a fresh local PostgreSQL: apply the V1 baseline, `tests/crest-v1-upgrade.sql`, all nine V2 files in order, then `tests/crest-v1-upgrade-verify.sql`, with `ON_ERROR_STOP` and per-migration transactions.

## Release handoff (do not execute during acceptance)

1. Obtain explicit publication approval. Reverify migration versions, the three function deployments, the active Cron route, Auth redirect allowlist and owner session configuration. The earlier catalog showed hosted V1 history with different version IDs than local V1. Do **not** run unqualified `db push`, `--include-all` or migration repair. Prepare a reviewed nine-file forward-only plan with the correct hosted migration ledger; verify that existing payloads satisfy the new JSON text size constraint using a count only.
2. Arrange a short write-pause window. The earlier inventory found hosted `crest-user-api` v2 still calling `crest_push_progress`, hosted `crest-api` v13 using direct writes, and Cron already calling `crest-cron-dispatch`. Replace the legacy gateway with the guarded version at the start of the window so it cannot keep writing directly; legacy requests can fail closed until the DB update. Apply only the reviewed nine files, then immediately deploy the matching `crest-user-api`. Deploy `crest-cron-dispatch` only after its locale columns exist. Deploy by explicit slug, not bulk; do not deploy the deferred agent endpoint.
3. Confirm owner pull and guarded write/readback, denial of old RPC, and the scheduler route before allowing regular edits. If this fails, stop at the last successful step, preserve the new revisions and roll forward with a compatible Edge fix. Do not restore old grants, redeploy the direct-writing gateway, drop V2 objects, or point V1 at writable V2 history as a shortcut.
4. Review unpublished changes and verify the Pages publishing source and actual release commit. After approval only, release the matching frontend and verify the deployed Service Worker cache, a reopened installed PWA, account access and readback. If presentation needs a rollback after V2 writes, use a compatible V2 frontend or hold writes; reverting to V1 is not a writable rollback. Verify native iPhone installed/offline use, Passkeys, and Web Push separately.

References: [Supabase migration workflow](https://supabase.com/docs/guides/local-development/database-migrations), [Edge deployment](https://supabase.com/docs/guides/functions/deploy), [Passkey configuration](https://supabase.com/docs/guides/auth/passkeys), [Pages publish source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
