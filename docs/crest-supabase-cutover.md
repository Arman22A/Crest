# Crest 2.0 Supabase cutover

Scope: Proggressor (`bclhwefsswxtqtwzppik`), server sources at `09a4528`. This is a historical record of the approved production update. Do not rerun the SQL bundle. The frontend has a separate [Pages release plan](crest-pages-release.md).

## Production result

- Committed exactly nine V2 migrations (19 ledger rows total). The owner progress revision stayed at `1125` through the cutover. RLS and all three progress guards are active. Legacy RPC and direct writes are denied, and the replacement write RPC is restricted to the server role.
- Deployed `crest-user-api` v3 (JWT on), `crest-api` v14 and `crest-cron-dispatch` v3 (JWT off, request-level authentication). Confirmed all deployed sources match `09a4528`, unauthenticated requests are rejected, and scheduled Cron calls return HTTP 200. The agent function remains undeployed.
- The owner confirmed V1 can load the existing data. No production test task was created and no new revision was observed at the frontend release preflight.

## Pre-cutover state

- PostgreSQL 17.6; ten hosted V1 migration entries ending at `20260827134749`; zero of the nine V2 entries. The older local baseline filenames **are not** the hosted migration ledger. No current payload exceeds the new 4 MiB JSON-text constraint. One eligible Crest owner; Auth dependencies present.
- `crest-api` v13 (JWT gateway verification off) writes to `progress_sync` directly with `service_role`. `crest-user-api` v2 (verification on) calls `crest_push_progress`. `crest-cron-dispatch` v2 (verification off, scheduler secret in handler) is already the active minute Cron target. The last 15 observed SQL jobs had no SQL-level failures; that does not prove HTTP delivery.
- Reminder secret entries exist and the VAPID **public** key matches the client, checked without emitting secret values. Email sign-up is open on the hosted project; anonymous sign-in is off and the owner allowlist controls Crest access. Hosted redirect allowlist and Passkey settings were not visible through the read-only tools; no Auth configuration change belongs to this cutover.
- No `crest-agent-api` deployment. Its source, config and SQL remain; no production deployment workflow was found. Never use a slug-less deploy.

## Executed sequence and acceptance checks

1. Use a short write-pause window. Have the owner confirm current sync and close editing clients. Recheck project ref, hosted migration ledger and function versions, owner availability, and administrative access to SQL Editor and Edge deployment. Prepare all three function packages from `09a4528`, with unchanged gateway JWT settings. Do not start without access to deploy the replacement functions immediately after the commit.
2. From this checkout, generate the single reviewed transaction with `node tools/crest-supabase-rollout.mjs` (this command only prints SQL). Run that complete SQL batch once in the project SQL Editor as `postgres`. It takes bounded locks, checks the exact hosted V1 ledger and constraints, revokes the legacy direct table writes and old RPC from `service_role`, applies the nine explicit files in order, writes their ledger rows in the same transaction, verifies ACLs and refreshes PostgREST's schema cache. Do not substitute a partial selection, blind `db push`, `--include-all` or migration repair. If a lock or preflight fails, do not proceed. At commit, old writers intentionally fail closed until replaced.
3. Deploy **individually**, in order: `crest-user-api` first (restore standard sync, gateway JWT on); `crest-api` second (legacy compatibility with guarded RPC, gateway JWT off); `crest-cron-dispatch` third (new locale columns exist, gateway JWT off). For each, use `supabase functions deploy <slug> --project-ref bclhwefsswxtqtwzppik` with this checkout's config; confirm the version and flag before continuing. Do not push config or deploy the agent endpoint.
4. Verify all 19 ledger entries, denied old RPC and direct writes, allowed guarded RPC, RLS, all three deployed slugs/flags and absence of `crest-agent-api`. With owner present, confirm authenticated pull from the current live client (still V1), then observe the next normal owner-approved sync and its revision/read-back; do not create synthetic production tasks or write a V2 snapshot before frontend approval. Verify Cron's scheduler-authenticated response in logs, not only the SQL job outcome. No manual push notification as part of this run. Reopen editing only after read/write and ACL checks pass.
5. If SQL fails before commit, the transaction rolls back. If a rollout command times out, confirm ledger and ACLs before retrying. If an Edge deploy or smoke fails after commit, keep the write fence, pause editing and repair forward with a compatible function. **Never** grant legacy write access back or deploy a direct-writing V1 handler. Frontend publication requires separate approval.

## Rehearsal

On isolated Docker PostgreSQL 17.6 with GoTrue Auth and Cron workers disabled: all nine files applied in order over the V1 schema and synthetic data. A second clean database tested the exact generated batch against the observed hosted ledger and legacy ACLs. It committed nine entries, preserved Auth, historical records, progress IDs/revisions and reminder settings, denied the old RPC/direct update under the legacy role and allowed guarded write plus a revision conflict. Replaying the same batch was rejected by the ledger gate. No production writes or external push delivery were attempted.

The local Supabase HTTP smoke suite also passed with the new ACLs, exercising the guarded user and legacy gateways, restore, reminder authorization and the retained agent RPCs via the isolated agent function.

References: [Supabase migrations](https://supabase.com/docs/guides/local-development/database-migrations), [Edge deployment](https://supabase.com/docs/guides/functions/deploy).
