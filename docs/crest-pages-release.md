# Crest 2.0: frontend release

Production Supabase has already been upgraded. The release does not apply SQL,
deploy Edge Functions, enable the agent endpoint, or modify auth settings.
Use the current read-only checks and [server cutover record](crest-supabase-cutover.md).
The owner confirmed V1 loads the existing data; the first confirmed V2 write is
a production acceptance step, not something that can be assumed from a pull.

## Release sequence, only with explicit approval

1. Record the exact local candidate (`git rev-parse HEAD`), the hosted `main`
   SHA, the latest successful `github-pages` deployment and the cloud revision.
   The checked baseline was `058f7c1d48bf7555420fe35dba5b5da27a76c495`.
   The last successful Pages deployment came from `main` and serves the root
   app files. Confirm `main` and `/(root)` in Pages settings before pushing to
   `main`. Stop if that or the
   production function versions differ from the approved state. Ask the owner
   to pause edits on other devices; leave browser and PWA storage intact.
2. Push only the reviewed `crest-2.0` candidate. Wait for both `Security tests`
   jobs to pass on that exact SHA. Check that hosted `main` is its ancestor;
   stop on divergence, failing CI, or branch protection that prevents the
   approved update. Do not publish the separate local `main` worktree, which
   is stale and diverged from hosted `main`. Never force-push.
3. Advance hosted `main` to the reviewed candidate with a normal fast-forward
   push (`git push origin <reviewed-sha>:refs/heads/main`) or the repository's
   required approved PR process. Wait for the `github-pages` deployment tied
   to the resulting SHA. Do not change Pages settings or Supabase as a fallback.
4. From a fresh window, check the existing HTTPS URL `/Crest/` and `/Crest/index.html`,
   `sw.js?v=2.0`, the manifest and every required precache URL. Check that the
   two `_shared` browser scripts return JavaScript, not a 404 or HTML page, and
   that the worker controls the page with the `crest-v2.0` cache. Verify that
   the manifest keeps `id: ./` and `start_url: ./index.html`. Pages serves the
   current shell with `max-age=600`; allow the CDN to catch up and compare
   responses against the reviewed version instead of clearing site data.
5. On a single owner device, reopen the existing installation online and
   verify login and recognizable existing data before writing. Use the next
   real intended edit to check accepted sync, increased server revision, and
   readback on a second device. Keep other devices paused until they also load
   V2; never force old drafts over a fresh revision. Check an offline reopen
   after the stable worker has installed. Browser WebKit is not physical iOS;
   installed iPhone behavior and real Push delivery remain device checks.

## Stop and recover without losing data

- Before touching `main`, stop on a failed gate. The existing site stays live.
- After deploy, stop editing/checking writes if auth, required assets, offline
  shell or data readback fails. Record the deployed SHA, worker version, server
  revision and error. Leave the database, caches and pending device data intact.
- Prefer a tested forward fix with a fresh worker/cache version. Do not
  restore V1 as a write-capable frontend, force-push, clear site data, uninstall
  the PWA, reopen the old RPC, replay a snapshot, or revert Supabase migrations.
  Once V2 data is saved, an older client must not write over it.

References: [GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site),
[Jekyll path filtering](https://github.com/jekyll/jekyll/blob/v3.10.0/lib/jekyll/entry_filter.rb),
[Service Worker cache update mode](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/updateViaCache).
