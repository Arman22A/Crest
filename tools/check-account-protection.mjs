import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { makeAuditProgress, auditClock } from "./visual-fixture.mjs";

const { chromium, webkit } = createRequire(import.meta.url)(process.env.CREST_PLAYWRIGHT || "playwright");
const [url, folder] = process.argv.slice(2);
const origin = new URL(url).origin;
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const probe = await fetch(origin);
assert.match(probe.headers.get("content-security-policy"), /connect-src 'self'/);
assert.match(await probe.text(), /name="crest-local-preview" content="isolated"/);
if (folder) await mkdir(folder, { recursive: true });

const source = (await readFile(new URL("../script.js", import.meta.url), "utf8"))
  .replace(/\r\n/g, "\n");
const instrumented = source
  .replace("const localPreview = ", "const localPreview = !window.crestFixture && ")
  .replace("const cloudFunctionUrl = secureCloudRollout ? secureCloudFunctionUrl : legacyCloudFunctionUrl;",
    'const cloudFunctionUrl = location.origin + "/fixture-sync";');
assert.notEqual(source, instrumented);
const key = "crest-user-audit";

async function checkVirtualAuthenticator(browser) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  try {
    const page = await context.newPage();
    await page.goto(origin.replace("127.0.0.1", "localhost"));
    const cdp = await context.newCDPSession(page);
    await cdp.send("WebAuthn.enable");
    const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
      options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true,
        isUserVerified: true, automaticPresenceSimulation: true }
    });
    const created = await page.evaluate(async () => {
      const credential = await navigator.credentials.create({ publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: "Synthetic Crest" },
        user: { id: new Uint8Array([9, 8, 7]), name: "test@example.test", displayName: "Synthetic account" },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }],
        authenticatorSelection: { residentKey: "required", userVerification: "required" }, timeout: 5000
      } });
      return credential.id;
    });
    const readCredential = () => page.evaluate(async () => (await navigator.credentials.get({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)), userVerification: "required", timeout: 1500
    } })).id);
    assert.equal(await readCredential(), created);
    const { credentials } = await cdp.send("WebAuthn.getCredentials", { authenticatorId });
    assert.equal(credentials.length, 1);
    await cdp.send("WebAuthn.clearCredentials", { authenticatorId });
    await assert.rejects(readCredential, /NotAllowedError/);
    console.log("PASS Chromium virtual WebAuthn: create, authenticate, remove, no assertion after removal");
  } finally { await context.close(); }
}

for (const [engine, driver] of [["chromium", chromium], ["webkit", webkit]]) {
  const browser = await driver.launch(engine === "chromium" ? { channel: "chromium" } : {});
  try {
    if (engine === "chromium") await checkVirtualAuthenticator(browser);
    for (const width of [390, 1440]) for (const lang of ["ru", "en"]) {
      const theme = (width === 390) === (lang === "ru") ? "dark" : "light";
      const context = await browser.newContext({ viewport: { width, height: width === 390 ? 850 : 900 },
        hasTouch: width === 390, timezoneId: "Europe/Moscow", serviceWorkers: "block" });
      const progress = { ...makeAuditProgress(theme), uiLanguage: lang, reminderTimezone: "Asia/Tokyo" };
      const errors = [];
      let revision = 1, payload = progress, failure = null, requests = 0;
      await context.route("**/*", async r => {
        const url = new URL(r.request().url());
        assert.equal(url.origin, origin);
        if (url.pathname === "/script.js") return r.fulfill({ contentType: "text/javascript", body: instrumented });
        if (url.pathname.startsWith("/vendor/")) return r.fulfill({ contentType: "text/javascript", body: "window.supabase = window.crestFixture;" });
        if (url.pathname !== "/fixture-sync") return r.continue();
        requests++;
        if (failure === "offline") return r.abort("internetdisconnected");
        if (failure === "revoked") return r.fulfill({ status: 403, json: { code: "OWNER_REQUIRED" } });
        const body = r.request().postDataJSON();
        if (body.action === "push") { revision++; payload = body.payload; }
        return r.fulfill({ json: { exists: true, payload, revision, updatedAt: auditClock, remindersUpdated: true } });
      });
      await context.addInitScript(({ origin, progress, key }) => {
        if (location.origin !== origin) return;
        if (!localStorage.getItem("test-seeded")) {
          localStorage.setItem("test-seeded", "1");
          localStorage.setItem(key, JSON.stringify(progress));
          localStorage.setItem("crest-user-other:backups-v2", "retained");
          localStorage.setItem("crest-active-user-v1", "audit");
          localStorage.setItem("fixture-session", "1");
        }
        const session = { access_token: "fixture-token", user: { id: "audit" } };
        let notify;
        const fixture = window.crestFixture = {
          events: [], passkeys: [], recoveryCodes: new Set(), denyPasskey: false,
          send(event, data) { notify(event, data); },
          visibility(state) {
            Object.defineProperty(document, "visibilityState", { configurable: true, value: state });
            document.dispatchEvent(new Event("visibilitychange"));
          },
          createClient(_url, _key, options) {
            if (options.auth.storageKey === "crest-recovery-auth-v2") {
              return { auth: { ...this.client.auth, signOut: async () => ({}) } };
            }
            return this.client;
          }
        };
        window.addEventListener("storage", event => {
          if (event.key === "fixture-session" && !event.newValue) notify?.("SIGNED_OUT", null);
        });
        fixture.client = {
          rpc: async (method, args) => {
            if (method === "crest_security_log_page") {
              if (fixture.logState === "error") return { error: { code: "TEMPORARY" } };
              if (fixture.logState === "empty") return { data: [] };
              const rows = Array.from({length: 120}, (_, i) => ({ id: String(120-i),
                action: "login", created_at: "2026-12-07T20:00:00Z", device: "QA station " + (120-i) }));
              return { data: rows.filter(row => !args?.p_before_id || Number(row.id) < Number(args.p_before_id)).slice(0,51) };
            }
            return { data: [] };
          },
          auth: {
            getSession: async () => ({ data: { session: localStorage.getItem("fixture-session") ? session : null } }),
            onAuthStateChange(fn) { notify = fn; },
            signInWithPassword: async () => {
              localStorage.setItem("fixture-session", "1");
              return { data: { session } };
            },
            signOut: async () => { localStorage.removeItem("fixture-session"); notify("SIGNED_OUT", null); return {}; },
            resetPasswordForEmail: async (email, options) => { fixture.events.push(["mail", options.redirectTo]); return {}; },
            exchangeCodeForSession: async code => {
              if (code !== "fixture-valid" || localStorage.getItem("fixture-code-used")) return { error: { code:"flow_state_not_found" } };
              localStorage.setItem("fixture-code-used", "1");
              return { data: { session, redirectType: "recovery" } };
            },
            updateUser: async () => { fixture.events.push(["password-updated"]); return {}; },
            registerPasskey: async () => {
              if (fixture.denyPasskey) return { error: new DOMException("Cancelled", "NotAllowedError") };
              fixture.passkeys.push({ id: "fixture", created_at: "2026-12-07T10:00:00Z" }); return {};
            },
            signInWithPasskey: async () => {
              if (!fixture.passkeys.length) return { error: new DOMException("Cancelled", "NotAllowedError") };
              localStorage.setItem("fixture-session", "1"); return { data: { session } };
            },
            passkey: {
              list: async () => ({ data: fixture.passkeys }),
              delete: async () => { fixture.passkeys = []; return {}; }
            }
          }
        };
      }, { origin, progress, key });
      const newPage = async () => {
        const p = await context.newPage();
        p.setDefaultTimeout(7500);
      p.on("pageerror", error => { errors.push(error.message); console.error(engine, width, error.message); });
        await p.clock.install({ time: new Date(auditClock) });
        await p.goto(origin);
        return p;
      };
      const p = await newPage();
      const q = s => p.locator(s);
      const app = () => q("#appRoot").waitFor();
      const closed = () => q("#appRoot").waitFor({state:"hidden"});
      const shot = name => folder && p.screenshot({path:join(folder,`${engine}-${width}-${lang}-${theme}-${name}.png`), animations:"disabled"});
      const action = s => q(`#settingsSpace [data-action="${s}"]`).click();
      const search = async (target = p) => {
        await target.locator(width === 390 ? "#openOrganizerSearch" : "#openRailSearch").click();
        await target.locator("#organizerSearch input").fill("C#");
        await target.locator(".organizer-search-results button").first().waitFor();
      };
      const login = async () => {
        await q("#loginEmail").fill("audit@example.test");
        await q("#loginPassword").fill("Only a fixture");
        await q("#loginForm button[type=submit]").click();
        await app();
      };
      await app();
      const b = await newPage();
      await search(b);
      await search();
      await p.evaluate(() => crestFixture.client.auth.signOut());
      await closed();
      await b.locator("#appRoot").waitFor({state:"hidden"});
      assert.equal(await b.locator("#organizerSearch").evaluate(n => n.open || n.childElementCount > 0), false);
      assert.equal(await q("#organizerSearch").evaluate(n => n.open || n.childElementCount > 0), false);
      await shot("signed-out-after");
      await b.close();
      await login();
      await q('[data-organizer-page="habits"]').click();
      await q("#habitsSpace button.habit-info, #habitSpace button.habit-info").first().click();
      await q("#organizerDialog").waitFor();
      await p.evaluate(key => {
        localStorage.setItem(key + ":lock-v2", "1");
        crestFixture.visibility("hidden");
      }, key);
      await p.clock.fastForward(60000);
      await p.evaluate(() => crestFixture.visibility("visible"));
      await closed();
      assert.equal(await q("#organizerDialog").evaluate(n => n.open || n.childElementCount > 0), false);
      await login();
      for (const mins of [0, 1, 5, 15, 30, -1]) {
        await p.evaluate(({key,mins}) => localStorage.setItem(key + ":lock-v2", mins), {key,mins});
        await search();
        await p.evaluate(() => crestFixture.visibility("hidden"));
        await p.clock.fastForward(Math.max(1000, mins * 60000));
        await p.evaluate(() => crestFixture.visibility("visible"));
        if (!mins) { await q("#organizerSearch button[aria-label]").first().click(); continue; }
        await closed();
        assert.equal(await q("#organizerSearch").evaluate(n => n.open), false);
        if (mins === 1) {
          await p.reload();
          await closed();
          await q("#authStatus").filter({hasText: /locked|заблокирован/i}).waitFor();
          await shot("locked-after-reload");
        }
        await login();
      }
      await p.evaluate(key => localStorage.setItem(key + ":lock-v2", "0"), key);
      await q('[data-organizer-page="settings"]').click();
      await action("go:security");
      await shot("security");
      await action("go:passkeys");
      await p.evaluate(() => { crestFixture.denyPasskey = true; });
      await action("registerPasskey");
      await q(".settings-status").filter({hasText:/cancelled|отменена/}).waitFor();
      await p.evaluate(() => { crestFixture.denyPasskey = false; });
      await action("registerPasskey");
      await q('[data-action="removePasskey:fixture"]').waitFor();
      await shot("passkeys");
      await p.evaluate(() => crestFixture.client.auth.signOut());
      await closed();
      await q("#passkeyLogin").click();
      await app();
      await q('[data-organizer-page="settings"]').click();
      await action("go:security");
      await action("go:passkeys");
      p.once("dialog", dialog => dialog.accept());
      await action("removePasskey:fixture");
      await q('[data-action="removePasskey:fixture"]').waitFor({state:"detached"});
      await p.evaluate(() => crestFixture.client.auth.signOut());
      await q("#passkeyLogin").click();
      await q("#authStatus").filter({hasText:/cancelled|отменена/}).waitFor();
      await closed();
      await login();
      await q('[data-organizer-page="settings"]').click();
      await action("go:security");
      await action("go:securityLog");
      const logRows = q("#settingsSpace .settings-row");
      await logRows.first().waitFor();
      assert.equal(await logRows.count(),50);
      await action("loadSecurityLog");
      await logRows.nth(99).waitFor();
      await action("loadSecurityLog");
      await logRows.nth(119).waitFor();
      assert.equal(await logRows.count(),120);
      assert.equal(await logRows.first().innerText().then(x=>x.includes("120")),true);
      assert.match(await q("#settingsSpace .settings-note").first().textContent(), /Asia\/Tokyo/);
      await shot("security-log");
      for (const [status, message] of [["empty", /No records|Записей пока нет|Пока нет записей/i],
        ["error", /load.*log|загрузить журнал/i]]) {
        await action("go:security");
        await p.evaluate(status => { crestFixture.logState = status; }, status);
        await action("go:securityLog");
        await q("#settingsSpace .settings-note").filter({hasText:message}).waitFor();
        await shot("security-log-" + status);
      }

      failure = "offline";
      const failedNetwork = p.waitForEvent("requestfailed", {predicate: r => r.url().endsWith("/fixture-sync")});
      await p.clock.fastForward(22000);
      await failedNetwork;
      await app();
      failure = "revoked";
      for (let i=0; i<3 && await q("#appRoot").isVisible(); i++) {
        await p.clock.fastForward(21000);
        if (await q("#appRoot").isVisible()) await p.waitForTimeout(100);
      }
      await closed();
      await q("#authStatus").filter({hasText:/session has ended|сеанс завершён/i}).waitFor();
      await p.evaluate(() => crestFixture.send("TOKEN_REFRESHED", { access_token: "fixture", user: { id: "audit" } }));
      const before = requests;
      await p.clock.fastForward(22000);
      assert.equal(requests, before);
      await p.reload();
      await closed();
      await q("#authStatus").filter({hasText:/session has ended|сеанс завершён/i}).waitFor();
      failure = null;
      await login();

      await p.evaluate(key => localStorage.setItem(key + ":backups-v2", "[{\"synthetic\":true}]"), key);
      await q('[data-organizer-page="settings"]').click();
      await action("go:security");
      await action("go:account");
      await p.evaluate(key => {
        const state = JSON.parse(localStorage.getItem(key));
        state.localSync = { ...state.localSync, pending: true };
        localStorage.setItem(key, JSON.stringify(state));
      }, key);
      failure = "offline";
      p.once("dialog", dialog => dialog.accept());
      await q("#deleteDeviceDataButton").click();
      await q("#syncStatus.error").waitFor();
      assert.ok(await p.evaluate(key => localStorage.getItem(key + ":backups-v2"), key));
      failure = null;
      p.once("dialog", dialog => dialog.accept());
      const reload = p.waitForEvent("framenavigated", { predicate: frame => frame === p.mainFrame() });
      await q("#deleteDeviceDataButton").click();
      await reload;
      await closed();
      await p.waitForFunction(key => localStorage.getItem(key + ":backups-v2") === null, key);
      assert.equal(await p.evaluate(() => localStorage.getItem("crest-user-other:backups-v2")), "retained");

      await q("#openRecovery").click();
      await q('#recoveryRequest input[type="email"]').fill("synthetic@example.test");
      await q("#recoveryRequest button").click();
      await q("#authStatus").filter({hasText:/If an account exists|Если аккаунт существует/}).waitFor();
      assert.equal(await p.evaluate(() => crestFixture.events.at(-1)[1]), origin + "/?recovery=1");
      await shot("recovery-request");
      await p.goto(origin + "/?recovery=1&code=expired");
      await q("#authStatus").filter({hasText:/invalid|недействительна/}).waitFor();
      await p.goto(origin + "/?recovery=1&code=fixture-valid");
      await q("#recoveryPassword").waitFor();
      await closed();
      assert.equal(new URL(p.url()).search, "");
      await shot("recovery-password");
      await q('#recoveryPassword input[name="password"]').fill("New fixture password");
      await q('#recoveryPassword input[name="confirmation"]').fill("New fixture password");
      await q("#recoveryPassword button").click();
      await q("#authStatus").filter({hasText:/Password changed|Пароль изменён/}).waitFor();
      await p.goto(origin + "/?recovery=1&code=fixture-valid");
      await q("#authStatus").filter({hasText:/invalid|недействительна/}).waitFor();
      await closed();
      assert.deepEqual(errors, []);
      await context.close();
      console.log("PASS", engine, width, lang, theme, "tabs, lock/reload, revoke vs offline, erase, recovery, passkey UI and 120 audit entries");
    }
  } finally { await browser.close(); }
}
