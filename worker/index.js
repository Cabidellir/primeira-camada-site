const JSON_HEADERS = Object.freeze({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
const SERVICE = "Luminária personalizada com 5 fotografias — €59,90";

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...extra } });
}

function cleanText(value, maximum) {
  return typeof value === "string" ? value.trim().slice(0, maximum) : "";
}

function authorized(request, env) {
  const value = request.headers.get("authorization") || "";
  return Boolean(env.N8N_INGEST_TOKEN) && value === `Bearer ${env.N8N_INGEST_TOKEN}`;
}

function validateIntake(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "Pedido inválido";
  if (!/^[a-f0-9]{32}$/.test(input.request_id || "")) return "Referência inválida";
  if (input.service !== SERVICE || input.review_only !== true) return "Serviço inválido";
  if (input._gotcha) return "Pedido rejeitado";
  if (!cleanText(input.application, 3000)) return "Descreva a aplicação";
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 10) return "Quantidade inválida";
  if (input.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) return "Email inválido";
  if (!Array.isArray(input.reference_files) || input.reference_files.length > 10) return "Referências inválidas";
  if (input.reference_files.some((name) => typeof name !== "string" || !name || name.length > 180 || /[\\/]/.test(name))) return "Nome de ficheiro inválido";
  return "";
}

function normalize(input) {
  return {
    request_id: input.request_id,
    service: SERVICE,
    name: cleanText(input.name, 120),
    company: cleanText(input.company, 160),
    email: cleanText(input.email, 200),
    postal_code: cleanText(input.postal_code, 32),
    desired_date: cleanText(input.desired_date, 32),
    quantity: input.quantity,
    application: cleanText(input.application, 3000),
    dimensions: cleanText(input.dimensions, 500),
    environment: cleanText(input.environment, 700),
    notes: cleanText(input.notes, 2000),
    reference_files: input.reference_files.map((name) => cleanText(name, 180)),
    request_summary: cleanText(input.request_summary, 10000),
    language: input.language === "en" ? "en" : "pt",
    review_only: true
  };
}

async function digest(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function intake(request, env) {
  if ((request.headers.get("content-length") || "0") > 32768) return json({ accepted: false, error: "Pedido demasiado grande" }, 413);
  let input;
  try { input = await request.json(); } catch { return json({ accepted: false, error: "JSON inválido" }, 400); }
  const error = validateIntake(input);
  if (error) return json({ accepted: false, error }, 422);
  const payload = normalize(input);
  const payloadHash = await digest(payload);
  const existing = await env.ORDERS.prepare("SELECT request_id, status, payload_hash FROM orders WHERE request_id = ?1").bind(payload.request_id).first();
  if (existing && existing.payload_hash !== payloadHash) return json({ accepted: false, error: "Referência já utilizada com dados diferentes" }, 409);
  if (existing) return json({ accepted: true, reused: true, request_reference: existing.request_id, status: existing.status, review_required: true, external_actions_executed: false });
  const now = new Date().toISOString();
  await env.ORDERS.prepare("INSERT INTO orders (request_id, status, payload_hash, payload_json, created_at, updated_at) VALUES (?1, 'new', ?2, ?3, ?4, ?4)")
    .bind(payload.request_id, payloadHash, JSON.stringify(payload), now).run();
  return json({ accepted: true, reused: false, request_reference: payload.request_id, status: "new", review_required: true, external_actions_executed: false }, 202);
}

async function listOrders(request, env) {
  if (!authorized(request, env)) return json({ error: "Não autorizado" }, 401);
  const url = new URL(request.url);
  const status = url.searchParams.get("status") || "new";
  const result = await env.ORDERS.prepare("SELECT request_id, status, payload_json, created_at, updated_at FROM orders WHERE status = ?1 ORDER BY created_at ASC LIMIT 50").bind(status).all();
  return json({ orders: result.results.map((row) => ({ ...row, payload: JSON.parse(row.payload_json), payload_json: undefined })) });
}

async function markImported(request, env, requestId) {
  if (!authorized(request, env)) return json({ error: "Não autorizado" }, 401);
  if (!/^[a-f0-9]{32}$/.test(requestId)) return json({ error: "Referência inválida" }, 422);
  const now = new Date().toISOString();
  const result = await env.ORDERS.prepare("UPDATE orders SET status = 'imported', updated_at = ?2 WHERE request_id = ?1 AND status = 'new'").bind(requestId, now).run();
  return json({ updated: result.meta.changes === 1, request_reference: requestId, status: result.meta.changes === 1 ? "imported" : "unchanged" });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin) return json({ error: "Origem não autorizada" }, 403);
    if (request.method === "POST" && url.pathname === "/api/intake/lithophane") return intake(request, env);
    if (request.method === "GET" && url.pathname === "/api/orders") return listOrders(request, env);
    const imported = url.pathname.match(/^\/api\/orders\/([a-f0-9]{32})\/imported$/);
    if (request.method === "POST" && imported) return markImported(request, env, imported[1]);
    if (url.pathname.startsWith("/api/")) return json({ error: "Não encontrado" }, 404);
    return env.ASSETS.fetch(request);
  }
};
