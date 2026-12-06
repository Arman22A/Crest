import { HttpError, validateProgressPayload } from "./validation.ts";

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
  if (reads.has(action)) {
    const rows = [];
    for (const [calendar, data] of Object.entries(original.calendarData || {}) as [string, Json][]) {
      for (const [day, plan] of Object.entries(data.dayPlans || {}) as [string, Json][]) {
        if (day < args.start || day > args.end) continue;
        const marks = data.entries?.[day]?.tasks || {};
        for (const task of plan.tasks || []) {
          rows.push({ date: day, calendar, id: task.id, title: task.title, description: task.meta,
            category: task.type, start: task.startTime, end: task.endTime, done: marks[task.id] === true });
        }
      }
    }
    rows.sort((a, b) => a.date.localeCompare(b.date) || (a.start || "").localeCompare(b.start || ""));
    if (action === "schedule.read") return { result: { tasks: rows.slice(0, 300), total: rows.length } };
    const done = rows.filter((row) => row.done).length;
    return { result: { planned: rows.length, completed: done, schedulePercent: rows.length ? 100 * done / rows.length : null } };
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
    const index = source.tasks.findIndex((task: Json) => task.id === args.id);
    if (action !== "task.create" && index < 0) throw missing();
    const editable = ["title", "meta", "type", "startTime", "endTime", "challenge", "habitId"];
    if (action === "task.create" || action === "task.edit") {
      const task = action === "task.create" ? { id: crypto.randomUUID(), type: "work", createdAt: now } : source.tasks[index];
      for (const field of editable) if (Object.hasOwn(args, field)) task[field] = args[field];
      if (action === "task.create") source.tasks.push(task);
      result.id = task.id;
    } else if (action === "task.complete") {
      const completed = entry(args.date);
      completed.tasks[args.id] = args.done;
      completed.updatedAt = now;
      const habitId = source.tasks[index].habitId;
      if (habitId) {
        const rule = payload.habitsV2?.[habitId]?.versions?.findLast((item: Json) => item.from <= args.date);
        const marks = payload.habitMarksV2 ??= {};
        marks[`${habitId}:${args.date}`] = { habitId, date: args.date, value: args.done ? rule?.amount || 1 : 0, updatedAt: now };
      }
    } else if (action === "task.delete") {
      source.tasks.splice(index, 1);
      if (store.entries[args.date]) { delete store.entries[args.date].tasks[args.id]; store.entries[args.date].updatedAt = now; }
    } else if (action === "task.move" && args.to !== args.date) {
      const target = plan(args.to);
      if (target.tasks.some((task: Json) => task.id === args.id)) throw conflict();
      const task = source.tasks.splice(index, 1)[0];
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
    }
    source.updatedAt = store.updatedAt = now;
  } else if (action === "habit.manage") {
    const habits = payload.habitsV2 ??= {};
    if (args.habit) {
      const old = habits[args.habit.id];
      const versions = args.habit.versions;
      if (old && (!Array.isArray(versions) || old.versions.some((rule: Json) =>
        !versions.some((candidate: Json) => JSON.stringify(rule) === JSON.stringify(candidate))))) throw conflict();
      habits[args.habit.id] = { ...args.habit, updatedAt: now };
      result.id = args.habit.id;
    } else {
      if (!habits[args.id]) throw missing();
      const marks = payload.habitMarksV2 ??= {};
      marks[`${args.id}:${args.date}`] = { habitId: args.id, date: args.date, value: args.value, updatedAt: now };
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

export const crestAgentOperations = Array.from(operations);
