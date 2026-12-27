# Task Manager API Integration

This guide describes how to connect another web application to Task Manager through the Service Worker API.

## How it works

The Service Worker intercepts requests made by a page it controls under its scope. It validates the request, forwards the operation to the configured data service, and returns an HTTP-style response to the page.

The API routes are available in a controlled browser page. A request from a server, curl, or an unrelated website to the GitHub Pages API URL will not reach the worker. To use the API from another web project, install the worker in that project's own origin as described below.

## Installation in another web project

Copy these files into the same directory in the consuming project.

- `api-worker.js`
- `api-register.js`
- `task-api.js`
- `config.json` with the authorized public connection settings for the intended Task Manager data

Serve the files over HTTPS or use localhost for development. The page making requests must be inside the directory scope of `api-worker.js`. For example, if the files are in `/task-manager/`, serve the integration page under `/task-manager/` too.

The worker and page must share an origin. Importing the registration script from another origin does not allow it to register a worker there. If the project already uses a Service Worker for the same scope, coordinate the handlers in a single worker before registering it.

## Initialize the API

Import the registration helper and wait for it to return the API base URL before making requests.

```js
import { enableTaskApi } from "./api-register.js";

const apiBase = await enableTaskApi();
const response = await fetch(new URL("tasks", apiBase));

if (!response.ok) {
  const error = await response.json();
  throw new Error(error.error || "HTTP " + response.status);
}

const tasks = await response.json();
```

The helper waits for the page to be controlled by the worker. Use the returned URL as the base for all API requests.

## Routes

Paths are relative to the URL returned by `enableTaskApi()`.

| Method | Path | Success |
| --- | --- | --- |
| GET | `tasks` | 200, array of tasks |
| GET | `tasks/{id}` | 200, task object |
| POST | `tasks` | 201, created task |
| PATCH | `tasks/{id}` | 200, updated task |
| DELETE | `tasks/{id}` | 204, empty body |
| GET | `categories` | 200, array of categories |
| GET | `categories/{id}` | 200, category object |
| POST | `categories` | 201, created category |
| PATCH | `categories/{id}` | 200, updated category |
| DELETE | `categories/{id}` | 204, empty body |

Task lists accept `category_id` and `completed` filters. For example, `tasks?category_id=1&completed=false`. IDs must be positive integers.

## Data model

### Task

| Field | Type | Description |
| --- | --- | --- |
| `id` | integer | Generated ID |
| `title` | string | Required, up to 200 characters |
| `description` | string or null | Optional, up to 2,000 characters |
| `completed` | boolean | Defaults to `false` |
| `category_id` | integer | Required ID of an existing category |

### Category

| Field | Type | Description |
| --- | --- | --- |
| `id` | integer | Generated ID |
| `name` | string | Required unique name, up to 100 characters |

A category with associated tasks cannot be deleted. Move or delete its tasks first.

## Request examples

The examples assume `apiBase` has been initialized. Replace sample IDs with IDs returned by the API. Run write operations only when the user requests them.

```js
async function request(path, method = "GET", body) {
  const response = await fetch(new URL(path, apiBase), {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body)
  });

  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "HTTP " + response.status);
  return data;
}

const categories = await request("categories");
const incompleteTasks = await request("tasks?completed=false");
```

The following calls illustrate write operations. Place them in the appropriate event handlers and await the result.

```js
// Create a category
// await request("categories", "POST", { name: "Research" });

// Create a task using an existing category ID
// await request("tasks", "POST", {
//   title: "Review notes", description: "Prepare for class",
//   category_id: 1, completed: false
// });

// Update a task or category
// await request("tasks/1", "PATCH", { completed: true });
// await request("categories/1", "PATCH", { name: "Study" });

// Delete a task or an unused category
// await request("tasks/1", "DELETE");
// await request("categories/1", "DELETE");
```

## Error responses

Errors contain a JSON body such as `{"error":"Resource not found."}`.

| Status | Meaning |
| --- | --- |
| 400 | Invalid body or filter |
| 404 | Unknown route or resource not found |
| 405 | Method not supported for the route |
| 409 | Data conflict, such as a duplicate name or referenced category |
| 502 | Data service or network failure |
| 503 | Missing or invalid configuration |

Always check the response status before using the data. A successful DELETE has no JSON body.

## Access and security

The configuration and worker are delivered to the browser. Use only public connection settings. Never include secret credentials or database passwords. Browser validation does not provide authorization. Access must be enforced by the data service. The current configuration uses anonymous access to demonstration data.

## Troubleshooting

- If requests return 404 from GitHub Pages, confirm that `enableTaskApi()` completed and the page is inside the worker scope.
- If registration fails, check HTTPS or localhost, file locations, and whether another worker already owns the scope.
- If the API returns 503, check the copied `config.json` and its public settings.
- If the API returns 502 or a data conflict, check connectivity, permissions, and the referenced IDs.
