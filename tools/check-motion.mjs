import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import "../supabase/functions/_shared/organizer.js";

const { chromium, webkit } = createRequire(import.meta.url)(process.env.CREST_PLAYWRIGHT || "playwright");
const [url, folder] = process.argv.slice(2);
const origin = new URL(url).origin;
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const response = await fetch(origin);
assert.match(response.headers.get("content-security-policy"), /connect-src 'self'/);
assert.match(await response.text(), /name="crest-local-preview" content="isolated"/);
if (folder) await mkdir(folder, { recursive: true });

const today = "2026-12-07";
const { shift } = globalThis.CrestOrganizer;
const dayPlans = {}, entries = {};
for (let index = 0; index <= 6; index++) {
  const date = shift(today, -index);
  const task = { id: "qa-" + index, type: "work", title: "Test task " + index };
  dayPlans[date] = { tasks: [task] };
  entries[date] = { energy: 5, tasks: { [task.id]: index > 0 } };
}
const fixture = { useStarterTemplate: false, reminderTimezone: "Europe/Moscow", calendarData: { tasks: { dayPlans, entries } },
  habitsV2: { sample: { id: "sample", name: "Test habit", versions: [
    { from: today, frequency: "daily", days: [], every: 1, unit: "fact", amount: 1, mode: "private" }
  ] } } };

for (const [engine, driver] of [["chromium", chromium], ["webkit", webkit]]) {
  const browser = await driver.launch(engine === "chromium" ? { channel: "chromium" } : {});
  try {
    for (const [width, language, theme] of [[390, "ru", "dark"], [1440, "en", "light"]]) {
      const context = await browser.newContext({ viewport: { width, height: width === 390 ? 850 : 900 },
        timezoneId: "Europe/Moscow", serviceWorkers: "block", reducedMotion: "no-preference" });
      try {
        await context.route("**/*", (route) => {
          assert.equal(new URL(route.request().url()).origin, origin);
          return route.continue();
        });
        await context.addInitScript((snapshot) => {
          localStorage.setItem("crest-2-preview", JSON.stringify(snapshot));
          window.motionLog = [];
          const animate = Element.prototype.animate;
          Element.prototype.animate = function (frames, options) {
            window.motionLog.push({ target: this.id || this.getAttribute("class"), frames, duration: options.duration });
            return animate.call(this, frames, options);
          };
        }, { ...fixture, uiLanguage: language, theme });
        const page = await context.newPage();
        page.setDefaultTimeout(7500);
        const errs = [];
        page.on("pageerror", (error) => errs.push(String(error)));
        await page.clock.install({ time: "2026-12-07T20:59:15Z" });
        await page.goto(origin);
        const q = (selector) => page.locator(selector);
        const nav = (name) => q(`[data-organizer-page="${name}"]`).click();
        const log = () => page.evaluate(() => window.motionLog.splice(0));
        const shot = (name, selector) => folder && engine === "chromium" && width === 390 &&
          q(selector).screenshot({ path: join(folder, name + ".png") });
        await q("#planningSpace").waitFor();
        assert.deepEqual(await q("html").evaluate((node) => [node.lang, node.dataset.theme]), [language, theme]);
        const check = q('[data-task-id="qa-0"] .check-button');
        await check.focus();
        await log();
        await check.press("Space");
        assert.equal(await check.getAttribute("aria-pressed"), "true");
        assert.equal(await check.evaluate((node) => document.activeElement === node), true);
        assert.equal(await check.evaluate((node) => getComputedStyle(node, "::before").animationDuration.split(",")[0]), "0.32s");
        assert.ok((await log()).some(({ target, duration }) => target === "day-ring-value" && duration === 500));

        const grid = q("#calendarGrid");
        await q("[data-calendar-scale=week]").click();
        assert.ok((await log()).some(({ target, duration, frames }) => target === "calendarGrid" && duration === 350 && /scale/.test(frames[0].transform)));
        await q("#nextMonth").click();
        assert.ok((await log()).some(({ target, duration, frames }) => target === "calendarGrid" && duration === 350 && /translateX/.test(frames[0].transform)));
        await q("#previousMonth").click();
        const day = grid.locator(`[data-date="${today}"]`);
        await day.press("Shift+F10");
        const menu = q("#calendarDateActions");
        assert.equal(await menu.evaluate((node) => node.matches(":popover-open")), true);
        assert.ok(await menu.evaluate((node) => getComputedStyle(node).transitionDuration.startsWith("0.28s") ||
          node.getAnimations().some((item) => item.effect.getTiming().duration === 280)));
        await page.keyboard.press("Escape");
        assert.equal(await menu.evaluate((node) => node.matches(":popover-open")), false);
        assert.ok(await menu.evaluate((node) => getComputedStyle(node).transitionDuration.startsWith("0.18s") ||
          document.querySelector(`[data-menu-exit="${node.id}"]`)?.getAnimations().some((item) => item.effect.getTiming().duration === 180)));
        assert.equal(await menu.evaluate((node) => {
          const outbound = document.querySelector(`[data-menu-exit="${node.id}"]`) || node;
          return getComputedStyle(outbound).pointerEvents;
        }), "none");
        assert.equal(await day.evaluate((node) => document.activeElement === node), true);
        for (const scale of ["day", "month"]) {
          await q(`[data-calendar-scale="${scale}"]`).click();
          await log();
          await q("#nextMonth").click();
          assert.ok((await log()).some(({ target, duration, frames }) =>
            target === "calendarGrid" && duration === 350 && /translateX/.test(frames[0].transform)));
          await q("#previousMonth").click();
        }

        await nav("habits");
        assert.ok((await log()).some(({ target, duration, frames }) => target === "habitSpace" && duration === 300 && Object.keys(frames[0]).join() === "opacity"));
        await q(".habit-open").click();
        assert.ok((await log()).some(({ target, duration, frames }) => target === "habitSpace" && duration === 300 && /translateX/.test(frames[0].transform)));
        const habit = q(`[data-habit-date="${today}"]`);
        await habit.focus();
        await habit.press("Space");
        assert.equal(await habit.getAttribute("aria-pressed"), "true");
        assert.equal(await habit.evaluate((node) => document.activeElement === node), true);
        const flame = q("#streakFlame");
        const animation = await flame.evaluate((node) => {
          const burn = node.getAnimations().find((item) => item.animationName === "streak-burn");
          const sparks = node.querySelector(".flame-sparks");
          const rise = sparks.getAnimations().find((item) => item.animationName === "streak-sparks");
          if (burn && rise) {
            burn.pause(); burn.currentTime = 396;
            rise.pause(); rise.currentTime = 450;
          }
          return { duration: burn?.effect.getTiming().duration, sparks: getComputedStyle(sparks).fill, glow: getComputedStyle(node).filter };
        });
        assert.equal(animation.duration, 1800);
        assert.equal(animation.sparks, "rgb(142, 215, 255)");
        assert.match(animation.glow, /67, 139, 250/);
        await page.clock.runFor(450);
        assert.equal(await q("#topStreakScore").textContent(), "7");
        await shot("02-blue-flame-peak", ".topbar");

        await nav("analytics");
        const chart = q(".chart-reveal").first();
        await chart.waitFor({ state: "attached" });
        assert.ok((await log()).some(({ target, duration, frames }) => target === "chart-reveal" && duration === 1200 && frames[0].clipPath === "inset(0 100% 0 0)"));
        const focusChart = q("[data-chart-range]").first();
        await focusChart.focus();
        await page.keyboard.press("End");
        assert.equal(await focusChart.getAttribute("aria-valuenow"), "31");
        await chart.evaluate((node) => {
          const effect = node.getAnimations()[0];
          if (effect) { effect.pause(); effect.currentTime = 540; }
        });
        const svg = await focusChart.elementHandle();
        await q('[data-analytics-period="month"]').click();
        assert.ok(await focusChart.evaluate((node, previous) => node === previous, svg));
        await svg.dispose();
        await shot("01-chart-mid-reveal", "#analyticsSpace .analytics-performance");

        await page.evaluate(() => {
          for (const section of ["calendar", "habits", "analytics", "settings"]) {
            const button = document.querySelector(`[data-organizer-page="${section}"]`);
            button.click();
          }
        });
        assert.equal(await q('[data-organizer-page="settings"]').getAttribute("aria-current"), "page");
        assert.equal(await q(".organizer-page:not([hidden])").count(), 1);
        assert.ok(!(await log()).some(({ target }) => ["topbar", "organizer-nav", "streakFlame"].includes(target)));
        await q('[data-action="go:appearance"]').click();
        assert.ok((await log()).some(({ target, duration, frames }) => target === "settingsSpace" && duration === 300 && /translateX/.test(frames[0].transform)));
        const other = theme === "dark" ? "light" : "dark";
        await q(`[data-action="theme:${other}"]`).click();
        assert.equal(await q("html").getAttribute("data-theme"), other);
        assert.equal(await page.evaluate(() => getComputedStyle(document.body).transitionDuration.split(",")[0]), "0.45s");

        await nav("calendar");
        await page.clock.fastForward(61_000);
        assert.equal(await q("#topStreakScore").textContent(), "7");

        await page.emulateMedia({ reducedMotion: "reduce" });
        await log();
        await nav("settings");
        await q('[data-action="go:appearance"]').click();
        assert.deepEqual(await log(), []);
        assert.equal(await flame.evaluate((node) => node.getAnimations().length), 0);
        assert.deepEqual(errs, []);
        console.log("PASS", engine, width, language, theme, "completion, ring, calendar, menus, charts, focus, section/theme, streak, reduced motion");
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
