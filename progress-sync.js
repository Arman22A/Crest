(function () {
  const map = (value) => value && typeof value === "object" ? value : {};
  const keys = (...values) => [...new Set(values.flatMap((value) => Object.keys(map(value))))];
  const own = (value, key) => Object.hasOwn(map(value), key) ? value[key] : undefined;
  const equal = (a, b) => a === b || (a != null && b != null && typeof a === "object" &&
    typeof b === "object" && Array.isArray(a) === Array.isArray(b) &&
    Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every((key) => Object.hasOwn(b, key) && equal(a[key], b[key])));
  const choose = (base, server, local) => equal(local, base) ? server
    : equal(server, base) ? local : server;
  const reminderGroups = [
    ["reminderTimezone", "reminderMorning", "reminderEvening"],
    ["notificationPrivacy"]
  ];
  const select = (state, keys) => Object.fromEntries(keys.filter(key => own(state, key) !== undefined)
    .map(key => [key, state[key]]));
  const reminderValues = (state) => select(state, reminderGroups.flat());
  const changedBoth = (base, remote, local) => !equal(base, remote) && !equal(base, local) && !equal(remote, local);
  const reminderConflicts = (base, remote, local) => reminderGroups.filter(group => changedBoth(
    select(base, group), select(remote, group), select(local, group))).flat();
  const cosmeticOverrides = (base, remote, local) => ["theme", "accent", "haptics", "uiLanguage"].filter(key =>
    changedBoth(own(base, key), own(remote, key), own(local, key)));
  function resolveReminderValues(merged, keys, selected) {
    for (const key of keys) {
      if (Object.hasOwn(selected, key)) merged[key] = selected[key];
      else delete merged[key];
    }
    return merged;
  }
  const put = (object, key, value) => {
    if (value !== undefined) Object.defineProperty(object, key, { value, enumerable: true, writable: true, configurable: true });
  };
  function fields(base, server, local, excluded = []) {
    const result = {};
    for (const key of keys(server, local, base)) {
      if (!excluded.includes(key)) put(result, key, choose(own(base, key), own(server, key), own(local, key)));
    }
    return result;
  }
  function records(base, server, local) {
    const result = {};
    for (const key of keys(server, local, base)) {
      const b = own(base, key), s = own(server, key), l = own(local, key);
      if (b !== undefined && (s === undefined || l === undefined)) continue;
      put(result, key, choose(b, s, l));
    }
    return result;
  }
  function taskRows(store) {
    return Object.entries(map(store?.dayPlans)).flatMap(([date, plan]) =>
      (Array.isArray(plan?.tasks) ? plan.tasks : []).map((task) => ({
        date, task, mark: store.entries?.[date]?.tasks?.[task.id]
      })));
  }
  function rowIndex(rows) {
    const result = new Map();
    for (const row of rows) {
      if (!result.has(row.task.id)) result.set(row.task.id, []);
      result.get(row.task.id).push(row);
    }
    return result;
  }
  function matchRows(base, other) {
    const pending = new Set(other);
    const matched = base.map((row) => {
      const match = other.find((candidate) => pending.has(candidate) && candidate.date === row.date);
      pending.delete(match);
      return match;
    });
    const missing = matched.reduce((out, row, i) => row ? out : [...out, i], []);
    // Older recurring tasks may reuse an ID on different dates. Infer only unambiguous moves.
    if (missing.length === 1 && pending.size === 1) {
      matched[missing[0]] = pending.values().next().value;
      pending.clear();
    }
    return { matched, pending: [...pending] };
  }
  function mergeStore(base, server, local, onMove) {
    const plans = {}, entries = {};
    const dateMap = (name, output) => {
      const b = base?.[name], s = server?.[name], l = local?.[name];
      for (const date of keys(b, s, l)) {
        const remote = s?.[date], localDay = l?.[date];
        if (!remote && !localDay) continue;
        const value = fields(b?.[date], remote, localDay, ["tasks"]);
        value.tasks = name === "entries" ? fields(b?.[date]?.tasks, remote?.tasks, localDay?.tasks) : [];
        put(output, date, value);
      }
    };
    dateMap("dayPlans", plans);
    dateMap("entries", entries);
    const b = rowIndex(taskRows(base)), s = rowIndex(taskRows(server)), l = rowIndex(taskRows(local));
    for (const id of new Set([...s.keys(), ...l.keys(), ...b.keys()])) {
      const prior = b.get(id) || [], remote = s.get(id) || [], own = l.get(id) || [];
      const rs = matchRows(prior, remote), ls = matchRows(prior, own);
      // Remove stored marks for every managed occurrence before assigning them to the winning date.
      for (const row of [...prior, ...remote, ...own]) if (entries[row.date]) delete entries[row.date].tasks[id];
      const add = (before, left, right) => {
        if (before && (!left || !right)) return; // A confirmed occurrence removed on either side stays deleted.
        const date = choose(before?.date, left?.date, right?.date);
        const task = fields(before?.task, left?.task, right?.task);
        plans[date] ||= { tasks: [] };
        plans[date].tasks.push(task);
        const mark = choose(before?.mark, left?.mark, right?.mark);
        if (mark !== undefined) {
          entries[date] ||= { tasks: {} };
          put(entries[date].tasks, id, mark);
        }
        if (before && date !== before.date && task.habitId) onMove?.(task.habitId, before, left, right, date);
      };
      prior.forEach((row, i) => add(row, rs.matched[i], ls.matched[i]));
      for (const row of rs.pending) add(undefined, row, ls.pending.find((other) => other.date === row.date));
      for (const row of ls.pending) if (!rs.pending.some((other) => other.date === row.date)) add(undefined, undefined, row);
    }
    // Keep source order for untimed tasks and append independent additions in their original order.
    for (const [date, plan] of Object.entries(plans)) {
      const order = new Map();
      for (const task of [...(server?.dayPlans?.[date]?.tasks || []), ...(local?.dayPlans?.[date]?.tasks || [])]) {
        if (!order.has(task.id)) order.set(task.id, order.size);
      }
      plan.tasks.sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity));
    }
    const result = fields(base, server, local, ["dayPlans", "entries"]);
    return { ...result, dayPlans: plans, entries };
  }
  function mergeCalendarData(base, server, local, onMove) {
    const result = {};
    for (const id of keys(base, server, local)) {
      const b = own(base, id), s = own(server, id), l = own(local, id);
      if (b && (!s || !l)) continue;
      put(result, id, mergeStore(b, s, l, onMove));
    }
    return result;
  }
  const recordKeys = ["habitsV2", "habitMarksV2", "restV2"];
  function overlappingRestIds(periods) {
    const active = Object.values(map(periods)).filter((p) => p && !p.cancelled)
      .sort((a, b) => a.start.localeCompare(b.start));
    const conflicts = new Set();
    let latest;
    for (const period of active) {
      if (latest && latest.end >= period.start) {
        conflicts.add(latest.id);
        conflicts.add(period.id);
      }
      if (!latest || latest.end < period.end) latest = period;
    }
    return [...conflicts];
  }

  function restConflictIds(base, server, local, merged) {
    const conflicts = new Set(overlappingRestIds(merged?.restV2));
    const shape = (p) => p && [p.start, p.end, Boolean(p.cancelled)];
    for (const id of keys(base?.restV2, server?.restV2, local?.restV2)) {
      const b = shape(own(base?.restV2, id)), s = shape(own(server?.restV2, id)), l = shape(own(local?.restV2, id));
      if (!equal(b, s) && !equal(b, l) && !equal(s, l)) conflicts.add(id);
    }
    return [...conflicts];
  }

  function resolveRestPeriods(merged, ids, preferred) {
    const result = { ...merged };
    for (const id of ids) {
      delete result[id];
      put(result, id, own(preferred, id));
    }
    return overlappingRestIds(result).length ? null : result;
  }
  function preserveConcurrentHabitHistory(result, base, server, local) {
    const ruleAt = (habit, day) => habit?.versions?.findLast((rule) => rule.from <= day);
    const marksByHabit = new Map();
    for (const [key, mark] of Object.entries(result.habitMarksV2)) {
      if (!mark?.habitId || !mark.date) continue;
      if (!marksByHabit.has(mark.habitId)) marksByHabit.set(mark.habitId, []);
      marksByHabit.get(mark.habitId).push([key, mark]);
    }
    for (const [id, merged] of Object.entries(result.habitsV2 || {})) {
      const before = base.habitsV2?.[id];
      if (!before?.versions || !merged.versions) continue;
      const deferred = new Map();
      for (const [key, mark] of marksByHabit.get(id) || []) {
        const origin = equal(mark, server.habitMarksV2?.[key]) ? server : local;
        const expected = ruleAt(origin.habitsV2?.[id], mark.date);
        const actual = ruleAt(merged, mark.date);
        if (expected && actual && !equal(expected, actual) && equal(expected, ruleAt(before, mark.date)) &&
          mark.date > (deferred.get(actual.from) || "")) deferred.set(actual.from, mark.date);
      }
      if (!deferred.size) continue;
      const existing = new Set(merged.versions.map(({ from }) => from));
      const versions = merged.versions.flatMap((rule) => {
        const date = deferred.get(rule.from);
        if (!date) return [rule];
        const nextDay = new Date(date + "T00:00:00Z");
        nextDay.setUTCDate(nextDay.getUTCDate() + 1);
        const after = nextDay.toISOString().slice(0, 10);
        const prior = before.versions.find(({ from }) => from === rule.from);
        return [...(prior ? [prior] : []), ...(existing.has(after) ? [] : [{ ...rule, from: after }])];
      }).sort((a, b) => a.from.localeCompare(b.from));
      put(result.habitsV2, id, { ...merged, versions });
    }
  }
  function merge(base = {}, server = {}, local = {}) {
    const result = {};
    const moves = [];
    for (const key of keys(base, server, local)) {
      if (key === "calendarData") put(result, key, mergeCalendarData(base[key], server[key], local[key],
        (...move) => moves.push(move)));
      else if (recordKeys.includes(key)) put(result, key, records(base[key], server[key], local[key]));
      else if (key === "dayPlans") put(result, key, mergeStore({ dayPlans: base[key] }, { dayPlans: server[key] }, { dayPlans: local[key] }).dayPlans);
      else put(result, key, choose(own(base, key), own(server, key), own(local, key)));
    }
    if (result.habitMarksV2 && result.habitsV2) preserveConcurrentHabitHistory(result, base, server, local);
    for (const [id, before, left, right, date] of moves) {
      const ruleAt = (day) => result.habitsV2?.[id]?.versions?.findLast((rule) => rule.from <= day);
      if ([ruleAt(before.date), ruleAt(date)].some((rule) => rule?.unit && rule.unit !== "fact")) continue;
      const read = (state, row) => state.habitMarksV2?.[`${id}:${row.date}`];
      const b = read(base, before), s = read(server, left), l = read(local, right);
      if (!b && !s && !l) continue;
      const sourceMark = (mark, row) => mark?.value ?? (row.date !== before.date ? b?.value : undefined);
      const serverValue = sourceMark(s, left), localValue = sourceMark(l, right);
      const value = choose(b?.value, serverValue, localValue);
      if (value === undefined) continue;
      result.habitMarksV2 ||= {};
      const destination = `${id}:${date}`;
      const sourceDate = before.date;
      const sourceKey = `${id}:${sourceDate}`;
      const stayed = left.date === sourceDate ? server : right.date === sourceDate ? local : null;
      const stationaryDestination = stayed?.habitMarksV2?.[destination];
      // An existing destination measurement is data, not a task completion to replay.
      if (stationaryDestination) {
        put(result.habitMarksV2, destination, stationaryDestination);
        const preservedSource = stayed.habitMarksV2?.[sourceKey];
        const movedSource = (stayed === server ? local : server).habitMarksV2?.[sourceKey];
        if (preservedSource) put(result.habitMarksV2, sourceKey, movedSource?.skipSchedule
          ? { ...preservedSource, skipSchedule: true } : preservedSource);
        continue;
      }
      if (result.habitMarksV2[destination]) continue;
      const updatedAt = (value === serverValue ? s?.updatedAt : l?.updatedAt) || b?.updatedAt;
      put(result.habitMarksV2, destination, { ...result.habitMarksV2[destination], habitId: id, date, value, updatedAt });
      const sourceReset = left.date === sourceDate ? local.habitMarksV2?.[sourceKey] : server.habitMarksV2?.[sourceKey];
      if (sourceReset?.value === 0 && !Object.values(result.calendarData || {}).some(
        (store) => store.dayPlans?.[sourceDate]?.tasks.some((task) => task.habitId === id))) {
        put(result.habitMarksV2, sourceKey, sourceReset);
      }
    }
    return result;
  }
  function mergeTab(base, disk, draft) {
    const snapshot = ({ localSync, cloudRevision, cloudUpdatedAt, ...progress }) => progress;
    const merged = merge(snapshot(base), snapshot(disk), snapshot(draft));
    merged.cloudRevision = disk.cloudRevision;
    merged.cloudUpdatedAt = disk.cloudUpdatedAt;
    if (disk.localSync) merged.localSync = disk.localSync;
    const prefs = reminderConflicts(base, disk, draft);
    const cosmetic = cosmeticOverrides(base, disk, draft);
    if (cosmetic.length) merged.localSync = { ...merged.localSync,
      cosmeticNotice: [...new Set([...(merged.localSync?.cosmeticNotice || []), ...cosmetic])] };
    const reminderConflict = prefs.length ? { kind: "reminders", revision: disk.cloudRevision || 0,
      sharedTab: true, keys: prefs, remote: reminderValues(disk), local: reminderValues(draft) } : null;
    if (reminderConflict) resolveReminderValues(merged, prefs, reminderConflict.local);
    const ids = restConflictIds(base, disk, draft, merged);
    if (ids.length) {
      merged.restV2 = draft.restV2 || {};
      if (!disk.localSync?.conflict) merged.localSync = { ...disk.localSync, pending: true,
        conflict: { kind: "rest", revision: disk.cloudRevision || 0, baseline: base.restV2 || {},
          remote: disk.restV2 || {}, local: draft.restV2 || {}, proposed: records(base.restV2, disk.restV2, draft.restV2), ids, sharedTab: true,
          ...(reminderConflict ? { reminderConflict } : {}) } };
    } else if (reminderConflict && !disk.localSync?.conflict) {
      merged.localSync = { ...merged.localSync, pending: true, conflict: reminderConflict };
    } else if (reminderConflict && disk.localSync.conflict.kind === "rest") {
      merged.localSync = { ...merged.localSync, conflict: { ...disk.localSync.conflict, reminderConflict } };
    } else if (reminderConflict && disk.localSync.conflict.kind === "reminders") {
      const before = disk.localSync.conflict;
      merged.localSync = { ...merged.localSync, conflict: { ...before,
        keys: [...new Set([...before.keys, ...prefs])], remote: { ...reminderConflict.remote, ...before.remote } } };
    }
    return merged;
  }
  globalThis.CrestProgressSync = { merge, equal, mergeTab, overlappingRestIds, restConflictIds, resolveRestPeriods,
    reminderValues, reminderConflicts, cosmeticOverrides, resolveReminderValues };
})();
