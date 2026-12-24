import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium, webkit } = createRequire(import.meta.url)(process.env.CREST_PLAYWRIGHT || "playwright");
const origin = new URL(process.argv[2]).origin;
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const preview = await fetch(origin);
assert.match(preview.headers.get("content-security-policy"), /connect-src 'self'/);
assert.match(await preview.text(), /name="crest-local-preview" content="isolated"/);

const today = "2026-12-07";
const fixture = { useStarterTemplate: false, reminderTimezone: "Europe/Moscow",
  calendarData: { tasks: { dayPlans: {}, entries: {} } } };
for (const [day, done] of [[today, 0], ["2026-12-08", 1], ["2026-12-09", 2]]) {
  const tasks = [0, 1].map((index) => ({
    id: day + "-" + index, title: "Sample " + index, type: "work",
    startTime: "0" + (8 + index) + ":00", endTime: "0" + (8 + index) + ":30"
  }));
  fixture.calendarData.tasks.dayPlans[day] = { tasks };
  fixture.calendarData.tasks.entries[day] = {
    tasks: Object.fromEntries(tasks.map(({ id }, index) => [id, index < done]))
  };
}

for (const [name, browserType] of [["Chromium", chromium], ["WebKit", webkit]]) {
  const browser = await browserType.launch();
  try {
    for (const [width, theme] of [[390, "dark"], [1440, "light"]]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block",
        reducedMotion: "reduce", timezoneId: "Europe/Moscow" });
      try {
        await context.route("**/*", (route) => {
          assert.equal(new URL(route.request().url()).origin, origin);
          return route.continue();
        });
        await context.addInitScript((snapshot) => {
          localStorage.setItem("crest-2-preview", JSON.stringify(snapshot));
        }, { ...fixture, uiLanguage: "en", theme });
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.clock.install({ time: "2026-12-07T10:00:00Z" });
        await page.goto(origin);
        const cell = (date) => page.locator(`#calendarGrid [data-date="${date}"]`);
        const visual = (date) => cell(date).evaluate((button) => {
          const numeral = button.querySelector(".day-number");
          const ring = numeral.querySelector(".day-progress-ring");
          const track = ring?.querySelector(".day-ring-track");
          const value = ring?.querySelector(".day-ring-value");
          const style = getComputedStyle(numeral);
          const dot = getComputedStyle(numeral, "::after");
          return { radius: style.borderRadius, border: style.borderTopColor, fill: style.backgroundColor,
            inset: ring && getComputedStyle(ring).top, dash: value?.getAttribute("stroke-dasharray"),
            track: track && getComputedStyle(track).stroke, stroke: value && getComputedStyle(value).stroke,
            dot: dot.content !== "none" && dot.width === "4px" && dot.height === "4px",
            ringVisible: Boolean(ring && ring.getBoundingClientRect().width > 0 &&
              getComputedStyle(ring).visibility === "visible") };
        });
        for (const [date, percent] of [[today, 0], ["2026-12-08", 50], ["2026-12-09", 100]]) {
          await cell(date).click();
          assert.equal(await cell(date).getAttribute("aria-pressed"), "true");
          const actual = await visual(date);
          assert.equal(actual.radius, "50%");
          assert.notEqual(actual.fill, "rgba(0, 0, 0, 0)");
          assert.equal(actual.inset, "0px");
          assert.equal(actual.dash, percent + " 100");
          assert.equal(actual.ringVisible, true);
          assert.notEqual(actual.track, actual.stroke);
          assert.equal(actual.dot, date === today);
        }
        assert.equal(await cell(today).getAttribute("aria-current"), "date");
        assert.equal((await visual(today)).dot, true);
        await cell(today).press("Shift+F10");
        await page.locator("#calendarDateActions [data-date-action=range]").click();
        const confirm = page.locator("#confirmCalendarSelection");
        assert.equal(await confirm.isDisabled(), true);
        await cell("2026-12-09").click();
        assert.equal(await confirm.isEnabled(), true);
        for (const [date, percent, endpoint] of [[today, 0, true], ["2026-12-08", 50, false], ["2026-12-09", 100, true]]) {
          const actual = await visual(date);
          assert.equal(actual.radius, "4px");
          assert.equal(actual.inset, "3px");
          assert.equal(actual.ringVisible, true);
          assert.equal(actual.dash, percent + " 100");
          assert.equal(actual.border !== "rgba(0, 0, 0, 0)", endpoint);
          assert.equal(await cell(date).getAttribute("aria-pressed"), String(endpoint));
        }
        assert.equal((await visual(today)).dot, true);
        await confirm.click();
        await page.locator("#analyticsSpace").waitFor({ state: "visible" });
        assert.deepEqual(errors, []);
        console.log(`PASS ${name} ${width} ${theme}: selected date, 0/50/100%, today and range`);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}
