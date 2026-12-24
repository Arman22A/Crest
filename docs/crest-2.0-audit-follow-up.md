# Crest 2.0: independent audit follow-up

Branch: `crest-2.0`. The commit containing this file is the follow-up to acceptance commit `443db8d`. Use `git rev-parse HEAD` and `git status --short --branch` for the exact checked-out revision and live worktree state.

## Scope

- Removed the daily notes and energy UI, the hidden daily focus editor, the old profile modal and summary, and their unused handlers, styles and translations. The current Settings section still mounts account, photo, planner and reminder controls. Schedule, search, analytics, API/MCP and current agent-management screens remain.
- Removed the three knight-theme images, obsolete icons and visual selectors. An old saved theme value still maps to dark. Historical day notes, recorded energy (including zero), focus and goals remain in existing data and can still be read through migration/sync/import. New planner records do not invent notes or energy.
- Kept the agent Edge Function, operation code, SQL migrations, RPCs and Settings screens. Removed only the obsolete duplicate dialog. No production Supabase call, migration, deploy, publication, push or merge was performed.

## PWA and Push

- Service Worker `2.0-dev.32` installs the required shell before activation. Startup registers it even if async storage initialization ends after the load event. The manifest identity and standalone start URL are unchanged. Malformed push data falls back to generic copy, and notification clicks stay in the app scope.
- The signed-in page reconciles push subscriptions on startup, reconnect and browser rotation. It does not forget an old address until the server acknowledges revocation. A failed registration retains intent for retry; test notification is available only after server registration. Offline disable attempts local revocation and retains the last known server address while cleanup is unconfirmed.
- The sender distinguishes terminal 404/410 from transient provider failures, does not delete a changed subscription based on an obsolete send result, and bounds each send. The dispatcher can retry for ten minutes after the scheduled time, on the same local day. Reminder payloads are bounded so large agendas cannot cause otherwise valid progress writes to fail on reminder metadata.

## Verification

- Automated: 117 Node unit/contract checks, regenerated validator check, 62 local PostgreSQL pgTAP assertions and Supabase HTTP smoke. The local HTTP checks exercise registration/unregistration, dispatcher authorization, agent approval/replay and recovery; no external push was sent. Simulated failure tests cover subscription rotation, lost acknowledgement, permission revocation, offline disable, provider failure classification and Service Worker event handling.
- Chromium and Windows WebKit: manifest resources and simulated worker version replacement with cache cleanup, synced task CRUD, linked habit completion and reconnection. Chromium additionally verifies an offline reopen. Windows WebKit's backend-interruption test is not an iOS offline or delivery test.
- Neither success from the browser nor acceptance by a push service proves delivery. Verify on a physical iPhone against a separately authorized HTTPS test environment: installation from the Home Screen, user-initiated permission, notification while foregrounded and while locked/closed, flight-mode recovery, app update, subscription renewal, disable/no subsequent delivery, click-through and badge behavior. Also verify the server/client VAPID public key match and cron execution in that environment. A timeout after provider acceptance can still produce a retry; the sender does not provide exactly-once delivery.

On iOS/iPadOS, Web Push applies to Home Screen web apps and permission must be requested through a direct user interaction. See [WebKit's iOS Web Push documentation](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) and [MDN on subscription-change delivery and compatibility](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerGlobalScope/pushsubscriptionchange_event).

## Existing local worktree

Outside this change, these edits were already present and were left untouched:

- Modified: `.gitignore`, `docs/crest-release-runbook.md`, `tools/crest-backup.ps1`.
- Untracked: `docs/crest-backup-ipv6.md`, `docs/crest-sql-export.md`, `tests/sql-export-smoke.mjs`, `tools/crest-sql-export.sql`, `tools/verify-crest-sql-export.ps1`.
