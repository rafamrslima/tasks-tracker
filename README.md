# Kanban Board

A personal task tracking board with a clean Kanban interface. Drag and drop tasks across status columns, track why things are blocked, and keep a full history of every status change.

## Stack

| Layer | Technology |
|---|---|
| Frontend | Angular 17 (standalone components, CDK drag-and-drop) |
| Backend | Go 1.22 + Gin |
| Database | PostgreSQL 16 |
| Infrastructure | Docker Compose |

---

## Getting Started

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine + Compose v2)

### Run

```bash
docker compose up --build
```

Open **http://localhost** in your browser.

On the first run Docker will:
1. Pull the base images
2. Install Go and Node dependencies
3. Build the Angular app and Go binary
4. Start the database and run migrations

Subsequent runs skip the install/build steps (Docker layer cache).

### Stop

```bash
docker compose down
```

Data persists across restarts via the named volume `kanban_postgres_data`.

To also delete all stored data:

```bash
docker compose down -v
```

---

## Features

- **Kanban board** — 4 columns: Open · In Progress · Blocked · Done
- **Drag and drop** — move cards between columns; status updates automatically
- **Blocked reason** — dragging a card to Blocked prompts for a reason before confirming
- **Task creation** — quick-add inline input per column, or full modal via the **+ New Task** button
- **Task editing** — click any card to edit title, description, status, and deadline
- **Deadline badges** — colour-coded: green (future) · amber (due within 48 h) · red (overdue)
- **Status history** — every status change is timestamped and shown inside the task modal
- **Data persistence** — PostgreSQL volume survives container restarts

### Task fields

| Field | Rules |
|---|---|
| Title | Required · alphanumeric + spaces · max 100 chars |
| Description | Optional · max 500 chars |
| Status | `open` · `in_progress` · `blocked` · `done` |
| Blocked reason | Required when status is `blocked` |
| Deadline | Optional date |

---

## Project Structure

```
kanban-board/
├── docker-compose.yml          # Orchestrates all three services
├── .env                        # DB credentials (gitignored – see .env.example)
│
├── backend/                    # Go REST API
│   ├── Dockerfile
│   ├── go.mod
│   ├── main.go
│   ├── migrations/             # SQL run at startup in order
│   │   ├── 001_create_tasks.sql
│   │   └── 002_create_status_history.sql
│   └── internal/
│       ├── config/             # Environment variable loading
│       ├── db/                 # Connection pool + migration runner + Querier interface
│       ├── models/             # Task and StatusHistory structs
│       ├── repository/         # Raw SQL queries (no ORM)
│       ├── service/            # Business logic + transaction orchestration
│       ├── handlers/           # Gin HTTP handlers
│       └── middleware/         # CORS
│
└── frontend/                   # Angular 17 SPA
    ├── Dockerfile
    ├── nginx.conf              # Serves SPA + proxies /api/ to backend
    └── src/app/
        ├── core/
        │   ├── models/         # TypeScript interfaces
        │   └── services/       # TaskService (HttpClient)
        └── features/board/
            ├── board.component          # Root board, owns column data arrays
            └── components/
                ├── board-column/        # cdkDropList per status
                ├── task-card/           # cdkDrag item
                ├── task-modal/          # Create / edit form + history
                ├── quick-add/           # Inline task creation per column
                ├── status-history/      # Timeline inside the modal
                └── blocked-reason-modal/# Prompt shown on drag-to-blocked
```

---

## API Reference

Base URL: `http://localhost:8080/api/v1`

| Method | Path | Description |
|---|---|---|
| `GET` | `/tasks` | List all tasks (optional `?status=` filter) |
| `POST` | `/tasks` | Create a task |
| `GET` | `/tasks/:id` | Get a single task |
| `PUT` | `/tasks/:id` | Update title / description / status / deadline |
| `PATCH` | `/tasks/:id/status` | Update status only (used by drag-and-drop) |
| `DELETE` | `/tasks/:id` | Delete a task |
| `GET` | `/tasks/:id/history` | Status change history for a task |
| `GET` | `/health` | Health check (used by Docker) |

All responses follow the shape `{ "data": ... }` for success or `{ "error": "...", "details": {...} }` for errors.

---

## Database Schema

```sql
-- Statuses enforced as a PostgreSQL ENUM
CREATE TYPE task_status AS ENUM ('open', 'in_progress', 'blocked', 'done');

CREATE TABLE tasks (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title          VARCHAR(100) NOT NULL,          -- alphanumeric + spaces
    description    VARCHAR(500),
    status         task_status NOT NULL DEFAULT 'open',
    blocked_reason TEXT,                           -- required when status = blocked
    deadline       TIMESTAMPTZ,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()  -- auto-updated by trigger
);

CREATE TABLE status_history (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id     UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    from_status task_status,                       -- NULL on first creation
    to_status   task_status NOT NULL,
    changed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

---

## Configuration

All configuration is via environment variables (with defaults):

| Variable | Default | Description |
|---|---|---|
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_USER` | `kanban` | Database user |
| `DB_PASSWORD` | `kanban_secret` | Database password |
| `DB_NAME` | `kanban` | Database name |
| `PORT` | `8080` | Backend HTTP port |
| `GIN_MODE` | — | Set to `release` in production |

Copy `.env` and adjust values as needed. The file is gitignored to avoid committing credentials.

---

## Architecture Notes

- **Transactions** — every status change updates the `tasks` row and inserts a `status_history` row within a single PostgreSQL transaction. If either fails, both roll back.
- **Migrations** — SQL files in `backend/migrations/` are run at server startup in filename order. A `schema_migrations` table prevents re-running applied migrations.
- **nginx proxy** — in production (Docker), the Angular app is served by nginx on port 80. Requests to `/api/` are proxied to the Go backend on port 8080, avoiding CORS entirely.
- **CORS** — the Go middleware allows `localhost:4200` for local development outside Docker.
