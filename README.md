# Crimson Blade Portfolio

Personal portfolio backend, API integration layer, and deployment configuration.

## Tech Stack

- **Frontend:** React, TypeScript, Vite (with `/api` dev proxy)
- **Backend:** Node.js, Express 5 (ES Modules)
- **Database:** PostgreSQL (`pg`)
- **Storage:** Local filesystem (dev) / AWS S3 (optional prod)
- **Deployment target:** AWS EC2 (Ubuntu), Nginx, systemd

## Setup

### 1. Backend
```bash
cd backend
npm install
cp .env.example .env
# Update PG* values and APP_SECRET in backend/.env
```

### 2. Database Migrations
Works identically on Windows (dev) and Ubuntu (AWS):
```bash
cd backend
npm run migrate
```
Migrations are tracked in `schema_migrations`, run inside transactions, and are safe to re-run.

### 3. Create Initial Admin User
No default credentials are hardcoded. Run interactively (or pass `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_DISPLAY_NAME`):
```bash
cd backend
npm run create-admin
```

### 4. Run Backend
```bash
cd backend
npm run dev    # development with --watch
npm start      # production
```
Backend runs at `http://localhost:5000`.

### 5. Frontend
```bash
cd frontend
npm install
npm run dev    # Vite dev server with /api proxy to localhost:5000
npm run build  # TypeScript check + production build
```

## Testing

Run tests safely without touching the development database:
```bash
cd backend
npm test
```
When `TEST_PGDATABASE` is **not** set, unit and non-destructive HTTP tests run.

To run the full database integration test suite against a dedicated test database (e.g. `portfolio_test_db`):
```sql
-- Run once as PostgreSQL superuser:
CREATE DATABASE portfolio_test_db OWNER portfolio_user;
```
Then set `TEST_PGDATABASE=portfolio_test_db` in your environment (or `backend/.env`) and run `npm test`. The test suite refuses to truncate any database that matches `PGDATABASE` without `test` in its name.

## Documentation

- [API Reference](docs/API.md)
- [AWS EC2 Deployment Guide](deploy/README.md)
