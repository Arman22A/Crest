import { HttpError, validateProgressPayload } from "./validation.ts";
import "./organizer.js";

type Json = Record<string, any>;
const reads = new Set(["schedule.read", "analytics.read"]);
const operations = new Set([...reads, "task.create", "task.edit", "task.move", "task.delete",
  "task.complete", "habit.manage", "rest.manage"]);
const dateRE = /^[1-9]\d{3}-\d{2}-\d{2}$/;
const idRE = /^[A-Za-z0-9:_-]{1,128}$/;
const uuidRE = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const invalid = () => new HttpError(400, "INVALID_ARGUMENT", "Invalid arguments");
const missing = () => new HttpError(404, "NOT_FOUND", "Record not found");
const conflict = () => new HttpError(409, "CONFLICT", "Record changed or conflicts with an existing record");
const organizer = (globalThis as typeof globalThis & { CrestOrganizer: any }).CrestOrganizer;

function object(value: unknown): Json {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw invalid();
  return value as Json;
}

function key(value: unknown, pattern: RegExp): string {
  if (typeof value !== "string" || !pattern.test(value) || ["__proto__", "constructor", "prototype"].includes(value)) throw invalid();
  return value;
}

function date(value: unknown) {
  const result = key(value, dateRE);
  const parsed = new Date(result + "T00:00:00Z");
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== result) throw invalid();
  return result;
}

function only(args: Json, names: string[]) {
  if (Object.keys(args).some((name) => !names.includes(name))) throw invalid();
}

export function parseAgentRequest(body: Json) {
  only(body, ["action", "args", "proposal_id"]);
  const action = body.action;
  if (typeof action !== "string" || !operations.has(action)) throw invalid();
  const args = object(body.args ?? {});
  const proposal = body.proposal_id === undefined ? null : key(body.proposal_id, uuidRE);
  if (reads.has(action)) {
    only(args, ["start", "end"]);
    const start = date(args.start), end = date(args.end);
    if (start > end || Date.parse(end) - Date.parse(start) > 366 * 86400000) throw invalid();
  } else if (action.startsWith("task.")) {
    const common = ["date", "calendar", "id"];
    const fields = ["title", "meta", "type", "startTime", "endTime", "challenge", "habitId"];
    only(args, [...common, ...(action === "task.create" || action === "task.edit" ? fields
      : action === "task.move" ? ["to"] : action === "task.complete" ? ["done"] : [])]);
    date(args.date);
    if (args.calendar !== undefined) key(args.calendar, idRE);
    if (action !== "task.create") key(args.id, idRE);
    if (action === "task.create" && (typeof args.title !== "string" || !args.title.trim())) throw invalid();
    if (args.title !== undefined && (typeof args.title !== "string" || !args.title.trim() || args.title.length > 160)) throw invalid();
    if (args.meta !== undefined && (typeof args.meta !== "string" || args.meta.length > 1500)) throw invalid();
    if (args.type !== undefined) key(args.type, idRE);
    if (args.habitId !== undefined) key(args.habitId, idRE);
    for (const time of [args.startTime, args.endTime]) if (time !== undefined && time !== "") key(time, /^([01]\d|2[0-3]):[0-5]\d$/);
    if (args.challenge !== undefined && typeof args.challenge !== "boolean") throw invalid();
    if (action === "task.move") date(args.to);
    if (action === "task.complete" && typeof args.done !== "boolean") throw invalid();
  } else if (action === "habit.manage") {
    only(args, ["habit", "id", "date", "value"]);
    if (args.habit) {
      only(args, ["habit"]);
      object(args.habit);
      key(args.habit.id, idRE);
    } else {
      key(args.id, idRE);
      date(args.date);
      if (!Number.isInteger(args.value) || args.value < 0 || args.value > 10000) throw invalid();
    }
  } else {
    only(args, ["id", "start", "end", "cancel"]);
    if (args.cancel === true) key(args.id, uuidRE);
    else if (date(args.start) > date(args.end)) throw invalid();
  }
  return { action, args, proposal };
}

export function executeAgentAction(original: Json, action: string, args: Json, now = new Date().toISOString()) {
  const current = new Intl.DateTimeFormat("sv-SE", { timeZone: original.reminderTimezone || "Europe/Moscow",
    year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));
  if (reads.has(action)) {
    const keys = organizer.periodKeys(args.start, args.end) as string[];
    const { rowsFor, habits, valueFor, restFor } = readModel(original, current);
    if (action === "schedule.read") {
      const tasks = keys.flatMap((day) => {
        const rest = restFor(day);
        return rowsFor(day).filter(({ task }) => !rest || task.habitId ||
          [task.createdAt, task.scheduledAt].some((stamp) => Date.parse(stamp) >= Date.parse(rest.updatedAt)))
          .sort((a, b) => (a.task.startTime || "99:99").localeCompare(b.task.startTime || "99:99"))
          .map(({ task, calendar, done }) => ({ date: day, calendar, id: task.id, title: task.title, description: task.meta,
            category: task.type, start: task.startTime, end: task.endTime, done }));
      });
      return { result: { tasks: tasks.slice(0, 300), total: tasks.length } };
    }
    const analysis = organizer.analyze(keys, current, rowsFor, habits, valueFor, restFor);
    return { result: { planned: analysis.total, completed: analysis.done, schedulePercent: analysis.values[0],
      kpi: analysis.kpi, kpiMethodVersion: analysis.kpiMethodVersion, habits: analysis.habits, time: analysis.time,
      restDays: analysis.restDays, restPeriods: analysis.restPeriods, dates: keys, series: analysis.series } };
  }
  const payload = structuredClone(original);
  const result: Json = {};
  if (action.startsWith("task.")) {
    const calendar = args.calendar || "tasks";
    if (calendar !== "tasks" && !payload.calendars?.some((item: Json) => item.id === calendar)) throw missing();
    const stores = payload.calendarData ??= {};
    const store = stores[calendar] ??= { dayPlans: {}, entries: {}, updatedAt: now };
    const plan = (day: string) => store.dayPlans[day] ??= { focus: "", tasks: [], updatedAt: now };
    const entry = (day: string) => store.entries[day] ??= { tasks: {}, notes: "", energy: 5, updatedAt: now };
    const source = plan(args.date);
    let index = source.tasks.findIndex((task: Json) => task.id === args.id);
    if (index < 0 && action !== "task.create" && calendar === "tasks") {
      const virtual = readModel(original, current).rowsFor(args.date).find((row) => row.task.id === args.id && row.task.automaticHabit);
      if (virtual) {
        source.tasks.push(virtual.task);
        index = source.tasks.length - 1;
      }
    }
    if (action !== "task.create" && index < 0) throw missing();
    const editable = ["title", "meta", "type", "startTime", "endTime", "challenge", "habitId"];
    if (action === "task.create" || action === "task.edit") {
      const task = action === "task.create" ? { id: crypto.randomUUID(), type: "work", createdAt: now } : source.tasks[index];
      for (const field of editable) if (Object.hasOwn(args, field)) task[field] = args[field];
      task.updatedAt = now;
      if (action === "task.create") source.tasks.push(task);
      result.id = task.id;
    } else if (action === "task.complete") {
      const completed = entry(args.date);
      completed.tasks[args.id] = args.done;
      completed.updatedAt = now;
      const habitId = source.tasks[index].habitId;
      if (habitId) {
        const rule = payload.habitsV2?.[habitId]?.versions?.findLast((item: Json) => item.from <= args.date);
        const habit = payload.habitsV2?.[habitId];
        if (rule?.unit === "fact" && args.date <= current && (!habit.archivedAt || args.date < habit.archivedAt)) {
          const marks = payload.habitMarksV2 ??= {};
          const key = `${habitId}:${args.date}`;
          marks[key] = { ...marks[key], habitId, date: args.date, value: args.done ? 1 : 0, updatedAt: now };
          for (const [calendarId, other] of Object.entries(payload.calendarData) as [string, Json][]) {
            for (const task of other.dayPlans?.[args.date]?.tasks || []) {
              if (task.habitId !== habitId) continue;
              if (calendarId === calendar) completed.tasks[task.id] = args.done;
              else {
                other.entries ??= {};
                const day = other.entries[args.date] ??= { tasks: {} };
                day.tasks[task.id] = args.done;
                day.updatedAt = now;
              }
            }
          }
        }
      }
    } else if (action === "task.delete") {
      const [removed] = source.tasks.splice(index, 1);
      if (removed.automaticHabit) {
        const marks = payload.habitMarksV2 ??= {};
        const date = args.date;
        const habitId = removed.habitId;
        const id = `${habitId}:${date}`;
        marks[id] = { habitId, date, value: marks[id]?.value || 0, skipSchedule: true, updatedAt: now };
      }
      if (store.entries[args.date]) { delete store.entries[args.date].tasks[args.id]; store.entries[args.date].updatedAt = now; }
    } else if (action === "task.move" && args.to !== args.date) {
      const target = plan(args.to);
      if (target.tasks.some((task: Json) => task.id === args.id)) throw conflict();
      const linkedId = source.tasks[index].habitId;
      const measurements = payload.habitMarksV2;
      // The agent request cannot confirm which independent measurement to keep.
      if (linkedId && (measurements?.[`${linkedId}:${args.to}`] ||
          (measurements?.[`${linkedId}:${args.date}`]?.value ?? 0) > 0)) throw conflict();
      const task = source.tasks.splice(index, 1)[0];
      task.updatedAt = now;
      task.scheduledAt = now;
      target.tasks.push(task);
      target.updatedAt = now;
      const old = store.entries[args.date];
      if (old && Object.hasOwn(old.tasks, args.id)) {
        const moved = entry(args.to);
        moved.tasks[args.id] = old.tasks[args.id];
        delete old.tasks[args.id];
        old.updatedAt = moved.updatedAt = now;
      }
      const marks = payload.habitMarksV2;
      const habitId = task.habitId;
      if (habitId && marks?.[`${habitId}:${args.date}`]) {
        const mark = marks[`${habitId}:${args.date}`];
        marks[`${habitId}:${args.to}`] = { ...mark, date: args.to, updatedAt: now };
        marks[`${habitId}:${args.date}`] = { ...mark, value: 0, updatedAt: now };
      }
      if (task.automaticHabit) {
        const marks = payload.habitMarksV2 ??= {};
        marks[`${habitId}:${args.date}`] = { habitId, date: args.date, value: 0, skipSchedule: true, updatedAt: now };
      }
    }
    source.updatedAt = store.updatedAt = now;
  } else if (action === "habit.manage") {
    const habits = payload.habitsV2 ??= {};
    if (args.habit) {
      const old = habits[args.habit.id];
      const versions = args.habit.versions;
      if (old && (!Array.isArray(versions) || old.versions.some((rule: Json) =>
        !versions.some((candidate: Json) => JSON.stringify(rule) === JSON.stringify(candidate))))) throw conflict();
      if (old && (versions.some((candidate: Json) => candidate.from < current &&
        !old.versions.some((rule: Json) => JSON.stringify(rule) === JSON.stringify(candidate))) ||
        (Object.values(payload.habitMarksV2 || {}) as Json[]).some((mark) => mark.habitId === old.id &&
          JSON.stringify(organizer.habitRule(old, mark.date)) !== JSON.stringify(organizer.habitRule(args.habit, mark.date))))) throw conflict();
      habits[args.habit.id] = { ...args.habit, updatedAt: now };
      result.id = args.habit.id;
    } else {
      if (!habits[args.id]) throw missing();
      const habit = habits[args.id];
      const rule = organizer.habitRule(habit, args.date);
      if (args.date > current || !rule || (habit.archivedAt && args.date >= habit.archivedAt) ||
        (rule.unit === "fact" && args.value > 1)) throw conflict();
      const marks = payload.habitMarksV2 ??= {};
      const key = `${args.id}:${args.date}`;
      marks[key] = { ...marks[key], habitId: args.id, date: args.date, value: args.value, updatedAt: now };
    }
  } else {
    const periods = payload.restV2 ??= {};
    if (args.cancel === true) {
      if (!periods[args.id]) throw missing();
      periods[args.id] = { ...periods[args.id], cancelled: true, updatedAt: now };
    } else {
      if (Object.values(periods).some((item: any) => !item.cancelled && item.start <= args.end && args.start <= item.end)) throw conflict();
      const id = crypto.randomUUID();
      periods[id] = { id, start: args.start, end: args.end, updatedAt: now };
      result.id = id;
    }
  }
  payload.localUpdatedAt = now;
  return { result, payload: validateProgressPayload(payload) };
}

function readModel(payload: Json, current: string) {
  const habits = Object.values(payload.habitsV2 || {}) as Json[];
  const calendars = Object.entries(payload.calendarData || {}) as [string, Json][];
  const rests = Object.values(payload.restV2 || {}) as Json[];
  const restFor = (day: string) => rests.find((rest) => !rest.cancelled && rest.start <= day && day <= rest.end);
  const valueFor = (habit: Json, day: string) => {
    if (day > current) return 0;
    const mark = payload.habitMarksV2?.[`${habit.id}:${day}`];
    if (mark) return mark.value;
    return (organizer.habitRule(habit, day)?.unit || "fact") === "fact" &&
      calendars.some(([, store]) => (store.dayPlans?.[day]?.tasks || []).some((task: Json) =>
      task.habitId === habit.id && store.entries?.[day]?.tasks?.[task.id])) ? 1 : 0;
  };
  const cache = new Map<string, { task: Json, calendar: string, done: boolean }[]>();
  const rowsFor = (day: string) => {
    const prior = cache.get(day);
    if (prior) return prior;
    const rows = calendars.flatMap(([calendar, data]) => (data.dayPlans?.[day]?.tasks || []).map((task: Json) => {
      const habit = habits.find((item) => item.id === task.habitId);
      const rule = habit && organizer.habitRule(habit, day);
      const explicit = data.entries?.[day]?.tasks?.[task.id];
      const done = habit && (rule?.unit === "fact" || typeof explicit !== "boolean")
        ? valueFor(habit, day) >= (rule?.amount || 1) : explicit === true;
      return { task, calendar, done };
    })) as { task: Json, calendar: string, done: boolean }[];
    const present = new Set(rows.map(({ task }) => task.habitId));
    for (const habit of habits) {
      if (present.has(habit.id) || (habit.archivedAt && day >= habit.archivedAt)) continue;
      const rule = organizer.habitRule(habit, day);
      if (rule?.mode !== "auto" || !organizer.autoDue(rule, day) || payload.habitMarksV2?.[`${habit.id}:${day}`]?.skipSchedule) continue;
      rows.push({ task: { id: `habit:${habit.id}:${day}`, habitId: habit.id, title: habit.name, type: "habit", automaticHabit: true },
        calendar: "tasks", done: valueFor(habit, day) >= rule.amount });
    }
    cache.set(day, rows);
    return rows;
  };
  return { rowsFor, habits, valueFor, restFor };
}

export const crestAgentOperations = Array.from(operations);
