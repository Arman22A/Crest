# Crest 2.0: stage 1 data integrity

## Conflict policy

The browser merges its last acknowledged snapshot, the server revision, and
its current local snapshot. Tasks are matched by stable ID within a calendar.
Legacy occurrences sharing an ID are paired by date first; an unmatched pair
is treated as a move only when exactly one match remains on each side.

- Independent additions, edits and completion marks are combined.
- An explicit removal of an occurrence in the common snapshot wins against
  an edit or move of that occurrence. Remaining occurrences are unchanged.
- For the same field changed on both sides, the newer task timestamp wins
  (legacy records fall back to the date timestamp); ties favor the server.
  Completion uses the entry timestamp. Same-field ordering can be affected by
  device clock skew.
- Automatic habit rules, date-specific marks and historical records stay in
  the backup. A moved task keeps its habit linkage and completion. Habit
  marks are shared per habit and date, not per task occurrence.

## Offline and persistence

The pending marker, server checkpoint, and in-flight request are stored with
the account's local progress in a single browser storage record. They are
not part of cloud payloads or exports. On reopen or reconnect, the browser
reuses the unacknowledged request and checks the revision before rebasing.
Changes made during a request remain pending until acknowledged separately.
An ambiguous old local snapshot without a checkpoint may need manual review;
it must not silently overwrite the cloud. Browser quotas, cleared site
data, multi-tab writes in one profile, and an ambiguous lost acknowledgement
followed by multiple new server revisions need separate coverage.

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
