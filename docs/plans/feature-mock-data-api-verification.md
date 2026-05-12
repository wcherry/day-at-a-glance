# Manual Verification: Day at a Glance Mock Data API

## Prerequisites
- [ ] Node.js 18+ installed
- [ ] Dependencies installed: `npm install`
- [ ] Port 3001 is free

## Starting the Server

```bash
npm run dev
```

Expected console output: `Server running on http://localhost:3001`

## Steps to Verify

### Health Check
1. `curl http://localhost:3001/api/health`
2. Expected: `{"ok":true,"ts":"<ISO timestamp>"}`

### Weather
1. `curl http://localhost:3001/api/weather`
2. Expected top-level fields: nowF=72, highF=78, lowF=61, condition="sunny", location="Brooklyn, NY"
3. Expected: `hourly` array with exactly 16 entries (h=7 through h=22)
4. Expected: `threeDay` array with exactly 3 entries (Tue/Wed/Thu)

### Calendar
1. `curl http://localhost:3001/api/calendar`
2. Expected: array of 5 days
3. Day 0 label="Today", dayName="Tuesday", date=12, month="May", 7 events
4. Day 0 first event: start=9, end=9.5, title="Standup", loc="Zoom", color="blue"
5. Day 4 label="Sat", 2 events (Farmers market + Concert)

### Tasks — Read
1. `curl http://localhost:3001/api/tasks`
2. Expected: 8 tasks
3. Task id=1 has priority="overdue", done=false
4. Task id=8 "Water the plants" has done=true

### Tasks — Create
```bash
curl -X POST http://localhost:3001/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Buy groceries","due":"Today","priority":"normal"}'
```
Expected: 201 status, new task with id=9 (or next available), done=false

### Tasks — Update
```bash
curl -X PATCH http://localhost:3001/api/tasks/1 \
  -H "Content-Type: application/json" \
  -d '{"done":true}'
```
Expected: 200 status, task 1 with done=true

### Tasks — 404 on unknown id
```bash
curl -i -X PATCH http://localhost:3001/api/tasks/9999 \
  -H "Content-Type: application/json" \
  -d '{"done":true}'
```
Expected: HTTP 404

### Tasks — Delete
```bash
curl -i -X DELETE http://localhost:3001/api/tasks/8
```
Expected: HTTP 204, empty body
Follow up: `curl http://localhost:3001/api/tasks` — task 8 no longer appears

### Alarms
1. `curl http://localhost:3001/api/alarms`
2. Expected: 2 alarms — "Wake up" at 06:30, "Leave for office" at 07:45, both enabled

### Notifications
1. `curl http://localhost:3001/api/notifications`
2. Expected: 5 items, first from "Slack" at "12m"

### News
1. `curl http://localhost:3001/api/news`
2. Expected: 12 items
3. First: src="Reuters", category="World"
4. Last: src="Eater", category="Food"

### Gallery
1. `curl http://localhost:3001/api/gallery`
2. Expected: 6 items with ids: alpine, ocean, meadow, dusk, night, mist
3. Each item has `css` field containing a CSS `linear-gradient(...)` string
4. Each item has a `tint` hex color

### CORS Headers
```bash
curl -I -H "Origin: http://localhost:3000" http://localhost:3001/api/health
```
Expected: response headers include `Access-Control-Allow-Origin: *`

### POST validation — missing title
```bash
curl -X POST http://localhost:3001/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"due":"Today"}'
```
Expected: HTTP 400 with `{"error":"title is required"}`

### 404 on unknown route
1. `curl -i http://localhost:3001/api/does-not-exist`
2. Expected: HTTP 404

## Expected Results Summary

| Endpoint | Status | Count / Key Value |
|---|---|---|
| GET /api/health | 200 | ok: true |
| GET /api/weather | 200 | 16 hourly, 3 threeDay |
| GET /api/calendar | 200 | 5 days, today has 7 events |
| GET /api/tasks | 200 | 8 tasks |
| POST /api/tasks | 201 | new task returned |
| PATCH /api/tasks/:id | 200 | updated task |
| PATCH /api/tasks/9999 | 404 | error message |
| DELETE /api/tasks/:id | 204 | empty body |
| GET /api/alarms | 200 | 2 alarms |
| GET /api/notifications | 200 | 5 notifications |
| GET /api/news | 200 | 12 news items |
| GET /api/gallery | 200 | 6 gallery items |

## Important Notes

- Tasks state is in-memory and resets on every server restart. This is intentional for the mock backend.
- The server runs on port 3001. The future frontend will run on port 3000.
- CORS is open to all origins (`*`) — this is a dev-only configuration.

## Rollback

This is a greenfield project with no existing production service to roll back to. To disable the API, simply stop the server process.
