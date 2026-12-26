import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname } from "node:path";

const { chromium, webkit } = createRequire(import.meta.url)(process.env.CREST_PLAYWRIGHT || "playwright");
const status = execFileSync(process.env.CREST_TEST_SUPABASE || "supabase", ["status", "-o", "env"], {
  encoding: "utf8", stdio: ["ignore", "pipe", "ignore"]
});
const config = Object.fromEntries([...status.matchAll(/^([A-Z_]+)="(.*)"\r?$/gm)].map(([, key, value]) => [key, value]));
const api = config.API_URL;
const admin = config.SERVICE_ROLE_KEY || config.SECRET_KEY;
const key = config.ANON_KEY || config.PUBLISHABLE_KEY;
assert.match(api, /^http:\/\/127\.0\.0\.1:\d+$/);
assert.match(config.DB_URL, /^postgresql:\/\/[^@]+@127\.0\.0\.1:\d+\/postgres$/);
assert.ok(admin && key);
const container = "supabase_db_crest";
const dbPort = new URL(config.DB_URL).port;
assert.equal(execFileSync("docker", ["port", container, "5432/tcp"], { encoding: "utf8" })
  .split(/\r?\n/)[0].split(":").at(-1).trim(), dbPort);
const mime = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".svg": "image/svg+xml",
  ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
let workerUpgrade = false;
let dropNextCommit = false, droppedRevision;
// Serve the real app with only the connection constants replaced; block any external traffic.
const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://127.0.0.1").pathname;
  if (/^\/test-backend\/(?:auth|rest|functions)\/v1(?:\/|$)/.test(path)) {
    if (/\bcrest-test-offline=1\b/.test(req.headers.cookie || "")) {
      res.destroy();
      return;
    }
    try {
      const target = api + req.url.slice("/test-backend".length);
      const headers = new Headers();
      for (const name of ["apikey", "authorization", "content-type", "origin", "x-client-info", "x-supabase-api-version", "prefer", "accept"]) {
        if (req.headers[name]) headers.set(name, req.headers[name]);
      }
      const body = [];
      for await (const chunk of req) body.push(chunk);
      const reply = await fetch(target, { method: req.method, headers, body: body.length ? Buffer.concat(body) : undefined,
        redirect: "manual" });
      if (dropNextCommit && reply.ok && path.endsWith("/crest-user-api") &&
        JSON.parse(Buffer.concat(body).toString()).action === "push") {
        droppedRevision = (await reply.json()).revision;
        dropNextCommit = false;
        res.destroy();
        return;
      }
      res.writeHead(reply.status, { "Content-Type": reply.headers.get("content-type") || "application/json",
        "Cache-Control": "no-store" });
      res.end(Buffer.from(await reply.arrayBuffer()));
    } catch { res.destroy(); }
    return;
  }
  if (!/^\/(?:[\w-]+\/)*[\w.-]*$/.test(path) || path.includes("..")) { res.writeHead(404).end(); return; }
  const name = path === "/" ? "index.html" : path.slice(1);
  const contentType = mime[extname(name)];
  if (!contentType) { res.writeHead(404).end(); return; }
  try {
    let data = await readFile(new URL("../" + name, import.meta.url));
    if (name === "script.js") {
      data = data.toString("utf8").replaceAll(/https:\/\/bclhwefsswxtqtwzppik\.supabase\.co/g, origin + "/test-backend")
        .replace(/const cloudPublishableKey = "[^"]+"/, "const cloudPublishableKey = " + JSON.stringify(key));
    } else if (name === "sw.js" && workerUpgrade) {
      data = data.toString("utf8").replace(/const cacheName = "([^"]+)"/, 'const cacheName = "$1-test-upgrade"');
    }
    res.writeHead(200, { "Content-Type": contentType, "Content-Security-Policy":
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' " + api });
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + server.address().port;
const sql = statement => execFileSync("docker", ["exec", container, "psql", "-X", "-U", "postgres",
  "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-Atc", statement], { encoding: "utf8" }).trim();
async function eventually(fn) {
  for (let attempt = 0; attempt < 50; attempt++) {
    if (await fn()) return;
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  assert.fail("Timed out waiting for server state");
}
try {
  for (const [name, engine, width, height] of [["chromium", chromium, 1440, 900], ["webkit", webkit, 390, 850]]) {
    workerUpgrade = false;
    const email = "browser-" + randomUUID() + "@example.test";
    const password = randomUUID() + "Ab!";
    const account = await fetch(api + "/auth/v1/admin/users", {
      method: "POST", headers: { apikey: admin, Authorization: "Bearer " + admin, "content-type": "application/json" },
      body: JSON.stringify({ email, password, email_confirm: true })
    });
    assert.equal(account.status, 200);
    const { id } = await account.json();
    assert.match(id, /^[0-9a-f-]{36}$/);
    sql("insert into private.crest_app_owners(user_id) values ('" + id + "')");
    const stored = () => JSON.parse(sql("select coalesce((select payload from public.progress_sync where user_id='" + id + "'),'{}'::jsonb)"));
    const serverTasks = async () => Object.values((await stored()).calendarData?.tasks?.dayPlans || {})
      .flatMap(row => row.tasks || []).map(row => row.title);
    const browser = await engine.launch();
    const peer = await (engine === chromium ? webkit : chromium).launch();
    const errors = [];
    try {
      async function device(target = browser) {
        const mobile = (target === browser) === (width < 600);
        const context = await target.newContext({ viewport: mobile ? { width: 390, height: 850 } : { width: 1440, height: 900 },
          timezoneId: "Europe/Moscow", reducedMotion: "reduce", hasTouch: mobile });
        const page = await context.newPage();
        page.on("pageerror", error => errors.push(error.message));
        page.on("response", async reply => {
          if (reply.url().endsWith("/functions/v1/crest-user-api") && reply.status() === 400) {
            const failure = await reply.json().catch(() => ({}));
            errors.push(`Edge validation: ${failure.error || reply.status()}`);
          }
        });
        page.setDefaultTimeout(10000);
        await page.goto(origin);
        await page.locator("#loginEmail").fill(email);
        await page.locator("#loginPassword").fill(password);
        await page.locator("#loginForm button[type=submit]").click();
        await page.locator("#addTaskButton").waitFor().catch(error => {
          throw new Error(`${name} login did not reach the agenda: ${errors.join("; ")}`, { cause: error });
        });
        return { context, page };
      }
      async function add(page, title) {
        await page.locator("#addTaskButton").click();
        await page.locator("#taskTitleInput").fill(title);
        await page.locator("#taskMetaInput").fill("Synthetic release check");
        await page.locator("#taskChallengeInput").check();
        await page.locator("#taskChallengeNote").waitFor();
        await page.locator("#saveTaskButton").click();
        await page.locator(".task-row").filter({ hasText: title }).waitFor();
      }
      const a = await device();
      await a.page.evaluate(() => navigator.serviceWorker.ready);
      const manifest = await a.page.evaluate(async () => (await fetch(document.querySelector('link[rel="manifest"]').href)).json());
      assert.equal(manifest.id, "./");
      assert.equal(manifest.display, "standalone");
      assert.deepEqual(manifest.icons.map(icon => icon.sizes), ["192x192", "512x512"]);
      await add(a.page, "Connected task");
      await eventually(async () => (await serverTasks()).includes("Connected task")).catch(error => {
        throw new Error(`${name} first sync failed: ${errors.join("; ")}`, { cause: error });
      });
      const b = await device(peer);
      await b.page.locator(".task-row").filter({ hasText: "Connected task" }).waitFor();
      // Drop only the response, after real Auth, Edge, CAS and receipt commit.
      droppedRevision = null;
      dropNextCommit = true;
      await add(a.page, "Lost reply");
      await eventually(() => Boolean(droppedRevision));
      await a.context.addCookies([{ name: "crest-test-offline", value: "1", url: origin }]);
      assert.equal(sql("select count(*) from private.crest_sync_receipts where user_id='" + id +
        "' and revision=" + droppedRevision), "1");
      const accepted = b.page.locator(".task-row").filter({ hasText: "Lost reply" });
      await accepted.waitFor({ timeout: 35000 }); // Automatic polling, no focus/reload.
      await accepted.locator(".task-content-button").click();
      b.page.once("dialog", dialog => dialog.accept());
      await b.page.locator("[data-task-action=delete]").click();
      await eventually(async () => !(await serverTasks()).includes("Lost reply"));
      await add(b.page, "Later revision");
      await eventually(async () => (await serverTasks()).includes("Later revision"));
      await add(a.page, "Still pending");
      await a.page.reload();
      await a.page.locator(".task-row").filter({ hasText: "Still pending" }).waitFor();
      await a.context.clearCookies({ name: "crest-test-offline" });
      await a.page.evaluate(() => window.dispatchEvent(new Event("online")));
      await eventually(async () => (await serverTasks()).includes("Still pending"));
      assert.equal((await serverTasks()).includes("Lost reply"), false);
      await a.page.locator(".task-row").filter({ hasText: "Later revision" }).waitFor();
      assert.equal((await serverTasks()).filter(t => t === "Still pending").length, 1);
      console.log("PASS", name, "lost committed response, remote deletion, restart, pending edit");
      // The proxy can cut the backend even for requests originating in the worker.
      if (name === "webkit") await a.context.addCookies([{ name: "crest-test-offline", value: "1", url: origin }]);
      else await a.context.setOffline(true);
      await add(a.page, "Offline task");
      await a.page.reload();
      await a.page.locator(".task-row").filter({ hasText: "Offline task" }).waitFor();
      assert.ok(!(await serverTasks()).includes("Offline task"));
      await add(b.page, "Second device task");
      await eventually(async () => (await serverTasks()).includes("Second device task"));
      if (name === "webkit") await a.context.clearCookies({ name: "crest-test-offline" });
      else await a.context.setOffline(false);
      await a.page.evaluate(() => window.dispatchEvent(new Event("online")));
      await eventually(async () => (await serverTasks()).includes("Offline task"));
      const finalTitles = await serverTasks();
      assert.deepEqual(finalTitles.filter(title => title.endsWith("task")).sort(),
        ["Connected task", "Offline task", "Second device task"]);
      const row = a.page.locator(".task-row").filter({ hasText: "Offline task" });
      await row.locator(".task-content-button").click();
      await a.page.locator("[data-task-action=edit]").click();
      await a.page.locator("#taskTitleInput").fill("Edited task");
      await a.page.locator("#saveTaskButton").click();
      await eventually(async () => (await serverTasks()).includes("Edited task"));
      const edited = a.page.locator(".task-row").filter({ hasText: "Edited task" });
      await edited.locator(".check-button").click();
      await eventually(async () => {
        const progress = (await stored()).calendarData.tasks;
        const id = Object.values(progress.dayPlans).flatMap(plan => plan.tasks).find(task => task.title === "Edited task").id;
        return Object.values(progress.entries).some(entry => entry.tasks?.[id] === true);
      });
      await edited.locator(".task-content-button").click();
      a.page.once("dialog", dialog => dialog.accept());
      await a.page.locator("[data-task-action=delete]").click();
      await eventually(async () => !(await serverTasks()).includes("Edited task"));
      await a.page.locator('[data-organizer-page="habits"]').click();
      await a.page.locator("[data-new-habit]").click();
      const form = a.page.locator("[data-habit-form]");
      await form.locator('[name="title"]').fill("QA daily");
      await form.locator('[name="mode"]').selectOption("auto");
      await form.locator("button.primary-button").click();
      await a.page.locator(".habit-open").filter({ hasText: "QA daily" }).waitFor();
      await a.page.locator('[data-organizer-page="calendar"]').click();
      await a.page.locator(".task-row").filter({ hasText: "QA daily" }).locator(".check-button").click();
      await eventually(async () => Object.values((await stored()).habitMarksV2 || {}).some(mark => mark.value === 1));
      await b.page.reload();
      await b.page.locator(".task-row").filter({ hasText: "Second device task" }).waitFor();
      const previousCache = await a.page.evaluate(async () => (await caches.keys()).find(key => key.startsWith("crest-v")));
      assert.ok(previousCache);
      workerUpgrade = true;
      await a.page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update().then(() => null));
      await a.page.waitForFunction(async key => {
        const keys = await caches.keys();
        return keys.includes(key + "-test-upgrade") && !keys.includes(key);
      }, previousCache);
      await a.page.reload();
      await a.page.locator(".task-row").filter({ hasText: "QA daily" }).waitFor();
      await a.page.locator('[data-organizer-page="settings"]').click();
      await a.page.locator('[data-action="go:integrations"]').click();
      for (const route of ["api", "mcp", "agents", "agentLog"]) {
        assert.equal(await a.page.locator(`[data-action="go:${route}"]`).isVisible(), true);
      }
      assert.deepEqual(errors, []);
      console.log("PASS", name, width, "Auth, PWA manifest/update, reconnect, concurrent profiles, task CRUD and linked habit completion");
    } finally { await peer.close(); await browser.close(); }
  }
} finally {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
}
