import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import "../messages.js";
import "../i18n.js";
import "../progress-sync.js";
import "../supabase/functions/_shared/organizer.js";
import { validateProgressPayload } from "../supabase/functions/_shared/validation.ts";
import { reminderPayload, testPushCopy } from "../supabase/functions/_shared/reminders.ts";

const i18n = globalThis.CrestI18n;
test("all static and dynamic message bindings exist with matching parameters", () => {
  const catalog = globalThis.CrestMessages;
  for (const [key, [ru, en]] of Object.entries(catalog)) {
    assert.ok(ru.trim() && en.trim(), key);
    const params = value => [...new Set(value.match(/\{\w+\}/g) || [])].sort();
    assert.deepEqual(params(ru), params(en), key);
  }
  for (const path of ["script.js", "settings.js", "index.html"]) {
    const source = readFileSync(new URL("../" + path, import.meta.url), "utf8");
    for (const [, key] of source.matchAll(/\bt\("([^"]+)"(?=\s*[,)])/g)) {
      assert.ok(Object.hasOwn(catalog, key), key);
    }
    for (const [, key] of source.matchAll(/data-i18n(?:-[\w-]+)?="([^"]+)"/g)) {
      assert.ok(Object.hasOwn(catalog, key), key);
    }
  }
  for (const choice of i18n.choices) assert.ok(Object.hasOwn(catalog, "settings.language." + choice));
});

test("legacy default, device fallback, plural forms and locale-aware formatting", () => {
  assert.equal(i18n.resolve(undefined, "en-US"), "ru");
  assert.equal(i18n.resolve("system", "en-GB"), "en");
  assert.equal(i18n.resolve("system", "pt-BR"), "ru");
  const date = new Date(2026, 11, 7, 12);
  assert.deepEqual([1, 2, 5, 11, 21].map(n => i18n.plural("unit.day", n)), ["день", "дня", "дней", "дней", "день"]);
  assert.equal(i18n.date(date, { day: "numeric", month: "long" }), "7 декабря");
  i18n.set("en");
  assert.equal(i18n.date(date, { day: "numeric", month: "long" }), "December 7");
  assert.equal(i18n.number(77.5), "77.5");
  assert.equal(i18n.plural("search.count", 3700), "3,700 results");
  assert.equal(i18n.t("ui.open", { p0: "Моя задача $& {p0}" }), "Open Моя задача $& {p0}");
  i18n.set("ru");
  assert.equal(i18n.number(77.5), "77,5");
});

test("language is validated and merges as a preference independently of data", () => {
  const { merge, cosmeticOverrides } = globalThis.CrestProgressSync;
  const base = { useStarterTemplate: false, uiLanguage: "ru", reminderTimezone: "Europe/Moscow" };
  const remote = { ...base, uiLanguage: "en" };
  const local = { ...base, theme: "dark" };
  assert.doesNotThrow(() => validateProgressPayload(remote));
  assert.throws(() => validateProgressPayload({ ...base, uiLanguage: "fr" }));
  assert.deepEqual(merge(base, remote, local), { ...remote, theme: "dark" });
  assert.equal(merge(base, remote, { ...base, uiLanguage: "system" }).uiLanguage, "en");
  assert.deepEqual(cosmeticOverrides(base, remote, { ...base, uiLanguage: "system" }), ["uiLanguage"]);
});

test("push reminders localize system copy without translating or exposing private titles", () => {
  const items = [{ title: "Моя задача" }];
  const neutral = reminderPayload("morning", "2026-12-07", items, "neutral", "https://example.test", "en");
  assert.equal(neutral.body, "1 task left today.");
  assert.equal(neutral.locale, "en");
  assert.equal(reminderPayload("evening", "2026-12-07", items, "detailed", "https://example.test", "en").body, "Моя задача.");
  assert.equal(testPushCopy("en").title, "Crest is ready");
  assert.equal(testPushCopy(undefined).locale, "ru");
});
