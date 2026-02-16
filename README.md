# Zoo Management Dashboard

## Frontend (Next.js)

```bash
pnpm install
pnpm dev
```

Frontend runs at `http://localhost:3000`.

## Backend (Go 1.19 + PostgreSQL 14)

See full backend guide:

- `/Users/rivanma/Downloads/Compressed/zoo-management-dashboard/backend/README.md`

Quick start (Docker):

```bash
cd backend
docker compose up --build -d
```

Then create `.env.local` in the project root:

```bash
NEXT_PUBLIC_API_BASE_URL=http://localhost:8080
```
