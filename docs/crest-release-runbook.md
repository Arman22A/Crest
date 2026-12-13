# Crest 2.0: backup and release gates

This runbook does not authorize or automate any production change. The target is Proggressor (`bclhwefsswxtqtwzppik`), PostgreSQL 17 on Supabase Free. Keep `crest-agent-api` undeployed; do not use a bulk function deploy.

## Backup on Windows

1. Stop editing Crest and confirm each device has synced. Preserve an unsynced device's export or browser data separately; do not sign out, uninstall or clear storage. Device-only edits are not part of PostgreSQL. Avoid replaying an entire stale snapshot over newer data.
2. Use PowerShell 7.4 and native PostgreSQL 17 command-line tools. In the Supabase Connect dialog choose Session pooler on port 5432, or Direct on 5432 with IPv6. Use the CA chain trusted by the selected endpoint. Use an empty, access-restricted directory on an encrypted disk, outside all Git checkouts and sync folders. Never paste passwords or URLs containing passwords into chat, arguments or scripts.
3. Run only these modes after authorizing access to production data:

   ```powershell
   $network = @{ Connection = 'SessionPooler'; ServerName = '<Connect hostname>'; CaFile = '<trusted CA file>' }
   .\tools\crest-backup.ps1 -Mode Preflight @network
   .\tools\crest-backup.ps1 -Mode Backup @network -Folder '<private directory>'
   .\tools\crest-backup.ps1 -Mode Verify -Folder '<private directory>'
   ```

   Preflight verifies client-to-endpoint TLS and reads only PostgreSQL version and two catalog flags. Expected result starts with PostgreSQL 17 and ends with `t|t`. Backup prompts for the DB password; it writes one custom-format database snapshot, a role inventory without role passwords, an object catalog and SHA-256 checksums. Verify checks required table data and file hashes; it does not prove restorable data. Keep a second encrypted copy and verify it too.

   For `password authentication failed`, check the endpoint and matching username: `postgres.<project ref>` for session pooler, `postgres` for direct. Use the **database** password, not the dashboard password, JWT, API key or token. Use the prompt instead of embedding a password in a URL. An SSL EOF on its own does not identify a cause: first verify network/IPv6 reachability and endpoint mode; run the short preflight over the other supported endpoint if available. Do not retry repeatedly, weaken TLS, reset passwords or change connection settings. Do not treat a partial file as a backup.
4. Inventory: include all accessible application tables in `public` and `private`, Auth users/identities/credentials/sessions, migration history, schema, constraints, sequences, RLS/grants, Cron and Vault. Storage files are separate from Storage metadata. Keep Edge source/versions, Auth config and existing secret values or a recovery route for them in a separate private inventory controlled by the owner. Encrypted Vault rows alone do not include the encryption root key. Never capture decrypted Vault rows for convenience. Neither a database archive nor the role inventory captures the whole managed Supabase platform.

## Restore drill

Provision PostgreSQL 17 on loopback only, with network egress blocked and `cron.launch_active_jobs=off`. Set up compatible Supabase extensions and the required roles from the reviewed inventory; do not replay all hosted role statements. Create a fresh `crest_restore_test` database without application or managed table definitions for the full archive replay. If an extension or Supabase-managed object prevents faithful native replay, stop: use the supported Supabase logical migration process on a disposable, offline Supabase-compatible stack with reviewed managed-schema restore steps. Never skip failing objects and call the result complete.

```powershell
.\tools\crest-backup.ps1 -Mode RestoreTest -TestPort 55432 -Folder '<private directory>'
```

Compare source and restored counts and revisions from the same paused-write window; compare stable task and calendar IDs, marks, habit history, owner/user UUID relationships, previous snapshots, role grants and policies. Inspect only trusted output locally. Check sign-in, read and revision-checked write with a synthetic identity after the data comparison; do not activate restored sessions, push, Vault secrets or real scheduled jobs. No release without successful restore and integrity checks.

References: [Free-tier backup policy](https://supabase.com/docs/guides/platform/backups), [connection modes](https://supabase.com/docs/guides/database/connecting-to-postgres), [Supabase logical restore and platform exclusions](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).

## Production cutover, only after approval

1. Verify a recent private backup and preserve device drafts. Record the current Pages artifact (`058f7c1` at last check), deployed versions (`crest-user-api` v1, `crest-api` v12, `crest-cron-dispatch` v1), Auth redirects and one active reminder job. Confirm production catalog and migration journal against the preflight; do not use a bulk database push. The V1 migration versions differ from local filenames.
2. Rehearse on an isolated stack, then schedule one write pause. Apply the nine V2 migrations in timestamp order: `20261206034411`, `20261206034816`, `20261206120449`, `20261206162754`, `20261207183000`, `20261207210000`, `20261208010857`, `20261208013313`, `20261208145931`. The fourth migration removes the RPC used by the currently deployed user gateway; do not reopen writes until the matching new gateways are live. The second migration is a schema dependency only; no agent function deployment.
3. Update `crest-user-api` (JWT on), `crest-api` compatibility gateway and, for localized reminders, `crest-cron-dispatch` (scheduler secret; reuse the existing job). No Auth changes or secret rotation assumed. Confirm old client pull/push works against the new gateway, and new client restore, revision conflicts and settings work. Check no public agent endpoint exists. Keep the write pause on failure.
4. Only then merge the reviewed candidate into `main`; Pages publishes from `main`. Verify HTTPS response, candidate asset versions and worker cache, then update the installed iPhone PWA without clearing storage. Confirm local drafts, normal read/write, and a second device. The native iPhone check cannot be replaced by Playwright WebKit.
5. On trouble preserve fresh cloud and device data before recovery. A static rollback uses the previous Pages artifact with a fresh worker version; validate old-client compatibility with the current schema before re-enabling writes. Do not deploy the old Edge gateway against revoked grants. For backend failures prefer a tested forward fix; a production restore or grant change requires separate approval. Never replay a pre-release dump over new writes without reconciling them.
