(function () {
  const planStartDate = new Date(2026, 6, 4);
  const planEndDate = new Date(2026, 7, 4);
  const legacyStorageKey = "month-progress-v1";
  const activeUserStorageKey = "crest-active-user-v1";
  const legacyClaimedStorageKey = "crest-legacy-claimed-v1";
  const localPreview = ["localhost", "127.0.0.1"].includes(window.location.hostname)
    && new URLSearchParams(window.location.search).has("preview");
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
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, experimental: { passkey: true } }
  });

  const weekdayNames = ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];
  const monthNames = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  const calendarMonthNames = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
  const contentStages = [
    { id: "idea", name: "Идея", description: "Мысль сохранена" },
    { id: "preparation", name: "Подготовка", description: "Хук и сценарий" },
    { id: "production", name: "Производство", description: "Съёмка и монтаж" },
    { id: "published", name: "Опубликовано", description: "Ролик вышел" }
  ];

  const state = loadState();
  let currentSession = null;
  let now = new Date();
  let today = currentDayDate();
  const plannedDays = buildPlannedDays();
  migrateState();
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
  let backgroundedAt = null;
  let screenLocked = false;
  let calendarAnchor = today;
  let calendarScale = "month";
  let selectedKey = formatKey(today);
  let activeModal = null;
  let isEditingDay = false;
  let cloudSaveTimer = null;
  let cloudPullTimer = null;
  let isApplyingCloud = false;
  let isCloudBusy = false;
  let editingTaskId = null;
  let editingTaskCalendarId = "tasks";
  let calendarTouchStart = null;
  let dateWatchTimer = null;
  let notesCloudSaveTimer = null;
  let isNotesComposing = false;
  let activeProfilePage = "overview";
  let editingCalendarId = null;
  let selectedCalendarIcon = "calendar";
  let activeContentView = "work";
  let activeMobileContentStage = null;
  let editingContentId = null;
  let editingContentTemplateId = null;

  const calendarGrid = document.querySelector("#calendarGrid");
  const habitSpace = document.querySelector("#habitSpace");
  const analyticsSpace = document.querySelector("#analyticsSpace");
  const organizerDialog = document.querySelector("#organizerDialog");
  const organizerSearch = document.querySelector("#organizerSearch");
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
  const taskStartInput = document.querySelector("#taskStartInput");
  const taskEndInput = document.querySelector("#taskEndInput");
  const taskChallengeInput = document.querySelector("#taskChallengeInput");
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
  const themeColor = document.querySelector("#themeColor");
  const themeChoices = document.querySelectorAll("[data-theme-choice]");
  const accentChoices = document.querySelectorAll("[data-accent-choice]");
  const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
  const appRoot = document.querySelector("#appRoot");
  const authScreen = document.querySelector("#authScreen");
  const loginTab = document.querySelector("#loginTab");
  const loginForm = document.querySelector("#loginForm");
  const loginEmail = document.querySelector("#loginEmail");
  const loginPassword = document.querySelector("#loginPassword");
  const authStatus = document.querySelector("#authStatus");
  const calendarEditorModal = document.querySelector("#calendarEditorModal");
  const calendarEditorBackdrop = document.querySelector("#calendarEditorBackdrop");
  const closeCalendarEditorButton = document.querySelector("#closeCalendarEditor");
  const calendarEditorTitle = document.querySelector("#calendarEditorTitle");
  const calendarNameInput = document.querySelector("#calendarNameInput");
  const calendarIconOptions = document.querySelector("#calendarIconOptions");
  const saveCalendarButton = document.querySelector("#saveCalendarButton");
  const deleteCalendarButton = document.querySelector("#deleteCalendarButton");
  const planningSpace = document.querySelector("#planningSpace");
  const contentSpace = document.querySelector("#contentSpace");
  const planningSpaceButton = document.querySelector("#planningSpaceButton");
  const contentSpaceButton = document.querySelector("#contentSpaceButton");
  const contentNavButtons = document.querySelectorAll("[data-content-view]");
  const contentPages = document.querySelectorAll("[data-content-page]");
  const contentWorkspaceTitle = document.querySelector("#contentWorkspaceTitle");
  const contentSearchButton = document.querySelector("#contentSearchButton");
  const contentSearchBar = document.querySelector("#contentSearchBar");
  const contentWorkSearch = document.querySelector("#contentWorkSearch");
  const contentWorkMetrics = document.querySelector("#contentWorkMetrics");
  const contentStageTabs = document.querySelector("#contentStageTabs");
  const contentKanban = document.querySelector("#contentKanban");
  const addContentButton = document.querySelector("#addContentButton");
  const addIdeaButton = document.querySelector("#addIdeaButton");
  const addPlannedContentButton = document.querySelector("#addPlannedContentButton");
  const contentIdeasSearch = document.querySelector("#contentIdeasSearch");
  const contentStatusFilter = document.querySelector("#contentStatusFilter");
  const contentPlatformFilter = document.querySelector("#contentPlatformFilter");
  const contentIdeasList = document.querySelector("#contentIdeasList");
  const contentPlanSummary = document.querySelector("#contentPlanSummary");
  const contentPlanList = document.querySelector("#contentPlanList");
  const contentAnalyticsPeriod = document.querySelector("#contentAnalyticsPeriod");
  const contentAnalyticsMetrics = document.querySelector("#contentAnalyticsMetrics");
  const contentAnalyticsChart = document.querySelector("#contentAnalyticsChart");
  const contentInsights = document.querySelector("#contentInsights");
  const contentTopList = document.querySelector("#contentTopList");
  const contentTemplateList = document.querySelector("#contentTemplateList");
  const addContentTemplateButton = document.querySelector("#addContentTemplateButton");
  const contentSpaceNameInput = document.querySelector("#contentSpaceNameInput");
  const saveContentSpaceNameButton = document.querySelector("#saveContentSpaceName");
  const contentPlatformSettings = document.querySelector("#contentPlatformSettings");
  const newContentPlatform = document.querySelector("#newContentPlatform");
  const addContentPlatformButton = document.querySelector("#addContentPlatform");
  const contentPillarSettings = document.querySelector("#contentPillarSettings");
  const newContentPillar = document.querySelector("#newContentPillar");
  const addContentPillarButton = document.querySelector("#addContentPillar");
  const resetContentSpaceButton = document.querySelector("#resetContentSpace");
  const contentEditorModal = document.querySelector("#contentEditorModal");
  const contentEditorPanel = contentEditorModal.querySelector(".content-editor-panel");
  const contentEditorBackdrop = document.querySelector("#contentEditorBackdrop");
  const closeContentEditorButton = document.querySelector("#closeContentEditor");
  const contentEditorTitle = document.querySelector("#contentEditorTitle");
  const contentTitleInput = document.querySelector("#contentTitleInput");
  const contentStageInput = document.querySelector("#contentStageInput");
  const contentStageOptions = document.querySelector("#contentStageOptions");
  const contentPlatformInput = document.querySelector("#contentPlatformInput");
  const contentPlatformOptions = document.querySelector("#contentPlatformOptions");
  const contentFormatInput = document.querySelector("#contentFormatInput");
  const contentFormatOptions = document.querySelector("#contentFormatOptions");
  const contentPillarInput = document.querySelector("#contentPillarInput");
  const contentPillarOptions = document.querySelector("#contentPillarOptions");
  const contentHookInput = document.querySelector("#contentHookInput");
  const contentScriptInput = document.querySelector("#contentScriptInput");
  const contentNextActionInput = document.querySelector("#contentNextActionInput");
  const contentPublishDateInput = document.querySelector("#contentPublishDateInput");
  const contentPublishTimeInput = document.querySelector("#contentPublishTimeInput");
  const contentViewsInput = document.querySelector("#contentViewsInput");
  const contentReachInput = document.querySelector("#contentReachInput");
  const contentLikesInput = document.querySelector("#contentLikesInput");
  const contentCommentsInput = document.querySelector("#contentCommentsInput");
  const contentSharesInput = document.querySelector("#contentSharesInput");
  const contentSavesInput = document.querySelector("#contentSavesInput");
  const contentRetentionInput = document.querySelector("#contentRetentionInput");
  const contentResultsSection = document.querySelector("#contentResultsSection");
  const saveContentItemButton = document.querySelector("#saveContentItem");
  const deleteContentItemButton = document.querySelector("#deleteContentItem");
  const contentTemplateModal = document.querySelector("#contentTemplateModal");
  const contentTemplateBackdrop = document.querySelector("#contentTemplateBackdrop");
  const closeContentTemplateButton = document.querySelector("#closeContentTemplate");
  const contentTemplateEditorTitle = document.querySelector("#contentTemplateEditorTitle");
  const contentTemplateTitleInput = document.querySelector("#contentTemplateTitleInput");
  const contentTemplateFormatInput = document.querySelector("#contentTemplateFormatInput");
  const contentTemplateHookInput = document.querySelector("#contentTemplateHookInput");
  const contentTemplateBodyInput = document.querySelector("#contentTemplateBodyInput");
  const saveContentTemplateButton = document.querySelector("#saveContentTemplate");
  const deleteContentTemplateButton = document.querySelector("#deleteContentTemplate");

  // Reuse the existing day editor and storage bindings in the calendar flow.
  document.querySelector("#scheduleSlot").appendChild(dayModal);
  document.querySelector("#headerStreak").appendChild(topStreakScore.closest(".streak-chip"));
  document.querySelectorAll("[data-organizer-page]").forEach((button) => {
    button.addEventListener("click", () => showOrganizerPage(button.dataset.organizerPage));
  });
  document.querySelector("#openOrganizerSearch").addEventListener("click", openOrganizerSearch);
  document.querySelector("#openRailSearch").addEventListener("click", openOrganizerSearch);
  document.querySelector("#openRailSettings").addEventListener("click", openProfile);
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
  initializeContentStudio();
  normalizeStoredProfilePhoto();
  startDateWatcher();
  openRequestedDay();
  if (localPreview) {
    setAuthenticatedUi(true);
  } else {
    initializeAuth();
  }
  if ("clearAppBadge" in navigator) navigator.clearAppBadge().catch(() => {});

  profileButton.addEventListener("click", openProfile);
  planningSpaceButton.addEventListener("click", () => switchWorkspace("planning"));
  contentSpaceButton.addEventListener("click", () => switchWorkspace("content"));
  contentNavButtons.forEach((button) => button.addEventListener("click", () => showContentView(button.dataset.contentView)));
  addContentButton.addEventListener("click", () => openContentEditor());
  addIdeaButton.addEventListener("click", () => openContentEditor());
  addPlannedContentButton.addEventListener("click", () => openContentEditor(null, { planned: true }));
  contentSearchButton.addEventListener("click", toggleContentSearch);
  contentWorkSearch.addEventListener("input", renderContentWork);
  contentIdeasSearch.addEventListener("input", renderContentIdeas);
  contentStatusFilter.addEventListener("change", renderContentIdeas);
  contentPlatformFilter.addEventListener("change", renderContentIdeas);
  contentAnalyticsPeriod.addEventListener("change", renderContentAnalytics);
  contentEditorBackdrop.addEventListener("click", closeContentEditor);
  closeContentEditorButton.addEventListener("click", closeContentEditor);
  bindContentChoiceGroup(contentStageOptions, contentStageInput);
  bindContentChoiceGroup(contentPlatformOptions, contentPlatformInput);
  bindContentChoiceGroup(contentFormatOptions, contentFormatInput);
  bindContentChoiceGroup(contentPillarOptions, contentPillarInput);
  saveContentItemButton.addEventListener("click", saveContentItemFromEditor);
  deleteContentItemButton.addEventListener("click", deleteContentItemFromEditor);
  addContentTemplateButton.addEventListener("click", () => openContentTemplateEditor());
  contentTemplateBackdrop.addEventListener("click", closeContentTemplateEditor);
  closeContentTemplateButton.addEventListener("click", closeContentTemplateEditor);
  saveContentTemplateButton.addEventListener("click", saveContentTemplateFromEditor);
  deleteContentTemplateButton.addEventListener("click", deleteContentTemplateFromEditor);
  saveContentSpaceNameButton.addEventListener("click", saveContentSpaceName);
  addContentPlatformButton.addEventListener("click", () => addContentSetting("platform"));
  addContentPillarButton.addEventListener("click", () => addContentSetting("pillar"));
  newContentPlatform.addEventListener("keydown", (event) => { if (event.key === "Enter") addContentSetting("platform"); });
  newContentPillar.addEventListener("keydown", (event) => { if (event.key === "Enter") addContentSetting("pillar"); });
  resetContentSpaceButton.addEventListener("click", resetContentStudio);
  addCalendarButton.addEventListener("click", () => openCalendarEditor());
  settingsAddCalendarButton.addEventListener("click", () => openCalendarEditor());
  previousMonthButton.addEventListener("click", () => changeCalendarPeriod(-1));
  nextMonthButton.addEventListener("click", () => changeCalendarPeriod(1));
  calendarScaleInput.addEventListener("change", () => setCalendarScale(calendarScaleInput.value));
  todayButton.addEventListener("click", goToToday);
  calendarGrid.addEventListener("touchstart", handleCalendarTouchStart, { passive: true });
  calendarGrid.addEventListener("touchmove", handleCalendarTouchMove, { passive: false });
  calendarGrid.addEventListener("touchend", handleCalendarTouchEnd, { passive: false });
  calendarGrid.addEventListener("touchcancel", () => { calendarTouchStart = null; });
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
  lockSetting.onchange = () => localStorage.setItem(`${storageKey}:lock-v2`, lockSetting.value);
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
  passkeyLogin.hidden = !authClient || !window.PublicKeyCredential || !authClient.auth.signInWithPasskey;
  passkeyLogin.onclick = async () => {
    setAuthBusy(true);
    try {
      const { data, error } = await authClient.auth.signInWithPasskey();
      if (error || !data.session) throw error || new Error("Missing session");
      unlockOrganizerScreen(data.session);
      await activateSession(data.session);
    } catch {
      setAuthStatus("Не удалось войти с ключом доступа. Можно войти с паролем.", "error");
    } finally { setAuthBusy(false); }
  };
  document.querySelector("#registerPasskey").onclick = async () => {
    if (!currentSession) return;
    try {
      const { error } = await authClient.auth.registerPasskey();
      showOrganizerSettingsStatus(error ? "Ключ доступа недоступен или создание отменено." : "Ключ доступа добавлен.");
    } catch { showOrganizerSettingsStatus("Не удалось создать ключ доступа."); }
  };
  document.querySelector("#signOutOthers").onclick = async () => {
    if (!currentSession || !window.confirm("Выйти из Crest на всех остальных устройствах?")) return;
    try {
      const { error } = await authClient.auth.signOut({ scope: "others" });
      showOrganizerSettingsStatus(error ? "Не удалось завершить остальные сеансы." : "Остальные сеансы завершены.");
    } catch { showOrganizerSettingsStatus("Не удалось завершить остальные сеансы."); }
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
    if (contentTemplateModal.classList.contains("is-open")) {
      closeContentTemplateEditor();
      return;
    }
    if (contentEditorModal.classList.contains("is-open")) {
      closeContentEditor();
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
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      backgroundedAt = Date.now();
      return;
    }
    const minutes = Number(localStorage.getItem(`${storageKey}:lock-v2`) || 0);
    if (currentSession && backgroundedAt !== null &&
      (minutes === -1 || (minutes > 0 && Date.now() - backgroundedAt >= minutes * 60000))) lockOrganizerScreen();
    backgroundedAt = null;
    handleAppResume();
  });
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", (event) => {
      if (event.data?.type === "CREST_PUSH_SUBSCRIPTION_CHANGED") {
        refreshNotificationSubscription({ showStatus: true });
      }
    });
  }

  async function initializeAuth() {
    const { data, error } = await authClient.auth.getSession();
    if (error) {
      showSignedOut("Не удалось проверить аккаунт. Проверь интернет и попробуй снова.", "error");
    } else if (data.session) {
      activateSession(data.session);
    } else {
      showSignedOut("Войди, чтобы открыть свой календарь.");
    }

    authClient.auth.onAuthStateChange((event, session) => {
      currentSession = session;
      if (event === "SIGNED_OUT") {
        showSignedOut("Ты вышел из аккаунта.");
        return;
      }
      if (!session) return;
      if (event === "TOKEN_REFRESHED") {
        renderAccount();
        return;
      }
      setTimeout(() => activateSession(session), 0);
    });
  }

  function activateSession(session) {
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

    const alwaysLock = Number(localStorage.getItem(`${storageKey}:lock-v2`)) === -1;
    if (alwaysLock && !sessionStorage.getItem(`${storageKey}:unlocked`)) lockOrganizerScreen();
    else setAuthenticatedUi(!screenLocked);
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

    nextState.profileName = accountDisplayName(user);
    nextState.profileUpdatedAt = new Date().toISOString();
    nextState.useStarterTemplate = canClaimLegacy;
    nextState.cloudRevision = canClaimLegacy ? Number(nextState.cloudRevision) || 0 : 0;
    localStorage.setItem(userKey, JSON.stringify(nextState));
  }

  function accountDisplayName(user) {
    const metadataName = String(user?.user_metadata?.display_name || "").trim();
    if (metadataName) return metadataName.slice(0, 40);
    const emailName = String(user?.email || "").split("@")[0].trim();
    return (emailName || "Пользователь").slice(0, 40);
  }

  function showSignedOut(message, type) {
    currentSession = null;
    setAuthenticatedUi(false);
    if (cloudPullTimer) clearInterval(cloudPullTimer);
    cloudPullTimer = null;
    renderAccount();
    setAuthStatus(message, type);
  }

  function setAuthenticatedUi(authenticated) {
    authScreen.hidden = authenticated;
    document.body.classList.toggle("is-authenticated", authenticated);
    appRoot.inert = !authenticated;
    if (authenticated) appRoot.removeAttribute("aria-hidden");
    else appRoot.setAttribute("aria-hidden", "true");
  }

  function showAuthMode() {
    loginForm.hidden = false;
    setAuthStatus("Войди, чтобы продолжить с любого устройства.");
    loginEmail.focus();
  }

  async function loginAccount(event) {
    event.preventDefault();
    setAuthBusy(true);
    setAuthStatus("Входим в аккаунт...");
    const { data, error } = await authClient.auth.signInWithPassword({
      email: loginEmail.value.trim(),
      password: loginPassword.value
    });
    setAuthBusy(false);
    if (error || !data.session) {
      setAuthStatus(authErrorMessage(error), "error");
      return;
    }
    unlockOrganizerScreen(data.session);
    loginPassword.value = "";
    setAuthStatus("Аккаунт открыт. Загружаем календарь...", "ok");
    activateSession(data.session);
  }

  async function logoutAccount() {
    logoutButton.disabled = true;
    deleteDeviceDataButton.disabled = true;
    setSyncStatus("Выходим из аккаунта...", "busy");
    try {
      captureActiveNotesDraft();
      const synced = await pushCloudState({ forLogout: true });
      if (!synced) {
        setSyncStatus("Последние изменения не попали в облако, но останутся на этом устройстве.", "error");
      }
      await revokeDeviceNotification({ strict: false });
      const { error } = await authClient.auth.signOut({ scope: "local" });
      if (error) throw error;
      localStorage.removeItem(activeUserStorageKey);
      window.location.reload();
    } catch {
      setSyncStatus("Не получилось выйти. Проверь интернет и повтори.", "error");
      logoutButton.disabled = false;
      deleteDeviceDataButton.disabled = false;
    }
  }

  async function logoutAndDeleteDeviceData() {
    const userId = currentSession?.user?.id;
    if (!userId) return;
    const confirmed = window.confirm(
      "Удалить календарь, заметки, фото и настройки только с этого устройства? Сначала Crest сохранит всё в облако."
    );
    if (!confirmed) return;

    logoutButton.disabled = true;
    deleteDeviceDataButton.disabled = true;
    setSyncStatus("Сначала сохраняю все изменения в облако...", "busy");
    captureActiveNotesDraft();
    const synced = await pushCloudState({ forLogout: true });
    if (!synced) {
      setSyncStatus("Удаление остановлено: не удалось безопасно сохранить данные в облако.", "error");
      logoutButton.disabled = false;
      deleteDeviceDataButton.disabled = false;
      return;
    }

    const notificationsRevoked = await revokeDeviceNotification({ strict: true });
    if (!notificationsRevoked) {
      setSyncStatus("Удаление остановлено: не удалось отозвать уведомления этого устройства.", "error");
      logoutButton.disabled = false;
      deleteDeviceDataButton.disabled = false;
      return;
    }

    const { error } = await authClient.auth.signOut({ scope: "local" });
    if (error) {
      setSyncStatus("Удаление остановлено: сессия аккаунта не закрылась.", "error");
      logoutButton.disabled = false;
      deleteDeviceDataButton.disabled = false;
      return;
    }

    clearTimeout(cloudSaveTimer);
    clearTimeout(notesCloudSaveTimer);
    localStorage.removeItem(`crest-user-${userId}`);
    localStorage.removeItem(activeUserStorageKey);
    if (localStorage.getItem(legacyClaimedStorageKey) === userId) {
      localStorage.removeItem(legacyStorageKey);
      localStorage.removeItem(legacyClaimedStorageKey);
    }
    window.location.reload();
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
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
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
      localStorage.setItem(storageKey, JSON.stringify(state));
    }
    return options.strict ? serverRevoked && browserRevoked : true;
  }

  async function saveProfileName() {
    const name = profileNameInput.value.trim();
    if (name.length < 2) {
      setSyncStatus("Имя должно содержать хотя бы 2 символа.", "error");
      return;
    }
    saveProfileNameButton.disabled = true;
    const { error } = await authClient.auth.updateUser({ data: { display_name: name } });
    saveProfileNameButton.disabled = false;
    if (error) {
      setSyncStatus("Не удалось сохранить имя. Проверь интернет.", "error");
      return;
    }
    state.profileName = name.slice(0, 40);
    state.profileUpdatedAt = new Date().toISOString();
    saveState();
    renderProfilePhoto();
    setSyncStatus("Имя сохранено и будет видно на всех устройствах.", "ok");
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
    if (message.includes("rate limit")) return "Слишком много писем отправлено за короткое время. Подожди около часа и попробуй снова.";
    if (message.includes("invalid login credentials")) return "Неверный email или пароль.";
    if (message.includes("email not confirmed")) return "Сначала подтверди email по ссылке из письма.";
    if (message.includes("already registered") || message.includes("already been registered")) return "Этот email уже зарегистрирован. Перейди во вкладку «Войти».";
    if (message.includes("password")) return "Пароль должен содержать не менее 8 символов.";
    if (message.includes("email")) return "Проверь правильность email.";
    return "Не удалось выполнить действие. Проверь интернет и попробуй снова.";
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

  function defaultContentStudio() {
    return {
      name: "Контент",
      items: [],
      templates: defaultContentTemplates(),
      platforms: ["Reels", "TikTok", "Shorts", "YouTube"],
      pillars: ["Личный опыт", "Дизайн", "Продукт", "Учёба"],
      updatedAt: new Date().toISOString()
    };
  }

  function normalizeContentStudio(value) {
    const fallback = defaultContentStudio();
    const source = value && typeof value === "object" ? value : {};
    const validStages = new Set(contentStages.map((stage) => stage.id));
    const items = Array.isArray(source.items) ? source.items : [];
    const customTemplates = Array.isArray(source.templates)
      ? source.templates.filter((template) => template && !template.system)
      : [];
    return {
      name: String(source.name || fallback.name).trim().slice(0, 32) || fallback.name,
      items: items.filter(Boolean).map((item) => ({
        id: String(item.id || `content-${Date.now()}-${Math.random().toString(16).slice(2)}`),
        title: String(item.title || "Без названия").trim().slice(0, 100),
        stage: validStages.has(item.stage) ? item.stage : "idea",
        platform: String(item.platform || fallback.platforms[0]),
        format: String(item.format || "Reels"),
        pillar: String(item.pillar || fallback.pillars[0]),
        hook: String(item.hook || ""),
        script: String(item.script || ""),
        nextAction: String(item.nextAction || ""),
        publishDate: /^\d{4}-\d{2}-\d{2}$/.test(item.publishDate || "") ? item.publishDate : "",
        publishTime: /^\d{2}:\d{2}$/.test(item.publishTime || "") ? item.publishTime : "",
        metrics: normalizeContentMetrics(item.metrics),
        createdAt: item.createdAt || new Date().toISOString(),
        updatedAt: item.updatedAt || new Date().toISOString()
      })),
      templates: [
        ...defaultContentTemplates(),
        ...customTemplates.map((template) => ({
          id: String(template.id || `content-template-${Date.now()}-${Math.random().toString(16).slice(2)}`),
          title: String(template.title || "Шаблон").trim().slice(0, 60),
          format: String(template.format || "Reels"),
          hook: String(template.hook || ""),
          body: String(template.body || ""),
          system: false,
          updatedAt: template.updatedAt || new Date().toISOString()
        }))
      ],
      platforms: normalizeContentTokens(source.platforms, fallback.platforms),
      pillars: normalizeContentTokens(source.pillars, fallback.pillars),
      updatedAt: source.updatedAt || new Date().toISOString()
    };
  }

  function normalizeContentTokens(values, fallback) {
    if (!Array.isArray(values)) return [...fallback];
    const result = [...new Set(values.map((value) => String(value || "").trim()).filter(Boolean))];
    return result.length ? result.slice(0, 20) : [...fallback];
  }

  function normalizeContentMetrics(metrics) {
    const source = metrics && typeof metrics === "object" ? metrics : {};
    const number = (value, max = Number.MAX_SAFE_INTEGER) => Math.min(max, Math.max(0, Number(value) || 0));
    return {
      views: number(source.views),
      reach: number(source.reach),
      likes: number(source.likes),
      comments: number(source.comments),
      shares: number(source.shares),
      saves: number(source.saves),
      retention: number(source.retention, 100)
    };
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

  function migrateState() {
    for (const key of ["habitsV2", "habitMarksV2", "restV2"]) {
      if (!state[key] || typeof state[key] !== "object" || Array.isArray(state[key])) state[key] = {};
    }
    const fallbackUpdatedAt = state.localUpdatedAt || new Date().toISOString();
    state.profileName = String(state.profileName || "").trim().slice(0, 40);
    if (typeof state.useStarterTemplate !== "boolean") state.useStarterTemplate = true;
    state.dayPlans = state.dayPlans && typeof state.dayPlans === "object" ? state.dayPlans : {};
    restoreLegacyLockedDays();
    migrateLegacyCalendarData(fallbackUpdatedAt);
    state.schemaVersion = 34;
    state.calendars = normalizeCalendars(state.calendars);
    state.activeCalendarId = calendarById(state.activeCalendarId || "tasks").id;
    state.taskTypes = normalizeTaskTypes(state.taskTypes);
    state.reminderMorning = validTime(state.reminderMorning) ? state.reminderMorning : "10:00";
    state.reminderEvening = validTime(state.reminderEvening) ? state.reminderEvening : "16:00";
    state.reminderTimezone = state.reminderTimezone || detectedTimezone();
    state.notificationPrivacy = state.notificationPrivacy === "detailed" ? "detailed" : "neutral";
    state.remindersEnabled = Boolean(state.remindersEnabled);
    state.cloudRevision = Number(state.cloudRevision) || 0;
    state.contentStudio = normalizeContentStudio(state.contentStudio);
    state.contentStudioUpdatedAt = state.contentStudioUpdatedAt || state.contentStudio.updatedAt || fallbackUpdatedAt;
    state.activeWorkspace = state.activeWorkspace === "content" ? "content" : "planning";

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
    localStorage.setItem(storageKey, JSON.stringify(state));
  }

  function migrateLegacyCalendarData(fallbackUpdatedAt) {
    if (state.calendarData && typeof state.calendarData === "object") {
      delete state.dayPlans;
      Object.keys(state).filter(isDateKey).forEach((key) => delete state[key]);
      return;
    }

    const sourcePlans = state.dayPlans && typeof state.dayPlans === "object" ? state.dayPlans : {};
    const sourceEntries = {};
    Object.keys(state).filter(isDateKey).forEach((key) => {
      if (state[key] && typeof state[key] === "object") sourceEntries[key] = state[key];
    });
    const stores = {
      tasks: { dayPlans: {}, entries: {}, updatedAt: fallbackUpdatedAt },
      habits: { dayPlans: {}, entries: {}, updatedAt: fallbackUpdatedAt },
      sport: { dayPlans: {}, entries: {}, updatedAt: fallbackUpdatedAt }
    };
    const keys = new Set([
      ...plannedDays.map((day) => day.key),
      ...Object.keys(sourcePlans),
      ...Object.keys(sourceEntries)
    ]);

    keys.forEach((key) => {
      if (!isDateKey(key)) return;
      const baseDay = legacyDayForKey(key);
      const custom = sourcePlans[key] && typeof sourcePlans[key] === "object" ? sourcePlans[key] : {};
      const allTasks = Array.isArray(custom.tasks) ? cloneTasks(custom.tasks) : cloneTasks(baseDay.tasks);
      const sourceEntry = sourceEntries[key] && typeof sourceEntries[key] === "object"
        ? sourceEntries[key]
        : { tasks: {}, energy: 5, notes: "", updatedAt: fallbackUpdatedAt };
      const groups = {
        tasks: allTasks.filter((task) => !["habit", "sport"].includes(task.type)),
        habits: allTasks.filter((task) => task.type === "habit"),
        sport: allTasks.filter((task) => task.type === "sport")
      };

      Object.entries(groups).forEach(([calendarId, tasks]) => {
        stores[calendarId].dayPlans[key] = {
          focus: calendarId === "tasks"
            ? (custom.focus || baseDay.focus)
            : (calendarId === "habits" ? "Ритм и забота о себе" : "Тренировка и восстановление"),
          tasks: cloneTasks(tasks),
          updatedAt: custom.updatedAt || fallbackUpdatedAt
        };
        const taskIds = new Set(tasks.map((task) => task.id));
        const completed = {};
        Object.entries(sourceEntry.tasks || {}).forEach(([taskId, done]) => {
          if (taskIds.has(taskId)) completed[taskId] = Boolean(done);
        });
        stores[calendarId].entries[key] = {
          tasks: completed,
          energy: calendarId === "tasks" ? Number(sourceEntry.energy) || 5 : 5,
          notes: calendarId === "tasks" ? String(sourceEntry.notes || "") : "",
          updatedAt: sourceEntry.updatedAt || fallbackUpdatedAt
        };
      });
    });

    state.calendarData = stores;
    state.calendars = defaultCalendars();
    state.activeCalendarId = "tasks";
    state.calendarsUpdatedAt = fallbackUpdatedAt;
    delete state.dayPlans;
    Object.keys(state).filter(isDateKey).forEach((key) => delete state[key]);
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

  function currentDayDate(reference = new Date()) {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: state.reminderTimezone || detectedTimezone(),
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
      ? "Время пересекается с другой задачей. В этот день свободного интервала нет."
      : "Время пересекается с другой задачей.";
    useSuggestedTime.hidden = start === null;
    if (start === null) return;
    const clock = (minutes) =>
      `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    const end = start + interval.end - interval.start;
    useSuggestedTime.textContent = `Выбрать ${clock(start)}–${clock(end)}`;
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
    }
    today = nextToday;
    renderCalendar();
    renderStats();
    return true;
  }

  function startDateWatcher() {
    clearInterval(dateWatchTimer);
    dateWatchTimer = setInterval(refreshCurrentDate, 60000);
  }

  function handleAppResume() {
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
        active ? `Настроить календарь ${calendar.name}` : `Открыть календарь ${calendar.name}`
      );
      button.title = active ? "Нажмите, чтобы изменить или удалить календарь" : `Открыть ${calendar.name}`;
      const streak = calculateCalendarStreak(calendar.id);
      button.innerHTML = `
        ${calendarIconSvg(calendar.icon)}
        <span class="calendar-tab-name">${escapeHtml(calendar.name)}</span>
        <span class="calendar-tab-streak" aria-label="Серия: ${streak} ${dayWord(streak)}">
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
    activeCalendarTitle.textContent = current.name;
    activeCalendarLabel.textContent = current.description || "Личный календарь";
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
        <span><strong>${escapeHtml(calendar.name)}</strong><small>${done} из ${day.tasks.length} сегодня</small></span>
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
          <strong>${escapeHtml(calendar.name)}</strong>
          <small>${calendar.system ? "Основной календарь" : "Пользовательский календарь"}</small>
        </span>
        <button class="icon-button calendar-edit-button" type="button" aria-label="Изменить календарь ${escapeAttribute(calendar.name)}" title="Изменить">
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
    calendarEditorTitle.textContent = calendar ? "Настроить календарь" : "Новый календарь";
    calendarNameInput.value = calendar?.name || "";
    saveCalendarButton.textContent = calendar ? "Сохранить" : "Создать календарь";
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
    if (!window.confirm(`Удалить календарь «${calendar.name}» и все его записи?`)) return;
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
    calendarGrid.innerHTML = "";
    const { dates, periods, offset, title } = calendarPeriod(calendarAnchor, calendarScale);
    monthTitle.textContent = title;
    calendarGrid.dataset.scale = calendarScale;
    calendarWeekdays.hidden = calendarScale !== "month" && calendarScale !== "week";
    const periodLabel = { day: "день", week: "неделя", month: "месяц", quarter: "квартал", year: "год", years: "период" };
    const previousLabel = calendarScale === "week" ? "Предыдущая неделя" : `Предыдущий ${periodLabel[calendarScale]}`;
    const nextLabel = calendarScale === "week" ? "Следующая неделя" : `Следующий ${periodLabel[calendarScale]}`;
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
      button.className = `day-cell is-${status.kind} ${day.key === formatKey(today) ? "is-today" : ""}`;
      button.classList.toggle("is-selected", day.key === selectedKey);
      button.setAttribute("aria-pressed", String(day.key === selectedKey));
      if (day.key === formatKey(today)) button.setAttribute("aria-current", "date");
      button.setAttribute("aria-label", `${formatDate(day.date)}, ${weekdayNames[day.date.getDay()]}, ${status.label}`);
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
      button.addEventListener("click", () => openDay(day.key));
      button.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        openDateActions(day.key);
      });
      let longPress;
      button.addEventListener("pointerdown", (event) => {
        if (event.pointerType === "touch") longPress = setTimeout(() => openDateActions(day.key), 550);
      });
      for (const event of ["pointerup", "pointercancel", "pointerleave", "touchmove"]) {
        button.addEventListener(event, () => clearTimeout(longPress), { passive: true });
      }
      button.addEventListener("keydown", (event) => {
        if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
          event.preventDefault(); openDateActions(day.key);
        }
      });
      calendarGrid.appendChild(button);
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
      result.title = `${formatDate(anchor)} ${year}`;
    } else if (scale === "week") {
      const start = new Date(year, month, date - mondayIndex(anchor));
      result.dates = days(start, 7);
      const end = result.dates[6];
      const firstLabel = start.getFullYear() !== end.getFullYear()
        ? `${formatDate(start)} ${start.getFullYear()}`
        : start.getMonth() !== end.getMonth() ? formatDate(start) : start.getDate();
      result.title = `${firstLabel}–${formatDate(end)} ${end.getFullYear()}`;
    } else if (scale === "month") {
      const start = new Date(year, month, 1);
      result.dates = days(start, new Date(year, month + 1, 0).getDate());
      result.offset = mondayIndex(start);
      result.title = `${calendarMonthNames[month]} ${year}`;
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
        return { date: new Date(year, itemMonth, 1), label: calendarMonthNames[itemMonth], scale: "month" };
      });
      result.title = scale === "quarter" ? `${quarter + 1}-й квартал ${year}` : String(year);
    }
    return result;
  }

  function setCalendarScale(scale) {
    if (!calendarScales.includes(scale) || calendarScale === scale) return;
    calendarScale = scale;
    calendarScaleInput.value = scale;
    if (scale === "day" && formatKey(calendarAnchor) !== selectedKey) {
      openDay(formatKey(calendarAnchor), { render: false });
    }
    renderCalendar();
    animateCalendar([{ opacity: 0.6, transform: "scale(.98)" }, { opacity: 1, transform: "scale(1)" }]);
  }

  function selectCalendarPeriod(date, scale) {
    openDay(formatKey(date), { render: false });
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
    if (calendarScale === "day") openDay(formatKey(next));
    else {
      calendarAnchor = next;
      renderCalendar();
    }
    animateCalendar([{ transform: `translateX(${offset * 20}px)`, opacity: 0.65 },
      { transform: "translateX(0)", opacity: 1 }]);
  }

  function animateCalendar(keyframes) {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      calendarGrid.getAnimations().forEach((animation) => animation.cancel());
      calendarGrid.animate(keyframes, { duration: 350, easing: "ease-out" });
    }
  }

  function goToToday() {
    openDay(formatKey(today));
  }

  function handleCalendarTouchStart(event) {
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
    calendarTouchStart = { x: touch.clientX, y: touch.clientY };
  }

  function calendarPinchDistance(touches) {
    return Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
  }

  function handleCalendarTouchMove(event) {
    if (event.touches.length !== 2 || !calendarTouchStart?.initialDistance) return;
    if (event.cancelable) event.preventDefault();
    calendarTouchStart.distance = calendarPinchDistance(event.touches);
  }

  function handleCalendarTouchEnd(event) {
    if (!calendarTouchStart) return;
    const start = calendarTouchStart;
    calendarTouchStart = null;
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
    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) <= Math.abs(deltaY)) return;
    if (event.cancelable) event.preventDefault();
    changeCalendarPeriod(deltaX < 0 ? 1 : -1);
  }

  function openDay(key, { render = true } = {}) {
    captureActiveNotesDraft();
    dayNotes.blur();
    closeTaskEditor();
    selectedKey = key;
    calendarAnchor = dayForKey(key).date;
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
    const name = state.profileName || (currentSession ? accountDisplayName(currentSession.user) : "Пользователь");
    profileTitle.textContent = "Настройки";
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
    const selectedTheme = theme === "knight" ? "dark" : ["dark", "system"].includes(theme) ? theme : "light";
    const dark = selectedTheme === "dark" || (selectedTheme === "system" && systemTheme.matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    themeColor.setAttribute("content", dark ? "#101012" : "#f6f7fa");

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
    const selected = Array.from(accentChoices).some((button) => button.dataset.accentChoice === accent)
      ? accent : "blue";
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
    selectedWeekday.textContent = weekdayNames[sourceDay.date.getDay()];
    selectedDayNumber.textContent = sourceDay.date.getDate();
    const year = sourceDay.date.getFullYear() !== today.getFullYear() ? ` ${sourceDay.date.getFullYear()}` : "";
    selectedDate.textContent = `${formatDate(sourceDay.date)}${year}, ${weekdayNames[sourceDay.date.getDay()].toLocaleLowerCase("ru")}`;
    selectedCalendarName.textContent = activeCalendar().name;
    loadPill.textContent = status.label;
    loadPill.className = `load-pill ${status.kind}`;
    dayFocus.textContent = day.focus;
    editDayButton.textContent = isEditingDay ? "Готово" : "Изменить";
    dayFocus.contentEditable = isEditingDay ? "true" : "false";
    dayFocus.classList.toggle("is-editable", isEditingDay);
    dayFocus.setAttribute("aria-label", isEditingDay ? "Изменить фокус дня" : "Фокус дня");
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
    if (rest) {
      const count = organizer.periodKeys(rest.start, rest.end).length;
      const dayNumber = organizer.periodKeys(rest.start, selectedKey).length;
      document.querySelector("#restDayIndex").textContent = `День ${dayNumber} из ${count}`;
      document.querySelector("#manageRestButton").onclick = () => manageRest(rest);
    }

    const rows = agendaRows(selectedKey);
    if (!rows.length && !rest) {
      const empty = document.createElement("p");
      empty.className = "schedule-empty";
      empty.textContent = "На этот день задач нет";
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
        <span class="schedule-time">${start ? `<time>${start}</time>` : "Без времени"}${end ? `<time>${end}</time>` : ""}</span>
        <button class="task-content-button" type="button" aria-label="Изменить задачу ${escapeAttribute(task.title)}">
          <span class="task-title-line">
            <span class="task-title">${escapeHtml(task.title)}</span>
            <span class="task-type-badge">${escapeHtml(type.name)}</span>
          </span>
          ${task.challenge ? '<span class="task-challenge-tag">Преодоление</span>' : ""}
          <span class="task-meta">${escapeHtml(task.meta)}</span>
        </button>
        <button class="check-button" type="button" aria-pressed="${done}" aria-label="${done ? "Снять отметку" : "Выполнить задачу"}: ${escapeAttribute(task.title)}"></button>
      `;
      row.querySelector(".check-button").addEventListener("click", () => {
        haptic();
        const ownerEntry = ensureEntry(sourceDay.key, calendarId);
        ownerEntry.tasks[task.id] = !done;
        ownerEntry.updatedAt = new Date().toISOString();
        recordHabitFromTask(task, sourceDay.key, !done, calendarId);
        saveState();
        renderCalendar();
        renderStats();
      });
      row.querySelector(".task-content-button").addEventListener("click", () => openTaskEditor(task.id, calendarId));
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
    const record = state.habitMarksV2[`${habit.id}:${key}`];
    if (record) return record.value;
    return rows.some(({ task, calendarId, done }) => done && legacyHabitId(calendarId, task) === habit.id) ? 1 : 0;
  }

  function autoHabitTask(habit, key, rule) {
    return { id: `habit:${habit.id}:${key}`, habitId: habit.id, title: habit.name,
      type: "habit", meta: "", startTime: "", endTime: "", automaticHabit: true };
  }

  function agendaRows(key, { includeRestHidden = false } = {}) {
    const rows = storedAgendaRows(key);
    const habits = allHabits();
    const present = new Set(rows.map(({ calendarId, task }) => legacyHabitId(calendarId, task)));
    for (const habit of habits) {
      const rule = organizer.habitRule(habit, key);
      if (habit.archivedAt && key >= habit.archivedAt) continue;
      if (rule?.mode !== "auto" || !organizer.autoDue(rule, key) || present.has(habit.id)) continue;
      const task = autoHabitTask(habit, key, rule);
      if (state.habitMarksV2[`${habit.id}:${key}`]?.skipSchedule) continue;
      rows.push({ id: task.id, task, calendarId: "tasks", done: false });
    }
    const rest = includeRestHidden ? null : restFor(key);
    return rows.filter(({ task, calendarId }) => !rest || legacyHabitId(calendarId, task)
      || (task.createdAt && task.createdAt >= rest.updatedAt)).map((row) => {
      const id = legacyHabitId(row.calendarId, row.task);
      const habit = id && habits.find((item) => item.id === id);
      if (!habit) return row;
      const rule = organizer.habitRule(habit, key);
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
    if (habit) setHabitValue(id, key, done ? organizer.habitRule(habit, key)?.amount || 1 : 0);
  }

  function disciplineStreak() {
    let count = 0;
    const current = formatKey(today);
    const lower = earliestOrganizerDate();
    for (let key = current; key >= lower; key = organizer.shift(key, -1)) {
      const rows = agendaRows(key);
      const rest = restFor(key);
      if (rest) {
        const required = allHabits().filter((habit) =>
          (!habit.archivedAt || key < habit.archivedAt) && organizer.due(organizer.habitRule(habit, key), key));
        if (!required.length) continue;
        if (required.every((habit) => habitValue(habit, key) >= organizer.habitRule(habit, key).amount)) count++;
        else if (key !== current) break;
      } else if (rows.length && rows.every((row) => row.done)) {
        count++;
      } else if (key !== current) break;
    }
    return count;
  }

  function earliestOrganizerDate() {
    const keys = [formatKey(today)];
    if (state.useStarterTemplate) keys.push(formatKey(planStartDate));
    for (const calendar of calendars()) {
      const store = calendarStore(calendar.id);
      keys.push(...Object.keys(store.dayPlans), ...Object.keys(store.entries));
    }
    keys.push(...allHabits().flatMap((habit) => habit.versions.map((rule) => rule.from)));
    keys.push(...Object.values(state.restV2).filter((item) => !item.cancelled).map((item) => item.start));
    return keys.filter(isDateKey).sort()[0];
  }

  function showOrganizerPage(page) {
    organizerPage = page;
    planningSpace.hidden = page !== "calendar";
    habitSpace.hidden = page !== "habits";
    analyticsSpace.hidden = page !== "analytics";
    document.querySelectorAll("[data-organizer-page]").forEach((button) => {
      if (button.dataset.organizerPage === page) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    if (page === "habits") renderHabits();
    if (page === "analytics") renderAnalytics();
    if (page === "calendar") renderCalendar();
  }

  function bindOrganizerRail() {
    const handle = document.querySelector("#organizerRailHandle");
    const layout = handle.closest(".organizer-layout");
    const nav = handle.closest(".organizer-nav");
    let start = null;
    const width = (value) => {
      layout.style.setProperty("--rail-width", `${value}px`);
      handle.setAttribute("aria-valuenow", String(value));
    };
    const finish = (value) => {
      layout.classList.remove("rail-dragging");
      width(value < 45 ? 10 : 90);
      nav.querySelectorAll("button").forEach((button) => { button.inert = value < 45; });
      start = null;
    };
    handle.setAttribute("aria-valuemin", "10");
    handle.setAttribute("aria-valuemax", "90");
    width(90);
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      start = { x: event.clientX, width: nav.getBoundingClientRect().width };
      handle.setPointerCapture(event.pointerId);
      layout.classList.add("rail-dragging");
    });
    const update = (event) => Math.min(90, Math.max(10, start.width + event.clientX - start.x));
    handle.addEventListener("pointermove", (event) => { if (start) width(update(event)); });
    handle.addEventListener("pointerup", (event) => { if (start) finish(update(event)); });
    handle.addEventListener("pointercancel", () => { if (start) finish(start.width); });
    handle.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Enter"].includes(event.key)) return;
      event.preventDefault();
      finish(event.key === "ArrowRight" || (event.key === "Enter" && handle.getAttribute("aria-valuenow") === "10") ? 90 : 10);
    });
    window.matchMedia("(max-width: 760px)").addEventListener("change", (event) => { if (event.matches) finish(90); });
  }

  function showOrganizerDialog(title, body) {
    organizerDialog.innerHTML = `<form method="dialog" class="organizer-dialog-head">
      <h2>${escapeHtml(title)}</h2><button class="icon-button" aria-label="Закрыть">×</button></form>${body}`;
    if (!organizerDialog.open) organizerDialog.showModal();
  }

  function renderHabits() {
    const habits = allHabits();
    const habit = habits.find(({ id }) => id === openedHabitId);
    if (habit) {
      renderHabitHistory(habit);
      return;
    }
    habitSpace.innerHTML = `<header class="organizer-section-head"><h2>Привычки</h2>
      <button class="primary-button compact-button" type="button" data-new-habit>Добавить привычку</button></header>
      <div class="habit-cards"></div>`;
    habitSpace.querySelector("[data-new-habit]").onclick = () => openHabitSettings(null);
    const cards = habitSpace.querySelector(".habit-cards");
    const visible = habits.filter((item) => !item.archivedAt);
    if (!visible.length) cards.textContent = "Пока нет привычек";
    for (const item of visible) {
      const card = document.createElement("article");
      card.className = "organizer-habit-card";
      card.innerHTML = `<button class="habit-open" type="button">${escapeHtml(item.name)}</button>
        <button class="icon-button habit-info" type="button" aria-label="Настроить привычку ${escapeAttribute(item.name)}">ⓘ</button>`;
      card.querySelector(".habit-open").onclick = () => {
        openedHabitId = item.id;
        habitHistoryDate = formatKey(today);
        renderHabits();
      };
      card.querySelector(".habit-info").onclick = () => openHabitSettings(item);
      cards.appendChild(card);
    }
  }

  function renderHabitHistory(habit) {
    const keys = analyticsKeys(habitHistoryScale, habitHistoryDate);
    const current = formatKey(today);
    const history = organizer.habitTotals(habit, keys, (item, key) => habitValue(item, key), keys.length);
    const week = analyticsKeys("week", current);
    const weekTotals = organizer.habitTotals(habit, week, (item, key) => habitValue(item, key), 7);
    habitSpace.innerHTML = `<header class="organizer-section-head"><button class="secondary-button compact-button" data-habits-back>‹ Все привычки</button>
      <button class="icon-button" data-habit-settings aria-label="Настроить привычку">ⓘ</button></header>
      <h2>${escapeHtml(habit.name)}</h2>
      <div class="habit-metrics"><span>Выполнено за период <strong>${history.actual}</strong></span>
      <span>За неделю <strong>${weekTotals.actual}/${weekTotals.target || "—"}</strong></span></div>
      <div class="organizer-period-controls">
        <button class="icon-button" data-habit-prev aria-label="Предыдущий период">‹</button>
        <label><span class="sr-only">Масштаб истории</span><select data-habit-scale>
          <option value="week">Неделя</option><option value="month">Месяц</option><option value="year">Год</option>
        </select></label>
        <button class="icon-button" data-habit-next aria-label="Следующий период">›</button>
      </div>
      <p>${formatDate(dayForKey(keys[0]).date)} – ${formatDate(dayForKey(keys.at(-1)).date)} ${keys.at(-1).slice(0, 4)}</p>
      <div class="habit-history-grid"></div>`;
    habitSpace.querySelector("[data-habits-back]").onclick = () => { openedHabitId = null; renderHabits(); };
    habitSpace.querySelector("[data-habit-settings]").onclick = () => openHabitSettings(habit);
    const scale = habitSpace.querySelector("[data-habit-scale]");
    scale.value = habitHistoryScale;
    scale.onchange = () => { habitHistoryScale = scale.value; renderHabits(); };
    habitSpace.querySelector("[data-habit-prev]").onclick = () => stepHabitHistory(-1);
    habitSpace.querySelector("[data-habit-next]").onclick = () => stepHabitHistory(1);
    const grid = habitSpace.querySelector(".habit-history-grid");
    for (const key of keys) {
      const rule = organizer.habitRule(habit, key);
      const button = document.createElement("button");
      const value = habitValue(habit, key);
      button.type = "button";
      button.textContent = habitHistoryScale === "year" ? key.slice(5).replace("-", "/") : Number(key.slice(-2));
      button.setAttribute("aria-label", `${key}: ${value}`);
      button.setAttribute("aria-pressed", String(Boolean(rule && value >= rule.amount)));
      button.disabled = !rule || (habit.archivedAt && key >= habit.archivedAt);
      button.onclick = () => openHabitMark(habit, key, rule, value);
      grid.appendChild(button);
    }
  }

  function stepHabitHistory(offset) {
    const date = dayForKey(habitHistoryDate).date;
    habitHistoryDate = habitHistoryScale === "week" ? organizer.shift(habitHistoryDate, offset * 7)
      : formatKey(new Date(date.getFullYear(), date.getMonth() + offset * (habitHistoryScale === "year" ? 12 : 1), 1));
    renderHabits();
  }

  function openHabitMark(habit, key, rule, value) {
    const linked = storedAgendaRows(key).some(({ task, calendarId }) => legacyHabitId(calendarId, task) === habit.id);
    const manual = rule.mode === "manual" && !linked;
    const save = (amount) => {
      haptic();
      setHabitValue(habit.id, key, amount);
      for (const { task, calendarId } of storedAgendaRows(key)) {
        if (legacyHabitId(calendarId, task) !== habit.id) continue;
        const entry = ensureEntry(key, calendarId);
        entry.tasks[task.id] = amount >= rule.amount;
        entry.updatedAt = new Date().toISOString();
      }
      saveState();
      renderHabits();
      renderStats();
    };
    if (rule.unit === "fact" && !manual) {
      save(value ? 0 : 1);
      return;
    }
    showOrganizerDialog(habit.name, `<form class="organizer-form" data-habit-mark>
      <label>${rule.unit === "minutes" ? "Минуты" : rule.unit === "count" ? "Количество" : "Выполнено"}
      <input name="amount" type="number" min="0" max="${rule.unit === "fact" ? 1 : 10000}" value="${value}" required></label>
      <div class="organizer-form-actions"><button class="primary-button">Сохранить</button>
      ${manual ? '<button class="secondary-button" type="button" data-schedule-habit>Добавить в расписание</button>' : ""}</div></form>`);
    const form = organizerDialog.querySelector("[data-habit-mark]");
    form.onsubmit = (event) => {
      event.preventDefault();
      save(Number(new FormData(form).get("amount")));
      organizerDialog.close();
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

  function openHabitSettings(habit) {
    const current = formatKey(today);
    const rule = habit ? organizer.habitRule(habit, current) || habit.versions.at(-1) : {};
    showOrganizerDialog(habit ? "Настроить привычку" : "Новая привычка", `<form class="organizer-form" data-habit-form>
      <label>Название<input name="title" maxlength="80" required></label>
      <label>Повторение<select name="frequency"><option value="daily">Ежедневно</option>
        <option value="weekly">Несколько раз в неделю</option><option value="weekdays">Дни недели</option>
        <option value="monthly">Несколько раз в месяц</option><option value="interval">Каждые N дней</option></select></label>
      <label data-habit-every>Периодичность<input name="every" type="number" min="1" max="366" value="1" required></label>
      <fieldset data-habit-weekdays><legend>Дни недели</legend>${["Пн","Вт","Ср","Чт","Пт","Сб","Вс"]
        .map((label, index) => `<label class="inline-choice"><input type="checkbox" name="weekday" value="${index}">${label}</label>`).join("")}</fieldset>
      <label>Измерение<select name="unit"><option value="fact">Факт выполнения</option>
        <option value="minutes">Продолжительность в минутах</option><option value="count">Количество</option></select></label>
      <label data-habit-amount>Норма<input name="amount" type="number" min="1" max="10000" value="1" required></label>
      <label>Расписание<select name="mode"><option value="private">Только в привычках</option>
        <option value="manual">Добавлять вручную</option><option value="auto">Добавлять автоматически</option></select></label>
      <p role="alert" data-habit-error hidden></p>
      <div class="organizer-form-actions"><button class="primary-button">Сохранить</button>
      ${habit && !habit.archivedAt ? '<button class="secondary-button" type="button" data-archive-habit>В архив</button>' : ""}</div></form>`);
    const form = organizerDialog.querySelector("[data-habit-form]");
    const field = (name) => form.elements.namedItem(name);
    field("title").value = habit?.name || "";
    field("frequency").value = rule.frequency || "daily";
    field("every").value = rule.every || 1;
    field("unit").value = rule.unit || "fact";
    field("amount").value = rule.amount || 1;
    field("mode").value = rule.mode || "private";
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
      if (!name || (frequency === "weekdays" && !days.length) ||
        (frequency === "weekly" && every > 7) || (frequency === "monthly" && every > 31)) {
        const error = form.querySelector("[data-habit-error]");
        error.hidden = false;
        error.textContent = "Проверь название, дни недели и периодичность.";
        return;
      }
      const versions = (habit?.versions || []).filter((item) => item.from < current);
      versions.push({ from: current, frequency, days, every, unit: data.get("unit"),
        amount: data.get("unit") === "fact" ? 1 : Number(data.get("amount")), mode: data.get("mode") });
      const id = habit?.id || crypto.randomUUID();
      state.habitsV2[id] = { ...habit, id, name, versions, updatedAt: new Date().toISOString() };
      saveState();
      organizerDialog.close();
      renderHabits();
      renderStats();
    };
    const archive = form.querySelector("[data-archive-habit]");
    if (archive) archive.onclick = () => {
      state.habitsV2[habit.id] = { ...habit, archivedAt: current, updatedAt: new Date().toISOString() };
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
    const current = formatKey(today);
    const elapsed = keys.filter((key) => key <= current);
    const rowsCache = new Map();
    const rowsFor = (key) => {
      if (!rowsCache.has(key)) rowsCache.set(key, agendaRows(key, { includeRestHidden: true }));
      return rowsCache.get(key);
    };
    const habits = allHabits();
    const getHabits = (dates) => habits.map((habit) => ({
      name: habit.name, ...organizer.habitTotals(habit,
        dates.filter((key) => !habit.archivedAt || key < habit.archivedAt),
        (item, key) => habitValue(item, key, rowsFor(key)), dates.length)
    })).filter((item) => item.target > 0);
    const averageHabits = (items) => items.length ? items.reduce((sum, item) => sum + item.score, 0) / items.length : null;
    const baseFor = (dayKeys) => {
      const rows = dayKeys.filter((key) => !restFor(key)).flatMap(rowsFor);
      const challenge = rows.filter(({ task }) => task.challenge);
      const done = rows.filter((row) => row.done).length;
      return { values: [organizer.ratio(done, rows.length),
        organizer.ratio(challenge.filter((row) => row.done).length, challenge.length),
        averageHabits(getHabits(dayKeys))], done, total: rows.length };
    };
    const base = baseFor(elapsed);
    const stabilityKeys = keys.length === 1 && elapsed.length
      ? organizer.periodKeys(organizer.shift(elapsed[0], -6), elapsed[0]) : elapsed;
    const daily = (key) => key > current || restFor(key) ? null : organizer.weighted(baseFor([key]).values);
    const series = keys.map(daily);
    const periods = new Set(elapsed.map((key) => restFor(key)?.id).filter(Boolean));
    const restDays = elapsed.filter((key) => restFor(key)).length;
    return { ...base, habits: getHabits(elapsed), series,
      kpi: elapsed.length === 1 && restFor(elapsed[0]) ? null
        : organizer.weighted([...base.values, organizer.stability(stabilityKeys.map(daily))]),
      time: organizer.timeDistribution(keys, rowsFor, scheduleInterval),
      restDays, elapsed: elapsed.length, restPeriods: periods.size };
  }

  function renderAnalytics() {
    const periods = [["day","День"],["week","Неделя"],["month","Месяц"],["quarter","Квартал"],["year","Год"],["all","Всё"],["custom","Период"]];
    analyticsSpace.innerHTML = `<header class="organizer-section-head"><h2>Аналитика</h2>
      <button class="secondary-button compact-button" data-compare>Сравнить</button></header>
      <div class="analytics-periods">${periods.map(([id,label]) => `<button type="button" class="secondary-button compact-button"
        data-analytics-period="${id}" aria-pressed="${id === analyticsPeriod}">${label}</button>`).join("")}</div>
      <div class="analytics-output"></div>`;
    analyticsSpace.querySelectorAll("[data-analytics-period]").forEach((button) => {
      button.onclick = () => {
        const period = button.dataset.analyticsPeriod;
        if (period === "custom") openRangeDialog("Период аналитики", analyticsStart, analyticsEnd, (start, end) => {
          analyticsStart = start; analyticsEnd = end; analyticsPeriod = period; renderAnalytics();
        });
        else { analyticsPeriod = period; renderAnalytics(); }
      };
    });
    analyticsSpace.querySelector("[data-compare]").onclick = () => openRangeDialog("Период для сравнения", compareStart, compareEnd, (start, end) => {
      compareStart = start; compareEnd = end; renderAnalytics();
    });
    const output = analyticsSpace.querySelector(".analytics-output");
    const keys = analyticsKeys(analyticsPeriod);
    if (!keys.length) { output.textContent = "Нет выбранных дат"; return; }
    const main = periodAnalysis(keys);
    const comparison = validOrganizerRange(compareStart, compareEnd)
      ? periodAnalysis(organizer.periodKeys(compareStart, compareEnd)) : null;
    const decimal = (n) => Number.isFinite(n) ? new Intl.NumberFormat("ru", { maximumFractionDigits: 1 }).format(n) : "—";
    const percentage = (n) => Number.isFinite(n) ? `${decimal(n)}%` : "—";
    const relative = comparison && main.kpi !== null && comparison.kpi > 0
      ? (main.kpi - comparison.kpi) / comparison.kpi * 100 : null;
    const block = (title, first, second = "") => `<section class="analytics-block"><h3>${title}</h3>
      <div class="analytics-comparison ${comparison ? "is-comparing" : ""}"><div>${first}</div>
      ${comparison ? `<div>${second}</div>` : ""}</div></section>`;
    const time = (data) => `<ul>${data.time.map(({ type, minutes }) =>
      `<li>${escapeHtml(type ? taskTypeById(type).name : "Прочее")} <strong>${decimal(minutes / 60)} ч</strong></li>`).join("")}</ul>`;
    const schedule = (data) => `<strong class="metric">${percentage(data.values[0])}</strong><p>${data.done} из ${data.total} выполнено</p>`;
    const habits = (data) => data.habits.length ? `<ul>${data.habits.map((habit) =>
      `<li>${escapeHtml(habit.name)} <strong>${habit.actual}/${habit.target}</strong></li>`).join("")}</ul>` : "<p>Нет данных</p>";
    const rest = (data) => `<ul><li>Дни отдыха <strong>${data.restDays}</strong></li>
      <li>Обычные дни <strong>${data.elapsed - data.restDays}</strong></li>
      <li>Доля отдыха <strong>${percentage(organizer.ratio(data.restDays, data.elapsed))}</strong></li>
      <li>Периодов отдыха <strong>${data.restPeriods}</strong></li></ul>`;
    output.innerHTML = `<div class="analytics-dates"><span>${keys[0]} — ${keys.at(-1)}</span>
      ${comparison ? `<span>${compareStart} — ${compareEnd} <button type="button" class="icon-button" data-clear-comparison aria-label="Убрать сравнение">×</button></span>` : ""}</div>
      ${block("Личная эффективность", `<strong class="metric">${percentage(main.kpi)}</strong>
        ${comparison ? ` <span class="kpi-delta" data-direction="${Math.sign(relative || 0)}">${relative === null ? "—" : (relative > 0 ? "+" : "") + percentage(relative)}</span>` : ""}
        ${performanceChart(main.series)}`, comparison ? `<strong class="metric">${percentage(comparison.kpi)}</strong>${performanceChart(comparison.series)}` : "")}
      ${block("Распределение времени", time(main), comparison ? time(comparison) : "")}
      ${block("Выполнение расписания", schedule(main), comparison ? schedule(comparison) : "")}
      ${block("Общий план привычек", habits(main), comparison ? habits(comparison) : "")}
      ${block("Отдых", rest(main), comparison ? rest(comparison) : "")}`;
    output.querySelectorAll(".analytics-chart").forEach((chart, index) => {
      const series = index === 0 ? main.series : comparison.series;
      const dates = index === 0 ? keys : organizer.periodKeys(compareStart, compareEnd);
      chart.onpointermove = (event) => {
        const box = chart.getBoundingClientRect();
        const point = Math.max(0, Math.min(series.length - 1, Math.round((event.clientX - box.left) / box.width * (series.length - 1))));
        chart.nextElementSibling.textContent = `${dates[point]} · ${percentage(series[point])}`;
      };
    });
    const clear = output.querySelector("[data-clear-comparison]");
    if (clear) clear.onclick = () => { compareStart = ""; compareEnd = ""; renderAnalytics(); };
  }

  function performanceChart(series) {
    if (!series.some(Number.isFinite)) return "<p>Нет данных</p>";
    let path = "";
    let previous = false;
    const points = [];
    series.forEach((value, index) => {
      if (!Number.isFinite(value)) { previous = false; return; }
      const x = series.length === 1 ? 300 : index / (series.length - 1) * 600;
      const y = 110 - value;
      path += `${previous ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
      points.push({ x, y });
      previous = true;
    });
    const text = `<svg class="analytics-chart" viewBox="0 0 600 120" role="img" aria-label="Динамика личной эффективности">
      <path d="M0 10H600M0 60H600M0 110H600" class="chart-grid-line"/>
      <path pathLength="1" d="${path}" class="chart-performance-line"/>
      ${points.length <= 31 ? points.map(({ x, y }) => `<circle cx="${x}" cy="${y}" r="2.5"/>`).join("") : ""}</svg>`;
    return text + '<p class="chart-readout" aria-live="polite"></p>';
  }

  function openRangeDialog(title, start, end, onSave) {
    showOrganizerDialog(title, `<form class="organizer-form" data-range-form>
      <label>Начало<input type="date" name="start" required></label>
      <label>Окончание<input type="date" name="end" required></label>
      <p role="alert" data-range-error hidden>Выбери корректный диапазон до 10 лет.</p>
      <button class="primary-button">Сохранить</button></form>`);
    const form = organizerDialog.querySelector("[data-range-form]");
    form.elements.start.value = start || selectedKey;
    form.elements.end.value = end || selectedKey;
    form.onsubmit = (event) => {
      event.preventDefault();
      const { start, end } = form.elements;
      if (!validOrganizerRange(start.value, end.value)) { form.querySelector("[data-range-error]").hidden = false; return; }
      organizerDialog.close();
      onSave(start.value, end.value);
    };
  }

  function openDateActions(key) {
    if (organizerDialog.open) return;
    haptic();
    const rest = restFor(key);
    showOrganizerDialog(formatDate(dayForKey(key).date), `<div class="organizer-form">
      <button type="button" class="secondary-button" data-date-period>Выбрать период</button>
      <button type="button" class="secondary-button" data-date-compare>Сравнить даты или периоды</button>
      <button type="button" class="secondary-button" data-date-rest>${rest ? "Управление отдыхом" : "Запланировать отдых"}</button></div>`);
    organizerDialog.querySelector("[data-date-period]").onclick = () => openRangeDialog("Период", key, key, (start, end) => {
      analyticsStart = start; analyticsEnd = end; analyticsPeriod = "custom"; showOrganizerPage("analytics");
    });
    organizerDialog.querySelector("[data-date-compare]").onclick = () => openRangeDialog("Период для сравнения", key, key, (start, end) => {
      analyticsStart = key; analyticsEnd = key; analyticsPeriod = "custom";
      compareStart = start; compareEnd = end; showOrganizerPage("analytics");
    });
    organizerDialog.querySelector("[data-date-rest]").onclick = () => rest ? manageRest(rest) : planRest(key);
  }

  function planRest(key) {
    openRangeDialog("Запланировать отдых", key, key, (start, end) => {
      if (Object.values(state.restV2).some((item) => !item.cancelled && item.start <= end && start <= item.end)) {
        showOrganizerDialog("Период пересекается с другим отдыхом", "");
        return;
      }
      const id = crypto.randomUUID();
      state.restV2[id] = { id, start, end, updatedAt: new Date().toISOString() };
      saveState(); renderCalendar(); renderStats();
    });
  }

  function manageRest(rest) {
    showOrganizerDialog("Управление отдыхом", `<div class="organizer-form">
      <p>${rest.start} — ${rest.end}</p><button class="danger-button" type="button" data-cancel-rest>Отменить отдых</button></div>`);
    organizerDialog.querySelector("[data-cancel-rest]").onclick = () => {
      state.restV2[rest.id] = { ...rest, cancelled: true, updatedAt: new Date().toISOString() };
      saveState(); organizerDialog.close(); renderCalendar(); renderStats();
    };
  }

  function openOrganizerSearch() {
    organizerSearch.innerHTML = `<form method="dialog" class="organizer-dialog-head"><h2>Поиск</h2>
      <button class="icon-button" aria-label="Закрыть">×</button></form>
      <input class="organizer-search-input" type="search" aria-label="Поиск" placeholder="Поиск" autofocus>
      <div class="organizer-search-results"></div>`;
    organizerSearch.showModal();
    const input = organizerSearch.querySelector("input");
    input.oninput = () => {
      const query = input.value.trim().toLocaleLowerCase("ru");
      const results = organizerSearch.querySelector(".organizer-search-results");
      results.replaceChildren();
      if (!query) return;
      const keys = new Set();
      for (const { id } of calendars()) {
        const store = calendarStore(id);
        for (const key of [...Object.keys(store.dayPlans), ...Object.keys(store.entries)]) if (isDateKey(key)) keys.add(key);
      }
      if (state.useStarterTemplate) for (const { key } of plannedDays) keys.add(key);
      const matches = (text) => text.toLocaleLowerCase("ru").includes(query);
      const add = (title, detail, action) => {
        const button = document.createElement("button");
        button.type = "button";
        button.innerHTML = `<strong>${escapeHtml(title)}</strong><small>${escapeHtml(detail)}</small>`;
        button.onclick = () => { organizerSearch.close(); action(); };
        results.appendChild(button);
      };
      for (const key of Array.from(keys).sort().reverse()) {
        for (const { task } of agendaRows(key, { includeRestHidden: true })) {
          const type = taskTypeById(task.type).name;
          if (matches(`${task.title} ${task.meta || ""} ${type}`)) {
            add(task.title, `${key} · ${type}`, () => { openDay(key); showOrganizerPage("calendar"); });
          }
          if (results.childElementCount >= 100) break;
        }
        if (results.childElementCount >= 100) break;
      }
      for (const habit of allHabits().filter((item) => matches(item.name))) {
        add(habit.name, habit.archivedAt ? "Привычка в архиве" : "Привычка", () => {
          openedHabitId = habit.id; habitHistoryDate = formatKey(today); showOrganizerPage("habits");
        });
      }
      if (!results.childElementCount) results.textContent = "Ничего не найдено";
    };
  }

  function haptic() {
    if (state.haptics !== false) navigator.vibrate?.(12);
  }

  function showOrganizerSettingsStatus(message) {
    const status = document.querySelector("#organizerSettingsStatus");
    status.textContent = message;
    status.hidden = false;
  }

  function lockOrganizerScreen() {
    screenLocked = true;
    if (organizerDialog.open) organizerDialog.close();
    if (organizerSearch.open) organizerSearch.close();
    closeTaskEditor();
    if (activeModal === "profile") closeProfileModal();
    setAuthenticatedUi(false);
    setAuthStatus("Crest заблокирован. Войди снова, чтобы продолжить.");
  }

  function unlockOrganizerScreen(session) {
    screenLocked = false;
    sessionStorage.setItem(`crest-user-${session.user.id}:unlocked`, "1");
  }

  async function organizerRpc(name, args) {
    if (!currentSession || screenLocked) throw new Error("Sign in required");
    const { data, error } = await authClient.rpc(name, args);
    if (error) throw error;
    return data;
  }

  async function openOrganizerDevices() {
    showOrganizerDialog("Устройства", '<div class="organizer-form" data-device-list>Загрузка…</div>');
    const list = organizerDialog.querySelector("[data-device-list]");
    try {
      const devices = await organizerRpc("crest_list_devices");
      list.replaceChildren();
      for (const device of devices) {
        const row = document.createElement("form");
        row.className = "organizer-form";
        const agent = device.browser || "";
        const browser = /Edg\//.test(agent) ? "Edge" : /Firefox\//.test(agent) ? "Firefox"
          : /Chrome\//.test(agent) ? "Chrome" : /Safari\//.test(agent) ? "Safari" : "Браузер";
        const os = /iPhone|iPad/.test(agent) ? "iOS" : /Android/.test(agent) ? "Android"
          : /Windows/.test(agent) ? "Windows" : /Macintosh/.test(agent) ? "macOS" : /Linux/.test(agent) ? "Linux" : "";
        row.innerHTML = `<label>${escapeHtml([browser, os, device.current_device ? "Это устройство" : ""].filter(Boolean).join(" · "))}
          <input name="name" maxlength="80" required></label>
          <small>${escapeHtml(new Date(device.last_active).toLocaleString("ru"))}</small>
          <div class="organizer-form-actions"><button class="secondary-button compact-button">Переименовать</button>
          ${device.current_device ? "" : '<button type="button" class="danger-button" data-revoke-device>Завершить сеанс</button>'}</div>`;
        row.elements.name.value = device.label || [browser, os].filter(Boolean).join(" · ");
        row.onsubmit = async (event) => {
          event.preventDefault();
          try {
            if (!await organizerRpc("crest_rename_device", { p_session: device.id, p_label: row.elements.name.value })) throw new Error();
            await openOrganizerDevices();
          } catch { showOrganizerDialog("Устройство", "<p>Не удалось сохранить название.</p>"); }
        };
        const revoke = row.querySelector("[data-revoke-device]");
        if (revoke) revoke.onclick = async () => {
          if (!window.confirm("Завершить этот сеанс Crest?")) return;
          try {
            await organizerRpc("crest_revoke_device", { p_session: device.id });
            await openOrganizerDevices();
          } catch { showOrganizerDialog("Устройство", "<p>Не удалось завершить сеанс.</p>"); }
        };
        list.appendChild(row);
      }
      if (!devices.length) list.textContent = "Нет активных сеансов";
    } catch { list.textContent = "Список устройств недоступен."; }
  }

  async function openOrganizerAgents() {
    showOrganizerDialog("Интеграции", `<form class="organizer-form" data-agent-form>
      <label>Имя агента<input name="name" maxlength="80" required></label>
      <label>Режим<select name="mode"><option value="observe">Наблюдатель</option>
        <option value="confirm">С подтверждением</option><option value="auto">Автономный</option></select></label>
      <fieldset><legend>Разрешения</legend>
      ${[["schedule.read","Читать расписание"],["analytics.read","Читать аналитику"],["task.create","Создавать задачи"],
        ["task.edit","Редактировать задачи"],["task.move","Переносить задачи"],["task.delete","Удалять задачи"],
        ["task.complete","Отмечать выполнение"],["habit.manage","Управлять привычками"],["rest.manage","Управлять отдыхом"]]
        .map(([value,label]) => `<label class="inline-choice"><input type="checkbox" name="scope" value="${value}">${label}</label>`).join("")}</fieldset>
      <button class="primary-button">Создать доступ</button>
      <p data-agent-status role="status" hidden></p>
      <label data-created-key hidden>Ключ доступа<input readonly></label></form>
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
        button.textContent = "Отозвать";
        button.onclick = async () => {
          if (!window.confirm("Отозвать доступ этого агента?")) return;
          try { await organizerRpc("crest_revoke_agent", { p_id: agent.id }); await refresh(); }
          catch { status("Не удалось отозвать доступ."); }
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
        if (proposal.status === "pending") for (const [approve, text] of [[true, "Одобрить"], [false, "Отклонить"]]) {
          const button = document.createElement("button");
          button.className = "secondary-button compact-button";
          button.textContent = text;
          button.onclick = async () => {
            try { await organizerRpc("crest_review_proposal", { p_id: proposal.id, p_approve: approve }); await refresh(); }
            catch { status("Не удалось сохранить решение."); }
          };
          row.appendChild(button);
        }
        list.appendChild(row);
      }
      if (data.log.length) {
        const details = document.createElement("details");
        const summary = document.createElement("summary");
        summary.textContent = "Журнал действий";
        details.appendChild(summary);
        for (const item of data.log) {
          const line = document.createElement("p");
          line.textContent = `${new Date(item.created_at).toLocaleString("ru")} · ${item.name} · ${item.action} · ${item.outcome}`;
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
      if (!scope.length) { status("Выбери хотя бы одно разрешение."); return; }
      try {
        const secret = await organizerRpc("crest_create_agent",
          { p_name: data.get("name"), p_mode: mode, p_scopes: scope });
        const field = form.querySelector("[data-created-key]");
        field.hidden = false;
        field.querySelector("input").value = secret;
        status("Ключ показан один раз.");
        await refresh();
      } catch { status("Не удалось создать доступ."); }
    };
    try { await refresh(); }
    catch { status("Интеграции недоступны."); }
  }

  function organizerBackupPayload() {
    const payload = exportProgressState();
    delete payload.pendingLegacyImport;
    delete payload.recoveryPending;
    return payload;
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

  function makeOrganizerBackup(existing = readOrganizerBackups()) {
    const backup = { format: "crest-progress-v2", at: new Date().toISOString(), payload: organizerBackupPayload() };
    const next = [backup, ...existing].slice(0, 5);
    try { localStorage.setItem(organizerBackupKey(), JSON.stringify(next)); }
    catch { return null; }
    return backup;
  }

  function openOrganizerBackups() {
    showOrganizerDialog("Резервные копии", `<div class="organizer-form">
      <button class="primary-button" type="button" data-backup-create>Скачать копию JSON</button>
      <label>Импорт копии JSON<input type="file" accept=".json,application/json" data-backup-file></label>
      ${currentSession ? '<button class="secondary-button" type="button" data-cloud-backup>Создать облачную копию</button>' : ""}
      <p data-backup-status role="status" hidden></p><div data-backup-list></div><div data-cloud-backup-list></div></div>`);
    const list = organizerDialog.querySelector("[data-backup-list]");
    const status = organizerDialog.querySelector("[data-backup-status]");
    const message = (text) => { status.textContent = text; status.hidden = false; };
    const download = (backup) => downloadOrganizerFile(`crest-${backup.at.slice(0, 10)}.json`,
      JSON.stringify(backup), "application/json");
    const renderList = () => {
      list.replaceChildren();
      readOrganizerBackups().forEach((backup) => {
        const row = document.createElement("div");
        row.className = "organizer-form-actions";
        const title = document.createElement("span");
        title.textContent = new Date(backup.at).toLocaleString("ru");
        const button = document.createElement("button");
        button.className = "secondary-button compact-button";
        button.textContent = "Скачать";
        button.onclick = () => download(backup);
        row.append(title, button);
        list.appendChild(row);
      });
    };
    renderList();
    const restore = async (payload) => {
      if (!validOrganizerBackup(payload)) throw new Error("Invalid backup");
      if (!window.confirm("Восстановить записи из выбранной копии? Текущие записи будут сохранены отдельной копией.")) return;
      if (!makeOrganizerBackup()) { message("Не удалось сохранить копию текущего состояния."); return; }
      if (!localPreview) {
        const cloud = await cloudRequest("pull", getSyncSettings({ silent: true }));
        await organizerRpc("crest_create_backup");
        const saved = await cloudRequest("push", getSyncSettings({ silent: true }), {
          baseRevision: cloud.revision, payload
        });
        applyCloudState(saved.payload, saved.updatedAt, saved.revision);
      } else {
        Object.keys(state).forEach((key) => delete state[key]);
        Object.assign(state, payload);
        migrateState();
        saveState({ skipCloud: true });
      }
      organizerDialog.close();
      closeProfileModal();
      applyTheme(state.theme);
      applyAccent(state.accent);
      showOrganizerPage("calendar");
      renderStats();
    };
    const cloudList = organizerDialog.querySelector("[data-cloud-backup-list]");
    const cloudButton = organizerDialog.querySelector("[data-cloud-backup]");
    const renderCloudList = async () => {
      if (!cloudButton) return;
      try {
        const items = await organizerRpc("crest_list_backups");
        cloudList.replaceChildren();
        for (const backup of items) {
          const row = document.createElement("div");
          row.className = "organizer-form-actions";
          const title = document.createElement("span");
          const names = { daily: "День", weekly: "Неделя", monthly: "Месяц", manual: "Ручная" };
          title.textContent = `${names[backup.kind]} · ${new Date(backup.created_at).toLocaleDateString("ru")}`;
          const button = document.createElement("button");
          button.className = "secondary-button compact-button";
          button.textContent = "Восстановить";
          button.onclick = async () => {
            try { await restore(await organizerRpc("crest_read_backup", { p_id: backup.id })); }
            catch { message("Восстановление не выполнено. Проверь подключение и повтори."); }
          };
          row.append(title, button);
          if (backup.kind === "manual") {
            const remove = document.createElement("button");
            remove.className = "icon-button";
            remove.textContent = "×";
            remove.setAttribute("aria-label", "Удалить ручную копию");
            remove.onclick = async () => {
              if (!window.confirm("Удалить эту ручную резервную копию?")) return;
              try { await organizerRpc("crest_delete_manual_backup", { p_id: backup.id }); await renderCloudList(); }
              catch { message("Не удалось удалить копию."); }
            };
            row.append(remove);
          }
          cloudList.appendChild(row);
        }
      } catch { message("Облачные копии недоступны."); }
    };
    if (cloudButton) {
      cloudButton.onclick = async () => {
        try {
          if (!await pushCloudState()) throw new Error();
          await organizerRpc("crest_create_backup");
          await renderCloudList();
        } catch { message("Не удалось сохранить облачную копию."); }
      };
      void renderCloudList();
    }
    organizerDialog.querySelector("[data-backup-create]").onclick = () => {
      const backup = makeOrganizerBackup();
      if (backup) { download(backup); renderList(); }
      else message("Места для новой локальной копии нет.");
    };
    organizerDialog.querySelector("[data-backup-file]").onchange = async (event) => {
      const file = event.target.files[0];
      if (!file) return;
      try {
        if (file.size > 2_000_000) throw new Error("Too large");
        const { format, payload } = JSON.parse(await file.text());
        if (format !== "crest-progress-v2" || !validOrganizerBackup(payload)) throw new Error("Invalid backup");
        await restore(payload);
      } catch {
        message("Не удалось прочитать совместимую копию Crest.");
      } finally { event.target.value = ""; }
    };
  }

  function validOrganizerBackup(payload) {
    if (!payload || !Array.isArray(payload.calendars) || !payload.calendarData ||
      typeof payload.calendarData !== "object" || Array.isArray(payload.calendarData)) return false;
    const blocked = /^(?:__proto__|constructor|prototype|password|access_token|refresh_token|syncCode|apiKey|notificationEndpoint)$/i;
    const check = (node, depth = 0) => {
      if (depth > 20) return false;
      if (!node || typeof node !== "object") return true;
      return Object.entries(node).every(([key, value]) => !blocked.test(key) && check(value, depth + 1));
    };
    if (!check(payload)) return false;
    return Object.values(payload.calendarData).every((store) => store && typeof store === "object"
      && Object.entries(store.dayPlans || {}).every(([key, plan]) => isDateKey(key) && Array.isArray(plan?.tasks)
        && plan.tasks.every((task) => typeof task?.id === "string" && typeof task.title === "string"))
      && Object.entries(store.entries || {}).every(([key, entry]) => isDateKey(key) && entry?.tasks && typeof entry.tasks === "object"));
  }

  function exportOrganizerCsv() {
    const quote = (value) => {
      const str = String(value ?? "");
      return `"${(/^[=+@\-\t\r\n]/.test(str) ? "'" + str : str).replace(/"/g, '""')}"`;
    };
    const header = ["Дата", "Название", "Категория", "Начало", "Окончание", "Выполнено", "Описание"];
    const lines = [header.map(quote).join(",")];
    for (const key of organizer.periodKeys(earliestOrganizerDate(), formatKey(today))) {
      for (const { task, done } of agendaRows(key, { includeRestHidden: true })) {
        const { start, end } = taskScheduleTime(task);
        lines.push([key, task.title, taskTypeById(task.type).name, start, end, done ? 1 : 0, task.meta].map(quote).join(","));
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

  function openTaskEditor(taskId, calendarId) {
    const task = agendaRows(selectedKey, { includeRestHidden: true })
      .find((item) => item.calendarId === calendarId && item.task.id === taskId)?.task;
    if (!task) return;
    editingTaskId = task.id;
    editingTaskCalendarId = calendarId;
    taskEditorEyebrow.textContent = "Задача";
    taskEditorTitle.textContent = "Изменить задачу";
    taskTitleInput.value = task.title;
    taskMetaInput.value = task.meta || "";
    const { start, end } = taskScheduleTime(task);
    taskStartInput.value = start;
    taskEndInput.value = end;
    taskChallengeInput.checked = Boolean(task.challenge);
    renderTaskTypeOptions(task.type || defaultTaskTypeForCalendar());
    newTaskTypeEditor.hidden = true;
    saveTaskButton.textContent = "Сохранить изменения";
    deleteTaskButton.hidden = false;
    showTaskEditor();
  }

  function openAddTaskEditor() {
    editingTaskId = null;
    editingTaskCalendarId = "tasks";
    taskEditorEyebrow.textContent = "Новая задача";
    taskEditorTitle.textContent = "Добавить задачу";
    taskTitleInput.value = "";
    taskMetaInput.value = "";
    taskStartInput.value = "";
    taskEndInput.value = "";
    taskChallengeInput.checked = false;
    renderTaskTypeOptions(defaultTaskTypeForCalendar());
    newTaskTypeEditor.hidden = true;
    newTaskTypeName.value = "";
    saveTaskButton.textContent = "Добавить задачу";
    deleteTaskButton.hidden = true;
    showTaskEditor();
  }

  function showTaskEditor() {
    taskDateInput.value = selectedKey;
    clearTaskScheduleFeedback();
    document.body.classList.add("modal-open");
    taskModal.classList.add("is-open");
    taskModal.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => taskTitleInput.focus());
  }

  function closeTaskEditor() {
    taskModal.classList.remove("is-open");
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
  }

  function saveTaskFromEditor({ allowConflict = false } = {}) {
    const title = taskTitleInput.value.trim();
    if (!title) {
      taskTitleInput.focus();
      return;
    }

    if (!taskDateInput.reportValidity()) return;
    const sourceKey = selectedKey;
    const targetKey = taskDateInput.value;
    const calendarId = editingTaskCalendarId;
    const targetDay = dayForKey(targetKey, calendarId);
    if (formatKey(targetDay.date) !== targetKey) return;
    const sourceTasks = agendaRows(sourceKey, { includeRestHidden: true })
      .filter((row) => row.calendarId === calendarId).map((row) => row.task);
    const existing = editingTaskId === null ? null : sourceTasks.find((task) => task.id === editingTaskId);
    if (editingTaskId !== null && !existing) {
      taskDateError.textContent = "Задача уже изменилась. Закрой редактор и открой её снова.";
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
      taskDateError.textContent = "Укажи время начала и отличающееся от него время окончания.";
      taskDateError.hidden = false;
      return;
    }
    const moving = existing && sourceKey !== targetKey;
    const linkedHabitId = legacyHabitId(calendarId, task);
    if (moving && storedAgendaRows(targetKey).some(({ task: item, calendarId: owner }) =>
      (owner === calendarId && item.id === task.id) ||
      (linkedHabitId && legacyHabitId(owner, item) === linkedHabitId))) {
      taskDateError.textContent = "На эту дату уже запланирована другая копия этой задачи. Выбери другую дату.";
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
    const timestamp = new Date().toISOString();
    if (moving && restFor(targetKey)) task.createdAt = timestamp;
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
        const mark = state.habitMarksV2[`${linkedHabitId}:${sourceKey}`];
        setHabitValue(linkedHabitId, sourceKey, 0, { skipSchedule: Boolean(task.automaticHabit) });
        if (mark) setHabitValue(linkedHabitId, targetKey, mark.value);
      }
    }
    calendarStore(calendarId).updatedAt = timestamp;
    saveState();
    openDay(targetKey);
    renderStats();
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

  function taskTypeById(typeId) {
    return taskTypes().find((type) => type.id === typeId)
      || { id: typeId || "personal", name: "Другое", color: "#4d6b78", system: false };
  }

  function renderTaskTypeOptions(selectedId = taskTypeInput.value) {
    const preferred = taskTypes().some((type) => type.id === selectedId)
      ? selectedId
      : defaultTaskTypeForCalendar();
    taskTypeInput.innerHTML = taskTypes()
      .map((type) => `<option value="${escapeAttribute(type.id)}">${escapeHtml(type.name)}</option>`)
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
        <strong>${escapeHtml(type.name)}</strong>
        ${type.system ? '<small>Системный</small>' : `
          <button class="icon-button remove-task-type-button" type="button" aria-label="Удалить тип ${escapeAttribute(type.name)}" title="Удалить">×</button>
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
    if (!window.confirm(`Удалить тип «${type.name}»? Записи этого типа станут личными.`)) return;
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
    topStreakScore.textContent = streakText;
    streakFlame.className.baseVal = `flame-icon ${streakLevelClass(currentStreak)}`;
    if (lastDisciplineStreak !== null && currentStreak > lastDisciplineStreak) {
      streakFlame.classList.remove("streak-celebrate");
      void streakFlame.getBoundingClientRect();
      streakFlame.classList.add("streak-celebrate");
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        topStreakScore.animate([{ opacity: 0.3 }, { opacity: 1 }], 450);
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
      badge.setAttribute("aria-label", `Серия: ${streak} ${dayWord(streak)}`);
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
        <input class="goal-kicker-input" type="text" value="${escapeAttribute(goal.kicker)}" aria-label="Категория цели">
        <input class="goal-title-input" type="text" value="${escapeAttribute(goal.title)}" aria-label="Текст цели">
        <button class="icon-button remove-button" type="button" aria-label="Удалить цель" title="Удалить">×</button>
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
    if (user && !isCloudBusy) setSyncStatus("Аккаунт подключён. Изменения синхронизируются автоматически.", "ok");
  }

  function getSyncSettings(options = {}) {
    if (!currentSession?.access_token) {
      if (!options.silent) {
        setSyncStatus("Сначала войди в аккаунт Crest.", "error");
      }
      return null;
    }
    return { userId: currentSession.user.id, accessToken: currentSession.access_token };
  }

  async function pushCloudState(options = {}) {
    if (isCloudBusy) {
      if (options.auto) return false;
      if (options.forLogout) await waitForCloudIdle();
      if (isCloudBusy) return false;
    }
    const settings = getSyncSettings({ silent: options.auto });
    if (!settings) return false;
    captureActiveNotesDraft();
    let requestPayload = exportProgressState();
    const usesLegacyMigration = Boolean(state.syncCode);

    isCloudBusy = true;
    setSyncBusy(true);
    if (!options.auto) setSyncStatus("Сохраняю прогресс в облако...", "busy");
    cloudSaveTimer = null;

    try {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const result = await cloudRequest("push", settings, {
            payload: requestPayload,
            baseRevision: state.cloudRevision || 0,
            reminderDays: buildReminderDays(),
            ...(usesLegacyMigration ? { legacyCode: state.syncCode } : {})
          }, { useLegacy: usesLegacyMigration });
          captureActiveNotesDraft();
          applyCloudState(
            mergeCloudPayloadWithLocalChanges(result.payload, requestPayload),
            result.updatedAt,
            result.revision
          );
          if (usesLegacyMigration) clearLegacyCloudPassword();
          if (!options.auto) {
            setSyncStatus(
              result.remindersUpdated === false
                ? "Прогресс сохранён. Настройки напоминаний обновятся при следующей синхронизации."
                : "Готово. Аккаунт синхронизирован.",
              "ok"
            );
          } else {
            setSyncStatus("Сохранено в облако.", "ok");
          }
          return true;
        } catch (error) {
          const conflict = error?.code === "REVISION_CONFLICT" ? error.details : null;
          if (attempt > 0 || !conflict || !conflict.payload || !Number.isFinite(Number(conflict.revision))) throw error;
          const merged = mergeConcurrentProgress(conflict.payload, exportProgressState());
          applyCloudState(merged, conflict.updatedAt, Number(conflict.revision));
          requestPayload = exportProgressState();
        }
      }
    } catch (error) {
      if (!options.auto) {
        setSyncStatus(
          error?.code === "RATE_LIMITED"
            ? "Слишком много запросов синхронизации. Подожди минуту и повтори."
            : "Не получилось сохранить изменения. Проверь интернет.",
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
    if (isCloudBusy && options.auto) return;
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
    const requestPayload = exportProgressState();

    isCloudBusy = true;
    setSyncBusy(true);
    if (!options.auto) setSyncStatus("Загружаю прогресс из облака...", "busy");

    try {
      const result = await cloudRequest("pull", settings);
      if (state.syncCode) {
        isCloudBusy = false;
        setSyncBusy(false);
        return await pushCloudState({ auto: true });
      }
      if (!result.exists && options.pushIfEmpty) {
        isCloudBusy = false;
        setSyncBusy(false);
        return await pushCloudState({ auto: true });
      }
      if (result.exists && (!state.cloudRevision || result.revision > state.cloudRevision)) {
        captureActiveNotesDraft();
        applyCloudState(
          mergeConcurrentProgress(result.payload, requestPayload),
          result.updatedAt,
          result.revision
        );
        setSyncStatus(options.auto ? "Подтянул свежие изменения из облака." : "Прогресс загружен. Календарь, профиль и фото обновлены.", "ok");
      } else if (!options.auto) {
        setSyncStatus("У тебя уже свежая версия прогресса.", "ok");
      }
      return true;
    } catch (error) {
      if (!options.auto) {
        setSyncStatus("Не получилось загрузить прогресс. Проверь интернет и повтори.", "error");
      }
      return false;
    } finally {
      isCloudBusy = false;
      setSyncBusy(false);
    }
  }

  function exportProgressState() {
    const copy = JSON.parse(JSON.stringify(state));
    delete copy.syncCode;
    delete copy.cloudUpdatedAt;
    delete copy.cloudRevision;
    delete copy.remindersEnabled;
    delete copy.notificationEndpoint;
    return copy;
  }

  function applyCloudState(payload, cloudUpdatedAt, cloudRevision) {
    const localDevice = {
      remindersEnabled: state.remindersEnabled,
      notificationEndpoint: state.notificationEndpoint
    };
    isApplyingCloud = true;
    Object.keys(state).forEach((key) => delete state[key]);
    Object.assign(state, payload, {
      cloudUpdatedAt,
      cloudRevision,
      remindersEnabled: localDevice.remindersEnabled,
      notificationEndpoint: localDevice.notificationEndpoint
    });
    migrateState();
    today = currentDayDate();
    saveState({ skipCloud: true });
    isApplyingCloud = false;
    renderCalendarNavigation();
    renderCalendar();
    renderStats();
    renderGoals();
    renderCalendarSettings();
    renderTaskTypeSettings();
    renderProfilePhoto();
    renderAccount();
    renderReminderSettings();
    renderContentStudio();
    switchWorkspace(state.activeWorkspace || "planning", { save: false });
    if (organizerPage === "habits") renderHabits();
    if (organizerPage === "analytics") renderAnalytics();
    applyTheme(state.theme || "light");
    applyAccent(state.accent);
    if (activeModal === "day") renderDay();
  }

  function mergeCloudPayloadWithLocalChanges(payload, baseline) {
    const merged = JSON.parse(JSON.stringify(payload || {}));
    const current = exportProgressState();
    const baselineState = baseline || {};
    const handledKeys = new Set(["calendarData", "habitsV2", "habitMarksV2", "restV2"]);
    merged.calendarData = mergeChangedCalendarData(
      merged.calendarData,
      current.calendarData,
      baselineState.calendarData
    );
    for (const key of ["habitsV2", "habitMarksV2", "restV2"]) {
      merged[key] = { ...merged[key] };
      for (const id of Object.keys(current[key] || {})) {
        if (JSON.stringify(current[key][id]) !== JSON.stringify(baselineState[key]?.[id])) {
          merged[key][id] = newerUpdatedValue(merged[key][id], current[key][id]);
        }
      }
    }

    new Set([...Object.keys(current), ...Object.keys(baselineState)]).forEach((key) => {
      if (!handledKeys.has(key)) preserveChangedValue(merged, current, baselineState, key);
    });
    return merged;
  }

  function mergeConcurrentProgress(serverValue, localValue) {
    const server = serverValue && typeof serverValue === "object" ? serverValue : {};
    const local = localValue && typeof localValue === "object" ? localValue : {};
    const merged = { ...server, ...local };
    merged.dayPlans = mergeConcurrentUpdatedMap(server.dayPlans, local.dayPlans);
    merged.calendarData = mergeConcurrentCalendarData(server.calendarData, local.calendarData);
    for (const key of ["habitsV2", "habitMarksV2", "restV2"]) {
      merged[key] = mergeConcurrentUpdatedMap(server[key], local[key]);
    }

    new Set([...Object.keys(server), ...Object.keys(local)])
      .forEach((key) => {
        if (isDateKey(key)) merged[key] = newerUpdatedValue(server[key], local[key]);
      });

    [
      ["goals", "goalsUpdatedAt"],
      ["profileName", "profileUpdatedAt"],
      ["profilePhoto", "profileUpdatedAt"],
      ["profilePhotoVersion", "profileUpdatedAt"],
      ["theme", "themeUpdatedAt"],
      ["accent", "accentUpdatedAt"],
      ["haptics", "hapticsUpdatedAt"],
      ["calendars", "calendarsUpdatedAt"],
      ["taskTypes", "taskTypesUpdatedAt"],
      ["activeCalendarId", "activeCalendarUpdatedAt"],
      ["contentStudio", "contentStudioUpdatedAt"],
      ["reminderMorning", "reminderUpdatedAt"],
      ["reminderEvening", "reminderUpdatedAt"],
      ["reminderTimezone", "reminderUpdatedAt"],
      ["notificationPrivacy", "reminderUpdatedAt"]
    ].forEach(([field, timestampField]) => {
      chooseConcurrentSection(merged, server, local, field, timestampField);
    });

    delete merged.lockedDays;
    merged.schemaVersion = Math.max(Number(merged.schemaVersion) || 0, 34);
    return merged;
  }

  function mergeConcurrentCalendarData(serverValue, localValue) {
    const server = serverValue && typeof serverValue === "object" ? serverValue : {};
    const local = localValue && typeof localValue === "object" ? localValue : {};
    const result = {};
    new Set([...Object.keys(server), ...Object.keys(local)]).forEach((calendarId) => {
      const left = server[calendarId] && typeof server[calendarId] === "object" ? server[calendarId] : {};
      const right = local[calendarId] && typeof local[calendarId] === "object" ? local[calendarId] : {};
      if (!(calendarId in server)) {
        result[calendarId] = JSON.parse(JSON.stringify(right));
        return;
      }
      if (!(calendarId in local)) {
        result[calendarId] = JSON.parse(JSON.stringify(left));
        return;
      }
      const mergedStore = { ...left, ...right };
      mergedStore.dayPlans = mergeConcurrentUpdatedMap(left.dayPlans, right.dayPlans);
      mergedStore.entries = mergeConcurrentUpdatedMap(left.entries, right.entries);
      const leftTime = Date.parse(String(left.updatedAt || "")) || 0;
      const rightTime = Date.parse(String(right.updatedAt || "")) || 0;
      mergedStore.updatedAt = rightTime >= leftTime ? right.updatedAt : left.updatedAt;
      result[calendarId] = mergedStore;
    });
    return result;
  }

  function mergeConcurrentUpdatedMap(serverValue, localValue) {
    const server = serverValue && typeof serverValue === "object" ? serverValue : {};
    const local = localValue && typeof localValue === "object" ? localValue : {};
    const result = {};
    new Set([...Object.keys(server), ...Object.keys(local)])
      .forEach((key) => { result[key] = newerUpdatedValue(server[key], local[key]); });
    return result;
  }

  function newerUpdatedValue(left, right) {
    if (right === undefined) return left;
    if (left === undefined) return right;
    const leftTime = Date.parse(left && typeof left === "object" ? String(left.updatedAt || "") : "") || 0;
    const rightTime = Date.parse(right && typeof right === "object" ? String(right.updatedAt || "") : "") || 0;
    return rightTime >= leftTime ? right : left;
  }

  function chooseConcurrentSection(target, server, local, field, timestampField) {
    const serverTime = Date.parse(String(server[timestampField] || "")) || 0;
    const localTime = Date.parse(String(local[timestampField] || "")) || 0;
    if (localTime >= serverTime) {
      target[field] = local[field];
      target[timestampField] = local[timestampField];
    } else {
      target[field] = server[field];
      target[timestampField] = server[timestampField];
    }
  }

  function mergeChangedCalendarData(cloudValue, currentValue, baselineValue) {
    const target = cloudValue && typeof cloudValue === "object"
      ? JSON.parse(JSON.stringify(cloudValue))
      : {};
    const currentData = currentValue && typeof currentValue === "object" ? currentValue : {};
    const baselineData = baselineValue && typeof baselineValue === "object" ? baselineValue : {};
    new Set([...Object.keys(currentData), ...Object.keys(baselineData)]).forEach((calendarId) => {
      const currentStore = currentData[calendarId];
      const baselineStore = baselineData[calendarId];
      if (JSON.stringify(currentStore) === JSON.stringify(baselineStore)) return;
      if (currentStore === undefined) {
        delete target[calendarId];
        return;
      }
      if (!baselineStore) {
        target[calendarId] = JSON.parse(JSON.stringify(currentStore));
        return;
      }

      const targetStore = target[calendarId] && typeof target[calendarId] === "object"
        ? { ...target[calendarId] }
        : {};
      ["dayPlans", "entries"].forEach((mapName) => {
        const targetMap = targetStore[mapName] && typeof targetStore[mapName] === "object"
          ? { ...targetStore[mapName] }
          : {};
        const currentMap = currentStore[mapName] && typeof currentStore[mapName] === "object"
          ? currentStore[mapName]
          : {};
        const baselineMap = baselineStore[mapName] && typeof baselineStore[mapName] === "object"
          ? baselineStore[mapName]
          : {};
        new Set([...Object.keys(currentMap), ...Object.keys(baselineMap)]).forEach((key) => {
          preserveChangedValue(targetMap, currentMap, baselineMap, key);
        });
        targetStore[mapName] = targetMap;
      });
      new Set([...Object.keys(currentStore), ...Object.keys(baselineStore)]).forEach((key) => {
        if (!["dayPlans", "entries"].includes(key)) {
          preserveChangedValue(targetStore, currentStore, baselineStore, key);
        }
      });
      target[calendarId] = targetStore;
    });
    return target;
  }

  function preserveChangedValue(target, current, baseline, key) {
    if (JSON.stringify(current[key]) === JSON.stringify(baseline[key])) return;
    if (current[key] === undefined) {
      delete target[key];
      return;
    }
    target[key] = JSON.parse(JSON.stringify(current[key]));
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
    if (!getSyncSettings({ silent: true }) || isApplyingCloud) return;
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = setTimeout(() => {
      pushCloudState({ auto: true });
    }, delay);
  }

  async function cloudRequest(action, settings, data = {}, options = {}) {
    const { data: sessionData, error: sessionError } = await authClient.auth.getSession();
    const session = sessionData?.session;
    if (sessionError || !session) {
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

  function clearLegacyCloudPassword() {
    if (!state.syncCode) return;
    delete state.syncCode;
    saveState({ skipCloud: true });
    const legacy = readStoredState(legacyStorageKey);
    if (legacy.syncCode) {
      delete legacy.syncCode;
      localStorage.setItem(legacyStorageKey, JSON.stringify(legacy));
    }
  }

  function buildReminderDays() {
    const result = {};
    for (let offset = 0; offset <= 45; offset += 1) {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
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
    reminderToggle.disabled = !supported;
    morningTimeInput.disabled = !supported;
    eveningTimeInput.disabled = !supported;
    notificationPrivacyInput.disabled = !supported;
    testNotificationButton.disabled = !supported || !state.remindersEnabled;
    if (!supported) {
      setReminderStatus("Системные уведомления не поддерживаются этим режимом браузера.", "error");
    }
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
  }

  async function enableReminders() {
    const settings = getSyncSettings({ silent: true });
    if (!settings) {
      reminderToggle.checked = false;
      setReminderStatus("Сначала войди в аккаунт Crest.", "error");
      return;
    }
    if (!pushSupported()) {
      reminderToggle.checked = false;
      setReminderStatus("На iPhone открой Crest с экрана Домой, затем попробуй снова.", "error");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        reminderToggle.checked = false;
        state.remindersEnabled = false;
        saveState({ skipCloud: true });
        setReminderStatus("Разрешение не выдано. Его можно изменить в настройках уведомлений устройства.", "error");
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
      saveReminderValues();
      await registerNotificationSubscription(subscription, settings);
      renderReminderSettings();
      setReminderStatus("Уведомления включены на этом устройстве.", "ok");
    } catch (error) {
      reminderToggle.checked = false;
      state.remindersEnabled = false;
      saveState({ skipCloud: true });
      setReminderStatus("Не получилось включить уведомления. Проверь системное разрешение.", "error");
    }
  }

  async function disableReminders() {
    state.remindersEnabled = false;
    saveState({ skipCloud: true });
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      const settings = getSyncSettings({ silent: true });
      if (subscription && settings) {
        await cloudRequest("unsubscribe", settings, { endpoint: subscription.endpoint });
        await subscription.unsubscribe();
      }
    } catch (error) {
      // The local setting still stays disabled if the network is temporarily unavailable.
    }
    delete state.notificationEndpoint;
    localStorage.setItem(storageKey, JSON.stringify(state));
    renderReminderSettings();
    setReminderStatus("Уведомления выключены на этом устройстве.", "");
  }

  function saveReminderValues() {
    state.reminderMorning = validTime(morningTimeInput.value) ? morningTimeInput.value : "10:00";
    state.reminderEvening = validTime(eveningTimeInput.value) ? eveningTimeInput.value : "16:00";
    state.reminderTimezone = state.reminderTimezone || detectedTimezone();
    state.notificationPrivacy = notificationPrivacyInput.value === "detailed" ? "detailed" : "neutral";
    state.reminderUpdatedAt = new Date().toISOString();
    saveState();
  }

  async function saveReminderSettings() {
    saveReminderValues();
    renderReminderSettings();
    if (!state.remindersEnabled) return;
    await refreshNotificationSubscription({ showStatus: true });
  }

  async function refreshReminderTimezone() {
    state.reminderTimezone = detectedTimezone();
    today = currentDayDate();
    saveReminderValues();
    renderReminderSettings();
    renderCalendar();
    renderStats();
    if (state.remindersEnabled) await refreshNotificationSubscription({ showStatus: true });
  }

  async function refreshNotificationSubscription(options = {}) {
    if (!state.remindersEnabled || !pushSupported() || Notification.permission !== "granted") return;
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
      localStorage.setItem(storageKey, JSON.stringify(state));
      await registerNotificationSubscription(subscription, settings);
      if (options.showStatus) setReminderStatus("Настройки напоминаний обновлены.", "ok");
    } catch (error) {
      if (options.showStatus) setReminderStatus("Не получилось обновить подписку. Проверь интернет.", "error");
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
      privacyMode: state.notificationPrivacy || "neutral"
    });
  }

  async function sendTestNotification() {
    const settings = getSyncSettings({ silent: true });
    if (!settings || !state.remindersEnabled || !state.notificationEndpoint) {
      setReminderStatus("Сначала включи уведомления на этом устройстве.", "error");
      return;
    }
    testNotificationButton.disabled = true;
    setReminderStatus("Отправляю тестовое уведомление...", "");
    try {
      await cloudRequest("test_notification", settings, { endpoint: state.notificationEndpoint });
      setReminderStatus("Тест отправлен. Уведомление должно появиться через несколько секунд.", "ok");
    } catch (error) {
      setReminderStatus("Тест не отправился. Проверь подключение и разрешение.", "error");
    } finally {
      testNotificationButton.disabled = false;
    }
  }

  function setReminderStatus(message, type) {
    reminderStatus.textContent = message;
    reminderStatus.className = `reminder-status ${type || ""}`.trim();
  }

  function deviceName() {
    return /iPhone|iPad|iPod/i.test(navigator.userAgent) ? "iPhone" : "Ноутбук";
  }

  function urlBase64ToUint8Array(value) {
    const padding = "=".repeat((4 - (value.length % 4)) % 4);
    const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
    const raw = window.atob(base64);
    return Uint8Array.from([...raw].map((character) => character.charCodeAt(0)));
  }

  function dayWord(count) {
    const lastTwo = count % 100;
    const last = count % 10;
    if (lastTwo >= 11 && lastTwo <= 14) return "дней";
    if (last === 1) return "день";
    if (last >= 2 && last <= 4) return "дня";
    return "дней";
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
    if (day.tasks.length > 0 && done === day.tasks.length) return { kind: "done", label: "Готово" };
    if (done > 0) return { kind: "progress", label: "В процессе" };
    return { kind: "not-started", label: "Не начато" };
  }

  function calendarDayStatus(day, entry) {
    const done = day.tasks.filter((task) => entry.tasks[task.id]).length;
    const total = day.tasks.length;
    if (!total) return { kind: "unscheduled", label: "Нет задач", ratio: null };
    if (done === total) return { kind: "done", label: "Все выполнено", ratio: 1 };
    return { kind: "pending", label: `Выполнено ${done} из ${total}`, ratio: done / total };
  }

  function initializeContentStudio() {
    renderContentFilters();
    activeContentView = "work";
    switchWorkspace(state.activeWorkspace || "planning", { save: false });
    renderContentStudio();
  }

  function contentStudioState() {
    state.contentStudio = normalizeContentStudio(state.contentStudio);
    return state.contentStudio;
  }

  function switchWorkspace(workspace, options = {}) {
    const isContent = false;
    state.activeWorkspace = isContent ? "content" : "planning";
    planningSpace.hidden = organizerPage !== "calendar";
    contentSpace.hidden = !isContent;
    planningSpaceButton.classList.toggle("is-active", !isContent);
    contentSpaceButton.classList.toggle("is-active", isContent);
    planningSpaceButton.setAttribute("aria-selected", String(!isContent));
    contentSpaceButton.setAttribute("aria-selected", String(isContent));
    document.body.classList.toggle("is-content-space", isContent);
    if (isContent) renderContentStudio();
    if (options.save !== false) saveState({ skipCloud: true });
  }

  function showContentView(view) {
    const known = new Set(["work", "ideas", "plan", "analytics", "templates", "settings"]);
    activeContentView = known.has(view) ? view : "work";
    contentNavButtons.forEach((button) => {
      const active = button.dataset.contentView === activeContentView;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-current", active ? "page" : "false");
    });
    contentPages.forEach((page) => {
      const active = page.dataset.contentPage === activeContentView;
      page.hidden = !active;
      page.classList.toggle("is-active", active);
    });
    renderContentView();
  }

  function renderContentStudio() {
    const studio = contentStudioState();
    contentWorkspaceTitle.textContent = studio.name;
    contentSpaceNameInput.value = studio.name;
    renderContentFilters();
    renderContentView();
  }

  function renderContentView() {
    if (activeContentView === "work") renderContentWork();
    if (activeContentView === "ideas") renderContentIdeas();
    if (activeContentView === "plan") renderContentPlan();
    if (activeContentView === "analytics") renderContentAnalytics();
    if (activeContentView === "templates") renderContentTemplates();
    if (activeContentView === "settings") renderContentSettings();
  }

  function renderContentFilters() {
    const studio = contentStudioState();
    const currentStage = contentStageInput.value;
    const currentPlatform = contentPlatformInput.value;
    const currentPillar = contentPillarInput.value;
    const statusFilter = contentStatusFilter.value;
    const platformFilter = contentPlatformFilter.value;
    contentStageInput.innerHTML = contentStages.map((stage) => `<option value="${stage.id}">${stage.name}</option>`).join("");
    contentStatusFilter.innerHTML = `<option value="all">Все этапы</option>${contentStages.map((stage) => `<option value="${stage.id}">${stage.name}</option>`).join("")}`;
    contentPlatformInput.innerHTML = studio.platforms.map((platform) => `<option>${escapeHtml(platform)}</option>`).join("");
    contentPlatformFilter.innerHTML = `<option value="all">Все платформы</option>${studio.platforms.map((platform) => `<option>${escapeHtml(platform)}</option>`).join("")}`;
    contentPillarInput.innerHTML = studio.pillars.map((pillar) => `<option>${escapeHtml(pillar)}</option>`).join("");
    if (contentStages.some((stage) => stage.id === currentStage)) contentStageInput.value = currentStage;
    if (studio.platforms.includes(currentPlatform)) contentPlatformInput.value = currentPlatform;
    if (studio.pillars.includes(currentPillar)) contentPillarInput.value = currentPillar;
    if (["all", ...contentStages.map((stage) => stage.id)].includes(statusFilter)) contentStatusFilter.value = statusFilter;
    if (["all", ...studio.platforms].includes(platformFilter)) contentPlatformFilter.value = platformFilter;
  }

  function bindContentChoiceGroup(container, select) {
    container.addEventListener("click", (event) => {
      const button = event.target.closest("[data-content-choice]");
      if (!button || !container.contains(button)) return;
      select.value = button.dataset.contentChoice;
      if (select === contentStageInput && select.value === "published") contentResultsSection.open = true;
      renderContentEditorChoices();
    });
  }

  function renderContentEditorChoices() {
    contentStageOptions.innerHTML = contentStages.map((stage, index) => {
      const selected = stage.id === contentStageInput.value;
      return `
        <button class="content-stage-option ${selected ? "is-selected" : ""}" type="button" role="radio" aria-checked="${selected}" data-content-choice="${stage.id}">
          <span class="content-stage-option-number">${String(index + 1).padStart(2, "0")}</span>
          <span class="content-stage-option-copy"><strong>${escapeHtml(stage.name)}</strong><small>${escapeHtml(stage.description)}</small></span>
          <span class="content-choice-check" aria-hidden="true">&#10003;</span>
        </button>
      `;
    }).join("");
    renderContentChipOptions(contentPlatformOptions, contentPlatformInput);
    renderContentChipOptions(contentFormatOptions, contentFormatInput);
    renderContentChipOptions(contentPillarOptions, contentPillarInput);
  }

  function renderContentChipOptions(container, select) {
    container.innerHTML = Array.from(select.options).map((option) => {
      const selected = option.value === select.value;
      return `<button class="content-choice-chip ${selected ? "is-selected" : ""}" type="button" role="radio" aria-checked="${selected}" data-content-choice="${escapeAttribute(option.value)}">${escapeHtml(option.textContent)}</button>`;
    }).join("");
  }

  function renderContentWork() {
    const studio = contentStudioState();
    const query = contentWorkSearch.value.trim().toLowerCase();
    const items = studio.items.filter((item) => contentMatchesQuery(item, query));
    const published = studio.items.filter((item) => item.stage === "published");
    const views = published.reduce((sum, item) => sum + item.metrics.views, 0);
    renderContentMetricCards(contentWorkMetrics, [
      ["Идей", studio.items.filter((item) => item.stage === "idea").length, true],
      ["В работе", studio.items.filter((item) => ["preparation", "production"].includes(item.stage)).length, false],
      ["Опубликовано", published.length, false],
      ["Просмотры", formatContentNumber(views), true]
    ]);
    if (!activeMobileContentStage) {
      activeMobileContentStage = contentStages.find((stage) => items.some((item) => item.stage === stage.id))?.id || "idea";
    }
    contentStageTabs.innerHTML = contentStages.map((stage) => `<button class="${stage.id === activeMobileContentStage ? "is-active" : ""}" type="button" data-content-stage-tab="${stage.id}">${stage.name}</button>`).join("");
    contentStageTabs.querySelectorAll("[data-content-stage-tab]").forEach((button) => button.addEventListener("click", () => {
      activeMobileContentStage = button.dataset.contentStageTab;
      renderContentWork();
    }));
    contentKanban.innerHTML = "";
    contentStages.forEach((stage) => {
      const stageItems = items.filter((item) => item.stage === stage.id);
      const column = document.createElement("section");
      column.className = `content-column ${stage.id === activeMobileContentStage ? "is-mobile-active" : ""}`;
      column.innerHTML = `<header class="content-column-header"><span>${stage.name}</span><span class="content-count">${stageItems.length}</span></header><div class="content-column-list"></div>`;
      const list = column.querySelector(".content-column-list");
      if (!stageItems.length) {
        list.innerHTML = `<p class="content-empty-state">${query ? "Ничего не найдено" : "Здесь пока пусто"}</p>`;
      } else {
        stageItems.sort(contentUpdatedSort).forEach((item) => list.appendChild(createContentCard(item)));
      }
      contentKanban.appendChild(column);
    });
  }

  function createContentCard(item) {
    const button = document.createElement("button");
    button.className = "content-card";
    button.type = "button";
    const detail = item.nextAction || item.hook || "Открой и добавь следующий шаг";
    button.innerHTML = `
      <span class="content-card-top"><span class="content-stage-chip">${escapeHtml(item.format || item.platform)}</span><span aria-hidden="true">•••</span></span>
      <h3>${escapeHtml(item.title)}</h3>
      <p>${escapeHtml(detail)}</p>
      ${item.stage === "published" ? `<span class="content-card-result">${formatContentNumber(item.metrics.views)} просмотров</span>` : ""}
    `;
    button.addEventListener("click", () => openContentEditor(item.id));
    return button;
  }

  function renderContentIdeas() {
    const studio = contentStudioState();
    const query = contentIdeasSearch.value.trim().toLowerCase();
    const stage = contentStatusFilter.value || "all";
    const platform = contentPlatformFilter.value || "all";
    const items = studio.items
      .filter((item) => contentMatchesQuery(item, query))
      .filter((item) => stage === "all" || item.stage === stage)
      .filter((item) => platform === "all" || item.platform === platform)
      .sort(contentUpdatedSort);
    contentIdeasList.innerHTML = "";
    if (!items.length) {
      contentIdeasList.innerHTML = `<p class="content-empty-state">Идей по этим условиям пока нет.</p>`;
      return;
    }
    items.forEach((item) => {
      const row = document.createElement("article");
      row.className = "content-idea-row";
      row.tabIndex = 0;
      row.innerHTML = `
        <div class="content-row-meta"><span class="content-stage-chip">${contentStageName(item.stage)}</span><span>${escapeHtml(item.platform)}</span><span>${escapeHtml(item.pillar)}</span></div>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.hook || item.nextAction || "Добавь хук и следующий шаг")}</p>
      `;
      row.addEventListener("click", () => openContentEditor(item.id));
      row.addEventListener("keydown", (event) => { if (event.key === "Enter") openContentEditor(item.id); });
      contentIdeasList.appendChild(row);
    });
  }

  function renderContentPlan() {
    const studio = contentStudioState();
    const planned = studio.items.filter((item) => item.publishDate).sort((a, b) => `${a.publishDate}${a.publishTime}`.localeCompare(`${b.publishDate}${b.publishTime}`));
    const todayKey = formatKey(new Date());
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const nextWeekKey = formatKey(nextWeek);
    renderContentMetricCards(contentPlanSummary, [
      ["Запланировано", planned.filter((item) => item.stage !== "published").length, true],
      ["Ближайшие 7 дней", planned.filter((item) => item.publishDate >= todayKey && item.publishDate <= nextWeekKey && item.stage !== "published").length, false],
      ["Без даты", studio.items.filter((item) => item.stage !== "published" && !item.publishDate).length, false]
    ]);
    contentPlanList.innerHTML = "";
    if (!planned.length) {
      contentPlanList.innerHTML = `<p class="content-empty-state">Укажи дату публикации в карточке ролика — он появится здесь.</p>`;
      return;
    }
    planned.forEach((item) => {
      const row = document.createElement("article");
      row.className = "content-plan-item";
      row.tabIndex = 0;
      row.innerHTML = `
        <time class="content-plan-date" datetime="${item.publishDate}">${formatContentDate(item.publishDate)}${item.publishTime ? `<br>${escapeHtml(item.publishTime)}` : ""}</time>
        <div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.platform)} · ${escapeHtml(item.format)} · ${escapeHtml(item.pillar)}</p></div>
        <span class="content-plan-status">${contentStageName(item.stage)}</span>
      `;
      row.addEventListener("click", () => openContentEditor(item.id));
      row.addEventListener("keydown", (event) => { if (event.key === "Enter") openContentEditor(item.id); });
      contentPlanList.appendChild(row);
    });
  }

  function renderContentAnalytics() {
    const period = contentAnalyticsPeriod.value || "30";
    const published = contentStudioState().items
      .filter((item) => item.stage === "published")
      .filter((item) => contentItemInPeriod(item, period));
    const totals = published.reduce((sum, item) => {
      Object.keys(sum).forEach((key) => { sum[key] += Number(item.metrics[key]) || 0; });
      return sum;
    }, { views: 0, reach: 0, likes: 0, comments: 0, shares: 0, saves: 0, retention: 0 });
    const interactions = totals.likes + totals.comments + totals.shares + totals.saves;
    const engagement = totals.views ? (interactions / totals.views) * 100 : 0;
    const retention = published.length ? totals.retention / published.length : 0;
    renderContentMetricCards(contentAnalyticsMetrics, [
      ["Просмотры", formatContentNumber(totals.views), true],
      ["Охват", formatContentNumber(totals.reach), false],
      ["Вовлечённость", `${formatContentDecimal(engagement)}%`, true],
      ["Средний досмотр", `${formatContentDecimal(retention)}%`, false]
    ]);
    renderContentChart(published);
    renderContentInsights(published);
    renderContentTopList(published);
  }

  function renderContentChart(items) {
    const sorted = [...items].sort((a, b) => (a.publishDate || a.createdAt).localeCompare(b.publishDate || b.createdAt)).slice(-12);
    const max = Math.max(0, ...sorted.map((item) => item.metrics.views));
    if (!sorted.length || max === 0) {
      contentAnalyticsChart.innerHTML = `<p class="content-empty-state">Добавь просмотры опубликованным роликам, чтобы увидеть график.</p>`;
      return;
    }
    contentAnalyticsChart.innerHTML = sorted.map((item) => {
      const height = Math.max(8, Math.round((item.metrics.views / max) * 100));
      const top = item.metrics.views === max ? "is-top" : "";
      return `<button class="content-chart-bar ${top}" type="button" style="height:${height}%" data-content-id="${escapeAttribute(item.id)}" aria-label="${escapeAttribute(item.title)}, ${item.metrics.views} просмотров"><span>${formatContentNumber(item.metrics.views)}</span></button>`;
    }).join("");
    contentAnalyticsChart.querySelectorAll("[data-content-id]").forEach((button) => button.addEventListener("click", () => openContentEditor(button.dataset.contentId)));
  }

  function renderContentInsights(items) {
    if (!items.length) {
      contentInsights.innerHTML = `<p class="content-empty-state">После первой публикации здесь появятся выводы.</p>`;
      return;
    }
    const bestFormat = bestContentGroup(items, "format");
    const bestPlatform = bestContentGroup(items, "platform");
    const bestRetention = [...items].sort((a, b) => b.metrics.retention - a.metrics.retention)[0];
    const insights = [
      ["ЛУЧШИЙ ФОРМАТ", `${bestFormat.name}: в среднем ${formatContentNumber(bestFormat.average)} просмотров.`],
      ["СИЛЬНАЯ ПЛАТФОРМА", `${bestPlatform.name}: лучший средний результат.`],
      ["ЛУЧШИЙ ДОСМОТР", bestRetention.metrics.retention ? `«${bestRetention.title}» — ${formatContentDecimal(bestRetention.metrics.retention)}%.` : "Добавь процент досмотра в опубликованные ролики."]
    ];
    contentInsights.innerHTML = insights.map(([title, copy]) => `<div class="content-insight"><strong>${escapeHtml(title)}</strong><p>${escapeHtml(copy)}</p></div>`).join("");
  }

  function renderContentTopList(items) {
    const top = [...items].sort((a, b) => b.metrics.views - a.metrics.views).slice(0, 5);
    if (!top.length) {
      contentTopList.innerHTML = `<p class="content-empty-state">Опубликованные ролики появятся здесь.</p>`;
      return;
    }
    contentTopList.innerHTML = top.map((item) => `
      <button class="content-top-row" type="button" data-content-id="${escapeAttribute(item.id)}">
        <strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.platform)}</span><span class="is-accent">${formatContentNumber(item.metrics.views)}</span><span>${formatContentDecimal(item.metrics.retention)}%</span>
      </button>
    `).join("");
    contentTopList.querySelectorAll("[data-content-id]").forEach((button) => button.addEventListener("click", () => openContentEditor(button.dataset.contentId)));
  }

  function renderContentTemplates() {
    const templates = contentStudioState().templates;
    contentTemplateList.innerHTML = "";
    templates.forEach((template) => {
      const card = document.createElement("article");
      card.className = "content-template-card";
      card.innerHTML = `
        <div class="content-template-top"><span class="content-stage-chip">${escapeHtml(template.format)}</span><span>${template.system ? "Встроенный" : "Мой шаблон"}</span></div>
        <h3>${escapeHtml(template.title)}</h3>
        <p>${escapeHtml(template.hook || template.body)}</p>
        <div class="content-template-actions"><button class="content-primary-button" type="button" data-use-template="${escapeAttribute(template.id)}">Использовать</button>${template.system ? "" : `<button class="content-secondary-button" type="button" data-edit-template="${escapeAttribute(template.id)}" aria-label="Изменить шаблон">Изменить</button>`}</div>
      `;
      card.querySelector("[data-use-template]").addEventListener("click", () => useContentTemplate(template.id));
      const editButton = card.querySelector("[data-edit-template]");
      if (editButton) editButton.addEventListener("click", () => openContentTemplateEditor(template.id));
      contentTemplateList.appendChild(card);
    });
  }

  function renderContentSettings() {
    const studio = contentStudioState();
    contentSpaceNameInput.value = studio.name;
    renderContentTokenSettings(contentPlatformSettings, studio.platforms, "platform");
    renderContentTokenSettings(contentPillarSettings, studio.pillars, "pillar");
  }

  function renderContentTokenSettings(container, values, kind) {
    container.innerHTML = values.map((value) => `<span class="content-token">${escapeHtml(value)}<button type="button" data-remove-content-setting="${kind}" data-value="${escapeAttribute(value)}" aria-label="Удалить ${escapeAttribute(value)}">×</button></span>`).join("");
    container.querySelectorAll("[data-remove-content-setting]").forEach((button) => button.addEventListener("click", () => removeContentSetting(button.dataset.removeContentSetting, button.dataset.value)));
  }

  function toggleContentSearch() {
    contentSearchBar.hidden = !contentSearchBar.hidden;
    if (!contentSearchBar.hidden) contentWorkSearch.focus();
  }

  function openContentEditor(id = null, options = {}) {
    const studio = contentStudioState();
    const existing = id ? studio.items.find((item) => item.id === id) : null;
    const template = options.template || null;
    editingContentId = existing ? existing.id : null;
    renderContentFilters();
    contentEditorTitle.textContent = existing ? "Изменить ролик" : "Новая идея";
    contentTitleInput.value = existing?.title || "";
    contentStageInput.value = existing?.stage || "idea";
    contentPlatformInput.value = existing?.platform || studio.platforms[0];
    contentFormatInput.value = existing?.format || template?.format || "Reels";
    contentPillarInput.value = existing?.pillar || studio.pillars[0];
    renderContentEditorChoices();
    contentHookInput.value = existing?.hook || template?.hook || "";
    contentScriptInput.value = existing?.script || template?.body || "";
    contentNextActionInput.value = existing?.nextAction || "";
    contentPublishDateInput.value = existing?.publishDate || (options.planned ? formatKey(new Date()) : "");
    contentPublishTimeInput.value = existing?.publishTime || "";
    const metrics = normalizeContentMetrics(existing?.metrics);
    contentViewsInput.value = metrics.views || "";
    contentReachInput.value = metrics.reach || "";
    contentLikesInput.value = metrics.likes || "";
    contentCommentsInput.value = metrics.comments || "";
    contentSharesInput.value = metrics.shares || "";
    contentSavesInput.value = metrics.saves || "";
    contentRetentionInput.value = metrics.retention || "";
    contentResultsSection.open = existing?.stage === "published" || Object.values(metrics).some((value) => Number(value) > 0);
    saveContentItemButton.textContent = existing ? "Сохранить изменения" : "Сохранить идею";
    deleteContentItemButton.hidden = !existing;
    contentEditorModal.classList.add("is-open");
    contentEditorModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    contentEditorPanel.scrollTop = 0;
    requestAnimationFrame(() => contentTitleInput.focus());
  }

  function closeContentEditor() {
    contentEditorModal.classList.remove("is-open");
    contentEditorModal.setAttribute("aria-hidden", "true");
    editingContentId = null;
    if (!contentTemplateModal.classList.contains("is-open")) document.body.classList.remove("modal-open");
  }

  function saveContentItemFromEditor() {
    const title = contentTitleInput.value.trim();
    if (!title) {
      contentTitleInput.focus();
      contentTitleInput.setCustomValidity("Напиши название ролика");
      contentTitleInput.reportValidity();
      contentTitleInput.setCustomValidity("");
      return;
    }
    const studio = contentStudioState();
    const existing = editingContentId ? studio.items.find((item) => item.id === editingContentId) : null;
    const timestamp = new Date().toISOString();
    const item = {
      id: existing?.id || `content-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      title: title.slice(0, 100),
      stage: contentStageInput.value,
      platform: contentPlatformInput.value,
      format: contentFormatInput.value,
      pillar: contentPillarInput.value,
      hook: contentHookInput.value.trim(),
      script: contentScriptInput.value.trim(),
      nextAction: contentNextActionInput.value.trim().slice(0, 140),
      publishDate: contentPublishDateInput.value,
      publishTime: contentPublishTimeInput.value,
      metrics: normalizeContentMetrics({
        views: contentViewsInput.value,
        reach: contentReachInput.value,
        likes: contentLikesInput.value,
        comments: contentCommentsInput.value,
        shares: contentSharesInput.value,
        saves: contentSavesInput.value,
        retention: contentRetentionInput.value
      }),
      createdAt: existing?.createdAt || timestamp,
      updatedAt: timestamp
    };
    if (item.stage === "published" && !item.publishDate) item.publishDate = formatKey(new Date());
    if (existing) Object.assign(existing, item);
    else studio.items.push(item);
    activeMobileContentStage = item.stage;
    saveContentStudioChanges();
    closeContentEditor();
  }

  function deleteContentItemFromEditor() {
    if (!editingContentId) return;
    const studio = contentStudioState();
    const item = studio.items.find((entry) => entry.id === editingContentId);
    if (!item || !window.confirm(`Удалить «${item.title}»?`)) return;
    studio.items = studio.items.filter((entry) => entry.id !== editingContentId);
    saveContentStudioChanges();
    closeContentEditor();
  }

  function openContentTemplateEditor(id = null) {
    const template = id ? contentStudioState().templates.find((entry) => entry.id === id && !entry.system) : null;
    editingContentTemplateId = template?.id || null;
    contentTemplateEditorTitle.textContent = template ? "Изменить шаблон" : "Новый шаблон";
    contentTemplateTitleInput.value = template?.title || "";
    contentTemplateFormatInput.value = template?.format || "Reels";
    contentTemplateHookInput.value = template?.hook || "";
    contentTemplateBodyInput.value = template?.body || "";
    deleteContentTemplateButton.hidden = !template;
    contentTemplateModal.classList.add("is-open");
    contentTemplateModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    requestAnimationFrame(() => contentTemplateTitleInput.focus());
  }

  function closeContentTemplateEditor() {
    contentTemplateModal.classList.remove("is-open");
    contentTemplateModal.setAttribute("aria-hidden", "true");
    editingContentTemplateId = null;
    if (!contentEditorModal.classList.contains("is-open")) document.body.classList.remove("modal-open");
  }

  function saveContentTemplateFromEditor() {
    const title = contentTemplateTitleInput.value.trim();
    if (!title) {
      contentTemplateTitleInput.focus();
      return;
    }
    const studio = contentStudioState();
    const existing = editingContentTemplateId ? studio.templates.find((entry) => entry.id === editingContentTemplateId && !entry.system) : null;
    const template = {
      id: existing?.id || `content-template-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      title: title.slice(0, 60),
      format: contentTemplateFormatInput.value,
      hook: contentTemplateHookInput.value.trim(),
      body: contentTemplateBodyInput.value.trim(),
      system: false,
      updatedAt: new Date().toISOString()
    };
    if (existing) Object.assign(existing, template);
    else studio.templates.push(template);
    saveContentStudioChanges();
    closeContentTemplateEditor();
  }

  function deleteContentTemplateFromEditor() {
    if (!editingContentTemplateId) return;
    const studio = contentStudioState();
    const template = studio.templates.find((entry) => entry.id === editingContentTemplateId && !entry.system);
    if (!template || !window.confirm(`Удалить шаблон «${template.title}»?`)) return;
    studio.templates = studio.templates.filter((entry) => entry.id !== editingContentTemplateId);
    saveContentStudioChanges();
    closeContentTemplateEditor();
  }

  function useContentTemplate(id) {
    const template = contentStudioState().templates.find((entry) => entry.id === id);
    if (!template) return;
    openContentEditor(null, { template });
  }

  function saveContentSpaceName() {
    const name = contentSpaceNameInput.value.trim().slice(0, 32);
    if (!name) {
      contentSpaceNameInput.focus();
      return;
    }
    contentStudioState().name = name;
    saveContentStudioChanges();
  }

  function addContentSetting(kind) {
    const studio = contentStudioState();
    const isPlatform = kind === "platform";
    const input = isPlatform ? newContentPlatform : newContentPillar;
    const key = isPlatform ? "platforms" : "pillars";
    const value = input.value.trim().slice(0, isPlatform ? 20 : 24);
    if (!value) {
      input.focus();
      return;
    }
    if (!studio[key].some((entry) => entry.toLowerCase() === value.toLowerCase())) studio[key].push(value);
    input.value = "";
    saveContentStudioChanges();
  }

  function removeContentSetting(kind, value) {
    const studio = contentStudioState();
    const key = kind === "platform" ? "platforms" : "pillars";
    if (studio[key].length <= 1) return;
    studio[key] = studio[key].filter((entry) => entry !== value);
    saveContentStudioChanges();
  }

  function resetContentStudio() {
    if (!window.confirm("Очистить идеи, аналитику и пользовательские шаблоны контент-пространства? Календари останутся без изменений.")) return;
    state.contentStudio = defaultContentStudio();
    saveContentStudioChanges();
    showContentView("work");
  }

  function saveContentStudioChanges() {
    const updatedAt = new Date().toISOString();
    contentStudioState().updatedAt = updatedAt;
    state.contentStudioUpdatedAt = updatedAt;
    saveState();
    renderContentStudio();
  }

  function renderContentMetricCards(container, values) {
    container.innerHTML = values.map(([label, value, accent]) => `<article class="content-metric-card ${accent ? "is-accent" : ""}"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></article>`).join("");
  }

  function contentMatchesQuery(item, query) {
    if (!query) return true;
    return [item.title, item.platform, item.format, item.pillar, item.hook, item.script, item.nextAction]
      .some((value) => String(value || "").toLowerCase().includes(query));
  }

  function contentUpdatedSort(a, b) {
    return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
  }

  function contentStageName(id) {
    return contentStages.find((stage) => stage.id === id)?.name || "Идея";
  }

  function formatContentNumber(value) {
    const number = Number(value) || 0;
    if (number < 1000) return String(Math.round(number));
    return new Intl.NumberFormat("ru-RU", { notation: "compact", maximumFractionDigits: 1 }).format(number);
  }

  function formatContentDecimal(value) {
    return new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(Number(value) || 0);
  }

  function formatContentDate(key) {
    const parts = String(key || "").split("-").map(Number);
    if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return "Без даты";
    return new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" }).format(new Date(parts[0], parts[1] - 1, parts[2]));
  }

  function contentItemInPeriod(item, period) {
    if (period === "all") return true;
    const source = item.publishDate ? new Date(`${item.publishDate}T12:00:00`) : new Date(item.createdAt);
    const threshold = new Date();
    threshold.setDate(threshold.getDate() - Number(period || 30));
    return Number.isFinite(source.getTime()) && source >= threshold;
  }

  function bestContentGroup(items, key) {
    const groups = new Map();
    items.forEach((item) => {
      const name = item[key] || "Не указано";
      const current = groups.get(name) || { total: 0, count: 0 };
      current.total += item.metrics.views;
      current.count += 1;
      groups.set(name, current);
    });
    return [...groups.entries()]
      .map(([name, value]) => ({ name, average: value.count ? value.total / value.count : 0 }))
      .sort((a, b) => b.average - a.average)[0] || { name: "Нет данных", average: 0 };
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
      saveState({ skipCloud: true });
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

  function loadState() {
    return readStoredState(storageKey);
  }

  function readStoredState(key) {
    try {
      return JSON.parse(localStorage.getItem(key)) || {};
    } catch (error) {
      return {};
    }
  }

  function saveState(options = {}) {
    state.localUpdatedAt = new Date().toISOString();
    localStorage.setItem(storageKey, JSON.stringify(state));
    if (!options.skipCloud) scheduleCloudSave();
  }

  function formatKey(date) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  }

  function formatDate(date) {
    return `${date.getDate()} ${monthNames[date.getMonth()]}`;
  }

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
      navigator.serviceWorker.register("sw.js?v=2.0-dev.4").then((registration) => registration.update()).catch(() => {});
    });
  }
})();
