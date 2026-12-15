(async function () {
  const i18n = window.CrestI18n;
  const { t } = i18n;
  const protection = window.CrestAccountProtection;
  const planStartDate = new Date(2026, 6, 4);
  const planEndDate = new Date(2026, 7, 4);
  const legacyStorageKey = "month-progress-v1";
  const activeUserStorageKey = "crest-active-user-v1";
  const legacyClaimedStorageKey = "crest-legacy-claimed-v1";
  const localPreview = ["localhost", "127.0.0.1"].includes(window.location.hostname)
    && (new URLSearchParams(window.location.search).has("preview") ||
      document.querySelector('meta[name="crest-local-preview"]')?.content === "isolated");
  const bootstrapUserId = localPreview ? null : localStorage.getItem(activeUserStorageKey);
  const storageKey = localPreview ? "crest-2-preview" : bootstrapUserId ? `crest-user-${bootstrapUserId}` : legacyStorageKey;
  const supabaseUrl = "https://bclhwefsswxtqtwzppik.supabase.co";
  const secureCloudRollout = true;
  const legacyCloudFunctionUrl = "https://bclhwefsswxtqtwzppik.supabase.co/functions/v1/crest-api";
  const secureCloudFunctionUrl = "https://bclhwefsswxtqtwzppik.supabase.co/functions/v1/crest-user-api";
  const cloudFunctionUrl = secureCloudRollout ? secureCloudFunctionUrl : legacyCloudFunctionUrl;
  const cloudPublishableKey = "sb_publishable_CDziEC3GM9o0di7zIqw9vw_PgeCT9oJ";
  const vapidPublicKey = "BA1j44cNJV6QoirknYZOiFPQaLiygwxyVmRbaFCcIm3V5lFmTeM-S1SgctoZXNNR5makhB7ip44OcXjDXNMeRQc";
  const calendarBlue = "#286fb4";
  const authClient = localPreview ? null : window.supabase.createClient(supabaseUrl, cloudPublishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, flowType: "pkce", detectSessionInUrl: false, experimental: { passkey: true } }
  });

  let sharedProgressText = localStorage.getItem(storageKey);
  let state = readStoredState(storageKey, sharedProgressText);
  if (state.progressRef) {
    try { state = await window.CrestProgressDisk.read(storageKey, sharedProgressText); }
    catch {
      i18n.applyStatic(document);
      document.querySelector("#authStatus").textContent = t("ui.could_not_safely_save_data_in_this");
      return;
    }
  }
  i18n.set(state.uiLanguage);
  i18n.applyStatic(document);
  if (typeof state.useStarterTemplate !== "boolean") state.useStarterTemplate = false;
  const progressSync = window.CrestProgressSync;
  let currentSession = null;
  let now = new Date();
  let today = currentDayDate();
  const plannedDays = buildPlannedDays();
  migrateState({ persist: !bootstrapUserId && !readStoredState(storageKey, sharedProgressText).progressRef });
  sharedProgressText = localStorage.getItem(storageKey);
  let tabSnapshot = structuredClone(state);
  const calendarScales = ["day", "week", "month", "quarter", "year", "years"];
  const organizer = window.CrestOrganizer;
  let organizerPage = "calendar";
  let openedHabitId = null;
  let habitHistoryDate = formatKey(today);
  let habitHistoryScale = "month";
  let analyticsPeriod = "month";
  let analyticsStart = "";
  let analyticsEnd = "";
  let compareStart = "";
  let compareEnd = "";
  let lastDisciplineStreak = null;
  let streakCountFrame = 0;
  let backgroundedAt = null;
  let backgroundedTick = null;
  let screenLocked = false;
  let authEpoch = 0;
  let authBlocked = Boolean(bootstrapUserId && localStorage.getItem(protection.revokedKey(storageKey)));
  const recoveryGuard = "crest-password-recovery-v2";
  const recoveryStorageKey = "crest-recovery-auth-v2";
  let recoverySession = null;
  let recoveryClient;
  let processingRecovery = false;
  const calendarViewKey = `${storageKey}:calendar-view-v2`;
  const calendarView = readCalendarView();
  let calendarAnchor = calendarView.anchor;
  let calendarScale = calendarView.scale;
  let dateSelection = null;
  let selectedKey = calendarView.selected;
  let activeModal = null;
  let isEditingDay = false;
  let cloudSaveTimer = null;
  let cloudPullTimer = null;
  let isApplyingCloud = false;
  let isCloudBusy = false;
  let editingTaskId = null;
  let editingTaskCalendarId = "tasks";
  let calendarTouchStart = null;
  let calendarTouchClickBlockedUntil = 0;
  let dateWatchTimer = null;
  let notesCloudSaveTimer = null;
  let isNotesComposing = false;
  let activeProfilePage = "overview";
  let editingCalendarId = null;
  let selectedCalendarIcon = "calendar";
  const calendarGrid = document.querySelector("#calendarGrid");
  const habitSpace = document.querySelector("#habitSpace");
  const analyticsSpace = document.querySelector("#analyticsSpace");
  const settingsSpace = document.querySelector("#settingsSpace");
  const organizerDialog = document.querySelector("#organizerDialog");
  const organizerSearch = document.querySelector("#organizerSearch");
  const taskActions = document.querySelector("#taskActions");
  const dateActions = document.querySelector("#calendarDateActions");
  const selectionPanel = document.querySelector("#calendarSelection");
  const selectionTitle = document.querySelector("#calendarSelectionTitle");
  const selectionDates = document.querySelector("#calendarSelectionDates");
  const selectionConfirm = document.querySelector("#confirmCalendarSelection");
  const calendarScaleInput = document.querySelector("#calendarScale");
  const calendarWeekdays = document.querySelector("#calendarWeekdays");
  const calendarTabs = document.querySelector("#calendarTabs");
  const addCalendarButton = document.querySelector("#addCalendarButton");
  const settingsAddCalendarButton = document.querySelector("#settingsAddCalendarButton");
  const activeCalendarIcon = document.querySelector("#activeCalendarIcon");
  const activeCalendarLabel = document.querySelector("#activeCalendarLabel");
  const activeCalendarTitle = document.querySelector("#activeCalendarTitle");
  const monthTitle = document.querySelector("#monthTitle");
  const previousMonthButton = document.querySelector("#previousMonth");
  const nextMonthButton = document.querySelector("#nextMonth");
  const todayButton = document.querySelector("#todayButton");
  const dayModal = document.querySelector("#dayModal");
  const dayPanel = dayModal.querySelector(".day-panel");
  const modalBackdrop = document.querySelector("#modalBackdrop");
  const closeDay = document.querySelector("#closeDay");
  const profileModal = document.querySelector("#profileModal");
  const profileBackdrop = document.querySelector("#profileBackdrop");
  const closeProfile = document.querySelector("#closeProfile");
  const profileButton = document.querySelector("#profileButton");
  const profileButtonPhoto = document.querySelector("#profileButtonPhoto");
  const profileTitle = document.querySelector("#profileTitle");
  const avatarButton = document.querySelector("#avatarButton");
  const changePhotoButton = document.querySelector("#changePhotoButton");
  const fitPhotoButton = document.querySelector("#fitPhotoButton");
  const photoInput = document.querySelector("#photoInput");
  const profilePhoto = document.querySelector("#profilePhoto");
  const avatarFallback = document.querySelector("#avatarFallback");
  const selectedWeekday = document.querySelector("#selectedWeekday");
  const selectedDate = document.querySelector("#selectedDate");
  const selectedDayNumber = document.querySelector("#selectedDayNumber");
  const selectedCalendarName = document.querySelector("#selectedCalendarName");
  const loadPill = document.querySelector("#loadPill");
  const dayFocus = document.querySelector("#dayFocus");
  const taskList = document.querySelector("#taskList");
  const editDayButton = document.querySelector("#editDayButton");
  const addTaskButton = document.querySelector("#addTaskButton");
  const taskModal = document.querySelector("#taskModal");
  const taskModalBackdrop = document.querySelector("#taskModalBackdrop");
  const closeTaskEditorButton = document.querySelector("#closeTaskEditor");
  const taskEditorEyebrow = document.querySelector("#taskEditorEyebrow");
  const taskEditorTitle = document.querySelector("#taskEditorTitle");
  const taskTitleInput = document.querySelector("#taskTitleInput");
  const taskMetaInput = document.querySelector("#taskMetaInput");
  const taskDateInput = document.querySelector("#taskDateInput");
  const taskDateError = document.querySelector("#taskDateError");
  const habitMoveConflict = document.querySelector("#habitMoveConflict");
  const habitMoveMessage = document.querySelector("#habitMoveMessage");
  const confirmHabitMove = document.querySelector("#confirmHabitMove");
  const taskStartInput = document.querySelector("#taskStartInput");
  const taskEndInput = document.querySelector("#taskEndInput");
  const taskChallengeInput = document.querySelector("#taskChallengeInput");
  const taskChallengeNote = document.querySelector("#taskChallengeNote");
  const taskConflict = document.querySelector("#taskConflict");
  const taskConflictMessage = document.querySelector("#taskConflictMessage");
  const useSuggestedTime = document.querySelector("#useSuggestedTime");
  const keepConflictingTime = document.querySelector("#keepConflictingTime");
  const taskTypeInput = document.querySelector("#taskTypeInput");
  const addTaskTypeButton = document.querySelector("#addTaskTypeButton");
  const newTaskTypeEditor = document.querySelector("#newTaskTypeEditor");
  const newTaskTypeName = document.querySelector("#newTaskTypeName");
  const saveTaskTypeButton = document.querySelector("#saveTaskTypeButton");
  const saveTaskButton = document.querySelector("#saveTaskButton");
  const deleteTaskButton = document.querySelector("#deleteTaskButton");
  const energyRange = document.querySelector("#energyRange");
  const energyValue = document.querySelector("#energyValue");
  const dayNotes = document.querySelector("#dayNotes");
  const habitScore = document.querySelector("#habitScore");
  const workScore = document.querySelector("#workScore");
  const sportScore = document.querySelector("#sportScore");
  const streakScore = document.querySelector("#streakScore");
  const topStreakScore = document.querySelector("#topStreakScore");
  const streakFlame = document.querySelector("#streakFlame");
  const goalBand = document.querySelector("#goalBand");
  const profileCalendarSummary = document.querySelector("#profileCalendarSummary");
  const calendarSettingsList = document.querySelector("#calendarSettingsList");
  const taskTypeSettingsList = document.querySelector("#taskTypeSettingsList");
  const profileTabs = document.querySelectorAll("[data-profile-tab]");
  const profilePages = document.querySelectorAll("[data-profile-page]");
  const newGoalKicker = document.querySelector("#newGoalKicker");
  const newGoalTitle = document.querySelector("#newGoalTitle");
  const addGoalButton = document.querySelector("#addGoalButton");
  const profileNameInput = document.querySelector("#profileNameInput");
  const saveProfileNameButton = document.querySelector("#saveProfileName");
  const syncNowButton = document.querySelector("#syncNowButton");
  const logoutButton = document.querySelector("#logoutButton");
  const deleteDeviceDataButton = document.querySelector("#deleteDeviceDataButton");
  const accountEmail = document.querySelector("#accountEmail");
  const syncStatus = document.querySelector("#syncStatus");
  const reminderToggle = document.querySelector("#reminderToggle");
  const morningTimeInput = document.querySelector("#morningTimeInput");
  const eveningTimeInput = document.querySelector("#eveningTimeInput");
  const reminderTimezone = document.querySelector("#reminderTimezone");
  const refreshTimezoneButton = document.querySelector("#refreshTimezoneButton");
  const testNotificationButton = document.querySelector("#testNotificationButton");
  const reminderStatus = document.querySelector("#reminderStatus");
  const notificationPrivacyInput = document.querySelector("#notificationPrivacyInput");
  const reminderPermission = document.querySelector("#reminderPermission");
  const preferenceNotice = document.querySelector("#preferenceNotice");
  const themeChoices = document.querySelectorAll("[data-theme-choice]");
  const accentChoices = document.querySelectorAll("[data-accent-choice]");
  const appearance = window.CrestAppearance;
  const systemTheme = appearance.preference;
  const appRoot = document.querySelector("#appRoot");
  const authScreen = document.querySelector("#authScreen");
  const loginTab = document.querySelector("#loginTab");
  const loginForm = document.querySelector("#loginForm");
  const loginEmail = document.querySelector("#loginEmail");
  const loginPassword = document.querySelector("#loginPassword");
  const authStatus = document.querySelector("#authStatus");
  const recoveryRequest = document.querySelector("#recoveryRequest");
  const recoveryPassword = document.querySelector("#recoveryPassword");
  const openRecovery = document.querySelector("#openRecovery");
  const cancelRecovery = document.querySelector("#cancelRecovery");
  const calendarEditorModal = document.querySelector("#calendarEditorModal");
  const calendarEditorBackdrop = document.querySelector("#calendarEditorBackdrop");
  const closeCalendarEditorButton = document.querySelector("#closeCalendarEditor");
  const calendarEditorTitle = document.querySelector("#calendarEditorTitle");
  const calendarNameInput = document.querySelector("#calendarNameInput");
  const calendarIconOptions = document.querySelector("#calendarIconOptions");
  const saveCalendarButton = document.querySelector("#saveCalendarButton");
  const deleteCalendarButton = document.querySelector("#deleteCalendarButton");
  const planningSpace = document.querySelector("#planningSpace");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const activeMotion = new WeakMap();
  const liveMotion = new Set();
  reducedMotion.addEventListener("change", (event) => {
    if (!event.matches) return;
    liveMotion.forEach((animation) => animation.cancel());
    if (!streakCountFrame) return;
    cancelAnimationFrame(streakCountFrame);
    streakCountFrame = 0;
    topStreakScore.textContent = lastDisciplineStreak;
  });
  function playMotion(element, frames, duration, easing = "ease-out") {
    if (!element) return;
    activeMotion.get(element)?.cancel();
    if (reducedMotion.matches || !element.animate) return;
    const motion = element.animate(frames, { duration, easing });
    activeMotion.set(element, motion);
    liveMotion.add(motion);
    const cleanup = () => liveMotion.delete(motion);
    void motion.finished.then(cleanup, cleanup);
    return motion;
  }
  function slidePage(element, direction = 1) {
    playMotion(element, [{ transform: `translateX(${16 * direction}px)` }, { transform: "none" }], 300);
  }
  const nativePopoverMotion = CSS.supports("transition-behavior", "allow-discrete") && CSS.supports("overlay", "auto");
  if (!nativePopoverMotion) {
    for (const menu of [dateActions, taskActions]) {
      menu.addEventListener("beforetoggle", (event) => {
        menu.parentElement.querySelector(`[data-menu-exit="${menu.id}"]`)?.remove();
        if (reducedMotion.matches || appRoot.inert) return;
        if (event.newState === "open") {
          playMotion(menu, [{ opacity: 0, transform: "scale(.96)" }, { opacity: 1, transform: "none" }], 280, "ease");
          return;
        }
        // Keep only an inert visual copy; the native menu closes and restores focus immediately.
        const bounds = menu.getBoundingClientRect();
        const copy = menu.cloneNode(true);
        copy.removeAttribute("id");
        copy.removeAttribute("popover");
        copy.setAttribute("aria-hidden", "true");
        copy.dataset.menuExit = menu.id;
        copy.inert = true;
        Object.assign(copy.style, { left: `${bounds.left}px`, top: `${bounds.top}px` });
        menu.after(copy);
        const animation = playMotion(copy, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.96)" }], 180, "ease");
        if (animation) void animation.finished.then(() => copy.remove(), () => copy.remove());
        else copy.remove();
      });
    }
  }
  // Reuse the existing day editor and storage bindings in the calendar flow.
  document.querySelector("#scheduleSlot").appendChild(dayModal);
  document.querySelector("#headerStreak").appendChild(topStreakScore.closest(".streak-chip"));
  document.querySelectorAll("[data-organizer-page]").forEach((button) => {
    button.addEventListener("click", () => {
      if (organizerPage !== button.dataset.organizerPage) showOrganizerPage(button.dataset.organizerPage);
    });
  });
  document.querySelector("#openOrganizerSearch").addEventListener("click", openOrganizerSearch);
  document.querySelector("#openRailSearch").addEventListener("click", openOrganizerSearch);
  bindOrganizerRail();
  dayModal.className = "day-schedule";
  dayModal.setAttribute("aria-hidden", "false");
  dayModal.querySelector(".day-actions").prepend(addTaskButton);
  applyTheme(state.theme || "light");
  applyAccent(state.accent);
  renderCalendarNavigation();
  renderCalendar();
  renderStats();
  renderGoals();
  renderCalendarSettings();
  renderTaskTypeSettings();
  renderProfilePhoto();
  renderAccount();
  renderReminderSettings();
  renderPreferenceNotice();
  preferenceNotice.querySelector("[data-review-preferences]").onclick = openReminderSyncConflict;
  preferenceNotice.querySelector("[data-dismiss-preferences]").onclick = () => {
    void updateSharedProgress(async () => {
      if (state.localSync) delete state.localSync.cosmeticNotice;
      await writeProgressSnapshot();
      renderPreferenceNotice();
    });
  };
  normalizeStoredProfilePhoto();
  startDateWatcher();
  openRequestedDay();
  if (localPreview) {
    setAuthenticatedUi(true);
  } else {
    queueMicrotask(initializeAuth);
  }
  if ("clearAppBadge" in navigator) navigator.clearAppBadge().catch(() => {});

  profileButton.addEventListener("click", () => showOrganizerPage("settings"));
  addCalendarButton.addEventListener("click", () => openCalendarEditor());
  settingsAddCalendarButton.addEventListener("click", () => openCalendarEditor());
  previousMonthButton.addEventListener("click", () => changeCalendarPeriod(-1));
  nextMonthButton.addEventListener("click", () => changeCalendarPeriod(1));
  monthTitle.onclick = () => {
    showOrganizerDialog(t("ui.calendar_scale"), `<div class="organizer-form">${[...calendarScaleInput.options].map((option) =>
      `<button class="secondary-button" type="button" data-scale-choice="${option.value}" aria-pressed="${option.value === calendarScale}">${option.textContent}</button>`
    ).join("")}<button class="secondary-button" type="button" data-go-today>${t("ui.today")}</button></div>`);
    organizerDialog.querySelectorAll("[data-scale-choice]").forEach((button) => {
      button.onclick = () => { organizerDialog.close(); setCalendarScale(button.dataset.scaleChoice); };
    });
    organizerDialog.querySelector("[data-go-today]").onclick = () => { organizerDialog.close(); goToToday(); };
  };
  calendarScaleInput.addEventListener("change", () => setCalendarScale(calendarScaleInput.value));
  document.querySelectorAll("[data-calendar-scale]").forEach((button) => {
    button.onclick = () => setCalendarScale(button.dataset.calendarScale);
  });
  document.querySelector("#cancelCalendarSelection").onclick = cancelDateSelection;
  selectionConfirm.onclick = confirmDateSelection;
  taskChallengeInput.onchange = updateTaskChallengeNote;
  window.addEventListener("resize", cancelCalendarPress);
  window.addEventListener("scroll", cancelCalendarPress, { capture: true, passive: true });
  document.addEventListener("click", (event) => {
    if (!dateActions.matches(":popover-open") || dateActions.contains(event.target)) return;
    if (event.detail && event.target.closest('[data-date][aria-expanded="true"]') &&
      calendarEventIsTouch(event) && performance.now() < calendarTouchClickBlockedUntil) return;
    dateActions.hidePopover();
  }, true);
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !dateActions.matches(":popover-open")) return;
    const anchor = calendarGrid.querySelector('[aria-expanded="true"]');
    dateActions.hidePopover();
    anchor?.focus({ preventScroll: true });
    event.preventDefault();
  });
  dateActions.addEventListener("toggle", () => {
    if (!dateActions.matches(":popover-open")) {
      const previous = calendarGrid.querySelector('[aria-expanded="true"]');
      previous?.setAttribute("aria-expanded", "false");
    }
  });
  todayButton.addEventListener("click", goToToday);
  calendarGrid.addEventListener("touchstart", handleCalendarTouchStart, { passive: true });
  calendarGrid.addEventListener("touchmove", handleCalendarTouchMove, { passive: false });
  calendarGrid.addEventListener("touchend", handleCalendarTouchEnd, { passive: false });
  calendarGrid.addEventListener("touchcancel", () => {
    cancelCalendarPress();
    calendarTouchStart = null;
  });
  window.addEventListener("resize", () => requestAnimationFrame(() => centerActiveCalendarTab("auto")));
  avatarButton.addEventListener("click", () => photoInput.click());
  changePhotoButton.addEventListener("click", () => photoInput.click());
  fitPhotoButton.addEventListener("click", fitCurrentPhoto);
  photoInput.addEventListener("change", handlePhotoChange);
  closeDay.addEventListener("click", closeDayModal);
  modalBackdrop.addEventListener("click", closeDayModal);
  closeProfile.addEventListener("click", closeProfileModal);
  profileBackdrop.addEventListener("click", closeProfileModal);
  editDayButton.addEventListener("click", toggleDayEditor);
  dayFocus.addEventListener("blur", saveDayFocus);
  dayFocus.addEventListener("keydown", handleFocusKeydown);
  addTaskButton.addEventListener("click", openAddTaskEditor);
  taskModalBackdrop.addEventListener("click", closeTaskEditor);
  closeTaskEditorButton.addEventListener("click", closeTaskEditor);
  saveTaskButton.addEventListener("click", () => saveTaskFromEditor());
  keepConflictingTime.addEventListener("click", () => saveTaskFromEditor({ allowConflict: true }));
  [taskDateInput, taskStartInput, taskEndInput].forEach((input) => {
    input.addEventListener("input", clearTaskScheduleFeedback);
  });
  taskDateInput.addEventListener("input", () => updateDateField(taskDateInput));
  taskDateInput.addEventListener("change", () => updateDateField(taskDateInput));
  deleteTaskButton.addEventListener("click", deleteTaskFromEditor);
  addTaskTypeButton.addEventListener("click", showNewTaskTypeEditor);
  saveTaskTypeButton.addEventListener("click", saveNewTaskType);
  newTaskTypeName.addEventListener("keydown", (event) => {
    if (event.key === "Enter") saveNewTaskType();
  });
  addGoalButton.addEventListener("click", addGoal);
  saveProfileNameButton.addEventListener("click", saveProfileName);
  syncNowButton.addEventListener("click", () => pullCloudState({ pushIfEmpty: true }));
  logoutButton.addEventListener("click", logoutAccount);
  deleteDeviceDataButton.addEventListener("click", logoutAndDeleteDeviceData);
  loginTab.addEventListener("click", () => showAuthMode("login"));
  loginForm.addEventListener("submit", loginAccount);
  document.querySelector("#showOrganizerBackups").onclick = openOrganizerBackups;
  document.querySelector("#showOrganizerDevices").onclick = openOrganizerDevices;
  document.querySelector("#showOrganizerAgents").onclick = openOrganizerAgents;
  const lockSetting = document.querySelector("#screenLockSetting");
  lockSetting.onchange = () => {
    localStorage.setItem(`${storageKey}:lock-v2`, lockSetting.value);
    protection.writeLock(localStorage, storageKey, false, Date.now());
  };
  const settings = window.CrestSettings.mount(settingsSpace, {
    state, localPreview, escapeHtml, authClient, account: () => !screenLocked && currentSession,
    setTheme: (theme) => applyTheme(theme, { save: true }), setAccent: (accent) => applyAccent(accent, { save: true }),
    slidePage,
    setLanguage: (language) => {
      state.uiLanguage = i18n.normalize(language);
      const currentLanguage = i18n.language();
      renderSyncedProgress();
      if (currentLanguage === i18n.language()) settings.refreshLanguage();
      saveState();
    },
    setHaptics: (enabled) => {
      state.haptics = enabled;
      state.hapticsUpdatedAt = new Date().toISOString();
      saveState();
    },
    lockValue: () => localStorage.getItem(`${storageKey}:lock-v2`) || "0",
    setLock: (value) => { lockSetting.value = value; lockSetting.onchange(); },
    logout: logoutAccount, sync: () => pullCloudState({ pushIfEmpty: true }),
    syncStatus: () => syncStatus.textContent, rpc: organizerRpc,
    syncConflict: () => state.localSync?.conflict, resolveSyncConflict,
    mountPreferences: (() => {
      const routes = new Map([
        ["reminders", [document.querySelector("#reminderPreferences")]],
        ["planner", [document.querySelector("#calendarPreferences"), document.querySelector("#typePreferences")]],
        ["account", [document.querySelector("#accountPreferences"), document.querySelector("#accountPhotoSettings")]]
      ]);
      const homes = new Map([...routes.values()].flat().map((node) => [node, node.parentElement]));
      return (route, target) => {
        for (const [node, home] of homes) if (!node.isConnected || settingsSpace.contains(node)) home.append(node);
        for (const node of routes.get(route) || []) target.append(node);
        if (route === "reminders") renderReminderSettings();
      };
    })(),
    agentUrl: `${supabaseUrl}/functions/v1/crest-agent-api`,
    backupEnvelope: organizerBackupEnvelope, validBackup: validOrganizerBackup, localBackups: listDeviceBackups,
    backupImportBytes: window.CrestProgressValidation.LIMITS.payloadBytes + 65536,
    removeLocalBackup: id => window.CrestBackupStorage.remove(storageKey, id),
    pendingRestore: readRestoreOperation, reviewRestore: reviewRestoreOperation,
    kpiMethodVersion: organizer.kpiMethodVersion,
    makeLocalBackup: createDeviceBackup, restore: restoreOrganizerBackup,
    push: pushCloudState, download: downloadOrganizerFile, exportCsv: exportOrganizerCsv,
    printAnalytics: () => { showOrganizerPage("analytics"); window.print(); },
    passkeySupported: () => Boolean(window.isSecureContext && window.PublicKeyCredential && authClient?.auth?.passkey),
    passkeyCancelled
  });
  document.querySelector("#exportOrganizerCsv").onclick = exportOrganizerCsv;
  document.querySelector("#printOrganizerAnalytics").onclick = () => {
    closeProfileModal();
    showOrganizerPage("analytics");
    window.print();
  };
  document.querySelector("#hapticToggle").onchange = (event) => {
    state.haptics = event.target.checked;
    state.hapticsUpdatedAt = new Date().toISOString();
    saveState();
  };
  const passkeyLogin = document.querySelector("#passkeyLogin");
  const passkeyLoginAvailable = Boolean(window.isSecureContext && window.PublicKeyCredential && authClient?.auth.signInWithPasskey);
  passkeyLogin.hidden = !passkeyLoginAvailable;
  passkeyLogin.onclick = async () => {
    if (recoverySession || processingRecovery) return;
    setAuthBusy(true);
    try {
      const { data, error } = await authClient.auth.signInWithPasskey();
      if (error || !data.session) throw error || new Error("Missing session");
      unlockOrganizerScreen(data.session);
      activateSession(data.session);
    } catch (error) {
      setAuthStatus(t(passkeyCancelled(error) ? "auth.passkey.cancelled" : "auth.passkey.unavailable"), "error");
    } finally { setAuthBusy(false); }
  };
  openRecovery.onclick = () => showRecoveryForm("request");
  cancelRecovery.onclick = () => void leaveRecovery();
  recoveryRequest.onsubmit = requestPasswordRecovery;
  recoveryPassword.onsubmit = finishPasswordRecovery;
  document.querySelector("#registerPasskey").onclick = async () => {
    if (!currentSession) return;
    try {
      const { error } = await authClient.auth.registerPasskey();
      showOrganizerSettingsStatus(error ? t("ui.passkey_creation_was_cancelled_or_is_unavailable") : t("ui.passkey_added"));
    } catch { showOrganizerSettingsStatus(t("ui.could_not_create_a_passkey")); }
  };
  document.querySelector("#signOutOthers").onclick = async () => {
    if (!currentSession || !window.confirm(t("ui.sign_out_of_crest_on_all_other"))) return;
    try {
      const { error } = await authClient.auth.signOut({ scope: "others" });
      showOrganizerSettingsStatus(error ? t("ui.could_not_end_the_other_sessions") : t("ui.other_sessions_ended"));
    } catch { showOrganizerSettingsStatus(t("ui.could_not_end_the_other_sessions")); }
  };
  reminderToggle.addEventListener("change", handleReminderToggle);
  morningTimeInput.addEventListener("change", saveReminderSettings);
  eveningTimeInput.addEventListener("change", saveReminderSettings);
  notificationPrivacyInput.addEventListener("change", saveReminderSettings);
  refreshTimezoneButton.addEventListener("click", refreshReminderTimezone);
  testNotificationButton.addEventListener("click", sendTestNotification);
  closeCalendarEditorButton.addEventListener("click", closeCalendarEditor);
  calendarEditorBackdrop.addEventListener("click", closeCalendarEditor);
  saveCalendarButton.addEventListener("click", saveCalendarFromEditor);
  deleteCalendarButton.addEventListener("click", deleteCalendarFromEditor);
  calendarIconOptions.addEventListener("click", handleCalendarIconChoice);
  profileTabs.forEach((button) => {
    button.addEventListener("click", () => showProfilePage(button.dataset.profileTab));
  });
  themeChoices.forEach((button) => {
    button.addEventListener("click", () => applyTheme(button.dataset.themeChoice, { save: true }));
  });
  accentChoices.forEach((button) => {
    button.addEventListener("click", () => applyAccent(button.dataset.accentChoice, { save: true }));
  });
  systemTheme.addEventListener("change", () => {
    if (state.theme === "system") applyTheme("system");
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (dateActions.hidePopover && dateActions.matches(":popover-open")) {
      dateActions.hidePopover();
      return;
    }
    if (dateSelection && !organizerDialog.open && !organizerSearch.open) {
      event.preventDefault();
      cancelDateSelection();
      return;
    }
    if (calendarEditorModal.classList.contains("is-open")) {
      closeCalendarEditor();
      return;
    }
    if (taskModal.classList.contains("is-open")) {
      closeTaskEditor();
      return;
    }
    if (activeModal === "day") closeDayModal();
    if (activeModal === "profile") closeProfileModal();
  });

  energyRange.addEventListener("input", () => {
    const entry = ensureEntry(selectedKey);
    entry.energy = Number(energyRange.value);
    entry.updatedAt = new Date().toISOString();
    energyValue.textContent = entry.energy;
    saveState();
  });

  dayNotes.addEventListener("compositionstart", () => {
    isNotesComposing = true;
    clearTimeout(notesCloudSaveTimer);
    notesCloudSaveTimer = null;
  });

  dayNotes.addEventListener("compositionend", () => {
    isNotesComposing = false;
    saveNotesDraft({ cloudDelay: 1400 });
  });

  dayNotes.addEventListener("input", () => {
    saveNotesDraft({ cloudDelay: isNotesComposing ? null : 1400 });
  });

  dayNotes.addEventListener("blur", () => {
    isNotesComposing = false;
    saveNotesDraft({ cloudDelay: 100 });
  });

  window.addEventListener("online", handleAppResume);
  window.addEventListener("storage", (event) => {
    if (bootstrapUserId && event.key === protection.revokedKey(storageKey) && event.newValue) {
      authBlocked = true;
      showSignedOut(t("auth.session.ended"));
      return;
    }
    if (bootstrapUserId && event.key === protection.lockStateKey(storageKey) && currentSession &&
      protection.readLock(localStorage, storageKey).locked && !screenLocked) {
      lockOrganizerScreen({ persist: false });
      return;
    }
    if (bootstrapUserId && event.key === storageKey && event.newValue === null) {
      showSignedOut(t("auth.session.ended"));
      return;
    }
    if (!bootstrapUserId || event.key !== storageKey || !event.newValue || isCloudBusy) return;
    void readSharedProgress().catch(reportProgressStorageError);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      backgroundedAt = Date.now();
      backgroundedTick = performance.now();
      rememberActivity();
      return;
    }
    resumeProtectedScreen();
  });
  window.addEventListener("pagehide", () => {
    if (!currentSession) return;
    if (backgroundedAt === null) {
      backgroundedAt = Date.now();
      backgroundedTick = performance.now();
      rememberActivity();
    }
    setAuthenticatedUi(false);
    closePrivateSurfaces();
  });
  window.addEventListener("pageshow", (event) => { if (event.persisted) void restoreProtectedPage(); });
  for (const event of ["pointerdown", "keydown", "input"]) {
    window.addEventListener(event, () => {
      if (Date.now() - (protection.readLock(localStorage, storageKey).lastActive || 0) > 5000) rememberActivity();
    }, { capture: true });
  }
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", (event) => {
      if (event.data?.type === "CREST_PUSH_SUBSCRIPTION_CHANGED") {
        refreshNotificationSubscription({ showStatus: true });
      }
    });
  }

  async function initializeAuth() {
    authClient.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        if (!processingRecovery) {
          authBlocked = true;
          showSignedOut(t("ui.you_signed_out"));
        }
        return;
      }
      if (event === "INITIAL_SESSION" || event === "PASSWORD_RECOVERY" || processingRecovery || recoverySession ||
        sessionStorage.getItem(recoveryGuard) || authBlocked || !session) return;
      if (event === "TOKEN_REFRESHED") {
        if (currentSession?.user.id === session.user.id) currentSession = session;
        renderAccount();
        return;
      }
      if (event === "SIGNED_IN" && (!currentSession || currentSession.user.id !== session.user.id)) {
        const epoch = authEpoch;
        setTimeout(() => { if (epoch === authEpoch) activateSession(session, { opening: true }); }, 0);
      }
    });
    if (await handleRecoveryReturn()) return;
    if (authBlocked) { showSignedOut(t("auth.session.ended")); return; }
    const epoch = authEpoch;
    try {
      const { data, error } = await authClient.auth.getSession();
      if (epoch !== authEpoch) return;
      if (error) {
        if (protection.invalidSession(error)) endInvalidSession();
        else showSignedOut(t("ui.could_not_verify_your_account_check_your"), "error");
      } else if (data.session) {
        activateSession(data.session, { opening: true });
      } else showSignedOut(t("ui.sign_in_to_open_your_calendar"));
    } catch {
      if (epoch === authEpoch) showSignedOut(t("ui.could_not_verify_your_account_check_your"), "error");
    }
  }

  function activateSession(session, { opening = false } = {}) {
    if (authBlocked || recoverySession || sessionStorage.getItem(recoveryGuard)) return;
    currentSession = session;
    const userId = session.user.id;
    if (bootstrapUserId !== userId) {
      prepareAccountStorage(session.user);
      localStorage.setItem(activeUserStorageKey, userId);
      window.location.reload();
      return;
    }

    if (!state.profileName) {
      state.profileName = accountDisplayName(session.user);
      state.profileUpdatedAt = new Date().toISOString();
      saveState({ skipCloud: true });
    }

    const unlockedHandoff = sessionStorage.getItem(`${storageKey}:reauth-handoff-v2`) === "1";
    sessionStorage.removeItem(`${storageKey}:reauth-handoff-v2`);
    const record = protection.readLock(localStorage, storageKey);
    if (screenLocked || protection.checkLock(lockSettingValue(), record, Date.now(), { opening: opening && !unlockedHandoff })) {
      lockOrganizerScreen();
      return;
    }
    setAuthenticatedUi(true);
    rememberActivity();
    renderProfilePhoto();
    renderAccount();
    startAutoSync();
    pullCloudState({ auto: true, pushIfEmpty: true }).then(() => refreshNotificationSubscription());
  }

  function prepareAccountStorage(user) {
    const userKey = `crest-user-${user.id}`;
    if (localStorage.getItem(userKey)) return;

    let nextState = {};
    const legacy = readStoredState(legacyStorageKey);
    const legacyOwner = localStorage.getItem(legacyClaimedStorageKey);
    const canClaimLegacy = Boolean(legacy.syncCode) && !legacyOwner;
    if (canClaimLegacy) {
      nextState = legacy;
      localStorage.setItem(legacyClaimedStorageKey, user.id);
    } else {
      nextState.goals = [];
      nextState.goalsUpdatedAt = new Date().toISOString();
    }

    nextState.profileName ||= accountDisplayName(user);
    nextState.profileUpdatedAt ||= new Date().toISOString();
    nextState.useStarterTemplate = canClaimLegacy && nextState.useStarterTemplate === true;
    nextState.cloudRevision = canClaimLegacy ? Number(nextState.cloudRevision) || 0 : 0;
    localStorage.setItem(userKey, JSON.stringify(nextState));
  }

  function accountDisplayName(user) {
    const metadataName = String(user?.user_metadata?.display_name || "").trim();
    if (metadataName) return metadataName.slice(0, 40);
    const emailName = String(user?.email || "").split("@")[0].trim();
    return (emailName || t("ui.user")).slice(0, 40);
  }

  function showSignedOut(message, type) {
    authEpoch++;
    currentSession = null;
    setAuthenticatedUi(false);
    closePrivateSurfaces();
    if (cloudPullTimer) clearInterval(cloudPullTimer);
    clearTimeout(cloudSaveTimer);
    clearTimeout(notesCloudSaveTimer);
    cloudPullTimer = null;
    renderAccount();
    setAuthStatus(message, type);
  }

  function endInvalidSession() {
    authBlocked = true;
    if (bootstrapUserId) localStorage.setItem(protection.revokedKey(storageKey), "1");
    showSignedOut(t("auth.session.ended"), "error");
  }

  function setAuthenticatedUi(authenticated) {
    authScreen.hidden = authenticated;
    document.body.classList.toggle("is-authenticated", authenticated);
    appRoot.hidden = !authenticated;
    appRoot.inert = !authenticated;
    if (authenticated) appRoot.removeAttribute("aria-hidden");
    else appRoot.setAttribute("aria-hidden", "true");
  }

  function showAuthMode() {
    if (recoverySession || processingRecovery) return;
    showRecoveryForm(null);
    setAuthStatus(t("ui.sign_in_to_continue_on_any_device"));
    loginEmail.focus();
  }

  function showRecoveryForm(mode) {
    loginForm.hidden = Boolean(mode);
    loginTab.disabled = mode === "password";
    openRecovery.hidden = Boolean(mode);
    passkeyLogin.hidden = Boolean(mode) || !passkeyLoginAvailable;
    recoveryRequest.hidden = mode !== "request";
    recoveryPassword.hidden = mode !== "password";
    cancelRecovery.hidden = !mode;
    if (mode === "request") recoveryRequest.elements.email.focus();
    if (mode === "password") recoveryPassword.elements.password.focus();
  }

  async function requestPasswordRecovery(event) {
    event.preventDefault();
    if (processingRecovery || recoverySession) return;
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set("recovery", "1");
    setAuthBusy(true);
    try {
      await passwordRecoveryClient().auth.resetPasswordForEmail(recoveryRequest.elements.email.value.trim(), { redirectTo: url.href });
    } catch {
      // Do not distinguish known and unknown addresses in this response.
    } finally {
      setAuthBusy(false);
      setAuthStatus(t("auth.recovery.sent"));
    }
  }

  function passwordRecoveryClient() {
    if (recoveryClient) return recoveryClient;
    const transient = new Map();
    const verifier = recoveryStorageKey + "-code-verifier";
    recoveryClient = window.supabase.createClient(supabaseUrl, cloudPublishableKey, {
      auth: { storageKey: recoveryStorageKey, persistSession: true, autoRefreshToken: false,
        detectSessionInUrl: false, flowType: "pkce", storage: {
          getItem: key => key === verifier ? localStorage.getItem(key) : transient.get(key) ?? null,
          setItem: (key, value) => key === verifier ? localStorage.setItem(key, value) : transient.set(key, value),
          removeItem: key => key === verifier ? localStorage.removeItem(key) : transient.delete(key)
        } }
    });
    return recoveryClient;
  }

  async function handleRecoveryReturn() {
    const url = new URL(location.href);
    if (!url.searchParams.has("recovery") && !url.searchParams.has("code") && !url.searchParams.has("error") &&
      !/(?:^#|&)(?:access_token|error|type)=/.test(url.hash) && !sessionStorage.getItem(recoveryGuard)) return false;
    const code = url.searchParams.get("recovery") === "1" ? url.searchParams.get("code") : null;
    const interrupted = Boolean(sessionStorage.getItem(recoveryGuard));
    if (!interrupted && !code) {
      history.replaceState(history.state, "", location.pathname);
      showRecoveryForm("request");
      showSignedOut(t("auth.recovery.invalid"), "error");
      return true;
    }
    processingRecovery = true;
    sessionStorage.setItem(recoveryGuard, "1");
    history.replaceState(history.state, "", location.pathname);
    try {
      if (code) {
        const { data, error } = await passwordRecoveryClient().auth.exchangeCodeForSession(code);
        if (!error && data.session && data.redirectType === "recovery") {
          recoverySession = data.session;
          showRecoveryForm("password");
          setAuthStatus("");
          return true;
        }
      }
      await leaveRecovery("auth.recovery.invalid");
    } catch {
      await leaveRecovery("auth.recovery.invalid");
    } finally { processingRecovery = false; }
    return true;
  }

  async function leaveRecovery(message) {
    if (recoverySession || sessionStorage.getItem(recoveryGuard)) {
      const { error } = await passwordRecoveryClient().auth.signOut({ scope: "local" }).catch(error => ({ error }));
      if (error && !protection.invalidSession(error)) {
        setAuthStatus(t("auth.recovery.retry"), "error");
        return false;
      }
      sessionStorage.removeItem(recoveryGuard);
      recoverySession = null;
    }
    recoveryPassword.reset();
    showRecoveryForm(null);
    showSignedOut(message ? t(message) : t("ui.sign_in_to_open_your_calendar"), message === "auth.recovery.invalid" ? "error" : "");
    return true;
  }

  async function finishPasswordRecovery(event) {
    event.preventDefault();
    if (!recoverySession) return;
    const { password, confirmation } = recoveryPassword.elements;
    if (password.value !== confirmation.value) { setAuthStatus(t("ui.the_new_passwords_do_not_match"), "error"); return; }
    setAuthBusy(true);
    try {
      const { error } = await passwordRecoveryClient().auth.updateUser({ password: password.value });
      if (error) {
        if (protection.invalidSession(error)) await leaveRecovery("auth.recovery.invalid");
        else setAuthStatus(t("auth.recovery.retry"), "error");
        return;
      }
      await leaveRecovery("auth.recovery.done");
    } catch { setAuthStatus(t("auth.recovery.retry"), "error"); }
    finally { setAuthBusy(false); }
  }

  async function loginAccount(event) {
    event.preventDefault();
    if (recoverySession || processingRecovery || loginForm.hidden) return;
    setAuthBusy(true);
    setAuthStatus(t("ui.signing_in"));
    try {
      const { data, error } = await authClient.auth.signInWithPassword({
        email: loginEmail.value.trim(),
        password: loginPassword.value
      });
      if (error || !data.session) {
        setAuthStatus(authErrorMessage(error), "error");
        return;
      }
      unlockOrganizerScreen(data.session);
      setAuthStatus(t("ui.signed_in_loading_your_calendar"), "ok");
      activateSession(data.session);
    } catch { setAuthStatus(t("ui.could_not_verify_your_account_check_your"), "error"); }
    finally {
      loginPassword.value = "";
      setAuthBusy(false);
    }
  }

  async function logoutAccount() {
    logoutButton.disabled = true;
    deleteDeviceDataButton.disabled = true;
    setSyncStatus(t("ui.signing_out"), "busy");
    try {
      captureActiveNotesDraft();
      const synced = await pushCloudState({ forLogout: true });
      if (!synced) {
        setSyncStatus(t("ui.your_latest_changes_are_not_in_the"), "error");
      }
      await revokeDeviceNotification({ strict: false });
      const { error } = await authClient.auth.signOut({ scope: "local" });
      if (error) throw error;
      localStorage.removeItem(activeUserStorageKey);
      window.location.reload();
    } catch {
      setSyncStatus(t("ui.could_not_sign_out_check_your_connection"), "error");
      logoutButton.disabled = false;
      deleteDeviceDataButton.disabled = false;
    }
  }

  async function logoutAndDeleteDeviceData() {
    const userId = currentSession?.user?.id;
    if (!userId) return;
    const confirmed = window.confirm(
      t("ui.remove_the_calendar_notes_photo_and_settings")
    );
    if (!confirmed) return;

    logoutButton.disabled = true;
    deleteDeviceDataButton.disabled = true;
    setSyncStatus(t("ui.saving_all_changes_to_the_cloud_first"), "busy");
    captureActiveNotesDraft();
    const synced = await pushCloudState({ forLogout: true });
    if (!synced) {
      setSyncStatus(t("ui.removal_stopped_could_not_safely_save_your"), "error");
      logoutButton.disabled = false;
      deleteDeviceDataButton.disabled = false;
      return;
    }

    const notificationsRevoked = await revokeDeviceNotification({ strict: true });
    if (!notificationsRevoked) {
      setSyncStatus(t("ui.removal_stopped_could_not_revoke_notifications_for"), "error");
      logoutButton.disabled = false;
      deleteDeviceDataButton.disabled = false;
      return;
    }

    try {
      const deleted = await navigator.locks.request(`${storageKey}:local-progress`, async () => {
        await adoptSharedProgress();
        if (state.localSync?.pending || state.localSync?.inFlight || state.localSync?.conflict) return false;
        const { error } = await authClient.auth.signOut({ scope: "local" });
        if (error) throw error;
        showSignedOut(t("ui.you_signed_out"));
        await window.CrestBackupStorage.clear(storageKey);
        protection.destroyLocalData(localStorage, sessionStorage, userId);
        return true;
      });
      if (deleted) { window.location.reload(); return; }
      setSyncStatus(t("ui.removal_stopped_could_not_safely_save_your"), "error");
    } catch {
      if (currentSession) setSyncStatus(t("ui.removal_stopped_could_not_end_the_account"), "error");
      else setAuthStatus(t("auth.delete.incomplete"), "error");
    } finally {
      logoutButton.disabled = false;
      deleteDeviceDataButton.disabled = false;
    }
  }

  async function revokeDeviceNotification(options = {}) {
    let serverRevoked = true;
    let browserRevoked = true;
    const settings = getSyncSettings({ silent: true });
    if (state.notificationEndpoint) {
      if (!settings) {
        serverRevoked = false;
      } else {
        try {
          await cloudRequest("unsubscribe", settings, { endpoint: state.notificationEndpoint });
        } catch {
          serverRevoked = false;
        }
      }
    }

    try {
      if ("serviceWorker" in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) browserRevoked = await subscription.unsubscribe();
      }
    } catch {
      browserRevoked = false;
    }

    if (serverRevoked || browserRevoked) {
      state.remindersEnabled = false;
    }
    if (serverRevoked) {
      delete state.notificationEndpoint;
    }
    if (serverRevoked || browserRevoked) {
      await persistProgress().catch(reportProgressStorageError);
    }
    return options.strict ? serverRevoked && browserRevoked : true;
  }

  async function saveProfileName() {
    const name = profileNameInput.value.trim();
    if (name.length < 2) {
      setSyncStatus(t("ui.your_name_must_contain_at_least_characters"), "error");
      return;
    }
    saveProfileNameButton.disabled = true;
    const { error } = await authClient.auth.updateUser({ data: { display_name: name } });
    saveProfileNameButton.disabled = false;
    if (error) {
      setSyncStatus(t("ui.could_not_save_your_name_check_your"), "error");
      return;
    }
    state.profileName = name.slice(0, 40);
    state.profileUpdatedAt = new Date().toISOString();
    saveState();
    renderProfilePhoto();
    setSyncStatus(t("ui.name_saved_it_will_appear_on_all"), "ok");
  }

  function setAuthBusy(busy) {
    authScreen.querySelectorAll("input, button").forEach((element) => {
      element.disabled = busy;
    });
  }

  function setAuthStatus(message, type) {
    authStatus.textContent = message;
    authStatus.className = `auth-status ${type || ""}`.trim();
  }

  function authErrorMessage(error) {
    const message = String(error?.message || "").toLowerCase();
    if (message.includes("rate limit")) return t("ui.too_many_emails_were_sent_wait_about");
    if (message.includes("invalid login credentials")) return t("ui.incorrect_email_or_password");
    if (message.includes("email not confirmed")) return t("ui.confirm_your_email_using_the_link_in");
    if (message.includes("already registered") || message.includes("already been registered")) return t("ui.this_email_is_already_registered_use_the");
    if (message.includes("password")) return t("ui.your_password_must_contain_at_least_characters");
    if (message.includes("email")) return t("ui.check_your_email_address");
    return t("ui.could_not_complete_the_action_check_your");
  }

  function buildPlannedDays() {
    const result = [];
    const current = new Date(planStartDate);
    while (current <= planEndDate) {
      result.push(buildDay(new Date(current)));
      current.setDate(current.getDate() + 1);
    }
    return result;
  }

  function buildDay(date) {
    const key = formatKey(date);
    if (state.useStarterTemplate === false) {
      return {
        key,
        date: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
        focus: "Без фокуса",
        tasks: []
      };
    }
    const day = date.getDay();
    const weekIndex = Math.floor((date - planStartDate) / 604800000);
    const isSportDay = [1, 3, 6].includes(day);
    const isRestDay = day === 0;
    const isDeepDay = [2, 4].includes(day);
    const productFocus = productFocusFor(date, weekIndex);
    const botFocus = botFocusFor(date, weekIndex);

    const tasks = [
      {
        id: "cold",
        title: "Холодный душ",
        meta: "2-4 минуты. Главное - отметить выполнение, без насилия над собой.",
        type: "habit"
      },
      {
        id: "english",
        title: "Английский",
        meta: "15 минут: слова, listening или короткий текст.",
        type: "habit"
      },
      {
        id: "design",
        title: "Веб-дизайн",
        meta: "60 минут подготовки к конкурсу: один экран, разбор референса или практика.",
        type: "work"
      }
    ];

    if (isSportDay) {
      tasks.push({
        id: "sport",
        title: "Спорт",
        meta: "45-60 минут: база, техника, растяжка в конце.",
        type: "sport"
      });
    }

    if (!isRestDay) {
      tasks.push({
        id: "product",
        title: productFocus.title,
        meta: productFocus.meta,
        type: "work"
      });
    }

    tasks.push({
      id: "bot",
      title: botFocus.title,
      meta: botFocus.meta,
      type: "work"
    });

    if (isRestDay) {
      tasks.push({
        id: "review",
        title: "Недельный обзор",
        meta: "20 минут: что работает, что перегружает, что переносим.",
        type: "habit"
      });
    }

    return {
      key,
      date,
      focus: focusFor(date, weekIndex, isRestDay, isDeepDay),
      tasks
    };
  }

  function focusFor(date, weekIndex, isRestDay, isDeepDay) {
    if (formatKey(date) === "2026-07-04") return "Запустить систему и сделать первый контакт с планом";
    if (isRestDay) return "Восстановление, обзор недели и поддержка привычек";
    if (weekIndex === 0) return isDeepDay ? "Собрать базу продукта и MVP" : "Войти в ритм без перегруза";
    if (weekIndex === 1) return isDeepDay ? "Первые бизнесы и прототип чат-бота" : "Закрепить ежедневные блоки";
    if (weekIndex === 2) return isDeepDay ? "Продажи, обратная связь и улучшение MVP" : "Держать стабильность";
    if (weekIndex === 3) return isDeepDay ? "Довести продукт до предложения" : "Собрать результаты в понятную систему";
    return "Финиш месяца и подготовка следующего цикла";
  }

  function productFocusFor(date, weekIndex) {
    const day = date.getDay();
    const weekPlans = [
      [
        ["Идея продукта", "45 минут: выбрать 1 нишу и 1 простую проблему бизнеса."],
        ["Оффер продукта", "60 минут: сформулировать, что ты продаешь и какой результат обещаешь."],
        ["Список бизнесов", "45 минут: найти 10 мест, куда можно обратиться."],
        ["Скрипт предложения", "45 минут: написать короткое сообщение и устный питч."],
        ["Первые 2 контакта", "30-45 минут: написать или зайти в 2 бизнеса."]
      ],
      [
        ["Уточнить оффер", "45 минут: сделать предложение более конкретным после первых реакций."],
        ["5 новых контактов", "60 минут: отправить сообщения или зайти в бизнесы."],
        ["Мини-презентация", "60 минут: собрать 1 страницу с пользой, ценой и примерами."],
        ["Разбор отказов", "30 минут: выписать возражения и ответы."],
        ["Следующие 5 контактов", "60 минут: продолжить продажи без ожидания идеальности."]
      ],
      [
        ["Пилотное предложение", "60 минут: предложить дешевый или тестовый запуск."],
        ["Дожим теплых", "45 минут: написать тем, кто уже ответил."],
        ["Улучшить пример", "60 минут: сделать мокап, демо или маленький результат."],
        ["Еще 5 контактов", "60 минут: расширить список и обратиться."],
        ["Финансы", "30 минут: прописать цену, оплату и что входит."]
      ],
      [
        ["Собрать кейс", "45 минут: оформить все, что уже сделал, в понятный пример."],
        ["10 контактов", "75 минут: активный день outreach."],
        ["Переговоры", "45 минут: подготовить ответы, условия и следующий шаг."],
        ["Упаковка", "60 минут: довести презентацию и оффер."],
        ["Итоги продаж", "30 минут: цифры, выводы, следующий месяц."]
      ],
      [
        ["Финальный рывок", "60 минут: выбрать один самый вероятный путь к оплате."],
        ["Контакты и follow-up", "60 минут: написать всем теплым лидам."]
      ]
    ];
    const pool = weekPlans[Math.min(weekIndex, weekPlans.length - 1)];
    const index = Math.max(0, Math.min(pool.length - 1, day - 1));
    return { title: pool[index][0], meta: pool[index][1] };
  }

  function botFocusFor(date, weekIndex) {
    const day = date.getDay();
    const map = [
      [
        ["MVP чат-бота", "60 минут: определить пользователей, 3 главных сценария и ограничения."],
        ["Архитектура бота", "60 минут: расписать команды, данные и ответы."],
        ["Прототип диалогов", "60 минут: написать основные ветки общения."],
        ["Техстек MVP", "45 минут: выбрать стек и минимальный способ запуска."],
        ["План разработки", "45 минут: разбить MVP на задачи."]
      ],
      [
        ["Скелет MVP", "75 минут: создать базовую структуру и первый сценарий."],
        ["Сценарии бота", "60 минут: добавить 2-3 ключевых ответа."],
        ["Данные университета", "60 минут: подготовить тестовую базу вопросов."],
        ["Проверка диалогов", "45 минут: пройти путь пользователя."],
        ["Сборка демо", "60 минут: показать минимальный рабочий поток."]
      ],
      [
        ["Улучшить ответы", "60 минут: сделать ответы короче и полезнее."],
        ["Логика состояний", "75 минут: обработать ошибки и непонятные запросы."],
        ["Тесты сценариев", "45 минут: проверить 10 типовых вопросов."],
        ["Мини-админка", "60 минут: решить, как обновлять вопросы/ответы."],
        ["Демо для обратной связи", "60 минут: подготовить показ."]
      ],
      [
        ["Полировка MVP", "75 минут: убрать грубые места и повторения."],
        ["Онбординг", "60 минут: сделать первое сообщение и меню."],
        ["Сбор обратной связи", "45 минут: дать попробовать 1-2 людям."],
        ["Исправления", "60 минут: внести улучшения по фидбеку."],
        ["План следующего месяца", "45 минут: что нужно после MVP."]
      ],
      [
        ["Финиш MVP", "75 минут: собрать рабочую демо-версию."],
        ["Документация", "45 минут: записать, как запускать и что умеет бот."]
      ]
    ];
    const pool = map[Math.min(weekIndex, map.length - 1)];
    const index = day === 0 ? pool.length - 1 : Math.max(0, Math.min(pool.length - 1, day - 1));
    return { title: pool[index][0], meta: pool[index][1] };
  }

  function defaultCalendars() {
    return [
      {
        id: "tasks",
        name: "Дела",
        icon: "list",
        color: calendarBlue,
        description: "Задачи и проекты",
        system: true
      },
      {
        id: "habits",
        name: "Привычки",
        icon: "repeat",
        color: calendarBlue,
        description: "Полезные привычки",
        system: true
      },
      {
        id: "sport",
        name: "Спорт",
        icon: "sport",
        color: calendarBlue,
        description: "Тренировки и форма",
        system: true
      }
    ];
  }

  function defaultContentTemplates() {
    return [
      {
        id: "content-template-story",
        title: "Личная история",
        format: "Reels",
        hook: "Я долго не рассказывал об этом, но...",
        body: "1. Ситуация до изменения\n2. Момент, когда всё изменилось\n3. Что я сделал\n4. Результат и честный вывод",
        system: true
      },
      {
        id: "content-template-breakdown",
        title: "Полезный разбор",
        format: "Shorts",
        hook: "Вот почему у тебя не получается...",
        body: "1. Назвать проблему\n2. Показать типичную ошибку\n3. Дать 3 конкретных шага\n4. Короткий итог",
        system: true
      },
      {
        id: "content-template-challenge",
        title: "Путь или челлендж",
        format: "TikTok",
        hook: "День 1: проверяю, смогу ли я...",
        body: "1. Цель челленджа\n2. Что произошло сегодня\n3. Трудность или неожиданность\n4. Следующий шаг",
        system: true
      }
    ];
  }

  function calendars() {
    if (!Array.isArray(state.calendars) || !state.calendars.length) {
      state.calendars = defaultCalendars();
    }
    return state.calendars;
  }

  function calendarById(id) {
    return calendars().find((calendar) => calendar.id === id) || calendars()[0];
  }

  function activeCalendar() {
    const calendar = calendarById(state.activeCalendarId);
    if (state.activeCalendarId !== calendar.id) state.activeCalendarId = calendar.id;
    return calendar;
  }

  function calendarStore(calendarId = activeCalendar().id) {
    state.calendarData = state.calendarData && typeof state.calendarData === "object" ? state.calendarData : {};
    if (!state.calendarData[calendarId] || typeof state.calendarData[calendarId] !== "object") {
      state.calendarData[calendarId] = { dayPlans: {}, entries: {}, updatedAt: new Date().toISOString() };
    }
    const store = state.calendarData[calendarId];
    store.dayPlans = store.dayPlans && typeof store.dayPlans === "object" ? store.dayPlans : {};
    store.entries = store.entries && typeof store.entries === "object" ? store.entries : {};
    return store;
  }

  function effectiveDay(day) {
    const custom = calendarStore().dayPlans[day.key];
    if (!custom) return day;
    return {
      ...day,
      focus: custom.focus || day.focus,
      tasks: Array.isArray(custom.tasks) ? custom.tasks : day.tasks
    };
  }

  function dayForDate(date, calendarId = activeCalendar().id) {
    const key = formatKey(date);
    const normalizedDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const starterEnabled = state.useStarterTemplate !== false;
    const inStarterRange = normalizedDate >= planStartDate && normalizedDate <= planEndDate;
    const sourceDay = inStarterRange
      ? (plannedDays.find((item) => item.key === key) || buildDay(normalizedDate))
      : null;
    let focus = "Без фокуса";
    let tasks = [];

    if (calendarId === "tasks" && sourceDay) {
      focus = sourceDay.focus;
      tasks = sourceDay.tasks.filter((task) => !["habit", "sport"].includes(task.type));
    } else if (calendarId === "habits" && starterEnabled) {
      focus = "Ритм и забота о себе";
      tasks = [
        {
          id: "cold",
          title: "Холодный душ",
          meta: "2-4 минуты. Главное - отметить выполнение, без насилия над собой.",
          type: "habit"
        },
        {
          id: "english",
          title: "Английский",
          meta: "15 минут: слова, listening или короткий текст.",
          type: "habit"
        }
      ];
      if (normalizedDate.getDay() === 0) {
        tasks.push({
          id: "review",
          title: "Недельный обзор",
          meta: "20 минут: что работает, что перегружает, что переносим.",
          type: "habit"
        });
      }
    } else if (calendarId === "sport" && starterEnabled) {
      focus = "Тренировка и восстановление";
      if ([1, 3, 6].includes(normalizedDate.getDay())) {
        tasks = [{
          id: "sport",
          title: "Спорт",
          meta: "45-60 минут: база, техника, растяжка в конце.",
          type: "sport"
        }];
      }
    }

    return { key, date: normalizedDate, focus, tasks: cloneTasks(tasks) };
  }

  function dayForKey(key, calendarId = activeCalendar().id) {
    const parts = key.split("-").map(Number);
    if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) {
      return dayForDate(today, calendarId);
    }
    return dayForDate(new Date(parts[0], parts[1] - 1, parts[2]), calendarId);
  }

  function ensureDayPlan(key, calendarId = activeCalendar().id) {
    const day = dayForKey(key, calendarId);
    const store = calendarStore(calendarId);
    if (!store.dayPlans[key]) {
      store.dayPlans[key] = {
        focus: day.focus,
        tasks: cloneTasks(day.tasks),
        updatedAt: new Date().toISOString()
      };
      store.updatedAt = new Date().toISOString();
    }
    return store.dayPlans[key];
  }

  function cloneTasks(tasks) {
    return tasks.map((task) => ({ ...task }));
  }

  function restoreLegacyLockedDays() {
    const lockedDays = state.lockedDays && typeof state.lockedDays === "object" ? state.lockedDays : {};
    const keys = Object.keys(lockedDays);
    delete state.lockedDays;
    if (!keys.length) return false;

    const migrationTime = new Date().toISOString();
    state.dayPlans = state.dayPlans && typeof state.dayPlans === "object" ? state.dayPlans : {};

    keys.forEach((key) => {
      const snapshot = lockedDays[key];
      if (!isDateKey(key) || !snapshot || typeof snapshot !== "object") return;
      const restoredAt = typeof snapshot.lockedAt === "string" ? snapshot.lockedAt : migrationTime;
      const baseDay = legacyDayForKey(key);
      const existingPlan = state.dayPlans[key] && typeof state.dayPlans[key] === "object"
        ? state.dayPlans[key]
        : {};
      state.dayPlans[key] = {
        ...existingPlan,
        focus: typeof snapshot.focus === "string"
          ? snapshot.focus
          : (existingPlan.focus || baseDay.focus),
        tasks: Array.isArray(snapshot.tasks)
          ? cloneTasks(snapshot.tasks)
          : (Array.isArray(existingPlan.tasks) ? cloneTasks(existingPlan.tasks) : cloneTasks(baseDay.tasks)),
        updatedAt: restoredAt
      };

      if (snapshot.entry && typeof snapshot.entry === "object") {
        state[key] = {
          ...JSON.parse(JSON.stringify(snapshot.entry)),
          updatedAt: restoredAt
        };
      }
    });

    return true;
  }

  function migrateState({ persist = true } = {}) {
    for (const key of ["habitsV2", "habitMarksV2", "restV2"]) {
      if (!state[key] || typeof state[key] !== "object" || Array.isArray(state[key])) state[key] = {};
    }
    const fallbackUpdatedAt = state.localUpdatedAt || new Date().toISOString();
    state.profileName = String(state.profileName || "").trim().slice(0, 40);
    if (typeof state.useStarterTemplate !== "boolean") state.useStarterTemplate = false;
    state.dayPlans = state.dayPlans && typeof state.dayPlans === "object" ? state.dayPlans : {};
    restoreLegacyLockedDays();
    migrateLegacyCalendarData(fallbackUpdatedAt);
    state.schemaVersion = 35;
    state.calendars = normalizeCalendars(state.calendars);
    state.activeCalendarId = calendarById(state.activeCalendarId || "tasks").id;
    state.taskTypes = normalizeTaskTypes(state.taskTypes);
    state.reminderMorning = validTime(state.reminderMorning) ? state.reminderMorning : "10:00";
    state.reminderEvening = validTime(state.reminderEvening) ? state.reminderEvening : "16:00";
    state.reminderTimezone = state.reminderTimezone || detectedTimezone();
    state.notificationPrivacy = state.notificationPrivacy === "detailed" ? "detailed" : "neutral";
    state.remindersEnabled = Boolean(state.remindersEnabled);
    state.cloudRevision = Number(state.cloudRevision) || 0;
    state.activeWorkspace = "planning";

    calendars().forEach((calendar) => {
      const store = calendarStore(calendar.id);
      if (!store.updatedAt) store.updatedAt = fallbackUpdatedAt;
      Object.values(store.dayPlans).forEach((plan) => {
        if (plan && !plan.updatedAt) plan.updatedAt = fallbackUpdatedAt;
      });
      Object.values(store.entries).forEach((entry) => {
        if (entry && !entry.updatedAt) entry.updatedAt = fallbackUpdatedAt;
      });
    });

    delete state.syncUrl;
    delete state.syncKey;
    if (persist) localStorage.setItem(storageKey, JSON.stringify(state));
  }

  function migrateLegacyCalendarData(fallbackUpdatedAt) {
    if (state.calendarData && typeof state.calendarData === "object") {
      // Some old exports contain both storage formats. Keep explicit entries; fill only missing history.
      importLegacyDayRecords(state.calendarData, state.dayPlans, state, fallbackUpdatedAt);
      delete state.dayPlans;
      Object.keys(state).filter(isDateKey).forEach((key) => delete state[key]);
      return;
    }

    const stores = {
      tasks: { dayPlans: {}, entries: {}, updatedAt: fallbackUpdatedAt },
      habits: { dayPlans: {}, entries: {}, updatedAt: fallbackUpdatedAt },
      sport: { dayPlans: {}, entries: {}, updatedAt: fallbackUpdatedAt }
    };
    importLegacyDayRecords(stores, state.dayPlans, state, fallbackUpdatedAt, state.useStarterTemplate);
    state.calendarData = stores;
    state.calendars = normalizeCalendars(state.calendars);
    state.activeCalendarId ||= "tasks";
    state.calendarsUpdatedAt ||= fallbackUpdatedAt;
    delete state.dayPlans;
    Object.keys(state).filter(isDateKey).forEach((key) => delete state[key]);
  }

  function importLegacyDayRecords(stores, sourcePlans, sourceEntries, fallbackUpdatedAt, includeStarter = false) {
    const keys = new Set([
      ...(includeStarter ? plannedDays.map((day) => day.key) : []),
      ...Object.keys(sourcePlans || {}), ...Object.keys(sourceEntries).filter(isDateKey)
    ]);

    keys.forEach((key) => {
      if (!isDateKey(key)) return;
      const baseDay = legacyDayForKey(key);
      const custom = sourcePlans?.[key] && typeof sourcePlans[key] === "object" ? sourcePlans[key] : {};
      const allTasks = Array.isArray(custom.tasks) ? cloneTasks(custom.tasks) : includeStarter ? cloneTasks(baseDay.tasks) : [];
      const sourceEntry = sourceEntries[key] && typeof sourceEntries[key] === "object"
        ? sourceEntries[key]
        : { tasks: {}, energy: 5, notes: "", updatedAt: fallbackUpdatedAt };
      const groups = {
        tasks: allTasks.filter((task) => !["habit", "sport"].includes(task.type)),
        habits: allTasks.filter((task) => task.type === "habit"),
        sport: allTasks.filter((task) => task.type === "sport")
      };

      Object.entries(groups).forEach(([calendarId, tasks]) => {
        const store = stores[calendarId] ||= { dayPlans: {}, entries: {}, updatedAt: fallbackUpdatedAt };
        store.dayPlans ||= {};
        store.entries ||= {};
        store.dayPlans[key] ??= {
          focus: calendarId === "tasks"
            ? (custom.focus || baseDay.focus)
            : (calendarId === "habits" ? "Ритм и забота о себе" : "Тренировка и восстановление"),
          tasks: cloneTasks(tasks),
          updatedAt: custom.updatedAt || fallbackUpdatedAt
        };
        const taskIds = new Set(tasks.map((task) => task.id));
        const completed = {};
        Object.entries(sourceEntry.tasks || {}).forEach(([taskId, done]) => {
          if (taskIds.has(taskId) || (calendarId === "tasks" && !allTasks.some((task) => task.id === taskId))) {
            Object.defineProperty(completed, taskId, { value: Boolean(done), enumerable: true, writable: true, configurable: true });
          }
        });
        store.entries[key] ??= {
          tasks: completed,
          energy: calendarId === "tasks" ? Number(sourceEntry.energy) || 5 : 5,
          notes: calendarId === "tasks" ? String(sourceEntry.notes || "") : "",
          updatedAt: sourceEntry.updatedAt || fallbackUpdatedAt
        };
      });
    });

  }

  function legacyDayForKey(key) {
    const planned = plannedDays.find((item) => item.key === key);
    if (planned) return planned;
    const parts = key.split("-").map(Number);
    const date = parts.length === 3 && parts.every(Number.isFinite)
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date(today);
    return { key: formatKey(date), date, focus: "Без фокуса", tasks: [] };
  }

  function normalizeCalendars(value) {
    const source = Array.isArray(value) ? value : defaultCalendars();
    const seen = new Set();
    const result = source
      .filter((calendar) => calendar && typeof calendar === "object")
      .map((calendar) => ({
        id: String(calendar.id || `calendar-${Date.now()}-${Math.random().toString(16).slice(2)}`),
        name: String(calendar.name || "Календарь").trim().slice(0, 24) || "Календарь",
        icon: calendarIconNames().includes(calendar.icon) ? calendar.icon : "calendar",
        color: calendarBlue,
        description: String(calendar.description || "Личный календарь").trim().slice(0, 48),
        system: Boolean(calendar.system)
      }))
      .filter((calendar) => {
        if (seen.has(calendar.id)) return false;
        seen.add(calendar.id);
        return true;
      });
    const defaults = defaultCalendars();
    const defaultIds = new Set(defaults.map((calendar) => calendar.id));
    const normalizedDefaults = defaults.map((calendar) => {
      const existing = result.find((item) => item.id === calendar.id);
      return existing ? { ...existing, system: true } : calendar;
    });
    return [
      ...normalizedDefaults,
      ...result.filter((calendar) => !defaultIds.has(calendar.id))
    ];
  }

  function defaultTaskTypes() {
    return [
      { id: "habit", name: "Привычка", color: "#2f7d5a", system: true },
      { id: "work", name: "Работа", color: "#286fb4", system: true },
      { id: "sport", name: "Спорт", color: "#b76032", system: true },
      { id: "personal", name: "Личное", color: "#7b61a8", system: true }
    ];
  }

  function normalizeTaskTypes(value) {
    const source = Array.isArray(value) ? value : defaultTaskTypes();
    const seen = new Set();
    const result = source
      .filter((type) => type && typeof type === "object")
      .map((type) => ({
        id: String(type.id || `type-${Date.now()}-${Math.random().toString(16).slice(2)}`),
        name: String(type.name || "Другое").trim().slice(0, 24) || "Другое",
        color: validCalendarColor(type.color) ? type.color : "#4d6b78",
        system: Boolean(type.system)
      }))
      .filter((type) => {
        if (seen.has(type.id)) return false;
        seen.add(type.id);
        return true;
      });
    const defaults = defaultTaskTypes();
    const defaultIds = new Set(defaults.map((type) => type.id));
    const normalizedDefaults = defaults.map((type) => {
      const existing = result.find((item) => item.id === type.id);
      return existing ? { ...existing, system: true } : type;
    });
    return [
      ...normalizedDefaults,
      ...result.filter((type) => !defaultIds.has(type.id))
    ];
  }

  function taskTypes() {
    state.taskTypes = normalizeTaskTypes(state.taskTypes);
    return state.taskTypes;
  }

  function validCalendarColor(value) {
    return /^#[0-9a-f]{6}$/i.test(String(value || ""));
  }

  function detectedTimezone() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Moscow";
    } catch (error) {
      return "Europe/Moscow";
    }
  }

  function currentDayDate(reference = new Date(), timezone = state.reminderTimezone) {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: timezone || detectedTimezone(),
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).formatToParts(reference);
      const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
      return new Date(Number(values.year), Number(values.month) - 1, Number(values.day));
    } catch (error) {
      return new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
    }
  }

  function isDateKey(key) {
    return /^\d{4}-\d{2}-\d{2}$/.test(key);
  }

  function validTime(value) {
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ""));
  }

  function taskScheduleTime(task) {
    if (Object.hasOwn(task, "startTime") || Object.hasOwn(task, "endTime")) {
      return {
        start: validTime(task.startTime) ? task.startTime : "",
        end: validTime(task.endTime) ? task.endTime : ""
      };
    }
    const time = String(task.meta || "").match(/(?:^|\s)([01]?\d|2[0-3]):([0-5]\d)(?:\s*[-–—]\s*([01]?\d|2[0-3]):([0-5]\d))?(?!\d)/);
    if (!time) return { start: "", end: "" };
    return {
      start: `${time[1].padStart(2, "0")}:${time[2]}`,
      end: time[3] ? `${time[3].padStart(2, "0")}:${time[4]}` : ""
    };
  }

  function scheduleInterval(task) {
    const { start, end } = taskScheduleTime(task);
    if (!start || !end || start === end) return null;
    const startMinutes = Number(start.slice(0, 2)) * 60 + Number(start.slice(3));
    const endMinutes = Number(end.slice(0, 2)) * 60 + Number(end.slice(3));
    return { start: startMinutes, end: endMinutes + (endMinutes < startMinutes ? 1440 : 0) };
  }

  function occupiedScheduleIntervals(date, sourceKey, taskId, sourceCalendarId) {
    const blocks = [];
    for (const offset of [-1, 0, 1]) {
      const day = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
      for (const calendar of calendars()) {
        const plan = effectiveDayForCalendar(dayForDate(day, calendar.id), calendar.id);
        for (const task of plan.tasks) {
          if (!taskVisibleDuringRest(task, calendar.id, restFor(plan.key))) continue;
          if (plan.key === sourceKey && task.id === taskId && calendar.id === sourceCalendarId) continue;
          const interval = scheduleInterval(task);
          if (!interval) continue;
          blocks.push({ start: interval.start + offset * 1440, end: interval.end + offset * 1440 });
        }
      }
    }
    return blocks.sort((a, b) => a.start - b.start);
  }

  function nextFreeScheduleStart(interval, occupied) {
    const duration = interval.end - interval.start;
    let gapStart = 0;
    let best = null;
    const considerGap = (gapEnd) => {
      const lastStart = Math.min(1439, gapEnd - duration);
      if (lastStart < gapStart) return;
      const start = Math.min(lastStart, Math.max(gapStart, interval.start));
      if (best === null || Math.abs(start - interval.start) <= Math.abs(best - interval.start)) best = start;
    };
    for (const block of occupied) {
      if (block.end <= gapStart) continue;
      considerGap(block.start);
      gapStart = block.end;
      if (gapStart >= 1440) return best;
    }
    considerGap(Infinity);
    return best;
  }

  function showTaskTimeConflict(interval, occupied) {
    const start = nextFreeScheduleStart(interval, occupied);
    taskConflict.hidden = false;
    taskConflictMessage.textContent = start === null
      ? t("ui.this_time_overlaps_another_task_there_is")
      : t("ui.this_time_overlaps_another_task");
    useSuggestedTime.hidden = start === null;
    if (start === null) return;
    const clock = (minutes) =>
      `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    const end = start + interval.end - interval.start;
    useSuggestedTime.textContent = t("ui.choose", { p0: clock(start), p1: clock(end) });
    useSuggestedTime.onclick = () => {
      taskStartInput.value = clock(start);
      taskEndInput.value = clock(end);
      clearTaskScheduleFeedback();
    };
  }

  function refreshCurrentDate() {
    now = new Date();
    const nextToday = currentDayDate(now);
    if (formatKey(nextToday) === formatKey(today)) return false;
    if (selectedKey === formatKey(today) && !taskModal.classList.contains("is-open")) {
      captureActiveNotesDraft();
      dayNotes.blur();
      selectedKey = formatKey(nextToday);
      if (formatKey(calendarAnchor) === formatKey(today)) calendarAnchor = nextToday;
      persistCalendarView();
    }
    today = nextToday;
    renderCalendar();
    renderStats();
    if (organizerSearch.open) organizerSearch.dispatchEvent(new Event("search-data-change"));
    if (organizerPage === "analytics") renderAnalytics();
    return true;
  }

  function startDateWatcher() {
    clearInterval(dateWatchTimer);
    dateWatchTimer = setInterval(refreshCurrentDate, 60000);
  }

  function handleAppResume() {
    if (screenLocked || authBlocked || appRoot.inert) return;
    refreshCurrentDate();
    pullCloudState({ auto: true });
      refreshNotificationSubscription();
  }

  function openRequestedDay() {
    const requested = new URLSearchParams(window.location.search).get("date");
    if (!requested || !isDateKey(requested)) return;
    const requestedDay = dayForKey(requested);
    if (formatKey(requestedDay.date) !== requested) return;
    openDay(requested);
    const url = new URL(window.location.href);
    url.searchParams.delete("date");
    window.history.replaceState({}, "", url);
  }

  function defaultGoals() {
    return [
      { id: "sport", kicker: "Спорт", title: "3 раза в неделю" },
      { id: "english", kicker: "Английский", title: "15 минут в день" },
      { id: "design", kicker: "Веб-дизайн", title: "1 час в день" },
      { id: "product", kicker: "Продукт", title: "первые клиенты" },
      { id: "mvp", kicker: "MVP", title: "чат-бот для вуза" }
    ];
  }

  function goals() {
    if (!Array.isArray(state.goals)) {
      state.goals = state.useStarterTemplate === false ? [] : defaultGoals();
    }
    return state.goals;
  }

  function calendarIconNames() {
    return ["list", "repeat", "sport", "study", "target", "calendar"];
  }

  function calendarIconSvg(name) {
    const paths = {
      list: '<path d="M9 6h11M9 12h11M9 18h11"></path><path d="M4 6h.01M4 12h.01M4 18h.01"></path>',
      repeat: '<path d="m17 2 4 4-4 4"></path><path d="M3 11V9a3 3 0 0 1 3-3h15"></path><path d="m7 22-4-4 4-4"></path><path d="M21 13v2a3 3 0 0 1-3 3H3"></path>',
      sport: '<path d="M6.5 6.5h11v11h-11z"></path><path d="M2 9v6M22 9v6M4 7v10M20 7v10"></path>',
      study: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path>',
      target: '<circle cx="12" cy="12" r="9"></circle><circle cx="12" cy="12" r="5"></circle><circle cx="12" cy="12" r="1"></circle>',
      calendar: '<path d="M8 2v4M16 2v4M3 9h18"></path><rect x="3" y="4" width="18" height="17" rx="2"></rect>'
    };
    return `<svg aria-hidden="true" viewBox="0 0 24 24">${paths[name] || paths.calendar}</svg>`;
  }

  function streakFlameSvg(streak) {
    return `
      <svg class="calendar-streak-flame ${streakLevelClass(streak)}" aria-hidden="true" viewBox="0 0 24 24">
        <path class="flame-outer" d="M12.1 22c-4.1 0-7.1-2.8-7.1-6.8 0-2.8 1.5-5 3.7-7.3.5 1.7 1.5 2.6 2.5 3.2-.3-3.3 1.1-6.2 4.2-9.1.5 3.4 2 5.1 3.1 6.5 1 1.3 1.8 2.5 1.8 4.8 0 5.1-3.7 8.7-8.2 8.7Z"></path>
        <path class="flame-inner" d="M12.2 19c-1.8 0-3.1-1.2-3.1-3 0-1.3.7-2.3 1.7-3.4.3.9.8 1.5 1.5 1.9-.1-1.7.6-3.2 2.1-4.7.3 1.8 1.1 2.7 1.6 3.5.5.7.8 1.3.8 2.4 0 2-1.8 3.3-4.6 3.3Z"></path>
      </svg>
    `;
  }

  function renderCalendarNavigation() {
    const current = activeCalendar();
    calendarTabs.innerHTML = "";
    calendars().forEach((calendar) => {
      const button = document.createElement("button");
      const active = calendar.id === current.id;
      button.type = "button";
      button.className = `calendar-tab ${active ? "is-active" : ""}`;
      button.style.setProperty("--calendar-color", calendar.color);
      button.dataset.calendarId = calendar.id;
      button.setAttribute("aria-pressed", String(active));
      button.setAttribute(
        "aria-label",
        active ? t("ui.manage_the_calendar", { p0: calendarName(calendar) }) : t("ui.open_the_calendar", { p0: calendarName(calendar) })
      );
      button.title = active ? t("ui.edit_or_delete_this_calendar") : t("ui.open", { p0: calendarName(calendar) });
      const streak = calculateCalendarStreak(calendar.id);
      button.innerHTML = `
        ${calendarIconSvg(calendar.icon)}
        <span class="calendar-tab-name">${escapeHtml(calendarName(calendar))}</span>
        <span class="calendar-tab-streak" aria-label="${t("ui.streak", { p2: streak, p3: dayWord(streak) })}">
          ${streakFlameSvg(streak)}
          <strong>${streak}</strong>
        </span>
      `;
      button.addEventListener("click", () => {
        if (calendar.id === state.activeCalendarId) {
          openCalendarEditor(calendar.id);
          return;
        }
        switchCalendar(calendar.id);
      });
      calendarTabs.appendChild(button);
    });

    activeCalendarIcon.innerHTML = calendarIconSvg(current.icon);
    activeCalendarIcon.style.setProperty("--calendar-color", current.color);
    activeCalendarTitle.textContent = calendarName(current);
    activeCalendarLabel.textContent = calendarDescription(current);
    document.documentElement.style.setProperty("--calendar-accent", current.color);
    renderProfileCalendarSummary();

    requestAnimationFrame(() => centerActiveCalendarTab("smooth"));
  }

  function centerActiveCalendarTab(behavior = "smooth") {
    const activeButton = calendarTabs.querySelector(".calendar-tab.is-active");
    if (!activeButton || calendarTabs.scrollWidth <= calendarTabs.clientWidth) return;
    const centeredLeft = activeButton.offsetLeft - (calendarTabs.clientWidth - activeButton.offsetWidth) / 2;
    calendarTabs.scrollTo({ left: Math.max(0, centeredLeft), behavior });
  }

  function switchCalendar(calendarId) {
    if (!calendars().some((calendar) => calendar.id === calendarId)) return;
    captureActiveNotesDraft();
    dayNotes.blur();
    closeTaskEditor();
    isEditingDay = false;
    state.activeCalendarId = calendarId;
    state.activeCalendarUpdatedAt = new Date().toISOString();
    saveState();
    renderCalendarNavigation();
    renderCalendar();
    renderStats();
    if (activeModal === "day") renderDay();
  }

  function renderProfileCalendarSummary() {
    if (!profileCalendarSummary) return;
    profileCalendarSummary.innerHTML = "";
    calendars().forEach((calendar) => {
      const day = effectiveDayForCalendar(dayForDate(today, calendar.id), calendar.id);
      const entry = readEntryForCalendar(day.key, calendar.id);
      const done = day.tasks.filter((task) => entry.tasks[task.id]).length;
      const row = document.createElement("button");
      row.type = "button";
      row.className = "profile-calendar-row";
      row.style.setProperty("--calendar-color", calendar.color);
      row.innerHTML = `
        <span class="profile-calendar-row-icon">${calendarIconSvg(calendar.icon)}</span>
        <span><strong>${escapeHtml(calendarName(calendar))}</strong><small>${t("ui.of_today", { p2: done, p3: day.tasks.length })}</small></span>
        <span class="profile-calendar-row-count">${day.tasks.length - done}</span>
      `;
      row.addEventListener("click", () => {
        switchCalendar(calendar.id);
        closeProfileModal();
      });
      profileCalendarSummary.appendChild(row);
    });
  }

  function effectiveDayForCalendar(day, calendarId) {
    const custom = calendarStore(calendarId).dayPlans[day.key];
    if (!custom) return day;
    return {
      ...day,
      focus: custom.focus || day.focus,
      tasks: Array.isArray(custom.tasks) ? custom.tasks : day.tasks
    };
  }

  function showProfilePage(pageName) {
    activeProfilePage = ["overview", "goals", "reminders", "settings"].includes(pageName)
      ? pageName
      : "overview";
    profileTabs.forEach((button) => {
      const active = button.dataset.profileTab === activeProfilePage;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    profilePages.forEach((page) => {
      const active = page.dataset.profilePage === activeProfilePage;
      page.classList.toggle("is-active", active);
      page.hidden = !active;
    });
    if (activeProfilePage === "settings") {
      renderCalendarSettings();
      renderTaskTypeSettings();
    }
  }

  function renderCalendarSettings() {
    if (!calendarSettingsList) return;
    calendarSettingsList.innerHTML = "";
    calendars().forEach((calendar) => {
      const row = document.createElement("div");
      row.className = "calendar-settings-row";
      row.style.setProperty("--calendar-color", calendar.color);
      row.innerHTML = `
        <span class="calendar-settings-icon">${calendarIconSvg(calendar.icon)}</span>
        <span class="calendar-settings-copy">
          <strong>${escapeHtml(calendarName(calendar))}</strong>
          <small>${calendar.system ? t("ui.default_calendar") : t("ui.custom_calendar")}</small>
        </span>
        <button class="icon-button calendar-edit-button" type="button" aria-label="${t("ui.edit_the_calendar", { p3: escapeAttribute(calendarName(calendar)) })}" title="${t("ui.edit")}">
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 20h9"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z"></path></svg>
        </button>
      `;
      row.querySelector(".calendar-edit-button").addEventListener("click", () => openCalendarEditor(calendar.id));
      calendarSettingsList.appendChild(row);
    });
  }

  function openCalendarEditor(calendarId = null) {
    const calendar = calendarId ? calendarById(calendarId) : null;
    editingCalendarId = calendar ? calendar.id : null;
    selectedCalendarIcon = calendar?.icon || "calendar";
    calendarEditorTitle.textContent = calendar ? t("ui.manage_calendar") : t("ui.new_calendar");
    calendarNameInput.value = calendar?.name || "";
    saveCalendarButton.textContent = calendar ? t("ui.save") : t("ui.create_calendar");
    deleteCalendarButton.hidden = !calendar || calendar.system;
    calendarIconOptions.querySelectorAll("[data-calendar-icon]").forEach((button) => {
      button.innerHTML = calendarIconSvg(button.dataset.calendarIcon);
      button.classList.toggle("is-selected", button.dataset.calendarIcon === selectedCalendarIcon);
    });
    calendarEditorModal.classList.add("is-open");
    calendarEditorModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    requestAnimationFrame(() => calendarNameInput.focus());
  }

  function closeCalendarEditor() {
    calendarEditorModal.classList.remove("is-open");
    calendarEditorModal.setAttribute("aria-hidden", "true");
    editingCalendarId = null;
    if (!dayModal.classList.contains("is-open") && !profileModal.classList.contains("is-open")) {
      document.body.classList.remove("modal-open");
    }
  }

  function handleCalendarIconChoice(event) {
    const button = event.target.closest("[data-calendar-icon]");
    if (!button) return;
    selectedCalendarIcon = button.dataset.calendarIcon;
    calendarIconOptions.querySelectorAll("[data-calendar-icon]").forEach((item) => {
      item.classList.toggle("is-selected", item === button);
    });
  }

  function saveCalendarFromEditor() {
    const name = calendarNameInput.value.trim().slice(0, 24);
    if (!name) {
      calendarNameInput.focus();
      return;
    }
    const timestamp = new Date().toISOString();
    if (editingCalendarId) {
      const calendar = calendars().find((item) => item.id === editingCalendarId);
      if (!calendar) return;
      calendar.name = name;
      calendar.icon = selectedCalendarIcon;
      calendar.color = calendarBlue;
      calendar.description = calendar.system ? calendar.description : "Личный календарь";
    } else {
      const id = `calendar-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      state.calendars.push({
        id,
        name,
        icon: selectedCalendarIcon,
        color: calendarBlue,
        description: "Личный календарь",
        system: false
      });
      state.calendarData[id] = { dayPlans: {}, entries: {}, updatedAt: timestamp };
      state.activeCalendarId = id;
      state.activeCalendarUpdatedAt = timestamp;
    }
    state.calendarsUpdatedAt = timestamp;
    saveState();
    closeCalendarEditor();
    renderCalendarNavigation();
    renderCalendarSettings();
    renderCalendar();
    renderStats();
  }

  function deleteCalendarFromEditor() {
    const calendar = calendars().find((item) => item.id === editingCalendarId);
    if (!calendar || calendar.system) return;
    if (!window.confirm(t("ui.delete_and_all_its_entries", { p0: calendarName(calendar) }))) return;
    state.calendars = calendars().filter((item) => item.id !== calendar.id);
    delete state.calendarData[calendar.id];
    const timestamp = new Date().toISOString();
    if (state.activeCalendarId === calendar.id) {
      state.activeCalendarId = "tasks";
      state.activeCalendarUpdatedAt = timestamp;
    }
    state.calendarsUpdatedAt = timestamp;
    saveState();
    closeCalendarEditor();
    renderCalendarNavigation();
    renderCalendarSettings();
    renderCalendar();
    renderStats();
  }

  function renderCalendar() {
    cancelCalendarPress();
    renderDateSelection();
    const previousRings = new Map([...calendarGrid.querySelectorAll(".day-ring-value")].map((ring) =>
      [ring.closest("[data-date]").dataset.date, ring.getAttribute("stroke-dasharray")]));
    calendarScaleInput.value = calendarScale;
    document.querySelectorAll("[data-calendar-scale]").forEach((button) => {
      button.setAttribute("aria-pressed", String(calendarScale === button.dataset.calendarScale));
    });
    calendarGrid.innerHTML = "";
    const { dates, periods, offset, title } = calendarPeriod(calendarAnchor, calendarScale);
    monthTitle.textContent = title;
    calendarGrid.dataset.scale = calendarScale;
    calendarWeekdays.hidden = calendarScale !== "month" && calendarScale !== "week";
    const periodLabel = { day: t("ui.day"), week: t("ui.week"), month: t("ui.month"), quarter: t("ui.quarter"), year: t("ui.year"), years: t("ui.period") };
    const previousLabel = calendarScale === "week" ? t("ui.previous_week") : t("ui.previous", { p0: periodLabel[calendarScale] });
    const nextLabel = calendarScale === "week" ? t("ui.next_week") : t("ui.next", { p0: periodLabel[calendarScale] });
    previousMonthButton.setAttribute("aria-label", previousLabel);
    previousMonthButton.title = previousLabel;
    nextMonthButton.setAttribute("aria-label", nextLabel);
    nextMonthButton.title = nextLabel;
    const addSpacer = () => {
      const spacer = document.createElement("div");
      spacer.className = "day-cell is-empty";
      calendarGrid.appendChild(spacer);
    };
    for (let i = 0; i < offset; i += 1) addSpacer();
    dates.forEach((date) => {
      const day = dayForDate(date);
      const button = document.createElement("button");
      const rows = agendaRows(day.key);
      const status = calendarDayStatus({ tasks: rows }, { tasks: Object.fromEntries(rows.map((item) => [item.id, item.done])) });
      button.type = "button";
      button.dataset.date = day.key;
      button.className = `day-cell is-${status.kind} ${day.key === formatKey(today) ? "is-today" : ""}`;
      button.classList.toggle("is-selected", !dateSelection && day.key === selectedKey);
      if (dateSelection?.mode === "compareDay") {
        button.classList.toggle("is-range-edge", day.key === dateSelection.source || day.key === dateSelection.first);
      } else if (dateSelection?.first) {
        const [start, end] = [dateSelection.first, dateSelection.last || dateSelection.first].sort();
        button.classList.toggle("is-in-range", day.key >= start && day.key <= end);
        button.classList.toggle("is-range-edge", day.key === start || day.key === end);
      }
      button.setAttribute("aria-pressed", String(dateSelection
        ? button.classList.contains("is-range-edge") : day.key === selectedKey));
      if (!dateSelection) {
        button.setAttribute("aria-controls", "calendarDateActions");
        button.setAttribute("aria-expanded", "false");
      }
      if (day.key === formatKey(today)) button.setAttribute("aria-current", "date");
      button.setAttribute("aria-label", `${formatDate(day.date)}, ${weekdayLabel(day.date)}, ${status.label}`);
      button.innerHTML = `
        <span class="day-number">
          ${status.ratio === null ? "" : `<svg class="day-progress-ring" viewBox="0 0 40 40" aria-hidden="true">
            <circle class="day-ring-track" cx="20" cy="20" r="17" pathLength="100"></circle>
            <circle class="day-ring-value" cx="20" cy="20" r="17" pathLength="100"
              stroke-dasharray="${status.ratio * 100} 100" transform="rotate(-90 20 20)"></circle>
          </svg>`}
          <span>${day.date.getDate()}</span>
        </span>
      `;
      button.addEventListener("click", (event) => {
        if (event.detail && calendarEventIsTouch(event) && performance.now() < calendarTouchClickBlockedUntil) return;
        if (dateSelection) { pickCalendarDate(day.key); return; }
        openDay(day.key);
        if (event.detail === 0) calendarGrid.querySelector(`[data-date="${day.key}"]`)?.focus({ preventScroll: true });
      });
      button.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        if (!dateSelection && !calendarEventIsTouch(event)) openDateActions(day.key);
      });
      button.addEventListener("keydown", (event) => {
        if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
          event.preventDefault();
          if (!dateSelection) openDateActions(day.key, { keyboard: true });
        }
      });
      calendarGrid.appendChild(button);
      const ring = button.querySelector(".day-ring-value");
      const previous = previousRings.get(day.key);
      if (ring && previous !== ring.getAttribute("stroke-dasharray") && (previous || ring.getAttribute("stroke-dasharray") !== "0 100")) {
        playMotion(ring, [{ strokeDasharray: previous || "0 100" },
          { strokeDasharray: ring.getAttribute("stroke-dasharray") }], 500);
      }
    });
    if (calendarScale === "month") {
      const trailing = (7 - ((offset + dates.length) % 7)) % 7;
      for (let i = 0; i < trailing; i += 1) addSpacer();
    }
    periods.forEach(({ date, label, scale }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "calendar-period-cell";
      button.textContent = label;
      button.addEventListener("click", () => selectCalendarPeriod(date, scale));
      calendarGrid.appendChild(button);
    });
    renderDay();
  }

  function calendarPeriod(anchor, scale) {
    const year = anchor.getFullYear();
    const month = anchor.getMonth();
    const date = anchor.getDate();
    const result = { dates: [], periods: [], offset: 0, title: "" };
    const days = (start, length) => Array.from({ length }, (_, index) =>
      new Date(start.getFullYear(), start.getMonth(), start.getDate() + index));
    if (scale === "day") {
      result.dates = [anchor];
      result.title = formatFullDate(anchor);
    } else if (scale === "week") {
      const start = new Date(year, month, date - mondayIndex(anchor));
      result.dates = days(start, 7);
      const end = result.dates[6];
      const firstLabel = start.getFullYear() !== end.getFullYear()
        ? `${formatDate(start)} ${start.getFullYear()}`
        : start.getMonth() !== end.getMonth() ? formatDate(start) : start.getDate();
      result.title = i18n.language() === "en" ? `${formatDate(start)} – ${formatFullDate(end)}`
        : `${firstLabel}–${formatDate(end)} ${end.getFullYear()}`;
    } else if (scale === "month") {
      const start = new Date(year, month, 1);
      result.dates = days(start, new Date(year, month + 1, 0).getDate());
      result.offset = mondayIndex(start);
      result.title = `${monthLabel(start)} ${year}`;
    } else if (scale === "years") {
      const firstYear = 1000 + Math.floor((year - 1000) / 5) * 5;
      result.periods = Array.from({ length: 5 }, (_, index) => {
        const label = String(firstYear + index);
        return { date: new Date(Number(label), 0, 1), label, scale: "year" };
      });
      result.title = `${firstYear}–${firstYear + 4}`;
    } else {
      const quarter = Math.floor(month / 3);
      const firstMonth = scale === "quarter" ? quarter * 3 : 0;
      result.periods = Array.from({ length: scale === "quarter" ? 3 : 12 }, (_, index) => {
        const itemMonth = firstMonth + index;
        const date = new Date(year, itemMonth, 1);
        return { date, label: monthLabel(date), scale: "month" };
      });
      result.title = scale === "quarter" ? t("ui.q", { p0: quarter + 1, p1: year }) : String(year);
    }
    return result;
  }

  function readCalendarView() {
    const dateFor = (key) => {
      if (!isDateKey(key) || Number(key.slice(0, 4)) < 1000) return null;
      const [year, month, day] = key.split("-").map(Number);
      const date = new Date(year, month - 1, day);
      return formatKey(date) === key ? date : null;
    };
    try {
      const value = JSON.parse(localStorage.getItem(calendarViewKey));
      const selected = dateFor(value?.selected);
      if (selected) return { selected: value.selected, anchor: dateFor(value.anchor) || selected,
        scale: calendarScales.includes(value.scale) ? value.scale : "month" };
    } catch { /* View storage is optional. */ }
    return { selected: formatKey(today), anchor: today, scale: "month" };
  }

  function persistCalendarView() {
    if (dateSelection) return;
    try {
      localStorage.setItem(calendarViewKey, JSON.stringify({ selected: selectedKey, anchor: formatKey(calendarAnchor), scale: calendarScale }));
    } catch { /* Navigation still works without view storage. */ }
  }

  function setCalendarScale(scale) {
    if (!calendarScales.includes(scale) || calendarScale === scale) return;
    calendarScale = scale;
    calendarScaleInput.value = scale;
    if (!dateSelection && scale === "day" && formatKey(calendarAnchor) !== selectedKey) {
      openDay(formatKey(calendarAnchor), { render: false });
    }
    persistCalendarView();
    renderCalendar();
    animateCalendar([{ opacity: 0.6, transform: "scale(.98)" }, { opacity: 1, transform: "scale(1)" }]);
  }

  function selectCalendarPeriod(date, scale) {
    if (dateSelection) calendarAnchor = date;
    else openDay(formatKey(date), { render: false });
    setCalendarScale(scale);
  }

  function changeCalendarPeriod(offset) {
    const year = calendarAnchor.getFullYear();
    const month = calendarAnchor.getMonth();
    const date = calendarAnchor.getDate();
    const months = { month: 1, quarter: 3, year: 12, years: 60 };
    const next = calendarScale === "day" || calendarScale === "week"
      ? new Date(year, month, date + offset * (calendarScale === "day" ? 1 : 7))
      : new Date(year, month + offset * months[calendarScale], 1);
    if (next.getFullYear() < 1000 || next.getFullYear() > 9999) return;
    if (calendarScale === "day" && !dateSelection) openDay(formatKey(next));
    else {
      calendarAnchor = next;
      persistCalendarView();
      renderCalendar();
    }
    animateCalendar([{ transform: `translateX(${offset * 20}px)`, opacity: 0.65 },
      { transform: "translateX(0)", opacity: 1 }]);
  }

  function animateCalendar(keyframes) {
    playMotion(calendarGrid, keyframes, 350);
  }

  function goToToday() {
    if (dateSelection) {
      calendarAnchor = today;
      renderCalendar();
    } else openDay(formatKey(today));
  }

  function calendarEventIsTouch(event) {
    return event.pointerType === "touch" || event.sourceCapabilities?.firesTouchEvents ||
      (!event.pointerType && (calendarTouchStart || performance.now() < calendarTouchClickBlockedUntil));
  }

  function cancelCalendarPress() {
    if (calendarTouchStart) {
      clearTimeout(calendarTouchStart.pressTimer);
      calendarTouchStart.cancelled = true;
    }
    dateActions.hidePopover?.();
  }

  function handleCalendarTouchStart(event) {
    clearTimeout(calendarTouchStart?.pressTimer);
    if (calendarTouchStart?.opened) dateActions.hidePopover?.();
    if (event.touches.length === 2) {
      const distance = calendarPinchDistance(event.touches);
      calendarTouchStart = { distance, initialDistance: distance };
      return;
    }
    if (event.touches.length !== 1) {
      calendarTouchStart = null;
      return;
    }
    const touch = event.touches[0];
    calendarTouchClickBlockedUntil = 0;
    const anchor = event.target.closest("button[data-date]");
    const start = { x: touch.clientX, y: touch.clientY, anchor };
    calendarTouchStart = start;
    if (anchor && !dateSelection) start.pressTimer = setTimeout(() => {
      if (calendarTouchStart !== start || start.cancelled || dateSelection || !anchor.isConnected) return;
      start.opened = true;
      openDateActions(anchor.dataset.date);
    }, 550);
  }

  function calendarPinchDistance(touches) {
    return Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
  }

  function handleCalendarTouchMove(event) {
    const start = calendarTouchStart;
    if (start && !start.initialDistance && event.touches.length === 1) {
      const { clientX, clientY } = event.touches[0];
      if (Math.hypot(clientX - start.x, clientY - start.y) > 10) cancelCalendarPress();
    }
    if (event.touches.length !== 2 || !calendarTouchStart?.initialDistance) return;
    if (event.cancelable) event.preventDefault();
    calendarTouchStart.distance = calendarPinchDistance(event.touches);
  }

  function handleCalendarTouchEnd(event) {
    if (!calendarTouchStart) return;
    const start = calendarTouchStart;
    calendarTouchStart = null;
    clearTimeout(start.pressTimer);
    if (start.opened || start.cancelled || start.initialDistance) {
      calendarTouchClickBlockedUntil = performance.now() + 500;
    }
    if (start.opened && !start.cancelled) {
      if (event.cancelable) event.preventDefault();
      return;
    }
    if (start.initialDistance) {
      if (event.cancelable) event.preventDefault();
      const factor = start.distance / start.initialDistance;
      if (factor > 1.2 || factor < 0.8) {
        const index = calendarScales.indexOf(calendarScale) + (factor < 0.8 ? 1 : -1);
        setCalendarScale(calendarScales[index]);
      }
      return;
    }
    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) <= Math.abs(deltaY)) {
      if (start.cancelled && event.cancelable) event.preventDefault();
      return;
    }
    if (event.cancelable) event.preventDefault();
    changeCalendarPeriod(deltaX < 0 ? 1 : -1);
  }

  function openDay(key, { render = true } = {}) {
    captureActiveNotesDraft();
    dayNotes.blur();
    closeTaskEditor();
    selectedKey = key;
    calendarAnchor = dayForKey(key).date;
    persistCalendarView();
    isEditingDay = false;
    if (render) renderCalendar();
  }

  function closeDayModal() {
    closeTaskEditor();
    activeModal = null;
    document.body.classList.remove("modal-open");
  }

  function openProfile() {
    activeModal = "profile";
    showProfilePage("settings");
    document.querySelector("#hapticToggle").checked = state.haptics !== false;
    document.querySelector("#organizerSettingsStatus").hidden = true;
    document.querySelector("#registerPasskey").hidden = !currentSession || passkeyLogin.hidden;
    document.querySelector("#signOutOthers").hidden = !currentSession;
    document.querySelector("#showOrganizerDevices").hidden = !currentSession;
    document.querySelector("#showOrganizerAgents").hidden = !currentSession;
    lockSetting.disabled = !currentSession;
    lockSetting.value = localStorage.getItem(`${storageKey}:lock-v2`) || "0";
    renderStats();
    renderGoals();
    renderCalendarSettings();
    renderTaskTypeSettings();
    renderProfilePhoto();
    renderAccount();
    profileModal.classList.add("is-open");
    profileModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    closeProfile.focus();
  }

  function closeProfileModal() {
    activeModal = null;
    profileModal.classList.remove("is-open");
    profileModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
  }

  function handlePhotoChange(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return;

    const reader = new FileReader();
    reader.addEventListener("load", () => {
      normalizeAvatar(reader.result)
        .then((avatarDataUrl) => {
          state.profilePhoto = avatarDataUrl;
          state.profilePhotoVersion = 5;
          state.profileUpdatedAt = new Date().toISOString();
          saveState();
          renderProfilePhoto();
        })
        .finally(() => {
          photoInput.value = "";
        });
    });
    reader.readAsDataURL(file);
  }

  function normalizeAvatar(source) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.addEventListener("load", () => {
        const size = 512;
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        const crop = findAvatarCrop(image);

        canvas.width = size;
        canvas.height = size;
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.drawImage(image, crop.x, crop.y, crop.size, crop.size, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.9));
      });
      image.addEventListener("error", reject);
      image.src = source;
    });
  }

  function findAvatarCrop(image) {
    const sampleMax = 420;
    const scale = Math.min(1, sampleMax / Math.max(image.naturalWidth, image.naturalHeight));
    const sampleWidth = Math.max(1, Math.round(image.naturalWidth * scale));
    const sampleHeight = Math.max(1, Math.round(image.naturalHeight * scale));
    const sampleCanvas = document.createElement("canvas");
    const sampleContext = sampleCanvas.getContext("2d", { willReadFrequently: true });

    sampleCanvas.width = sampleWidth;
    sampleCanvas.height = sampleHeight;
    sampleContext.drawImage(image, 0, 0, sampleWidth, sampleHeight);

    const data = sampleContext.getImageData(0, 0, sampleWidth, sampleHeight).data;
    const background = averageCornerColor(data, sampleWidth, sampleHeight);
    let minX = sampleWidth;
    let minY = sampleHeight;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < sampleHeight; y += 1) {
      for (let x = 0; x < sampleWidth; x += 1) {
        const index = (y * sampleWidth + x) * 4;
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];
        const a = data[index + 3];

        if (isPhotoContent(r, g, b, a, background)) {
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        }
      }
    }

    if (maxX < minX || maxY < minY) {
      return centerSquareCrop(image.naturalWidth, image.naturalHeight);
    }

    const padding = Math.max(maxX - minX, maxY - minY) * 0.08;
    minX = Math.max(0, minX - padding);
    minY = Math.max(0, minY - padding);
    maxX = Math.min(sampleWidth, maxX + padding);
    maxY = Math.min(sampleHeight, maxY + padding);

    const contentWidth = maxX - minX;
    const contentHeight = maxY - minY;
    const centerX = (minX + maxX) / 2 / scale;
    const centerY = (minY + maxY) / 2 / scale;
    const contentRatio = contentHeight / Math.max(1, contentWidth);
    const inverseRatio = contentWidth / Math.max(1, contentHeight);

    if (contentRatio > 1.14) {
      const sourceSize = Math.min(contentWidth * 1.08 / scale, image.naturalWidth, image.naturalHeight);
      const topY = Math.max(0, minY / scale - sourceSize * 0.04);
      return squareCropAt(centerX - sourceSize / 2, topY, sourceSize, image.naturalWidth, image.naturalHeight);
    }

    if (inverseRatio > 1.14) {
      const sourceSize = Math.min(contentHeight * 1.08 / scale, image.naturalWidth, image.naturalHeight);
      return squareCropAround(centerX, centerY, sourceSize, image.naturalWidth, image.naturalHeight);
    }

    const sourceSize = Math.min(Math.max(contentWidth, contentHeight) * 1.08 / scale, image.naturalWidth, image.naturalHeight);
    return squareCropAround(centerX, centerY, sourceSize, image.naturalWidth, image.naturalHeight);
  }

  function averageCornerColor(data, width, height) {
    const points = [
      [0, 0],
      [width - 1, 0],
      [0, height - 1],
      [width - 1, height - 1]
    ];
    const color = { r: 0, g: 0, b: 0 };

    points.forEach(([x, y]) => {
      const index = (y * width + x) * 4;
      color.r += data[index];
      color.g += data[index + 1];
      color.b += data[index + 2];
    });

    return {
      r: color.r / points.length,
      g: color.g / points.length,
      b: color.b / points.length
    };
  }

  function isPhotoContent(r, g, b, a, background) {
    if (a < 30) return false;
    const distance = Math.hypot(r - background.r, g - background.g, b - background.b);
    const veryLightNeutral = r > 185 && g > 185 && b > 185 && Math.abs(r - g) < 24 && Math.abs(g - b) < 24;
    const saturated = Math.max(r, g, b) - Math.min(r, g, b) > 32;
    const darkEnough = r < 170 || g < 170 || b < 170;

    return distance > 34 && !veryLightNeutral && (saturated || darkEnough);
  }

  function centerSquareCrop(width, height) {
    const size = Math.min(width, height);
    return {
      x: Math.max(0, (width - size) / 2),
      y: Math.max(0, (height - size) / 2),
      size
    };
  }

  function squareCropAround(centerX, centerY, size, width, height) {
    const cropSize = Math.min(size, width, height);
    const maxX = width - cropSize;
    const maxY = height - cropSize;
    return {
      x: clamp(centerX - cropSize / 2, 0, maxX),
      y: clamp(centerY - cropSize / 2, 0, maxY),
      size: cropSize
    };
  }

  function squareCropAt(x, y, size, width, height) {
    const cropSize = Math.min(size, width, height);
    return {
      x: clamp(x, 0, width - cropSize),
      y: clamp(y, 0, height - cropSize),
      size: cropSize
    };
  }

  function renderProfilePhoto() {
    const photo = state.profilePhoto;
    const hasPhoto = Boolean(photo);
    const name = state.profileName || (currentSession ? accountDisplayName(currentSession.user) : t("ui.user"));
    profileTitle.textContent = t("ui.settings");
    profileNameInput.value = name;
    avatarFallback.textContent = name.trim().charAt(0).toUpperCase() || "C";
    profilePhoto.src = hasPhoto ? photo : "";
    profilePhoto.hidden = !hasPhoto;
    profileButtonPhoto.src = hasPhoto ? photo : "";
    profileButtonPhoto.hidden = !hasPhoto;
    avatarFallback.hidden = hasPhoto;
    profileButton.classList.toggle("has-photo", hasPhoto);
    avatarButton.classList.toggle("has-photo", hasPhoto);
    fitPhotoButton.disabled = !hasPhoto;
  }

  function applyTheme(theme, options = {}) {
    const selectedTheme = appearance.theme(theme);
    const root = document.documentElement;
    if (!reducedMotion.matches && root.dataset.theme !== (selectedTheme === "dark" ||
        (selectedTheme === "system" && systemTheme.matches) ? "dark" : "light")) root.classList.add("theme-fade");
    appearance.applyTheme(selectedTheme);

    themeChoices.forEach((button) => {
      const isSelected = button.dataset.themeChoice === selectedTheme;
      button.classList.toggle("is-active", isSelected);
      button.setAttribute("aria-pressed", String(isSelected));
    });

    if (options.save) {
      state.theme = selectedTheme;
      state.themeUpdatedAt = new Date().toISOString();
      saveState();
    }
  }

  function applyAccent(accent, { save = false } = {}) {
    const selected = appearance.accent(accent);
    document.documentElement.dataset.accent = selected;
    accentChoices.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.accentChoice === selected));
    });
    if (save) {
      state.accent = selected;
      state.accentUpdatedAt = new Date().toISOString();
      saveState();
    }
  }

  function fitCurrentPhoto() {
    if (!state.profilePhoto) return;
    zoomAvatar(state.profilePhoto, 1.28)
      .then((avatarDataUrl) => {
        state.profilePhoto = avatarDataUrl;
        state.profilePhotoVersion = 5;
        state.profileUpdatedAt = new Date().toISOString();
        saveState();
        renderProfilePhoto();
      })
      .catch(() => {});
  }

  function zoomAvatar(source, factor) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.addEventListener("load", () => {
        const size = 512;
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        const sourceSize = Math.min(image.naturalWidth, image.naturalHeight) / factor;
        const sourceX = (image.naturalWidth - sourceSize) / 2;
        const sourceY = (image.naturalHeight - sourceSize) / 2;

        canvas.width = size;
        canvas.height = size;
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.drawImage(image, sourceX, sourceY, sourceSize, sourceSize, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.9));
      });
      image.addEventListener("error", reject);
      image.src = source;
    });
  }

  function normalizeStoredProfilePhoto() {
    if (!state.profilePhoto || state.profilePhotoVersion === 5) return;
    normalizeAvatar(state.profilePhoto)
      .then((avatarDataUrl) => {
        state.profilePhoto = avatarDataUrl;
        state.profilePhotoVersion = 5;
        state.profileUpdatedAt = new Date().toISOString();
        saveState();
        renderProfilePhoto();
      })
      .catch(() => {});
  }

  function renderDay() {
    const sourceDay = dayForKey(selectedKey);
    const day = effectiveDay(sourceDay);
    const entry = ensureEntry(sourceDay.key);
    const status = dayStatus(day, entry);
    selectedWeekday.textContent = weekdayLabel(sourceDay.date);
    selectedDayNumber.textContent = sourceDay.date.getDate();
    const dateLabel = sourceDay.date.getFullYear() !== today.getFullYear() ? formatFullDate(sourceDay.date) : formatDate(sourceDay.date);
    selectedDate.textContent = `${dateLabel}, ${i18n.date(sourceDay.date, { weekday: "long" })}`;
    selectedCalendarName.textContent = calendarName(activeCalendar());
    loadPill.textContent = status.label;
    loadPill.className = `load-pill ${status.kind}`;
    dayFocus.textContent = day.focus === "Без фокуса" && !calendarStore(activeCalendar().id).dayPlans[sourceDay.key]?.focus
      ? t("ui.no_focus_set") : day.focus;
    editDayButton.textContent = isEditingDay ? t("ui.done") : t("ui.edit");
    dayFocus.contentEditable = isEditingDay ? "true" : "false";
    dayFocus.classList.toggle("is-editable", isEditingDay);
    dayFocus.setAttribute("aria-label", isEditingDay ? t("ui.edit_daily_focus") : t("ui.daily_focus"));
    addTaskButton.hidden = false;
    energyRange.value = entry.energy;
    energyRange.disabled = false;
    energyValue.textContent = entry.energy;
    if (!isNotesInputActive() && dayNotes.value !== (entry.notes || "")) {
      dayNotes.value = entry.notes || "";
    }
    if (dayNotes.readOnly) dayNotes.readOnly = false;
    taskList.innerHTML = "";
    const rest = restFor(selectedKey);
    const restBanner = document.querySelector("#restBanner");
    restBanner.hidden = !rest;
    planningSpace.classList.toggle("is-resting", Boolean(rest));
    if (rest) {
      const count = organizer.periodKeys(rest.start, rest.end).length;
      const dayNumber = organizer.periodKeys(rest.start, selectedKey).length;
      document.querySelector("#restDayIndex").textContent = t("ui.day_of", { p0: dayNumber, p1: count });
      document.querySelector("#manageRestButton").onclick = () => manageRest(rest);
    }

    const rows = agendaRows(selectedKey);
    if (!rows.length && !rest) {
      const empty = document.createElement("p");
      empty.className = "schedule-empty";
      empty.textContent = t("ui.no_tasks_for_this_day");
      taskList.appendChild(empty);
    }
    const orderedTasks = rows.map((item) => ({ ...item, ...taskScheduleTime(item.task) }))
      .sort((a, b) => (a.start || "99:99").localeCompare(b.start || "99:99"));
    orderedTasks.forEach(({ task, calendarId, done, start, end }) => {
      const row = document.createElement("div");
      const type = taskTypeById(task.type);
      row.className = `task-row ${done ? "done" : ""} ${isEditingDay ? "is-editable" : ""}`;
      row.style.setProperty("--task-type-color", type.color);
      row.innerHTML = `
        <span class="schedule-time">${start ? `<time>${start}</time>` : t("ui.no_time_set")}${end ? `<time>${end}</time>` : ""}</span>
        <button class="task-content-button" type="button" aria-haspopup="true" aria-label="${t("ui.actions_for", { p2: escapeAttribute(task.title) })}">
          <span class="task-title-line">
            <span class="task-title">${escapeHtml(task.title)}${task.challenge ? " <span class=\"task-challenge-tag\" role=\"img\" aria-label=\"" + t("ui.challenge") + "\" title=\"" + t("ui.challenge") + "\"></span>" : ""}</span>
            <span class="task-type-badge">${escapeHtml(categoryName(type))}</span>
          </span>
          <span class="task-meta">${escapeHtml(task.meta)}</span>
        </button>
        <button class="check-button" type="button" aria-pressed="${done}" aria-label="${done ? t("ui.mark_incomplete") : t("ui.complete_task")}: ${escapeAttribute(task.title)}"></button>
      `;
      row.querySelector(".check-button").addEventListener("click", (event) => {
        const keepFocus = event.detail === 0 || document.activeElement === event.currentTarget;
        haptic();
        const ownerEntry = ensureEntry(sourceDay.key, calendarId);
        ownerEntry.tasks[task.id] = !done;
        ownerEntry.updatedAt = new Date().toISOString();
        recordHabitFromTask(task, sourceDay.key, !done, calendarId);
        saveState();
        renderCalendar();
        renderStats();
        const check = taskList.querySelector(`.task-row[data-task-id="${CSS.escape(task.id)}"][data-calendar-id="${CSS.escape(calendarId)}"] .check-button`);
        if (keepFocus) check?.focus({ preventScroll: true });
        if (!done && check?.getAttribute("aria-pressed") === "true") pulseCompletion(check);
      });
      const taskButton = row.querySelector(".task-content-button");
      row.dataset.taskId = task.id;
      row.dataset.calendarId = calendarId;
      taskButton.addEventListener("click", () => openTaskActions(taskButton, task.id, calendarId));
      taskButton.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        openTaskActions(taskButton, task.id, calendarId);
      });
      taskList.appendChild(row);
    });
  }

  function legacyHabitId(calendarId, task) {
    if (task.habitId) return task.habitId;
    if (task.type !== "habit" && task.type !== "sport") return null;
    if (!["cold", "english", "review", "sport"].includes(task.id)) return null;
    return `legacy:${calendarId}:${task.id}`;
  }

  function allHabits() {
    const defaults = [
      ["habits", "cold", "Холодный душ", "daily", []],
      ["habits", "english", "Английский", "daily", []],
      ["habits", "review", "Недельный обзор", "weekdays", [6]],
      ["sport", "sport", "Спорт", "weekdays", [0, 2, 5]]
    ];
    const habits = new Map();
    if (state.useStarterTemplate) {
      for (const [calendarId, id, name, frequency, days] of defaults) {
        const key = `legacy:${calendarId}:${id}`;
        habits.set(key, { id: key, name, versions: [{
          from: formatKey(planStartDate), frequency, days, every: 1, unit: "fact", amount: 1, mode: "manual"
        }] });
      }
    }
    for (const habit of Object.values(state.habitsV2)) habits.set(habit.id, habit);
    return Array.from(habits.values());
  }

  function restFor(key) {
    return Object.values(state.restV2).find((period) => !period.cancelled && period.start <= key && key <= period.end);
  }

  function taskVisibleDuringRest(task, calendarId, rest) {
    return !rest || Boolean(legacyHabitId(calendarId, task)) ||
      [task.createdAt, task.scheduledAt].some((stamp) => Date.parse(stamp) >= Date.parse(rest.updatedAt));
  }

  function storedAgendaRows(key) {
    return calendars().flatMap(({ id: calendarId }) => {
      const day = effectiveDayForCalendar(dayForKey(key, calendarId), calendarId);
      const entry = readEntryForCalendar(key, calendarId);
      return day.tasks.map((task) => ({
        id: `${calendarId}:${task.id}`, task, calendarId, done: Boolean(entry.tasks[task.id])
      }));
    });
  }

  function habitValue(habit, key, rows = storedAgendaRows(key)) {
    if (key > formatKey(today)) return 0;
    const record = state.habitMarksV2[`${habit.id}:${key}`];
    if (record) return record.value;
    return (organizer.habitRule(habit, key)?.unit || "fact") === "fact" &&
      rows.some(({ task, calendarId, done }) => done && legacyHabitId(calendarId, task) === habit.id) ? 1 : 0;
  }

  function autoHabitTask(habit, key, rule) {
    return { id: `habit:${habit.id}:${key}`, habitId: habit.id, title: habit.name,
      type: "habit", meta: "", startTime: "", endTime: "", automaticHabit: true };
  }

  function appendAutomaticHabitRows(rows, key, habits) {
    const present = new Set(rows.map(({ calendarId, task }) => legacyHabitId(calendarId, task)));
    for (const habit of habits) {
      const rule = organizer.habitRule(habit, key);
      if (habit.archivedAt && key >= habit.archivedAt) continue;
      if (rule?.mode !== "auto" || !organizer.autoDue(rule, key) || present.has(habit.id)) continue;
      const task = autoHabitTask(habit, key, rule);
      if (state.habitMarksV2[`${habit.id}:${key}`]?.skipSchedule) continue;
      rows.push({ id: task.id, task, calendarId: "tasks", done: false });
    }
  }

  function agendaRows(key, { includeRestHidden = false } = {}) {
    const rows = storedAgendaRows(key);
    const habits = allHabits();
    appendAutomaticHabitRows(rows, key, habits);
    const rest = includeRestHidden ? null : restFor(key);
    return rows.filter(({ task, calendarId }) => taskVisibleDuringRest(task, calendarId, rest)).map((row) => {
      const id = legacyHabitId(row.calendarId, row.task);
      const habit = id && habits.find((item) => item.id === id);
      if (!habit) return row;
      const rule = organizer.habitRule(habit, key);
      if (key > formatKey(today) || (habit.archivedAt && key >= habit.archivedAt)) return row;
      if (rule?.unit && rule.unit !== "fact") {
        const explicit = readEntryForCalendar(key, row.calendarId).tasks[row.task.id];
        if (typeof explicit === "boolean") return { ...row, done: explicit };
      }
      return { ...row, done: habitValue(habit, key, rows) >= (rule?.amount || 1) };
    });
  }

  function setHabitValue(id, key, value, extra = {}) {
    const markId = `${id}:${key}`;
    state.habitMarksV2[markId] = { ...state.habitMarksV2[markId], habitId: id, date: key,
      value, ...extra, updatedAt: new Date().toISOString() };
  }

  function recordHabitFromTask(task, key, done, calendarId = "tasks") {
    const id = legacyHabitId(calendarId, task);
    const habit = allHabits().find((item) => item.id === id);
    const rule = habit && organizer.habitRule(habit, key);
    if (rule?.unit !== "fact" || key > formatKey(today) || (habit.archivedAt && key >= habit.archivedAt)) return;
    saveHabitResult(habit, key, rule, done ? 1 : 0);
  }

  function saveHabitResult(habit, key, rule, amount) {
    setHabitValue(habit.id, key, amount);
    if (rule.unit !== "fact") return;
    for (const { task, calendarId } of storedAgendaRows(key)) {
      if (legacyHabitId(calendarId, task) !== habit.id) continue;
      const entry = ensureEntry(key, calendarId);
      entry.tasks[task.id] = amount >= rule.amount;
      entry.updatedAt = new Date().toISOString();
    }
  }

  function disciplineStreak() {
    const habits = allHabits();
    const ids = new Set(habits.map(({ id }) => id));
    const cache = new Map();
    const rowsFor = (key) => {
      if (!cache.has(key)) cache.set(key, storedAgendaRows(key));
      return cache.get(key);
    };
    return organizer.disciplineStreak(formatKey(today), earliestOrganizerDate(habits), habits,
      (key) => rowsFor(key).filter(({ task, calendarId }) => !ids.has(legacyHabitId(calendarId, task))),
      (habit, key) => habitValue(habit, key, rowsFor(key)), restFor);
  }

  function earliestOrganizerDate(habits = allHabits()) {
    const keys = [formatKey(today)];
    if (state.useStarterTemplate) keys.push(formatKey(planStartDate));
    for (const calendar of calendars()) {
      const store = calendarStore(calendar.id);
      keys.push(...Object.keys(store.dayPlans), ...Object.keys(store.entries));
    }
    keys.push(...habits.flatMap((habit) => habit.versions.map((rule) => rule.from)));
    keys.push(...Object.values(state.restV2).filter((item) => !item.cancelled).map((item) => item.start));
    return keys.filter(isDateKey).sort()[0];
  }

  function showOrganizerPage(page) {
    const changed = page !== organizerPage;
    taskActions.hidePopover?.();
    dateActions.hidePopover?.();
    if (page !== "calendar" && dateSelection) {
      calendarAnchor = dateSelection.calendarAnchor;
      calendarScale = dateSelection.calendarScale;
      dateSelection = null;
    }
    if (page !== organizerPage) window.scrollTo(0, 0);
    if (taskModal.classList.contains("is-open")) closeTaskEditor();
    if (organizerPage === "settings" && page !== "settings") settings.close();
    organizerPage = page;
    planningSpace.hidden = page !== "calendar";
    habitSpace.hidden = page !== "habits";
    analyticsSpace.hidden = page !== "analytics";
    settingsSpace.hidden = page !== "settings";
    document.querySelectorAll("[data-organizer-page]").forEach((button) => {
      if (button.dataset.organizerPage === page) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    if (page === "habits") renderHabits();
    if (page === "analytics") renderAnalytics();
    if (page === "calendar") renderCalendar();
    if (page === "settings") settings.open();
    if (changed) {
      playMotion({ calendar: planningSpace, habits: habitSpace, analytics: analyticsSpace, settings: settingsSpace }[page],
        [{ opacity: 0 }, { opacity: 1 }], 300, "ease");
    }
  }

  function pulseCompletion(button) {
    if (!button || reducedMotion.matches) return;
    button.classList.add("completion-pulse");
    button.addEventListener("animationend", (event) => {
      if (event.animationName === "completion-pulse") button.classList.remove("completion-pulse");
    });
  }
  function bindOrganizerRail() {
    const handle = document.querySelector("#organizerRailHandle");
    const layout = handle.closest(".organizer-layout");
    const nav = handle.closest(".organizer-nav");
    let start = null;
    const width = (value) => {
      appRoot.style.setProperty("--rail-width", `${value}px`);
      handle.setAttribute("aria-valuenow", String(value));
    };
    const finish = (value) => {
      layout.classList.remove("rail-dragging");
      width(value < 35 ? 10 : 60);
      nav.querySelectorAll("button").forEach((button) => { button.inert = value < 35; });
      start = null;
    };
    handle.setAttribute("aria-valuemin", "10");
    handle.setAttribute("aria-valuemax", "60");
    width(60);
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      start = { x: event.clientX, width: nav.getBoundingClientRect().width };
      handle.setPointerCapture(event.pointerId);
      layout.classList.add("rail-dragging");
    });
    const update = (event) => Math.min(60, Math.max(10, start.width + event.clientX - start.x));
    handle.addEventListener("pointermove", (event) => { if (start) width(update(event)); });
    handle.addEventListener("pointerup", (event) => { if (start) finish(update(event)); });
    handle.addEventListener("pointercancel", () => { if (start) finish(start.width); });
    handle.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Enter"].includes(event.key)) return;
      event.preventDefault();
      finish(event.key === "ArrowRight" || (event.key === "Enter" && handle.getAttribute("aria-valuenow") === "10") ? 60 : 10);
    });
    window.matchMedia("(max-width: 760px)").addEventListener("change", (event) => { if (event.matches) finish(60); });
  }

  function showOrganizerDialog(title, body) {
    if (appRoot.inert || screenLocked || authBlocked) return;
    organizerDialog.classList.remove("organizer-editor-screen");
    organizerDialog.innerHTML = `<form method="dialog" class="organizer-dialog-head">
      <h2 id="organizerDialogTitle">${escapeHtml(title)}</h2><button class="icon-button crest-dismiss" aria-label="${t("ui.close")}" title="${t("ui.close")}"></button></form>${body}`;
    if (!organizerDialog.open) organizerDialog.showModal();
  }

  function renderHabits() {
    const habits = allHabits();
    const habit = habits.find(({ id }) => id === openedHabitId);
    if (habit) {
      renderHabitHistory(habit);
      return;
    }
    habitSpace.innerHTML = `<header class="organizer-section-head"><h2>${t("ui.habits")}</h2>
      <button class="icon-button crest-add" type="button" data-new-habit aria-label="${t("ui.add_habit")}" title="${t("ui.add_habit")}"></button></header>
      <div class="habit-cards"></div>`;
    habitSpace.querySelector("[data-new-habit]").onclick = () => openHabitSettings(null);
    const cards = habitSpace.querySelector(".habit-cards");
    const visible = habits.filter((item) => !item.archivedAt);
    if (!visible.length) cards.textContent = t("ui.no_habits_yet");
    for (const item of visible) {
      const card = document.createElement("article");
      card.className = "organizer-habit-card";
      card.innerHTML = `<button class="habit-open" type="button">${escapeHtml(item.name)}</button>
        <button class="icon-button habit-info" type="button" aria-label="${t("ui.details_for", { p1: escapeAttribute(item.name) })}" title="${t("ui.habit_details")}"></button>`;
      const open = card.querySelector(".habit-open");
      open.dataset.habitId = item.id;
      open.onclick = () => {
        openedHabitId = item.id;
        habitHistoryDate = formatKey(today);
        renderHabits();
        slidePage(habitSpace);
        habitSpace.querySelector("[data-habits-back]")?.focus({ preventScroll: true });
      };
      card.querySelector(".habit-info").onclick = () => openHabitInfo(item);
      cards.appendChild(card);
    }
  }

  function renderHabitHistory(habit) {
    const keys = analyticsKeys(habitHistoryScale, habitHistoryDate);
    const current = formatKey(today);
    const historyDates = organizer.periodKeys(habit.versions[0].from, current);
    const history = organizer.habitTotals(habit, historyDates, (item, key) => habitValue(item, key), Math.max(31, historyDates.length), current);
    const week = analyticsKeys("week", current);
    const weekTotals = organizer.habitTotals(habit, week, (item, key) => habitValue(item, key), 7, current);
    const label = calendarPeriod(dayForKey(habitHistoryDate).date, habitHistoryScale).title;
    habitSpace.innerHTML = `<button class="settings-back" data-habits-back>${t("ui.all_habits")}</button>
      <header class="organizer-section-head"><h2>${escapeHtml(habit.name)}</h2>
      <button class="icon-button habit-info" data-habit-settings aria-label="${t("ui.habit_details")}" title="${t("ui.habit_details")}"></button></header>
      <div class="habit-metrics"><span><strong>${habitTotalLabel(history, false)}</strong> ${history.units ? t("ui.total") : t("ui.completions")}</span>
      <span><strong>${habitTotalLabel(weekTotals, true)}</strong> ${t("ui.this_week", { p4: weekTotals.provisional ? t("ui.in_progress") : "" })}</span></div>
      <div class="habit-period-head"><strong>${escapeHtml(label)}</strong>
        <button class="icon-button month-arrow" data-habit-prev aria-label="${t("ui.previous_period")}">‹</button>
        <button class="icon-button month-arrow" data-habit-next aria-label="${t("ui.next_period")}">›</button></div>
      <div class="calendar-period-tabs" role="group" aria-label="${t("ui.habit_history_scale")}">
        ${[["week",t("ui.week_96")],["month",t("ui.month_97")],["year",t("ui.year_98")]].map(([value, name]) =>
          `<button data-habit-scale="${value}" aria-pressed="${habitHistoryScale === value}">${name}</button>`).join("")}</div>
      <div class="habit-history-weekdays" aria-hidden="true">${[t("ui.mon"),t("ui.tue"),t("ui.wed"),t("ui.thu"),t("ui.fri"),t("ui.sat"),t("ui.sun")].map((item) => `<span>${item}</span>`).join("")}</div>
      <div class="habit-history-grid"></div>`;
    habitSpace.querySelector("[data-habits-back]").onclick = () => {
      openedHabitId = null;
      renderHabits();
      slidePage(habitSpace, -1);
      habitSpace.querySelector(`.habit-open[data-habit-id="${CSS.escape(habit.id)}"]`)?.focus({ preventScroll: true });
    };
    habitSpace.querySelector("[data-habit-settings]").onclick = () => openHabitInfo(habit);
    habitSpace.querySelectorAll("[data-habit-scale]").forEach((button) => {
      button.onclick = () => { habitHistoryScale = button.dataset.habitScale; renderHabits(); };
    });
    habitSpace.querySelector("[data-habit-prev]").onclick = () => stepHabitHistory(-1);
    habitSpace.querySelector("[data-habit-next]").onclick = () => stepHabitHistory(1);
    const grid = habitSpace.querySelector(".habit-history-grid");
    grid.insertAdjacentHTML("beforeend", "<span></span>".repeat(organizer.weekday(keys[0])));
    for (const key of keys) {
      const rule = organizer.habitRule(habit, key);
      const button = document.createElement("button");
      const future = key > current;
      const value = future ? 0 : habitValue(habit, key);
      button.type = "button";
      button.dataset.habitDate = key;
      button.textContent = habitHistoryScale === "year" ? key.slice(5).replace("-", "/") : Number(key.slice(-2));
      button.setAttribute("aria-label", future ? t("ui.future_date", { p0: key }) : `${key}: ${value}`);
      button.setAttribute("aria-pressed", String(Boolean(rule && value >= rule.amount)));
      button.disabled = future || !rule || (habit.archivedAt && key >= habit.archivedAt);
      if (future) button.title = t("ui.future_dates_cannot_be_marked_in_advance");
      button.onclick = () => openHabitMark(habit, key, rule, value);
      grid.appendChild(button);
    }
  }

  function habitTotalLabel(totals, withTarget) {
    const suffix = { fact: t("ui.done_113"), minutes: t("ui.min"), count: t("ui.reps") };
    if (totals.units) return totals.units.map(({ unit, actual, target }) =>
      `${actual}${withTarget && target ? "/" + target : ""}${suffix[unit] || ""}`).join(" · ");
    return withTarget ? `${totals.actual}/${totals.target || "—"}` : totals.actual;
  }

  function stepHabitHistory(offset) {
    const date = dayForKey(habitHistoryDate).date;
    habitHistoryDate = habitHistoryScale === "week" ? organizer.shift(habitHistoryDate, offset * 7)
      : formatKey(new Date(date.getFullYear(), date.getMonth() + offset * (habitHistoryScale === "year" ? 12 : 1), 1));
    renderHabits();
  }

  function openHabitMark(habit, key, rule, value) {
    if (key > formatKey(today) || !rule || (habit.archivedAt && key >= habit.archivedAt)) return;
    const linked = storedAgendaRows(key).some(({ task, calendarId }) => legacyHabitId(calendarId, task) === habit.id);
    const manual = rule.mode === "manual" && !linked;
    const keepFocus = habitSpace.contains(document.activeElement);
    const save = (amount) => {
      haptic();
      saveHabitResult(habit, key, rule, amount);
      saveState();
      if (organizerPage === "habits") renderHabits();
      else renderCalendar();
      renderStats();
      const button = habitSpace.querySelector(`[data-habit-date="${key}"]`);
      if (keepFocus && !organizerDialog.open) button?.focus({ preventScroll: true });
      if (value < rule.amount && amount >= rule.amount) pulseCompletion(button);
    };
    if (rule.unit === "fact" && !manual) {
      save(value ? 0 : 1);
      return;
    }
    showOrganizerDialog(habit.name, `<form class="organizer-form" data-habit-mark>
      <label>${rule.unit === "minutes" ? t("ui.minutes") : rule.unit === "count" ? t("ui.count") : t("ui.completed")}
      <input name="amount" type="number" min="0" max="${rule.unit === "fact" ? 1 : 10000}" value="${value}" required></label>
      <div class="organizer-form-actions"><button class="primary-button">${t("ui.save")}</button>
      ${manual ? "<button class=\"secondary-button\" type=\"button\" data-schedule-habit>" + t("ui.add_to_schedule") + "</button>" : ""}</div></form>`);
    const form = organizerDialog.querySelector("[data-habit-mark]");
    form.onsubmit = (event) => {
      event.preventDefault();
      save(Number(new FormData(form).get("amount")));
      organizerDialog.close();
      habitSpace.querySelector(`[data-habit-date="${key}"]`)?.focus({ preventScroll: true });
    };
    const add = form.querySelector("[data-schedule-habit]");
    if (add) add.onclick = () => {
      const plan = ensureDayPlan(key, "tasks");
      plan.tasks.push({ ...autoHabitTask(habit, key), automaticHabit: false });
      plan.updatedAt = new Date().toISOString();
      saveState();
      organizerDialog.close();
      openDay(key);
      showOrganizerPage("calendar");
    };
  }

  function habitFrequencyLabel(rule) {
    const frequency = {
      daily: t("ui.daily"), weekly: t("ui.times_a_week", { p0: rule.every }), monthly: t("ui.times_a_month", { p0: rule.every }),
      interval: t("ui.interval_days", { p0: rule.every }),
      weekdays: (rule.days || []).map((day) => [t("ui.mon"),t("ui.tue"),t("ui.wed"),t("ui.thu"),t("ui.fri"),t("ui.sat"),t("ui.sun")][day]).join(", ")
    };
    return frequency[rule.frequency];
  }

  function openHabitInfo(habit) {
    const rule = organizer.habitRule(habit, formatKey(today)) || habit.versions.at(-1);
    const measure = { fact: t("ui.yes_no"), minutes: t("ui.min_125", { p0: rule.amount }), count: t("ui.reps_126", { p0: rule.amount }) };
    const mode = { private: t("ui.habits_only"), manual: t("ui.manual"), auto: t("ui.automatic") };
    const fields = [[t("ui.name"), habit.name], [t("ui.repeat"), habitFrequencyLabel(rule)], [t("ui.measurement"), measure[rule.unit]],
      [t("ui.schedule"), mode[rule.mode]]];
    showOrganizerDialog(t("ui.habit_details"), `<dl class="habit-info-fields">${fields.map(([label, value]) =>
      `<div><dt>${label}</dt><dd>${escapeHtml(value || "—")}</dd></div>`).join("")}</dl>
      <button class="primary-button" type="button" data-edit-habit>${t("ui.edit_134")}</button>`);
    organizerDialog.classList.add("organizer-editor-screen");
    slidePage(organizerDialog);
    organizerDialog.querySelector("[data-edit-habit]").onclick = () => openHabitSettings(habit);
  }

  function openHabitSettings(habit) {
    const current = formatKey(today);
    const rule = habit ? organizer.habitRule(habit, current) || habit.versions.at(-1) : {};
    showOrganizerDialog(habit ? t("ui.edit_habit") : t("ui.new_habit"), `<form class="organizer-form" data-habit-form>
      <label>${t("ui.name")}<input name="title" maxlength="80" placeholder="${t("ui.enter_a_name")}" required></label>
      <label>${t("ui.repeat")}<select name="frequency"><option value="daily">${t("ui.daily")}</option>
        <option value="weekly">${t("ui.several_times_a_week")}</option><option value="weekdays">${t("ui.days_of_the_week")}</option>
        <option value="monthly">${t("ui.several_times_a_month")}</option><option value="interval">${t("ui.every_n_days")}</option></select></label>
      <label data-habit-every>${t("ui.frequency")}<input name="every" type="number" min="1" max="366" value="1" required></label>
      <fieldset data-habit-weekdays><legend>${t("ui.days_of_the_week")}</legend>${[t("ui.mon"),t("ui.tue"),t("ui.wed"),t("ui.thu"),t("ui.fri"),t("ui.sat"),t("ui.sun")]
        .map((label, index) => `<label class="inline-choice"><input type="checkbox" name="weekday" value="${index}">${label}</label>`).join("")}</fieldset>
      <label>${t("ui.measurement")}<select name="unit"><option value="fact">${t("ui.yes_no")}</option>
        <option value="minutes">${t("ui.duration_in_minutes")}</option><option value="count">${t("ui.count")}</option></select></label>
      <label data-habit-amount>${t("ui.target")}<input name="amount" type="number" min="1" max="10000" value="1" required></label>
      <label>${t("ui.scheduling")}<select name="mode"><option value="private">${t("ui.habits_only")}</option>
        <option value="manual">${t("ui.add_manually")}</option><option value="auto">${t("ui.add_automatically")}</option></select></label>
      <label>${t("ui.start_date")}<span class="crest-date-field"><input name="from" type="date" min="1000-01-01" max="9999-12-31" required${habit ? " readonly" : ""}>
        <span aria-hidden="true" class="crest-date-display"></span></span></label>
      <p role="alert" data-habit-error hidden></p>
      <div class="organizer-form-actions"><button class="primary-button">${t("ui.save")}</button>
      ${habit && !habit.archivedAt ? "<button class=\"secondary-button\" type=\"button\" data-archive-habit>" + t("ui.archive") + "</button>" : ""}</div></form>`);
    organizerDialog.classList.add("organizer-editor-screen");
    slidePage(organizerDialog);
    const form = organizerDialog.querySelector("[data-habit-form]");
    const field = (name) => form.elements.namedItem(name);
    field("title").value = habit?.name || "";
    field("frequency").value = rule.frequency || "daily";
    field("every").value = rule.every || 1;
    field("unit").value = rule.unit || "fact";
    field("amount").value = rule.amount || 1;
    field("mode").value = rule.mode || "private";
    field("from").value = current;
    updateDateField(field("from"));
    field("from").addEventListener("input", (event) => updateDateField(event.currentTarget));
    field("from").addEventListener("change", (event) => updateDateField(event.currentTarget));
    form.querySelectorAll("[name=weekday]").forEach((input) => { input.checked = (rule.days || []).includes(Number(input.value)); });
    const refresh = () => {
      form.querySelector("[data-habit-every]").hidden = !["weekly", "monthly", "interval"].includes(field("frequency").value);
      form.querySelector("[data-habit-weekdays]").hidden = field("frequency").value !== "weekdays";
      form.querySelector("[data-habit-amount]").hidden = field("unit").value === "fact";
    };
    form.onchange = refresh;
    refresh();
    form.onsubmit = (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const name = data.get("title").trim();
      const frequency = data.get("frequency");
      const days = data.getAll("weekday").map(Number);
      const every = Number(data.get("every"));
      const unit = data.get("unit");
      const protectedDays = habit ? Object.values(state.habitMarksV2)
        .filter((mark) => mark.habitId === habit.id && mark.date >= current &&
          (mark.date === current || organizer.habitRule(habit, mark.date)?.unit !== unit))
        .map((mark) => mark.date).sort() : [];
      const from = habit ? (protectedDays.length ? organizer.shift(protectedDays.at(-1), 1) : current) : data.get("from");
      if (!name || (frequency === "weekdays" && !days.length) ||
        !validOrganizerRange(from, from) || (frequency === "weekly" && every > 7) || (frequency === "monthly" && every > 31)) {
        const error = form.querySelector("[data-habit-error]");
        error.hidden = false;
        error.textContent = t("ui.check_the_name_days_of_the_week");
        return;
      }
      const next = { frequency, days, every, unit,
        amount: unit === "fact" ? 1 : Number(data.get("amount")), mode: data.get("mode") };
      const versions = [...(habit?.versions || [])];
      if (!habit || Object.keys(next).some((key) => JSON.stringify(next[key]) !== JSON.stringify(rule[key]))) {
        const index = versions.findIndex((item) => item.from === from);
        if (index >= 0) versions[index] = { from, ...next };
        else versions.push({ from, ...next });
        versions.sort((a, b) => a.from.localeCompare(b.from));
      }
      const id = habit?.id || crypto.randomUUID();
      state.habitsV2[id] = { ...habit, id, name, versions, updatedAt: new Date().toISOString() };
      saveState();
      organizerDialog.close();
      renderHabits();
      renderStats();
      if (habit && from > current && versions.some((version) => version.from === from)) {
        showOrganizerDialog(t("ui.rule_saved"), `<p>${t("ui.the_new_settings_take_effect_on_existing", { p0: formatDate(dayForKey(from).date) })}</p>`);
      }
    };
    const archive = form.querySelector("[data-archive-habit]");
    if (archive) archive.onclick = () => {
      const archivedAt = state.habitMarksV2[`${habit.id}:${current}`] || habitValue(habit, current)
        ? organizer.shift(current, 1) : current;
      state.habitsV2[habit.id] = { ...habit, archivedAt, updatedAt: new Date().toISOString() };
      saveState();
      openedHabitId = null;
      organizerDialog.close();
      renderHabits();
      renderStats();
    };
  }

  function analyticsKeys(period, anchor = formatKey(today)) {
    const date = dayForKey(anchor).date;
    const year = date.getFullYear();
    const month = date.getMonth();
    if (period === "day") return [anchor];
    if (period === "week") {
      const start = organizer.shift(anchor, -organizer.weekday(anchor));
      return organizer.periodKeys(start, organizer.shift(start, 6));
    }
    if (period === "all") return organizer.periodKeys(earliestOrganizerDate(), anchor);
    if (period === "custom") return validOrganizerRange(analyticsStart, analyticsEnd) ? organizer.periodKeys(analyticsStart, analyticsEnd) : [];
    const first = period === "year" ? 0 : period === "quarter" ? Math.floor(month / 3) * 3 : month;
    const length = period === "year" ? 12 : period === "quarter" ? 3 : 1;
    return organizer.periodKeys(formatKey(new Date(year, first, 1)), formatKey(new Date(year, first + length, 0)));
  }

  function validOrganizerRange(start, end) {
    return isDateKey(start) && isDateKey(end) && start <= end &&
      formatKey(dayForKey(start).date) === start && formatKey(dayForKey(end).date) === end &&
      Date.parse(end) - Date.parse(start) <= 3660 * 86400000;
  }

  function periodAnalysis(keys) {
    const rowsCache = new Map();
    const rowsFor = (key) => {
      if (!rowsCache.has(key)) rowsCache.set(key, agendaRows(key, { includeRestHidden: true }));
      return rowsCache.get(key);
    };
    return organizer.analyze(keys, formatKey(today), rowsFor, allHabits(),
      (habit, key) => habitValue(habit, key, rowsFor(key)), restFor);
  }

  function renderAnalytics() {
    const priorSeries = [...analyticsSpace.querySelectorAll(".analytics-series")].map((node) =>
      ({ node, readout: node.nextElementSibling, key: node.dataset.seriesKey,
        focused: node.contains(document.activeElement) }));
    const chartMarkup = (series, dates, range = 0) => {
      const key = JSON.stringify([range, i18n.language(), dates[0], dates.at(-1), series]);
      const existing = priorSeries.findIndex((entry) => entry.key === key);
      return existing === -1 ? performanceChart(series, dates, range, key) : `<div data-keep-chart="${existing}"></div>`;
    };
    const periods = [["day",t("ui.day_153")],["week",t("ui.week_96")],["month",t("ui.month_97")],["quarter",t("ui.quarter_154")],["year",t("ui.year_98")],["all",t("ui.all_time")],["custom",t("ui.period_156")]];
    analyticsSpace.innerHTML = `<header class="organizer-section-head"><h2>${t("ui.analytics")}</h2>
      <button class="secondary-button compact-button" data-compare>${t("ui.compare")}</button></header>
      <div class="analytics-periods">${periods.map(([id,label]) => `<button type="button" class="secondary-button compact-button"
        data-analytics-period="${id}" aria-pressed="${id === analyticsPeriod}">${label}</button>`).join("")}</div>
      <div class="analytics-output"></div>`;
    analyticsSpace.querySelectorAll("[data-analytics-period]").forEach((button) => {
      button.onclick = () => {
        const period = button.dataset.analyticsPeriod;
        if (period === "custom") startDateSelection("range");
        else if (period !== analyticsPeriod) {
          analyticsPeriod = period;
          renderAnalytics();
          analyticsSpace.querySelector(`[data-analytics-period="${period}"]`)?.focus({ preventScroll: true });
        }
      };
    });
    analyticsSpace.querySelector("[data-compare]").onclick = () => startDateSelection("compareRange");
    const output = analyticsSpace.querySelector(".analytics-output");
    const keys = analyticsKeys(analyticsPeriod);
    if (!keys.length) { output.textContent = t("ui.no_dates_selected"); return; }
    const main = periodAnalysis(keys);
    const comparison = validOrganizerRange(compareStart, compareEnd)
      ? periodAnalysis(organizer.periodKeys(compareStart, compareEnd)) : null;
    const decimal = (n) => Number.isFinite(n) ? i18n.number(n, { maximumFractionDigits: 1 }) : "—";
    const percentage = (n) => Number.isFinite(n) ? `${decimal(n)}%` : "—";
    const delta = comparison && organizer.compareKpi(main.kpi, comparison.kpi);
    const signed = (n) => Math.abs(n) < 0.05 ? "0" : (n > 0 ? "+" : "") + decimal(n);
    const kpi = (value) => Number.isFinite(value)
      ? `<strong class="metric">${percentage(value)}</strong>` : "<strong class=\"analytics-no-kpi\">" + t("ui.no_data") + "</strong>";
    const block = (title, first, second = "", kind = "") => `<section class="analytics-block ${kind}"><h3>${title}${kind === "analytics-rest" ? '<img src="assets/figma/analytics-rest.svg" alt="">' : ""}</h3>
      <div class="analytics-comparison ${comparison ? "is-comparing" : ""}"><div>${first}</div>
      ${comparison ? `<div>${second}</div>` : ""}</div></section>`;
    const time = (data) => {
      const total = data.time.reduce((sum, item) => sum + item.minutes, 0);
      const categories = data.time.map(({ type, minutes }) => ({ minutes, name: type ? categoryName(taskTypeById(type)) : t("ui.other"),
        color: type ? taskTypeById(type).color : "#ad81aa" }));
      return `<div class="analytics-time-overview">${donut(categories, total, t("ui.h", { p0: decimal(total / 60) }), t("ui.total_163"), 14)}
        <ul class="analytics-legend">${categories.map(({ color, name, minutes }) =>
          `<li><span><i style="--category-color:${color}"></i>${escapeHtml(name)}</span>
          <strong>${t("ui.h_164", { p2: decimal(minutes / 60) })}</strong><small>${percentage(organizer.ratio(minutes, total))}</small></li>`).join("")}</ul></div>`;
    };
    const habitById = new Map(allHabits().map((habit) => [habit.id, habit]));
    const schedule = (data, dates) => {
      const weekdays = [t("ui.mon"), t("ui.tue"), t("ui.wed"), t("ui.thu"), t("ui.fri"), t("ui.sat"), t("ui.sun")].map((label) => ({ label, done: 0, total: 0 }));
      for (const key of dates) {
        if (key > formatKey(today) || restFor(key)) continue;
        const bucket = weekdays[organizer.weekday(key)];
        const rows = agendaRows(key, { includeRestHidden: true }).filter((row) => {
          const habit = habitById.get(row.task.habitId);
          return organizer.scheduleRowCounts(row, habit && organizer.habitRule(habit, key), key, formatKey(today));
        });
        bucket.done += rows.filter((row) => row.done).length;
        bucket.total += rows.length;
      }
      return `<div class="analytics-metric-line"><strong class="metric">${percentage(data.values[0])}</strong><small>${t("ui.of_completed", { p1: data.done, p2: data.total })}</small></div>
        <div class="analytics-weekdays">${weekdays.map(({ label, done, total }) =>
          `<div aria-label="${label}: ${total ? t("ui.of", { p0: done, p1: total }) : t("ui.no_tasks")}" title="${label}: ${total ? t("ui.of", { p0: done, p1: total }) : t("ui.no_tasks")}"><div class="analytics-bar" data-empty="${!total}"><span style="--bar-value:${organizer.ratio(done, total) || 0}%"></span></div><small>${label}</small></div>`).join("")}</div>`;
    };
    const habits = (data) => data.habits.length ? `<ul>${data.habits.map((habit) =>
      `<li class="analytics-habit"><span>${escapeHtml(habit.name)}${habit.provisional ? t("ui.in_progress") : ""}</span><strong>${habitTotalLabel(habit, true)}</strong>
        ${habit.target ? `<progress value="${Math.min(habit.actual, habit.target)}" max="${habit.target}" aria-label="${escapeAttribute(habit.name)}"></progress>` : ""}</li>`).join("")}</ul>` : "<p>" + t("ui.no_data") + "</p>";
    const rest = (data, dates) => {
      const normal = data.elapsed - data.restDays;
      const restDays = dates.filter((key) => key <= formatKey(today) && restFor(key));
      const selectedDates = new Set(dates);
      const months = [...new Set(restDays.map((day) => day.slice(0, 7)))];
      if (!months.length && dates.length <= 31) months.push(dates[0].slice(0, 7));
      return `<div class="analytics-rest-overview">${donut([{ minutes: data.restDays, color: "#8e97a5" },
        { minutes: normal, color: "#6186b9" }], data.elapsed, data.restDays, t("ui.rest_days"))}
        <ul class="analytics-rest-legend"><li><span>${t("ui.regular_days")}</span><strong>${i18n.number(normal)}</strong><small>${dayWord(normal)}</small></li>
        <li><span>${t("ui.rest_days_173")}</span><strong>${i18n.number(data.restDays)}</strong><small>${dayWord(data.restDays)}</small></li></ul></div>
        <ul class="analytics-rest-totals"><li>${t("ui.share_of_period_spent_resting")} <strong>${percentage(organizer.ratio(data.restDays, data.elapsed))}</strong></li>
        <li>${t("ui.rest_periods")} <strong>${data.restPeriods}</strong></li></ul>
        ${months.map((key, index) => {
          const month = calendarPeriod(dayForKey(key + "-01").date, "month");
          const grid = `<div class="analytics-rest-calendar"><p>${month.title}</p><div>
          ${[t("ui.mon"), t("ui.tue"), t("ui.wed"), t("ui.thu"), t("ui.fri"), t("ui.sat"), t("ui.sun")].map((item) => `<small>${item}</small>`).join("")}
          ${"<span></span>".repeat(month.offset)}${month.dates.map((date) => {
            const key = formatKey(date);
            const resting = selectedDates.has(key) && restFor(key);
            return `<span class="${resting ? "is-rest-day" : ""}" title="${formatDate(date)}${resting ? t("ui.rest") : ""}">${date.getDate()}</span>`;
          }).join("")}</div></div>`;
          return months.length <= 2 ? grid : `<details${index === months.length - 1 ? " open" : ""}><summary>${month.title}</summary>${grid}</details>`;
        }).join("")}`;
    };
    const compareKeys = comparison ? organizer.periodKeys(compareStart, compareEnd) : [];
    const dateRange = (dates) => {
      const first = dayForKey(dates[0]).date;
      const last = dayForKey(dates.at(-1)).date;
      if (dates.length === 1) return formatFullDate(first);
      if (i18n.language() === "en") return `${first.getFullYear() === last.getFullYear() ? formatDate(first) : formatFullDate(first)} – ${formatFullDate(last)}`;
      return `${first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear() ? first.getDate()
        : `${formatDate(first)}${first.getFullYear() !== last.getFullYear() ? ` ${first.getFullYear()}` : ""}`}–${formatDate(last)} ${last.getFullYear()}`;
    };
    output.innerHTML = `<div class="analytics-dates"><span>${dateRange(keys)}</span>
      ${comparison ? `<span>${dateRange(compareKeys)} <button type="button" class="icon-button crest-dismiss" data-clear-comparison aria-label="${t("ui.remove_comparison")}" title="${t("ui.remove_comparison")}"></button></span>` : ""}</div>
      ${block(t("ui.personal_effectiveness"), `<div class="analytics-kpi-heading">${kpi(main.kpi)}
        ${delta ? `<span class="kpi-delta" data-direction="${Math.sign(delta.absolute)}">
          <span data-kpi-delta="absolute" title="${t("ui.absolute_change")}">${t("ui.pp", { p1: signed(delta.absolute) })}</span>
          <span data-kpi-delta="relative" title="${delta.relative === null ? t("ui.relative_change_is_undefined_when_the_baseline") : t("ui.relative_change")}">${delta.relative === null ? "—" : signed(delta.relative) + "%"}</span>
        </span>` : ""}</div>
        ${chartMarkup(main.series, keys)}`, comparison ? `<div class="analytics-kpi-heading">${kpi(comparison.kpi)}</div>${chartMarkup(comparison.series, compareKeys, 1)}` : "", "analytics-performance")}
      ${block(t("ui.time_breakdown"), time(main), comparison ? time(comparison) : "")}
      ${block(t("ui.schedule_completion"), schedule(main, keys), comparison ? schedule(comparison, compareKeys) : "")}
      ${block(t("ui.overall_habit_plan"), habits(main), comparison ? habits(comparison) : "")}
      ${block(t("ui.rest_184"), rest(main, keys), comparison ? rest(comparison, compareKeys) : "", "analytics-rest")}
      <p class="analytics-method-version">${t("ui.kpi_method", { p7: main.kpiMethodVersion })}</p>`;
    output.querySelectorAll("[data-chart-range]").forEach((chart) => {
      const index = Number(chart.dataset.chartRange);
      playMotion(chart.querySelector(".chart-reveal"),
        [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }], 1200, "linear");
      const series = index === 0 ? main.series : comparison.series;
      const dates = index === 0 ? keys : organizer.periodKeys(compareStart, compareEnd);
      const readout = chart.closest(".analytics-series").nextElementSibling;
      let point = -1;
      const select = (next) => {
        if (next === point) return;
        point = next;
        const label = `${formatFullDate(dayForKey(dates[point]).date)} · ${Number.isFinite(series[point]) ? percentage(series[point]) : t("ui.no_data")}`;
        readout.textContent = label;
        chart.setAttribute("aria-valuenow", String(point + 1));
        chart.setAttribute("aria-valuetext", label);
      };
      const fromPointer = (event) => {
        const box = chart.getBoundingClientRect();
        if (box.width) select(Math.max(0, Math.min(series.length - 1, Math.round((event.clientX - box.left) / box.width * (series.length - 1)))));
      };
      chart.onpointermove = fromPointer;
      chart.onclick = (event) => { if (event.detail) fromPointer(event); };
      chart.onfocus = () => { if (point < 0) select(0); };
      chart.onkeydown = (event) => {
        const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
        if (!step && event.key !== "Home" && event.key !== "End") return;
        event.preventDefault();
        select(event.key === "Home" ? 0 : event.key === "End" ? series.length - 1
          : Math.max(0, Math.min(series.length - 1, Math.max(0, point) + step)));
      };
    });
    output.querySelectorAll("[data-keep-chart]").forEach((placeholder) => {
      const { node, readout, focused } = priorSeries[placeholder.dataset.keepChart];
      placeholder.replaceWith(node, readout);
      if (focused) node.querySelector("[data-chart-range]").focus({ preventScroll: true });
    });
    const clear = output.querySelector("[data-clear-comparison]");
    if (clear) clear.onclick = () => { compareStart = ""; compareEnd = ""; renderAnalytics(); };
  }

  function donut(items, total, value, caption, thickness = 12) {
    let offset = 0;
    const arcs = total ? items.filter((item) => item.minutes > 0).map(({ minutes, color }) => {
      const part = 100 * minutes / total;
      const arc = `<circle cx="60" cy="60" r="52" pathLength="100" stroke="${color}" stroke-dasharray="${part} 100"
        stroke-dashoffset="${-offset}" transform="rotate(-90 60 60)"/>`;
      offset += part;
      return arc;
    }).join("") : "";
    return `<div class="analytics-donut"><svg viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke-width="${thickness}">
      <circle cx="60" cy="60" r="52" stroke="var(--line)"/>${arcs}</svg><div><strong>${value}</strong><small>${caption}</small></div></div>`;
  }

  function performanceChart(series, keys, range, key) {
    if (!series.some(Number.isFinite)) return "";
    let previous = null;
    const segments = [];
    const isolated = [];
    series.forEach((value, index) => {
      if (!Number.isFinite(value)) { previous = null; return; }
      const x = series.length === 1 ? 300 : index / (series.length - 1) * 600;
      const y = 110 - value;
      const point = { x, y };
      if (previous) segments.push([previous, point]);
      else if (!Number.isFinite(series[index + 1])) isolated.push(point);
      previous = point;
    });
    const marks = [...new Set([0, .25, .5, .75, 1].map((fraction) => Math.round((keys.length - 1) * fraction)))];
    const text = `<div class="analytics-series" data-series-key="${escapeAttribute(key)}"><div class="analytics-axis-y" aria-hidden="true">${[100,75,50,25,0].map((value) => `<span>${value}</span>`).join("")}</div>
      <div class="analytics-series-panel"><svg class="analytics-chart" data-chart-range="${range}"
      viewBox="0 0 600 120" preserveAspectRatio="none" tabindex="0" role="slider" aria-label="${t("ui.date_on_the_personal_effectiveness_chart")}"
      aria-valuemin="1" aria-valuemax="${series.length}" aria-valuenow="1"
      aria-valuetext="${escapeAttribute(formatFullDate(dayForKey(keys[0]).date))} · ${Number.isFinite(series[0]) ? escapeAttribute(i18n.number(series[0], { maximumFractionDigits: 1 })) + "%" : t("ui.no_data")}">
      <path d="M0 10H600M0 35H600M0 60H600M0 85H600M0 110H600" class="chart-grid-line"/>
      <g class="chart-reveal" style="transform-box: view-box">
      ${segments.map(([a, b]) => `<path pathLength="1" d="M${a.x} ${a.y}L${b.x} ${b.y}" class="chart-performance-line"
        data-direction="${Math.sign(a.y - b.y)}"/>`).join("")}
      ${isolated.map(({ x, y }) => `<circle cx="${x}" cy="${y}" r="3"/>`).join("")}</g></svg>
      <div class="analytics-axis-x" aria-hidden="true">${marks.map((index) => {
        const { date } = dayForKey(keys[index]);
        return `<span>${i18n.date(date, { day: "numeric", month: "short" })}</span>`;
      }).join("")}</div></div></div>`;
    return text + '<p class="chart-readout" aria-live="polite"></p>';
  }

  function openDateActions(key, { keyboard = false } = {}) {
    if (organizerDialog.open) return;
    haptic();
    const rest = restFor(key);
    const restLabel = rest ? t("ui.manage_rest") : t("ui.plan_rest");
    const run = (action) => {
      dateActions.hidePopover?.();
      if (organizerDialog.open) organizerDialog.close();
      if (action === "rest" && rest) manageRest(rest);
      else startDateSelection(action === "compare" ? "compareDay" : action, key);
    };
    const anchor = calendarGrid.querySelector(`[data-date="${key}"]`);
    if (!dateActions.showPopover || !anchor) {
      showOrganizerDialog(formatDate(dayForKey(key).date), `<div class="organizer-form">
        <button type="button" class="secondary-button" data-date-action="range">${t("ui.select_period")}</button>
        <button type="button" class="secondary-button" data-date-action="compare">${t("ui.compare_with_another_date")}</button>
        <button type="button" class="secondary-button" data-date-action="rest">${restLabel}</button></div>`);
      organizerDialog.querySelectorAll("[data-date-action]").forEach((button) => {
        button.onclick = () => run(button.dataset.dateAction);
      });
      return;
    }

    dateActions.hidePopover();
    calendarGrid.querySelector('[aria-expanded="true"]')?.setAttribute("aria-expanded", "false");
    const rect = anchor.getBoundingClientRect();
    const width = Math.min(270, document.documentElement.clientWidth - 24);
    const below = rect.bottom + 5;
    const left = rect.left + rect.width / 2 - width / 2;
    dateActions.style.left = `${Math.max(12, Math.min(left, document.documentElement.clientWidth - width - 12))}px`;
    dateActions.style.top = `${below + 155 <= window.innerHeight ? below : Math.max(12, rect.top - 154)}px`;
    dateActions.querySelector("[data-date-action=rest] span").textContent = restLabel;
    dateActions.querySelectorAll("[data-date-action]").forEach((button) => {
      button.onclick = () => run(button.dataset.dateAction);
    });
    dateActions.showPopover({ source: anchor });
    anchor.setAttribute("aria-expanded", "true");
    if (keyboard) dateActions.querySelector("button").focus({ preventScroll: true });
  }

  const dateSelectionTitles = {
    range: t("ui.period_selection"), compareDay: t("ui.date_comparison"),
    compareRange: t("ui.comparison_period"), rest: t("ui.plan_rest_194")
  };

  function startDateSelection(mode, key = null) {
    const returnPage = organizerPage;
    dateSelection = { mode, first: mode === "compareDay" ? null : key, last: null,
      source: mode === "compareDay" ? key : null, returnPage, calendarAnchor, calendarScale, error: "" };
    calendarScale = "month";
    calendarScaleInput.value = calendarScale;
    if (key) calendarAnchor = dayForKey(key).date;
    else if (returnPage === "analytics") calendarAnchor = today;
    showOrganizerPage("calendar");
    selectionPanel.scrollIntoView({ block: "nearest" });
    calendarGrid.querySelector(`[data-date="${key || formatKey(today)}"]`)?.focus({ preventScroll: true });
  }

  function renderDateSelection() {
    selectionPanel.hidden = !dateSelection;
    if (!dateSelection) return;
    const { mode, first, last, source, error } = dateSelection;
    const label = (key) => {
      const { date } = dayForKey(key);
      return formatFullDate(date);
    };
    const [start, end] = first && last ? [first, last].sort() : [first, last];
    selectionTitle.textContent = dateSelectionTitles[mode];
    selectionDates.textContent = error || (mode === "compareDay" ? `${label(source)} · ${first ? label(first) : t("ui.comparison_date")}`
      : start ? `${label(start)} — ${end ? label(end) : t("ui.end_date")}` : t("ui.start_date_end_date"));
    selectionDates.classList.toggle("selection-error", Boolean(error));
    selectionConfirm.disabled = !first || (mode !== "compareDay" && !last);
    selectionConfirm.textContent = mode === "rest" ? t("ui.plan_rest") : t("ui.confirm");
  }

  function pickCalendarDate(key) {
    if (!dateSelection) return;
    if (dateSelection.mode === "compareDay" || !dateSelection.first || dateSelection.last) {
      dateSelection.first = key;
      dateSelection.last = null;
    } else {
      dateSelection.last = key;
    }
    dateSelection.error = "";
    renderCalendar();
    calendarGrid.querySelector(`[data-date="${key}"]`)?.focus({ preventScroll: true });
  }

  function cancelDateSelection() {
    if (!dateSelection) return;
    const selection = dateSelection;
    dateSelection = null;
    calendarAnchor = selection.calendarAnchor;
    calendarScale = selection.calendarScale;
    calendarScaleInput.value = calendarScale;
    showOrganizerPage(selection.returnPage);
    if (selection.returnPage === "calendar") {
      const key = selection.source || selection.first || selectedKey;
      calendarGrid.querySelector(`[data-date="${key}"]`)?.focus({ preventScroll: true });
    }
  }

  function confirmDateSelection() {
    if (!dateSelection || selectionConfirm.disabled) return;
    const { mode, first, last, source } = dateSelection;
    const [start, end] = [first, last || first].sort();
    if (!validOrganizerRange(start, end) || (mode === "compareDay" && first === source)) {
      dateSelection.error = mode === "compareDay" ? t("ui.choose_a_different_date") : t("ui.a_period_cannot_exceed_years");
      renderDateSelection();
      return;
    }
    if (mode === "rest") {
      if (state.localSync?.conflict?.kind === "rest") {
        openRestSyncConflict();
        return;
      }
      if (Object.values(state.restV2).some((item) => !item.cancelled && item.start <= end && start <= item.end)) {
        dateSelection.error = t("ui.this_period_overlaps_another_rest_period");
        renderDateSelection();
        return;
      }
      const id = crypto.randomUUID();
      state.restV2[id] = { id, start, end, updatedAt: new Date().toISOString() };
      calendarScale = dateSelection.calendarScale;
      dateSelection = null;
      saveState(); openDay(start); renderStats();
      return;
    }
    if (mode === "range") {
      analyticsStart = start; analyticsEnd = end; analyticsPeriod = "custom";
      compareStart = ""; compareEnd = "";
    } else {
      if (mode === "compareDay") {
        analyticsStart = source; analyticsEnd = source; analyticsPeriod = "custom";
      }
      compareStart = start; compareEnd = end;
    }
    showOrganizerPage("analytics");
  }

  function manageRest(rest) {
    if (state.localSync?.conflict?.kind === "rest") {
      openRestSyncConflict();
      return;
    }
    const cancel = () => {
      state.restV2[rest.id] = { ...rest, cancelled: true, updatedAt: new Date().toISOString() };
      saveState(); organizerDialog.close(); renderCalendar(); renderStats();
    };
    const render = (warning = false) => {
      showOrganizerDialog(t("ui.manage_rest"), `<div class="organizer-form">
        <p>${rest.start} — ${rest.end}</p>${warning ? "<p role=\"alert\">" + t("ui.cancelling_rest_will_bring_back_tasks_that") + "</p>" : ""}
        <button class="danger-button" type="button" data-cancel-rest>${warning ? t("ui.cancel_rest_and_restore_tasks") : t("ui.cancel_rest")}</button></div>`);
      organizerDialog.querySelector("[data-cancel-rest]").onclick = () =>
        !warning && restoredRestHasTimeConflict(rest) ? render(true) : cancel();
    };
    render();
  }

  function restoredRestHasTimeConflict(rest) {
    const blocks = [];
    for (const day of organizer.periodKeys(organizer.shift(rest.start, -1), organizer.shift(rest.end, 1))) {
      const activeRest = restFor(day);
      const offset = Date.parse(day) / 60000;
      for (const { task, calendarId } of storedAgendaRows(day)) {
        const hidden = !taskVisibleDuringRest(task, calendarId, activeRest);
        const restored = hidden && activeRest.id === rest.id;
        if (hidden && !restored) continue;
        const interval = scheduleInterval(task);
        if (interval) blocks.push({ start: offset + interval.start, end: offset + interval.end, restored });
      }
    }
    let restoredEnd = -Infinity, anyEnd = -Infinity;
    for (const block of blocks.sort((a, b) => a.start - b.start)) {
      if (block.start < (block.restored ? anyEnd : restoredEnd)) return true;
      if (block.restored) restoredEnd = Math.max(restoredEnd, block.end);
      anyEnd = Math.max(anyEnd, block.end);
    }
    return false;
  }

  function searchRecords(current) {
    const records = [];
    const calendarsById = new Map(calendars().map((calendar) => [calendar.id, calendar]));
    const categories = new Map(taskTypes().map((type) => [type.id, categoryName(type)]));
    const habits = allHabits();
    const seen = new Set();
    const addTask = (task, calendarId, key) => {
      const identity = JSON.stringify([key, calendarId, task.id]);
      if (seen.has(identity)) return;
      seen.add(identity);
      const category = categories.get(task.type) || categoryName(taskTypeById(task.type));
      const calendar = calendarName(calendarsById.get(calendarId));
      const { start, end } = taskScheduleTime(task);
      records.push({ kind: "tasks", key, calendarId, category, calendar, start, end, task, title: task.title,
        text: `${task.title} ${task.meta || ""} ${category} ${calendar}`.normalize("NFC").toLocaleLowerCase("ru") });
    };
    const starterDates = state.useStarterTemplate ? plannedDays.map(({ key }) => key) : [];
    for (const { id } of calendarsById.values()) {
      const { dayPlans } = calendarStore(id);
      for (const key of new Set([...Object.keys(dayPlans), ...starterDates])) {
        if (!isDateKey(key)) continue;
        const tasks = dayPlans[key]?.tasks ?? dayForKey(key, id).tasks;
        for (const task of tasks) addTask(task, id, key);
      }
    }

    // Virtual rows have a fixed upcoming window; an older occurrence is indexed if it has a record.
    const virtualDates = new Set(organizer.periodKeys(current, organizer.shift(current, 30)));
    for (const { date } of Object.values(state.habitMarksV2)) if (isDateKey(date)) virtualDates.add(date);
    for (const key of virtualDates) {
      const rows = storedAgendaRows(key);
      const firstVirtual = rows.length;
      appendAutomaticHabitRows(rows, key, habits);
      for (const { calendarId, task } of rows.slice(firstVirtual)) addTask(task, calendarId, key);
    }
    for (const habit of habits) {
      const rule = habit.versions.at(-1);
      const schedule = rule && habitFrequencyLabel(rule);
      records.push({ kind: "habits", key: habit.archivedAt || rule?.from || "", habit, title: habit.name,
        text: `${habit.name} ${schedule || ""}`.normalize("NFC").toLocaleLowerCase("ru") });
    }
    return records.sort((a, b) => b.key.localeCompare(a.key) || b.kind.localeCompare(a.kind) ||
      (a.start || "").localeCompare(b.start || "") || a.title.localeCompare(b.title, "ru"));
  }

  function openSearchTask(record) {
    const { task, key, calendarId, category, calendar, start, end } = record;
    dateSelection = null;
    openDay(key);
    showOrganizerPage("calendar");
    const rest = restFor(key);
    if (rest && !taskVisibleDuringRest(task, calendarId, rest)) {
      const date = dayForKey(key).date;
      showOrganizerDialog(task.title, `<div class="organizer-form search-task-context">
        <p><strong>${t("ui.task_hidden_during_rest")}</strong></p>
        <p>${escapeHtml([formatFullDate(date), start && (end ? `${start}–${end}` : start), category, calendar].filter(Boolean).join(" · "))}</p>
        ${task.meta ? `<p>${escapeHtml(task.meta)}</p>` : ""}</div>`);
      return;
    }
    const row = Array.from(taskList.children).find((item) => item.dataset.taskId === task.id && item.dataset.calendarId === calendarId);
    row?.querySelector(".task-content-button")?.focus();
  }

  function openOrganizerSearch(event) {
    if (organizerSearch.open || appRoot.inert || screenLocked || authBlocked) return;
    const trigger = event.currentTarget;
    organizerSearch.innerHTML = `<form method="dialog" class="organizer-dialog-head"><h2 id="organizerSearchTitle">${t("ui.search")}</h2>
      <button class="icon-button crest-dismiss" aria-label="${t("ui.close")}" title="${t("ui.close")}"></button></form>
      <div class="organizer-search-field"><input class="organizer-search-input" type="search" aria-label="${t("ui.search")}" placeholder="${t("ui.search")}" autocomplete="off" enterkeyhint="search" autofocus>
      <button class="icon-button crest-dismiss" type="button" data-clear-search aria-label="${t("ui.clear_search")}" title="${t("ui.clear_search")}" hidden></button></div>
      <div class="organizer-search-filters" role="group" aria-label="${t("ui.result_type")}">
        <button type="button" class="secondary-button compact-button" data-search-kind="all" aria-pressed="true">${t("ui.all")}</button>
        <button type="button" class="secondary-button compact-button" data-search-kind="tasks" aria-pressed="false">${t("ui.tasks")}</button>
        <button type="button" class="secondary-button compact-button" data-search-kind="habits" aria-pressed="false">${t("ui.habits")}</button>
      </div>
      <p class="organizer-search-count" role="status" aria-live="polite"></p>
      <div class="organizer-search-results"></div>
      <nav class="organizer-search-pagination" aria-label="${t("ui.result_pages")}" hidden>
        <button type="button" class="secondary-button" data-search-page="-1">${t("ui.back")}</button>
        <span></span>
        <button type="button" class="secondary-button" data-search-page="1">${t("ui.next_207")}</button>
        <button type="button" class="secondary-button" data-search-last>${t("ui.last")}</button>
      </nav>`;
    const input = organizerSearch.querySelector("input");
    const clear = organizerSearch.querySelector("[data-clear-search]");
    const count = organizerSearch.querySelector('[role="status"]');
    const results = organizerSearch.querySelector(".organizer-search-results");
    const pagination = organizerSearch.querySelector(".organizer-search-pagination");
    const previous = pagination.querySelector('[data-search-page="-1"]');
    const next = pagination.querySelector('[data-search-page="1"]');
    const last = pagination.querySelector("[data-search-last]");
    const pageSize = 50;
    let records, matches = [], page = 0, destination;
    let kind = "all";
    const pageCount = () => Math.ceil(matches.length / pageSize);
    const renderPage = () => {
      const fragment = document.createDocumentFragment();
      for (const record of matches.slice(page * pageSize, (page + 1) * pageSize)) {
        const { habit, task, title, key, calendarId, category, calendar, start, end } = record;
        const date = task && dayForKey(key).date;
        const details = habit ? [habit.archivedAt ? t("ui.archived_habit") : t("ui.habit")]
          : [t("search.task_date", { date: formatFullDate(date) }), start && (end ? `${start}–${end}` : start),
            category, calendar === category ? "" : calendar, !taskVisibleDuringRest(task, calendarId, restFor(key)) && t("ui.hidden_during_rest")];
        const button = document.createElement("button");
        button.type = "button";
        const detail = details.filter(Boolean).join(" · ");
        button.innerHTML = `<strong>${escapeHtml(title)}</strong><small>${escapeHtml(detail)}</small>`;
        button.onclick = () => {
          destination = () => {
            if (task) openSearchTask(record);
            else {
              openedHabitId = habit.id;
              habitHistoryDate = formatKey(today);
              showOrganizerPage("habits");
              habitSpace.querySelector("[data-habits-back]")?.focus();
            }
          };
          organizerSearch.close();
        };
        fragment.appendChild(button);
      }
      results.replaceChildren(fragment);
      pagination.hidden = pageCount() <= 1;
      pagination.querySelector("span").textContent = `${page + 1} / ${pageCount()}`;
      previous.disabled = page === 0;
      next.disabled = last.disabled = page + 1 >= pageCount();
    };
    const render = () => {
      const query = input.value.trim().normalize("NFC").toLocaleLowerCase("ru");
      clear.hidden = !input.value;
      if (query && !records) records = searchRecords(formatKey(today));
      matches = query ? records.filter((record) => (kind === "all" || kind === record.kind) && record.text.includes(query)) : [];
      page = 0;
      count.textContent = !query ? "" : matches.length ? i18n.plural("search.count", matches.length) : t("ui.no_results_found");
      renderPage();
    };
    const refresh = () => { records = undefined; render(); };
    const changePage = (index) => {
      page = index;
      renderPage();
      results.querySelector("button")?.focus();
    };
    previous.onclick = () => changePage(page - 1);
    next.onclick = () => changePage(page + 1);
    last.onclick = () => changePage(pageCount() - 1);
    clear.onclick = () => { input.value = ""; render(); input.focus(); };
    input.addEventListener("input", (e) => { if (!e.isComposing) render(); });
    input.addEventListener("compositionend", render);
    organizerSearch.addEventListener("search-data-change", refresh);
    organizerSearch.querySelectorAll("[data-search-kind]").forEach((button) => {
      button.onclick = () => {
        kind = button.dataset.searchKind;
        organizerSearch.querySelectorAll("[data-search-kind]").forEach((item) => {
          item.setAttribute("aria-pressed", String(item === button));
        });
        render();
      };
    });
    const viewport = window.visualViewport;
    const fitViewport = () => {
      if (!viewport) return;
      organizerSearch.style.setProperty("--search-keyboard", `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`);
      organizerSearch.style.setProperty("--search-viewport-top", `${viewport.offsetTop}px`);
    };
    organizerSearch.addEventListener("close", () => {
      viewport?.removeEventListener("resize", fitViewport);
      viewport?.removeEventListener("scroll", fitViewport);
      organizerSearch.removeEventListener("search-data-change", refresh);
      if (screenLocked || appRoot.inert || organizerSearch.open) return;
      if (destination) destination();
      else trigger?.focus({ preventScroll: true });
    }, { once: true });
    viewport?.addEventListener("resize", fitViewport);
    viewport?.addEventListener("scroll", fitViewport);
    fitViewport();
    organizerSearch.showModal();
    input.focus({ preventScroll: true });
  }

  function haptic() {
    if (state.haptics !== false) navigator.vibrate?.(12);
  }

  function showOrganizerSettingsStatus(message) {
    const status = document.querySelector("#organizerSettingsStatus");
    status.textContent = message;
    status.hidden = false;
  }

  function closePrivateSurfaces() {
    document.activeElement?.blur();
    for (const surface of document.querySelectorAll("dialog[open]")) surface.close();
    for (const surface of document.querySelectorAll("[popover]")) surface.hidePopover?.();
    document.querySelectorAll("[data-menu-exit]").forEach((surface) => surface.remove());
    organizerSearch.replaceChildren();
    organizerDialog.replaceChildren();
    closeCalendarEditor();
    closeTaskEditor();
    closeProfileModal();
    closeDayModal();
    if (organizerPage === "settings") settings.close();
    if (organizerPage === "settings") showOrganizerPage("calendar");
  }

  function lockSettingValue() { return localStorage.getItem(`${storageKey}:lock-v2`) || "0"; }

  function rememberActivity() {
    if (!currentSession || screenLocked || appRoot.inert || protection.readLock(localStorage, storageKey).locked) return;
    protection.writeLock(localStorage, storageKey, false, Date.now());
  }

  function resumeProtectedScreen() {
    const record = protection.readLock(localStorage, storageKey);
    const minutes = protection.mode(lockSettingValue());
    const monotonicElapsed = backgroundedTick === null ? 0 : performance.now() - backgroundedTick;
    if (currentSession && (screenLocked || protection.checkLock(minutes, record, Date.now(), { hiddenAt: backgroundedAt }) ||
      (minutes > 0 && monotonicElapsed >= minutes * 60000))) lockOrganizerScreen();
    backgroundedAt = backgroundedTick = null;
    if (currentSession && !screenLocked && !authBlocked) {
      setAuthenticatedUi(true);
      rememberActivity();
      handleAppResume();
    }
  }

  async function restoreProtectedPage() {
    if (!currentSession || screenLocked || authBlocked) return;
    const epoch = authEpoch;
    const snapshotMissing = bootstrapUserId && !localStorage.getItem(storageKey);
    if (snapshotMissing || localStorage.getItem(protection.revokedKey(storageKey))) { endInvalidSession(); return; }
    try {
      const { data, error } = await authClient.auth.getSession();
      if (epoch !== authEpoch) return;
      if (protection.invalidSession(error) || (!error && data.session?.user.id !== currentSession?.user.id)) {
        endInvalidSession();
        return;
      }
      if (data.session) currentSession = data.session;
    } catch { /* A network interruption is not a revocation. */ }
    if (epoch === authEpoch) resumeProtectedScreen();
  }

  function lockOrganizerScreen({ persist = true } = {}) {
    screenLocked = true;
    authEpoch++;
    setAuthenticatedUi(false);
    closePrivateSurfaces();
    if (persist) protection.writeLock(localStorage, storageKey, true, Date.now());
    setAuthStatus(t("ui.crest_is_locked_sign_in_again_to"));
  }

  function unlockOrganizerScreen(session) {
    authEpoch++;
    screenLocked = false;
    authBlocked = false;
    const key = `crest-user-${session.user.id}`;
    localStorage.removeItem(protection.revokedKey(key));
    sessionStorage.removeItem(recoveryGuard);
    protection.writeLock(localStorage, key, false, Date.now());
    if (bootstrapUserId !== session.user.id) sessionStorage.setItem(`${key}:reauth-handoff-v2`, "1");
  }

  function passkeyCancelled(error) {
    return ["NotAllowedError", "AbortError"].includes(error?.name) ||
      ["NotAllowedError", "AbortError"].includes(error?.cause?.name) || error?.code === "ERROR_CEREMONY_ABORTED";
  }

  async function organizerRpc(name, args) {
    if (!currentSession || screenLocked) throw new Error("Sign in required");
    const epoch = authEpoch;
    const { data, error } = await authClient.rpc(name, args);
    if (epoch !== authEpoch) throw new Error("Session changed");
    if (protection.invalidSession(error)) endInvalidSession();
    if (error) throw error;
    return data;
  }

  async function openOrganizerDevices() {
    showOrganizerDialog(t("ui.devices"), "<div class=\"organizer-form\" data-device-list>" + t("ui.loading") + "</div>");
    const list = organizerDialog.querySelector("[data-device-list]");
    try {
      const devices = await organizerRpc("crest_list_devices");
      list.replaceChildren();
      for (const device of devices) {
        const row = document.createElement("form");
        row.className = "organizer-form";
        const agent = device.browser || "";
        const browser = /Edg\//.test(agent) ? "Edge" : /Firefox\//.test(agent) ? "Firefox"
          : /Chrome\//.test(agent) ? "Chrome" : /Safari\//.test(agent) ? "Safari" : t("ui.browser");
        const os = /iPhone|iPad/.test(agent) ? "iOS" : /Android/.test(agent) ? "Android"
          : /Windows/.test(agent) ? "Windows" : /Macintosh/.test(agent) ? "macOS" : /Linux/.test(agent) ? "Linux" : "";
        row.innerHTML = `<label>${escapeHtml([browser, os, device.current_device ? t("ui.this_device") : ""].filter(Boolean).join(" · "))}
          <input name="name" maxlength="80" required></label>
          <small>${escapeHtml(i18n.date(new Date(device.last_active), { dateStyle: "medium", timeStyle: "short" }))}</small>
          <div class="organizer-form-actions"><button class="secondary-button compact-button">${t("ui.rename")}</button>
          ${device.current_device ? "" : "<button type=\"button\" class=\"danger-button\" data-revoke-device>" + t("ui.end_session") + "</button>"}</div>`;
        row.elements.name.value = device.label || [browser, os].filter(Boolean).join(" · ");
        row.onsubmit = async (event) => {
          event.preventDefault();
          try {
            if (!await organizerRpc("crest_rename_device", { p_session: device.id, p_label: row.elements.name.value })) throw new Error();
            await openOrganizerDevices();
          } catch { showOrganizerDialog(t("ui.device"), "<p>" + t("ui.could_not_save_the_name") + "</p>"); }
        };
        const revoke = row.querySelector("[data-revoke-device]");
        if (revoke) revoke.onclick = async () => {
          if (!window.confirm(t("ui.end_this_crest_session"))) return;
          try {
            await organizerRpc("crest_revoke_device", { p_session: device.id });
            await openOrganizerDevices();
          } catch { showOrganizerDialog(t("ui.device"), "<p>" + t("ui.could_not_end_the_session") + "</p>"); }
        };
        list.appendChild(row);
      }
      if (!devices.length) list.textContent = t("ui.no_active_sessions");
    } catch { list.textContent = t("ui.the_device_list_is_unavailable"); }
  }

  async function openOrganizerAgents() {
    showOrganizerDialog(t("ui.integrations"), `<form class="organizer-form" data-agent-form>
      <label>${t("ui.agent_name")}<input name="name" maxlength="80" required></label>
      <label>${t("ui.mode")}<select name="mode"><option value="observe">${t("ui.observer")}</option>
        <option value="confirm">${t("ui.with_confirmation")}</option><option value="auto">${t("ui.autonomous")}</option></select></label>
      <fieldset><legend>${t("ui.permissions")}</legend>
      ${[["schedule.read",t("ui.read_schedule")],["analytics.read",t("ui.read_analytics")],["task.create",t("ui.create_tasks")],
        ["task.edit",t("ui.edit_tasks")],["task.move",t("ui.move_tasks")],["task.delete",t("ui.delete_tasks")],
        ["task.complete",t("ui.mark_tasks_complete")],["habit.manage",t("ui.manage_habits")],["rest.manage",t("ui.manage_rest_243")]]
        .map(([value,label]) => `<label class="inline-choice"><input type="checkbox" name="scope" value="${value}">${label}</label>`).join("")}</fieldset>
      <button class="primary-button">${t("ui.create_access")}</button>
      <p data-agent-status role="status" hidden></p>
      <label data-created-key hidden>${t("ui.passkey")}<input readonly></label></form>
      <div class="organizer-form" data-agent-list></div>`);
    const form = organizerDialog.querySelector("[data-agent-form]");
    const list = organizerDialog.querySelector("[data-agent-list]");
    const status = (text) => {
      const field = form.querySelector("[data-agent-status]");
      field.hidden = false;
      field.textContent = text;
    };
    const refresh = async () => {
      const data = await organizerRpc("crest_agent_settings");
      if (!data) throw new Error();
      list.replaceChildren();
      for (const agent of data.agents.filter((item) => !item.revoked_at)) {
        const row = document.createElement("div");
        row.className = "organizer-form-actions";
        const name = document.createElement("strong");
        name.textContent = agent.name;
        const button = document.createElement("button");
        button.className = "danger-button";
        button.textContent = t("ui.revoke");
        button.onclick = async () => {
          if (!window.confirm(t("ui.revoke_this_agent_s_access"))) return;
          try { await organizerRpc("crest_revoke_agent", { p_id: agent.id }); await refresh(); }
          catch { status(t("ui.could_not_revoke_access")); }
        };
        row.append(name, button);
        list.appendChild(row);
      }
      for (const proposal of data.proposals) {
        const row = document.createElement("section");
        row.className = "agent-proposal";
        const label = document.createElement("strong");
        label.textContent = `${proposal.name} · ${proposal.action}`;
        const preview = document.createElement("pre");
        preview.textContent = JSON.stringify(proposal.args, null, 2);
        row.append(label, preview);
        if (proposal.status === "pending") for (const [approve, text] of [[true, t("ui.approve")], [false, t("ui.reject")]]) {
          const button = document.createElement("button");
          button.className = "secondary-button compact-button";
          button.textContent = text;
          button.onclick = async () => {
            try { await organizerRpc("crest_review_proposal", { p_id: proposal.id, p_approve: approve }); await refresh(); }
            catch { status(t("ui.could_not_save_the_decision")); }
          };
          row.appendChild(button);
        }
        list.appendChild(row);
      }
      if (data.log.length) {
        const details = document.createElement("details");
        const summary = document.createElement("summary");
        summary.textContent = t("ui.activity_log");
        details.appendChild(summary);
        for (const item of data.log) {
          const line = document.createElement("p");
          line.textContent = `${i18n.date(new Date(item.created_at), { dateStyle: "medium", timeStyle: "short" })} · ${item.name} · ${item.action} · ${item.outcome}`;
          details.appendChild(line);
        }
        list.appendChild(details);
      }
    };
    form.onsubmit = async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const mode = data.get("mode");
      const scope = data.getAll("scope").filter((item) => mode !== "observe" || item.endsWith(".read"));
      if (!scope.length) { status(t("ui.select_at_least_one_permission")); return; }
      try {
        const secret = await organizerRpc("crest_create_agent",
          { p_name: data.get("name"), p_mode: mode, p_scopes: scope });
        const field = form.querySelector("[data-created-key]");
        field.hidden = false;
        field.querySelector("input").value = secret;
        status(t("ui.the_key_is_shown_once"));
        await refresh();
      } catch { status(t("ui.could_not_create_access")); }
    };
    try { await refresh(); }
    catch { status(t("ui.integrations_are_unavailable")); }
  }

  function organizerBackupPayload() {
    captureActiveNotesDraft();
    const payload = exportProgressState();
    delete payload.pendingLegacyImport;
    delete payload.recoveryPending;
    return payload;
  }

  function organizerBackupEnvelope() {
    let restoredFromKpiMethodVersion;
    try { restoredFromKpiMethodVersion = localStorage.getItem(`${storageKey}:restored-kpi-method`); } catch {}
    return { format: "crest-progress-v2", at: new Date().toISOString(), kpiMethodVersion: organizer.kpiMethodVersion,
      restoredFromKpiMethodVersion: restoredFromKpiMethodVersion || null, payload: organizerBackupPayload() };
  }

  function downloadOrganizerFile(name, body, type) {
    const uri = URL.createObjectURL(new Blob([body], { type }));
    const link = document.createElement("a");
    link.href = uri;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(uri), 1000);
  }

  function organizerBackupKey() {
    return `${storageKey}:backups-v2`;
  }

  function readOrganizerBackups() {
    try { return JSON.parse(localStorage.getItem(organizerBackupKey()) || "[]"); }
    catch { return []; }
  }

  function makeOrganizerBackup(existing = readOrganizerBackups(), restConflict) {
    const backup = organizerBackupEnvelope();
    if (restConflict) {
      const { ids, baseline, local, remote } = restConflict;
      backup.restConflict = { ids, baseline, local, remote };
    }
    const next = [backup, ...existing].slice(0, 5);
    try { localStorage.setItem(organizerBackupKey(), JSON.stringify(next)); }
    catch { return null; }
    return backup;
  }

  async function listDeviceBackups() {
    const legacy = readOrganizerBackups();
    try { return [...await window.CrestBackupStorage.list(storageKey), ...legacy]; }
    catch { return legacy; }
  }

  async function createDeviceBackup({ safety = false } = {}) {
    captureActiveNotesDraft();
    return updateSharedProgress(async () => {
      if (bootstrapUserId && !getSyncSettings({ silent: true })) return false;
      const backup = organizerBackupEnvelope();
      if (!safety && !validOrganizerBackup(backup.payload)) return false;
      await window.CrestBackupStorage.save(storageKey, crypto.randomUUID(), { ...backup, safety });
      return true;
    });
  }

  function readRestoreOperation() {
    return readStoredState(storageKey + ":restore-operation-v2").operationId || null;
  }

  function clearRestoreOperation(id) {
    if (readRestoreOperation() === id) localStorage.removeItem(storageKey + ":restore-operation-v2");
  }

  function openOrganizerBackups() {
    closeProfileModal();
    showOrganizerPage("settings");
    settings.open("data");
  }

  async function restoreOrganizerBackup(payload, sourceKpiMethodVersion) {
    if (!validOrganizerBackup(payload)) throw new Error("Invalid backup");
    if (!window.confirm(t("ui.restore_entries_from_the_selected_backup_your"))) return false;
    const normalized = normalizeSyncSnapshot(payload);
    if (!validOrganizerBackup(normalized)) throw new Error("Invalid migrated backup");
    if (readRestoreOperation()) return "unknown";
    if (!await createDeviceBackup({ safety: true })) throw new Error("Could not save a safety copy");
    const sourceVersion = typeof sourceKpiMethodVersion === "string" && /^[a-z0-9][a-z0-9._-]{0,63}$/i.test(sourceKpiMethodVersion)
      ? sourceKpiMethodVersion : "unknown";
    if (!localPreview) {
      if (!await pushCloudState()) throw new Error("Could not synchronize current state");
      return withProgressCloudLock(async () => {
        await readSharedProgress();
        if (readRestoreOperation()) return "unknown";
        if (state.localSync?.pending || !state.cloudRevision) throw new Error("Unconfirmed current progress");
        const syncSettings = getSyncSettings({ silent: true });
        const operationId = crypto.randomUUID();
        const baseRevision = state.cloudRevision;
        localStorage.setItem(storageKey + ":restore-operation-v2", JSON.stringify({ operationId, sourceVersion }));
        let response;
        try {
          response = await cloudRequest("restore", syncSettings, { operationId, baseRevision, payload: normalized });
        } catch {
          try { response = await cloudRequest("restore_status", syncSettings, { operationId }); } catch {}
        }
        return settleRestoreOperation(operationId, response);
      });
    }
    await updateSharedProgress(() => applyCloudState(normalized, null, null));
    try { localStorage.setItem(`${storageKey}:restored-kpi-method`, sourceVersion); } catch {}
    closeProfileModal();
    showOrganizerPage("calendar");
    return true;
  }

  async function settleRestoreOperation(id, response, preserveDraft = false) {
    if (!response || response.status === "unknown") {
      setSyncStatus(t("backup.restore.unknown"), "error");
      return "unknown";
    }
    if (["rejected", "cancelled"].includes(response.status)) {
      clearRestoreOperation(id);
      setSyncStatus(t("backup.restore.cancelled"), "error");
      return "cancelled";
    }
    if (response.status !== "applied" || !Number.isSafeInteger(response.applied_revision) ||
      !Number.isSafeInteger(response.revision) || response.revision < response.applied_revision || !response.backup_id ||
      !validOrganizerBackup(response.payload)) return "unknown";
    return updateSharedProgress(async () => {
      if (readRestoreOperation() !== id) return false;
      if (state.localSync?.pending || state.localSync?.conflict) {
        if (!preserveDraft) {
          setSyncStatus(t("backup.restore.pending_edits"), "error");
          return "pending-edits";
        }
        const draft = organizerBackupEnvelope();
        const changes = structuredClone(state.localSync);
        await window.CrestBackupStorage.save(storageKey, crypto.randomUUID(), { ...draft, safety: true });
        if (!getSyncSettings({ silent: true }) || readRestoreOperation() !== id || !progressSync.equal(changes, state.localSync) ||
          !progressSync.equal(draft.payload, organizerBackupPayload())) return "pending-edits";
      }
      if (response.revision < (state.cloudRevision || 0)) return "unknown";
      const confirmed = normalizeSyncSnapshot(response.payload);
      await applyCloudState(confirmed, response.updated_at, response.revision, { confirmed });
      const record = readStoredState(storageKey + ":restore-operation-v2");
      try { localStorage.setItem(storageKey + ":restored-kpi-method", record.sourceVersion || "unknown"); } catch {}
      clearRestoreOperation(id);
      setSyncStatus(t("backup.restore.applied"), "ok");
      return true;
    });
  }

  async function reviewRestoreOperation(cancel = false, preserveDraft = false) {
    captureActiveNotesDraft();
    return withProgressCloudLock(async () => {
      const operationId = readRestoreOperation();
      const syncSettings = getSyncSettings({ silent: true });
      if (!operationId || !syncSettings) return false;
      let response;
      try { response = await cloudRequest(cancel ? "restore_cancel" : "restore_status", syncSettings, { operationId }); }
      catch {}
      return settleRestoreOperation(operationId, response, preserveDraft);
    }, { auto: false });
  }

  function validOrganizerBackup(payload) {
    if (!payload || (payload.calendarData === undefined && payload.dayPlans === undefined && payload.lockedDays === undefined)) return false;
    try { window.CrestProgressValidation.validateProgressPayload(payload); return true; }
    catch { return false; }
  }

  function exportOrganizerCsv() {
    const quote = (value) => {
      const str = String(value ?? "");
      return `"${(/^[=+@\-\t\r\n]/.test(str) ? "'" + str : str).replace(/"/g, '""')}"`;
    };
    const header = [t("ui.date"), t("ui.name"), t("ui.category"), t("ui.start"), t("ui.end"), t("ui.completed"), t("ui.description")];
    const lines = [header.map(quote).join(",")];
    for (const key of organizer.periodKeys(earliestOrganizerDate(), formatKey(today))) {
      for (const { task, done } of agendaRows(key, { includeRestHidden: true })) {
        const { start, end } = taskScheduleTime(task);
        lines.push([key, task.title, categoryName(taskTypeById(task.type)), start, end, done ? 1 : 0, task.meta].map(quote).join(","));
      }
    }
    downloadOrganizerFile("crest-schedule.csv", "\ufeff" + lines.join("\r\n"), "text/csv;charset=utf-8");
  }

  function toggleDayEditor() {
    isEditingDay = !isEditingDay;
    if (isEditingDay) ensureDayPlan(selectedKey);
    if (!isEditingDay) closeTaskEditor();
    renderDay();
  }

  function saveDayFocus() {
    if (!isEditingDay) return;
    const plan = ensureDayPlan(selectedKey);
    plan.focus = dayFocus.textContent.trim() || "Без фокуса";
    plan.updatedAt = new Date().toISOString();
    saveState();
    renderCalendar();
  }

  function handleFocusKeydown(event) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    dayFocus.blur();
  }

  function openTaskActions(anchor, taskId, calendarId) {
    if (!taskActions.showPopover) { openTaskEditor(taskId, calendarId); return; }
    taskActions.hidePopover();
    const rect = anchor.getBoundingClientRect();
    const menuWidth = Math.min(234, document.documentElement.clientWidth - 24);
    const row = anchor.closest(".task-row").getBoundingClientRect();
    const left = window.matchMedia("(min-width: 761px)").matches ? rect.left + 116 : row.right - menuWidth - 10;
    taskActions.style.left = `${Math.max(12, Math.min(left, document.documentElement.clientWidth - menuWidth - 12))}px`;
    const task = agendaRows(selectedKey).find((row) => row.calendarId === calendarId && row.task.id === taskId)?.task;
    const habit = task && allHabits().find((item) => item.id === legacyHabitId(calendarId, task));
    const rule = habit && organizer.habitRule(habit, selectedKey);
    const canMeasure = rule && rule.unit !== "fact" && selectedKey <= formatKey(today) && (!habit.archivedAt || selectedKey < habit.archivedAt);
    taskActions.querySelector('[data-task-action="habit"]').hidden = !canMeasure;
    taskActions.style.top = `${Math.max(12, Math.min(rect.bottom, window.innerHeight - (canMeasure ? 214 : 166)))}px`;
    taskActions.querySelectorAll("button").forEach((button) => {
      button.onclick = () => {
        taskActions.hidePopover();
        if (button.dataset.taskAction === "habit") {
          openHabitMark(habit, selectedKey, rule, habitValue(habit, selectedKey));
          return;
        }
        if (button.dataset.taskAction === "delete") {
          if (!window.confirm(t("ui.delete_this_task"))) { anchor.focus(); return; }
          editingTaskId = taskId;
          editingTaskCalendarId = calendarId;
          deleteTaskFromEditor();
          return;
        }
        openTaskEditor(taskId, calendarId, button.dataset.taskAction === "move");
      };
    });
    taskActions.showPopover({ source: anchor });
    taskActions.querySelector("button").focus();
  }

  function openTaskEditor(taskId, calendarId, moving = false) {
    const task = agendaRows(selectedKey, { includeRestHidden: true })
      .find((item) => item.calendarId === calendarId && item.task.id === taskId)?.task;
    if (!task) return;
    editingTaskId = task.id;
    editingTaskCalendarId = calendarId;
    taskEditorEyebrow.textContent = t("ui.task_270");
    taskEditorTitle.textContent = moving ? t("ui.move_task") : t("ui.edit_task");
    taskTitleInput.value = task.title;
    taskMetaInput.value = task.meta || "";
    const { start, end } = taskScheduleTime(task);
    taskStartInput.value = start;
    taskEndInput.value = end;
    taskChallengeInput.checked = Boolean(task.challenge);
    updateTaskChallengeNote();
    renderTaskTypeOptions(task.type || defaultTaskTypeForCalendar());
    newTaskTypeEditor.hidden = true;
    saveTaskButton.textContent = moving ? t("ui.move") : t("ui.save");
    deleteTaskButton.hidden = moving;
    taskModal.classList.toggle("is-moving", moving);
    document.querySelector("#taskTitleLabel").textContent = moving ? t("ui.task_270") : t("ui.name");
    document.querySelector("#taskDateLabel").textContent = moving ? t("ui.new_date") : t("ui.date");
    taskTitleInput.readOnly = moving;
    showTaskEditor();
  }

  function openAddTaskEditor() {
    editingTaskId = null;
    editingTaskCalendarId = "tasks";
    taskEditorEyebrow.textContent = t("ui.new_task");
    taskEditorTitle.textContent = t("ui.new_task");
    taskTitleInput.value = "";
    taskMetaInput.value = "";
    taskStartInput.value = "";
    taskEndInput.value = "";
    taskChallengeInput.checked = false;
    updateTaskChallengeNote();
    renderTaskTypeOptions(defaultTaskTypeForCalendar());
    newTaskTypeEditor.hidden = true;
    newTaskTypeName.value = "";
    saveTaskButton.textContent = t("ui.save");
    deleteTaskButton.hidden = true;
    showTaskEditor();
  }

  function showTaskEditor() {
    taskDateInput.value = selectedKey;
    updateDateField(taskDateInput);
    clearTaskScheduleFeedback();
    document.body.classList.add("modal-open");
    taskModal.classList.add("is-open");
    slidePage(taskModal.querySelector(".task-panel"));
    taskModal.inert = false;
    taskModal.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      if (taskModal.classList.contains("is-open")) {
        (taskModal.classList.contains("is-moving") ? taskDateInput : taskEditorTitle).focus();
      }
    });
  }

  function closeTaskEditor() {
    taskModal.classList.remove("is-open");
    taskModal.inert = true;
    taskModal.classList.remove("is-moving");
    taskTitleInput.readOnly = false;
    document.querySelector("#taskTitleLabel").textContent = t("ui.name");
    document.querySelector("#taskDateLabel").textContent = t("ui.date");
    taskModal.setAttribute("aria-hidden", "true");
    editingTaskId = null;
    if (!activeModal && !calendarEditorModal.classList.contains("is-open")) {
      document.body.classList.remove("modal-open");
    }
  }

  function clearTaskScheduleFeedback() {
    taskDateError.hidden = true;
    taskConflict.hidden = true;
    useSuggestedTime.onclick = null;
    habitMoveConflict.hidden = true;
    confirmHabitMove.onclick = null;
  }

  function updateTaskChallengeNote() {
    taskChallengeNote.hidden = !taskChallengeInput.checked;
  }

  function updateDateField(input) {
    const display = input.nextElementSibling;
    const value = input.value;
    const date = validOrganizerRange(value, value) && dayForKey(value).date;
    if (input.type !== "date") {
      input.placeholder = t("ui.yyyy_mm_dd");
      input.pattern = "[0-9]{4}-[0-9]{2}-[0-9]{2}";
    }
    display.textContent = date ? formatFullDate(date) : "";
    input.parentElement.classList.toggle("has-date", Boolean(date));
  }

  function saveTaskFromEditor({ allowConflict = false, approvedHabitMove = null } = {}) {
    if (approvedHabitMove !== null) {
      habitMoveConflict.hidden = true;
      confirmHabitMove.onclick = null;
    }
    const title = taskTitleInput.value.trim();
    if (!title) {
      taskTitleInput.focus();
      return;
    }

    if (!taskDateInput.reportValidity()) return;
    const sourceKey = selectedKey;
    const targetKey = taskDateInput.value;
    const calendarId = editingTaskCalendarId;
    if (!validOrganizerRange(targetKey, targetKey)) {
      taskDateError.textContent = t("ui.enter_a_valid_date_in_yyyy_mm");
      taskDateError.hidden = false;
      taskDateInput.focus();
      return;
    }
    const targetDay = dayForKey(targetKey, calendarId);
    const sourceTasks = agendaRows(sourceKey, { includeRestHidden: true })
      .filter((row) => row.calendarId === calendarId).map((row) => row.task);
    const existing = editingTaskId === null ? null : sourceTasks.find((task) => task.id === editingTaskId);
    if (editingTaskId !== null && !existing) {
      taskDateError.textContent = t("ui.this_task_has_changed_close_the_editor");
      taskDateError.hidden = false;
      return;
    }

    const task = {
      ...(existing || { id: crypto.randomUUID(), createdAt: new Date().toISOString() }),
      title,
      meta: taskMetaInput.value.trim(),
      type: taskTypeInput.value,
      startTime: taskStartInput.value,
      endTime: taskEndInput.value,
      challenge: taskChallengeInput.checked
    };
    if ((task.endTime && !task.startTime) || (task.startTime && task.startTime === task.endTime)) {
      taskDateError.textContent = t("ui.enter_a_start_time_and_a_different");
      taskDateError.hidden = false;
      return;
    }
    if ([task.startTime, task.endTime].some((value) => value && !validTime(value))) {
      taskDateError.textContent = t("ui.enter_a_time_in_hh_mm_format");
      taskDateError.hidden = false;
      return;
    }
    const moving = existing && sourceKey !== targetKey;
    const linkedHabitId = legacyHabitId(calendarId, task);
    if (moving && storedAgendaRows(targetKey).some(({ task: item, calendarId: owner }) =>
      (owner === calendarId && item.id === task.id) ||
      (linkedHabitId && legacyHabitId(owner, item) === linkedHabitId))) {
      taskDateError.textContent = t("ui.another_copy_of_this_task_is_already");
      taskDateError.hidden = false;
      return;
    }
    const interval = scheduleInterval(task);
    if (interval && !allowConflict) {
      const occupied = occupiedScheduleIntervals(targetDay.date, sourceKey, existing?.id, calendarId);
      if (occupied.some((block) => interval.start < block.end && block.start < interval.end)) {
        showTaskTimeConflict(interval, occupied);
        return;
      }
    }
    const habitMove = moving && linkedHabitId ? planLinkedHabitMove(linkedHabitId, sourceKey, targetKey, existing, calendarId) : null;
    if (habitMove?.error) {
      taskDateError.textContent = habitMove.error;
      taskDateError.hidden = false;
      return;
    }
    if (habitMove?.message && habitMove.signature !== approvedHabitMove) {
      habitMoveMessage.textContent = habitMove.message;
      habitMoveConflict.hidden = false;
      confirmHabitMove.onclick = () => saveTaskFromEditor({ allowConflict, approvedHabitMove: habitMove.signature });
      return;
    }
    const timestamp = new Date().toISOString();
    task.updatedAt = timestamp;
    if (moving) task.scheduledAt = timestamp;
    const targetPlan = ensureDayPlan(targetKey, calendarId);
    if (!existing || moving) {
      targetPlan.tasks.push(task);
    } else {
      const index = targetPlan.tasks.findIndex((item) => item.id === task.id);
      if (index < 0) targetPlan.tasks.push(task);
      else targetPlan.tasks[index] = task;
    }
    targetPlan.updatedAt = timestamp;
    if (moving) {
      const sourcePlan = ensureDayPlan(sourceKey, calendarId);
      sourcePlan.tasks = sourcePlan.tasks.filter((item) => item.id !== task.id);
      sourcePlan.updatedAt = timestamp;
      const sourceEntry = readEntryForCalendar(sourceKey, calendarId);
      if (Object.hasOwn(sourceEntry.tasks, task.id)) {
        const targetEntry = ensureEntry(targetKey, calendarId);
        targetEntry.tasks[task.id] = sourceEntry.tasks[task.id];
        delete sourceEntry.tasks[task.id];
        sourceEntry.updatedAt = timestamp;
        targetEntry.updatedAt = timestamp;
      }
      if (linkedHabitId) {
        if (typeof habitMove.done === "boolean") {
          const targetEntry = ensureEntry(targetKey, calendarId);
          targetEntry.tasks[task.id] = habitMove.done;
          targetEntry.updatedAt = timestamp;
        }
        if (!habitMove.keepSource || task.automaticHabit) {
          setHabitValue(linkedHabitId, sourceKey, habitMove.keepSource ? habitMove.source : 0,
            { skipSchedule: Boolean(task.automaticHabit) });
        }
        if (!habitMove.keepTarget && habitMove.source > 0) setHabitValue(linkedHabitId, targetKey, habitMove.source);
      }
    }
    calendarStore(calendarId).updatedAt = timestamp;
    saveState();
    openDay(targetKey);
    renderStats();
  }

  function planLinkedHabitMove(id, sourceKey, targetKey, task, calendarId) {
    const habit = allHabits().find((item) => item.id === id);
    if (!habit) return { keepSource: true, keepTarget: true, source: 0 };
    const sourceMark = state.habitMarksV2[`${id}:${sourceKey}`];
    const targetMark = state.habitMarksV2[`${id}:${targetKey}`];
    const source = habitValue(habit, sourceKey);
    const sourceRule = organizer.habitRule(habit, sourceKey);
    const targetRule = organizer.habitRule(habit, targetKey);
    const explicit = readEntryForCalendar(sourceKey, calendarId).tasks[task.id];
    if ([sourceRule, targetRule].some((rule) => rule?.unit && rule.unit !== "fact")) {
      return { source, done: explicit ?? source >= (sourceRule?.amount || 1), keepSource: true, keepTarget: true,
        signature: JSON.stringify([sourceKey, targetKey, sourceMark, targetMark, sourceRule, targetRule, explicit]),
        message: targetMark ? t("ui.the_new_date_already_has_a_habit") : "" };
    }
    const done = source >= (sourceRule?.amount || 1);
    const checkedTask = explicit === true;
    const signature = JSON.stringify([sourceKey, targetKey, sourceMark, targetMark, sourceRule, targetRule, checkedTask]);
    if (targetMark) {
      const targetDone = targetMark.value >= (targetRule?.amount || 1);
      if (done !== targetDone) return { error: t("ui.this_date_already_has_a_habit_result") };
      return { source, done, keepSource: true, keepTarget: true, signature,
        message: t("ui.the_new_date_already_has_a_habit") };
    }
    if (source > 0 && ((sourceRule?.unit || "fact") !== (targetRule?.unit || "fact") ||
      done !== (source >= (targetRule?.amount || 1)))) {
      return { error: t("ui.the_new_date_has_a_different_target") };
    }
    if (sourceMark?.value > 0 && (!checkedTask || source !== (sourceRule?.amount || 1))) {
      return { error: t("ui.the_original_date_has_a_separate_habit") };
    }
    return { source, done, signature, keepSource: false, keepTarget: false,
      message: sourceMark?.value > 0 ? t("ui.move_the_task_and_its_habit_completion") : "" };
  }

  function deleteTaskFromEditor() {
    if (editingTaskId === null) return;
    const plan = ensureDayPlan(selectedKey, editingTaskCalendarId);
    const index = plan.tasks.findIndex((task) => task.id === editingTaskId);
    const removed = index < 0
      ? agendaRows(selectedKey).find(({ task }) => task.id === editingTaskId)?.task
      : plan.tasks.splice(index, 1)[0];
    if (!removed) return;
    if (removed.automaticHabit) {
      const habit = allHabits().find(({ id }) => id === removed.habitId);
      if (habit) setHabitValue(habit.id, selectedKey, habitValue(habit, selectedKey), { skipSchedule: true });
    }
    if (removed) {
      const entry = ensureEntry(selectedKey, editingTaskCalendarId);
      delete entry.tasks[removed.id];
      entry.updatedAt = new Date().toISOString();
    }
    plan.updatedAt = new Date().toISOString();
    saveState();
    closeTaskEditor();
    renderDay();
    renderCalendar();
    renderStats();
  }

  function defaultTaskTypeForCalendar() {
    if (activeCalendar().id === "habits") return "habit";
    if (activeCalendar().id === "sport") return "sport";
    return "work";
  }

  function calendarName(calendar) {
    if (!calendar) return "";
    const key = { tasks: "ui.tasks", habits: "ui.habits", sport: "ui.sport" }[calendar.id];
    return key && calendar.system && calendar.name === window.CrestMessages[key]?.[0] ? t(key) : calendar.name;
  }

  function calendarDescription(calendar) {
    const key = "calendar." + calendar.id + ".description";
    return calendar.system && window.CrestMessages[key]?.[0] === calendar.description ? t(key)
      : !calendar.description || calendar.description === "Личный календарь" ? t("ui.personal_calendar") : calendar.description;
  }

  function categoryName(type) {
    const key = { habit: "ui.habit", work: "category.work", sport: "ui.sport", personal: "category.personal" }[type.id];
    return key && type.system && type.name === window.CrestMessages[key]?.[0] ? t(key) : type.name;
  }

  function taskTypeById(typeId) {
    return taskTypes().find((type) => type.id === typeId)
      || { id: typeId || "personal", name: t("ui.other_287"), color: "#4d6b78", system: false };
  }

  function renderTaskTypeOptions(selectedId = taskTypeInput.value) {
    const preferred = taskTypes().some((type) => type.id === selectedId)
      ? selectedId
      : defaultTaskTypeForCalendar();
    taskTypeInput.innerHTML = taskTypes()
      .map((type) => `<option value="${escapeAttribute(type.id)}">${escapeHtml(categoryName(type))}</option>`)
      .join("");
    taskTypeInput.value = preferred;
  }

  function showNewTaskTypeEditor() {
    newTaskTypeEditor.hidden = false;
    newTaskTypeName.value = "";
    requestAnimationFrame(() => newTaskTypeName.focus());
  }

  function saveNewTaskType() {
    const name = newTaskTypeName.value.trim().slice(0, 24);
    if (!name) {
      newTaskTypeName.focus();
      return;
    }
    const existing = taskTypes().find((type) => type.name.toLocaleLowerCase("ru") === name.toLocaleLowerCase("ru"));
    if (existing) {
      renderTaskTypeOptions(existing.id);
      newTaskTypeEditor.hidden = true;
      return;
    }
    const palette = ["#7b61a8", "#9a4352", "#4d6b78", "#9a6a2f", "#397082"];
    const type = {
      id: `type-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      name,
      color: palette[taskTypes().length % palette.length],
      system: false
    };
    state.taskTypes.push(type);
    state.taskTypesUpdatedAt = new Date().toISOString();
    saveState();
    renderTaskTypeOptions(type.id);
    renderTaskTypeSettings();
    newTaskTypeEditor.hidden = true;
  }

  function renderTaskTypeSettings() {
    if (!taskTypeSettingsList) return;
    taskTypeSettingsList.innerHTML = "";
    taskTypes().forEach((type) => {
      const row = document.createElement("div");
      row.className = "task-type-settings-row";
      row.innerHTML = `
        <span class="task-type-settings-swatch" style="--type-color:${type.color}"></span>
        <strong>${escapeHtml(categoryName(type))}</strong>
        ${type.system ? "<small>" + t("ui.default") + "</small>" : `
          <button class="icon-button remove-task-type-button" type="button" aria-label="${t("ui.delete_the_category", { p0: escapeAttribute(categoryName(type)) })}" title="${t("ui.delete")}">×</button>
        `}
      `;
      const removeButton = row.querySelector(".remove-task-type-button");
      if (removeButton) removeButton.addEventListener("click", () => removeTaskType(type.id));
      taskTypeSettingsList.appendChild(row);
    });
  }

  function removeTaskType(typeId) {
    const type = taskTypes().find((item) => item.id === typeId);
    if (!type || type.system) return;
    if (!window.confirm(t("ui.delete_the_category_its_entries_will_become", { p0: categoryName(type) }))) return;
    const timestamp = new Date().toISOString();
    calendars().forEach((calendar) => {
      const store = calendarStore(calendar.id);
      let storeChanged = false;
      Object.values(store.dayPlans).forEach((plan) => {
        if (!Array.isArray(plan.tasks)) return;
        let changed = false;
        plan.tasks.forEach((task) => {
          if (task.type !== typeId) return;
          task.type = "personal";
          changed = true;
        });
        if (changed) {
          plan.updatedAt = timestamp;
          storeChanged = true;
        }
      });
      if (storeChanged) store.updatedAt = timestamp;
    });
    state.taskTypes = taskTypes().filter((item) => item.id !== typeId);
    state.taskTypesUpdatedAt = timestamp;
    saveState();
    renderTaskTypeSettings();
    renderDay();
  }

  function renderStats() {
    let habitDone = 0;
    let habitTotal = 0;
    let workDone = 0;
    let workTotal = 0;
    let sportDone = 0;
    let sportTotal = 0;

    calendars().forEach((calendar) => {
      trackedDays(calendar.id).forEach((day) => {
        if (day.date > today) return;
        const visibleDay = effectiveDayForCalendar(day, calendar.id);
        const entry = readEntryForCalendar(day.key, calendar.id);
        visibleDay.tasks.forEach((task) => {
          if (task.type === "habit") {
            habitTotal += 1;
            if (entry.tasks[task.id]) habitDone += 1;
          } else if (task.type === "sport") {
            sportTotal += 1;
            if (entry.tasks[task.id]) sportDone += 1;
          } else {
            workTotal += 1;
            if (entry.tasks[task.id]) workDone += 1;
          }
        });
      });
    });

    const currentStreak = disciplineStreak();

    habitScore.textContent = `${percent(habitDone, habitTotal)}%`;
    workScore.textContent = `${percent(workDone, workTotal)}%`;
    sportScore.textContent = `${sportDone}/${sportTotal}`;
    const streakText = `${currentStreak} ${dayWord(currentStreak)}`;
    streakScore.textContent = streakText;
    topStreakScore.closest(".streak-chip").setAttribute("aria-label", t("ui.streak_292", { p0: streakText }));
    if (lastDisciplineStreak !== currentStreak) {
      const start = Number(topStreakScore.textContent);
      cancelAnimationFrame(streakCountFrame);
      streakCountFrame = 0;
      if (lastDisciplineStreak === null || !Number.isFinite(start) || reducedMotion.matches || start === currentStreak) {
        topStreakScore.textContent = currentStreak;
      } else {
        const startedAt = performance.now();
        const tick = (time) => {
          const progress = Math.max(0, Math.min(1, (time - startedAt) / 450));
          topStreakScore.textContent = Math.round(start + (currentStreak - start) * progress);
          streakCountFrame = progress < 1 ? requestAnimationFrame(tick) : 0;
        };
        streakCountFrame = requestAnimationFrame(tick);
      }
      streakFlame.setAttribute("class", `flame-icon ${streakLevelClass(currentStreak)}`);
    }
    if (lastDisciplineStreak !== null && currentStreak > lastDisciplineStreak) {
      if (!reducedMotion.matches) {
        streakFlame.classList.add("streak-celebrate");
        const burn = streakFlame.getAnimations().find((motion) => motion.animationName === "streak-burn");
        if (burn) {
          burn.currentTime = 0;
          streakFlame.querySelector(".flame-sparks")?.getAnimations().forEach((motion) => { motion.currentTime = 0; });
          void burn.finished.then(() => streakFlame.classList.remove("streak-celebrate"), () => {});
        }
      }
      haptic();
    }
    lastDisciplineStreak = currentStreak;
    updateCalendarStreakBadges();
    renderProfileCalendarSummary();
  }

  function calculateCalendarStreak(calendarId) {
    let currentStreak = 0;
    const store = calendarStore(calendarId);
    const savedKeys = [...Object.keys(store.dayPlans), ...Object.keys(store.entries)].filter(isDateKey);
    const earliestSavedDate = savedKeys.length
      ? dayForKey(savedKeys.sort()[0], calendarId).date
      : planStartDate;
    const rangeStart = new Date(Math.min(planStartDate.getTime(), earliestSavedDate.getTime()));

    for (let date = new Date(today); date >= rangeStart; date.setDate(date.getDate() - 1)) {
      const day = dayForDate(new Date(date), calendarId);
      const visibleDay = effectiveDayForCalendar(day, calendarId);
      const isToday = day.date.getTime() === today.getTime();
      if (!visibleDay.tasks.length) {
        if (isToday) continue;
        break;
      }
      const entry = readEntryForCalendar(day.key, calendarId);
      const complete = visibleDay.tasks.every((task) => entry.tasks[task.id]);
      if (isToday && !complete) continue;
      if (!complete) break;
      currentStreak += 1;
    }
    return currentStreak;
  }

  function updateCalendarStreakBadges() {
    calendarTabs.querySelectorAll(".calendar-tab[data-calendar-id]").forEach((button) => {
      const streak = calculateCalendarStreak(button.dataset.calendarId);
      const badge = button.querySelector(".calendar-tab-streak");
      if (!badge) return;
      badge.setAttribute("aria-label", t("ui.streak_293", { p0: streak, p1: dayWord(streak) }));
      badge.innerHTML = `${streakFlameSvg(streak)}<strong>${streak}</strong>`;
    });
  }

  function trackedDays(calendarId = activeCalendar().id) {
    const result = new Map();
    const rangeStart = new Date(Math.max(planStartDate.getTime(), new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29).getTime()));
    const rangeEnd = new Date(today);
    for (let date = new Date(rangeStart); date <= rangeEnd; date.setDate(date.getDate() + 1)) {
      const day = dayForDate(new Date(date), calendarId);
      result.set(day.key, day);
    }
    const store = calendarStore(calendarId);
    Object.keys(store.dayPlans).forEach((key) => {
      if (isDateKey(key)) result.set(key, dayForKey(key, calendarId));
    });
    Object.keys(store.entries).forEach((key) => {
      if (isDateKey(key)) result.set(key, dayForKey(key, calendarId));
    });
    return Array.from(result.values()).sort((left, right) => left.date - right.date);
  }

  function renderGoals() {
    goalBand.innerHTML = "";

    goals().forEach((goal, index) => {
      const item = document.createElement("div");
      item.className = "goal-item editable-goal-item";
      item.innerHTML = `
        <input class="goal-kicker-input" type="text" value="${escapeAttribute(goal.kicker)}" aria-label="${t("ui.goal_category")}">
        <input class="goal-title-input" type="text" value="${escapeAttribute(goal.title)}" aria-label="${t("ui.goal_text")}">
        <button class="icon-button remove-button" type="button" aria-label="${t("ui.delete_goal")}" title="${t("ui.delete")}">×</button>
      `;

      const kickerInput = item.querySelector(".goal-kicker-input");
      const titleInput = item.querySelector(".goal-title-input");
      const removeButton = item.querySelector(".remove-button");

      kickerInput.addEventListener("input", () => updateGoal(index, "kicker", kickerInput.value));
      titleInput.addEventListener("input", () => updateGoal(index, "title", titleInput.value));
      removeButton.addEventListener("click", () => removeGoal(index));
      goalBand.appendChild(item);
    });
  }

  function updateGoal(index, field, value) {
    const list = goals();
    if (!list[index]) return;
    list[index][field] = value;
    state.goalsUpdatedAt = new Date().toISOString();
    saveState();
  }

  function addGoal() {
    const kicker = newGoalKicker.value.trim();
    const title = newGoalTitle.value.trim();
    if (!kicker || !title) return;

    goals().push({
      id: `goal-${Date.now()}`,
      kicker,
      title
    });

    newGoalKicker.value = "";
    newGoalTitle.value = "";
    state.goalsUpdatedAt = new Date().toISOString();
    saveState();
    renderGoals();
  }

  function removeGoal(index) {
    goals().splice(index, 1);
    state.goalsUpdatedAt = new Date().toISOString();
    saveState();
    renderGoals();
  }

  function renderAccount() {
    const user = currentSession?.user;
    accountEmail.textContent = user?.email || "-";
    profileNameInput.value = state.profileName || (user ? accountDisplayName(user) : "");
    syncNowButton.disabled = !user || isCloudBusy;
    logoutButton.disabled = !user;
    deleteDeviceDataButton.disabled = !user;
    saveProfileNameButton.disabled = !user;
    if (user && !isCloudBusy) {
      if (readRestoreOperation()) setSyncStatus(t("backup.restore.unknown"), "error");
      else if (state.localSync?.conflict) showProgressConflict();
      else if (state.localSync?.pending) setSyncStatus(t("ui.some_changes_are_waiting_to_sync"), "busy");
      else setSyncStatus(t("ui.account_connected_changes_sync_automatically"), "ok");
    }
  }

  function getSyncSettings(options = {}) {
    if (!currentSession?.access_token || authBlocked || screenLocked) {
      if (!options.silent) {
        setSyncStatus(t("ui.sign_in_to_your_crest_account_first"), "error");
      }
      return null;
    }
    return { userId: currentSession.user.id, accessToken: currentSession.access_token };
  }

  async function pushCloudState(options = {}) {
    if (!getSyncSettings({ silent: options.auto })) return false;
    if (options.forLogout) await waitForCloudIdle();
    return withProgressCloudLock(() => pushProgressLocked(options), options);
  }

  async function pushProgressLocked(options) {
    if (readRestoreOperation()) { setSyncStatus(t("backup.restore.unknown"), "error"); return false; }
    if (isCloudBusy) {
      if (options.auto) return false;
      if (options.forLogout) await waitForCloudIdle();
      if (isCloudBusy) return false;
    }
    const settings = getSyncSettings({ silent: options.auto });
    if (!settings) return false;
    captureActiveNotesDraft();
    await readSharedProgress();
    if (state.localSync?.conflict) return showProgressConflict();
    if (!state.localSync?.pending && state.cloudRevision && !state.localSync?.confirmed && !state.syncCode) {
      return pullCloudState({ auto: options.auto });
    }
    if (!state.localSync?.pending && state.localSync?.confirmed && !state.syncCode) return true;
    let requestPayload = exportProgressState();
    const beforeConfirmed = state.localSync?.confirmed;
    const usesLegacyMigration = Boolean(state.syncCode);

    isCloudBusy = true;
    setSyncBusy(true);
    if (!options.auto) setSyncStatus(t("ui.saving_progress_to_the_cloud"), "busy");
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;

    try {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const revision = state.cloudRevision || 0;
        const previousAttempt = state.localSync?.inFlight;
        try {
          if (previousAttempt?.revision === revision) {
            requestPayload = previousAttempt.payload;
          } else {
            await updateSharedProgress(async () => {
              requestPayload = exportProgressState();
              state.localSync = { ...state.localSync, pending: true, inFlight: { revision, payload: requestPayload } };
              await writeProgressSnapshot();
            });
          }
          const result = await cloudRequest("push", settings, {
            payload: requestPayload,
            clientGeneration: 2,
            baseRevision: revision,
            reminderDays: buildReminderDays(requestPayload.reminderTimezone),
            ...(usesLegacyMigration ? { legacyCode: state.syncCode } : {})
          }, { useLegacy: usesLegacyMigration });
          if (!Number.isSafeInteger(result.revision) || result.revision !== revision + 1 ||
            !result.payload || typeof result.payload !== "object" || Array.isArray(result.payload)) {
            throw new Error("Missing progress acknowledgement");
          }
          captureActiveNotesDraft();
          const confirmed = normalizeSyncSnapshot(result.payload);
          let pending;
          await updateSharedProgress(async () => {
            const current = exportProgressState();
            pending = !progressSync.equal(requestPayload, current);
            await applyMergedProgress(requestPayload, confirmed, current, pending,
              result.updatedAt,
              result.revision,
              { confirmed, pending }
            );
          });
          if (state.localSync?.conflict) return showProgressConflict();
          if (usesLegacyMigration) await clearLegacyCloudPassword();
          if (pending) scheduleCloudSave();
          else if (state.remindersEnabled && (result.remindersUpdated === false ||
            !progressSync.equal(progressSync.reminderValues(state), progressSync.reminderValues(beforeConfirmed)))) {
            void refreshNotificationSubscription();
          }
          if (pending) {
            setSyncStatus(t("ui.some_changes_are_still_waiting_to_sync"), "busy");
          } else if (!options.auto) {
            setSyncStatus(
              result.remindersUpdated === false
                ? t("ui.progress_saved_reminder_settings_will_update_on")
                : t("ui.account_synced"),
              "ok"
            );
          } else {
            setSyncStatus(t("ui.saved_to_the_cloud"), "ok");
          }
          return !pending;
        } catch (error) {
          const conflict = error?.code === "REVISION_CONFLICT" ? error.details : null;
          if (!conflict || !conflict.payload || !Number.isSafeInteger(conflict.revision)) throw error;
          captureActiveNotesDraft();
          if (!Number.isSafeInteger(conflict.revision) || conflict.revision <= revision) throw error;
          const confirmed = normalizeSyncSnapshot(conflict.payload);
          const rebased = await updateSharedProgress(async () => {
            const baseline = state.localSync?.confirmed;
            const sent = state.localSync?.inFlight;
            if ((!baseline && state.cloudRevision && !usesLegacyMigration) ||
              (previousAttempt && sent && conflict.revision > sent.revision + 1)) {
              state.localSync = { ...state.localSync, pending: true, conflict: { revision: conflict.revision } };
              await writeProgressSnapshot();
              return showProgressConflict();
            }
            const ancestor = sent && conflict.revision === sent.revision + 1 &&
              progressSync.equal(confirmed, sent.payload) ? sent.payload : baseline;
            if (!await applyMergedProgress(ancestor, confirmed, exportProgressState(), true,
              conflict.updatedAt, conflict.revision, { confirmed, pending: true })) return false;
            requestPayload = exportProgressState();
            return true;
          });
          if (!rebased) return false;
          if (attempt > 0) {
            scheduleCloudSave();
            return false;
          }
        }
      }
    } catch (error) {
      if (error?.code === "CLIENT_UPDATE_REQUIRED") {
        setSyncStatus(t("sync.client_update_required"), "error");
        return false;
      }
      if (error?.code === "REST_OVERLAP") {
        setSyncStatus(t("ui.could_not_sync_overlapping_rest_periods_your"), "error");
        return false;
      }
      if (!options.auto || state.localSync?.pending) {
        setSyncStatus(
          error?.code === "LEGACY_ALREADY_IMPORTED"
            ? t("ui.the_old_cloud_copy_has_already_been")
            : error?.code === "RATE_LIMITED"
            ? t("ui.too_many_sync_requests_wait_a_minute")
            : t("ui.could_not_save_changes_check_your_connection"),
          "error"
        );
      }
      return false;
    } finally {
      isCloudBusy = false;
      setSyncBusy(false);
    }
    return false;
  }

  async function waitForCloudIdle(timeout = 8000) {
    const startedAt = Date.now();
    while (isCloudBusy && Date.now() - startedAt < timeout) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  async function pullCloudState(options = {}) {
    if (readRestoreOperation()) {
      setSyncStatus(t("backup.restore.unknown"), "error");
      return options.auto ? false : reviewRestoreOperation();
    }
    if (isCloudBusy) return;
    if (options.auto && cloudSaveTimer) return;
    if (options.auto && isNotesInputActive()) return;
    if (notesCloudSaveTimer) {
      clearTimeout(notesCloudSaveTimer);
      notesCloudSaveTimer = null;
      if (options.auto) {
        scheduleCloudSave(0);
        return;
      }
      return pushCloudState();
    }
    const settings = getSyncSettings({ silent: options.auto });
    if (!settings) return;
    try { await readSharedProgress(); } catch { return reportProgressStorageError(); }
    if (isCloudBusy) return false;
    if (state.localSync?.conflict) return showProgressConflict();
    if (state.localSync?.pending || state.syncCode) return pushCloudState({ auto: options.auto });
    const before = exportProgressState();

    isCloudBusy = true;
    setSyncBusy(true);
    if (!options.auto) setSyncStatus(t("ui.loading_progress_from_the_cloud"), "busy");

    try {
      const result = await cloudRequest("pull", settings);
      if (!result.exists && options.pushIfEmpty) {
        if (state.cloudRevision) {
          setSyncStatus(t("ui.cloud_history_is_unavailable_local_data_was"), "error");
          return false;
        }
        isCloudBusy = false;
        setSyncBusy(false);
        return await pushCloudState({ auto: true });
      }
      if (result.exists && (!Number.isSafeInteger(result.revision) || result.revision < 1 ||
        !result.payload || typeof result.payload !== "object" || Array.isArray(result.payload) ||
        result.revision < (state.cloudRevision || 0))) throw new Error("Invalid progress response");
      if (result.exists && (!state.localSync?.confirmed || result.revision > state.cloudRevision)) {
        captureActiveNotesDraft();
        const confirmed = normalizeSyncSnapshot(result.payload);
        if (!state.localSync?.confirmed && state.cloudRevision && !progressSync.equal(before, confirmed)) {
          if ((Date.parse(before.localUpdatedAt) || 0) > (Date.parse(state.cloudUpdatedAt) || 0) || !makeOrganizerBackup()) {
            setSyncStatus(t("ui.update_paused_local_history_differs_from_the"), "error");
            return false;
          }
        }
        await updateSharedProgress(async () => {
          if (state.localSync?.inFlight || state.localSync?.conflict || state.cloudRevision > result.revision ||
            (state.localSync?.confirmed && state.cloudRevision === result.revision)) return;
          const changed = Boolean(state.localSync?.pending);
          await applyMergedProgress(state.localSync?.confirmed || before, confirmed, exportProgressState(), changed,
            result.updatedAt, result.revision, { confirmed, pending: changed }
          );
          if (changed) scheduleCloudSave();
        });
        if (state.localSync?.conflict) return showProgressConflict();
        if (state.remindersEnabled && !progressSync.equal(progressSync.reminderValues(before), progressSync.reminderValues(state))) {
          void refreshNotificationSubscription();
        }
        setSyncStatus(options.auto ? t("ui.latest_changes_loaded_from_the_cloud") : t("ui.progress_loaded_calendar_profile_and_photo_updated"), "ok");
      } else if (!options.auto) {
        setSyncStatus(t("ui.you_already_have_the_latest_progress"), "ok");
      }
      return true;
    } catch (error) {
      if (!options.auto) {
        setSyncStatus(t("ui.could_not_load_progress_check_your_connection"), "error");
      }
      return false;
    } finally {
      isCloudBusy = false;
      setSyncBusy(false);
    }
  }

  function exportProgressState() {
    const { localSync, ...progress } = state;
    const copy = JSON.parse(JSON.stringify(progress));
    delete copy.syncCode;
    delete copy.cloudUpdatedAt;
    delete copy.cloudRevision;
    delete copy.remindersEnabled;
    delete copy.notificationEndpoint;
    return copy;
  }

  function normalizeSyncSnapshot(payload) {
    const previous = { ...state };
    try {
      for (const key of Object.keys(state)) delete state[key];
      Object.assign(state, structuredClone(payload));
      migrateState({ persist: false });
      return exportProgressState();
    } finally {
      for (const key of Object.keys(state)) delete state[key];
      Object.assign(state, previous);
    }
  }

  async function applyMergedProgress(base, confirmed, local, mergeNeeded, updatedAt, revision, sync, resolution = null) {
    const merged = mergeNeeded ? progressSync.merge(base, confirmed, local) : confirmed;
    const prefs = mergeNeeded ? progressSync.reminderConflicts(base, confirmed, local) : [];
    const cosmetic = mergeNeeded ? progressSync.cosmeticOverrides(base, confirmed, local) : [];
    const cosmeticNotice = [...new Set([...(state.localSync?.cosmeticNotice || []), ...cosmetic])];
    const reminderConflict = prefs.length ? { kind: "reminders", revision, keys: prefs,
      local: progressSync.reminderValues(local), remote: progressSync.reminderValues(confirmed),
      ...(base && !progressSync.equal(base, state.localSync?.confirmed) ? { alternateAncestor: base } : {}) } : null;
    const pick = reminderConflict && resolution &&
      progressSync.equal(prefs, resolution.reviewed.keys) &&
      prefs.every(key => confirmed[key] === resolution.reviewed.remote[key] &&
        local[key] === resolution.reviewed.local[key]) ? resolution.choice : null;
    const ids = progressSync.restConflictIds(base, confirmed, mergeNeeded ? local : base, merged);
    if (ids.length) {
      state.localSync = { ...state.localSync, cosmeticNotice, pending: true, conflict: { kind: "rest", revision, ids,
        baseline: base?.restV2 || {}, remote: confirmed.restV2 || {}, local: local.restV2 || {},
        proposed: merged.restV2 || {}, ...(!base ? { missingAncestor: true }
          : progressSync.equal(base, state.localSync?.confirmed) ? {} : { alternateAncestor: base }),
        ...(reminderConflict ? { reminderConflict } : {}) } };
      await writeProgressSnapshot();
      return showProgressConflict();
    }
    if (reminderConflict && !pick) {
      state.localSync = { ...state.localSync, cosmeticNotice, pending: true, conflict: reminderConflict };
      await writeProgressSnapshot();
      return showProgressConflict();
    }
    if (pick) progressSync.resolveReminderValues(merged, prefs, reminderConflict[pick]);
    await applyCloudState(merged, updatedAt, revision, { ...sync, cosmeticNotice });
    return true;
  }

  async function applyCloudState(payload, cloudUpdatedAt, cloudRevision, sync) {
    const previous = { ...state };
    const localDevice = {
      remindersEnabled: state.remindersEnabled,
      notificationEndpoint: state.notificationEndpoint
    };
    if (state.syncCode) localDevice.syncCode = state.syncCode;
    isApplyingCloud = true;
    Object.keys(state).forEach((key) => delete state[key]);
    Object.assign(state, payload, {
      cloudUpdatedAt,
      cloudRevision,
      remindersEnabled: localDevice.remindersEnabled,
      notificationEndpoint: localDevice.notificationEndpoint
    });
    if (sync) state.localSync = { confirmed: structuredClone(sync.confirmed), pending: Boolean(sync.pending),
      ...(sync.cosmeticNotice?.length ? { cosmeticNotice: sync.cosmeticNotice } : {}) };
    try {
      migrateState({ persist: false });
      await writeProgressSnapshot();
    } catch (error) {
      for (const key of Object.keys(state)) delete state[key];
      Object.assign(state, previous);
      throw error;
    } finally { isApplyingCloud = false; }
    renderSyncedProgress();
  }

  function renderSyncedProgress() {
    const previousLanguage = i18n.language();
    i18n.set(state.uiLanguage);
    const languageChanged = previousLanguage !== i18n.language();
    if (languageChanged) i18n.applyStatic(document);
    today = currentDayDate();
    renderCalendarNavigation();
    renderCalendar();
    renderStats();
    if (organizerSearch.open) organizerSearch.dispatchEvent(new Event("search-data-change"));
    renderGoals();
    renderCalendarSettings();
    renderTaskTypeSettings();
    renderProfilePhoto();
    renderAccount();
    renderReminderSettings();
    if (organizerPage === "habits") renderHabits();
    if (organizerPage === "analytics") renderAnalytics();
    applyTheme(state.theme || "light");
    applyAccent(state.accent);
    renderPreferenceNotice();
    if (languageChanged && organizerPage === "settings") settings.refreshLanguage();
  }

  function startAutoSync() {
    if (cloudPullTimer) {
      clearInterval(cloudPullTimer);
      cloudPullTimer = null;
    }

    if (!getSyncSettings({ silent: true })) return;

    cloudPullTimer = setInterval(() => {
      pullCloudState({ auto: true });
    }, 20000);
  }

  function scheduleCloudSave(delay = 900) {
    if (!getSyncSettings({ silent: true }) || isApplyingCloud || state.localSync?.conflict || readRestoreOperation()) return;
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = setTimeout(() => {
      cloudSaveTimer = null;
      pushCloudState({ auto: true });
    }, delay);
  }

  async function cloudRequest(action, settings, data = {}, options = {}) {
    const epoch = authEpoch;
    const { data: sessionData, error: sessionError } = await authClient.auth.getSession();
    if (epoch !== authEpoch || screenLocked || authBlocked) throw new Error("Session changed");
    const session = sessionData?.session;
    if (protection.invalidSession(sessionError) || (!sessionError && !session)) endInvalidSession();
    if (sessionError || !session || session.user.id !== settings?.userId || session.user.id !== bootstrapUserId) {
      const authError = new Error("Authentication required");
      authError.code = "AUTH_REQUIRED";
      throw authError;
    }
    currentSession = session;
    const endpoint = options.useLegacy ? legacyCloudFunctionUrl : cloudFunctionUrl;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: cloudPublishableKey,
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ action, ...data })
    });
    const result = await response.json().catch(() => ({}));
    if (epoch === authEpoch && response.status === 401 && !options.retried &&
      !protection.invalidSession(result)) {
      const refreshed = await authClient.auth.refreshSession();
      if (epoch !== authEpoch) throw new Error("Session changed");
      if (protection.invalidSession(refreshed.error) || (!refreshed.error && !refreshed.data?.session)) endInvalidSession();
      if (refreshed.data?.session) {
        return cloudRequest(action, settings, data, { ...options, retried: true });
      }
    }
    if (epoch === authEpoch && (protection.invalidSession(result) ||
      (response.status === 403 && ["OWNER_REQUIRED", "ACCESS_DENIED"].includes(result.code)))) endInvalidSession();
    if (epoch !== authEpoch) throw new Error("Session changed");
    if (!response.ok) {
      const error = new Error(result.error || "Cloud request failed");
      error.code = result.code || "CLOUD_ERROR";
      error.status = response.status;
      error.details = result;
      throw error;
    }
    return result;
  }

  function setSyncBusy(isBusy) {
    syncNowButton.disabled = isBusy || !currentSession;
    saveProfileNameButton.disabled = isBusy || !currentSession;
  }

  function setSyncStatus(message, type) {
    syncStatus.textContent = message;
    syncStatus.className = `sync-status ${type || ""}`.trim();
  }

  async function clearLegacyCloudPassword() {
    if (!state.syncCode) return;
    delete state.syncCode;
    await persistProgress();
    const legacy = readStoredState(legacyStorageKey);
    if (legacy.syncCode) {
      delete legacy.syncCode;
      localStorage.setItem(legacyStorageKey, JSON.stringify(legacy));
    }
  }

  function buildReminderDays(timezone = state.reminderTimezone) {
    const result = {};
    const first = currentDayDate(new Date(), timezone);
    for (let offset = 0; offset <= 45; offset += 1) {
      const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + offset);
      const key = formatKey(date);
      const rows = agendaRows(key);
      result[key] = { total: rows.length, incomplete: rows.filter((row) => !row.done)
        .map(({ id, task }) => ({ id, title: task.title })) };
    }
    return result;
  }

  function renderReminderSettings() {
    reminderToggle.checked = Boolean(state.remindersEnabled);
    morningTimeInput.value = state.reminderMorning || "10:00";
    eveningTimeInput.value = state.reminderEvening || "16:00";
    reminderTimezone.textContent = state.reminderTimezone || detectedTimezone();
    notificationPrivacyInput.value = state.notificationPrivacy === "detailed" ? "detailed" : "neutral";
    const supported = pushSupported();
    const permission = supported ? Notification.permission : "unsupported";
    const connected = Boolean(getSyncSettings({ silent: true }));
    reminderToggle.disabled = !connected || (!state.remindersEnabled && (!supported || permission === "denied"));
    testNotificationButton.disabled = !connected || permission !== "granted" || !state.remindersEnabled;
    reminderPermission.textContent = permission === "denied" ? t("ui.permission_is_blocked_in_system_settings")
      : !supported ? t("ui.unavailable_in_this_mode_on_iphone_open")
      : !connected ? t("ui.connect_your_account_to_receive_notifications")
      : permission === "granted" ? t("ui.system_permission_granted") : t("ui.system_permission_will_be_requested_when_you");
  }

  function pushSupported() {
    return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  }

  async function handleReminderToggle() {
    if (reminderToggle.checked) {
      await enableReminders();
    } else {
      await disableReminders();
    }
    renderReminderSettings();
  }

  async function enableReminders() {
    const settings = getSyncSettings({ silent: true });
    if (!settings) {
      reminderToggle.checked = false;
      setReminderStatus(t("ui.sign_in_to_your_crest_account_first"), "error");
      return;
    }
    if (!pushSupported()) {
      reminderToggle.checked = false;
      setReminderStatus(t("ui.on_iphone_open_crest_from_the_home"), "error");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        reminderToggle.checked = false;
        state.remindersEnabled = false;
        saveState({ skipCloud: true });
        setReminderStatus(t("ui.permission_not_granted_you_can_change_it"), "error");
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
        });
      }

      state.remindersEnabled = true;
      state.notificationEndpoint = subscription.endpoint;
      await saveState({ skipCloud: true });
      await registerNotificationSubscription(subscription, settings);
      renderReminderSettings();
      setReminderStatus(t("ui.notifications_are_on_for_this_device"), "ok");
    } catch (error) {
      reminderToggle.checked = false;
      state.remindersEnabled = false;
      saveState({ skipCloud: true });
      setReminderStatus(t("ui.could_not_enable_notifications_check_your_system"), "error");
    }
  }

  async function disableReminders() {
    state.remindersEnabled = false;
    await saveState({ skipCloud: true });
    if (!await flushDisabledNotification()) {
      setReminderStatus(t("ui.off_on_this_device_crest_will_retry"), "");
      return;
    }
    renderReminderSettings();
    setReminderStatus(t("ui.notifications_are_off_for_this_device"), "");
  }

  async function flushDisabledNotification() {
    const endpoint = state.notificationEndpoint;
    if (!endpoint || state.remindersEnabled) return true;
    const settings = getSyncSettings({ silent: true });
    if (!settings) return false;
    try {
      if (pushSupported()) {
        const registration = await navigator.serviceWorker.getRegistration();
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription?.endpoint === endpoint) await subscription.unsubscribe().catch(() => {});
      }
      await cloudRequest("unsubscribe", settings, { endpoint });
      if (!state.remindersEnabled && state.notificationEndpoint === endpoint) {
        delete state.notificationEndpoint;
        await persistProgress();
      }
      return true;
    } catch {
      return false;
    }
  }

  function saveReminderValues() {
    state.reminderMorning = validTime(morningTimeInput.value) ? morningTimeInput.value : "10:00";
    state.reminderEvening = validTime(eveningTimeInput.value) ? eveningTimeInput.value : "16:00";
    state.reminderTimezone = state.reminderTimezone || detectedTimezone();
    state.notificationPrivacy = notificationPrivacyInput.value === "detailed" ? "detailed" : "neutral";
    state.reminderUpdatedAt = new Date().toISOString();
    return saveState();
  }

  async function saveReminderSettings() {
    await saveReminderValues();
    renderReminderSettings();
    setReminderStatus(getSyncSettings({ silent: true })
      ? t("ui.saved_on_this_device_the_server_will") : t("ui.saved_on_this_device"), "ok");
  }

  async function refreshReminderTimezone() {
    state.reminderTimezone = detectedTimezone();
    refreshCurrentDate();
    await saveReminderSettings();
  }

  async function refreshNotificationSubscription(options = {}) {
    if (readRestoreOperation()) return;
    if (!state.remindersEnabled) return flushDisabledNotification();
    if (!pushSupported() || Notification.permission !== "granted") return;
    if (state.localSync?.conflict || (state.localSync?.pending &&
      !progressSync.equal(progressSync.reminderValues(state), progressSync.reminderValues(state.localSync.confirmed)))) return;
    const settings = getSyncSettings({ silent: true });
    if (!settings) return;
    try {
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
        });
      }
      state.notificationEndpoint = subscription.endpoint;
      await persistProgress();
      await registerNotificationSubscription(subscription, settings);
      if (options.showStatus) setReminderStatus(t("ui.reminder_settings_updated"), "ok");
    } catch (error) {
      if (options.showStatus) setReminderStatus(t("ui.could_not_update_the_subscription_check_your"), "error");
    }
  }

  async function registerNotificationSubscription(subscription, settings) {
    await cloudRequest("subscribe", settings, {
      subscription: subscription.toJSON(),
      deviceName: deviceName(),
      timezone: state.reminderTimezone,
      morningTime: state.reminderMorning,
      eveningTime: state.reminderEvening,
      reminderDays: buildReminderDays(),
      privacyMode: state.notificationPrivacy || "neutral",
      deviceLocale: i18n.resolve("system")
    });
  }

  async function sendTestNotification() {
    const settings = getSyncSettings({ silent: true });
    if (!settings || !state.remindersEnabled || !state.notificationEndpoint) {
      setReminderStatus(t("ui.turn_on_notifications_for_this_device_first"), "error");
      return;
    }
    testNotificationButton.disabled = true;
    setReminderStatus(t("ui.sending_a_test_notification"), "");
    try {
      await cloudRequest("test_notification", settings, { endpoint: state.notificationEndpoint });
      setReminderStatus(t("ui.test_sent_the_notification_should_appear_in"), "ok");
    } catch (error) {
      setReminderStatus(t("ui.the_test_could_not_be_sent_check"), "error");
    } finally {
      testNotificationButton.disabled = false;
    }
  }

  function setReminderStatus(message, type) {
    reminderStatus.textContent = message;
    reminderStatus.className = `reminder-status ${type || ""}`.trim();
  }

  function deviceName() {
    return /iPhone|iPad|iPod/i.test(navigator.userAgent) ? "iPhone" : t("ui.laptop");
  }

  function urlBase64ToUint8Array(value) {
    const padding = "=".repeat((4 - (value.length % 4)) % 4);
    const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
    const raw = window.atob(base64);
    return Uint8Array.from([...raw].map((character) => character.charCodeAt(0)));
  }

  function dayWord(count) {
    return i18n.plural("unit.day", count);
  }

  function streakLevelClass(streak) {
    if (streak >= 14) return "streak-level-4";
    if (streak >= 7) return "streak-level-3";
    if (streak >= 3) return "streak-level-2";
    if (streak >= 1) return "streak-level-1";
    return "streak-level-0";
  }

  function dayStatus(day, entry) {
    const done = day.tasks.filter((task) => entry.tasks[task.id]).length;
    if (day.tasks.length > 0 && done === day.tasks.length) return { kind: "done", label: t("ui.done") };
    if (done > 0) return { kind: "progress", label: t("ui.in_progress_338") };
    return { kind: "not-started", label: t("ui.not_started") };
  }

  function calendarDayStatus(day, entry) {
    const done = day.tasks.filter((task) => entry.tasks[task.id]).length;
    const total = day.tasks.length;
    if (!total) return { kind: "unscheduled", label: t("ui.no_tasks_340"), ratio: null };
    if (done === total) return { kind: "done", label: t("ui.all_complete"), ratio: 1 };
    return { kind: "pending", label: t("ui.of_completed_342", { p0: done, p1: total }), ratio: done / total };
  }

  function escapeAttribute(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function escapeHtml(value) {
    return escapeAttribute(value).replace(/'/g, "&#39;");
  }

  function ensureEntry(key, calendarId = activeCalendar().id) {
    const store = calendarStore(calendarId);
    if (!store.entries[key]) {
      store.entries[key] = { tasks: {}, energy: 5, notes: "", updatedAt: new Date().toISOString() };
      store.updatedAt = new Date().toISOString();
    }
    return store.entries[key];
  }

  function readEntry(key) {
    return readEntryForCalendar(key, activeCalendar().id);
  }

  function readEntryForCalendar(key, calendarId) {
    return calendarStore(calendarId).entries[key] || { tasks: {}, energy: 5, notes: "" };
  }

  function isNotesInputActive() {
    return isNotesComposing || document.activeElement === dayNotes;
  }

  function captureActiveNotesDraft() {
    if (!isNotesInputActive()) return false;
    return saveNotesDraft({ cloudDelay: null });
  }

  function saveNotesDraft(options = {}) {
    if (!selectedKey) return false;
    const entry = ensureEntry(selectedKey);
    const nextNotes = dayNotes.value;
    const changed = entry.notes !== nextNotes;
    if (changed) {
      entry.notes = nextNotes;
      entry.updatedAt = new Date().toISOString();
      saveState({ skipCloud: true, syncChange: true });
    }

    if (options.cloudDelay !== null && (changed || options.cloudDelay <= 100)) {
      clearTimeout(notesCloudSaveTimer);
      notesCloudSaveTimer = setTimeout(() => {
        notesCloudSaveTimer = null;
        scheduleCloudSave(0);
      }, Math.max(0, Number(options.cloudDelay) || 0));
    }
    return changed;
  }

  function readStoredState(key, value = localStorage.getItem(key)) {
    try {
      return JSON.parse(value) || {};
    } catch (error) {
      return {};
    }
  }

  function saveState(options = {}) {
    state.localUpdatedAt = new Date().toISOString();
    const saved = persistProgress({ pending: !options.skipCloud || options.syncChange });
    saved.then(() => {
      if (!options.skipCloud) scheduleCloudSave();
    }).catch(reportProgressStorageError);
    return saved;
  }

  async function writeProgressSnapshot() {
    const value = JSON.stringify(state);
    const next = JSON.parse(value);
    const previous = sharedProgressText;
    if (value !== previous) {
      sharedProgressText = await window.CrestProgressDisk.write(storageKey, value, previous);
      const currentRef = readStoredState(storageKey, sharedProgressText).progressRef;
      if (currentRef) await window.CrestProgressDisk.prune(storageKey, currentRef, readStoredState(storageKey, previous).progressRef).catch(() => {});
    }
    tabSnapshot = next;
  }

  async function adoptSharedProgress() {
    const value = localStorage.getItem(storageKey);
    if (value === sharedProgressText || !value) return false;
    const disk = await window.CrestProgressDisk.read(storageKey, value);
    const draft = structuredClone(state);
    const unchanged = progressSync.equal(tabSnapshot, draft);
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, unchanged ? structuredClone(disk) : progressSync.mergeTab(tabSnapshot, disk, draft));
    tabSnapshot = disk;
    sharedProgressText = value;
    return true;
  }

  function updateSharedProgress(action = () => {}) {
    if (!navigator.locks) return bootstrapUserId ? Promise.reject(new Error("Shared browser storage lock unavailable")) : Promise.resolve(action());
    return navigator.locks.request(`${storageKey}:local-progress`, async () => {
      if (sharedProgressText && !localStorage.getItem(storageKey)) {
        throw new Error("Shared browser storage was removed");
      }
      const changed = await adoptSharedProgress();
      const result = await action();
      if (changed && !isCloudBusy && !isNotesInputActive()) renderSyncedProgress();
      return result;
    });
  }

  function readSharedProgress() {
    return updateSharedProgress();
  }

  function persistProgress({ pending = false } = {}) {
    return updateSharedProgress(async () => {
      if (bootstrapUserId && pending) state.localSync = { ...state.localSync, pending: true };
      await writeProgressSnapshot();
    });
  }

  function withProgressCloudLock(action, { auto = false } = {}) {
    if (!bootstrapUserId || !navigator.locks) {
      if (!bootstrapUserId) return Promise.resolve(false);
      return Promise.resolve(reportProgressStorageError());
    }
    return navigator.locks.request(`${storageKey}:cloud-progress`, { ifAvailable: auto }, (lock) =>
      lock ? action() : false).catch(reportProgressStorageError);
  }

  function reportProgressStorageError() {
    setSyncStatus(t("ui.could_not_safely_save_data_in_this"), "error");
    return false;
  }

  function showProgressConflict() {
    if (state.localSync?.conflict?.kind === "reminders") {
      setSyncStatus(t("ui.sync_paused_choose_reminder_settings_in_data"), "error");
      renderPreferenceNotice();
      return false;
    }
    if (state.localSync?.conflict?.kind === "rest") {
      setSyncStatus(t("ui.sync_paused_conflicting_rest_periods_go_to"), "error");
      return false;
    }
    setSyncStatus(t("ui.sync_paused_the_outcome_of_an_earlier"), "error");
    return false;
  }

  async function resolveSyncConflict() {
    if (state.localSync?.conflict?.kind === "reminders") {
      openReminderSyncConflict();
      return false;
    }
    if (state.localSync?.conflict?.kind === "rest") {
      openRestSyncConflict();
      return false;
    }
    if (!window.confirm(t("ui.load_the_cloud_version_your_current_records"))) return false;
    return withProgressCloudLock(async () => {
      const settings = getSyncSettings({ silent: true });
      if (!settings) return false;
      const cloud = await cloudRequest("pull", settings);
      return updateSharedProgress(async () => {
        if (!state.localSync?.conflict) return false;
        if (!cloud.exists || !Number.isSafeInteger(cloud.revision) || cloud.revision < state.localSync.conflict.revision ||
          !cloud.payload || typeof cloud.payload !== "object" || Array.isArray(cloud.payload)) return false;
        if (!makeOrganizerBackup()) return false;
        const confirmed = normalizeSyncSnapshot(cloud.payload);
        if (!await applyMergedProgress(state.localSync.confirmed, confirmed, exportProgressState(), false,
          cloud.updatedAt, cloud.revision, { confirmed })) return false;
        setSyncStatus(t("ui.cloud_version_loaded_the_local_backup_is"), "ok");
        return true;
      });
    });
  }

  function renderPreferenceNotice() {
    const node = preferenceNotice;
    if (!node) return;
    const conflict = state.localSync?.conflict?.kind === "reminders";
    const labels = { theme: t("ui.theme"), accent: t("ui.accent"), haptics: t("ui.haptics"), uiLanguage: t("settings.language") };
    const changed = (state.localSync?.cosmeticNotice || []).map(key => labels[key]).filter(Boolean);
    node.hidden = !conflict && !changed.length;
    node.querySelector("span").textContent = conflict ? t("ui.reminder_settings_conflict")
      : changed.length ? t("ui.appearance_updated_during_sync", { p0: changed.join(", ") }) : "";
    node.querySelector("[data-review-preferences]").hidden = !conflict;
    node.querySelector("[data-dismiss-preferences]").hidden = conflict;
  }

  function openReminderSyncConflict() {
    const reviewed = state.localSync?.conflict;
    if (reviewed?.kind !== "reminders") return;
    const labels = { reminderTimezone: t("ui.time_zone"), reminderMorning: t("ui.first_reminder"),
      reminderEvening: t("ui.second_reminder"), notificationPrivacy: t("ui.lock_screen") };
    const value = (key, raw) => key === "notificationPrivacy"
      ? raw === "detailed" ? t("ui.show_task_names") : t("ui.hide_task_names") : raw || "—";
    const list = (values) => reviewed.keys.map(key =>
      `<div><dt>${labels[key]}</dt><dd>${escapeHtml(value(key, values[key]))}</dd></div>`).join("");
    showOrganizerDialog(t("ui.reminder_conflict"), `<div class="organizer-form">
      <p>${t("ui.other_changes_will_be_kept")}</p>
      <section><strong>${t("ui.on_this_device")}</strong><dl>${list(state)}</dl></section>
      <section><strong>${reviewed.sharedTab ? t("ui.in_the_other_tab") : t("ui.in_the_cloud")}</strong><dl>${list(reviewed.remote)}</dl></section>
      <button type="button" class="secondary-button" data-reminder-resolution="local">${t("ui.keep_these_settings")}</button>
      <button type="button" class="secondary-button" data-reminder-resolution="remote">${reviewed.sharedTab ? t("ui.use_the_other_tab_s_settings") : t("ui.use_cloud_settings")}</button>
      <p role="status"></p></div>`);
    const local = progressSync.reminderValues(state);
    organizerDialog.querySelectorAll("[data-reminder-resolution]").forEach(button => {
      button.onclick = async () => {
        const buttons = [...organizerDialog.querySelectorAll("[data-reminder-resolution]")];
        buttons.forEach(item => { item.disabled = true; });
        try {
          if (await resolveReminderSyncConflict(button.dataset.reminderResolution, reviewed, local)) {
            organizerDialog.close();
            return;
          }
        } catch { /* The saved conflict remains available for another attempt. */ }
        const status = organizerDialog.querySelector("[role=status]");
        if (status) status.textContent = t("ui.could_not_confirm_the_choice_check_your");
      };
    });
  }

  async function resolveReminderSyncConflict(choice, reviewed, reviewedLocal) {
    if (!["local", "remote"].includes(choice)) return false;
    const prepare = async () => {
      const settings = reviewed.sharedTab ? null : getSyncSettings({ silent: true });
      if (!reviewed.sharedTab && !settings) return false;
      const cloud = settings && await cloudRequest("pull", settings);
      return updateSharedProgress(async () => {
        if (!progressSync.equal(state.localSync?.conflict, reviewed) ||
          !progressSync.equal(progressSync.reminderValues(state), reviewedLocal)) return false;
        if (reviewed.sharedTab) {
          if (choice === "remote") progressSync.resolveReminderValues(state, reviewed.keys, reviewed.remote);
          delete state.localSync.conflict;
          state.localSync.pending = true;
          await writeProgressSnapshot();
          renderSyncedProgress();
          return true;
        }
        if (!cloud?.exists || !cloud.payload || !Number.isSafeInteger(cloud.revision) || cloud.revision < reviewed.revision) return false;
        const confirmed = normalizeSyncSnapshot(cloud.payload);
        const base = reviewed.alternateAncestor || state.localSync.confirmed;
        return applyMergedProgress(base, confirmed, exportProgressState(), true, cloud.updatedAt, cloud.revision,
          { confirmed, pending: true }, { choice, reviewed: { ...reviewed, local: reviewedLocal } });
      });
    };
    const applied = reviewed.sharedTab && localPreview ? await prepare() : await withProgressCloudLock(prepare);
    if (!applied) return false;
    if (!localPreview) await pushCloudState();
    return true;
  }

  function openRestSyncConflict() {
    const conflict = state.localSync?.conflict;
    if (conflict?.kind !== "rest") return;
    const label = (periods) => conflict.ids.map((id) => periods[id]).filter(Boolean)
      .map((p) => escapeHtml(`${p.start} — ${p.end}${p.cancelled ? t("ui.cancelled") : ""}`)).join("<br>") || t("ui.no_rest_period");
    showOrganizerDialog(t("ui.rest_conflict"), `<div class="organizer-form">
      <p>${t("ui.sync_is_paused_choose_which_rest_changes")}</p>
      <p><strong>${t("ui.on_this_device")}</strong><br>${label(conflict.local)}</p>
      <p><strong>${conflict.sharedTab ? t("ui.in_the_other_tab") : t("ui.in_the_cloud")}</strong><br>${label(conflict.remote)}</p>
      <button type="button" class="secondary-button" data-rest-resolution="local">${t("ui.keep_this_device_s_version")}</button>
      <button type="button" class="secondary-button" data-rest-resolution="remote">${t("ui.keep", { p3: conflict.sharedTab ? t("ui.the_other_tab_s_version") : t("ui.the_cloud_version") })}</button>
      <button type="button" class="secondary-button" data-rest-resolution="baseline">${t("ui.discard_conflicting_edits")}</button>
      <p role="status" data-rest-resolution-status></p></div>`);
    organizerDialog.querySelectorAll("[data-rest-resolution]").forEach((button) => {
      button.disabled = !progressSync.resolveRestPeriods(conflict.proposed, conflict.ids, conflict[button.dataset.restResolution]);
      button.onclick = async () => {
        const buttons = [...organizerDialog.querySelectorAll("[data-rest-resolution]")];
        buttons.forEach((item) => { item.disabled = true; });
        try {
          if (await resolveRestSyncConflict(button.dataset.restResolution, conflict)) {
            organizerDialog.close();
            return;
          }
        } catch {}
        const status = organizerDialog.querySelector("[data-rest-resolution-status]");
        if (status) status.textContent = t("ui.could_not_confirm_the_choice_check_your_378");
      };
    });
  }

  async function resolveRestSyncConflict(choice, reviewed) {
    if (!["local", "remote", "baseline"].includes(choice)) return false;
    const prepare = async () => {
      const settings = reviewed.sharedTab ? null : getSyncSettings({ silent: true });
      if (!reviewed.sharedTab && !settings) return false;
      const cloud = settings && await cloudRequest("pull", settings);
      return updateSharedProgress(async () => {
        const conflict = state.localSync?.conflict;
        if (!progressSync.equal(conflict, reviewed)) return false;
        const local = exportProgressState();
        if (cloud && (!cloud.exists || !cloud.payload || !Number.isSafeInteger(cloud.revision) || cloud.revision < reviewed.revision)) return false;
        const confirmed = cloud && normalizeSyncSnapshot(cloud.payload);
        const ancestor = reviewed.missingAncestor ? undefined : reviewed.alternateAncestor || state.localSync.confirmed;
        if (cloud && !progressSync.equal(confirmed.restV2 || {}, reviewed.remote)) {
          const proposed = progressSync.merge(ancestor, confirmed, local);
          const ids = [...new Set([...reviewed.ids, ...progressSync.restConflictIds(ancestor, confirmed, local, proposed)])];
          state.localSync.conflict = { ...reviewed, revision: cloud.revision, ids, remote: confirmed.restV2 || {},
            proposed: proposed.restV2 || {} };
          await writeProgressSnapshot();
          return false;
        }
        const merged = cloud ? progressSync.merge(ancestor, confirmed, local) : { ...local, restV2: reviewed.proposed };
        const ids = [...new Set([...reviewed.ids, ...progressSync.overlappingRestIds(merged.restV2)])];
        const periods = progressSync.resolveRestPeriods(merged.restV2, ids, reviewed[choice]);
        if (!periods || !makeOrganizerBackup(undefined, reviewed)) return false;
        merged.restV2 = periods;
        if (cloud && progressSync.reminderConflicts(ancestor, confirmed, local).length) {
          const ancestorWithRest = { ...(ancestor || {}), restV2: confirmed.restV2 };
          state.restV2 = periods;
          if (!await applyMergedProgress(ancestorWithRest, confirmed, { ...local, restV2: periods }, true, cloud.updatedAt, cloud.revision, { confirmed, pending: true })) return true;
        } else if (cloud) await applyCloudState(merged, cloud.updatedAt, cloud.revision,
          { confirmed, pending: true, cosmeticNotice: state.localSync.cosmeticNotice });
        else {
          state.restV2 = periods;
          if (reviewed.reminderConflict) state.localSync.conflict = reviewed.reminderConflict;
          else delete state.localSync.conflict;
          state.localSync.pending = true;
          await writeProgressSnapshot();
          renderSyncedProgress();
        }
        return true;
      });
    };
    const prepared = reviewed.sharedTab && localPreview ? await prepare() : await withProgressCloudLock(prepare);
    if (!prepared) return false;
    if (!localPreview) {
      setSyncStatus(t("ui.choice_saved_on_this_device_waiting_to"), "busy");
      await pushCloudState();
    }
    return true;
  }

  function formatKey(date) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  }

  function formatDate(date) {
    return i18n.date(date, { day: "numeric", month: "long" });
  }

  function formatFullDate(date) {
    return i18n.language() === "ru" ? `${formatDate(date)} ${date.getFullYear()}`
      : i18n.date(date, { day: "numeric", month: "long", year: "numeric" });
  }

  function capitalized(label) {
    return label[0].toLocaleUpperCase(i18n.language()) + label.slice(1);
  }

  function weekdayLabel(date) { return capitalized(i18n.date(date, { weekday: "long" })); }
  function monthLabel(date) { return capitalized(i18n.date(date, { month: "long" })); }

  window.addEventListener("languagechange", () => {
    if (state.uiLanguage === "system") renderSyncedProgress();
    void refreshNotificationSubscription();
  });

  function mondayIndex(date) {
    return (date.getDay() + 6) % 7;
  }

  function percent(done, total) {
    return total ? Math.round((done / total) * 100) : 0;
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js?v=2.0-dev.31").then((registration) => registration.update()).catch(() => {});
    });
  }
})();
