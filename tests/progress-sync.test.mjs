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

test("same-field collision uses newer task time, with server winning ties", () => {
  const base = make({ [d1]: [task("a")] });
  const server = make({ [d1]: [task("a", { title: "remote", updatedAt: at(11) })] });
  const local = make({ [d1]: [task("a", { title: "local", updatedAt: at(12) })] });
  assert.equal(rows(merge(base, server, local), d1)[0].title, "local");
  local.calendarData.tasks.dayPlans[d1].tasks[0].updatedAt = at(11);
  assert.equal(rows(merge(base, server, local), d1)[0].title, "remote");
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
  assert.deepEqual(rows(result2, d2), []);
  assert.deepEqual(rows(result2, d3), [task("b")]);
});
