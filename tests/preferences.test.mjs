import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import "../progress-sync.js";

const source = readFileSync(new URL("../appearance-init.js", import.meta.url), "utf8");
function boot(saved, { preview = false, dark = false, unavailable = false } = {}) {
  const dataset = {}, reads = [], window = { matchMedia: () => ({ matches: dark }) };
  const location = { hostname: preview ? "127.0.0.1" : "example.test", search: "?preview=1" };
  const localStorage = { getItem(key) {
    reads.push(key);
    if (unavailable) throw Error("storage blocked");
    return key === "crest-active-user-v1" ? "test-user" : saved;
  } };
  const document = { documentElement: { dataset }, querySelector: () => null,
    getElementById: () => ({ setAttribute() {} }) };
  vm.runInNewContext(source, { window, location, document, localStorage, URLSearchParams });
  return { dataset, reads };
}

test("first paint uses the safe theme and accent from the correct existing namespace", () => {
  assert.deepEqual(boot('{"theme":"system","accent":"gold"}', { dark: true }).dataset, { theme: "dark", accent: "gold" });
  assert.deepEqual(boot('{"theme":"system"}').dataset, { theme: "light", accent: "blue" });
  assert.deepEqual(boot('{"theme":"dark","accent":"red"}', { preview: true }), {
    dataset: { theme: "dark", accent: "red" }, reads: ["crest-2-preview"]
  });
  assert.deepEqual(boot('{"theme":"knight"}'), {
    dataset: { theme: "dark", accent: "blue" }, reads: ["crest-active-user-v1", "crest-user-test-user"]
  });
  for (const data of ["broken", '{"theme":"<script>","accent":"__proto__"}', null]) {
    assert.deepEqual(boot(data, { dark: true }).dataset, { theme: "light", accent: "blue" });
  }
  assert.deepEqual(boot("", { unavailable: true }).dataset, { theme: "light", accent: "blue" });
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(html.indexOf("appearance-init.js") < html.indexOf("styles.css"));
});

test("the schedule is atomic, privacy is independent, and cosmetics favor the remote revision", () => {
  const { merge, reminderConflicts, cosmeticOverrides, mergeTab } = globalThis.CrestProgressSync;
  const base = { reminderTimezone:"Europe/Moscow", reminderMorning:"10:00", reminderEvening:"16:00",
    notificationPrivacy:"neutral", theme:"light", accent:"blue" };
  const remote = { ...base, reminderTimezone:"Asia/Tokyo", theme:"dark" };
  const local = { ...base, reminderMorning:"11:00", theme:"system", accent:"gold", notificationPrivacy:"detailed" };
  assert.deepEqual(reminderConflicts(base, remote, local), ["reminderTimezone","reminderMorning","reminderEvening"]);
  assert.deepEqual(cosmeticOverrides(base, remote, local), ["theme"]);
  assert.deepEqual(reminderConflicts(base, remote, { ...base, notificationPrivacy:"detailed" }), []);
  assert.equal(merge(base, remote, local).accent, "gold");
  const merged = mergeTab(base, remote, local);
  assert.equal(merged.reminderTimezone, "Europe/Moscow");
  assert.equal(merged.localSync.conflict.remote.reminderTimezone, "Asia/Tokyo");
  assert.equal(merged.notificationPrivacy, "detailed");
  assert.equal(merged.theme,"dark");
});
