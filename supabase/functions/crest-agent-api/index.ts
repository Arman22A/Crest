import { createClient } from "npm:@supabase/supabase-js@2.110.3";
import { crestAgentOperations, executeAgentAction, parseAgentRequest } from "../_shared/agent-operations.ts";
import { jsonResponse, methodNotAllowed, publicError } from "../_shared/http.ts";
import { HttpError, readJsonRequest } from "../_shared/validation.ts";

const rpc = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false }
});
const mcpProtocol = "2025-03-26";
const argsSchema = (operation: string) => {
  const fields: Record<string, unknown> = {};
  const add = (names: string[]) => names.forEach((name) => {
    fields[name] = { type: ["done", "cancel", "challenge"].includes(name) ? "boolean"
      : name === "value" ? "integer" : name === "habit" ? "object" : "string" };
  });
  let required: string[] = [];
  if (operation.endsWith(".read")) { add(["start", "end"]); required = ["start", "end"]; }
  else if (operation.startsWith("task.")) {
    add(["calendar", "date", "id"]);
    required = operation === "task.create" ? ["date", "title"] : ["date", "id"];
    if (operation === "task.create" || operation === "task.edit") add(["title", "meta", "type", "startTime", "endTime", "challenge", "habitId"]);
    if (operation === "task.move") { add(["to"]); required.push("to"); }
    if (operation === "task.complete") { add(["done"]); required.push("done"); }
  } else if (operation === "habit.manage") add(["habit", "id", "date", "value"]);
  else add(["id", "start", "end", "cancel"]);
  return { type: "object", properties: fields, required, additionalProperties: false };
};
const mcpActions = crestAgentOperations.map((operation) => ({
  name: operation.replaceAll(".", "_"),
  description: `Crest ${operation}`,
  inputSchema: {
    type: "object",
    required: ["args"],
    properties: { args: argsSchema(operation), proposal_id: { type: "string" } },
    additionalProperties: false
  }
}));

async function tokenHash(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer ([0-9a-f]{64})$/i)?.[1];
  if (!token) throw new HttpError(401, "AUTH_REQUIRED", "Agent key required");
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))),
    (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function dispatch(hash: string, body: Record<string, unknown>, transport: "api" | "mcp") {
  const { action, args, proposal } = parseAgentRequest(body);
  const params = { p_hash: hash, p_scope: action, p_args: args, p_proposal: proposal, p_transport: transport };
  const { data: access, error } = await rpc.rpc("crest_agent_begin_transport", params);
  if (error) throw new Error("Agent access service failed");
  if (!access) throw new HttpError(401, "AUTH_REQUIRED", "Agent key invalid or revoked");
  if (access.error) {
    const status = access.error === "RATE_LIMITED" ? 429 : access.error === "STALE_PROPOSAL" ? 409 : 403;
    throw new HttpError(status, access.error, "Agent action denied");
  }
  if (access.proposal_id) return { status: "pending", proposal_id: access.proposal_id };
  if (!access.payload) throw new HttpError(404, "NO_PROGRESS", "No Crest progress found");
  const { result, payload } = executeAgentAction(access.payload, action, args);
  if (payload) {
    const { data: saved, error: saveError } = await rpc.rpc("crest_agent_finish_transport", {
      ...params, p_revision: access.revision, p_payload: payload
    });
    if (saveError?.code === "23514" && saveError.message === "Active rest periods overlap") {
      throw new HttpError(409, "REST_OVERLAP", "Active rest periods overlap");
    }
    if (saveError) throw new Error("Agent save failed");
    if (!saved) throw new HttpError(409, "CONFLICT", "Progress or approval changed");
  }
  return { status: "ok", ...result };
}

async function runMcp(hash: string, body: Record<string, any>) {
  const { data: allowed, error } = await rpc.rpc("crest_agent_transport_allowed", { p_hash: hash, p_transport: "mcp" });
  if (error) throw new Error("Agent access service failed");
  if (!allowed) throw new HttpError(401, "AUTH_REQUIRED", "Agent key invalid or revoked");
  const reply = (result: Record<string, unknown>) => jsonResponse({ jsonrpc: "2.0", id: body.id ?? null, result });
  if (body.jsonrpc !== "2.0" || typeof body.method !== "string") {
    return jsonResponse({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } }, 400);
  }
  if (body.method === "initialize") return reply({
    protocolVersion: mcpProtocol, capabilities: { tools: {} }, serverInfo: { name: "Crest", version: "2.0.0" }
  });
  if (body.method === "notifications/initialized") return new Response(null, { status: 202 });
  if (body.method === "ping") return reply({});
  if (body.method === "tools/list") return reply({ tools: mcpActions });
  if (body.method === "tools/call") {
    const action = crestAgentOperations.find((operation) => operation.replaceAll(".", "_") === body.params?.name);
    try {
      if (!action) throw new HttpError(400, "UNKNOWN_ACTION", "Unknown Crest tool");
      const { args, proposal_id } = body.params?.arguments || {};
      const result = await dispatch(hash, { action, args, ...(proposal_id === undefined ? {} : { proposal_id }) }, "mcp");
      return reply({ content: [{ type: "text", text: JSON.stringify(result) }] });
    } catch (error) {
      const code = error instanceof HttpError ? error.code : "SERVER_ERROR";
      return reply({ isError: true, content: [{ type: "text", text: code }] });
    }
  }
  return jsonResponse({ jsonrpc: "2.0", id: body.id ?? null, error: { code: -32601, message: "Method not found" } });
}

export default {
  async fetch(request: Request) {
    if (request.method !== "POST") return methodNotAllowed({});
    try {
      const origin = request.headers.get("origin");
      if (origin && origin !== "https://arman22a.github.io") {
        throw new HttpError(403, "ORIGIN_DENIED", "Origin is not allowed");
      }
      const hash = await tokenHash(request);
      const body = await readJsonRequest(request, 16384);
      return body.jsonrpc === undefined ? jsonResponse(await dispatch(hash, body, "api")) : await runMcp(hash, body);
    } catch (error) {
      return publicError(error, { "WWW-Authenticate": "Bearer" });
    }
  }
};
