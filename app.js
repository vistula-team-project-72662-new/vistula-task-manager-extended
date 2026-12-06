"use strict";

(() => {
  const TASKS_KEY = "vistula-task-manager.tasks.v2";
  const LEGACY_TASKS_KEY = "vistula-task-manager.tasks.v1";
  const CATEGORIES_KEY = "vistula-task-manager.categories.v1";
  const DEFAULT_CATEGORIES = ["University", "Work", "Personal"];
  const elements = {
    form: document.getElementById("task-form"),
    title: document.getElementById("task-title"),
    description: document.getElementById("task-description"),
    taskCategory: document.getElementById("task-category"),
    submit: document.getElementById("task-submit"),
    cancel: document.getElementById("task-cancel"),
    formHeading: document.getElementById("form-heading"),
    categoryForm: document.getElementById("category-form"),
    categoryName: document.getElementById("category-name"),
    categorySubmit: document.getElementById("category-submit"),
    categoryList: document.getElementById("category-list"),
    categoryFilter: document.getElementById("category-filter"),
    statusFilter: document.getElementById("status-filter"),
    list: document.getElementById("task-list"),
    count: document.getElementById("task-count"),
    status: document.getElementById("status-message"),
    studentId: document.getElementById("student-id")
  };

  const state = {
    tasks: [],
    categories: [],
    config: null,
    mode: "local",
    editingId: null,
    loadFailed: false
  };

  function setStatus(message, kind = "info") {
    elements.status.textContent = message;
    elements.status.dataset.kind = kind;
  }

  function sameId(left, right) {
    return String(left) === String(right);
  }

  function localTasks() {
    try {
      const saved = window.localStorage.getItem(TASKS_KEY) || window.localStorage.getItem(LEGACY_TASKS_KEY);
      const tasks = saved ? JSON.parse(saved) : [];
      return Array.isArray(tasks) ? tasks : [];
    } catch {
      return [];
    }
  }

  function localCategories() {
    try {
      const saved = window.localStorage.getItem(CATEGORIES_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      return [];
    }

    return DEFAULT_CATEGORIES.map((name, index) => ({ id: String(index + 1), name }));
  }

  function saveLocalTasks(tasks) {
    window.localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
    state.tasks = tasks;
  }

  function saveLocalCategories(categories) {
    window.localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
    state.categories = categories;
  }

  function hasRemoteConfig(config) {
    if (!config || typeof config.supabaseUrl !== "string" || typeof config.supabasePublishableKey !== "string") return false;
    const table = typeof config.tableName === "string" ? config.tableName.trim() : "";
    if (!config.supabaseUrl.trim() || !config.supabasePublishableKey.trim() || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(table)) return false;

    try {
      const url = new URL(config.supabaseUrl.trim());
      return url.protocol === "https:" || url.protocol === "http:";
    } catch {
      return false;
    }
  }

  async function readConfig() {
    const response = await fetch("config.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`Could not load config.json (${response.status}).`);
    return response.json();
  }

  function tableName(resource) {
    return resource === "categories" ? (state.config.categoryTableName || "categories") : state.config.tableName;
  }

  function apiUrl(resource, query = "") {
    const base = state.config.supabaseUrl.trim().replace(/\/+$/, "");
    return `${base}/rest/v1/${encodeURIComponent(tableName(resource))}${query}`;
  }

  async function supabaseRequest(resource, method, query = "", body) {
    const headers = { apikey: state.config.supabasePublishableKey.trim() };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (method === "POST" || method === "PATCH") headers.Prefer = "return=representation";

    let response;
    try {
      response = await fetch(apiUrl(resource, query), {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body)
      });
    } catch {
      throw new Error("Could not reach Supabase. Check your connection and project URL.");
    }

    if (!response.ok) {
      const detail = (await response.text()).trim();
      const shortDetail = detail.length > 220 ? `${detail.slice(0, 220)}…` : detail;
      throw new Error(`Supabase returned error ${response.status}${shortDetail ? `: ${shortDetail}` : "."}`);
    }

    if (response.status === 204) return null;
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }

  function currentTaskQuery() {
    const query = new URLSearchParams({ select: "*,categories(name)", order: "id.asc" });
    if (elements.categoryFilter.value !== "all") query.set("category_id", `eq.${elements.categoryFilter.value}`);
    if (elements.statusFilter.value === "complete") query.set("completed", "eq.true");
    if (elements.statusFilter.value === "incomplete") query.set("completed", "eq.false");
    return `?${query.toString()}`;
  }

  async function fetchRemoteCategories() {
    const categories = await supabaseRequest("categories", "GET", "?select=*&order=name.asc");
    if (!Array.isArray(categories)) throw new Error("Supabase returned an unexpected category list.");
    state.categories = categories;
  }

  async function fetchRemoteTasks() {
    const tasks = await supabaseRequest("tasks", "GET", currentTaskQuery());
    if (!Array.isArray(tasks)) throw new Error("Supabase returned an unexpected task list.");
    state.tasks = tasks;
  }

  async function reloadRemoteTasks() {
    await fetchRemoteTasks();
    state.loadFailed = false;
    render();
  }

  function makeButton(label, className, action, taskId) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `button button-small ${className}`.trim();
    button.textContent = label;
    button.dataset.action = action;
    button.dataset.id = String(taskId);
    return button;
  }

  function categoryName(task) {
    const embedded = task.categories;
    if (embedded && !Array.isArray(embedded)) return embedded.name || "Unknown category";
    if (Array.isArray(embedded) && embedded.length) return embedded[0].name || "Unknown category";
    const category = state.categories.find(item => sameId(item.id, task.category_id));
    return category ? category.name : "Uncategorized";
  }

  function renderCategories() {
    const selectedTaskCategory = elements.taskCategory.value;
    const selectedFilter = elements.categoryFilter.value;

    elements.taskCategory.replaceChildren();
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = state.categories.length ? "Select a category" : "Create a category first";
    placeholder.disabled = true;
    placeholder.selected = true;
    elements.taskCategory.append(placeholder);

    elements.categoryFilter.replaceChildren();
    const allCategories = document.createElement("option");
    allCategories.value = "all";
    allCategories.textContent = "All categories";
    elements.categoryFilter.append(allCategories);

    elements.categoryList.replaceChildren();
    for (const category of state.categories) {
      const taskOption = document.createElement("option");
      taskOption.value = String(category.id);
      taskOption.textContent = category.name;
      elements.taskCategory.append(taskOption);

      const filterOption = document.createElement("option");
      filterOption.value = String(category.id);
      filterOption.textContent = category.name;
      elements.categoryFilter.append(filterOption);

      const listItem = document.createElement("li");
      listItem.textContent = category.name;
      elements.categoryList.append(listItem);
    }

    if (state.categories.some(category => sameId(category.id, selectedTaskCategory))) {
      elements.taskCategory.value = selectedTaskCategory;
    } else if (state.categories.length && state.editingId === null) {
      elements.taskCategory.value = String(state.categories[0].id);
    }
    elements.taskCategory.disabled = state.categories.length === 0;
    elements.submit.disabled = state.categories.length === 0;

    if (state.categories.some(category => sameId(category.id, selectedFilter))) {
      elements.categoryFilter.value = selectedFilter;
    } else {
      elements.categoryFilter.value = "all";
    }
  }

  function visibleTasks() {
    let tasks = state.tasks;
    if (state.mode === "local") {
      if (elements.categoryFilter.value !== "all") {
        tasks = tasks.filter(task => sameId(task.category_id, elements.categoryFilter.value));
      }
      if (elements.statusFilter.value === "complete") tasks = tasks.filter(task => Boolean(task.completed));
      if (elements.statusFilter.value === "incomplete") tasks = tasks.filter(task => !task.completed);
    }
    return tasks;
  }

  function render() {
    renderCategories();
    elements.list.replaceChildren();
    const tasks = visibleTasks();
    elements.count.textContent = String(tasks.length);

    if (state.loadFailed) {
      const error = document.createElement("p");
      error.className = "empty-state";
      error.textContent = "Data could not be loaded. Check the Supabase project and refresh the page.";
      elements.list.append(error);
      return;
    }

    if (!tasks.length) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = state.tasks.length ? "No tasks match these filters." : "No tasks yet. Add your first task above.";
      elements.list.append(empty);
      return;
    }

    for (const task of tasks) {
      const item = document.createElement("article");
      item.className = `task-item${task.completed ? " is-complete" : ""}`;
      item.dataset.id = String(task.id);

      const topLine = document.createElement("div");
      topLine.className = "task-topline";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "task-check";
      checkbox.checked = Boolean(task.completed);
      checkbox.setAttribute("aria-label", task.completed ? "Mark task as incomplete" : "Mark task as complete");
      checkbox.dataset.action = "toggle";
      checkbox.dataset.id = String(task.id);

      const content = document.createElement("div");
      content.className = "task-content";
      const title = document.createElement("h3");
      title.className = "task-title";
      title.textContent = task.title || "Untitled task";
      const category = document.createElement("span");
      category.className = "task-category";
      category.textContent = categoryName(task);
      content.append(title, category);

      if (task.description) {
        const description = document.createElement("p");
        description.className = "task-description";
        description.textContent = task.description;
        content.append(description);
      }

      topLine.append(checkbox, content);
      const actions = document.createElement("div");
      actions.className = "task-actions";
      actions.append(
        makeButton("Edit", "button-secondary", "edit", task.id),
        makeButton("Delete", "button-danger", "delete", task.id)
      );
      item.append(topLine, actions);
      elements.list.append(item);
    }
  }

  function resetForm() {
    state.editingId = null;
    elements.form.reset();
    elements.formHeading.textContent = "New task";
    elements.submit.textContent = "Add task";
    elements.cancel.hidden = true;
    renderCategories();
  }

  function startEditing(task) {
    state.editingId = task.id;
    elements.title.value = task.title || "";
    elements.description.value = task.description || "";
    elements.taskCategory.value = String(task.category_id);
    elements.formHeading.textContent = "Edit task";
    elements.submit.textContent = "Save changes";
    elements.cancel.hidden = false;
    elements.title.focus();
  }

  async function submitTask(event) {
    event.preventDefault();
    const title = elements.title.value.trim();
    const description = elements.description.value.trim();
    const categoryId = elements.taskCategory.value;
    if (!title || !categoryId) return;

    const editingId = state.editingId;
    const values = { title, description, category_id: categoryId };
    elements.submit.disabled = true;
    elements.cancel.disabled = true;
    try {
      if (state.mode === "remote") {
        if (editingId === null) {
          await supabaseRequest("tasks", "POST", "", { ...values, completed: false });
          await reloadRemoteTasks();
          setStatus("Task added.", "success");
        } else {
          await supabaseRequest("tasks", "PATCH", `?id=eq.${encodeURIComponent(editingId)}`, values);
          await reloadRemoteTasks();
          setStatus("Task and category updated.", "success");
        }
      } else if (editingId === null) {
        saveLocalTasks([...state.tasks, { id: String(Date.now()), ...values, completed: false }]);
        render();
        setStatus("Task added to your local list.", "success");
      } else {
        saveLocalTasks(state.tasks.map(task => sameId(task.id, editingId) ? { ...task, ...values } : task));
        render();
        setStatus("Task and category updated locally.", "success");
      }
      resetForm();
    } catch (error) {
      setStatus(error.message || "Could not save the task.", "error");
    } finally {
      elements.submit.disabled = state.categories.length === 0;
      elements.cancel.disabled = false;
    }
  }

  async function addCategory(event) {
    event.preventDefault();
    const name = elements.categoryName.value.trim();
    if (!name) return;
    elements.categorySubmit.disabled = true;
    try {
      let newCategory;
      if (state.mode === "remote") {
        const response = await supabaseRequest("categories", "POST", "", { name });
        newCategory = Array.isArray(response) ? response[0] : response;
        await fetchRemoteCategories();
      } else {
        newCategory = { id: String(Date.now()), name };
        saveLocalCategories([...state.categories, newCategory]);
      }
      elements.categoryForm.reset();
      render();
      if (newCategory) elements.taskCategory.value = String(newCategory.id);
      setStatus("Category added.", "success");
    } catch (error) {
      setStatus(error.message || "Could not add the category.", "error");
    } finally {
      elements.categorySubmit.disabled = false;
    }
  }

  async function toggleTask(taskId, checkbox) {
    const task = state.tasks.find(item => sameId(item.id, taskId));
    if (!task) return;
    checkbox.disabled = true;
    const completed = checkbox.checked;
    try {
      if (state.mode === "remote") {
        await supabaseRequest("tasks", "PATCH", `?id=eq.${encodeURIComponent(taskId)}`, { completed });
        await reloadRemoteTasks();
      } else {
        saveLocalTasks(state.tasks.map(item => sameId(item.id, taskId) ? { ...item, completed } : item));
        render();
      }
      setStatus(completed ? "Task marked as complete." : "Task marked as incomplete.", "success");
    } catch (error) {
      checkbox.checked = Boolean(task.completed);
      checkbox.disabled = false;
      setStatus(error.message || "Could not update the task status.", "error");
    }
  }

  async function deleteTask(taskId) {
    const task = state.tasks.find(item => sameId(item.id, taskId));
    if (!task) return;
    try {
      if (state.mode === "remote") {
        await supabaseRequest("tasks", "DELETE", `?id=eq.${encodeURIComponent(taskId)}`);
        await reloadRemoteTasks();
      } else {
        saveLocalTasks(state.tasks.filter(item => !sameId(item.id, taskId)));
        render();
      }
      if (sameId(state.editingId, taskId)) resetForm();
      setStatus("Task deleted.", "success");
    } catch (error) {
      setStatus(error.message || "Could not delete the task.", "error");
    }
  }

  elements.form.addEventListener("submit", submitTask);
  elements.cancel.addEventListener("click", resetForm);
  elements.categoryForm.addEventListener("submit", addCategory);

  elements.categoryFilter.addEventListener("change", async () => {
    if (state.mode === "remote") {
      try {
        await reloadRemoteTasks();
      } catch (error) {
        setStatus(error.message || "Could not filter tasks.", "error");
      }
    } else {
      render();
    }
  });

  elements.statusFilter.addEventListener("change", async () => {
    if (state.mode === "remote") {
      try {
        await reloadRemoteTasks();
      } catch (error) {
        setStatus(error.message || "Could not filter tasks.", "error");
      }
    } else {
      render();
    }
  });

  elements.list.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const task = state.tasks.find(item => sameId(item.id, button.dataset.id));
    if (!task) return;
    if (button.dataset.action === "edit") startEditing(task);
    if (button.dataset.action === "delete") deleteTask(task.id);
  });

  elements.list.addEventListener("change", event => {
    if (event.target.matches('input[data-action="toggle"]')) toggleTask(event.target.dataset.id, event.target);
  });

  async function start() {
    let config;
    try {
      config = await readConfig();
    } catch (error) {
      config = {};
      setStatus(error.message || "Could not read config.json. Start the app with a local web server.", "error");
    }

    state.config = config;
    if (config.studentId && config.studentId !== "STUDENT_ID") elements.studentId.textContent = config.studentId;

    if (hasRemoteConfig(config)) {
      state.mode = "remote";
      setStatus("Loading categories and tasks from Supabase…");
      try {
        await Promise.all([fetchRemoteCategories(), fetchRemoteTasks()]);
        render();
        setStatus("Categories and tasks loaded from Supabase.");
      } catch (error) {
        state.loadFailed = true;
        render();
        setStatus(error.message || "Could not load Supabase data.", "error");
      }
      return;
    }

    state.mode = "local";
    state.categories = localCategories();
    state.tasks = localTasks();
    if (state.categories.length) {
      let changed = false;
      state.tasks = state.tasks.map(task => {
        if (task.category_id) return task;
        changed = true;
        return { ...task, category_id: state.categories[0].id };
      });
      if (changed) saveLocalTasks(state.tasks);
    }
    render();
    setStatus("Local mode: data is saved in this browser. Configure the new demo Supabase project to use the REST API.");
  }

  start();
})();
