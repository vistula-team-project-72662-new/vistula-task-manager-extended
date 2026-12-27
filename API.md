# Task Manager API

The site remains static on GitHub Pages. A browser Service Worker handles virtual `api/` requests made by pages it controls and forwards validated operations to Supabase. It does not host a public HTTP server. Requests from curl, another website, or a server to the GitHub Pages `api/` URL go to GitHub Pages and will normally return 404. Opening that URL directly in a new tab is not a reliable way to call the API either.

## Browser console

Open **API console** from the Task Manager page, or visit `api.html` under the site's project URL. The console waits for the worker to control the page. Select an example, edit the path and JSON, and send the request. Writes affect the configured Supabase project. Use a demo project for testing.

On localhost, run `py -m http.server 8000` in the project directory and open `http://localhost:8000/api.html`. Service Workers require HTTPS or localhost. The existing task forms, filters, local mode, and statistics are unchanged.

## Routes

Paths below are relative to the project’s `api/` directory. They work with `fetch` from a controlled page.

| Method | Path | Result |
| --- | --- | --- |
| GET | `tasks` or `categories` | 200, array |
| GET | `tasks/{id}` or `categories/{id}` | 200, object |
| POST | `tasks` or `categories` | 201, created object |
| PATCH | `tasks/{id}` or `categories/{id}` | 200, updated object |
| DELETE | `tasks/{id}` or `categories/{id}` | 204, empty body |

Task lists accept `category_id` and `completed` (`true` or `false`), for example `tasks?category_id=1&completed=false`. IDs are positive integers. A new task requires `title` and `category_id`; `description` and `completed` are optional. A new category requires `name`. PATCH accepts any nonempty subset of those fields. Category deletion is rejected while tasks reference it, as enforced by the existing foreign key.

Errors return JSON with an `error` field. Invalid input returns 400, an unknown route or missing resource returns 404, and an unsupported method returns 405. Supabase constraint errors can return 409. Configuration and network failures return 503 or 502.

After opening the console in the same project, the browser developer console can also send requests. For example, from `api.html` or a controlled `index.html`:

```js
const response = await fetch(new URL("./api/tasks?completed=false", location.href));
console.log(response.status, await response.json());
```

The worker is registered when the API console is opened. To enable it explicitly on another page in the project, import `enableTaskApi` from `./api-register.js` and `await enableTaskApi()` before making requests.

## Other applications

For real HTTP requests from any application, use the Supabase Data API at `https://PROJECT_REF.supabase.co/rest/v1/tasks` and `/rest/v1/categories` with the `apikey` header set to the project’s publishable key. Supabase uses PostgREST query syntax, such as `?id=eq.1` for PATCH and DELETE. Set `Prefer: return=representation` to receive affected rows. These endpoints are served by Supabase and are reachable without opening the site.

```bash
curl --get "$SUPABASE_URL/rest/v1/tasks" \
  -H "apikey: $SUPABASE_PUBLISHABLE_KEY" \
  --data-urlencode 'select=*' \
  --data-urlencode 'completed=eq.false'

curl -X POST "$SUPABASE_URL/rest/v1/categories" \
  -H "apikey: $SUPABASE_PUBLISHABLE_KEY" \
  -H 'Content-Type: application/json' \
  -H 'Prefer: return=representation' \
  -d '{"name":"Research"}'
```

Browser applications can also import the shared JavaScript client from the deployed site, provided the host permits cross-origin module and configuration requests. Alternatively, copy `task-api.js` into the consuming application and supply its public Supabase configuration. The client returns `Response` objects and calls Supabase directly without a Service Worker.

```js
import { createTaskClient } from "./task-api.js";

const api = createTaskClient({
  supabaseUrl: "https://PROJECT_REF.supabase.co",
  supabasePublishableKey: "YOUR_PUBLISHABLE_KEY"
});
const response = await api.tasks.list({ completed: "false" });
console.log(response.status, await response.json());
// Also available on api.tasks and api.categories:
// get(id), create(body), update(id, body), delete(id)
```

## Configuration and security

The worker reads the existing `config.json` and uses its Supabase URL, publishable key and optional table names. Without a valid public configuration the virtual API returns 503. It does not use or modify browser local storage. Never put a secret key, service-role key or database password in the repository or browser code.

The existing `database.sql` grants anonymous users public read and write access for a demonstration. Anyone with the public key can modify this demo data directly through Supabase. Browser validation is not a security boundary. For private or production data, configure Supabase Auth and appropriate RLS policies before deployment. This client currently uses the anonymous public role.

