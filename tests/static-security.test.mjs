import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { runInNewContext } from "node:vm";

const root = new URL("..", import.meta.url).pathname.replace(/^\/(.:)/, "$1");
const read = (path) => readFileSync(join(root, path), "utf8");

test("client and Edge sources contain no private key material", () => {
  const files = [
    "index.html", "script.js", "settings.js", "progress-sync.js", "sw.js",
    "supabase/functions/crest-api/index.ts",
    "supabase/functions/crest-user-api/index.ts",
    "supabase/functions/crest-agent-api/index.ts",
    "supabase/functions/crest-cron-dispatch/index.ts",
    "supabase/functions/_shared/server-secrets.ts"
  ];
  const source = files.map(read).join("\n");
  assert.doesNotMatch(source, /sb_secret_[A-Za-z0-9_-]{12,}/);
  assert.doesNotMatch(source, /BEGIN (RSA |EC )?PRIVATE KEY/);
  assert.doesNotMatch(source, /OPENAI_API_KEY/);
});

test("the four primary pages and their local settings assets are available offline", () => {
  const html = read("index.html");
  assert.deepEqual([...html.matchAll(/data-organizer-page="([^"]+)"/g)].map((match) => match[1]),
    ["calendar", "habits", "analytics", "settings"]);
  const worker = read("sw.js");
  for (const match of worker.matchAll(/"\.\/((?:assets\/figma\/|settings\.js)[^"?]*)(?:\?[^"]*)?"/g)) {
    assert.ok(read(match[1]).length > 100, match[1]);
  }
  assert.match(worker, /settings\.js\?v=/);
  assert.match(worker, /progress-sync\.js\?v=/);
  assert.match(html, /id="settingsSpace" class="organizer-page"/);
  assert.doesNotMatch(html, /https:\/\/www\.figma\.com\/api\/mcp\/asset\//);
});

test("function authentication modes stay split", () => {
  const config = read("supabase/config.toml");
  assert.match(config, /\[functions\.crest-user-api\][\s\S]*?verify_jwt = true/);
  assert.match(config, /\[functions\.crest-cron-dispatch\][\s\S]*?verify_jwt = false/);
  assert.match(config, /\[functions\.crest-agent-api\][\s\S]*?verify_jwt = false/);
  assert.match(read("supabase/functions/crest-user-api/index.ts"), /auth: "user"/);
  assert.match(read("supabase/functions/crest-cron-dispatch/index.ts"), /cron_secret_hash/);
  assert.match(read("supabase/functions/crest-user-api/index.ts"), /await requireOwner\(context\.supabase\)/);
  assert.match(read("supabase/functions/crest-api/index.ts"), /export default \{ fetch:/);
  assert.doesNotMatch(read("supabase/functions/_shared/http.ts"), /x-cron-secret/i);
});

test("the release worker, HTML and cached app script use the same release version", () => {
  const worker = read("sw.js");
  const version = worker.match(/const cacheName = "crest-v([^"]+)"/)?.[1];
  assert.ok(version);
  assert.ok(read("index.html").includes(`src="script.js?v=${version}"`));
  assert.ok(worker.includes(`"./script.js?v=${version}"`));
  assert.ok(read("index.html").includes(`href="styles.css?v=${version}"`));
  assert.ok(worker.includes(`"./styles.css?v=${version}"`));
  assert.ok(read("script.js").includes(`register("sw.js?v=${version}", { updateViaCache: "none" })`));
});

test("the service worker leaves API writes alone and returns a network error on cache miss", async () => {
  const listeners = new Map();
  const origin = "https://crest.example.test";
  runInNewContext(read("sw.js"), {
    URL, Response, fetch: async () => { throw new TypeError("Offline"); },
    caches: { open: async () => ({ match: async () => undefined }) },
    self: { location: { origin, href: origin + "/Crest/sw.js" },
      addEventListener: (name, callback) => listeners.set(name, callback) }
  });
  const respond = (method, url) => {
    let result;
    listeners.get("fetch")({ request: { method, url }, respondWith: value => { result = value; } });
    return result;
  };
  assert.equal(respond("POST", origin + "/test-backend/functions/v1/crest-user-api"), undefined);
  assert.equal(respond("GET", "https://edge.example.test/data"), undefined);
  assert.equal((await respond("GET", origin + "/Crest/missing.js")).type, "error");
});

test("reminder cron migration preserves the protected server secret", () => {
  const migration = read("supabase/migrations/20260827000000_switch_reminder_cron_dispatch.sql");
  assert.match(migration, /cron\.alter_job/);
  assert.match(migration, /replace\(reminder_job\.command, '\/crest-api', '\/crest-cron-dispatch'\)/);
  assert.doesNotMatch(migration, /x-cron-secret/i);
  assert.doesNotMatch(migration, /vault\.decrypted_secrets/i);
});

test("secure API rollout uses the protected endpoint and keeps the rollback URL", () => {
  const client = read("script.js");
  assert.match(client, /const secureCloudRollout = true;/);
  assert.match(client, /const legacyCloudFunctionUrl = .*\/crest-api";/);
  assert.match(client, /const secureCloudFunctionUrl = .*\/crest-user-api";/);
});

test("the planner stays hidden and inert until authentication succeeds", () => {
  const html = read("index.html");
  const css = read("styles.css");
  const script = read("script.js");
  assert.match(html, /<div class="app-root" id="appRoot" aria-hidden="true" inert hidden>/);
  assert.match(css, /body:not\(\.is-authenticated\) \.app-root/);
  assert.match(script, /appRoot\.inert = !authenticated/);
  assert.match(script, /setAuthenticatedUi\(false\)/);
});

test("PWA keeps an id and repairs changed push subscriptions through the page", () => {
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.equal(manifest.id, "./");
  const worker = read("sw.js");
  const client = read("script.js");
  assert.match(worker, /pushsubscriptionchange/);
  assert.match(worker, /CREST_PUSH_SUBSCRIPTION_CHANGED/);
  assert.match(client, /CREST_PUSH_SUBSCRIPTION_CHANGED/);
  assert.match(client, /refreshNotificationSubscription/);
});

test("device-data deletion is gated by cloud save and notification revocation", () => {
  const client = read("script.js");
  const secureLogout = client.slice(client.indexOf("async function logoutAndDeleteDeviceData"), client.indexOf("async function revokeDeviceNotification"));
  const deletion = secureLogout.indexOf("protection.destroyLocalData");
  assert.ok(deletion > secureLogout.indexOf("await pushCloudState"));
  assert.ok(deletion > secureLogout.indexOf("await revokeDeviceNotification"));
  assert.ok(deletion > secureLogout.indexOf("state.localSync?.pending"));
  assert.ok(secureLogout.indexOf("await window.CrestBackupStorage.clear(storageKey)") > secureLogout.indexOf("await authClient.auth.signOut"));
  const revocation = client.slice(client.indexOf("async function revokeDeviceNotification"), client.indexOf("async function saveProfileName"));
  assert.match(revocation, /let serverRevoked = true/);
  assert.match(revocation, /let browserRevoked = true/);
  assert.match(revocation, /serverRevoked && browserRevoked/);
});
