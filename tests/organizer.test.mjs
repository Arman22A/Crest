import assert from "node:assert/strict";
import test from "node:test";
import "../supabase/functions/_shared/organizer.js";

const { weighted, ratio, stability, habitTotals, periodKeys, timeDistribution } = globalThis.CrestOrganizer;
const { analyze, compareKpi, kpiMethodVersion } = globalThis.CrestOrganizer;

test("past stability alone does not give a score to an empty day or rest day", () => {
  const days = periodKeys("2026-12-07", "2026-12-10");
  const rows = day => day === days[0] || day === days[1] || day === days[3] ? [{ task: {}, done: day !== days[0] }] : [];
  const analysis = dates => analyze(dates, days[3], rows, [], () => 0, day => day === days[3] ? { id: "rest" } : null);
  assert.equal(analysis([days[0]]).kpi, 0);
  assert.equal(analysis([days[1]]).kpi, 77.5);
  assert.equal(analysis([days[2]]).kpi, null);
  assert.equal(analysis([days[3]]).kpi, null);
  assert.deepEqual(analysis(days).series, [0, 100, null, null]);
  assert.equal(analysis(days).kpi, 42.5);
  assert.equal(analysis(days).kpiMethodVersion, kpiMethodVersion);
});

test("comparison separates points and percent, including zero and missing bases", () => {
  assert.deepEqual(compareKpi(77.5, 0), { absolute: 77.5, relative: null });
  assert.deepEqual(compareKpi(77.5, 50), { absolute: 27.5, relative: 55 });
  assert.deepEqual(compareKpi(0, 50), { absolute: -50, relative: -100 });
  assert.deepEqual(compareKpi(0, 0), { absolute: 0, relative: null });
  assert.equal(compareKpi(null, 0), null);
  assert.equal(compareKpi(50, null), null);
});

test("future completion and the future part of an overnight interval remain Other until that date", () => {
  const days = periodKeys("2026-12-07", "2026-12-09");
  const rows = day => day === days[0] ? [{ done: true, task: { type: "sleep", startTime: "23:00", endTime: "07:00" } }]
    : day === days[1] ? [{ done: true, task: { type: "work", startTime: "09:00", endTime: "10:00" } }] : [];
  const analysis = today => analyze(days, today, rows, [], () => 0, () => null).time;
  assert.deepEqual(analysis("2026-12-06"), [{ type: null, minutes: 4320 }]);
  assert.deepEqual(analysis(days[0]), [{ type: "sleep", minutes: 60 }, { type: null, minutes: 4260 }]);
  assert.deepEqual(analysis(days[1]), [
    { type: "sleep", minutes: 480 }, { type: "work", minutes: 60 }, { type: null, minutes: 3780 }
  ]);
});

test("rest still excludes daily KPI but counts open and closed habit cycles under existing rules", () => {
  const dates = periodKeys("2026-12-07", "2026-12-13");
  const habit = { id: "h", versions: [{ from: dates[0], unit: "fact", frequency: "weekly", every: 3, amount: 1 }] };
  const rest = day => day === dates[0] || day === dates[1] ? { id: "rest" } : null;
  const value = (_, day) => day === dates[0] ? 1 : 0;
  const run = (days, today, observation = value) => analyze(days, today, () => [], [habit], observation, rest);
  assert.equal(run([dates[0]], dates[2]).kpi, null);
  const open = run(dates, dates[2]);
  assert.equal(open.kpi, null);
  assert.equal(open.habits[0].actual, 1);
  assert.equal(open.habits[0].provisional, true);
  const closed = run(dates, "2026-12-14");
  assert.equal(closed.habits[0].target, 3);
  assert.equal(closed.kpi, 100 / 3);
  assert.equal(run(dates, "2026-12-14", (_, day) => Number(day <= dates[2])).kpi, 100);
});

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
