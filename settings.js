(function () {
  "use strict";
  const i18n = window.CrestI18n;
  const { t } = i18n;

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

  function labels() {
  const pages = {
    home: [t("ui.settings")], appearance: [t("ui.appearance"), "home"], security: [t("ui.security"), "home"],
    language: [t("settings.language"), "appearance"],
    reminders: [t("ui.reminders"), "home"], planner: [t("ui.calendars_and_categories"), "data"], account: [t("ui.account"), "security"],
    password: [t("ui.change_password"), "security"], passkeys: [t("auth.passkey.title"), "security"],
    lock: [t("ui.auto_lock"), "security"], securityLog: [t("ui.security_log"), "security"],
    devices: [t("ui.devices"), "home"], device: [t("ui.device"), "devices"],
    data: [t("ui.data"), "home"], frequency: [t("ui.frequency"), "data"], backups: [t("ui.backup_history"), "data"],
    restore: [t("ui.restore_data"), "data"], backup: [t("ui.backup"), "backups"],
    export: [t("ui.export_data"), "data"], import: [t("ui.import_data"), "data"],
    integrations: [t("ui.integrations"), "home"], api: ["API", "integrations"], mcp: ["MCP", "integrations"],
    agents: [t("ui.connected_agents"), "integrations"], agent: [t("ui.connection"), "agents"],
    newAgent: [t("ui.create_connection"), "agents"], agentLog: [t("ui.activity_log"), "integrations"]
  };
  const accents = [["blue", t("ui.blue")], ["gold", t("ui.gold")], ["pink", t("ui.pink")],
    ["sky", t("ui.sky_blue")], ["red", t("ui.red")], ["green", t("ui.green")]];
  const colors = [["light", t("ui.light"), "sun"], ["dark", t("ui.dark"), "moon"], ["system", t("ui.system"), "monitor"]];
  const locks = [["0", t("ui.off")], ["-1", t("ui.every_time_crest_opens")], ["1", t("ui.after_minute")],
    ["5", t("ui.after_minutes")], ["15", t("ui.after_minutes_411")], ["30", t("ui.after_minutes_412")]];
  const frequencies = [["all", t("ui.all_periods")], ["daily", t("ui.daily")], ["weekly", t("ui.weekly")], ["monthly", t("ui.monthly")]];
  const kindLabels = { manual: t("ui.manual_416"), daily: t("ui.daily_417"), weekly: t("ui.weekly_418"), monthly: t("ui.monthly_419") };
  const modeLabels = { observe: t("ui.observer"), confirm: t("ui.with_confirmation"), auto: t("ui.autonomous") };
  const scopes = {
    "schedule.read": t("ui.read_schedule"), "analytics.read": t("ui.read_analytics"), "task.create": t("ui.create_tasks"),
    "task.edit": t("ui.edit_tasks"), "task.move": t("ui.move_tasks"), "task.delete": t("ui.delete_tasks"),
    "task.complete": t("ui.mark_tasks_complete"), "habit.manage": t("ui.manage_habits"), "rest.manage": t("ui.manage_rest_243")
  };
  const operations = {
    "schedule.read": t("ui.schedule_read"), "analytics.read": t("ui.analytics_read"), "task.create": t("ui.task_created"),
    "task.edit": t("ui.task_edited"), "task.move": t("ui.move_task"), "task.delete": t("ui.task_deleted"),
    "task.complete": t("ui.task_completion_changed"), "habit.manage": t("ui.habit_edited"), "rest.manage": t("ui.manage_rest"),
    "connection.update": t("ui.agent_permissions_changed")
  };
  const auditLabels = {
    login: t("security.log.login"), logout: t("ui.signed_out"), user_updated_password: t("ui.password_changed"),
    user_recovery_requested: t("ui.password_recovery_requested"), passkey_login: t("ui.sign_in_with_a_passkey"),
    passkey_registered: t("ui.passkey_added_433"), passkey_deleted: t("ui.passkey_removed")
  };
  return { pages, accents, colors, locks, frequencies, kindLabels, modeLabels, scopes, operations, auditLabels };
  }
  const glyph = (name) => icons[name] ? `<svg class="settings-icon" aria-hidden="true" viewBox="0 0 24 24">${icons[name]}</svg>` : "";
  const date = (value, timeZone) => i18n.date(new Date(value), { dateStyle: "long", timeZone });
  const time = (value, timeZone) => i18n.date(new Date(value), { hour: "2-digit", minute: "2-digit", timeZone });
  const bytes = (value) => value < 1024 ? t("ui.b", { p0: value }) : value < 1048576
    ? t("ui.kb", { p0: i18n.number(value / 1024, { maximumFractionDigits: 1 }) })
    : t("ui.mb", { p0: i18n.number(value / 1048576, { maximumFractionDigits: 1 }) });
  const localDevice = () => navigator.userAgent;
  const deviceInfo = (ua = "") => {
    const os = /iPad/.test(ua) ? "iPadOS" : /iPhone/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android"
      : /Windows/.test(ua) ? "Windows" : /Macintosh/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
    const browser = /Edg(?:A|iOS)?\//.test(ua) ? "Edge" : /(?:Firefox|FxiOS)\//.test(ua) ? "Firefox"
      : /(?:Chrome|CriOS)\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : t("ui.browser");
    return { label: /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : os || browser,
      platform: [os, browser].filter(Boolean).join(" · "), icon: /iPhone|iPad|Android/.test(ua) ? "phone" : "monitor" };
  };

  function mount(root, app) {
    let { pages, accents, colors, locks, frequencies, kindLabels, modeLabels, scopes, operations, auditLabels } = labels();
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
    let logEntries = [], logMore = false, credentialCount = 0;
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
    const unavailable = () => note(app.localPreview ? t("ui.account_features_are_not_connected_in_preview") : t("ui.sign_in_to_open_this_section"));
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
      return "<div data-settings-region aria-live=\"polite\"><p class=\"settings-note\">" + t("ui.loading") + "</p></div>";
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
      const previous = root.dataset.settingsPage;
      route = next;
      root.dataset.settingsPage = route;
      const [title, parent] = pages[route];
      if (route === "securityLog" && focus) { logEntries = []; logMore = false; }
      renderId += 1;
      afterDraw = null;
      const body = render();
      const headerAction = next === "agents" && app.account()
        ? `<button class="settings-add" type="button" data-action="go:newAgent" aria-label="${t("ui.create_connection")}" title="${t("ui.create_connection")}">${glyph("plus")}</button>` : "";
      root.innerHTML = `${parent ? `<button class="settings-back" data-action="go:${parent}" type="button">${glyph("back")}${pages[parent][0]}</button>` : ""}
        <div class="settings-heading"><h2 id="settingsHeading" tabindex="-1">${esc(title)}</h2>${headerAction}</div>
        <div class="settings-body">${body}</div><p class="settings-status" role="status" hidden></p>`;
      app.mountPreferences?.(route, root.querySelector(".settings-body"));
      if (previous && previous !== next) app.slidePage?.(root, pages[previous]?.[1] === next ? -1 : 1);
      if (message) status(message);
      if (focus) {
        window.scrollTo(0, 0);
        root.querySelector("h2").focus({ preventScroll: true });
      }
      void afterDraw?.();
    }

    function render() {
      if (route === "home") return list([
        row(t("ui.appearance"), { icon: "palette", subtitle: t("ui.theme_and_accent_color"), action: "go:appearance" }),
        row(t("ui.reminders"), { icon: "history", subtitle: t("ui.time_time_zone_and_privacy"), action: "go:reminders" }),
        row(t("ui.security"), { icon: "shield", subtitle: t("ui.password_biometrics_and_auto_lock"), action: "go:security" }),
        row(t("ui.devices"), { icon: "devices", subtitle: t("ui.active_sessions"), action: "go:devices" }),
        row(t("ui.data"), { icon: "data", subtitle: t("ui.backup_import_and_export"), action: "go:data" }),
        row(t("ui.integrations"), { icon: "plug", subtitle: t("ui.api_mcp_and_permissions"), action: "go:integrations" }),
        row(t("ui.sign_out"), { icon: "exit", action: "logout", trailing: "", danger: true, disabled: !app.account() })
      ]);
      if (route === "appearance") return section(t("ui.theme_447")) + list(colors.map(([id, label, icon]) =>
        choice(label, `theme:${id}`, (app.state.theme === "knight" ? "dark" : app.state.theme || "light") === id, icon)))
        + section(t("ui.accent_color")) + `<div class="settings-accents" role="group" aria-label="${t("ui.accent_color")}">${accents.map(([id, label]) => {
          const selected = (app.state.accent || "blue") === id;
          return `<button type="button" data-action="accent:${id}" data-accent-choice="${id}" aria-pressed="${selected}"><span aria-hidden="true">${selected ? "✓" : ""}</span>${label}</button>`;
        }).join("")}</div>` + toggle(t("ui.haptics_449"), t("ui.vibration_on_interaction"), "haptics", app.state.haptics !== false)
        + list([row(t("settings.language"), { icon: "monitor", subtitle: t("settings.language." + i18n.normalize(app.state.uiLanguage)), action: "go:language" })]);
      if (route === "language") return list(i18n.choices.map((id) =>
        choice(t("settings.language." + id), "language:" + id, i18n.normalize(app.state.uiLanguage) === id)));
      if (["reminders", "planner", "account"].includes(route)) return "";
      if (route === "security") {
        return list([
          row(t("ui.change_password"), { icon: "key", subtitle: t("ui.manage_your_account_password"), action: "go:password" }),
          row(t("auth.passkey.title"), { icon: "key", subtitle: t("auth.passkey.details"), action: "go:passkeys" }),
          row(t("ui.auto_lock"), { icon: "lock", subtitle: locks.find(([id]) => id === app.lockValue())?.[1] || locks[0][1], action: "go:lock" }),
          row(t("ui.security_log"), { icon: "shield", subtitle: t("ui.sign_in_and_change_history"), action: "go:securityLog" }),
          row(t("ui.account"), { icon: "devices", subtitle: t("ui.name_and_data_on_this_device"), action: "go:account" })
        ]);
      }
      if (route === "password") return `<form class="settings-form" data-form="password">
        ${passwordInput("current", t("ui.current_password"), t("ui.enter_password"), "current-password")}
        ${passwordInput("next", t("ui.new_password"), t("ui.enter_new_password"), "new-password")}
        ${passwordInput("confirm", t("ui.confirm_password"), t("ui.repeat_password"), "new-password")}
        <button class="primary-button"${app.account() ? "" : " disabled"}>${t("ui.save")}</button></form>${app.account() ? "" : unavailable()}`;
      if (route === "passkeys") {
        if (!app.account()) return unavailable();
        return asyncRegion(async () => {
          const passkeys = await getPasskeys();
          credentialCount = passkeys.length;
          return (passkeys.length ? list(passkeys.map((item) => row(item.friendly_name || t("ui.passkey"), { icon: "key",
            subtitle: date(item.created_at), action: `removePasskey:${item.id}`, trailing: t("ui.delete"), danger: true })))
            : note(t("auth.passkey.empty")))
            + (app.passkeySupported() ? link(t("ui.add_passkey"), "registerPasskey") : note(t("ui.passkeys_cannot_be_created_on_this_device")));
        }, t("ui.passkeys_are_unavailable_on_this_server"));
      }
      if (route === "lock") return list(locks.map(([id, label]) => choice(label, `lock:${id}`, app.lockValue() === id)))
        + note(t("ui.unlock_with_biometrics_or_your_password"));
      if (route === "securityLog") {
        if (!app.account()) return unavailable();
        return logEntries.length ? securityLogBody() : asyncRegion(async () => {
          const id = renderId;
          const page = await app.rpc("crest_security_log_page");
          if (id !== renderId) return "";
          appendLogPage(page);
          return securityLogBody();
        }, t("ui.could_not_load_the_security_log"));
      }
      if (route === "devices") return renderDevices();
      if (route === "device") {
        if (!detail) return "";
        const info = deviceInfo(detail.browser);
      return row(detail.label || info.label, { icon: info.icon, subtitle: `${info.platform} · ${detail.current_device
          ? t("ui.active_now") : `${date(detail.last_active)}, ${time(detail.last_active)}`}` })
          + `<form class="settings-form" data-form="device"><label>${t("ui.device_name")}<input name="name" maxlength="80" required value="${esc(detail.label || info.label)}"></label>
            <button class="primary-button">${t("ui.save")}</button></form>`
          + (detail.current_device ? "" : row(t("ui.end_session"), { icon: "exit", action: "revokeDevice", danger: true, trailing: "" }));
      }
      if (route === "data") return renderData();
      if (route === "frequency") return prefs ? list(frequencies.map(([id, label]) =>
        choice(label, `frequency:${id}`, prefs.backup_frequency === id))) : unavailable();
      if (route === "backups" || route === "restore") return renderBackups();
      if (route === "backup" && detail) return list([
        row(t("ui.restore_this_backup"), { icon: "history", action: "restoreBackup" }),
        row(t("ui.download_json"), { icon: "download", action: "downloadBackup" }),
        ...(detail.localId ? [row(t("ui.delete_backup"), { icon: "exit", action: "deleteLocalBackup", danger: true, trailing: "" })] : []),
        ...(detail.kind === "manual" && !detail.payload ? [row(t("ui.delete_backup"), { icon: "exit", action: "deleteBackup", danger: true, trailing: "" })] : [])
      ]);
      if (route === "export") return list([
        row("JSON", { icon: "download", subtitle: t("ui.full_copy_for_recovery"), action: "exportJson" }),
        row("CSV", { icon: "download", subtitle: t("backup.csv.schedule"), action: "exportCsv" }),
        row("PDF", { icon: "download", subtitle: t("ui.analytics_report"), action: "exportPdf" })
      ]);
      if (route === "import") return `<form class="settings-form" data-form="import"><label>${t("ui.crest_backup_json")}
        <input name="file" type="file" accept=".json,application/json" required></label><button class="primary-button">${t("ui.check_file")}</button></form>${note(t("backup.import.limit"))}
        ${draftImport ? `<section class="settings-confirm"><h3>${t("ui.restore_data_from_this_file")}</h3>
          <p>${t("ui.backup_kpi_method_history_will_be_recalculated", { p0: esc(draftImport.kpiMethodVersion || t("ui.not_specified")), p1: esc(app.kpiMethodVersion) })}</p>
          <button class="primary-button" type="button" data-action="restoreImport">${t("ui.restore")}</button>${link(t("ui.cancel"), "cancelImport")}</section>` : ""}`;
      if (route === "integrations") {
        const body = () => list([
          row("API", { icon: "api", subtitle: t("ui.programmatic_access_to_crest"), action: "go:api" }),
          row("MCP", { icon: "mcp", subtitle: t("ui.connect_external_ai_agents"), action: "go:mcp" }),
          row(t("ui.connected_agents"), { icon: "bot", subtitle: agentData ? t("ui.connections", { p0: activeAgents().length }) : t("ui.manage_access"), action: "go:agents" }),
          row(t("ui.activity_log"), { icon: "history", subtitle: t("ui.external_agent_activity_history"), action: "go:agentLog" })
        ]);
        if (!app.account()) return body();
        const region = asyncRegion(async () => {
          try { await readAgents(); return body(); }
          catch { return body() + note(t("ui.could_not_load_connections")); }
        }, t("ui.could_not_load_connections"));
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
            subtitle: `${transportLabel(agent.transport)} · ${modeLabels[agent.mode]}`, statusText: t("ui.connected"),
            positiveStatus: true, action: `agent:${index}` })))
            + (!activeAgents().length ? note(t("ui.no_connected_agents")) : "")
            + agentData.proposals.map((item, index) => `<section class="settings-confirm"><h3>${esc(operations[item.action] || item.action)}</h3>
              <p>${esc(item.name)}</p><pre>${esc(JSON.stringify(item.args, null, 2))}</pre>${item.status === "pending"
              ? link(t("ui.approve"), `approve:${index}`) + link(t("ui.reject"), `reject:${index}`) : note(t("ui.approved"))}</section>`).join("");
        }, t("ui.applied"));
      }
      if (route === "agent" && detail) return renderAgentForm(detail);
      if (route === "newAgent") return app.account() ? renderAgentForm() : unavailable();
      if (route === "agentLog") {
        if (!app.account()) return unavailable();
        return asyncRegion(async () => grouped((await readAgents()).log, (entry) => row(
          operations[entry.action] || entry.action, { icon: "history",
            subtitle: `${entry.name} · ${time(entry.created_at)} · ${{ applied: t("ui.applied_493"), denied: t("ui.declined"), pending: t("ui.awaiting_approval"), read: t("ui.read") }[entry.outcome] || entry.outcome}` })),
        t("ui.could_not_load_the_activity_log"));
      }
      return "";
    }

    async function getPasskeys() {
      const { data, error } = await app.authClient.auth.passkey.list();
      if (error || !Array.isArray(data)) throw error || new Error();
      return data;
    }

    function appendLogPage(page) {
      if (!Array.isArray(page)) throw new Error();
      logMore = page.length > 50;
      logEntries.push(...page.slice(0, 50));
    }

    function securityLogBody() {
      let zone = app.state.reminderTimezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      try { date(0, zone); } catch { zone = "UTC"; }
      return note(t("security.log.zone", { zone })) + grouped(logEntries, (entry) => row(
        auditLabels[entry.action] || t("ui.security_change"), { icon: entry.action.includes("password") ? "key" : "shield",
          subtitle: [entry.device, time(entry.created_at, zone)].filter(Boolean).join(" · ") }), zone)
        + (logMore ? link(t("security.log.more"), "loadSecurityLog") : "");
    }

    function grouped(items, makeRow, zone) {
      if (!items.length) return note(t("ui.no_records_yet"));
      let last = "";
      return items.map((item) => {
        const day = date(item.created_at, zone);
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
            statusText: item.current_device ? t("ui.active_now") : `${date(item.last_active)}, ${time(item.last_active)}`,
            positiveStatus: item.current_device, action: item.id ? `device:${items.indexOf(item)}` : undefined });
        };
        const others = items.filter((item) => !item.current_device);
        return section(t("ui.current_device")) + list(items.filter((item) => item.current_device).map(deviceRow))
          + section(t("ui.other_active_sessions")) + (others.length ? list(others.map(deviceRow)) : note(t("ui.no_other_active_sessions")))
          + (others.length ? row(t("ui.end_all_other_sessions"), { icon: "exit", action: "revokeOthers", danger: true, trailing: "" }) : "");
      };
      if (!app.account()) return display([{ current_device: true, browser: localDevice() }]);
      return asyncRegion(async () => {
        devices = await app.rpc("crest_list_devices");
        return display(devices);
      }, t("ui.the_device_list_is_unavailable"));
    }

    async function loadPrefs() {
      const settings = await app.rpc("crest_read_settings");
      if (!settings) throw new Error();
      prefs = settings;
      return settings;
    }

    function renderData() {
      const body = () => row(t("ui.sync"), { subtitle: app.localPreview ? t("ui.data_is_on_this_device_only") : app.syncStatus(),
        action: app.account() ? "syncNow" : undefined, trailing: app.account() ? glyph("history") : "" })
        + (app.pendingRestore() ? note(t("backup.restore.unknown")) + list([
          row(t("backup.restore.check"), { icon: "history", action: "checkRestore" }),
          row(t("backup.restore.cancel"), { icon: "exit", action: "cancelRestore", danger: true }),
          ...(app.syncStatus() === t("backup.restore.pending_edits") ?
            [row(t("backup.restore.load"), { icon: "history", action: "loadRestoredCloud" })] : [])
        ]) : "")
        + (app.syncConflict()?.kind === "reminders" ? row(t("ui.resolve_reminder_conflict"), {
          subtitle: t("ui.both_versions_are_saved"), icon: "history", action: "resolveSyncConflict"
        }) : app.syncConflict()?.kind === "rest" ? row(t("ui.resolve_rest_conflict"), {
          subtitle: t("ui.sync_is_paused_both_versions_are_saved"), icon: "history", action: "resolveSyncConflict"
        }) : app.account() && app.syncConflict() ? row(t("ui.load_cloud_version"), {
          subtitle: t("ui.current_entries_will_be_kept_in_a"), icon: "history", action: "resolveSyncConflict"
        }) : "")
        + section(t("ui.backups"))
        + (prefs ? toggle(t("ui.automatic_backups"), prefs.backup_enabled ? t("ui.on") : t("ui.off_514"), "backup", prefs.backup_enabled, "data")
          + row(t("ui.frequency"), { action: "go:frequency", trailing: `<span class="settings-value">${frequencies.find(([id]) => id === prefs.backup_frequency)?.[1] || ""}${glyph("chevron")}</span>` })
          : row(t("ui.automatic_backups"), { icon: "data", subtitle: app.localPreview ? t("ui.available_when_connected_to_the_server") : t("ui.status_unavailable") }))
        + list([
          row(t("ui.create_backup"), { icon: "save", action: "confirmBackup" }),
          row(t("ui.backup_history"), { icon: "history", action: "go:backups" }),
          row(t("ui.restore_data"), { icon: "history", action: "go:restore" })
        ]) + section(t("ui.data_management")) + list([
          row(t("ui.export_data"), { icon: "download", subtitle: "JSON, CSV, PDF", action: "go:export" }),
          row(t("ui.import_data"), { icon: "upload", subtitle: t("ui.restore_from_a_file"), action: "go:import" }),
          row(t("ui.calendars_and_categories"), { icon: "data", action: "go:planner" })
        ]) + (confirmingBackup ? `<section class="settings-confirm" aria-labelledby="createBackupTitle"><h3 id="createBackupTitle">${t("ui.create_a_backup")}</h3>
          <p>${t("ui.the_schedule_habits_history_and_settings_will")}</p>
          <button type="button" class="primary-button" data-action="createLocalBackup">${t("backup.local")}</button>
          ${app.account() ? link(t("backup.cloud"), "createBackup") : ""}
          ${link(t("ui.cancel"), "cancelBackup")}</section>` : "");
      if (!app.account() || prefs) return body();
      const region = asyncRegion(async () => {
        try { await loadPrefs(); return body(); }
        catch { return body() + note(t("ui.could_not_load_backup_settings")); }
      }, t("ui.could_not_load_backup_settings"));
      const load = afterDraw;
      afterDraw = () => { root.querySelector("[data-settings-region]").innerHTML = body(); void load(); };
      return region;
    }

    let backups = [];
    function renderBackups() {
      const display = () => list(backups.map((item, index) => row(
        `${date(item.created_at)}, ${time(item.created_at)}`, { icon: "data",
          subtitle: [kindLabels[item.kind], item.size_bytes == null ? "" : bytes(item.size_bytes), item.payload ? t("ui.on_device") : ""].filter(Boolean).join(" · "),
          action: `backup:${index}` })))
        + note(backups.length ? t("ui.choose_a_backup_to_restore") : t("ui.no_backups_yet"));
      return asyncRegion(async () => {
        const local = (await app.localBackups()).map((item) => ({ ...item, created_at: item.at,
          kind: "manual", size_bytes: new Blob([JSON.stringify(item)]).size }));
        const sort = items => items.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
        if (!app.account()) { backups = sort(local); return display(); }
        try {
          backups = sort([...await app.rpc("crest_list_backups_with_size"), ...local]);
          return display();
        } catch { backups = local; return display() + note(t("ui.cloud_backups_are_unavailable")); }
      }, t("ui.could_not_load_backup_history"));
    }

    function renderTransport(transport) {
      const enabled = prefs?.[`${transport}_enabled`];
      const body = () => toggle(transport === "api" ? t("ui.api_access") : t("ui.crest_mcp_server"),
        enabled === undefined ? t("ui.unavailable") : enabled ? t("ui.on_532") : t("ui.off_533"), transport, enabled, undefined, enabled === undefined)
        + section(t("ui.connection_address"))
        + `<div class="settings-address">${enabled ? `<code>${esc(app.agentUrl)}</code>` : t("ui.available_after_you_enable_access")}</div>`
        + (enabled ? `<div class="settings-inline-actions">${link(t("ui.copy_address"), "copyAddress")}${link(t("ui.create_connection_537"), `connect:${transport}`)}</div>` : "")
        + note(t("ui.each_agent_gets_a_separate_secure_connection"));
      if (!app.account() || prefs) return body();
      return asyncRegion(async () => {
        await loadPrefs();
        return renderTransport(transport);
      }, t("ui.connection_settings_are_unavailable"));
    }

    const transportLabel = (key) => ({ api: "API", mcp: "MCP", both: t("ui.api_and_mcp") })[key] || t("ui.api_and_mcp");
    function renderAgentForm(existing) {
      const selected = existing?.transport || connectionTransport;
      const field = (name, values, active) => `<select name="${name}">${values.map(([id, label]) =>
        `<option value="${id}"${id === active ? " selected" : ""}>${esc(label)}</option>`).join("")}</select>`;
      return `<form class="settings-form" data-form="${existing ? "editAgent" : "newAgent"}">
        <label>${t("ui.agent_name")}<input name="name" maxlength="80" required value="${esc(existing?.name || "")}"></label>
        <label>${t("ui.connection_545", { p2: field("transport", [["api", "API"], ["mcp", "MCP"], ...(selected === "both" ? [["both", t("ui.api_and_mcp")]] : [])], selected) })}</label>
        <label>${t("ui.mode_544", { p3: field("mode", Object.entries(modeLabels), existing?.mode || "confirm") })}</label>
        <fieldset><legend>${t("ui.permissions")}</legend>${Object.entries(scopes).map(([id, label]) =>
          `<label class="settings-scope"><input name="scope" type="checkbox" value="${id}"${existing?.scopes?.includes(id) ? " checked" : ""}>${label}</label>`).join("")}</fieldset>
        <button class="primary-button">${existing ? t("ui.save") : t("ui.create_connection")}</button></form>
        ${existing ? row(t("ui.revoke_access"), { icon: "exit", action: "revokeAgent", danger: true, trailing: "" }) : ""}
        ${ephemeralKey ? `<section class="settings-confirm"><h3>${t("ui.the_access_key_is_shown_once")}</h3><label>${t("ui.passkey")}<input readonly value="${esc(ephemeralKey)}"></label>${link(t("ui.copy_key"), "copyKey")}</section>` : ""}`;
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
      catch { if (id === renderId && !root.hidden) status(t("ui.could_not_complete_the_action_check_your_546"), true); }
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
      if (action === "language") {
        app.setLanguage(arg);
        root.querySelector(`[data-action="language:${arg}"]`)?.focus();
        return;
      }
      if (action === "lock") {
        if (!app.account() && !app.localPreview) { status(t("ui.sign_in_to_change_auto_lock"), true); return; }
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
        const target = root.querySelector(confirmingBackup ? '[data-action="createLocalBackup"]' : '[data-action="confirmBackup"]');
        target?.focus();
        return;
      }
      if (action === "cancelImport") { draftImport = null; change("import", { focus: false }); return; }
      void busy(button, (current) => run(action, arg, current));
    });

    async function run(action, arg, current) {
      if (action === "logout") {
        if (!confirm(t("ui.sign_out_548"))) return;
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
        if (!app.account() || !await app.push() || !await app.rpc("crest_create_backup")) throw new Error();
        if (current()) { confirmingBackup = false; change("data", { focus: false, message: t("ui.backup_created") }); }
      } else if (action === "createLocalBackup") {
        let saved = false;
        try { saved = await app.makeLocalBackup(); } catch {}
        if (!current()) return;
        if (!saved) { status(t("backup.local.full"), true); return; }
        confirmingBackup = false;
        change("data", { focus: false, message: t("backup.local.saved") });
      } else if (action === "checkRestore" || action === "cancelRestore" || action === "loadRestoredCloud") {
        if (action === "cancelRestore" && !confirm(t("backup.restore.cancel.confirm"))) return;
        if (action === "loadRestoredCloud" && !confirm(t("backup.restore.load.confirm"))) return;
        await app.reviewRestore(action === "cancelRestore", action === "loadRestoredCloud");
        if (current()) change("data", { focus: false, message: app.syncStatus() });
      } else if (action === "restoreBackup" || action === "restoreImport") {
        const item = action === "restoreImport" ? draftImport : detail;
        const payload = item.payload || await app.rpc("crest_read_backup", { p_id: item.id });
        if (current()) {
          const result = await app.restore(payload, item.kpiMethodVersion);
          if (current() && result) change("data", { focus: false, message: app.syncStatus() });
        }
      } else if (action === "deleteLocalBackup") {
        if (!confirm(t("ui.delete_this_manual_backup"))) return;
        await app.removeLocalBackup(detail.localId);
        if (current()) change("backups");
      } else if (action === "deleteBackup") {
        if (!confirm(t("ui.delete_this_manual_backup"))) return;
        if (!await app.rpc("crest_delete_manual_backup", { p_id: detail.id })) throw new Error();
        if (current()) change("backups");
      } else if (action === "exportJson" || action === "downloadBackup") {
        const selected = action === "downloadBackup" ? detail : app.backupEnvelope();
        const { format = "crest-progress-v2", at = selected.created_at, kpiMethodVersion, restoredFromKpiMethodVersion, restConflict } = selected;
        const payload = selected.payload || await app.rpc("crest_read_backup", { p_id: selected.id });
        if (!current()) return;
        if (!app.validBackup(payload)) { status(t("backup.export.limit"), true); return; }
        app.download(`crest-${at.slice(0, 10)}.json`, JSON.stringify({ format, at, payload, kpiMethodVersion, restoredFromKpiMethodVersion, restConflict }), "application/json");
      } else if (action === "exportCsv") app.exportCsv();
      else if (action === "exportPdf") app.printAnalytics();
      else if (action === "loadSecurityLog") {
        const cursor = logEntries.at(-1);
        if (!cursor || !logMore) return;
        const page = await app.rpc("crest_security_log_page", { p_before_time: cursor.created_at, p_before_id: cursor.id });
        if (current()) {
          appendLogPage(page);
          change("securityLog", { focus: false });
          (root.querySelector('[data-action="loadSecurityLog"]') || root.querySelector("h2")).focus();
        }
      } else if (action === "registerPasskey" || action === "removePasskey") {
        if (action === "removePasskey" && !confirm(t(credentialCount === 1 ? "auth.passkey.last" : "ui.remove_this_passkey_from_your_account"))) return;
        const { error } = action === "registerPasskey" ? await app.authClient.auth.registerPasskey()
          : await app.authClient.auth.passkey.delete({ passkeyId: arg });
        if (error) {
          if (current() && app.passkeyCancelled?.(error)) { status(t("auth.passkey.cancelled")); return; }
          throw error;
        }
        if (current()) change("passkeys", { message: action === "registerPasskey" ? t("ui.key_added") : t("ui.key_removed") });
      } else if (action === "revokeDevice" || action === "revokeOthers") {
        if (!confirm(action === "revokeDevice" ? t("security.device.revoke", { name: detail.label || deviceInfo(detail.browser).label }) : t("ui.end_all_other_crest_sessions"))) return;
        if (action === "revokeDevice") {
          if (!await app.rpc("crest_revoke_device", { p_session: detail.id })) throw new Error();
        } else if ((await app.authClient.auth.signOut({ scope: "others" })).error) throw new Error();
        if (current()) change("devices", { message: t("ui.sessions_updated") });
      } else if (action === "revokeAgent") {
        if (!confirm(t("ui.revoke_this_agent_s_access"))) return;
        if (!await app.rpc("crest_revoke_agent", { p_id: detail.id })) throw new Error();
        if (current()) change("agents");
      } else if (action === "approve" || action === "reject") {
        if (action === "approve" && !confirm(t("ui.approve_this_agent_action"))) return;
        if (!await app.rpc("crest_review_proposal", { p_id: agentData.proposals[Number(arg)].id, p_approve: action === "approve" })) throw new Error();
        if (current()) change("agents");
      } else if (action === "copyAddress" || action === "copyKey") {
        await navigator.clipboard.writeText(action === "copyAddress" ? app.agentUrl : ephemeralKey);
        if (current()) status(t("ui.copied"));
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
          if (raw.get("next") !== raw.get("confirm")) { status(t("ui.the_new_passwords_do_not_match"), true); return; }
          const { error } = await app.authClient.auth.updateUser({ current_password: raw.get("current"), password: raw.get("next") });
          if (!current()) return;
          if (error) { status(t("ui.password_not_changed_check_your_current_password"), true); return; }
          form.reset();
          change("security", { message: t("ui.password_changed_560") });
        } else if (kind === "device") {
          if (!await app.rpc("crest_rename_device", { p_session: detail.id, p_label: raw.get("name") })) throw new Error();
          if (current()) change("devices");
        } else if (kind === "import") {
          const file = raw.get("file");
          try {
            if (!file || file.size > app.backupImportBytes) throw new Error();
            const parsed = JSON.parse(await file.text());
            if (!["crest-progress-v1", "crest-progress-v2"].includes(parsed.format) || !app.validBackup(parsed.payload)) throw new Error();
            const version = parsed.kpiMethodVersion;
            if (current()) {
              draftImport = { payload: parsed.payload,
                kpiMethodVersion: typeof version === "string" && /^[a-z0-9][a-z0-9._-]{0,63}$/i.test(version) ? version : null };
              change("import", { focus: false });
            }
          } catch {
            if (current()) {
              draftImport = null;
              change("import", { focus: false });
              status(t("ui.this_is_not_a_compatible_crest_backup"), true);
            }
          }
        } else {
          const mode = raw.get("mode");
          const args = { p_name: raw.get("name").trim(), p_mode: mode, p_transport: raw.get("transport"),
            p_scopes: raw.getAll("scope").filter((scope) => mode !== "observe" || scope.endsWith(".read")) };
          if (!args.p_name || !args.p_scopes.length) { status(t("ui.enter_a_name_and_select_permissions_for"), true); return; }
          if (kind === "editAgent") {
            if (!await app.rpc("crest_update_agent", { ...args, p_id: detail.id })) throw new Error();
            if (current()) change("agents");
          } else {
            const key = await app.rpc("crest_create_agent_connection", args);
            if (!key) throw new Error();
            if (current()) { ephemeralKey = key; change("newAgent", { focus: false, message: t("ui.connection_created") }); }
          }
        }
      });
    });
    return { open, refreshLanguage() {
      ({ pages, accents, colors, locks, frequencies, kindLabels, modeLabels, scopes, operations, auditLabels } = labels());
      if (root.childElementCount) change(route, { focus: false });
    }, close() { ++renderId; delete root.dataset.settingsPage; ephemeralKey = ""; draftImport = null; detail = null; prefs = null; agentData = null; logEntries = []; logMore = false; credentialCount = 0; devices = [];
      app.mountPreferences?.(null); root.replaceChildren(); } };
  }

  window.CrestSettings = { mount };
}());
