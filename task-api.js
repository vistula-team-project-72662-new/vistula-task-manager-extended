// Shared by the browser client and the service worker. No server runtime is required.
const resources = {
  tasks: { fields: ["title", "description", "completed", "category_id"], required: ["title", "category_id"] },
  categories: { fields: ["name"], required: ["name"] }
};

function json(status, data, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers }
  });
}

function failure(status, message, headers) {
  return json(status, { error: message }, headers);
}

function validId(value) {
  return typeof value === "string" && /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n;
}

function validConfig(config) {
  if (!config || typeof config.supabaseUrl !== "string" || typeof config.supabasePublishableKey !== "string") return false;
  const key = config.supabasePublishableKey.trim();
  // Only accept publishable keys or legacy JWTs whose role is anon.
  let publicKey = key.startsWith("sb_publishable_");
  if (!publicKey) {
    try {
      const payload = key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      publicKey = JSON.parse(atob(payload)).role === "anon";
    } catch { /* not an anonymous JWT */ }
  }
  try {
    const url = new URL(config.supabaseUrl.trim());
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return publicKey && (url.protocol === "https:" || (local && url.protocol === "http:")) &&
      !url.username && !url.password && !url.search && !url.hash && url.pathname === "/" &&
      [config.tableName || "tasks", config.categoryTableName || "categories"].every(name => /^[A-Za-z_][A-Za-z0-9_]*$/.test(name));
  } catch { return false; }
}

function validateBody(resource, body, creating) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return "Body must be a JSON object.";
  const { fields, required } = resources[resource];
  const keys = Object.keys(body);
  if (!keys.length || keys.some(key => !fields.includes(key))) return "Body contains no fields or an unsupported field.";
  if (creating && required.some(key => !(key in body))) return `Required fields: ${required.join(", ")}.`;
  for (const [key, value] of Object.entries(body)) {
    if (key === "title" || key === "name") {
      const max = key === "title" ? 200 : 100;
      if (typeof value !== "string" || !value.trim() || value.length > max) return `${key} must be a nonempty string of at most ${max} characters.`;
    }
    if (key === "description" && value !== null && (typeof value !== "string" || value.length > 2000)) return "description must be null or a string of at most 2000 characters.";
    if (key === "completed" && typeof value !== "boolean") return "completed must be a boolean.";
    if (key === "category_id" && !((typeof value === "string" || Number.isSafeInteger(value)) && validId(String(value)))) return "category_id must be a positive bigint ID.";
  }
  return null;
}

/** Handle a Request whose URL starts with apiBase (a URL ending in /api/). */
export async function handleTaskApi(request, config, apiBase, fetcher = fetch) {
  const url = new URL(request.url);
  const base = new URL(apiBase);
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return failure(404, "Route not found.");
  const parts = url.pathname.slice(base.pathname.length).split("/");
  const [resource, id] = parts;
  if (!Object.hasOwn(resources, resource) || parts.length > 2 || (parts.length === 2 && !validId(id))) return failure(404, "Route not found.");
  const method = request.method.toUpperCase();
  const allowed = id ? ["GET", "PATCH", "DELETE"] : ["GET", "POST"];
  if (!allowed.includes(method)) return failure(405, "Method not allowed.", { Allow: allowed.join(", ") });
  const query = new URLSearchParams({ select: "*" });
  if (id) query.set("id", `eq.${id}`);
  if (url.search) {
    if (resource !== "tasks" || id || method !== "GET") return failure(400, "Query parameters are supported only for task lists.");
    const seen = new Set();
    for (const [key, value] of url.searchParams) {
      if (seen.has(key)) return failure(400, "Duplicate query parameter.");
      seen.add(key);
      if (key === "category_id" && validId(value)) query.set(key, `eq.${value}`);
      else if (key === "completed" && ["true", "false"].includes(value)) query.set(key, `eq.${value}`);
      else return failure(400, "Invalid task filter.");
    }
  }
  if (!id && method === "GET") query.set("order", "id.asc");
  let body;
  if (method === "POST" || method === "PATCH") {
    try { body = await request.json(); } catch { return failure(400, "Invalid JSON body."); }
    const error = validateBody(resource, body, method === "POST");
    if (error) return failure(400, error);
  }
  if (!validConfig(config)) return failure(503, "A Supabase URL and publishable or anon key are required.");
  const table = resource === "tasks" ? (config.tableName || "tasks") : (config.categoryTableName || "categories");
  const endpoint = `${config.supabaseUrl.trim().replace(/\/+$/, "")}/rest/v1/${table}?${query}`;
  const headers = { apikey: config.supabasePublishableKey.trim(), Accept: "application/json" };
  if (method !== "GET") headers.Prefer = "return=representation";
  if (body !== undefined) headers["Content-Type"] = "application/json";
  try {
    const upstream = await fetcher(endpoint, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!upstream.ok) {
      let detail = {};
      try { detail = await upstream.json(); } catch { /* non-JSON upstream error */ }
      const status = upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502;
      return failure(status, typeof detail.message === "string" ? detail.message : "Supabase request failed.");
    }
    const rows = await upstream.json();
    if (!Array.isArray(rows)) return failure(502, "Unexpected Supabase response.");
    if (id && !rows.length) return failure(404, "Resource not found.");
    if (method === "DELETE") return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
    if (method === "POST") {
      if (!rows.length) return failure(502, "Supabase returned no created resource.");
      return json(201, rows[0]);
    }
    return json(200, id ? rows[0] : rows);
  } catch {
    return failure(502, "Could not reach Supabase or read its response.");
  }
}

/** Direct client for any browser app that can import this module. Methods return Response. */
export function createTaskClient(config, fetcher = fetch) {
  const base = new URL("./api/", import.meta.url);
  function request(path, { method = "GET", body } = {}) {
    const target = new URL(path, base);
    const req = new Request(target, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    return handleTaskApi(req, config, base, fetcher);
  }
  const collection = name => ({
    list: (filters = {}) => {
      const query = new URLSearchParams(filters).toString();
      return request(`${name}${query ? `?${query}` : ""}`);
    },
    get: id => request(`${name}/${encodeURIComponent(id)}`),
    create: body => request(name, { method: "POST", body }),
    update: (id, body) => request(`${name}/${encodeURIComponent(id)}`, { method: "PATCH", body }),
    delete: id => request(`${name}/${encodeURIComponent(id)}`, { method: "DELETE" })
  });
  return { request, tasks: collection("tasks"), categories: collection("categories") };
}
