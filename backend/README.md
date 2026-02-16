# Zoo Backend (Go + PostgreSQL)

API documentation:
- `/Users/rivanma/Downloads/Compressed/zoo-management-dashboard/backend/API_DOCUMENTATION.md`

This backend follows the practical test stack:
- Go `1.19`
- PostgreSQL `14`
- Raw SQL (`database/sql`) without ORM
- PostgreSQL stored procedures for write operations

## Project Structure

```text
backend/
  cmd/api/main.go
  internal/
    config/
    database/
    http/
    models/
    store/
  sql/
    001_schema.sql
    002_seed.sql
    003_feature_patch.sql
  docker-compose.yml
  Dockerfile
```

## Run With Docker (Recommended)

From the `backend/` directory:

```bash
docker compose up --build -d
```

Services:
- API: `http://localhost:8080`
- PostgreSQL: `localhost:5433` (`postgres/postgres`, db: `zoo_dashboard`)

## Database Initialization and Patch

For a fresh database, Docker runs all files in `sql/` automatically.

If your DB already existed before the latest feature changes, run this patch manually once:

```bash
psql "postgres://postgres:postgres@localhost:5433/zoo_dashboard?sslmode=disable" -f sql/003_feature_patch.sql
```

The patch adds:
- `password_hash` for manager/zookeeper login validation
- `notifications` table
- profile + notification stored procedures

## Seed Login Credentials

From `sql/002_seed.sql`:
- Manager: `sarah.mitchell@witleisure.com` / `Manager@123`
- Zookeeper: `james.w@witleisure.com` / `Zookeeper@123`

## Run Manually (Without Docker API)

1. Start PostgreSQL 14.
2. Create database:

```bash
createdb zoo_dashboard
```

3. Run SQL files:

```bash
psql "postgres://postgres:postgres@localhost:5432/zoo_dashboard?sslmode=disable" -f sql/001_schema.sql
psql "postgres://postgres:postgres@localhost:5432/zoo_dashboard?sslmode=disable" -f sql/002_seed.sql
psql "postgres://postgres:postgres@localhost:5432/zoo_dashboard?sslmode=disable" -f sql/003_feature_patch.sql
```

4. Start API:

```bash
go mod tidy
go run ./cmd/api
```

## Integrate With Next.js Frontend

In frontend root `.env.local`:

```bash
NEXT_PUBLIC_API_BASE_URL=http://localhost:8080
```

`lib/zoo/api.ts` behavior:
- If `NEXT_PUBLIC_API_BASE_URL` is set: calls Go API
- Otherwise: uses in-memory mock data

## Main Endpoints

- `POST /api/v1/auth/login`
- `GET /api/v1/search`
- `GET /api/v1/notifications`
- `POST /api/v1/notifications/read-all`
- `POST /api/v1/notifications/{id}/read`
- `GET /api/v1/profile`
- `PUT /api/v1/profile`
- `GET /api/v1/dashboard/summary`
- `GET /api/v1/dashboard/weekly`
- `GET /api/v1/dashboard/activities`
- `GET/POST/PUT/DELETE /api/v1/managers`
- `GET/POST/PUT/DELETE /api/v1/zookeepers`
- `GET/POST/PUT/DELETE /api/v1/cages`
- `GET/POST/PUT/DELETE /api/v1/animals`
- `GET/POST /api/v1/tasks`
- `POST /api/v1/tasks/{id}/complete`
- `GET /api/v1/reports`
- `GET /api/v1/schedule/{zookeeperId}`
