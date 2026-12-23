# GradeFlow React frontend

Read the project root README for database, backend, setup instructions and API routes.

Use Node.js 24.15+ (Node 24 LTS).

```powershell
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
npm test
npm run lint
npm run build
```

The default API base URL is http://127.0.0.1:8000. Override it with VITE_API_URL in a local .env (see .env.example).

Tests use simulated API responses; the root backend test suite uses real PostgreSQL.
