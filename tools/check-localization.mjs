import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const { chromium, webkit } = createRequire(import.meta.url)(process.env.CREST_PLAYWRIGHT || "playwright");
const [url, folder] = process.argv.slice(2);
const origin = new URL(url).origin;
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const response = await fetch(origin);
assert.match(response.headers.get("content-security-policy"), /connect-src 'self'/);
assert.match(await response.text(), /name="crest-local-preview" content="isolated"/);
if (folder) await mkdir(folder, { recursive: true });

const storage = "crest-2-preview";
const date = "2026-12-07";
const title = "\u041c\u043e\u044f \u0437\u0430\u0434\u0430\u0447\u0430";
const records = {
  dayPlans: { [date]: { tasks: [{ id: "qa", title, type: "work", meta: "QA notes", startTime: "09:00", endTime: "10:00" }] } },
  entries: { [date]: { tasks: { qa: true } } }
};
for (const [engine, type] of [["chromium", chromium], ["webkit", webkit]]) {
  const browser = await type.launch(engine === "chromium" ? { channel: "chromium" } : {});
  try {
    for (const width of [390, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: width === 390 ? 850 : 900 },
        hasTouch: width === 390, locale: "en-GB", timezoneId: "Europe/Moscow" });
      const page = await context.newPage();
      page.setDefaultTimeout(7500);
      const errors = [];
      let offlineReopen = false;
      page.on("pageerror", error => errors.push(error.message));
      context.on("request", request => { if (!request.url().startsWith(origin + "/")) errors.push(request.url()); });
      await context.addInitScript(({ storage, records, origin }) => {
        if (location.origin === origin && !localStorage.getItem(storage)) {
          localStorage.setItem(storage, JSON.stringify({ reminderTimezone: "Europe/Moscow", calendarData: { tasks: records } }));
        }
      }, { storage, records, origin });
      await page.clock.setFixedTime(new Date("2026-12-07T10:00:00Z"));
      await page.goto(origin);
      const loc = selector => page.locator(selector);
      const open = name => loc(`[data-organizer-page="${name}"]`).click();
      const action = name => loc(`#settingsSpace [data-action="${name}"]`).click();
      const snapshot = () => page.evaluate(storage => {
        const { calendarData, reminderTimezone, habitsV2, habitMarksV2 } = JSON.parse(localStorage.getItem(storage));
        return { calendarData, reminderTimezone, habitsV2, habitMarksV2 };
      }, storage);
      const shot = (lang, name) => folder && page.screenshot({ path: join(folder,`${engine}-${width}-${lang}-${name}.png`), animations: "disabled" });
      assert.equal(await loc("html").getAttribute("lang"), "ru");
      const input = await snapshot();
      const selected = await loc("[data-date].is-selected").getAttribute("data-date");
      const streak = await loc("#topStreakScore").textContent();
      await shot("ru", "calendar");
      await open("habits");
      await shot("ru", "habits");
      await open("analytics");
      const kpi = await loc(".analytics-kpi-heading .metric").first().textContent();
      await shot("ru", "analytics");
      await open("settings");
      await action("go:appearance");
      await shot("ru", "appearance-light");
      await action("theme:dark");
      await shot("ru", "appearance-dark");
      await action("theme:light");
      await action("go:language");
      await shot("ru", "language");
      await page.evaluate(() => { window.localizationNavigationMarker = true; });
      await action("language:en");
      assert.equal(await loc("html").getAttribute("lang"), "en");
      assert.equal(await page.evaluate(() => window.localizationNavigationMarker), true);
      assert.equal(await loc("#settingsHeading").textContent(), "App language");
      assert.equal(await loc("[data-action='language:en']").getAttribute("aria-pressed"), "true");
      assert.equal(await loc(":focus").getAttribute("data-action"), "language:en");
      await shot("en", "language");
      await action("go:appearance");
      for (const theme of ["light", "dark"]) {
        await action("theme:" + theme);
        for (const accent of ["blue", "gold", "pink", "sky", "red", "green"]) {
          await action("accent:" + accent);
          assert.equal(await loc("html").getAttribute("data-accent"), accent);
          assert.equal(await loc("html").getAttribute("data-theme"), theme);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        }
        await shot("en", "appearance-" + theme);
      }
      await open("calendar");
      assert.match(await loc("#monthTitle").textContent(), /December/i);
      assert.equal(await loc("[data-date].is-selected").getAttribute("data-date"), selected);
      assert.equal((await loc("#topStreakScore").textContent()).match(/\d+/)[0], streak.match(/\d+/)[0]);
      assert.ok(await page.getByText(title, { exact: true }).first().isVisible());
      assert.deepEqual(await snapshot(), input);
      await shot("en", "calendar");
      await loc(width === 390 ? "#openOrganizerSearch" : "#openRailSearch").click();
      await page.getByRole("searchbox", { name: "Search" }).fill(title);
      await loc(".organizer-search-results button").first().waitFor();
      assert.equal(await loc(".organizer-search-count").textContent(), "1 result");
      await shot("en", "search");
      await loc("#organizerSearch button[aria-label='Close']").click();
      await loc("#organizerSearch").waitFor({ state: "hidden" });
      await open("habits");
      await shot("en", "habits");
      await open("analytics");
      assert.equal((await loc(".analytics-kpi-heading .metric").first().textContent()).replace(".", ","), kpi);
      await shot("en", "analytics");
      await page.reload();
      assert.equal(await loc("html").getAttribute("lang"), "en");
      assert.deepEqual(await snapshot(), input);
      await open("settings");
      await action("go:appearance");
      await action("go:language");
      await action("language:system");
      assert.equal(await loc("html").getAttribute("lang"), "en");
      assert.deepEqual(errors, []);
      if (width === 390) {
        await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.active);
        await page.reload();
        await page.waitForFunction(() => !!navigator.serviceWorker.controller);
        await context.setOffline(true);
        const reopened = await context.newPage();
        let opened = true;
        try { await reopened.goto(origin + "/?preview=1", { waitUntil: "domcontentloaded", timeout: 6000 }); }
        catch (error) {
          if (engine !== "webkit") throw error;
          opened = false;
          console.log("LIMIT WebKit offline navigation:", error.message.split("\n")[0]);
        }
        await reopened.close();
        offlineReopen = opened;
        assert.equal(await loc("html").getAttribute("lang"), "en");
        await open("settings");
        await action("go:appearance");
        await action("go:language");
        await action("language:ru");
        assert.equal(await loc("#settingsHeading").textContent(), "\u042f\u0437\u044b\u043a \u043f\u0440\u0438\u043b\u043e\u0436\u0435\u043d\u0438\u044f");
        if (!opened) await context.setOffline(false);
        await page.goto(origin + "/?preview=1", { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => document.documentElement.lang === "ru");
      }
      await context.close();
      console.log("PASS", engine, width, "live switch, locale, accessibility, data, accents, reload", offlineReopen ? "and offline PWA" : "");
    }
  } finally { await browser.close(); }
}
