import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import "../supabase/functions/_shared/organizer.js";

const organizer = globalThis.CrestOrganizer;
const { disciplineStreak, shift, periodKeys } = organizer;
const rule = (from, patch = {}) => ({ from, frequency: "daily", unit: "fact", amount: 1, every: 1, ...patch });

test("A–F: instant credit, incomplete today, undo, historical gap and empty day", () => {
  const start = "2026-12-31", today = shift(start, 1);
  const tasks = (n, done) => Array.from({ length: n }, (_, i) => ({ done: i < done }));
  const score = (yesterday, current) => disciplineStreak(today, start, [],
    d => d === today ? current : yesterday, () => 0, () => false);
  assert.equal(score([], tasks(10, 9)), 0);
  assert.equal(score([], tasks(10, 10)), 1);
  const previous = tasks(10, 10), current = tasks(8, 7);
  assert.equal(score(previous, current), 1);
  current[7].done = true;
  assert.equal(score(previous, current), 2);
  current[7].done = false;
  assert.equal(score(previous, current), 1);
  previous[0].done = false;
  current[7].done = true;
  assert.equal(score(previous, current), 1);
  assert.equal(score([], []), 0);
  assert.equal(score(tasks(1, 1), []), 1);
});

test("3–14 consecutive days: reload, midnight and historical edits", () => {
  const start = "2026-12-23";
  const history = {};
  const score = date => {
    const saved = JSON.parse(JSON.stringify(history));
    return disciplineStreak(date, start, [], key => saved[key] || [], () => 0, () => false);
  };
  for (let i = 0; i < 14; i++) {
    const date = shift(start, i);
    history[date] = [{ done: true }];
    assert.equal(score(date), i + 1);
    assert.equal(score(shift(date, 1)), i + 1);
  }
  history[shift(start, 10)][0].done = false;
  assert.equal(score(shift(start, 13)), 3);
});

test("today: mixed frequencies, rest and archived obligations", () => {
  const date = "2026-12-07";
  const habits = [
    { id: "count", versions: [rule(date, { amount: 4, unit: "count" })] },
    { id: "mon", versions: [rule(date, { frequency: "weekdays", days: [0] })] },
    { id: "week", versions: [rule(date, { frequency: "weekly", every: 3 })] }
  ];
  const marks = { count: 2, mon: 1 };
  const score = () => disciplineStreak(date, date, habits, () => [{ done: false }],
    h => marks[h.id] || 0, () => true);
  assert.equal(score(), 0);
  marks.count = 4;
  assert.equal(score(), 1);
  marks.mon = 0;
  assert.equal(score(), 0);
  habits[1].archivedAt = date;
  assert.equal(score(), 1);
  habits[0].archivedAt = date;
  assert.equal(score(), 0);
});

test("14 days: current day, a historical gap, manual-only obligations, partial result and rest", () => {
  const days = periodKeys("2026-11-25", "2026-12-08");
  assert.equal(days.length, 14);
  const breaks = new Set([days[5], days[7], days[9]]);
  const habit = { id: "count", versions: [rule(days[8], { unit: "count", amount: 4 })] };
  const noTasks = new Set([days[5], days[6], days[7], days[8], days[9]]);
  const complete = new Map(days.slice(8, 13).map(day => [day, 4]));
  complete.set(days[11], 2);
  const run = (i) => disciplineStreak(days[i], days[0], [habit],
    date => noTasks.has(date) ? [] : [{ done: date !== days[13] }],
    (_, date) => complete.get(date) ?? 0, date => breaks.has(date));
  assert.deepEqual(days.map((_, i) => run(i)), [1,2,3,4,5,5,5,0,1,2,3,3,1,1]);
  assert.equal(disciplineStreak("2026-12-09", days[0], [habit],
    date => [{ done: date !== days[13] }], (_, date) => complete.get(date) ?? 0, () => false), 0);
});

test("45 days: independent weekly and monthly boundaries and a dated rule change", () => {
  const days = periodKeys("2026-11-23", "2027-01-06");
  assert.equal(days.length, 45);
  const weekMarks = new Set([
    "2026-11-23","2026-11-24","2026-11-25",
    "2026-11-30","2026-12-01", // Missed on 6 December.
    "2026-12-07","2026-12-08","2026-12-09","2026-12-10", // 3×3/7 + 4×4/7 rounds to 4.
    "2026-12-14","2026-12-15","2026-12-16","2026-12-17",
    "2026-12-21","2026-12-22","2026-12-23","2026-12-24",
    "2026-12-28","2026-12-29","2026-12-30","2026-12-31"
  ]);
  const monthMarks = new Set(["2026-11-24","2026-12-01","2026-12-18"]); // December misses 3.
  const rest = new Set(["2026-12-12","2026-12-24"]);
  const count = (date, mode, revised = true) => disciplineStreak(date, days[0], [
    { id: "week", versions: [rule(days[0], { frequency: "weekly", every: 3, mode }),
      ...(revised ? [rule("2026-12-10", { frequency: "weekly", every: 4, mode })] : [])] },
    { id: "month", versions: [rule(days[0], { frequency: "monthly", every: 3, mode })] }
  ], () => [{ done: true }], (habit, key) => Number((habit.id === "week" ? weekMarks : monthMarks).has(key)),
  key => rest.has(key));
  const result = days.map(date => count(date, "manual"));
  assert.deepEqual(days.map(date => count(date, "auto")), result);
  for (const [date, want] of Object.entries({
    "2026-12-06":14, "2026-12-07":1, "2026-12-12":5, "2026-12-14":7,
    "2026-12-24":16, "2026-12-31":23, "2027-01-01":1, "2027-01-06":6
  })) assert.equal(count(date, "manual"), want, date);
  for (const date of days.filter(d => d < "2026-12-10")) {
    assert.equal(count(date, "manual"), count(date, "manual", false), date);
  }
});

test("weekly 3 × 4 counts three qualifying days, not one result of 12 or a partial completion", () => {
  const start = "2026-12-07";
  const week = { id: "h", versions: [rule(start, { frequency: "weekly", unit: "count", amount: 4, every: 3 })] };
  const score = (end, values) => disciplineStreak(shift(start, end), start, [week], () => [{ done: true }],
    (_, d) => values[periodKeys(start, d).length - 1] ?? 0, () => false);
  assert.equal(score(6, [12, 4, 2]), 7);
  assert.equal(score(7, [12, 4, 2]), 1);
  assert.equal(score(7, [12, 4, 4]), 8);
  assert.equal(disciplineStreak(shift(start, 7), start, [week], () => [], () => 4, () => false), 0);
});

test("only the final state at the date boundary confirms or breaks the streak", () => {
  const first = "2026-12-06", last = "2026-12-07";
  const habit = { id: "h", versions: [rule(last)] };
  for (const resting of [false, true]) {
    let taskDone = false, habitDone = 0;
    const calculate = (current) => disciplineStreak(current, first, [habit],
      date => [{ done: date === first || (date === last && taskDone) }],
      (_, date) => date === last ? habitDone : 0, date => resting && date === last);
    for (const done of [false, true, false]) {
      taskDone = done; habitDone = Number(done);
      assert.equal(calculate(last), done ? 2 : 1);
    }
    assert.equal(calculate(shift(last, 1)), 0);
    taskDone = true; habitDone = 1;
    assert.equal(calculate(last), 2);
    assert.equal(calculate(shift(last, 1)), 2);
  }
});

const source = readFileSync(new URL("../script.js", import.meta.url), "utf8");
const slice = (from, to) => source.slice(source.indexOf(`  function ${from}(`), source.indexOf(`  function ${to}(`));

test("the streak adapter ignores duplicate linked checks and preserves quantitative reality", () => {
  const key = "2026-12-07";
  const habit = { id: "h", versions: [rule(key, { unit: "count", amount: 4 })] };
  const rows = [true, false].map(done => ({ task: { habitId: "h" }, calendarId: "tasks", done }));
  const context = { organizer, today: key, formatKey: date => date, allHabits: () => [habit],
    earliestOrganizerDate: () => key, storedAgendaRows: () => rows, legacyHabitId: (_, task) => task.habitId,
    habitValue: () => context.value, restFor: () => false };
  const run = vm.runInNewContext(slice("disciplineStreak", "earliestOrganizerDate") + "\ndisciplineStreak", context);
  context.value = 2;
  assert.equal(run(), 0);
  context.value = 4;
  assert.equal(run(), 1);
});

test("search index covers 3700 stored matches, chronological ordering, metadata and virtual stability", () => {
  const dates = periodKeys("2016-01-01", "2026-12-07").slice(0, 3700);
  const current = "2026-12-07";
  const old = dates[0];
  const auto = { id: "auto", name: "Yoga", versions: [rule(current, { mode: "auto" })] };
  const archived = { id: "archive", name: "БеГ", archivedAt: "2025-01-01", versions: [rule(old)] };
  const makeTask = (id, patch = {}) => ({ id, title: "Long History", type: "work", ...patch });
  const store = { dayPlans: Object.fromEntries(dates.map((date, i) => [date, { tasks: [makeTask(`id-${i}`, { meta: i ? "" : "ÖxFord" })] }])), entries: {} };
  store.dayPlans[old].tasks.push(store.dayPlans[old].tasks[0]);
  store.dayPlans[current] = { tasks: [makeTask("linked", { title: "Yoga", habitId: "auto" })] };
  const state = { habitMarksV2: {}, useStarterTemplate: false };
  const context = { state, organizer, calendars: () => [{ id: "tasks", name: "Дела" }],
    categoryName: (item) => item.name, calendarName: (item) => item?.name || "",
    taskTypeById: (id) => ({ name: id === "work" ? "Работа" : "Привычки" }),
    taskTypes: () => [{ id: "work", name: "Работа" }, { id: "habit", name: "Привычки" }],
    habitFrequencyLabel: () => "Ежедневно", allHabits: () => [auto, archived],
    calendarStore: () => store, isDateKey: () => true, plannedDays: [], legacyHabitId: (_, task) => task.habitId,
    autoHabitTask: (habit, key) => ({ id: habit.id + ":" + key, habitId: habit.id, title: habit.name, type: "habit" }),
    storedAgendaRows: key => (store.dayPlans[key]?.tasks ?? []).map(task => ({ calendarId: "tasks", task })),
    taskScheduleTime: () => ({ start: "09:00", end: "" }) };
  const run = vm.runInNewContext([slice("appendAutomaticHabitRows", "agendaRows"),
    slice("searchRecords", "openSearchTask"), "searchRecords"].join("\n"), context);
  const first = run(current);
  const matches = first.filter(r => r.text.includes("long history"));
  assert.equal(matches.length, 3700);
  assert.equal(matches[0].key, dates.at(-1));
  assert.equal(matches.at(-1).key, old);
  assert.match(matches.at(-1).text, /öxford работа дела/);
  assert.ok(first.some(r => r.kind === "habits" && r.text.includes("бег")));
  assert.equal(first.filter(r => r.key === current && r.kind === "tasks").length, 1);
  assert.equal(first.filter(r => r.key === shift(current, 30) && r.kind === "tasks").length, 1);
  assert.equal(first.filter(r => r.key === shift(current, 31) && r.kind === "tasks").length, 0);
  store.entries[shift(current, 31)] = { tasks: {} };
  store.entries[old] = { tasks: {} };
  assert.equal(JSON.stringify(run(current)), JSON.stringify(first));
});
