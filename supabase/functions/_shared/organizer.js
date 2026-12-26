(function () {
  const weights = [35, 30, 20, 15];
  const kpiMethodVersion = "crest-kpi-v2";
  const dayMs = 86400000;
  const ordinal = (key) => Date.parse(key + "T00:00:00Z") / dayMs;
  const dateKey = (day) => new Date(day * dayMs).toISOString().slice(0, 10);
  const shift = (key, days) => dateKey(ordinal(key) + days);
  const weekday = (key) => ((ordinal(key) + 3) % 7 + 7) % 7;

  function weighted(values) {
    let total = 0;
    let weight = 0;
    values.forEach((value, index) => {
      if (!Number.isFinite(value)) return;
      total += value * weights[index];
      weight += weights[index];
    });
    return weight ? total / weight : null;
  }

  function ratio(done, total) {
    return total > 0 ? Math.min(100, 100 * done / total) : null;
  }

  function stability(values) {
    const available = values.filter(Number.isFinite);
    if (available.length < 2) return null;
    const mean = available.reduce((sum, value) => sum + value, 0) / available.length;
    const deviation = Math.sqrt(available.reduce((sum, value) => sum + (value - mean) ** 2, 0) / available.length);
    return mean * (1 - deviation / 100);
  }

  function habitRule(habit, key) {
    return habit.versions.findLast((version) => version.from <= key) || null;
  }

  function due(rule, key) {
    if (!rule) return false;
    if (rule.frequency === "daily") return true;
    if (rule.frequency === "weekdays") return rule.days.includes(weekday(key));
    if (rule.frequency === "interval") return (ordinal(key) - ordinal(rule.from)) % rule.every === 0;
    return false;
  }

  function autoDue(rule, key) {
    if (due(rule, key)) return true;
    if (rule?.frequency === "weekly") return weekday(key) < rule.every;
    if (rule?.frequency === "monthly") return Number(key.slice(-2)) <= rule.every;
    return false;
  }

  function habitCycle(rule, key) {
    if (rule?.frequency === "weekly") {
      const start = shift(key, -weekday(key));
      return { start, end: shift(start, 6), days: 7 };
    }
    if (rule?.frequency === "monthly") {
      const start = key.slice(0, 7) + "-01";
      const date = new Date(start + "T00:00:00Z");
      const days = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
      return { start, end: shift(start, days - 1), days };
    }
    return null;
  }

  function habitTotals(habit, keys, valueFor, periodLength = keys.length, current = "9999-12-31") {
    const buckets = new Map();
    const units = new Map();
    const selected = new Set(keys);
    for (const key of keys) {
      if (habit.archivedAt && key >= habit.archivedAt) continue;
      const rule = habitRule(habit, key);
      if (!rule) continue;
      const unit = rule.unit || "fact";
      const cycle = habitCycle(rule, key);
      if (cycle && periodLength < cycle.days && periodLength < (cycle.days === 7 ? 7 : 28)) continue;
      const value = key <= current ? (valueFor(habit, key) || 0) : 0;
      if (!cycle && key > current) continue;
      const bucketKey = `${cycle?.start || key}:${cycle?.days || 1}:${unit}`;
      const bucket = buckets.get(bucketKey) || { unit, cycle, actual: 0, target: 0 };
      bucket.actual += value;
      if (cycle) bucket.target += rule.amount * rule.every / cycle.days;
      else if (due(rule, key)) bucket.target += rule.amount;
      buckets.set(bucketKey, bucket);
    }
    let provisional = false;
    for (const bucket of buckets.values()) {
      const totals = units.get(bucket.unit) || { unit: bucket.unit, actual: 0, target: 0, scoredTarget: 0, credited: 0 };
      const target = Math.ceil(bucket.target - 1e-9);
      totals.actual += bucket.actual;
      totals.target += target;
      const cycle = bucket.cycle;
      const start = cycle && (cycle.start < habit.versions[0].from ? habit.versions[0].from : cycle.start);
      const end = cycle && (habit.archivedAt && habit.archivedAt <= cycle.end ? shift(habit.archivedAt, -1) : cycle.end);
      if (!cycle || (end < current && periodKeys(start, end).every((key) => selected.has(key)))) {
        totals.scoredTarget += target;
        totals.credited += Math.min(bucket.actual, target);
      } else if (target) provisional = true;
      units.set(bucket.unit, totals);
    }
    const parts = [...units.values()].filter(({actual, target}) => actual || target);
    const [part] = parts;
    const summary = parts.length > 1 ? { actual: null, target: null, score: null }
      : { actual: part?.actual || 0, target: part?.target || 0, score: ratio(part?.credited, part?.scoredTarget) };
    if (provisional) summary.provisional = true;
    if (parts.length > 1 || (part && part.unit !== "fact")) {
      summary.units = parts.map(({ unit, actual, target }) => ({ unit, actual, target }));
    }
    return summary;
  }

  function periodKeys(start, end) {
    const keys = [];
    for (let day = ordinal(start), last = ordinal(end); day <= last; day++) keys.push(dateKey(day));
    return keys;
  }

  function disciplineStreak(current, lower, habits, tasksFor, valueFor, restFor) {
    const activeRule = (habit, key) => habit.archivedAt && key >= habit.archivedAt ? null : habitRule(habit, key);
    function missedClosedCycle(end) {
      const month = habitCycle({ frequency: "monthly" }, end);
      const week = habitCycle({ frequency: "weekly" }, end);
      for (const [frequency, cycle] of [["weekly", week], ["monthly", month]]) {
        if (cycle.end !== end) continue;
        const dates = periodKeys(cycle.start, end);
        for (const habit of habits) {
          let weightedTarget = 0;
          let completions = 0;
          for (const date of dates) {
            const rule = activeRule(habit, date);
            if (rule?.frequency !== frequency) continue;
            // Versioned rules contribute only on the days for which they were in effect.
            weightedTarget += rule.every;
            if (valueFor(habit, date) >= rule.amount) completions++;
          }
          if (completions < Math.ceil(weightedTarget / cycle.days)) return true;
        }
      }
      return false;
    }

    let count = 0;
    for (let key = current; key >= lower; key = shift(key, -1)) {
      // Today can earn a day immediately, but cannot break a streak before midnight.
      if (key !== current && missedClosedCycle(key)) break;
      const required = habits.flatMap((habit) => {
        const rule = activeRule(habit, key);
        return due(rule, key) ? [{ habit, rule }] : [];
      });
      const resting = restFor(key);
      const tasks = resting ? [] : tasksFor(key);
      if (resting && !required.length) continue;
      const hasWork = tasks.length || required.length;
      if (hasWork && tasks.every(({ done }) => done) &&
          required.every(({ habit, rule }) => valueFor(habit, key) >= rule.amount)) count++;
      else if (key !== current) break;
    }
    return count;
  }

  function timeDistribution(keys, rowsFor, intervalFor, current = keys.at(-1)) {
    const minutes = keys.length * 1440;
    if (!minutes) return [];
    const first = ordinal(keys[0]);
    const elapsedMinutes = Math.min(minutes, (ordinal(current) - first + 1) * 1440);
    const blocks = [];
    for (const key of [shift(keys[0], -1), ...keys]) {
      if (key > current) break;
      const offset = (ordinal(key) - first) * 1440;
      for (const row of rowsFor(key)) {
        const interval = row.done && intervalFor(row.task);
        if (!interval) continue;
        const start = Math.max(0, offset + interval.start);
        const end = Math.min(elapsedMinutes, offset + interval.end);
        if (start < end) blocks.push({ start, end, type: row.task.type });
      }
    }
    blocks.sort((a, b) => a.start - b.start);
    const totals = new Map();
    let cursor = 0;
    for (const block of blocks) {
      const start = Math.max(cursor, block.start);
      if (start >= block.end) continue;
      totals.set(block.type, (totals.get(block.type) || 0) + block.end - start);
      cursor = block.end;
    }
    totals.set(null, minutes - Array.from(totals.values()).reduce((a, b) => a + b, 0));
    return Array.from(totals, ([type, minutes]) => ({ type, minutes }));
  }

  function interval(task) {
    let start = task.startTime;
    let end = task.endTime;
    if (!Object.hasOwn(task, "startTime") && !Object.hasOwn(task, "endTime")) {
      const match = String(task.meta || "").match(/(?:^|\s)([01]?\d|2[0-3]):([0-5]\d)\s*[-–—]\s*([01]?\d|2[0-3]):([0-5]\d)(?!\d)/);
      if (match) {
        start = match[1].padStart(2, "0") + ":" + match[2];
        end = match[3].padStart(2, "0") + ":" + match[4];
      }
    }
    const time = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!time.test(start) || !time.test(end) || start === end) return null;
    const minutes = (clock) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
    const from = minutes(start), to = minutes(end);
    return { start: from, end: to + (to < from ? 1440 : 0) };
  }

  function scheduleRowCounts(row, rule, key, current) {
    const cycle = row.task.automaticHabit && habitCycle(rule, key);
    return row.done || !cycle || cycle.end < current;
  }

  function compareKpi(current, base) {
    if (!Number.isFinite(current) || !Number.isFinite(base)) return null;
    const absolute = current - base;
    return { absolute, relative: base > 0 ? 100 * absolute / base : null };
  }

  function analyze(keys, current, rowsFor, habits, valueFor, restFor) {
    const elapsed = keys.filter((key) => key <= current);
    const readHabits = (dates, length) => habits.map((habit) => ({
      name: habit.name,
      ...habitTotals(habit, dates, valueFor, length, current)
    })).filter((item) => item.target > 0 || item.actual > 0 || item.units?.length);
    const activeHabits = new Map(habits.map((habit) => [habit.id, habit]));
    const baseFor = (dates, length = dates.length, habitDates = dates) => {
      const rows = dates.filter((key) => !restFor(key)).flatMap((key) => rowsFor(key).filter(({ task, done }) => {
        const habit = activeHabits.get(task.habitId);
        return scheduleRowCounts({ task, done }, habit && habitRule(habit, key), key, current);
      }));
      const challenge = rows.filter(({ task }) => task.challenge);
      const done = rows.filter((row) => row.done).length;
      const progress = readHabits(habitDates, length);
      const scored = progress.filter((item) => Number.isFinite(item.score));
      const average = scored.length ? scored.reduce((sum, item) => sum + item.score, 0) / scored.length : null;
      return { values: [ratio(done, rows.length), ratio(challenge.filter((row) => row.done).length, challenge.length), average],
        done, total: rows.length, habits: progress };
    };
    const base = baseFor(elapsed, keys.length, keys);
    const daily = (key) => key > current || restFor(key) ? null : weighted(baseFor([key]).values);
    const series = keys.map(daily);
    const stabilitySeries = keys.length === 1 && elapsed.length
      ? periodKeys(shift(elapsed[0], -6), elapsed[0]).map(daily) : series;
    const rests = elapsed.map(restFor).filter(Boolean);
    const hasMainComponent = base.values.some(Number.isFinite);
    return { ...base, series, kpiMethodVersion,
      kpi: !hasMainComponent || (keys.length === 1 && restFor(keys[0]))
        ? null : weighted([...base.values, stability(stabilitySeries)]),
      time: timeDistribution(keys, rowsFor, interval, current),
      restDays: rests.length, elapsed: elapsed.length, restPeriods: new Set(rests.map(({ id }) => id)).size };
  }

  globalThis.CrestOrganizer = { shift, weekday, weighted, ratio, stability, habitRule, due, autoDue, habitTotals, disciplineStreak,
    periodKeys, timeDistribution, interval, analyze, scheduleRowCounts, compareKpi, kpiMethodVersion };
})();
