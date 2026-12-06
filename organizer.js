(function () {
  const weights = [35, 30, 20, 15];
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

  function habitTotals(habit, keys, valueFor, periodLength = keys.length) {
    const buckets = new Map();
    for (const key of keys) {
      const rule = habitRule(habit, key);
      if (!rule) continue;
      let cycle = key;
      let target = rule.amount;
      if (rule.frequency === "weekly") {
        cycle = shift(key, -weekday(key));
        target *= rule.every;
      } else if (rule.frequency === "monthly") {
        cycle = key.slice(0, 7);
        target *= rule.every;
      } else if (!due(rule, key)) {
        continue;
      }
      const bucketKey = rule.from + ":" + cycle;
      const month = cycle.length === 7 ? Date.parse(cycle + "-01T00:00:00Z") : null;
      const cycleDays = rule.frequency === "weekly" ? 7 : month === null ? 1 :
        new Date(Date.UTC(new Date(month).getUTCFullYear(), new Date(month).getUTCMonth() + 1, 0)).getUTCDate();
      const bucket = buckets.get(bucketKey) || { actual: 0, target, days: 0, frequency: rule.frequency, cycleDays };
      bucket.actual += valueFor(habit, key);
      bucket.days++;
      buckets.set(bucketKey, bucket);
    }
    let actual = 0;
    let target = 0;
    let credited = 0;
    for (const bucket of buckets.values()) {
      if (bucket.frequency === "weekly" && periodLength < 7) continue;
      if (bucket.frequency === "monthly" && periodLength < 28) continue;
      actual += bucket.actual;
      const expected = Math.min(bucket.target, Math.ceil(bucket.target * bucket.days / bucket.cycleDays));
      target += expected;
      credited += Math.min(bucket.actual, expected);
    }
    return { actual, target, score: ratio(credited, target) };
  }

  function periodKeys(start, end) {
    const keys = [];
    for (let day = ordinal(start), last = ordinal(end); day <= last; day++) keys.push(dateKey(day));
    return keys;
  }

  function timeDistribution(keys, rowsFor, intervalFor) {
    const minutes = keys.length * 1440;
    if (!minutes) return [];
    const first = ordinal(keys[0]);
    const blocks = [];
    for (const key of [shift(keys[0], -1), ...keys]) {
      const offset = (ordinal(key) - first) * 1440;
      for (const row of rowsFor(key)) {
        const interval = row.done && intervalFor(row.task);
        if (!interval) continue;
        const start = Math.max(0, offset + interval.start);
        const end = Math.min(minutes, offset + interval.end);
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

  globalThis.CrestOrganizer = { shift, weekday, weighted, ratio, stability, habitRule, due, autoDue, habitTotals, periodKeys, timeDistribution };
})();
