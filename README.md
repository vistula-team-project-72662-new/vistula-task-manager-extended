# Task Manager

See [Task Manager API](API.md) for the browser CRUD console, routes, and integration examples.
See [Integration guide](INTEGRATION.md) for connecting another application.

A plain HTML, CSS, and JavaScript task manager with task categories, status updates, and category and completion filters.

## Student and application

- **Student ID:** 72662
- **Deployed application:** [Task Manager on GitHub Pages](https://vistula-team-project-72662-new.github.io/vistula-task-manager-extended/)
- **Statistics page:** [Task Statistics](https://vistula-team-project-72662-new.github.io/vistula-task-manager-extended/statistics.html)
- **Repository:** [vistula-task-manager-extended](https://github.com/vistula-team-project-72662-new/vistula-task-manager-extended)

## Run locally

Open PowerShell in the project folder and run:

```powershell
py -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000). Stop the server with `Ctrl+C`.

The app loads `config.json` over HTTP. Opening `index.html` directly with `file://` is not supported. If Supabase is not configured, the app uses browser `localStorage` and starts with University, Work, and Personal categories.

## Database structure

The database has two tables. The SQL setup is in [`database.sql`](database.sql).

### `categories`

| Column | Type | Description |
| --- | --- | --- |
| `id` | `BIGINT` | Automatically generated primary key |
| `name` | `TEXT` | Required category name |

### `tasks`

| Column | Type | Description |
| --- | --- | --- |
| `id` | `BIGINT` | Automatically generated primary key |
| `title` | `TEXT` | Required task title |
| `description` | `TEXT` | Optional task description |
| `completed` | `BOOLEAN` | Completion state; defaults to `false` |
| `category_id` | `BIGINT` | Required foreign key referencing `categories.id` |

Each category can have many tasks. Each task belongs to exactly one category through the required `tasks.category_id` foreign key. The foreign key uses `ON DELETE RESTRICT`, so a category with tasks cannot be deleted while those tasks remain.

Use a separate Supabase demonstration project for these tables. Do not run `database.sql` in the project used for the previous assignment. The SQL enables Row Level Security and grants the anonymous role the access needed by this public demo. Its policies permit public reads and writes, so store only non-sensitive test data. Use a publishable key in the frontend; never publish a secret key, service role key, or database password.

## Supabase REST API examples

Set the URL and publishable key for the separate demo project. Replace the sample IDs with IDs returned by the database. The seed data in `database.sql` creates the initial categories.

```bash
SUPABASE_URL="https://YOUR_PROJECT_ID.supabase.co"
SUPABASE_PUBLISHABLE_KEY="YOUR_PUBLISHABLE_KEY"
CATEGORY_ID="1" # Replace with an existing category ID.
TASK_ID="1" # Replace with an existing task ID.
```

Get all categories:

```bash
curl --get "${SUPABASE_URL}/rest/v1/categories" \
  -H "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  --data-urlencode "select=*"

[{"id":1,"name":"University"},
 {"id":2,"name":"Work"},
 {"id":3,"name":"Personal"},
 {"id":5,"name":"Project_123"}]
```

Create a category:

```bash
curl -X POST "${SUPABASE_URL}/rest/v1/categories" \
  -H "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  -H "Content-Type: application/json" \
  -H "Prefer: return=representation" \
  -d '{"name":"Research"}'

[{
  "id": 6,
  "name": "Research"
}]
```

Get tasks with their category names:

```bash
curl --get "${SUPABASE_URL}/rest/v1/tasks" \
  -H "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  --data-urlencode "select=*,categories(name)"

[{
        "id": 1,
        "title": "Practice python",
        "description": "123",
        "completed": false,
        "category_id": 3,
        "categories": {
            "name": "Personal"
        }
    },
    {
        "id": 3,
        "title": "21q3123",
        "description": "qweqwe",
        "completed": false,
        "category_id": 1,
        "categories": {
            "name": "University"
        }
    },
    {
        "id": 4,
        "title": "Go to work",
        "description": "test",
        "completed": false,
        "category_id": 2,
        "categories": {
            "name": "Work"
        }
    },
    {
        "id": 2,
        "title": "new task_changed",
        "description": "123",
        "completed": false,
        "category_id": 5,
        "categories": {
            "name": "Project_123"
        }
    }
]
```

Get tasks for one category:

```bash
curl --get "${SUPABASE_URL}/rest/v1/tasks" \
  -H "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  --data-urlencode "select=*,categories(name)" \
  --data-urlencode "category_id=eq.${CATEGORY_ID}"

[{
    "id": 4,
    "title": "Go to work",
    "description": "test",
    "completed": false,
    "category_id": 2,
    "categories": {
        "name": "Work"
    }
}]
```

Get incomplete tasks:

```bash
curl --get "${SUPABASE_URL}/rest/v1/tasks" \
  -H "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  --data-urlencode "select=*,categories(name)" \
  --data-urlencode "completed=eq.false"

[{
        "id": 1,
        "title": "Practice python",
        "description": "123",
        "completed": false,
        "category_id": 3,
        "categories": {
            "name": "Personal"
        }
    },
    {
        "id": 3,
        "title": "21q3123",
        "description": "qweqwe",
        "completed": false,
        "category_id": 1,
        "categories": {
            "name": "University"
        }
    },
    {
        "id": 4,
        "title": "Go to work",
        "description": "test",
        "completed": false,
        "category_id": 2,
        "categories": {
            "name": "Work"
        }
    },
    {
        "id": 2,
        "title": "new task_changed",
        "description": "123",
        "completed": false,
        "category_id": 5,
        "categories": {
            "name": "Project_123"
        }
    }
]
```

Combine the category and completion filters:

```bash
curl --get "${SUPABASE_URL}/rest/v1/tasks" \
  -H "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  --data-urlencode "select=*,categories(name)" \
  --data-urlencode "category_id=eq.${CATEGORY_ID}" \
  --data-urlencode "completed=eq.false"

[{
    "id": 1,
    "title": "Practice python",
    "description": "123",
    "completed": false,
    "category_id": 3,
    "categories": {
        "name": "Personal"
    }
}]
```

Create a task in an existing category:

```bash
curl -X POST "${SUPABASE_URL}/rest/v1/tasks" \
  -H "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  -H "Content-Type: application/json" \
  -H "Prefer: return=representation" \
  -d '{"title":"Review notes","description":"Prepare for class","completed":false,"category_id":'"${CATEGORY_ID}"'}'

[{
    "id": 6,
    "title": "Review notes",
    "description": "Prepare for class",
    "completed": false,
    "category_id": 5
}]
```

Update a task, including its category:

```bash
curl -X PATCH "${SUPABASE_URL}/rest/v1/tasks?id=eq.${TASK_ID}" \
  -H "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \
  -H "Content-Type: application/json" \
  -H "Prefer: return=representation" \
  -d '{"title":"Review updated notes","category_id":'"${CATEGORY_ID}"'}'

[{
    "id": 3,
    "title": "Review updated notes",
    "description": "qweqwe",
    "completed": false,
    "category_id": 1
}]
```

## Application information

[`info.json`](info.json) exposes the student ID, application name, and version as a static JSON resource.

## GitHub Pages

The deployed site is available at [https://vistula-team-project-72662-new.github.io/vistula-task-manager-extended/](https://vistula-team-project-72662-new.github.io/vistula-task-manager-extended/). GitHub Pages publishes the repository root from the `main` branch.

## Merged Pull Requests

- [Merged Pull Request 1](https://github.com/vistula-team-project-72662-new/vistula-task-manager-extended/pull/4/changes)

## Project files

- `index.html` — task and category interface.
- `statistics.html` — dynamically calculated task statistics from the Supabase REST API.
- `style.css` — simple styles without animations.
- `app.js` — plain JavaScript for local storage and Supabase REST operations.
- `config.json` — project URL, publishable key, table names, and student ID.
- `info.json` — public application information.
- `database.sql` — SQL setup for a separate demonstration project.


