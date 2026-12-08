import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { auditClock, auditDay, auditRestDay, makeAuditProgress, makeAuditSettings } from "./visual-fixture.mjs";

const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.CREST_PLAYWRIGHT || "playwright");
const [url, folder, version = "after"] = process.argv.slice(2);
const origin = new URL(url).origin;
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const probe = await fetch(origin);
assert.match(probe.headers.get("content-security-policy") || "", /connect-src 'self'/);
assert.match(await probe.text(), /name="crest-local-preview" content="isolated"/);
if (folder) await mkdir(folder, { recursive: true });

const setups = [[390, 850], [768, 1024], [1024, 768], [1440, 900]]
  .filter(([width]) => !process.env.CREST_AUDIT_WIDTH || Number(process.env.CREST_AUDIT_WIDTH) === width);

async function open(browser, width, height, theme) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 1000,
    timezoneId: "Europe/Moscow", locale: "ru-RU", colorScheme: theme, serviceWorkers: "block" });
  const external = [], errors = [];
  await context.addInitScript(({ origin, progress, settings }) => {
    if (location.origin !== origin) return;
    globalThis.__crestAuditSettings = settings;
    if (sessionStorage.getItem("audit-fixture")) return;
    localStorage.setItem("crest-2-preview", JSON.stringify(progress));
    sessionStorage.setItem("audit-fixture", "1");
  }, { origin, progress: makeAuditProgress(theme), settings: makeAuditSettings() });
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      external.push(url.origin);
      return route.abort();
    }
    if (url.pathname !== "/settings.js") return route.continue();
    const response = await route.fetch({ maxRedirects: 0 });
    const body = await response.text();
    return route.fulfill({ response, body: body + `
      if (location.origin === ${JSON.stringify(origin)} && document.querySelector('meta[name="crest-local-preview"][content="isolated"]')) {
        const mount = CrestSettings.mount;
        const records = window.__crestAuditSettings;
        CrestSettings.mount = (root, app) => mount(root, {
          ...app,
          account: () => ({user: {id: "synthetic-visual-audit"}}),
          passkeySupported: () => true,
          authClient: {auth: {passkey: {list: async () => ({data: [{id: "fixture-passkey"}]})}}},
          agentUrl: "https://crest-audit.invalid/functions/v1/crest-agent-api",
          rpc: async (name, args) => {
            if (name === "crest_update_settings") Object.assign(records.crest_read_settings, args.p_patch);
            return structuredClone(records[name === "crest_update_settings" ? "crest_read_settings" :
              name === "crest_security_log_page" ? "crest_security_log" : name] ?? null);
          }
        });
      }
    ` });
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  await page.clock.setFixedTime(new Date(auditClock));
  await page.goto(origin);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.locator("#addTaskButton").waitFor();
  const capture = async (name, scroll = false) => {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, name);
    if (folder) await page.screenshot({ path: join(folder, `${version}-${name}-${width}-${theme}.png`),
      fullPage: !scroll, animations: "disabled" });
  };
  const nav = (name) => page.locator(`[data-organizer-page="${name}"]`).click();
  const act = (name) => page.locator(`#settingsSpace [data-action="${name}"]`).click();
  const close = () => page.locator("#organizerDialog .crest-dismiss").click();
  const finish = async () => {
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    await context.close();
  };
  return { page, capture, nav, act, finish, close };
}

async function captureScreens(browser, width, height, theme) {
  const { page, capture, nav, act, finish, close } = await open(browser, width, height, theme);
  const full = width === 390 || width === 1440;
  await page.locator(`[data-date="${auditDay}"]`).click();
  await page.locator("#addTaskButton").click();
  await page.locator("#taskTypeInput").selectOption("study");
  await page.locator("#taskStartInput").fill("09:00");
  await page.locator("#taskEndInput").fill("10:30");
  await page.locator("#taskEndInput").blur();
  await capture("new-task", true);
  if (full) {
    await page.locator("#taskChallengeInput").check();
    assert.equal(await page.locator("#taskChallengeNote").isVisible(), true);
    await capture("challenge", true);
  }
  await page.locator("#closeTaskEditor").click();
  if (full) {
    for (const screen of ["edit", "move"]) {
      await page.getByRole("button", { name: "Действия с задачей Изучение C#" }).click();
      await page.locator(`#taskActions [data-task-action="${screen}"]`).click();
      await capture(`${screen}-task`, true);
      await page.locator("#closeTaskEditor").click();
    }
  }
  await page.locator(`[data-date="${auditRestDay}"]`).click();
  await page.locator("#manageRestButton").scrollIntoViewIfNeeded();
  await page.locator("#manageRestButton").click({ trial: true });
  assert.equal(await page.locator("#restDayIndex").textContent(), "День 1 из 15");
  await capture("rest", true);
  await nav("habits");
  await page.locator("[data-new-habit]").click();
  await capture("new-habit", true);
  await close();
  if (full) {
    await page.getByRole("button", { name: "Информация о привычке Холодный душ" }).click();
    await capture("habit-info", true);
    await page.locator("[data-edit-habit]").click();
    await capture("edit-habit", true);
    await close();
  }
  await nav("analytics");
  assert.equal(await page.locator(".analytics-block").count(), 5);
  const output = (await page.locator(".analytics-output").innerText()).replace(/\s+/g, " ");
  for (const item of [version === "before" ? "76,4%" : "75,8%", "124 из 151", "744 ч", "48,4%", "26/31", "21/31", "10/12", "18/31"]) assert.ok(output.includes(item), `${item}: ${output}`);
  assert.equal(await page.locator(".analytics-bar").count(), 7);
  if (version === "after") {
    assert.equal(await page.locator(".analytics-chart").evaluate((el) => el.getBoundingClientRect().height), width > 760 ? 240 : 194);
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await page.locator(".chart-performance-line").first().evaluate((el) => getComputedStyle(el).strokeDasharray), "none");
  }
  await capture("analytics");
  if (full && folder) {
    const blocks = page.locator(".analytics-block");
    for (let i = 0; i < 5; i++) await blocks.nth(i).screenshot({
      path: join(folder, `${version}-analytics-${i + 1}-${width}-${theme}.png`), animations: "disabled"
    });
  }
  await nav("settings");
  await capture("settings");
  await act("go:appearance");
  await capture("appearance");
  if (version === "after" && full) {
    for (const accent of ["gold", "pink", "sky", "red", "green", "blue"]) {
      await act(`accent:${accent}`);
      assert.equal(await page.locator(`#settingsSpace [data-accent-choice="${accent}"]`).getAttribute("aria-pressed"), "true");
    }
  }
  await act("go:home");
  const screens = {
    security: '[data-action="go:passkeys"]', devices: '[data-action="device:2"]',
    data: '[data-setting="backup"]:checked', integrations: '[data-action="go:agents"]'
  };
  for (const [screen, ready] of Object.entries(screens)) {
    await act(`go:${screen}`);
    await page.locator(ready).waitFor();
    await capture(screen);
    if (full) {
      const children = {
        security: { password: '#settingsSpace input[autocomplete="current-password"]', lock: '[data-action="lock:0"]',
          securityLog: '#settingsSpace .settings-row:has-text("Пароль изменён")' },
        data: { backups: '[data-action="backup:2"]' },
        integrations: { api: '[data-setting="api"]:checked', mcp: '[data-setting="mcp"]:checked',
          agents: '[data-action="agent:0"]', agentLog: '#settingsSpace .settings-row:has-text("Получены данные аналитики")' }
      };
      for (const [child, selector] of Object.entries(children[screen] || {})) {
        await act(`go:${child}`);
        await page.locator(selector).waitFor();
        await capture(child);
        await act(`go:${screen}`);
      }
      if (screen === "data") {
        await act("confirmBackup");
        await capture("backup-confirm");
        await act("cancelBackup");
      }
      if (version === "after" && screen === "integrations") {
        await act("go:api");
        const toggle = page.locator('[data-setting="api"]');
        await toggle.uncheck();
        await page.locator(".settings-address").getByText("Будет доступен после включения доступа").waitFor();
        await toggle.check();
        await page.locator(".settings-address code").waitFor();
        await act("go:integrations");
      }
    }
    await act("go:home");
  }
  await finish();
  console.log(`${version} ${width}x${height} ${theme} ${output.slice(0, 86)}`);
}

async function testNative(browser, engine) {
  const { page, nav, finish } = await open(browser, 390, 850, "light");
  await page.locator("#addTaskButton").click();
  await page.waitForFunction(() => document.activeElement?.id === "taskEditorTitle");
  const date = page.locator("#taskDateInput");
  await date.fill("2026-12-30");
  await page.locator("#taskStartInput").fill("20:00");
  await page.locator("#taskEndInput").fill("20:30");
  await page.locator("#taskTypeInput").selectOption("work");
  await page.locator("#taskTitleInput").fill("Проверка формы");
  await page.locator("#taskMetaInput").fill("Тестовое описание");
  const dateType = await date.evaluate((input) => input.type);
  assert.ok(["date", "text"].includes(dateType));
  assert.deepEqual(await date.evaluate((input) => [input.getAttribute("type"), Boolean(input.labels?.length), input.validity.valid, input.value]),
    ["date", true, true, "2026-12-30"], engine);
  assert.match(await page.locator(".crest-date-display:visible").textContent(), /30 декабря/);
  const toggle = page.getByRole("switch", { name: /Задача на преодоление/ });
  await toggle.focus();
  await page.keyboard.press("Space");
  assert.equal(await toggle.isChecked(), true);
  const note = page.locator("#taskChallengeNote");
  assert.equal(await note.isVisible(), true);
  assert.equal(await note.evaluate((item) => item.getBoundingClientRect().top >= item.previousElementSibling.getBoundingClientRect().bottom), true);
  await page.locator("#saveTaskButton").click();
  await page.locator('#taskModal[aria-hidden="true"]').waitFor({ state: "attached" });
  const progress = () => page.evaluate(() => JSON.parse(localStorage.getItem("crest-2-preview")));
  const task = (await progress()).calendarData.tasks.dayPlans["2026-12-30"].tasks.find(({ title }) => title === "Проверка формы");
  assert.deepEqual([task.type, task.startTime, task.endTime, task.meta, task.challenge], ["work", "20:00", "20:30", "Тестовое описание", true]);
  await nav("habits");
  await page.locator("[data-new-habit]").click();
  const form = page.locator("[data-habit-form]");
  await form.locator('[name="title"]').fill("Проверка привычки");
  await form.locator('input[type="date"]').fill("2026-12-28");
  await form.locator('button[type="submit"], .primary-button').click();
  await form.waitFor({ state: "hidden" });
  assert.equal(Object.values((await progress()).habitsV2).find(({ name }) => name === "Проверка привычки").versions[0].from, "2026-12-28");
  await page.reload();
  assert.ok((await progress()).calendarData.tasks.dayPlans["2026-12-30"].tasks.some(({ id }) => id === task.id));
  await finish();
  console.log(`${engine} ${browser.version()}: date ${dateType}, keyboard warning, save and reload passed`);
}

if (folder) for (const [width, height] of setups) {
  const browser = await chromium.launch({ channel: "chromium" });
  try { for (const theme of ["light", "dark"]) await captureScreens(browser, width, height, theme); }
  finally { await browser.close(); }
}
if (version !== "before" && !process.env.CREST_AUDIT_WIDTH) {
  const browser = await chromium.launch({ channel: "chromium" });
  try { await testNative(browser, "Chromium"); }
  finally { await browser.close(); }
  const safariEngine = await webkit.launch();
  try { await testNative(safariEngine, "WebKit"); }
  finally { await safariEngine.close(); }
}
