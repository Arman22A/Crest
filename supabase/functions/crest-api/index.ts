import { createClient } from "npm:@supabase/supabase-js@2.110.3";
import { createSupabaseContext } from "npm:@supabase/server@1.4.1";
import webpush from "npm:web-push@3.6.7";
import { HttpError, readJsonRequest, requireCompatibleWriter, validateProgressPayload, validateReminderDays } from "../_shared/validation.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const appUrl = "https://arman22a.github.io/Crest/index.html";

export default { fetch: async (request: Request) => {
  const corsHeaders = cors(request);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405, corsHeaders);

  try {
    const body = await readJsonRequest(request);
    const action = String(body.action || "");

    if (action === "dispatch") {
      await verifyCronSecret(request.headers.get("x-cron-secret") || "");
      return json(await dispatchReminders(), 200, corsHeaders);
    }

    const { data: context, error } = await createSupabaseContext(request, { auth: "user" });
    const userId = context?.userClaims?.id;
    const sessionId = context?.jwtClaims?.session_id;
    if (error || !userId || typeof sessionId !== "string") {
      throw new HttpError(401, "AUTH_REQUIRED", "Session is invalid or expired");
    }
    const { data: isOwner } = await context.supabase.rpc("crest_is_owner");
    if (isOwner !== true) throw new HttpError(403, "ACCESS_DENIED", "Account not authorized");
    if (action === "pull") return await pullProgress(userId, corsHeaders);
    if (action === "push") return await pushProgress(context.supabaseAdmin, userId, sessionId, body, corsHeaders);
    if (action === "subscribe") return await subscribe(userId, body, corsHeaders);
    if (action === "unsubscribe") return await unsubscribe(userId, body, corsHeaders);
    if (action === "test_notification") return await testNotification(userId, body, corsHeaders);
    return json({ error: "Unknown action", code: "UNKNOWN_ACTION" }, 400, corsHeaders);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message, code: error.code }, error.status, corsHeaders);
    const rawCode = isObject(error) ? error.code : null;
    const code = typeof rawCode === "string" && /^[A-Z0-9_]{3,30}$/.test(rawCode) ? rawCode : "INTERNAL";
    console.error("Crest legacy gateway request failed", code);
    return json({ error: "Crest cloud request failed", code: "SERVER_ERROR" }, 500, corsHeaders);
  }
} };

async function pullProgress(userId: string, headers: HeadersInit) {
  const row = await progressRow(userId);
  if (!row) return json({ exists: false, payload: {}, revision: 0, updatedAt: null }, 200, headers);
  const { payload } = restoreLegacyLockedDays(isObject(row.payload) ? row.payload : {});
  return json({ exists: true, payload, revision: row.revision, updatedAt: row.updated_at }, 200, headers);
}

async function pushProgress(admin: any, userId: string, sessionId: string, body: Record<string, unknown>, headers: HeadersInit) {
  const incoming = restoreLegacyLockedDays(validateProgressPayload(body.payload)).payload;
  const reminderDays = body.reminderDays === undefined ? undefined : validateReminderDays(body.reminderDays);
  const baseRevision = body.baseRevision ?? 0;
  if (typeof baseRevision !== "number" || !Number.isSafeInteger(baseRevision) || baseRevision < 0) {
    throw new HttpError(400, "INVALID_PAYLOAD", "Invalid base revision");
  }
  const accountCurrent = await progressRow(userId, admin);
  const generation = body.clientGeneration === 2 ? 2 : 1;
  requireCompatibleWriter(accountCurrent?.payload ?? null, generation);
  requireCompatibleWriter(incoming, generation);
  const expected = Number(accountCurrent?.revision || 0);
  if (baseRevision !== expected) return json({
    error: "Progress changed on another device", code: "REVISION_CONFLICT", payload: accountCurrent?.payload || {},
    revision: expected, updatedAt: accountCurrent?.updated_at || null
  }, 409, headers);
  let current = accountCurrent ? {
    ...accountCurrent,
    payload: restoreLegacyLockedDays(isObject(accountCurrent.payload) ? accountCurrent.payload : {}).payload
  } : accountCurrent;
  let legacySyncId = "";
  const legacyCode = String(body.legacyCode || "").trim();
  if (legacyCode.length >= 8) {
    const candidateLegacySyncId = await sha256(legacyCode);
    const legacy = await legacyProgressRow(admin, candidateLegacySyncId);
    if (legacy) {
      legacySyncId = candidateLegacySyncId;
      current = accountCurrent ? {
        payload: mergeProgress(accountCurrent.payload || {}, legacy.payload || {}, false),
        revision: Math.max(Number(accountCurrent.revision) || 0, Number(legacy.revision) || 0),
        updated_at: accountCurrent.updated_at
      } : legacy;
    }
  }
  const payload = current
    ? mergeProgress(current.payload || {}, incoming, !legacySyncId)
    : incoming;
  validateProgressPayload(payload);
  const { data: saved, error } = await admin.rpc("crest_commit_progress", {
    p_user_id: userId, p_session_id: sessionId, p_base_revision: baseRevision, p_payload: payload,
    ...(legacySyncId ? { p_legacy_sync_id: legacySyncId } : {})
  }).single();
  if (error?.code === "42501") throw new HttpError(403, "ACCESS_DENIED", "Session not authorized");
  if (error?.code === "23514" && error.message === "Active rest periods overlap") {
    throw new HttpError(409, "REST_OVERLAP", "Active rest periods overlap");
  }
  if (error || !saved) throw error || new Error("Missing progress acknowledgement");
  const { current_revision: revision, server_updated_at: updatedAt } = saved;
  if (saved.result_status !== "saved") return json({
    error: "Progress was not saved", code: saved.result_status === "legacy_claimed" ? "LEGACY_ALREADY_IMPORTED" : "REVISION_CONFLICT",
    payload: saved.server_payload || {}, revision, updatedAt
  }, 409, headers);

  let remindersUpdated = true;
  if (reminderDays !== undefined) {
    const { error: reminderError } = await admin
      .from("push_subscriptions")
      .update({ reminder_days: reminderDays, updated_at: updatedAt })
      .eq("user_id", userId);
    remindersUpdated = !reminderError;
  }

  return json({ exists: true, payload, revision, updatedAt, remindersUpdated }, 200, headers);
}

async function subscribe(userId: string, body: Record<string, unknown>, headers: HeadersInit) {
  if (!await progressRow(userId)) return json({ error: "Sync account first", code: "NOT_FOUND" }, 404, headers);
  const syncId = userSyncId(userId);
  const subscription = isObject(body.subscription) ? body.subscription : null;
  const endpoint = subscription && typeof subscription.endpoint === "string" ? subscription.endpoint : "";
  if (!endpoint) return json({ error: "Invalid subscription", code: "INVALID_SUBSCRIPTION" }, 400, headers);

  const row = {
    sync_id: syncId,
    user_id: userId,
    endpoint,
    subscription,
    device_name: safeText(body.deviceName, "Crest", 40),
    timezone: safeText(body.timezone, "Europe/Moscow", 80),
    morning_time: safeTime(body.morningTime, "10:00"),
    evening_time: safeTime(body.eveningTime, "16:00"),
    reminder_days: isObject(body.reminderDays) ? body.reminderDays : {},
    enabled: true,
    updated_at: new Date().toISOString()
  };
  const { error } = await supabase.from("push_subscriptions").upsert(row, { onConflict: "endpoint" });
  if (error) throw error;
  return json({ ok: true }, 200, headers);
}

async function unsubscribe(userId: string, body: Record<string, unknown>, headers: HeadersInit) {
  const endpoint = String(body.endpoint || "");
  if (endpoint) {
    const { error } = await supabase
      .from("push_subscriptions")
      .delete()
      .eq("user_id", userId)
      .eq("endpoint", endpoint);
    if (error) throw error;
  }
  return json({ ok: true }, 200, headers);
}

async function testNotification(userId: string, body: Record<string, unknown>, headers: HeadersInit) {
  const endpoint = String(body.endpoint || "");
  const query = supabase.from("push_subscriptions").select("*").eq("user_id", userId).eq("enabled", true);
  const { data, error } = endpoint ? await query.eq("endpoint", endpoint).maybeSingle() : await query.limit(1).maybeSingle();
  if (error) throw error;
  if (!data) return json({ error: "Subscription not found", code: "NOT_FOUND" }, 404, headers);
  await sendPush(data.subscription, {
    title: "Crest работает",
    body: "Тестовое уведомление доставлено. Напоминания готовы.",
    tag: "crest-test",
    incompleteCount: 0,
    url: appUrl
  });
  return json({ ok: true }, 200, headers);
}

async function dispatchReminders() {
  const { data: subscriptions, error } = await supabase
    .from("push_subscriptions")
    .select("*")
    .eq("enabled", true);
  if (error) throw error;

  let sent = 0;
  let removed = 0;
  for (const subscription of subscriptions || []) {
    const local = localClock(new Date(), subscription.timezone);
    const morningDue = dueNow(local.time, subscription.morning_time) && subscription.last_morning_sent_on !== local.date;
    const eveningDue = dueNow(local.time, subscription.evening_time) && subscription.last_evening_sent_on !== local.date;
    if (!morningDue && !eveningDue) continue;

    const slot = morningDue ? "morning" : "evening";
    const day = subscription.reminder_days?.[local.date];
    const incomplete = Array.isArray(day?.incomplete) ? day.incomplete : [];
    const sentColumn = slot === "morning" ? "last_morning_sent_on" : "last_evening_sent_on";

    if (incomplete.length > 0) {
      const names = incomplete.slice(0, 3).map((task: Record<string, unknown>) => String(task.title || "задача"));
      const extra = incomplete.length > 3 ? ` и ещё ${incomplete.length - 3}` : "";
      const payload = {
        title: slot === "morning" ? "План на сегодня" : "Задачи ещё ждут",
        body: slot === "morning"
          ? `${incomplete.length} незавершённых: ${names.join(", ")}${extra}.`
          : `Осталось ${incomplete.length}: ${names.join(", ")}${extra}.`,
        tag: `crest-${slot}-${local.date}`,
        incompleteCount: incomplete.length,
        url: `${appUrl}?date=${local.date}`
      };
      try {
        await sendPush(subscription.subscription, payload);
        sent += 1;
      } catch (pushError) {
        const status = Number((pushError as { statusCode?: number }).statusCode) || 0;
        if (status === 404 || status === 410) {
          await supabase.from("push_subscriptions").delete().eq("id", subscription.id);
          removed += 1;
          continue;
        }
        console.error("Push failed", status, pushError);
        continue;
      }
    }

    await supabase
      .from("push_subscriptions")
      .update({ [sentColumn]: local.date, updated_at: new Date().toISOString() })
      .eq("id", subscription.id);
  }
  return { ok: true, sent, removed };
}

async function sendPush(subscription: Record<string, unknown>, payload: Record<string, unknown>) {
  const secrets = await serverSecrets(["vapid_public_key", "vapid_private_key"]);
  webpush.setVapidDetails("mailto:arman22a@users.noreply.github.com", secrets.vapid_public_key, secrets.vapid_private_key);
  return await webpush.sendNotification(subscription, JSON.stringify(payload), { TTL: 300 });
}

async function verifyCronSecret(secret: string) {
  if (!secret) throw new Error("Missing scheduler secret");
  const secrets = await serverSecrets(["cron_secret_hash"]);
  if (await sha256(secret) !== secrets.cron_secret_hash) throw new Error("Invalid scheduler secret");
}

async function serverSecrets(names: string[]) {
  const { data, error } = await supabase.from("crest_server_secrets").select("name,value").in("name", names);
  if (error) throw error;
  const result = Object.fromEntries((data || []).map((item) => [item.name, item.value]));
  if (names.some((name) => !result[name])) throw new Error("Server secret is missing");
  return result;
}

async function progressRow(userId: string, client = supabase) {
  const { data, error } = await client
    .from("progress_sync")
    .select("payload,revision,updated_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function legacyProgressRow(client: any, syncId: string) {
  const { data, error } = await client
    .from("progress_sync")
    .select("payload,revision,updated_at")
    .eq("sync_id", syncId)
    .is("user_id", null)
    .maybeSingle();
  if (error) throw error;
  return data;
}

function userSyncId(userId: string) {
  return `user:${userId}`;
}

function mergeProgress(server: Record<string, unknown>, incoming: Record<string, unknown>, revisionsMatch: boolean) {
  const restoredServer = restoreLegacyLockedDays(server).payload;
  const restoredIncoming = restoreLegacyLockedDays(incoming).payload;
  const merged: Record<string, unknown> = revisionsMatch
    ? { ...restoredIncoming }
    : { ...restoredServer, ...restoredIncoming };
  merged.dayPlans = mergeUpdatedMap(restoredServer.dayPlans, restoredIncoming.dayPlans, revisionsMatch);
  merged.calendarData = mergeCalendarData(
    restoredServer.calendarData,
    restoredIncoming.calendarData,
    revisionsMatch
  );

  const dateKeys = new Set([...Object.keys(restoredServer), ...Object.keys(restoredIncoming)].filter(isDateKey));
  for (const key of dateKeys) {
    merged[key] = revisionsMatch
      ? restoredIncoming[key]
      : newer(restoredServer[key], restoredIncoming[key]);
  }

  chooseSection(merged, restoredServer, restoredIncoming, "goals", "goalsUpdatedAt", revisionsMatch);
  chooseSection(merged, restoredServer, restoredIncoming, "profileName", "profileUpdatedAt", revisionsMatch);
  chooseSection(merged, restoredServer, restoredIncoming, "profilePhoto", "profileUpdatedAt", revisionsMatch);
  chooseSection(merged, restoredServer, restoredIncoming, "profilePhotoVersion", "profileUpdatedAt", revisionsMatch);
  chooseSection(merged, restoredServer, restoredIncoming, "theme", "themeUpdatedAt", revisionsMatch);
  chooseSection(merged, restoredServer, restoredIncoming, "calendars", "calendarsUpdatedAt", revisionsMatch);
  chooseSection(merged, restoredServer, restoredIncoming, "taskTypes", "taskTypesUpdatedAt", revisionsMatch);
  chooseSection(merged, restoredServer, restoredIncoming, "activeCalendarId", "activeCalendarUpdatedAt", revisionsMatch);
  chooseSection(merged, restoredServer, restoredIncoming, "contentStudio", "contentStudioUpdatedAt", revisionsMatch);
  for (const field of ["reminderMorning", "reminderEvening", "reminderTimezone"]) {
    chooseSection(merged, restoredServer, restoredIncoming, field, "reminderUpdatedAt", revisionsMatch);
  }
  delete merged.lockedDays;
  merged.schemaVersion = Math.max(Number(merged.schemaVersion) || 0, 33);
  return merged;
}

function restoreLegacyLockedDays(value: Record<string, unknown>) {
  const payload: Record<string, unknown> = { ...value };
  const hadLockedDays = Object.prototype.hasOwnProperty.call(payload, "lockedDays");
  const lockedDays = isObject(payload.lockedDays) ? payload.lockedDays : {};
  const keys = Object.keys(lockedDays);
  delete payload.lockedDays;
  if (!keys.length) return { payload, changed: hadLockedDays };

  const dayPlans = isObject(payload.dayPlans) ? { ...payload.dayPlans } : {};
  const migrationTime = new Date().toISOString();

  for (const key of keys) {
    const snapshot = isObject(lockedDays[key]) ? lockedDays[key] : null;
    if (!snapshot || !isDateKey(key)) continue;
    const existingPlan = isObject(dayPlans[key]) ? dayPlans[key] : {};
    const restoredAt = typeof snapshot.lockedAt === "string" ? snapshot.lockedAt : migrationTime;
    dayPlans[key] = {
      ...existingPlan,
      ...(typeof snapshot.focus === "string" ? { focus: snapshot.focus } : {}),
      ...(Array.isArray(snapshot.tasks) ? { tasks: snapshot.tasks } : {}),
      updatedAt: restoredAt
    };
    if (isObject(snapshot.entry)) {
      payload[key] = { ...snapshot.entry, updatedAt: restoredAt };
    }
  }

  payload.dayPlans = dayPlans;
  payload.schemaVersion = Math.max(Number(payload.schemaVersion) || 0, 33);
  return { payload, changed: true };
}

function mergeCalendarData(serverValue: unknown, incomingValue: unknown, revisionsMatch: boolean) {
  const server = isObject(serverValue) ? serverValue : {};
  const incoming = isObject(incomingValue) ? incomingValue : {};
  if (revisionsMatch) return { ...incoming };
  const result: Record<string, unknown> = {};
  for (const calendarId of new Set([...Object.keys(server), ...Object.keys(incoming)])) {
    const left = isObject(server[calendarId]) ? server[calendarId] : {};
    const right = isObject(incoming[calendarId]) ? incoming[calendarId] : {};
    if (!(calendarId in server)) {
      result[calendarId] = right;
      continue;
    }
    if (!(calendarId in incoming)) {
      result[calendarId] = left;
      continue;
    }
    const mergedStore: Record<string, unknown> = { ...left, ...right };
    mergedStore.dayPlans = mergeUpdatedMap(left.dayPlans, right.dayPlans, false);
    mergedStore.entries = mergeUpdatedMap(left.entries, right.entries, false);
    const leftTime = Date.parse(String(left.updatedAt || "")) || 0;
    const rightTime = Date.parse(String(right.updatedAt || "")) || 0;
    mergedStore.updatedAt = rightTime >= leftTime ? right.updatedAt : left.updatedAt;
    result[calendarId] = mergedStore;
  }
  return result;
}

function mergeUpdatedMap(serverValue: unknown, incomingValue: unknown, revisionsMatch: boolean) {
  const server = isObject(serverValue) ? serverValue : {};
  const incoming = isObject(incomingValue) ? incomingValue : {};
  if (revisionsMatch) return { ...incoming };
  const result: Record<string, unknown> = {};
  for (const key of new Set([...Object.keys(server), ...Object.keys(incoming)])) {
    result[key] = newer(server[key], incoming[key]);
  }
  return result;
}

function newer(left: unknown, right: unknown) {
  if (right === undefined) return left;
  if (left === undefined) return right;
  const leftTime = Date.parse(isObject(left) ? String(left.updatedAt || "") : "") || 0;
  const rightTime = Date.parse(isObject(right) ? String(right.updatedAt || "") : "") || 0;
  return rightTime >= leftTime ? right : left;
}

function chooseSection(
  target: Record<string, unknown>,
  server: Record<string, unknown>,
  incoming: Record<string, unknown>,
  field: string,
  timestampField: string,
  revisionsMatch: boolean
) {
  if (revisionsMatch) {
    target[field] = incoming[field];
    target[timestampField] = incoming[timestampField];
    return;
  }
  const serverTime = Date.parse(String(server[timestampField] || "")) || 0;
  const incomingTime = Date.parse(String(incoming[timestampField] || "")) || 0;
  if (incomingTime >= serverTime) {
    target[field] = incoming[field];
    target[timestampField] = incoming[timestampField];
  } else {
    target[field] = server[field];
    target[timestampField] = server[timestampField];
  }
}

function localClock(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone || "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return { date: `${values.year}-${values.month}-${values.day}`, time: `${values.hour}:${values.minute}` };
}

function dueNow(current: string, target: string) {
  const currentMinutes = toMinutes(current);
  const targetMinutes = toMinutes(String(target || "").slice(0, 5));
  return currentMinutes >= targetMinutes && currentMinutes < targetMinutes + 2;
}

function toMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function safeTime(value: unknown, fallback: string) {
  const text = String(value || "");
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(text) ? text : fallback;
}

function safeText(value: unknown, fallback: string, max: number) {
  const text = String(value || "").trim();
  return (text || fallback).slice(0, max);
}

function isDateKey(key: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(key);
}

function isObject(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cors(request: Request) {
  const origin = request.headers.get("origin") || "";
  const allowed = origin === "https://arman22a.github.io" || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin);
  return {
    "Access-Control-Allow-Origin": allowed ? origin : "https://arman22a.github.io",
    "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-cron-secret",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };
}

function json(body: Record<string, unknown>, status = 200, headers: HeadersInit = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}
