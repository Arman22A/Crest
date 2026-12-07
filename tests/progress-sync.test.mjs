import assert from "node:assert/strict";
import test from "node:test";
import "../progress-sync.js";

const { merge } = globalThis.CrestProgressSync;
const d1 = "2026-07-14", d2 = "2026-07-15", d3 = "2026-07-16";
const at = (hours) => `2026-12-06T${String(hours).padStart(2, "0")}:00:00Z`;
const task = (id, patch = {}) => ({ id, title: id, type: "work", meta: "notes", habitId: "habit-1", ...patch });
const make = (days, marks = {}, time = at(10)) => ({ calendarData: { tasks: {
  dayPlans: Object.fromEntries(Object.entries(days).map(([date, tasks]) => [date, { tasks, updatedAt: time }])),
  entries: Object.fromEntries(Object.entries(marks).map(([date, tasks]) => [date, { tasks, updatedAt: time, notes: "day notes" }]))
} } });
const rows = (state, date) => state.calendarData.tasks.dayPlans[date]?.tasks || [];
const mark = (state, date, id) => state.calendarData.tasks.entries[date]?.tasks[id];

test("independent additions to the same date keep both stable IDs", () => {
  const result = merge(make({}), make({ [d1]: [task("desktop")] }), make({ [d1]: [task("phone")] }));
  assert.deepEqual(rows(result, d1).map(({ id }) => id), ["desktop", "phone"]);
});

test("independent edits on the same day and on separate fields of one task survive", () => {
  const base = make({ [d1]: [task("a"), task("b")] });
  const server = make({ [d1]: [task("a", { title: "remote" }), task("b")] });
  const local = make({ [d1]: [task("a", { meta: "local" }), task("b", { type: "sport" })] });
  assert.deepEqual(rows(merge(base, server, local), d1), [
    task("a", { title: "remote", meta: "local" }), task("b", { type: "sport" })
  ]);
});

test("server wins conflicting fields even if the other device clock is ten years ahead", () => {
  const base = make({ [d1]: [task("a")] });
  const server = make({ [d1]: [task("a", { title: "remote", updatedAt: at(11) })] });
  const local = make({ [d1]: [task("a", { title: "local", meta: "independent", updatedAt: "2036-12-06T12:00:00Z" })] });
  const result = rows(merge(base, server, local), d1)[0];
  assert.equal(result.title, "remote");
  assert.equal(result.meta, "independent");
});

test("per-task completion does not overwrite another task mark or its description", () => {
  const base = make({ [d1]: [task("a"), task("b")] });
  const server = make({ [d1]: [task("a"), task("b", { meta: "edited" })] }, { [d1]: { b: true } });
  const local = make({ [d1]: [task("a"), task("b")] }, { [d1]: { a: true } });
  const result = merge(base, server, local);
  assert.equal(mark(result, d1, "a"), true);
  assert.equal(mark(result, d1, "b"), true);
  assert.equal(rows(result, d1)[1].meta, "edited");
});

test("move combines with concurrent edit and completion and leaves no ghost mark", () => {
  const base = make({ [d1]: [task("a")] }, { [d1]: { a: false } });
  const server = make({ [d1]: [task("a", { meta: "edited remotely" })] }, { [d1]: { a: true } });
  const local = make({ [d1]: [], [d2]: [task("a")] }, { [d1]: {}, [d2]: { a: false } }, at(12));
  const result = merge(base, server, local);
  assert.deepEqual(rows(result, d1), []);
  assert.deepEqual(rows(result, d2), [task("a", { meta: "edited remotely" })]);
  assert.equal(mark(result, d1, "a"), undefined);
  assert.equal(mark(result, d2, "a"), true);
});

test("linked habit completion follows a concurrently moved task", () => {
  const base = make({ [d1]: [task("a")] });
  const server = make({ [d1]: [task("a")] }, { [d1]: { a: true } }, at(12));
  server.habitMarksV2 = { ["habit-1:" + d1]: { habitId: "habit-1", date: d1, value: 1, updatedAt: at(12) } };
  const local = make({ [d1]: [], [d2]: [task("a")] }, {}, at(11));
  local.habitMarksV2 = { ["habit-1:" + d1]: { habitId: "habit-1", date: d1, value: 0, skipSchedule: true, updatedAt: at(11) } };
  const result = merge(base, server, local);
  assert.equal(rows(result, d2)[0].habitId, "habit-1");
  assert.equal(mark(result, d2, "a"), true);
  assert.equal(result.habitMarksV2["habit-1:" + d1].value, 0);
  assert.equal(result.habitMarksV2["habit-1:" + d1].skipSchedule, true);
  assert.equal(result.habitMarksV2["habit-1:" + d2].value, 1);
});

test("sync preserves 45 independent minutes against a concurrent 20 minute task transfer", () => {
  const markKey = (date) => "habit-1:" + date;
  const measurement = (date, value) => ({ habitId: "habit-1", date, value, updatedAt: at(12) });
  const base = make({ [d1]: [task("a")] }, { [d1]: { a: true } });
  base.habitMarksV2 = { [markKey(d1)]: measurement(d1, 20) };
  const server = structuredClone(base);
  server.habitMarksV2[markKey(d2)] = measurement(d2, 45);
  const local = make({ [d1]: [], [d2]: [task("a")] }, { [d2]: { a: true } });
  local.habitMarksV2 = { [markKey(d1)]: { ...measurement(d1, 0), skipSchedule: true }, [markKey(d2)]: measurement(d2, 20) };
  for (const [left, right] of [[server, local], [local, server]]) {
    const result = merge(base, left, right);
    assert.equal(result.habitMarksV2[markKey(d1)].value, 20);
    assert.equal(result.habitMarksV2[markKey(d1)].skipSchedule, true);
    assert.equal(result.habitMarksV2[markKey(d2)].value, 45);
    assert.equal(rows(result, d1).length, 0);
    assert.equal(rows(result, d2).length, 1);
    assert.equal(mark(result, d2, "a"), true);
  }
});

test("quantitative task toggles and moves never replay measurements during two-device merge", () => {
  const base = make({ [d1]: [task("a"), task("b")] }, { [d1]: { a: true, b: true } });
  base.habitsV2 = { "habit-1": { versions: [{ from: d1, unit: "minutes" }] } };
  base.habitMarksV2 = { ["habit-1:" + d1]: { habitId: "habit-1", date: d1, value: 45 } };
  const server = structuredClone(base);
  server.habitMarksV2["habit-1:" + d2] = { habitId: "habit-1", date: d2, value: 2 };
  const local = structuredClone(base);
  local.calendarData.tasks.dayPlans[d1].tasks.shift();
  local.calendarData.tasks.dayPlans[d2] = { tasks: [task("a")] };
  local.calendarData.tasks.entries[d1].tasks.b = false;
  local.calendarData.tasks.entries[d2] = { tasks: { a: true } };
  const result = merge(base, server, local);
  assert.deepEqual(result.habitMarksV2, server.habitMarksV2);
  assert.equal(mark(result, d1, "b"), false);
  assert.equal(mark(result, d2, "a"), true);
});

test("a measurement concurrent with a rule change retains its unit; the new rule starts the following day", () => {
  const original = { from: d1, unit: "minutes", frequency: "daily", amount: 20 };
  const base = { habitsV2: { h: { id: "h", versions: [original] } }, habitMarksV2: {} };
  const server = structuredClone(base);
  server.habitMarksV2["h:" + d2] = { habitId: "h", date: d2, value: 45 };
  const local = structuredClone(base);
  local.habitsV2.h.versions.push({ ...original, from: d2, unit: "count", amount: 4 });
  for (const sides of [[server, local], [local, server]]) {
    const result = merge(base, ...sides);
    assert.deepEqual(result.habitsV2.h.versions.map(({ from, unit }) => [from, unit]), [[d1, "minutes"], [d3, "count"]]);
    assert.equal(result.habitMarksV2["h:" + d2].value, 45);
  }
});

test("deletion wins over concurrent move, edit, or unchanged stale snapshot", () => {
  const base = make({ [d1]: [task("a"), task("b")] }, { [d1]: { a: true } });
  const removed = make({ [d1]: [task("b")] });
  const move = make({ [d1]: [task("b")], [d2]: [task("a", { title: "changed" })] }, { [d2]: { a: true } }, at(12));
  for (const other of [base, move]) {
    for (const result of [merge(base, other, removed), merge(base, removed, other)]) {
      assert.deepEqual(rows(result, d1), [task("b")]);
      assert.deepEqual(rows(result, d2), []);
      assert.equal(mark(result, d2, "a"), undefined);
    }
  }
});

test("two moves produce one occurrence; repeated legacy IDs on other dates remain independent", () => {
  const base = make({ [d1]: [task("a")], [d3]: [task("a", { title: "recurring copy" })] });
  const server = make({ [d1]: [], [d2]: [task("a")], [d3]: [task("a", { title: "recurring copy" })] }, {}, at(12));
  const local = make({ [d1]: [], [d3]: [task("a", { title: "recurring edit" })] });
  const result = merge(base, server, local);
  assert.deepEqual(rows(result, d2), []);
  assert.deepEqual(rows(result, d3), [task("a", { title: "recurring edit" })]);
  const single = make({ [d1]: [task("b")] });
  const result2 = merge(single, make({ [d2]: [task("b")] }, {}, at(11)), make({ [d3]: [task("b")] }, {}, at(12)));
  assert.deepEqual(rows(result2, d2), [task("b")]);
  assert.deepEqual(rows(result2, d3), []);
});
