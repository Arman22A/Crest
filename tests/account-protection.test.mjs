import test from "node:test";
import assert from "node:assert/strict";
import "../account-protection.js";

const p = globalThis.CrestAccountProtection;
const storage = values => Object.assign(Object.create(Object.defineProperties({}, {
  getItem: { value(key) { return this[key] ?? null; } },
  setItem: { value(key, value) { this[key] = value; } },
  removeItem: { value(key) { delete this[key]; } }
})), values);

test("timed locks persist and fail closed at their threshold or after clock rollback", () => {
  const key = "test", now = 5_000_000, disk = storage();
  for (const minutes of [1, 5, 15, 30]) {
    p.writeLock(disk, key, false, now);
    const record = p.readLock(disk, key);
    assert.equal(p.checkLock(minutes, record, now + minutes * 60_000 - 1, { opening: true }), false);
    assert.equal(p.checkLock(minutes, record, now + minutes * 60_000, { opening: true }), true);
    assert.equal(p.checkLock(minutes, record, now - 1, { opening: true }), true);
    p.writeLock(disk, key, true, now);
    assert.equal(p.checkLock(minutes, p.readLock(disk, key), now + 1, { opening: true }), true);
  }
  assert.equal(p.checkLock(-1, {}, now, { opening: true }), true);
  assert.equal(p.checkLock(-1, {}, now, { hiddenAt: now - 5 }), true);
  assert.equal(p.checkLock(0, { locked: true }, now, { opening: true }), false);
});

test("only authoritative authentication failures invalidate the local authorization", () => {
  for (const code of ["session_expired", "session_not_found", "refresh_token_not_found"]) assert.ok(p.invalidSession({ code }));
  for (const error of [new TypeError("fetch failed"), { status: 503 }, { status: 401 }, { code: "ORIGIN_DENIED" }]) {
    assert.equal(p.invalidSession(error), false);
  }
});

test("account erase clears snapshots, backups, lock state and claimed legacy data only", () => {
  const local = storage({ "crest-user-a": "progress", "crest-user-a:backups-v2": "backup",
    "crest-user-a:calendar-view-v2": "view", "crest-user-a:lock-v2": "5", "crest-user-a:future": "data",
    "crest-user-ab": "other", "crest-user-ab:backups-v2": "other backup", "unrelated": "data",
    "crest-active-user-v1": "a", "crest-legacy-claimed-v1": "a", "month-progress-v1": "legacy" });
  const session = storage({ "crest-user-a:unlocked": "1", "crest-user-ab:unlocked": "1" });
  p.destroyLocalData(local, session, "a");
  assert.deepEqual({ ...local }, { "crest-user-ab": "other", "crest-user-ab:backups-v2": "other backup", "unrelated": "data" });
  assert.deepEqual({ ...session }, { "crest-user-ab:unlocked": "1" });
});
