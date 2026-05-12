# Plan: Day at a Glance — Mock Data REST API

## What is changing and why

Greenfield implementation of a Node.js/Express/TypeScript REST API that serves static and semi-mutable mock data for a glassmorphic desktop dashboard frontend. No database is required; data lives in-memory.

## Layers affected

- **Backend only** — no frontend, no database, no design work in this task.
- TypeScript source files under `src/data/` (mock data) and `src/routes/` (Express route handlers).
- `src/index.ts` as the application entry point.

## Specialist agents needed

- `rust-developer`: not needed (Node.js project)
- `frontend-developer`: not needed (backend only)
- `ui-designer`: not needed
- `test-writer`: write integration/unit tests for all endpoints

## Feature flag

Because this is a greenfield API with no existing production code, a feature flag would gate the entire server. We will use an environment variable `FEATURE_MOCK_API=true` (defaulting to `true` in development) as the flag mechanism. The flag is documented here but implementation does not need runtime branching since there is no legacy code to fall back to.

Flag name: `feature.dashboard.mock-api`
Env var: `FEATURE_MOCK_API` (default: `true`)

## Architecture decisions

- **Express** on port 3001.
- **CORS**: allow all origins in dev (`cors()` with no restrictions).
- **TypeScript** with `ts-node` for dev and `tsc` for production build.
- **Nodemon** for dev auto-reload.
- **Tasks** are stored in a module-level mutable array so POST/PATCH/DELETE work across a session (resets on restart, which is acceptable for mock).
- All other data modules export read-only constants.
- No validation libraries — simple manual checks only.

## Project structure

```
day-at-a-glance/
├── package.json
├── tsconfig.json
├── src/
│   ├── index.ts
│   ├── data/
│   │   ├── weather.ts
│   │   ├── calendar.ts
│   │   ├── tasks.ts
│   │   ├── alarms.ts
│   │   ├── notifications.ts
│   │   ├── news.ts
│   │   └── gallery.ts
│   └── routes/
│       ├── weather.ts
│       ├── calendar.ts
│       ├── tasks.ts
│       ├── alarms.ts
│       ├── notifications.ts
│       ├── news.ts
│       └── gallery.ts
└── docs/plans/
    ├── feature-mock-data-api.md  (this file)
    └── feature-mock-data-api-verification.md
```

## Known risks and edge cases

- Tasks array resets on every server restart — acceptable for mock, document in verification guide.
- PATCH /api/tasks/:id with an unknown id must return 404.
- DELETE /api/tasks/:id returns 204 No Content with empty body.
- POST /api/tasks must auto-increment id correctly even after deletions (find max id + 1).
- CORS must be set before route registration.

## Acceptance criteria

- [ ] `npm run dev` starts server on port 3001 without errors.
- [ ] `GET /api/health` returns `{ ok: true, ts: <ISO> }`.
- [ ] `GET /api/weather` returns full weather object with `hourly` (16 entries) and `threeDay` (3 entries).
- [ ] `GET /api/calendar` returns array of 5 day objects matching specified events.
- [ ] `GET /api/tasks` returns 8 tasks.
- [ ] `POST /api/tasks` creates a new task and returns it with a new id.
- [ ] `PATCH /api/tasks/:id` updates and returns the task; returns 404 for unknown id.
- [ ] `DELETE /api/tasks/:id` returns 204.
- [ ] `GET /api/alarms` returns 2 alarms.
- [ ] `GET /api/notifications` returns 5 notifications.
- [ ] `GET /api/news` returns 12 news items.
- [ ] `GET /api/gallery` returns 6 gallery items with css gradient strings.
- [ ] All endpoints respond with `Content-Type: application/json` (except 204).
- [ ] CORS headers present on all responses.
