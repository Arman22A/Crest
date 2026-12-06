(function () {
  const map = (value) => value && typeof value === "object" ? value : {};
  const keys = (...values) => [...new Set(values.flatMap((value) => Object.keys(map(value))))];
  const own = (value, key) => Object.hasOwn(map(value), key) ? value[key] : undefined;
  const equal = (a, b) => a === b || (a != null && b != null && typeof a === "object" &&
    typeof b === "object" && Array.isArray(a) === Array.isArray(b) &&
    Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every((key) => Object.hasOwn(b, key) && equal(a[key], b[key])));
  const stamp = (value) => Date.parse(value || "") || 0;
  const preferLocal = (server, local) => stamp(local) > stamp(server);
  const choose = (base, server, local, newerLocal) => equal(local, base) ? server
    : equal(server, base) || equal(server, local) || newerLocal ? local : server;
  const put = (object, key, value) => {
    if (value !== undefined) Object.defineProperty(object, key, { value, enumerable: true, writable: true, configurable: true });
  };
  function fields(base, server, local, newerLocal, excluded = []) {
    const result = {};
    for (const key of keys(server, local, base)) {
      if (!excluded.includes(key)) put(result, key, choose(own(base, key), own(server, key), own(local, key), newerLocal));
    }
    return result;
  }
  function records(base, server, local) {
    const result = {};
    for (const key of keys(server, local, base)) {
      const b = own(base, key), s = own(server, key), l = own(local, key);
      if (b !== undefined && (s === undefined || l === undefined)) continue;
      put(result, key, choose(b, s, l, preferLocal(s?.updatedAt, l?.updatedAt)));
    }
    return result;
  }
  function taskRows(store) {
    return Object.entries(map(store?.dayPlans)).flatMap(([date, plan]) =>
      (Array.isArray(plan?.tasks) ? plan.tasks : []).map((task) => ({
        date, task, time: task.updatedAt || plan.updatedAt, mark: store.entries?.[date]?.tasks?.[task.id],
        markTime: store.entries?.[date]?.updatedAt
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
        const latestLocal = preferLocal(remote?.updatedAt, localDay?.updatedAt);
        const value = fields(b?.[date], remote, localDay, latestLocal, ["tasks", "updatedAt"]);
        put(value, "updatedAt", latestLocal ? localDay?.updatedAt : remote?.updatedAt || localDay?.updatedAt);
        value.tasks = name === "entries" ? fields(b?.[date]?.tasks, remote?.tasks, localDay?.tasks, latestLocal) : [];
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
        const localWins = preferLocal(left?.time, right?.time);
        const date = choose(before?.date, left?.date, right?.date, localWins);
        const task = fields(before?.task, left?.task, right?.task, localWins, ["updatedAt"]);
        put(task, "updatedAt", localWins ? right?.task.updatedAt : left?.task.updatedAt || right?.task.updatedAt);
        plans[date] ||= { tasks: [] };
        plans[date].tasks.push(task);
        const mark = choose(before?.mark, left?.mark, right?.mark, preferLocal(left?.markTime, right?.markTime));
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
    const result = fields(base, server, local, preferLocal(server?.updatedAt, local?.updatedAt), ["dayPlans", "entries", "updatedAt"]);
    put(result, "updatedAt", preferLocal(server?.updatedAt, local?.updatedAt) ? local?.updatedAt : server?.updatedAt || local?.updatedAt);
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
  const sectionTimes = {
    goals: "goalsUpdatedAt", profileName: "profileUpdatedAt", profilePhoto: "profileUpdatedAt",
    profilePhotoVersion: "profileUpdatedAt", theme: "themeUpdatedAt", accent: "accentUpdatedAt", haptics: "hapticsUpdatedAt",
    calendars: "calendarsUpdatedAt", taskTypes: "taskTypesUpdatedAt", activeCalendarId: "activeCalendarUpdatedAt",
    contentStudio: "contentStudioUpdatedAt", reminderMorning: "reminderUpdatedAt", reminderEvening: "reminderUpdatedAt",
    reminderTimezone: "reminderUpdatedAt", notificationPrivacy: "reminderUpdatedAt"
  };
  function merge(base = {}, server = {}, local = {}) {
    const result = {};
    const moves = [];
    for (const key of keys(base, server, local)) {
      const clock = own(sectionTimes, key) || "localUpdatedAt";
      if (key === "calendarData") put(result, key, mergeCalendarData(base[key], server[key], local[key],
        (...move) => moves.push(move)));
      else if (recordKeys.includes(key)) put(result, key, records(base[key], server[key], local[key]));
      else if (key === "dayPlans") put(result, key, mergeStore({ dayPlans: base[key] }, { dayPlans: server[key] }, { dayPlans: local[key] }).dayPlans);
      else put(result, key, choose(own(base, key), own(server, key), own(local, key), preferLocal(server[clock], local[clock])));
    }
    for (const [id, before, left, right, date] of moves) {
      const read = (state, row) => state.habitMarksV2?.[`${id}:${row.date}`];
      const b = read(base, before), s = read(server, left), l = read(local, right);
      if (!b && !s && !l) continue;
      const newerLocal = preferLocal(s?.updatedAt, l?.updatedAt);
      const value = choose(b?.value, s?.value ?? (left.date !== before.date ? b?.value : undefined),
        l?.value ?? (right.date !== before.date ? b?.value : undefined), newerLocal);
      if (value === undefined) continue;
      result.habitMarksV2 ||= {};
      const destination = `${id}:${date}`;
      const updatedAt = (newerLocal ? l?.updatedAt : s?.updatedAt) || b?.updatedAt;
      put(result.habitMarksV2, destination, { ...result.habitMarksV2[destination], habitId: id, date, value, updatedAt });
      const sourceDate = before.date;
      const sourceKey = `${id}:${sourceDate}`;
      const sourceReset = left.date === sourceDate ? local.habitMarksV2?.[sourceKey] : server.habitMarksV2?.[sourceKey];
      if (sourceReset?.value === 0 && !Object.values(result.calendarData || {}).some(
        (store) => store.dayPlans?.[sourceDate]?.tasks.some((task) => task.habitId === id))) {
        put(result.habitMarksV2, sourceKey, sourceReset);
      }
    }
    return result;
  }
  globalThis.CrestProgressSync = { merge, equal };
})();
