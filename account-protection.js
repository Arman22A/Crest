(function (root) {
  "use strict";
  const lockStateKey = key => key + ":screen-protection-v2";
  const revokedKey = key => key + ":authorization-blocked-v2";
  const mode = value => [0, -1, 1, 5, 15, 30].includes(Number(value)) ? Number(value) : 0;
  const invalidSession = error => ["session_not_found", "session_expired", "refresh_token_not_found",
    "refresh_token_already_used", "user_not_found", "user_banned"].includes(error?.code) ||
    error?.name === "AuthSessionMissingError";
  function readLock(storage, key) {
    try { return JSON.parse(storage.getItem(lockStateKey(key))) || {}; }
    catch { return {}; }
  }
  function checkLock(setting, record, now, { opening = false, hiddenAt = null } = {}) {
    const minutes = mode(setting);
    if (!minutes) return false;
    if (record.locked) return true;
    if (minutes === -1) return opening || hiddenAt !== null;
    const reference = opening ? record.lastActive : hiddenAt;
    if (reference === null && !opening) return false;
    return !Number.isFinite(reference) || now < reference || now - reference >= minutes * 60000;
  }
  function writeLock(storage, key, locked, now) {
    storage.setItem(lockStateKey(key), JSON.stringify({ locked, lastActive: now }));
  }
  function destroyLocalData(local, session, userId) {
    const key = "crest-user-" + userId;
    for (const storage of [local, session]) {
      for (const name of Object.keys(storage)) {
        if (name === key || name.startsWith(key + ":")) storage.removeItem(name);
      }
    }
    if (local.getItem("crest-active-user-v1") === userId) local.removeItem("crest-active-user-v1");
    if (local.getItem("crest-legacy-claimed-v1") === userId) {
      local.removeItem("month-progress-v1");
      local.removeItem("crest-legacy-claimed-v1");
    }
  }
  root.CrestAccountProtection = { mode, lockStateKey, revokedKey, readLock, checkLock, writeLock, invalidSession, destroyLocalData };
}(globalThis));
