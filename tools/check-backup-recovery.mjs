import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const { chromium, webkit } = createRequire(import.meta.url)(process.env.CREST_PLAYWRIGHT || "playwright");
const [url, folder] = process.argv.slice(2);
const origin = new URL(url).origin;
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const response = await fetch(origin);
assert.match(response.headers.get("content-security-policy"), /connect-src 'self'/);
assert.match(await response.text(), /name="crest-local-preview" content="isolated"/);
if (folder) await mkdir(folder, { recursive: true });

const count = 10000, byDay = {};
const stamp = "2026-01-01T10:00:00Z";
for (let index = 0; index < count; index++) {
  const day = new Date(Date.UTC(2020, 0, Math.floor(index / 8) + 1)).toISOString().slice(0, 10);
  const plan = byDay[day] ??= { tasks: [], updatedAt: stamp };
  plan.tasks.push({ id: "qa-" + index, type: "work", title: "Задача / Task " + index,
    meta: "Учебная запись / Project notes", startTime: "23:00", endTime: "00:30", createdAt: stamp, updatedAt: stamp });
}
byDay["2020-01-01"].tasks[0].meta = "=1+1";
const storage = "crest-2-preview";
const calendar = { id: "tasks", name: "Дела", icon: "list", color: "#286fb4" };
const base = { useStarterTemplate: false, calendarData: { tasks: {dayPlans: {}, entries:{}} }, calendars: [calendar] };
for (const [engine, driver] of [["chromium", chromium], ["webkit", webkit]]) {
  const browser = await driver.launch(engine === "chromium" ? { channel: "chromium" } : {});
  try {
    for (const width of [390, 1440]) for (const lang of ["ru", "en"]) {
      const theme = (width === 390) === (lang === "ru") ? "dark" : "light";
      const target = { ...base, theme, accent: "gold", uiLanguage: lang, reminderTimezone: "Asia/Tokyo",
        calendarData: { tasks: { dayPlans: byDay, entries: { "2020-01-01": { tasks: { "qa-0": true }, energy: 7 } } } } };
      const context = await browser.newContext({ viewport: { width, height: width === 390 ? 850 : 900 },
        timezoneId: "Europe/Moscow", serviceWorkers: "block", acceptDownloads: true });
      await context.route("**/*", async r => {
        const requestUrl = new URL(r.request().url());
        assert.equal(requestUrl.origin, origin);
        if (requestUrl.pathname !== "/settings.js") return r.continue();
        const res = await r.fetch();
        return r.fulfill({ response: res, body: await res.text() + `
          const mount = CrestSettings.mount;
          CrestSettings.mount = (root, app) => mount(root, {...app,
            account: () => ({user:{id:"synthetic"}}),
            push: async () => { throw new Error("Offline cloud"); },
            rpc: async () => { throw new Error("Offline cloud"); }
          });` });
      });
      await context.addInitScript(({ origin, base, storage, lang }) => {
        if (location.origin === origin && !localStorage.getItem(storage)) {
          localStorage.setItem(storage, JSON.stringify({ ...base, uiLanguage: lang === "en" ? "ru" : "en" }));
        }
      }, { origin, base, storage, lang });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      page.setDefaultTimeout(15000);
      await page.goto(origin);
      const q = s => page.locator(s);
      const act = s => q(`#settingsSpace [data-action="${s}"]`).click();
      const data = async () => { await q('[data-organizer-page="settings"]').click(); await act("go:data"); };
      const shot = name => folder && page.screenshot({path:join(folder,`${engine}-${width}-${lang}-${theme}-${name}.png`),animations:"disabled"});
      const load = async (payload, raw) => {
        await q('[data-form="import"] input').setInputFiles({ name: "fixture.json", mimeType: "application/json",
          buffer: raw || Buffer.from(JSON.stringify({ format: "crest-progress-v2", payload })) });
        await q('[data-form="import"] button').click();
      };
      await data();
      await act("confirmBackup");
      await shot("backup-location");
      await context.setOffline(true);
      await act("createLocalBackup");
      await q("#settingsSpace .settings-status").filter({hasText:/Local backup saved|Локальная копия сохранена/}).waitFor();
      await act("go:backups");
      await q('[data-action="backup:0"]').waitFor();
      await context.setOffline(false);
      await act("go:data"); await act("go:import");
      await load({ ...base, dayPlans: {"2026-02-31": {tasks: []}} });
      await q(".settings-status[data-error=true]").waitFor();
      assert.equal(await q('[data-action="restoreImport"]').count(), 0);
      await load({ ...base, dayPlans: {"2026-01-01": {tasks: [{ id:"invalid", type:"work", title:"QA", startTime:"99:60" }]}} });
      await q(".settings-status[data-error=true]").waitFor();
      await load(null, Buffer.from("{failed"));
      await q(".settings-status[data-error=true]").waitFor();
      await shot("invalid-import");
      await load(target);
      await q('[data-action="restoreImport"]').waitFor();
      await shot("accepted-import");
      page.once("dialog", d => d.accept());
      await act("restoreImport");
      await page.waitForFunction(lang => document.documentElement.lang === lang, lang);
      const appearance = await q("html").evaluate(n => [n.lang,n.dataset.theme,n.dataset.accent]);
      assert.deepEqual(appearance,[lang,theme,"gold"]);
      await page.reload();
      await q("#appRoot").waitFor();
      const restored = await page.evaluate(async key => {
        const text = localStorage.getItem(key);
        const loaded = await CrestProgressDisk.read(key,text);
        return { count: Object.values(loaded.calendarData.tasks.dayPlans).reduce((sum, day) => sum + day.tasks.length, 0),
          done: loaded.calendarData.tasks.entries["2020-01-01"].tasks["qa-0"], timezone: loaded.reminderTimezone,
          ref: !!JSON.parse(text).progressRef };
      },storage);
      assert.deepEqual(restored,{count,done:true,timezone:"Asia/Tokyo",ref:true});
      await data(); await act("go:export");
      assert.match(await q('[data-action="exportCsv"]').innerText(),/Schedule|Расписание/);
      await shot("export");
      const download = page.waitForEvent("download");
      await act("exportCsv");
      const csv = await readFile(await (await download).path());
      assert.equal(csv.subarray(0,3).toString("hex"),"efbbbf");
      assert.match(csv.toString(),/2020-01-01.*Задача \/ Task 0.*'=1\+1/);
      assert.match(csv.toString().split("\n")[0],lang==="en" ? /Date/ : /Дата/);
      assert.deepEqual(errors,[]);
      console.log("PASS", engine, width, lang, theme, count, "tasks restored offline snapshot, persisted, CSV");
      await context.close();
    }
  }finally{ await browser.close(); }
}
