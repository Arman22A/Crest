(function () {
  "use strict";

  const icons = {
    palette: '<path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-3.7 1.8 1.8 0 0 1 1-3.3h3a3 3 0 0 0 3-3c0-4.4-4-8-9-8Z"/><path d="M7.5 11h.01M10 7.5h.01m4.5 0h.01M18 10h.01" stroke-width="2.8"/>',
    shield: '<path d="m12 3 8 3v5c0 5-3 8-8 10-5-2-8-5-8-10V6l8-3Z"/><path d="m9 12 2 2 4-5"/>',
    devices: '<rect x="2" y="4" width="15" height="11" rx="2"/><path d="M9 15v4m-3 0h6"/><rect x="16" y="10" width="6" height="10" rx="1"/>',
    phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
    data: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14a8 3 0 0 0 16 0V5M4 12a8 3 0 0 0 16 0"/>',
    plug: '<path d="M9 3v6m6-6v6M6 9h12v3a6 6 0 0 1-12 0V9Zm6 9v3"/>',
    exit: '<path d="M9 4H4v16h5m5-12 4 4-4 4m-5-4h11"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
    moon: '<path d="M13 3a8 8 0 0 0 8 11 9 9 0 1 1-8-11Z"/>',
    monitor: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v4m-4 0h8"/>',
    key: '<circle cx="15.5" cy="7.5" r="4.5"/><path d="m12 11-8 8v2h3v-3h3v-3l3-3"/>',
    scan: '<path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M9 9h.01m6 0h.01M9 15c2 2 4 2 6 0"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/>',
    history: '<path d="M3 5v5h5m-4-2a9 9 0 1 1-.7 7M12 7v5l3 2"/>',
    save: '<path d="M5 3h12l4 4v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 0v6h9V3M7 21v-7h10v7"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
    upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',
    api: '<path d="m8 6-5 6 5 6m8-12 5 6-5 6m-3-14-2 16"/>',
    mcp: '<circle cx="12" cy="5" r="2"/><circle cx="5" cy="18" r="2"/><circle cx="19" cy="18" r="2"/><path d="M12 7v5m-7 4v-4h14v4"/>',
    bot: '<rect x="4" y="7" width="16" height="12" rx="4"/><path d="M12 4v3M8 12h.01m8 0h.01"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    back: '<path d="m15 6-6 6 6 6"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'
  };

  const pages = {
    home: ["Настройки"], appearance: ["Оформление", "home"], security: ["Безопасность", "home"],
    reminders: ["Напоминания", "home"], planner: ["Календари и категории", "data"], account: ["Аккаунт", "security"],
    password: ["Изменить пароль", "security"], passkeys: ["Биометрия", "security"],
    lock: ["Автоматическая блокировка", "security"], securityLog: ["Журнал безопасности", "security"],
    devices: ["Устройства", "home"], device: ["Устройство", "devices"],
    data: ["Данные", "home"], frequency: ["Периодичность", "data"], backups: ["История резервных копий", "data"],
    restore: ["Восстановить данные", "data"], backup: ["Резервная копия", "backups"],
    export: ["Экспорт данных", "data"], import: ["Импорт данных", "data"],
    integrations: ["Интеграции", "home"], api: ["API", "integrations"], mcp: ["MCP", "integrations"],
    agents: ["Подключённые агенты", "integrations"], agent: ["Подключение", "agents"],
    newAgent: ["Создать подключение", "agents"], agentLog: ["Журнал действий", "integrations"]
  };
  const accents = [["blue", "Синий"], ["gold", "Золотой"], ["pink", "Розовый"],
    ["sky", "Голубой"], ["red", "Красный"], ["green", "Зелёный"]];
  const colors = [["light", "Светлая", "sun"], ["dark", "Тёмная", "moon"], ["system", "Системная", "monitor"]];
  const locks = [["0", "Выключена"], ["-1", "При каждом открытии"], ["1", "Через 1 минуту"],
    ["5", "Через 5 минут"], ["15", "Через 15 минут"], ["30", "Через 30 минут"]];
  const frequencies = [["all", "Все периоды"], ["daily", "Ежедневно"], ["weekly", "Еженедельно"], ["monthly", "Ежемесячно"]];
  const kindLabels = { manual: "Ручная", daily: "Ежедневная", weekly: "Еженедельная", monthly: "Ежемесячная" };
  const modeLabels = { observe: "Наблюдатель", confirm: "С подтверждением", auto: "Автономный" };
  const scopes = {
    "schedule.read": "Читать расписание", "analytics.read": "Читать аналитику", "task.create": "Создавать задачи",
    "task.edit": "Редактировать задачи", "task.move": "Переносить задачи", "task.delete": "Удалять задачи",
    "task.complete": "Отмечать выполнение", "habit.manage": "Управлять привычками", "rest.manage": "Управлять отдыхом"
  };
  const operations = {
    "schedule.read": "Получено расписание", "analytics.read": "Получены данные аналитики", "task.create": "Создание задачи",
    "task.edit": "Изменение задачи", "task.move": "Перенос задачи", "task.delete": "Удаление задачи",
    "task.complete": "Отметка задачи", "habit.manage": "Изменение привычки", "rest.manage": "Управление отдыхом",
    "connection.update": "Изменены разрешения агента"
  };
  const auditLabels = {
    login: "Вход в аккаунт", logout: "Выход из аккаунта", user_updated_password: "Пароль изменён",
    user_recovery_requested: "Восстановление пароля запрошено", passkey_login: "Вход с помощью Passkey",
    passkey_registered: "Добавлен ключ доступа", passkey_deleted: "Удалён ключ доступа"
  };
  const glyph = (name) => icons[name] ? `<svg class="settings-icon" aria-hidden="true" viewBox="0 0 24 24">${icons[name]}</svg>` : "";
  const date = (value) => new Date(value).toLocaleDateString("ru", { dateStyle: "long" });
  const time = (value) => new Date(value).toLocaleTimeString("ru", { hour: "2-digit", minute: "2-digit" });
  const bytes = (value) => value < 1024 ? `${value} Б` : value < 1048576
    ? `${(value / 1024).toLocaleString("ru", { maximumFractionDigits: 1 })} КБ`
    : `${(value / 1048576).toLocaleString("ru", { maximumFractionDigits: 1 })} МБ`;
  const localDevice = () => navigator.userAgent;
  const deviceInfo = (ua = "") => {
    const os = /iPad/.test(ua) ? "iPadOS" : /iPhone/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android"
      : /Windows/.test(ua) ? "Windows" : /Macintosh/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
    const browser = /Edg(?:A|iOS)?\//.test(ua) ? "Edge" : /(?:Firefox|FxiOS)\//.test(ua) ? "Firefox"
      : /(?:Chrome|CriOS)\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Браузер";
    return { label: /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : os || browser,
      platform: [os, browser].filter(Boolean).join(" · "), icon: /iPhone|iPad|Android/.test(ua) ? "phone" : "monitor" };
  };

  function mount(root, app) {
    const esc = app.escapeHtml;
    let route = "home";
    let renderId = 0;
    let prefs = null;
    let agentData = null;
    let detail = null;
    let connectionTransport = "api";
    let draftImport = null;
    let ephemeralKey = "";
    let confirmingBackup = false;
    let afterDraw;

    function row(title, { icon, subtitle, statusText, positiveStatus, action, trailing, danger, disabled, pressed } = {}) {
      const content = `${glyph(icon)}<span class="settings-row-copy"><strong>${esc(title)}</strong>${subtitle ? `<small>${esc(subtitle)}</small>` : ""}
        ${statusText ? `<small class="settings-row-status${positiveStatus ? " is-positive" : ""}">${esc(statusText)}</small>` : ""}</span>${trailing ?? (action ? glyph("chevron") : "")}`;
      if (!action) return `<div class="settings-row">${content}</div>`;
      return `<button class="settings-row${danger ? " settings-danger" : ""}" type="button" data-action="${esc(action)}"${disabled ? " disabled" : ""}${pressed === undefined ? "" : ` aria-pressed="${pressed}"`}>${content}</button>`;
    }

    function toggle(title, subtitle, action, checked, icon, disabled = false) {
      return `<label class="settings-row">${glyph(icon)}<span class="settings-row-copy"><strong>${esc(title)}</strong><small>${esc(subtitle)}</small></span>
        <input type="checkbox" class="settings-switch" role="switch" data-setting="${action}"${checked ? " checked" : ""}${disabled ? " disabled" : ""}></label>`;
    }

    const choice = (title, action, selected, icon) => row(title, { action, icon, pressed: selected,
      trailing: `<span class="settings-radio${selected ? " is-selected" : ""}" aria-hidden="true">${selected ? glyph("check") : ""}</span>` });
    const section = (title) => `<h3 class="settings-section-title">${esc(title)}</h3>`;
    const note = (message) => `<p class="settings-note">${esc(message)}</p>`;
    const unavailable = () => note(app.localPreview ? "В тестовом режиме нет подключения к аккаунту." : "Войди в аккаунт, чтобы открыть этот раздел.");
    const link = (title, action) => `<button class="settings-link" type="button" data-action="${action}">${esc(title)}</button>`;
    const passwordInput = (name, title, placeholder, type) => `<label>${title}<input type="password" maxlength="256" name="${name}" placeholder="${placeholder}" autocomplete="${type}" required></label>`;

    function status(message, error = false) {
      const el = root.querySelector(".settings-status");
      if (!el) return;
      el.textContent = message;
      el.dataset.error = error ? "true" : "false";
      el.hidden = !message;
    }

    function asyncRegion(job, fallback) {
      const id = renderId;
      afterDraw = async () => {
        const area = root.querySelector("[data-settings-region]");
        try {
          const html = await job();
          if (id === renderId) area.innerHTML = html;
        } catch {
          if (id === renderId) area.innerHTML = note(fallback);
        }
      };
      return '<div data-settings-region aria-live="polite"><p class="settings-note">Загрузка…</p></div>';
    }

    const list = (items) => `<div class="settings-list">${items.join("")}</div>`;
    const activeAgents = () => (agentData?.agents || []).filter((item) => !item.revoked_at);
    async function readAgents() {
      const data = await app.rpc("crest_agent_settings");
      if (!data) throw new Error();
      agentData = data;
      return data;
    }

    function change(next, { focus = true, message = "" } = {}) {
      if (!Object.hasOwn(pages, next)) return;
      route = next;
      root.dataset.settingsPage = route;
      const [title, parent] = pages[route];
      renderId += 1;
      afterDraw = null;
      const body = render();
      const headerAction = next === "agents" && app.account()
        ? `<button class="settings-add" type="button" data-action="go:newAgent" aria-label="Создать подключение" title="Создать подключение">${glyph("plus")}</button>` : "";
      root.innerHTML = `${parent ? `<button class="settings-back" data-action="go:${parent}" type="button">${glyph("back")}${pages[parent][0]}</button>` : ""}
        <div class="settings-heading"><h2 id="settingsHeading" tabindex="-1">${esc(title)}</h2>${headerAction}</div>
        <div class="settings-body">${body}</div><p class="settings-status" role="status" hidden></p>`;
      app.mountPreferences?.(route, root.querySelector(".settings-body"));
      if (message) status(message);
      if (focus) {
        window.scrollTo(0, 0);
        root.querySelector("h2").focus({ preventScroll: true });
      }
      void afterDraw?.();
    }

    function render() {
      if (route === "home") return list([
        row("Оформление", { icon: "palette", subtitle: "Тема и акцентный цвет", action: "go:appearance" }),
        row("Напоминания", { icon: "history", subtitle: "Время, часовой пояс и приватность", action: "go:reminders" }),
        row("Безопасность", { icon: "shield", subtitle: "Пароль, биометрия и блокировка", action: "go:security" }),
        row("Устройства", { icon: "devices", subtitle: "Активные сеансы", action: "go:devices" }),
        row("Данные", { icon: "data", subtitle: "Резервные копии, импорт и экспорт", action: "go:data" }),
        row("Интеграции", { icon: "plug", subtitle: "API, MCP и права доступа", action: "go:integrations" }),
        row("Выйти из аккаунта", { icon: "exit", action: "logout", trailing: "", danger: true, disabled: !app.account() })
      ]);
      if (route === "appearance") return section("Тема") + list(colors.map(([id, label, icon]) =>
        choice(label, `theme:${id}`, (app.state.theme === "knight" ? "dark" : app.state.theme || "light") === id, icon)))
        + section("Акцентный цвет") + `<div class="settings-accents" role="group" aria-label="Акцентный цвет">${accents.map(([id, label]) => {
          const selected = (app.state.accent || "blue") === id;
          return `<button type="button" data-action="accent:${id}" data-accent-choice="${id}" aria-pressed="${selected}"><span aria-hidden="true">${selected ? "✓" : ""}</span>${label}</button>`;
        }).join("")}</div>` + toggle("Тактильная отдача", "Вибрация при взаимодействии", "haptics", app.state.haptics !== false);
      if (["reminders", "planner", "account"].includes(route)) return "";
      if (route === "security") {
        const base = (passkeys) => list([
          row("Изменить пароль", { icon: "key", subtitle: "Управление паролем аккаунта", action: "go:password" }),
          passkeys === null ? row("Биометрия", { icon: "scan", subtitle: app.localPreview ? "Вход с помощью Passkey" : "Ключи доступа", action: "go:passkeys" })
            : toggle("Биометрия", "Вход с помощью Passkey", "passkey", passkeys.length > 0, "scan", !app.passkeySupported()),
          row("Автоматическая блокировка", { icon: "lock", subtitle: locks.find(([id]) => id === app.lockValue())?.[1] || locks[0][1], action: "go:lock" }),
          row("Журнал безопасности", { icon: "shield", subtitle: "История входов и изменений", action: "go:securityLog" }),
          row("Аккаунт", { icon: "devices", subtitle: "Имя и данные на устройстве", action: "go:account" })
        ]);
        if (!app.account() || !app.authClient?.auth?.passkey) return base(null);
        const region = asyncRegion(async () => {
          try { return base(await getPasskeys()); }
          catch { return base(null) + note("Не удалось загрузить ключи доступа."); }
        }, "Не удалось загрузить ключи доступа.");
        const load = afterDraw;
        afterDraw = () => { root.querySelector("[data-settings-region]").innerHTML = base(null); void load(); };
        return region;
      }
      if (route === "password") return `<form class="settings-form" data-form="password">
        ${passwordInput("current", "Текущий пароль", "Введите пароль", "current-password")}
        ${passwordInput("next", "Новый пароль", "Введите новый пароль", "new-password")}
        ${passwordInput("confirm", "Подтверждение пароля", "Повторите пароль", "new-password")}
        <button class="primary-button"${app.account() ? "" : " disabled"}>Сохранить</button></form>${app.account() ? "" : unavailable()}`;
      if (route === "passkeys") {
        if (!app.account()) return unavailable();
        return asyncRegion(async () => {
          const passkeys = await getPasskeys();
          return list(passkeys.map((item) => row(item.friendly_name || "Ключ доступа", { icon: "key",
            subtitle: date(item.created_at), action: `removePasskey:${item.id}`, trailing: "Удалить", danger: true })))
            + (app.passkeySupported() ? link("+ Добавить ключ доступа", "registerPasskey") : note("На этом устройстве создание Passkey недоступно."));
        }, "Ключи доступа недоступны на этом сервере.");
      }
      if (route === "lock") return list(locks.map(([id, label]) => choice(label, `lock:${id}`, app.lockValue() === id)))
        + note("Для разблокировки используется биометрия или пароль.");
      if (route === "securityLog") {
        if (!app.account()) return unavailable();
        return asyncRegion(async () => grouped(await app.rpc("crest_security_log"), (entry) => row(
          auditLabels[entry.action] || "Изменение безопасности", { icon: entry.action.includes("password") ? "key" : "shield",
            subtitle: [entry.device, time(entry.created_at)].filter(Boolean).join(" · ") })), "Не удалось загрузить журнал безопасности.");
      }
      if (route === "devices") return renderDevices();
      if (route === "device") {
        if (!detail) return "";
        const info = deviceInfo(detail.browser);
      return row(detail.label || info.label, { icon: info.icon, subtitle: `${info.platform} · ${detail.current_device
          ? "Активно сейчас" : `${date(detail.last_active)}, ${time(detail.last_active)}`}` })
          + `<form class="settings-form" data-form="device"><label>Название устройства<input name="name" maxlength="80" required value="${esc(detail.label || info.label)}"></label>
            <button class="primary-button">Сохранить</button></form>`
          + (detail.current_device ? "" : row("Завершить сеанс", { icon: "exit", action: "revokeDevice", danger: true, trailing: "" }));
      }
      if (route === "data") return renderData();
      if (route === "frequency") return prefs ? list(frequencies.map(([id, label]) =>
        choice(label, `frequency:${id}`, prefs.backup_frequency === id))) : unavailable();
      if (route === "backups" || route === "restore") return renderBackups();
      if (route === "backup" && detail) return list([
        row("Восстановить эту копию", { icon: "history", action: "restoreBackup" }),
        ...(detail.payload ? [row("Скачать JSON", { icon: "download", action: "downloadBackup" })] : []),
        ...(detail.kind === "manual" && !detail.payload ? [row("Удалить копию", { icon: "exit", action: "deleteBackup", danger: true, trailing: "" })] : [])
      ]);
      if (route === "export") return list([
        row("JSON", { icon: "download", subtitle: "Полная копия для восстановления", action: "exportJson" }),
        row("CSV", { icon: "download", subtitle: "Данные аналитики", action: "exportCsv" }),
        row("PDF", { icon: "download", subtitle: "Отчёт аналитики", action: "exportPdf" })
      ]);
      if (route === "import") return `<form class="settings-form" data-form="import"><label>Копия Crest (.json)
        <input name="file" type="file" accept=".json,application/json" required></label><button class="primary-button">Проверить файл</button></form>
        ${draftImport ? `<section class="settings-confirm"><h3>Восстановить данные из файла?</h3>
          <p>Методика KPI в копии: ${esc(draftImport.kpiMethodVersion || "не указана")}. История будет пересчитана по ${esc(app.kpiMethodVersion)}.</p>
          <button class="primary-button" type="button" data-action="restoreImport">Восстановить</button>${link("Отмена", "cancelImport")}</section>` : ""}`;
      if (route === "integrations") {
        const body = () => list([
          row("API", { icon: "api", subtitle: "Программный доступ к Crest", action: "go:api" }),
          row("MCP", { icon: "mcp", subtitle: "Подключение внешних ИИ-агентов", action: "go:mcp" }),
          row("Подключённые агенты", { icon: "bot", subtitle: agentData ? `Подключений: ${activeAgents().length}` : "Управление доступом", action: "go:agents" }),
          row("Журнал действий", { icon: "history", subtitle: "История операций внешних агентов", action: "go:agentLog" })
        ]);
        if (!app.account()) return body();
        const region = asyncRegion(async () => {
          try { await readAgents(); return body(); }
          catch { return body() + note("Не удалось загрузить подключения."); }
        }, "Не удалось загрузить подключения.");
        const load = afterDraw;
        afterDraw = () => { root.querySelector("[data-settings-region]").innerHTML = body(); void load(); };
        return region;
      }
      if (route === "api" || route === "mcp") return renderTransport(route);
      if (route === "agents") {
        if (!app.account()) return unavailable();
        return asyncRegion(async () => {
          await readAgents();
          return list(activeAgents().map((agent, index) => row(agent.name, { icon: "bot",
            subtitle: `${transportLabel(agent.transport)} · ${modeLabels[agent.mode]}`, statusText: "Подключён",
            positiveStatus: true, action: `agent:${index}` })))
            + (!activeAgents().length ? note("Подключённых агентов нет.") : "")
            + agentData.proposals.map((item, index) => `<section class="settings-confirm"><h3>${esc(operations[item.action] || item.action)}</h3>
              <p>${esc(item.name)}</p><pre>${esc(JSON.stringify(item.args, null, 2))}</pre>${item.status === "pending"
              ? link("Одобрить", `approve:${index}`) + link("Отклонить", `reject:${index}`) : note("Одобрено")}</section>`).join("");
        }, "Список агентов недоступен.");
      }
      if (route === "agent" && detail) return renderAgentForm(detail);
      if (route === "newAgent") return app.account() ? renderAgentForm() : unavailable();
      if (route === "agentLog") {
        if (!app.account()) return unavailable();
        return asyncRegion(async () => grouped((await readAgents()).log, (entry) => row(
          operations[entry.action] || entry.action, { icon: "history",
            subtitle: `${entry.name} · ${time(entry.created_at)} · ${{ applied: "выполнено", denied: "отклонено", pending: "ожидает подтверждения", read: "прочитано" }[entry.outcome] || entry.outcome}` })),
        "Не удалось загрузить журнал действий.");
      }
      return "";
    }

    async function getPasskeys() {
      const { data, error } = await app.authClient.auth.passkey.list();
      if (error || !Array.isArray(data)) throw error || new Error();
      return data;
    }

    function grouped(items, makeRow) {
      if (!items.length) return note("Записей пока нет.");
      let last = "";
      return items.map((item) => {
        const day = date(item.created_at);
        const heading = last === day ? "" : section(day);
        last = day;
        return heading + makeRow(item);
      }).join("");
    }

    let devices = [];
    function renderDevices() {
      const display = (items) => {
        const deviceRow = (item) => {
          const info = deviceInfo(item.browser);
          return row(item.label || info.label, { icon: info.icon, subtitle: info.platform,
            statusText: item.current_device ? "Активно сейчас" : `${date(item.last_active)}, ${time(item.last_active)}`,
            positiveStatus: item.current_device, action: item.id ? `device:${items.indexOf(item)}` : undefined });
        };
        const others = items.filter((item) => !item.current_device);
        return section("Текущее устройство") + list(items.filter((item) => item.current_device).map(deviceRow))
          + section("Другие активные сеансы") + (others.length ? list(others.map(deviceRow)) : note("Других активных сеансов нет."))
          + (others.length ? row("Завершить все другие сеансы", { icon: "exit", action: "revokeOthers", danger: true, trailing: "" }) : "");
      };
      if (!app.account()) return display([{ current_device: true, browser: localDevice() }]);
      return asyncRegion(async () => {
        devices = await app.rpc("crest_list_devices");
        return display(devices);
      }, "Список устройств недоступен.");
    }

    async function loadPrefs() {
      const settings = await app.rpc("crest_read_settings");
      if (!settings) throw new Error();
      prefs = settings;
      return settings;
    }

    function renderData() {
      const body = () => row("Синхронизация", { subtitle: app.localPreview ? "Данные только на этом устройстве" : app.syncStatus(),
        action: app.account() ? "syncNow" : undefined, trailing: app.account() ? glyph("history") : "" })
        + (app.syncConflict()?.kind === "reminders" ? row("Разрешить конфликт напоминаний", {
          subtitle: "Обе версии сохранены", icon: "history", action: "resolveSyncConflict"
        }) : app.syncConflict()?.kind === "rest" ? row("Разрешить конфликт отдыха", {
          subtitle: "Синхронизация приостановлена, обе версии сохранены", icon: "history", action: "resolveSyncConflict"
        }) : app.account() && app.syncConflict() ? row("Загрузить облачную версию", {
          subtitle: "Текущие записи останутся в отдельной локальной копии", icon: "history", action: "resolveSyncConflict"
        }) : "")
        + section("Резервное копирование")
        + (prefs ? toggle("Автоматические копии", prefs.backup_enabled ? "Включены" : "Выключены", "backup", prefs.backup_enabled, "data")
          + row("Периодичность", { action: "go:frequency", trailing: `<span class="settings-value">${frequencies.find(([id]) => id === prefs.backup_frequency)?.[1] || ""}${glyph("chevron")}</span>` })
          : row("Автоматические копии", { icon: "data", subtitle: app.localPreview ? "Доступны при подключении к серверу" : "Статус недоступен" }))
        + list([
          row("Создать резервную копию", { icon: "save", action: "confirmBackup" }),
          row("История резервных копий", { icon: "history", action: "go:backups" }),
          row("Восстановить данные", { icon: "history", action: "go:restore" })
        ]) + section("Управление данными") + list([
          row("Экспорт данных", { icon: "download", subtitle: "JSON, CSV, PDF", action: "go:export" }),
          row("Импорт данных", { icon: "upload", subtitle: "Восстановление из файла", action: "go:import" }),
          row("Календари и категории", { icon: "data", action: "go:planner" })
        ]) + (confirmingBackup ? `<section class="settings-confirm" aria-labelledby="createBackupTitle"><h3 id="createBackupTitle">Создать резервную копию?</h3>
          <p>Расписание, привычки, история и настройки будут сохранены.</p>
          <button type="button" class="primary-button" data-action="createBackup">Создать</button>${link("Отмена", "cancelBackup")}</section>` : "");
      if (!app.account() || prefs) return body();
      const region = asyncRegion(async () => {
        try { await loadPrefs(); return body(); }
        catch { return body() + note("Не удалось загрузить настройки копирования."); }
      }, "Не удалось загрузить настройки копирования.");
      const load = afterDraw;
      afterDraw = () => { root.querySelector("[data-settings-region]").innerHTML = body(); void load(); };
      return region;
    }

    let backups = [];
    function renderBackups() {
      const display = () => list(backups.map((item, index) => row(
        `${date(item.created_at)}, ${time(item.created_at)}`, { icon: "data",
          subtitle: [kindLabels[item.kind], item.size_bytes == null ? "" : bytes(item.size_bytes), item.payload ? "На устройстве" : ""].filter(Boolean).join(" · "),
          action: `backup:${index}` })))
        + note(backups.length ? "Выбери резервную копию для восстановления." : "Резервных копий пока нет.");
      const local = app.localBackups().map((item) => ({ ...item, created_at: item.at, kind: "manual", size_bytes: new Blob([JSON.stringify(item)]).size }));
      if (!app.account()) { backups = local; return display(); }
      return asyncRegion(async () => {
        try {
          backups = [...await app.rpc("crest_list_backups_with_size"), ...local].sort((a, b) => b.created_at.localeCompare(a.created_at));
          return display();
        } catch { backups = local; return display() + note("Облачные копии недоступны."); }
      }, "Не удалось загрузить историю резервных копий.");
    }

    function renderTransport(transport) {
      const enabled = prefs?.[`${transport}_enabled`];
      const body = () => toggle(transport === "api" ? "Доступ через API" : "MCP-сервер Crest",
        enabled === undefined ? "Недоступен" : enabled ? "Включён" : "Выключен", transport, enabled, undefined, enabled === undefined)
        + section("Адрес подключения")
        + `<div class="settings-address">${enabled ? `<code>${esc(app.agentUrl)}</code>` : "Будет доступен после включения доступа"}</div>`
        + (enabled ? `<div class="settings-inline-actions">${link("Копировать адрес", "copyAddress")}${link("+ Создать подключение", `connect:${transport}`)}</div>` : "")
        + note("Каждому агенту предоставляется отдельный защищённый доступ с индивидуальными разрешениями.");
      if (!app.account() || prefs) return body();
      return asyncRegion(async () => {
        await loadPrefs();
        return renderTransport(transport);
      }, "Настройки подключения недоступны.");
    }

    const transportLabel = (key) => ({ api: "API", mcp: "MCP", both: "API и MCP" })[key] || "API и MCP";
    function renderAgentForm(existing) {
      const selected = existing?.transport || connectionTransport;
      const field = (name, values, active) => `<select name="${name}">${values.map(([id, label]) =>
        `<option value="${id}"${id === active ? " selected" : ""}>${esc(label)}</option>`).join("")}</select>`;
      return `<form class="settings-form" data-form="${existing ? "editAgent" : "newAgent"}">
        <label>Имя агента<input name="name" maxlength="80" required value="${esc(existing?.name || "")}"></label>
        <label>Подключение${field("transport", [["api", "API"], ["mcp", "MCP"], ...(selected === "both" ? [["both", "API и MCP"]] : [])], selected)}</label>
        <label>Режим${field("mode", Object.entries(modeLabels), existing?.mode || "confirm")}</label>
        <fieldset><legend>Разрешения</legend>${Object.entries(scopes).map(([id, label]) =>
          `<label class="settings-scope"><input name="scope" type="checkbox" value="${id}"${existing?.scopes?.includes(id) ? " checked" : ""}>${label}</label>`).join("")}</fieldset>
        <button class="primary-button">${existing ? "Сохранить" : "Создать подключение"}</button></form>
        ${existing ? row("Отозвать доступ", { icon: "exit", action: "revokeAgent", danger: true, trailing: "" }) : ""}
        ${ephemeralKey ? `<section class="settings-confirm"><h3>Ключ доступа показан один раз</h3><label>Ключ доступа<input readonly value="${esc(ephemeralKey)}"></label>${link("Копировать ключ", "copyKey")}</section>` : ""}`;
    }

    async function patchPrefs(patch) {
      const saved = await app.rpc("crest_update_settings", { p_patch: patch });
      if (!saved) throw new Error();
      prefs = saved;
    }

    function open(next = "home") {
      prefs = null;
      agentData = null;
      detail = null;
      ephemeralKey = "";
      confirmingBackup = false;
      draftImport = null;
      change(next);
    }

    async function busy(button, action) {
      if (button.disabled) return;
      const id = renderId;
      button.disabled = true;
      try { await action(() => id === renderId && !root.hidden); }
      catch { if (id === renderId && !root.hidden) status("Не удалось выполнить действие. Проверь подключение и повтори.", true); }
      finally { button.disabled = false; }
    }

    root.addEventListener("change", (event) => {
      const input = event.target;
      if (!input.dataset.setting) return;
      const value = input.checked;
      const setting = input.dataset.setting;
      if (setting === "haptics") { app.setHaptics(value); return; }
      input.checked = !value;
      void busy(input, async (current) => {
        if (setting === "passkey") {
          if (!value) { change("passkeys"); return; }
          const { error } = await app.authClient.auth.registerPasskey();
          if (error) throw error;
          if (current()) change("security", { focus: false, message: "Ключ доступа добавлен." });
          return;
        }
        await patchPrefs({ [`${setting}_enabled`]: value });
        if (current()) change(route, { focus: false });
      });
    });

    root.addEventListener("click", (event) => {
      const button = event.target.closest("[data-action]");
      if (!button || button.disabled) return;
      const [action, arg] = button.dataset.action.split(":");
      if (action === "go") {
        if (route === "data") confirmingBackup = false;
        if (route === "newAgent") ephemeralKey = "";
        if (arg === "newAgent") connectionTransport = prefs?.api_enabled === false ? "mcp" : "api";
        if (route === "import") draftImport = null;
        change(arg);
        return;
      }
      if (action === "theme" || action === "accent") {
        (action === "theme" ? app.setTheme : app.setAccent)(arg);
        change(route, { focus: false });
        root.querySelector(`[data-action="${action}:${arg}"]`)?.focus();
        return;
      }
      if (action === "lock") {
        if (!app.account() && !app.localPreview) { status("Войди в аккаунт, чтобы изменить блокировку.", true); return; }
        app.setLock(arg);
        change(route, { focus: false });
        root.querySelector(`[data-action="lock:${arg}"]`)?.focus();
        return;
      }
      if (action === "device" || action === "agent" || action === "backup") {
        detail = action === "device" ? devices[Number(arg)] : action === "agent" ? activeAgents()[Number(arg)] : backups[Number(arg)];
        if (detail) change(action);
        return;
      }
      if (action === "connect") { connectionTransport = arg; change("newAgent"); return; }
      if (action === "confirmBackup" || action === "cancelBackup") {
        confirmingBackup = action === "confirmBackup";
        change("data", { focus: false });
        const target = root.querySelector(confirmingBackup ? '[data-action="createBackup"]' : '[data-action="confirmBackup"]');
        target?.focus();
        return;
      }
      if (action === "cancelImport") { draftImport = null; change("import", { focus: false }); return; }
      void busy(button, (current) => run(action, arg, current));
    });

    async function run(action, arg, current) {
      if (action === "logout") {
        if (!confirm("Выйти из аккаунта?")) return;
        await app.logout();
        if (current()) status(app.syncStatus());
      }
      else if (action === "syncNow") { await app.sync(); if (current()) change("data", { focus: false }); }
      else if (action === "resolveSyncConflict") {
        if (await app.resolveSyncConflict() && current()) change("data", { focus: false, message: app.syncStatus() });
      }
      else if (action === "frequency") {
        await patchPrefs({ backup_frequency: arg });
        if (current()) change("data");
      } else if (action === "createBackup") {
        if (app.account()) {
          if (!await app.push() || !await app.rpc("crest_create_backup")) throw new Error();
        } else if (!app.makeLocalBackup()) throw new Error();
        if (current()) { confirmingBackup = false; change("data", { focus: false, message: "Резервная копия создана." }); }
      } else if (action === "restoreBackup" || action === "restoreImport") {
        const item = action === "restoreImport" ? draftImport : detail;
        const payload = item.payload || await app.rpc("crest_read_backup", { p_id: item.id });
        if (current()) await app.restore(payload, item.kpiMethodVersion);
      } else if (action === "deleteBackup") {
        if (!confirm("Удалить эту ручную резервную копию?")) return;
        if (!await app.rpc("crest_delete_manual_backup", { p_id: detail.id })) throw new Error();
        if (current()) change("backups");
      } else if (action === "exportJson" || action === "downloadBackup") {
        const { format, at, payload, kpiMethodVersion, restoredFromKpiMethodVersion, restConflict } = action === "downloadBackup" ? detail : app.backupEnvelope();
        app.download(`crest-${at.slice(0, 10)}.json`, JSON.stringify({ format, at, payload, kpiMethodVersion, restoredFromKpiMethodVersion, restConflict }), "application/json");
      } else if (action === "exportCsv") app.exportCsv();
      else if (action === "exportPdf") app.printAnalytics();
      else if (action === "registerPasskey" || action === "removePasskey") {
        if (action === "removePasskey" && !confirm("Удалить этот ключ доступа из аккаунта?")) return;
        const { error } = action === "registerPasskey" ? await app.authClient.auth.registerPasskey()
          : await app.authClient.auth.passkey.delete({ passkeyId: arg });
        if (error) throw error;
        if (current()) change("passkeys", { message: action === "registerPasskey" ? "Ключ добавлен." : "Ключ удалён." });
      } else if (action === "revokeDevice" || action === "revokeOthers") {
        if (!confirm(action === "revokeDevice" ? "Завершить этот сеанс Crest?" : "Завершить все другие сеансы Crest?")) return;
        if (action === "revokeDevice") {
          if (!await app.rpc("crest_revoke_device", { p_session: detail.id })) throw new Error();
        } else if ((await app.authClient.auth.signOut({ scope: "others" })).error) throw new Error();
        if (current()) change("devices", { message: "Сеансы обновлены." });
      } else if (action === "revokeAgent") {
        if (!confirm("Отозвать доступ этого агента?")) return;
        if (!await app.rpc("crest_revoke_agent", { p_id: detail.id })) throw new Error();
        if (current()) change("agents");
      } else if (action === "approve" || action === "reject") {
        if (action === "approve" && !confirm("Одобрить показанное действие агента?")) return;
        if (!await app.rpc("crest_review_proposal", { p_id: agentData.proposals[Number(arg)].id, p_approve: action === "approve" })) throw new Error();
        if (current()) change("agents");
      } else if (action === "copyAddress" || action === "copyKey") {
        await navigator.clipboard.writeText(action === "copyAddress" ? app.agentUrl : ephemeralKey);
        if (current()) status("Скопировано.");
      }
    }

    root.addEventListener("submit", (event) => {
      const form = event.target;
      const kind = form.dataset.form;
      if (!kind) return;
      event.preventDefault();
      const raw = new FormData(form);
      void busy(form.querySelector('button:not([type="button"])'), async (current) => {
        if (kind === "password") {
          if (!app.account()) return;
          if (raw.get("next") !== raw.get("confirm")) { status("Новые пароли не совпадают.", true); return; }
          const { error } = await app.authClient.auth.updateUser({ current_password: raw.get("current"), password: raw.get("next") });
          if (!current()) return;
          if (error) { status("Пароль не изменён. Проверь текущий пароль и требования к новому.", true); return; }
          form.reset();
          change("security", { message: "Пароль изменён." });
        } else if (kind === "device") {
          if (!await app.rpc("crest_rename_device", { p_session: detail.id, p_label: raw.get("name") })) throw new Error();
          if (current()) change("devices");
        } else if (kind === "import") {
          const file = raw.get("file");
          try {
            if (!file || file.size > 2_000_000) throw new Error();
            const parsed = JSON.parse(await file.text());
            if (parsed.format !== "crest-progress-v2" || !app.validBackup(parsed.payload)) throw new Error();
            const version = parsed.kpiMethodVersion;
            if (current()) {
              draftImport = { payload: parsed.payload,
                kpiMethodVersion: typeof version === "string" && /^[a-z0-9][a-z0-9._-]{0,63}$/i.test(version) ? version : null };
              change("import", { focus: false });
            }
          } catch {
            if (current()) status("Это не совместимая резервная копия Crest.", true);
          }
        } else {
          const mode = raw.get("mode");
          const args = { p_name: raw.get("name").trim(), p_mode: mode, p_transport: raw.get("transport"),
            p_scopes: raw.getAll("scope").filter((scope) => mode !== "observe" || scope.endsWith(".read")) };
          if (!args.p_name || !args.p_scopes.length) { status("Укажи имя и разрешения для выбранного режима.", true); return; }
          if (kind === "editAgent") {
            if (!await app.rpc("crest_update_agent", { ...args, p_id: detail.id })) throw new Error();
            if (current()) change("agents");
          } else {
            const key = await app.rpc("crest_create_agent_connection", args);
            if (!key) throw new Error();
            if (current()) { ephemeralKey = key; change("newAgent", { focus: false, message: "Подключение создано." }); }
          }
        }
      });
    });
    return { open, close() { ++renderId; ephemeralKey = ""; draftImport = null; detail = null; prefs = null; agentData = null;
      app.mountPreferences?.(null); root.replaceChildren(); } };
  }

  window.CrestSettings = { mount };
}());
