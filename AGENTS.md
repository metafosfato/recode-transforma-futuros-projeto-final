# Agent Instructions

Before building or changing UI, read [DESIGN.md](DESIGN.md).

## Stack & Package Manager
- Frontend: React 19 + Vite (`frontend/`), Node `npm` (`npm ci`, `npm run dev`, `npm run build`).
- Backend: Java 21 + Spring Boot + MySQL 8.4. As migrações ficam em `backend/src/main/resources/db/`.
- Runtime local completo: `docker compose up --build -d` (interface em `http://127.0.0.1:4173`).

## File-Scoped Commands
| Task | Command |
|------|---------|
| Frontend dev (`?data=worst`) | `cd frontend && npm run dev` |
| Frontend prod build | `cd frontend && npm run build` |
| Rebuild web container | `docker compose up --build -d web` |
| Integration test (API/DB) | `node --test testes/catalogo.test.mjs` |
| Frontend guardrails test | `node --test testes/frontend.test.mjs` |
| UI detector (source / URL) | `impeccable detect --json frontend/index.html frontend/src` |

## Key Conventions
- Dev-only worst-case data toggle (`frontend/src/devFixtures.js`) runs strictly behind `import.meta.env.DEV`; production bundles must never include it.
- Keep the backend API, Flyway schema, and `nginx.conf` contracts intact when iterating on `frontend/`.
- After UI edits, verify `impeccable detect` (0 warnings), keyboard/screen-reader flow, `320px`/`1280px` layouts, and restore test DB state (`3` orgs, `4` formacoes, `4` turmas).

## Commit Attribution
AI commits MUST include:
```text
Co-Authored-By: Antigravity <noreply@example.com>
```
