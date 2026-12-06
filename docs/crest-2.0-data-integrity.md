# Crest 2.0: stage 1 data integrity

## Conflict policy

The browser merges its last acknowledged snapshot, the server revision, and
its current local snapshot. Tasks are matched by stable ID within a calendar.
Legacy occurrences sharing an ID are paired by date first; an unmatched pair
is treated as a move only when exactly one match remains on each side.

- Independent additions, edits and completion marks are combined.
- An explicit removal of an occurrence in the common snapshot wins against
  an edit or move of that occurrence. Remaining occurrences are unchanged.
- For the same field changed on both sides, the acknowledged server value
  wins (or the value already recorded in shared browser storage for a tab
  race). Device times are metadata, not a conflict ordering mechanism.
- Automatic habit rules, date-specific marks and historical records stay in
  the backup. A moved task keeps its habit linkage and completion. Habit
  marks are shared per habit and date, not per task occurrence.

## Offline and persistence

The pending marker, server checkpoint, and in-flight request are stored with
the account's local progress in a single browser storage record. They are
not part of cloud payloads or exports. On reopen or reconnect, the browser
reuses the unacknowledged request and checks the revision before rebasing.
Changes made during a request remain pending until acknowledged separately.
Two account tabs use Web Locks for short local read/merge/write sections and a
separate lock for pushes; a network wait does not block the local edits. In a
browser without Web Locks, the app reports that account data could not be
safely saved and offers export instead of racing another tab.

After an unknown push outcome and multiple later revisions, there is no
server receipt to distinguish a committed request from an uncommitted one.
The app stops push/pull reconciliation and persists the conflict and local
draft across restarts. Settings > Data shows the conflict; downloading JSON
is available, or the user can load the cloud version after creating a local
safety copy. Never import that entire old snapshot to reconcile individual
edits; compare the copies and reapply only the intended entries. Crest does
not automatically replay the ambiguous operation.

## Visual QA

Run `node tools/visual-preview.mjs` and open `http://127.0.0.1:4361/`.
This loopback-only origin forces preview mode without requiring query parameters.
It uses separate browser storage, serves only allowlisted static assets, and
blocks external requests via Content Security Policy. It has no production
Auth or APIs. Use responsive emulation for mobile until a separate device
test environment is authorized.

## Server writes and migration

Authenticated browser roles retain only owner-scoped reads. The user Edge
gateways validate the payload and use an internal transaction which checks the
confirmed owner, active session and base revision. V1 code transfer also
requires the current account revision; it is claimed once atomically without
deleting the original progress. The server-side agent keeps its own restricted
and revision-checked writer. No release changes are included here.

The V1 fixture is synthetic. It checks migration, JSON export, restore and
repeat migration including retained custom calendars, task IDs, marks, profile
image and historical fields, without generating starter tasks. Before release,
rehearse a V1-to-V2 PWA upgrade and rollback against an isolated stack, check
larger sanitized exports, quotas and a physical iPhone, and coordinate the
database grants and function rollout with the matching PWA release.
