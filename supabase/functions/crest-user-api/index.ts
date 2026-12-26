import { createSupabaseContext } from "npm:@supabase/server@1.4.1";
import webpush from "npm:web-push@3.6.7";
import { corsHeaders, jsonResponse, methodNotAllowed, preflight, publicError } from "../_shared/http.ts";
import { serverSecrets } from "../_shared/server-secrets.ts";
import { pushFailure, testPushCopy } from "../_shared/reminders.ts";
import {
  HttpError,
  readJsonRequest,
  requireCompatibleWriter,
  validateUserAction
} from "../_shared/validation.ts";

const RATE_LIMITED_ACTIONS = new Set(["pull", "push", "restore", "restore_status", "restore_cancel", "subscribe", "unsubscribe", "test_notification"]);

export default {
  async fetch(request: Request) {
    if (request.method === "OPTIONS") return preflight(request);
    const cors = corsHeaders(request);
    if (!cors.allowed) return jsonResponse({ error: "Origin is not allowed", code: "ORIGIN_DENIED" }, 403, cors.headers);
    if (request.method !== "POST") return methodNotAllowed(cors.headers);

    const { data: context, error: authError } = await createSupabaseContext(request, { auth: "user" });
    if (authError || !context?.userClaims?.id) {
      return jsonResponse({ error: "Sign in required", code: "AUTH_REQUIRED" }, 401, cors.headers);
    }

    try {
      await requireOwner(context.supabase);
      const body = await readJsonRequest(request);
      const input = validateUserAction(body);
      if (!RATE_LIMITED_ACTIONS.has(input.action)) throw new HttpError(400, "UNKNOWN_ACTION", "Unknown action");
      await consumeRateLimit(context.supabase, input.action === "restore_status" ? "pull"
        : input.action === "restore" || input.action === "restore_cancel" ? "future_expensive" : input.action);

      if (input.action === "pull") return await pullProgress(context.supabase, cors.headers,
        context.supabaseAdmin, context.userClaims.id, input.operationId);
      if (input.action === "restore" || input.action === "restore_status" || input.action === "restore_cancel") {
        const sessionId = context.jwtClaims?.session_id;
        if (typeof sessionId !== "string") throw new HttpError(401, "AUTH_REQUIRED", "Session required");
        const { data, error } = await context.supabaseAdmin.rpc("crest_restore_progress", {
          p_user_id: context.userClaims.id, p_session_id: sessionId, p_operation_id: input.operationId,
          p_action: input.action, p_base_revision: input.action === "restore" ? input.baseRevision : null,
          p_payload: input.action === "restore" ? input.payload : null
        }).single();
        if (error?.code === "42501") throw new HttpError(403, "ACCESS_DENIED", "Session not authorized");
        if (error?.code === "23514" && error.message.includes("progress_sync_payload_size_check")) {
          throw new HttpError(413, "PAYLOAD_TOO_LARGE", "Restore payload exceeds the database size limit");
        }
        if (error) console.error("crest restore database failure", { code: error.code });
        if (error || !data) throw databaseError();
        return jsonResponse(data, 200, cors.headers);
      }
      if (input.action === "push") return await pushProgress(context.supabase, context.supabaseAdmin,
        context.userClaims.id, context.jwtClaims?.session_id, input, cors.headers);
      if (input.action === "subscribe") return await subscribe(context.supabase, context.userClaims.id, input, cors.headers);
      if (input.action === "unsubscribe") return await unsubscribe(context.supabase, input.endpoint, cors.headers);
      return await testNotification(context.supabase, context.supabaseAdmin, input.endpoint, cors.headers);
    } catch (error) {
      logSafeFailure(error);
      return publicError(error, cors.headers);
    }
  }
};

async function receipt(admin: any, userId: string, operationId?: string) {
  if (!operationId) return {};
  const { data, error } = await admin.rpc("crest_sync_receipt", { p_user_id: userId, p_operation_id: operationId });
  if (error || (data !== null && !Number.isSafeInteger(data))) throw databaseError();
  return { operationId, appliedRevision: data };
}

async function pullProgress(supabase: any, headers: HeadersInit, admin: any, userId: string, operationId?: string) {
  const { data, error } = await supabase
    .from("progress_sync")
    .select("payload,revision,updated_at")
    .maybeSingle();
  if (error) throw databaseError();
  if (!data) return jsonResponse({ exists: false, payload: {}, revision: 0, updatedAt: null }, 200, headers);
  return jsonResponse({
    exists: true,
    ...await receipt(admin, userId, operationId),
    payload: data.payload,
    revision: Number(data.revision),
    updatedAt: data.updated_at
  }, 200, headers);
}

async function pushProgress(
  supabase: any,
  admin: any,
  userId: string,
  sessionId: unknown,
  input: {
    baseRevision: number;
    payload: Record<string, unknown>;
    clientGeneration: number;
    operationId?: string;
    reminderDays?: Record<string, unknown>;
  },
  headers: HeadersInit
) {
  if (typeof sessionId !== "string") throw new HttpError(401, "AUTH_REQUIRED", "Session required");
  if (input.clientGeneration < 2) {
    const { data: current, error } = await supabase.from("progress_sync").select("payload,revision,updated_at").maybeSingle();
    if (error) throw databaseError();
    requireCompatibleWriter(current?.payload ?? null, input.clientGeneration);
    requireCompatibleWriter(input.payload, input.clientGeneration);
    // Bind the compatibility decision to the revision actually inspected.
    if (input.baseRevision !== Number(current?.revision ?? 0)) {
      return revisionConflict(current?.revision, current?.updated_at, current?.payload, headers);
    }
  }
  const { data, error } = await admin
    .rpc(input.operationId ? "crest_commit_tracked" : "crest_commit_progress", {
      ...(input.operationId ? { p_operation_id: input.operationId } : {}),
      p_user_id: userId,
      p_session_id: sessionId,
      p_base_revision: input.baseRevision,
      p_payload: input.payload
    })
    .single();
  if (error?.code === "42501") throw new HttpError(403, "ACCESS_DENIED", "Session not authorized");
  if (error?.code === "23514" && error.message === "Active rest periods overlap") {
    throw new HttpError(409, "REST_OVERLAP", "Active rest periods overlap");
  }
  if (error || !data) throw databaseError();

  if (data.result_status === "conflict") {
    return revisionConflict(data.current_revision, data.server_updated_at, data.server_payload, headers,
      await receipt(admin, userId, input.operationId));
  }

  let remindersUpdated = true;
  if (input.reminderDays) {
    const reminderUpdate = await supabase
      .from("push_subscriptions")
      .update({ reminder_days: input.reminderDays, updated_at: new Date().toISOString() }).eq("user_id", userId);
    remindersUpdated = !reminderUpdate.error;
  }

  return jsonResponse({
    exists: true,
    payload: data.server_payload,
    revision: Number(data.current_revision),
    updatedAt: data.server_updated_at,
    remindersUpdated
  }, 200, headers);
}

function revisionConflict(revision: unknown, updatedAt: unknown, payload: unknown, headers: HeadersInit, proof = {}) {
  return jsonResponse({
    ...proof,
    error: "Progress changed on another device", code: "REVISION_CONFLICT",
    exists: Number(revision) > 0, payload: payload || {}, revision: Number(revision) || 0, updatedAt: updatedAt || null
  }, 409, headers);
}

async function subscribe(
  supabase: any,
  userId: string,
  input: {
    subscription: Record<string, unknown>;
    deviceName: string;
    timezone: string;
    morningTime: string;
    eveningTime: string;
    reminderDays: Record<string, unknown>;
    privacyMode: "neutral" | "detailed";
    deviceLocale: "ru" | "en";
  },
  headers: HeadersInit
) {
  const syncId = `user:${userId}`;
  const progress = await supabase.from("progress_sync").select("sync_id,payload").maybeSingle();
  if (progress.error) throw databaseError();
  if (!progress.data) throw new HttpError(404, "NOT_FOUND", "Sync account first");

  const confirmed = progress.data.payload || {};
  const row = {
    sync_id: syncId,
    user_id: userId,
    endpoint: String(input.subscription.endpoint),
    subscription: input.subscription,
    device_name: input.deviceName,
    timezone: confirmed.reminderTimezone || input.timezone,
    morning_time: confirmed.reminderMorning || input.morningTime,
    evening_time: confirmed.reminderEvening || input.eveningTime,
    reminder_days: input.reminderDays,
    privacy_mode: confirmed.notificationPrivacy || input.privacyMode,
    device_locale: input.deviceLocale,
    notification_locale: confirmed.uiLanguage === "system" ? input.deviceLocale : confirmed.uiLanguage === "en" ? "en" : "ru",
    enabled: true,
    updated_at: new Date().toISOString()
  };
  const { error } = await supabase.from("push_subscriptions").upsert(row, { onConflict: "endpoint" });
  if (error) throw databaseError();
  return jsonResponse({ ok: true }, 200, headers);
}

async function unsubscribe(supabase: any, endpoint: string, headers: HeadersInit) {
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  if (error) throw databaseError();
  return jsonResponse({ ok: true }, 200, headers);
}

async function testNotification(supabase: any, supabaseAdmin: any, endpoint: string, headers: HeadersInit) {
  const { data, error } = await supabase
    .from("push_subscriptions")
    .select("subscription,notification_locale")
    .eq("endpoint", endpoint)
    .eq("enabled", true)
    .maybeSingle();
  if (error) throw databaseError();
  if (!data) throw new HttpError(404, "NOT_FOUND", "Subscription not found");

  try {
    await sendPush(supabaseAdmin, data.subscription, {
      ...testPushCopy(data.notification_locale),
      tag: "crest-test",
      incompleteCount: 0,
      url: appUrl()
    });
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (pushFailure(error) !== "expired") {
      throw new HttpError(502, "PUSH_DELIVERY_FAILED", "Push service did not accept the notification");
    }
    const { error: cleanupError } = await supabase.from("push_subscriptions").delete()
      .eq("endpoint", endpoint).eq("subscription", JSON.stringify(data.subscription));
    if (cleanupError) throw databaseError();
    throw new HttpError(410, "PUSH_SUBSCRIPTION_EXPIRED", "Push subscription has expired");
  }
  return jsonResponse({ ok: true }, 200, headers);
}

async function consumeRateLimit(supabase: any, action: string) {
  const { data, error } = await supabase.rpc("crest_consume_rate_limit", { p_action: action });
  if (error) throw databaseError();
  if (data !== true) throw new HttpError(429, "RATE_LIMITED", "Too many requests");
}

async function requireOwner(supabase: any) {
  const { data, error } = await supabase.rpc("crest_is_owner");
  if (error) throw databaseError();
  if (data !== true) throw new HttpError(403, "OWNER_REQUIRED", "Crest owner access required");
}

async function sendPush(
  supabaseAdmin: any,
  subscription: Record<string, unknown>,
  payload: Record<string, unknown>
) {
  const secrets = await serverSecrets(supabaseAdmin, ["vapid_public_key", "vapid_private_key"]);
  const subject = Deno.env.get("VAPID_SUBJECT") || "mailto:arman22a@users.noreply.github.com";
  webpush.setVapidDetails(subject, secrets.vapid_public_key, secrets.vapid_private_key);
  await webpush.sendNotification(subscription as any, JSON.stringify(payload), { TTL: 300, timeout: 5000 });
}

function appUrl() {
  return Deno.env.get("CREST_APP_URL") || "https://arman22a.github.io/Crest/index.html";
}

function databaseError() {
  return new HttpError(500, "DATABASE_ERROR", "Cloud storage is temporarily unavailable");
}

function logSafeFailure(error: unknown) {
  const code = error instanceof HttpError ? error.code : "UNEXPECTED_ERROR";
  console.error("crest-user-api request failed", { code });
}
