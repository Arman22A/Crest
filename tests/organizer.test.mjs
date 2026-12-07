import assert from "node:assert/strict";
import test from "node:test";
import "../supabase/functions/_shared/organizer.js";

const { weighted, ratio, stability, habitTotals, periodKeys, timeDistribution } = globalThis.CrestOrganizer;

test("absent components do not count as zero and stability needs two days", () => {
  assert.equal(weighted([100, null, null, null]), 100);
  assert.equal(weighted([null, null, null, null]), null);
  assert.equal(weighted([0, null, 100, null]), 2000 / 55);
  assert.equal(stability([null, 100]), null);
  assert.equal(stability([0, 100]), 25);
  assert.equal(ratio(0, 0), null);
});

test("habit rules retain historical targets and surplus does not cover another week", () => {
  const habit = { versions: [
    { from: "2026-11-23", frequency: "weekly", every: 3, amount: 1 },
    { from: "2026-11-30", frequency: "weekly", every: 4, amount: 1 }
  ] };
  const keys = periodKeys("2026-11-23", "2026-12-06");
  assert.deepEqual(habitTotals(habit, keys, (_, key) => key < "2026-11-30" ? 1 : 0),
    { actual: 7, target: 7, score: 300 / 7 });
  assert.deepEqual(habitTotals(habit, ["2026-12-06"], () => 1), { actual: 0, target: 0, score: null });
});

test("time distribution clips overnight intervals and does not double-count overlaps", () => {
  const rows = {
    "2026-12-05": [{ done: true, task: { type: "sleep", start: 1410, end: 1920 } }],
    "2026-12-06": [{ done: true, task: { type: "work", start: 450, end: 540 } }]
  };
  assert.deepEqual(timeDistribution(["2026-12-06"], (key) => rows[key] || [], (task) => task), [
    { type: "sleep", minutes: 480 }, { type: "work", minutes: 60 }, { type: null, minutes: 900 }
  ]);
});

test("open flexible cycles show progress but do not penalize the KPI, including scheduled automatic occurrences", () => {
  for (const [frequency, every, start, end] of [
    ["weekly", 3, "2026-12-07", "2026-12-13"], ["monthly", 4, "2026-12-01", "2026-12-31"]
  ]) {
    const habit = { id: "flex", versions: [{ from: start, unit: "fact", frequency, every, amount: 1 }] };
    const dates = periodKeys(start, end);
    const rows = (key) => key === start ? [{ task: { habitId: habit.id, automaticHabit: true }, done: false }] : [];
    const run = (days, current, value = () => 0) => CrestOrganizer.analyze(days, current, rows, [habit], value, () => null);
    const open = run(dates, "2026-12-09", (_, key) => key === end ? 99 : 0);
    assert.equal(open.kpi, null);
    assert.deepEqual(open.habits[0], { name: undefined, actual: 0, target: every, score: null, provisional: true });
    const closed = run(dates, CrestOrganizer.shift(end, 1));
    assert.equal(closed.habits[0].score, 0);
    assert.equal(closed.kpi, 0);
    assert.equal(run(dates.slice(1), CrestOrganizer.shift(end, 1)).kpi, null);
  }
});

test("same weekly rate does not round twice and changed rates apply only to their effective days", () => {
  const keys = periodKeys("2026-12-07", "2026-12-13");
  const rule = { from: keys[0], frequency: "weekly", every: 3, amount: 1 };
  const unchanged = { versions: [rule, { ...rule, from: keys[2] }] };
  assert.equal(habitTotals(unchanged, keys, () => 0).target, 3);
  const changed = { versions: [rule, { ...rule, from: keys[2], every: 4 }] };
  assert.equal(habitTotals(changed, keys, () => 0).target, 4);
  const archived = { ...changed, archivedAt: keys[3] };
  assert.equal(habitTotals(archived, keys, () => 1).actual, 3);
});

test("mixed historical measurements stay separate; future facts never enter current totals", () => {
  const keys = ["2026-12-08", "2026-12-09", "2026-12-10"];
  const old = { from: keys[0], unit: "minutes", frequency: "daily", amount: 20 };
  const habit = { versions: [old, { ...old, from: keys[1], unit: "count", amount: 4 }] };
  const results = habitTotals(habit, keys, (_, key) => [45, 4, 99][keys.indexOf(key)], keys.length, keys[1]);
  assert.deepEqual(results, { actual: null, target: null, score: null, units: [
    { unit: "minutes", actual: 45, target: 20 }, { unit: "count", actual: 4, target: 4 }
  ] });
});
