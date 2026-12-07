import assert from "node:assert/strict";
import test from "node:test";
import { auditDay, auditRestDay, makeAuditProgress, makeAuditSettings } from "../tools/visual-fixture.mjs";
import "../supabase/functions/_shared/organizer.js";

test("visual review derives its reference metrics from synthetic records in both themes", () => {
  const light = makeAuditProgress("light");
  assert.deepEqual(makeAuditProgress("dark"), { ...light, theme: "dark" });
  const { dayPlans, entries } = light.calendarData.tasks;
  const [rest] = Object.values(light.restV2);
  const keys = Object.keys(dayPlans);
  const result = CrestOrganizer.analyze(keys, keys.at(-1), (key) => (dayPlans[key]?.tasks || []).map((task) =>
    ({ task, done: Boolean(entries[key].tasks[task.id]) })), Object.values(light.habitsV2),
    (habit, key) => light.habitMarksV2[`${habit.id}:${key}`]?.value || 0,
    (key) => key >= rest.start && key <= rest.end ? rest : null);
  assert.equal(result.kpi.toFixed(1), "75.8");
  assert.deepEqual([result.done, result.total, result.restDays, result.elapsed, result.restPeriods], [124, 151, 15, 31, 1]);
  assert.equal(result.time.reduce((sum, item) => sum + item.minutes, 0), 744 * 60);
  assert.deepEqual(result.habits.map(({ actual, target }) => [actual, target]), [[26,31], [21,31], [10,12], [18,31]]);
  assert.equal(result.series[keys.indexOf(auditRestDay)], null);
  assert.equal(dayPlans[auditDay].tasks.length, 13);
  assert.equal(new Set(Object.values(dayPlans).flatMap(({ tasks }) => tasks.map(({ id }) => id))).size,
    Object.values(dayPlans).reduce((sum, { tasks }) => sum + tasks.length, 0));
});

test("populated audit settings are independent in each browser context", () => {
  const records = makeAuditSettings();
  assert.equal(records.crest_read_settings.api_enabled, true);
  assert.equal(records.crest_agent_settings.agents.length, 1);
  assert.equal(records.crest_security_log.length, 3);
  assert.equal(records.crest_list_backups_with_size.length, 3);
  assert.equal(records.crest_list_devices.filter(({ current_device }) => current_device).length, 1);
  records.crest_read_settings.api_enabled = false;
  assert.equal(makeAuditSettings().crest_read_settings.api_enabled, true);
});
