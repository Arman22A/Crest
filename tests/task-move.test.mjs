import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import "../messages.js";
import "../i18n.js";

const script = readFileSync(new URL("../script.js", import.meta.url), "utf8");
const save = script.slice(script.indexOf("  function saveTaskFromEditor("),
  script.indexOf("  function deleteTaskFromEditor()"));
const schedule = script.slice(script.indexOf("  function validTime("),
  script.indexOf("  function refreshCurrentDate("));
const clock = vm.runInNewContext(schedule + "({ validTime, taskScheduleTime, scheduleInterval, nextFreeScheduleStart });");
const range = script.slice(script.indexOf("  function validOrganizerRange("), script.indexOf("  function periodAnalysis("));
const dateKey = script.slice(script.indexOf("  function isDateKey("), script.indexOf("  function validTime("));

function fixture({ duplicate = false, rule, source = rule?.amount, target } = {}) {
  const task = { id: "original", title: "Test", type: "work", meta: "Description",
    startTime: "10:00", endTime: "11:00", habitId: "habit-1", challenge: true, createdAt: "2026-11-01T10:00:00Z" };
  const plans = {
    "2026-12-06": { focus: "Source", tasks: [task] },
    "2026-11-30": { focus: "Destination", tasks: duplicate ? [{ ...task }] : [] }
  };
  const entries = {
    "2026-12-06": { notes: "Source notes", tasks: { original: true } },
    "2026-11-30": { notes: "Destination notes", tasks: {} }
  };
  let saves = 0;
  const context = {
    t: globalThis.CrestI18n.t,
    selectedKey: "2026-12-06",
    visibleMonth: null,
    editingTaskId: task.id,
    editingTaskCalendarId: "tasks",
    agendaRows: (key) => plans[key].tasks.map((task) => ({ task, calendarId: "tasks" })),
    storedAgendaRows: (key) => plans[key].tasks.map((task) => ({ task, calendarId: "tasks" })),
    restFor: () => null,
    effectiveDayForCalendar: ({ key }) => plans[key],
    legacyHabitId: () => rule ? task.habitId : null,
    allHabits: () => [{ id: task.habitId }],
    organizer: { habitRule: () => rule },
    state: { habitMarksV2: Object.fromEntries([["2026-12-06", source], ["2026-11-30", target]]
      .filter(([, value]) => value !== undefined).map(([date, value]) => [`${task.habitId}:${date}`, { value }])) },
    habitValue: (habit, key) => context.state.habitMarksV2[`${habit.id}:${key}`]?.value || 0,
    setHabitValue: (id, date, value, extra) => { context.state.habitMarksV2[`${id}:${date}`] = { value, ...extra }; },
    habitMoveConflict: { hidden: true },
    habitMoveMessage: {},
    confirmHabitMove: {},
    taskTitleInput: { value: task.title },
    taskTypeInput: { value: task.type },
    taskMetaInput: { value: task.meta },
    taskStartInput: { value: task.startTime },
    taskEndInput: { value: task.endTime },
    taskChallengeInput: { checked: task.challenge },
    taskDateInput: { value: "2026-11-30", reportValidity: () => true, focus() {} },
    taskDateError: { hidden: true },
    dayForKey: (key) => ({ key, date: new Date(key + "T12:00:00Z") }),
    formatKey: (date) => Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : "",
    effectiveDay: ({ key }) => plans[key],
    ensureDayPlan: (key) => plans[key],
    ensureEntry: (key) => entries[key],
    readEntry: (key) => entries[key],
    readEntryForCalendar: (key) => entries[key],
    calendarStore: () => ({}),
    scheduleInterval: clock.scheduleInterval,
    validTime: clock.validTime,
    occupiedScheduleIntervals: () => [],
    saveState: () => { saves++; },
    openDay: (key) => { context.selectedKey = key; },
    renderStats() {}
  };
  vm.runInNewContext(dateKey + range, context);
  return { task, plans, entries, context, run: () => vm.runInNewContext(save + "saveTaskFromEditor();", context),
    saves: () => saves };
}

for (const [unit, amount, target] of [["minutes", 20, 45], ["count", 4, 9], ["fact", 1, 1]]) {
  test(`linked move preserves both historical ${unit} results after explicit confirmation`, () => {
    const { task, plans, entries, context, run, saves } = fixture({ rule: { unit, amount }, target });
    const marks = JSON.stringify(context.state.habitMarksV2);
    run();
    assert.equal(saves(), 0);
    assert.equal(context.habitMoveConflict.hidden, false);
    context.confirmHabitMove.onclick();
    assert.equal(saves(), 1);
    assert.equal(JSON.stringify(context.state.habitMarksV2), marks);
    assert.deepEqual(plans["2026-12-06"].tasks, []);
    assert.equal(plans["2026-11-30"].tasks[0].habitId, task.habitId);
    assert.equal(entries["2026-11-30"].tasks[task.id], true);
  });
}

test("moving a checked quantitative task does not complete the target habit or erase either measurement", () => {
  const { context, run, saves } = fixture({ rule: { unit: "minutes", amount: 20 }, target: 5 });
  run();
  assert.equal(saves(), 0);
  context.confirmHabitMove.onclick();
  assert.equal(saves(), 1);
  assert.equal(context.state.habitMarksV2["habit-1:2026-11-30"].value, 5);
  assert.equal(context.state.habitMarksV2["habit-1:2026-12-06"].value, 20);
});

test("moving a completed task into the past preserves its identity and both days' details", () => {
  const { task, plans, entries, context, run, saves } = fixture();
  run();
  assert.equal(plans["2026-12-06"].tasks.length, 0);
  const { updatedAt, scheduledAt, ...moved } = plans["2026-11-30"].tasks[0];
  assert.equal(scheduledAt, updatedAt);
  assert.ok(Number.isFinite(Date.parse(updatedAt)));
  assert.deepEqual({ ...moved }, task);
  assert.equal(entries["2026-12-06"].tasks.original, undefined);
  assert.equal(entries["2026-11-30"].tasks.original, true);
  assert.equal(entries["2026-12-06"].notes, "Source notes");
  assert.equal(entries["2026-11-30"].notes, "Destination notes");
  assert.equal(plans["2026-11-30"].focus, "Destination");
  assert.equal(context.selectedKey, "2026-11-30");
  assert.equal(saves(), 1);
});

test("the text fallback rejects impossible dates and invalid times without writing", () => {
  const { context, run, saves } = fixture();
  context.taskDateInput.value = "2026-11-31";
  run();
  assert.equal(context.taskDateError.hidden, false);
  context.taskDateInput.value = "2026-11-30";
  context.taskStartInput.value = "29:00";
  run();
  assert.match(context.taskDateError.textContent, /ЧЧ:ММ/);
  assert.equal(saves(), 0);
});

test("a conflicting legacy ID leaves both days unchanged", () => {
  const { plans, entries, context, run, saves } = fixture({ duplicate: true });
  const before = JSON.stringify({ plans, entries });
  run();
  assert.equal(JSON.stringify({ plans, entries }), before);
  assert.equal(context.taskDateError.hidden, false);
  assert.equal(saves(), 0);
});

test("legacy ranges are read and explicit blank times override the description", () => {
  assert.deepEqual({ ...clock.taskScheduleTime({ meta: "Время: 9:05–10:30" }) },
    { start: "09:05", end: "10:30" });
  assert.deepEqual({ ...clock.taskScheduleTime({ meta: "9:05–10:30", startTime: "", endTime: "" }) },
    { start: "", end: "" });
});

test("overnight intervals retain their duration and a suggestion skips chained conflicts", () => {
  assert.deepEqual({ ...clock.scheduleInterval({ startTime: "23:30", endTime: "08:00" }) },
    { start: 1410, end: 1920 });
  assert.equal(clock.nextFreeScheduleStart({ start: 450, end: 510 },
    [{ start: -30, end: 480 }, { start: 510, end: 600 }, { start: 660, end: 690 }]), 600);
  assert.equal(clock.nextFreeScheduleStart({ start: 1400, end: 1460 }, [{ start: 1430, end: 1500 }]), 1370);
  assert.equal(clock.nextFreeScheduleStart({ start: 1400, end: 1460 }, [{ start: 0, end: 1500 }]), null);
});

test("saving a conflict requires an explicit override and never mutates the days on warning", () => {
  const { context, plans, entries, run, saves } = fixture();
  const before = JSON.stringify({ plans, entries });
  context.occupiedScheduleIntervals = () => [{ start: 630, end: 690 }];
  let warnings = 0;
  context.showTaskTimeConflict = () => { warnings++; };
  run();
  assert.equal(warnings, 1);
  assert.equal(JSON.stringify({ plans, entries }), before);
  assert.equal(saves(), 0);
  vm.runInNewContext(save + "saveTaskFromEditor({ allowConflict: true });", context);
  assert.equal(saves(), 1);
});
