export const auditClock = "2026-12-31T12:00:00+03:00";
export const auditDay = "2026-12-06";
export const auditRestDay = "2026-12-07";

const dates = Array.from({ length: 31 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);
const timestamp = "2026-12-01T08:00:00.000Z";
const restStamp = "2026-12-07T04:00:00.000Z";
const minutes = (clock) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
const clock = (value) => `${String(Math.floor(value / 60) % 24).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;

export function makeAuditProgress(theme = "light") {
  const taskTypes = [
    { id: "sleep", name: "Сон", color: "#6186b9" }, { id: "study", name: "Учёба", color: "#852c47" },
    { id: "work", name: "Работа", color: "#55946e", system: true },
    { id: "personal", name: "Личное", color: "#a78026", system: true },
    { id: "sport", name: "Спорт", color: "#8e97a5", system: true },
    { id: "break", name: "Отдых", color: "#aeb5bf" }
  ];
  const agenda = [
    ["Подъём", "08:00", "08:15", "personal"], ["Холодный душ", "08:15", "08:30", "habit"],
    ["Изучение C#", "09:00", "10:30", "study"], ["Перерыв", "10:30", "10:45", "break"],
    ["Английский язык", "11:00", "12:00", "study"], ["Обед", "12:00", "13:00", "personal"],
    ["Работа над проектом", "13:00", "14:00", "work"], ["Свободное время", "14:00", "15:00", "break"],
    ["Подготовка к экзамену", "15:00", "16:00", "study"], ["Прогулка", "16:00", "17:00", "personal"],
    ["Спорт", "18:00", "19:00", "sport"], ["Чтение", "20:00", "20:30", "personal"], ["Сон", "23:30", "08:00", "sleep"]
  ];
  const names = [["cold", "Холодный душ", 26, 31], ["english", "Английский язык", 21, 31],
    ["training", "Спорт", 10, 12], ["reading", "Чтение", 18, 31]];
  const dayPlans = Object.fromEntries(dates.map((date) => [date, { tasks: [], updatedAt: timestamp }]));
  const entries = Object.fromEntries(dates.map((date) => [date, { tasks: {}, updatedAt: timestamp }]));
  const habitsV2 = {}, habitMarksV2 = {};
  const push = (date, title, type, startTime, endTime, done, extra = {}) => {
    const tasks = dayPlans[date].tasks;
    const id = `qa-${date.slice(-2)}-${tasks.length + 1}`;
    tasks.push({ id, title, type, startTime, endTime, meta: "", createdAt: timestamp, ...extra });
    if (done) entries[date].tasks[id] = true;
  };
  for (const [id, name, actual, target] of names) {
    habitsV2[id] = { id, name, versions: [{
      from: dates[0], days: [], every: target === 31 ? 1 : target,
      frequency: target === 31 ? "daily" : "monthly", unit: "fact", amount: 1, mode: "manual"
    }] };
    const pinned = id === "cold" ? [auditDay, auditRestDay] : [];
    const choices = dates.filter((date) => !pinned.includes(date) && (id !== "training" || date !== auditRestDay)).sort((a, b) => {
      const order = (date) => (Number(date.slice(-2)) * (id === "english" ? 11 : 13)) % 31;
      return order(a) - order(b);
    }).slice(0, actual - pinned.length);
    for (const date of [...pinned, ...choices]) {
      habitMarksV2[`${id}:${date}`] = { habitId: id, date, value: 1, updatedAt: timestamp };
    }
  }
  agenda.forEach(([title, start, end, type], i) => push(auditDay, title, type, start, end, i < 2, {
    challenge: i === 2, ...(i === 1 ? { habitId: "cold" } : {})
  }));
  push(auditRestDay, "Холодный душ", "habit", "08:00", "08:10", true, { createdAt: restStamp, habitId: "cold" });
  push(auditRestDay, "Тренировка", "habit", "10:00", "11:00", false, { createdAt: restStamp, habitId: "training" });

  // Timed, completed records produce the reference distribution through the real analytics.
  const remaining = [248 * 60, 80 * 60, 96 * 60, 60 * 60 - 15, 24 * 60];
  const history = dates.filter((date) => date !== auditDay && date !== auditRestDay);
  history.forEach((date, i) => {
    let start = 0;
    taskTypes.slice(0, 5).forEach(({ id, name }, j) => {
      const duration = Math.floor(remaining[j] / (history.length - i));
      push(date, name, id, clock(start), clock(start + duration), true);
      remaining[j] -= duration;
      start += duration;
    });
  });
  const regular = dates.filter((date) => date < auditRestDay || date > "2026-12-21");
  let done = regular.reduce((sum, date) => sum + Object.keys(entries[date].tasks).length, 0);
  let total = regular.reduce((sum, date) => sum + dayPlans[date].tasks.length, 0);
  const fillers = regular.filter((date) => date !== auditDay);
  for (let i = 0; total < 151; i++, total++) {
    const completed = done < 124 && (i % 5 !== 0 || 151 - total <= 124 - done);
    push(fillers[i % fillers.length], "Работа над проектом", "work", "", "", completed);
    if (completed) done++;
  }
  // Match the reference KPI through task inputs, not by altering the calculator.
  let completedChallenges = 18, missedChallenges = 4;
  for (const date of fillers) for (const task of dayPlans[date].tasks.filter(({ startTime }) => !startTime)) {
    task.challenge = entries[date].tasks[task.id] ? completedChallenges-- > 0 : missedChallenges-- > 0;
  }
  return { profileName: "Crest QA", theme, accent: "blue", reminderTimezone: "Europe/Moscow",
    useStarterTemplate: false, calendarData: { tasks: { dayPlans, entries } },
    taskTypes, habitsV2, habitMarksV2,
    restV2: { rest: { id: "rest", start: auditRestDay, end: "2026-12-21", updatedAt: restStamp } } };
}

export function makeAuditSettings() {
  return {
    crest_read_settings: { api_enabled: true, mcp_enabled: true, backup_enabled: true, backup_frequency: "daily" },
    crest_security_log: [
      { action: "login", created_at: "2026-12-06T08:24:00Z", device: "iPhone" },
      { action: "passkey_login", created_at: "2026-12-06T06:15:00Z", device: "Windows" },
      { action: "user_updated_password", created_at: "2026-12-05T15:30:00Z", device: "Windows" }
    ],
    crest_list_devices: [
      { id: "phone", label: "iPhone", browser: "iPhone Safari/", current_device: true },
      { id: "laptop", label: "Ноутбук", browser: "Windows Chrome/", last_active: "2026-12-06T07:24:00Z" },
      { id: "tablet", label: "Планшет", browser: "Android Chrome/", last_active: "2026-12-05T15:42:00Z" }
    ],
    crest_list_backups_with_size: [
      { id: "daily-2", kind: "daily", created_at: "2026-12-06T00:00:00Z", size_bytes: 2516582 },
      { id: "daily-1", kind: "daily", created_at: "2026-12-05T00:00:00Z", size_bytes: 2411725 },
      { id: "manual", kind: "manual", created_at: "2026-12-04T16:45:00Z", size_bytes: 2411725 }
    ],
    crest_agent_settings: { agents: [{ id: "agent-1", name: "Codex", transport: "mcp", mode: "confirm", scopes: ["schedule.read", "task.create"] }], proposals: [], log: [
      { name: "Codex", action: "task.create", outcome: "applied", created_at: "2026-12-06T07:30:00Z" },
      { name: "Codex", action: "task.move", outcome: "applied", created_at: "2026-12-06T07:28:00Z" },
      { name: "Codex", action: "analytics.read", outcome: "read", created_at: "2026-12-06T06:15:00Z" }
    ] }
  };
}
