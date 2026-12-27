import { enableTaskApi } from "./api-register.js";

const examples = {
  listTasks: ["GET", "tasks"],
  listCategories: ["GET", "categories"],
  getTask: ["GET", "tasks/1"],
  getCategory: ["GET", "categories/1"],
  createTask: ["POST", "tasks", { title: "Review notes", description: "", completed: false, category_id: 1 }],
  createCategory: ["POST", "categories", { name: "Research" }],
  updateTask: ["PATCH", "tasks/1", { completed: true }],
  updateCategory: ["PATCH", "categories/1", { name: "Research" }],
  deleteTask: ["DELETE", "tasks/1"],
  deleteCategory: ["DELETE", "categories/1"]
};

const byId = id => document.getElementById(id);
const form = byId("api-form");
const status = byId("api-status");
const send = byId("send");
let base;

byId("example").addEventListener("change", event => {
  const [method, path, body] = examples[event.target.value];
  byId("method").value = method;
  byId("path").value = path;
  byId("body").value = body ? JSON.stringify(body, null, 2) : "";
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  const method = byId("method").value;
  const path = byId("path").value.trim();
  const body = byId("body").value.trim();
  if (method === "DELETE" && !window.confirm(`Delete ${path} from Supabase?`)) return;
  send.disabled = true;
  try {
    const url = new URL(path, base);
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) throw new Error("Enter a path within the API.");
    const response = await fetch(url, {
      method,
      headers: body && ["POST", "PATCH"].includes(method) ? { "Content-Type": "application/json" } : undefined,
      body: body && ["POST", "PATCH"].includes(method) ? body : undefined
    });
    status.textContent = `HTTP ${response.status}`;
    status.dataset.kind = response.ok ? "success" : "error";
    const text = await response.text();
    try { byId("response").textContent = text ? JSON.stringify(JSON.parse(text), null, 2) : ""; }
    catch { byId("response").textContent = text; }
  } catch (error) {
    status.textContent = error.message;
    status.dataset.kind = "error";
    byId("response").textContent = "";
  } finally { send.disabled = false; }
});

try {
  base = await enableTaskApi();
  status.textContent = "API worker ready.";
  send.disabled = false;
} catch (error) {
  status.textContent = error.message;
  status.dataset.kind = "error";
}
