
# Argon 
Argon is a project management tool for small teams. A workspace holds projects; each project has a task board, a backlog, docs and an activity log.

![App Screenshot](image/Welcome.png)

## Features

- **Tasks** with title, description, status (To do, In progress, In review, Done), assignee, priority (low, medium, high, urgent), labels, start and due dates, sub-tasks and comments.
- **Board and list views** per project. Drag cards between columns.
- **Backlog** per project. Items carry the same details as tasks and can be moved onto the board.
- **Docs** per project, written in a block editor (BlockNote), with a read-only view.
- **Activity log** per project: project created, status changed, comment added.
- **Members and access:** admins invite people by email and choose all projects or selected projects only. Roles are admin and member.
- **Auth:** sign up with email and a one-time code (Clerk), then create a workspace (name, description, size, type).
- **Landing page** at `/` for signed-out visitors, with SEO metadata, structured data, `robots.txt`, `sitemap.xml` and `llms.txt`.

![App Screenshot](image/Dashboard.png)

## Structure

| Folder | What it is |
|---|---|
| `backend/` | API: Bun, Hono, Drizzle ORM, MySQL, Clerk (token verification), Resend (invitation emails). Clean Architecture layers in `src/` (`application`, `infrastructure`, `interface`). |
| `frontend/` | Web app: Next.js 16 (App Router), Tailwind 4, shadcn/ui, Tabler icons, BlockNote. The browser never calls the API directly; server components and server actions do. |

## Requirements

- [Bun](https://bun.sh)
- MySQL
- A [Clerk](https://clerk.com) application
- Optional: a [Resend](https://resend.com) API key to send invitation emails

## Setup

### 1. Backend

```sh
cd backend
bun install
cp .env.example .env     # then fill in the values below
bun run db:migrate       # apply migrations to your MySQL database
bun run dev              # http://localhost:3001
```

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `DATABASE_URL` | yes | | MySQL connection string |
| `CLERK_SECRET_KEY` | yes | | Verifies session tokens |
| `PORT` | no | `3001` | API port |
| `CORS_ORIGIN` | no | `http://localhost:3000` | Allowed web origin |
| `APP_URL` | no | `http://localhost:3000` | Base URL used in invitation links |
| `RESEND_API_KEY` | no | | Enables invitation emails |
| `MAIL_FROM` | no | | Sender address for emails |

Other scripts: `bun test`, `bun run typecheck`, `bun run seed` (demo data), `bun run db:generate` (new migration after a schema change).

### 2. Frontend

```sh
cd frontend
bun install
cp .env.example .env     # Clerk keys and API_URL
bun run dev              # http://localhost:3000
```

| Variable | Purpose |
|---|---|
| `API_URL` | Backend origin, for example `http://localhost:3001` |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk keys |
| `NEXT_PUBLIC_SITE_URL` | Public site URL used for canonical links, sitemap and structured data. Set this in production. |

Other scripts: `bun run build`, `bun run start`, `bun run lint`.

## How it fits together

1. The user signs in with Clerk. Next.js server code attaches the Clerk session token to every API call.
2. On a new user's first request the backend answers 409 "User not synced". The frontend then calls `POST /api/auth/sync`, which creates the user row, and retries. After that the user creates a workspace.
3. One workspace per user. A member either sees every project (`access_all`) or only the projects they were added to.
4. Deleting a project, task or document is done in explicit transactions, because the schema has no foreign-key cascades.

## Known limits

- No integrations and no mobile app. The layout adapts to tablets and phones.
- Project keys (for example `ABC`) are stored but not yet used to build ticket IDs like `ABC-123`.
- Drag and drop works with a mouse only. Cards also have arrow buttons to change status from the keyboard or on touch screens.
- Documents created in the older rich-text editor keep their plain text only, and lose formatting the first time they are saved.

![App Screenshot](image/Dashboard-02.png)

## MCP access

AI tools that speak MCP (Claude Code, Cursor, VS Code) can work with tasks through `POST <backend url>/api/mcp`.

1. Run `bun run db:migrate` in `backend` once.
2. In the app, open Settings → Tokens and create a token. It is shown once, acts as you in that workspace and expires after 90 days.
3. Connect your client:

```sh
claude mcp add --transport http argon http://localhost:3001/api/mcp --header "Authorization: Bearer <token>"
```

Use your backend's URL. Outside your own machine, serve it over HTTPS only, or the token travels in clear text.
