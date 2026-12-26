import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import "../supabase/functions/_shared/organizer.js";

const { chromium, webkit } = createRequire(import.meta.url)(process.env.CREST_PLAYWRIGHT || "playwright");
const [url, folder, requestedEngine] = process.argv.slice(2);
const origin = new URL(url).origin;
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const response = await fetch(origin);
assert.match(response.headers.get("content-security-policy") || "", /connect-src 'self'/);
assert.match(await response.text(), /name="crest-local-preview" content="isolated"/);
if (folder) await mkdir(folder, { recursive: true });

const { shift } = globalThis.CrestOrganizer;
const today = "2026-12-07";
const task = (id, patch = {}) => ({ id, title: id, type: "work", meta: "", ...patch });
const rule = (patch = {}) => ({ from: today, unit: "fact", frequency: "daily", every: 1, amount: 1, days: [], mode: "manual", ...patch });
const habit = (id, patch = {}, extras = {}) => ({ id, name: id, versions: [rule(patch)], ...extras });
const fixture = (rows = [], extra = {}) => {
  const dayPlans = {}, entries = {};
  for (const [date, t, done] of rows) {
    (dayPlans[date] ??= { tasks: [] }).tasks.push(t);
    if (done !== undefined) (entries[date] ??= { tasks: {}, energy: 5 }).tasks[t.id] = done;
  }
  return { useStarterTemplate: false, reminderTimezone: "Europe/Moscow", calendarData: { tasks: { dayPlans, entries } }, ...extra };
};
const english = "Английский язык";
const searchData = fixture([
  [shift(today,-1),task("en6",{title:english, meta:"Учебник OXFORD"}),true],
  [shift(today,-2),task("en5",{title:english}),true],
  ["2023-02-02",task("archive",{title:"Archive report"})],
  ["2027-01-03",task("future",{title:"Future report"})],
  ["2026-12-04",task("first",{title:"Одинаково", startTime:"08:00",meta:"Первая"})],
  ["2026-12-04",task("second",{title:"Одинаково", startTime:"19:00",meta:"Вторая"})],
  ["2026-12-03",task("rested",{title:"Отчёт под отдыхом",meta:"Особый контекст"})],
  [today,task("linked",{title:"Auto yoga",habitId:"auto"})]
], { habitsV2: {
  eng: habit("eng",{from:shift(today,-1)},{name:english}),
  archive: habit("archive",{from:"2026-12-01"},{name:"Archived Running",archivedAt:"2026-12-04"}),
  auto: habit("auto",{mode:"auto"},{name:"Auto yoga"})
}, restV2: { rest: { id:"rest", start:"2026-12-03", end:"2026-12-03", updatedAt:"2026-11-30T08:00:00Z" } } });

for (const [engine, type] of [["chromium", chromium], ["webkit", webkit]]) {
  if (requestedEngine && requestedEngine !== engine) continue;
  const browser = await type.launch(engine === "chromium" ? { channel: "chromium" } : {});
  try {
    if (!process.argv.includes("--streak-only")) {
      for (const width of [390, 1440]) for (const theme of ["light", "dark"]) await searchUi(browser, engine, width, theme);
      await longHistory(browser, engine);
    }
    await headerInsets(browser, engine);
    await seriesAndMotion(browser, engine);
  } finally { await browser.close(); }
}

async function open(browser, data, { width = 390, theme = "light", at = "2026-12-07T09:00:00Z", motion = "reduce" } = {}) {
  const context = await browser.newContext({ viewport: { width, height: width === 390 ? 850 : 900 },
    timezoneId: "America/Los_Angeles", hasTouch: width === 390, reducedMotion: motion, serviceWorkers: "block" });
  const errors = [], external = [];
  await context.route("**/*", route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    external.push(route.request().url());
    return route.abort();
  });
  await context.addInitScript(({ origin, progress }) => {
    if (location.origin === origin && !sessionStorage.getItem("check-streak-search")) {
      localStorage.setItem("crest-2-preview", JSON.stringify(progress));
      sessionStorage.setItem("check-streak-search", "1");
    }
  }, { origin, progress: { ...data, theme } });
  const p = await context.newPage();
  p.setDefaultTimeout(7500);
  p.on("pageerror", e => errors.push(e.message));
  await p.clock.install({ time: at });
  await p.goto(origin);
  const close = async () => { await context.close(); assert.deepEqual(external, []); assert.deepEqual(errors, []); };
  return { p, close };
}

async function search(p, width) {
  const trigger = p.locator(width === 390 ? "#openOrganizerSearch" : "#openRailSearch");
  await trigger.click();
  const dialog = p.locator("#organizerSearch");
  const input = dialog.getByRole("searchbox");
  const results = dialog.locator(".organizer-search-results button");
  await input.waitFor();
  return { trigger, dialog, input, results, total: dialog.getByRole("status") };
}

async function shot(p, name, selector) {
  if (folder) await (selector ? p.locator(selector) : p).screenshot({ path: join(folder, name + ".png") });
}

async function searchUi(browser, engine, width, theme) {
  const { p, close } = await open(browser, searchData, { width, theme });
  const suffix = `${engine}-${width}-${theme}`;
  try {
    const s = await search(p, width);
    assert.equal(await s.input.evaluate(n => n === document.activeElement), true);
    assert.deepEqual(await s.dialog.locator("[data-search-kind]").allTextContents(), ["Все","Дела","Привычки"]);
    assert.equal(await p.locator(".organizer-nav").isVisible(), width !== 390);
    await s.input.fill("АНГЛИЙСКИЙ");
    assert.match(await s.total.textContent(), /3/);
    assert.match(await s.results.nth(1).textContent(), /Привычка/);
    await s.input.fill("английский");
    await shot(p, "search-" + suffix);
    await s.dialog.getByRole("button",{name:"Дела",exact:true}).click();
    await s.input.fill("oXfOrD");
    assert.equal(await s.results.count(), 1);
    await s.input.fill("РАБОТА");
    assert.ok(await s.results.count() >= 5);
    await s.input.fill("RePort");
    assert.deepEqual(await s.results.locator("strong").allTextContents(), ["Future report", "Archive report"]);
    await s.results.last().press("Enter");
    await p.waitForFunction(() => document.activeElement?.closest("[data-task-id]")?.dataset.taskId === "archive");
    await search(p,width);
    await s.input.fill("Future report"); await s.results.first().click();
    await p.locator('[data-task-id="future"]').waitFor();
    await search(p,width);
    await s.input.fill("Archived Running");
    await s.dialog.getByRole("button",{name:"Привычки",exact:true}).click();
    assert.match(await s.results.first().textContent(), /Привычка в архиве/);
    await s.results.first().click();
    await p.getByRole("heading",{name:"Archived Running"}).waitFor();
    await search(p,width);
    await s.input.fill("одинаково");
    assert.match(await s.results.first().textContent(),/08:00.*Работа.*Дела/);
    assert.match(await s.results.last().textContent(),/19:00.*Работа.*Дела/);
    if (width === 390) await shot(p,"same-names-"+suffix);
    await s.results.last().click();
    await p.waitForFunction(() => document.activeElement?.closest("[data-task-id]")?.dataset.taskId === "second");
    await search(p,width);
    await s.input.fill("Особый контекст");
    await s.results.first().click();
    const details = p.locator(".search-task-context");
    await details.waitFor();
    assert.match(await details.textContent(),/Задача скрыта на время отдыха.*Особый контекст/s);
    if (width === 390) await shot(p,"hidden-task-"+suffix);
    await p.locator("#organizerDialog").getByRole("button",{name:"Закрыть",exact:true}).click();
    await search(p,width);
    const enters = async () => { await s.input.fill("Auto yoga"); await s.dialog.getByRole("button",{name:"Дела",exact:true}).click(); };
    await enters();
    const rows = await s.results.allTextContents();
    assert.equal(rows.length, 31);
    assert.equal(rows.filter(row => row.includes("· 7 декабря")).length, 1);
    await s.dialog.getByRole("button",{name:"Закрыть",exact:true}).click();
    await p.locator("#nextMonth").click();
    await p.locator('[data-date="2027-01-10"]').click();
    await search(p,width); await enters();
    assert.deepEqual(await s.results.allTextContents(), rows);
    await s.input.fill("no-results-qa");
    assert.equal(await s.total.textContent(), "Ничего не найдено");
    assert.equal(await s.total.getAttribute("aria-live"), "polite");
    await s.dialog.getByRole("button",{name:"Очистить поиск"}).click();
    assert.equal(await s.input.inputValue(),"");
    await s.input.press("Escape");
    await p.waitForFunction(selector => document.activeElement === document.querySelector(selector), width === 390 ? "#openOrganizerSearch" : "#openRailSearch");
    await s.trigger.press("Enter");
    await s.input.waitFor();
    if (width === 390) {
      // Playwright does not open a native keyboard; verify the smaller visual viewport instead.
      await p.setViewportSize({width:390,height:365});
      const box = await s.input.boundingBox();
      assert.ok(box && box.y + box.height < 365);
      await s.input.fill("английский");
      await s.results.first().waitFor();
      await shot(p, "keyboard-viewport-" + suffix);
    }
    console.log("PASS", suffix, "search, rest context, task focus, archive, stable virtual results, filters and keyboard");
  } finally { await close(); }
}

async function longHistory(browser, engine) {
  const first = "2016-01-01";
  const rows = Array.from({length:3700},(_,i) => [shift(first,i), task("record-"+i,{title:"Long History "+i})]);
  const { p, close } = await open(browser,fixture(rows),{width:1440});
  try {
    const s = await search(p,1440);
    await s.input.fill("long history");
    assert.equal(Number((await s.total.textContent()).replace(/\D/g,"")),3700);
    assert.equal(await s.results.count(),50);
    assert.equal(await s.results.first().locator("strong").textContent(),"Long History 3699");
    await s.dialog.getByRole("button",{name:"Далее"}).click();
    assert.equal(await s.results.first().locator("strong").textContent(),"Long History 3649");
    await s.dialog.getByRole("button",{name:"Назад"}).click();
    await s.dialog.getByRole("button",{name:"Последняя"}).click();
    assert.equal(await s.results.count(),50);
    assert.equal(await s.results.last().locator("strong").textContent(),"Long History 0");
    await shot(p,"last-page-"+engine);
    await s.results.last().click();
    await p.locator('[data-task-id="record-0"]').waitFor();
    console.log("PASS",engine,"3700 results, 74 pages, real total, oldest record opened");
  } finally { await close(); }
}

async function headerInsets(browser, engine) {
  for (const theme of ["light", "dark"]) for (const width of [390, 1440]) {
    const { p, close } = await open(browser, fixture([]), { width, theme });
    try {
      for (const inset of [0, 47, 59]) {
        // Desktop WebKit has no notch. Supply the inset only, leaving layout to the real CSS.
        if (inset === 59) await p.reload();
        await p.evaluate(px => document.documentElement.style.setProperty("--header-safe-top", px + "px"), inset);
        const bar = await p.locator(".topbar").boundingBox();
        const offset = width === 390 ? inset : 0;
        assert.equal(bar.height, 76 + offset);
        for (const selector of [".topbar h1", "#headerStreak", ...(width === 390 ? ["#openOrganizerSearch"] : [])]) {
          const box = await p.locator(selector).boundingBox();
          assert.ok(box.y >= offset + 4 && Math.abs(box.y + box.height / 2 - offset - 38) < 2);
        }
        if (inset === 59) await shot(p, "header-" + width + "-" + theme + "-" + engine, ".topbar");
      }
    } finally { await close(); }
  }
  console.log("PASS", engine, "mobile and desktop header, both themes, 0/47/59px, reload");
}

async function seriesAndMotion(browser, engine) {
  const { p, close } = await open(browser,fixture([
    [shift(today,-1),task("yesterday"),true],[today,task("today"),true],[today,task("linked",{habitId:"h"}),true]
  ],{habitsV2:{h:habit("h",{amount:4,unit:"count"})},habitMarksV2:{["h:"+today]:{habitId:"h",date:today,value:2}}}),
  {at:"2026-12-07T20:59:30Z"});
  try {
    assert.equal(await p.locator("#topStreakScore").textContent(),"1");
    await p.clock.fastForward(61_000);
    assert.equal(await p.locator("#topStreakScore").textContent(),"0");
    assert.equal(await p.locator(".day-cell.is-today").getAttribute("data-date"),"2026-12-08");
    await p.reload();
    assert.equal(await p.locator("#topStreakScore").textContent(),"0");
  } finally { await close(); }

  const html = await readFile(new URL("../index.html",import.meta.url), "utf8");
  assert.match(html,/M40 2 C39 25 72 38 69 60/);
  for (const [days, color] of [[0,"231, 182, 83"],[1,"237, 121, 64"],[7,"67, 139, 250"]]) {
    const rows = Array.from({length:days},(_,i)=>[shift(today,-1-i),task("done-"+i),true]);
    const a=await open(browser,fixture(rows),{ theme:days ? "dark" : "light" });
    try {
      assert.equal(await a.p.locator("#topStreakScore").textContent(),String(days));
      for (const accent of ["blue","gold","pink","sky","red","green"]) {
        await a.p.evaluate(name=>document.documentElement.dataset.accent=name,accent);
        assert.equal(await a.p.locator("#streakFlame .flame-outer").evaluate(n=>getComputedStyle(n).fill),"rgb("+color+")");
      }
      await shot(a.p,`flame-${days}-${engine}`,".topbar");
    } finally { await a.close(); }
  }
  for (const motion of ["no-preference","reduce"]) {
    const rows = [[today,task("Продлить"),false],...Array.from({length:6},(_,i)=>[shift(today,-1-i),task("done-"+i),true])];
    const a=await open(browser,fixture(rows),{
      theme:motion === "reduce" ? "light" : "dark", width:motion === "reduce" ? 1440 : 390,
      motion, at:"2026-12-07T20:59:20Z"
    });
    try {
      const score = a.p.locator("#topStreakScore");
      for (const name of ["Выполнить задачу: Продлить", "Снять отметку: Продлить", "Выполнить задачу: Продлить"]) {
        await a.p.getByRole("button",{name}).click();
        const completed = name.startsWith("Выполнить");
        assert.equal(await a.p.locator("#streakFlame").evaluate(n=>n.getAnimations().some(x=>x.animationName==="streak-burn")),
          completed && motion !== "reduce");
        await a.p.clock.runFor(480);
        assert.equal(await score.textContent(),completed ? "7" : "6");
      }
      const effect = await a.p.locator("#streakFlame").evaluate(n=>{
        const flame = n.getAnimations().find(x=>x.animationName==="streak-burn");
        const group = n.querySelector(".flame-sparks");
        const sparks = group.getAnimations().find(x=>x.animationName==="streak-sparks");
        if (flame) { flame.pause(); flame.currentTime = 396; }
        if (sparks) { sparks.pause(); sparks.currentTime = 450; }
        return { glow:getComputedStyle(n).filter, sparks:getComputedStyle(group).fill,
          animation:Boolean(flame && sparks),
          fillTransition:getComputedStyle(n.querySelector("path")).transitionDuration };
      });
      assert.equal(effect.sparks, "rgb(142, 215, 255)");
      if (motion === "reduce") assert.deepEqual([effect.animation,effect.fillTransition],[false,"0s"]);
      else {
        assert.equal(effect.animation,true);
        assert.match(effect.glow,/67, 139, 250/);
        await shot(a.p,"blue-animation-"+engine,".topbar");
      }
      await a.p.clock.fastForward(61_000);
      assert.equal(await a.p.locator(".day-cell.is-today").getAttribute("data-date"),"2026-12-08");
      assert.equal(await score.textContent(),"7");
      await a.p.reload();
      assert.equal(await score.textContent(),"7");
    } finally { await a.close(); }
  }
  console.log("PASS",engine,"partial 2/4, instant 6->7->6->7, Moscow midnight and reload, three colors, blue sparks, reduced motion");
}
