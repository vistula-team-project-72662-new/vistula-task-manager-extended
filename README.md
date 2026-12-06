# Task Manager

A plain HTML, CSS, and JavaScript task manager. It supports categories, task editing, completion status, and category and status filters.

## Run locally

Open PowerShell in the project folder and run:

```powershell
py -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000). Stop the server with `Ctrl+C`.

The app loads `config.json` over HTTP. Opening `index.html` directly with `file://` is not supported. If Supabase is not configured, the app uses browser `localStorage` and starts with University, Work, and Personal categories.

## Supabase demo database

Use a **new Supabase project** for this version. Do not run the SQL below in the project used for the previous assignment. The new project keeps the `tasks` table and data from that assignment unchanged.

1. Create a separate demonstration project in Supabase.
2. Open that project's SQL Editor and run [`supabase-demo.sql`](supabase-demo.sql).
3. In `config.json`, set `supabaseUrl` and `supabasePublishableKey` to the new project's values. Keep `tableName` as `tasks` and `categoryTableName` as `categories`.
4. Reload the local app or the deployed GitHub Pages site.

The SQL creates `categories` and `tasks`, seeds the University, Work, and Personal categories, sets the foreign key, enables RLS, and grants the anonymous role access required by the demo. These policies allow public reads and writes, so use only a separate demo project and non-sensitive test data. A publishable key is intended for frontend use. Never put a secret key, service role key, or database password in `config.json`.

## Data model and REST API

Each task has a required category. `tasks.category_id` references `categories.id`; a category can have multiple tasks. The application loads actual IDs from the API and uses those IDs for task creation, updates, and filters.

- Categories: `GET /categories?select=*` and `POST /categories`.
- Tasks with category names: `GET /tasks?select=*,categories(name)`.
- Category filter: `GET /tasks?select=*,categories(name)&category_id=eq.ID`.
- Completion filter: `GET /tasks?select=*,categories(name)&completed=eq.false` (or `eq.true`).
- Task and category update: `PATCH /tasks?id=eq.ID` with `title`, `description`, `completed`, and/or `category_id`.

The category and completion filters can be combined. Replace `ID` with a category or task ID returned by the database.

## Application information

[`info.json`](info.json) exposes the student ID, application name, and version as a static JSON resource.

## GitHub Pages

Publish the repository root from the `main` branch in the repository's **Pages** settings. The site URL format is `https://vistula-team-project-72662-new.github.io/vistula-task-manager-extended/`.

## Partner contribution

The contributor page loads the ID from `contribution.json`. The contribution files must also be submitted to a partner's repository through a Pull Request, and a partner contribution must be reviewed and merged into this repository.

- [Pull Request 1](to be added)
- [Pull Request 2](to be added)

## Project files

- `index.html` — task and category interface.
- `style.css` — simple styles without animations.
- `app.js` — plain JavaScript for local storage and Supabase REST operations.
- `config.json` — project URL, publishable key, table names, and student ID.
- `info.json` — public application information.
- `supabase-demo.sql` — SQL setup for a separate demonstration project.
- `contribution.html` and `contribution.json` — contributor page and static contributor ID.
