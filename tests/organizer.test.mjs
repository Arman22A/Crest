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
