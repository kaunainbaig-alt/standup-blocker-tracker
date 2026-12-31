---
inclusion: always
---
# Technical Stack & Coding Standards

- **Runtime:** Node.js 20+ native ES Modules (`"type": "module"`, `.mjs`), zero external runtime npm packages.
- **Core Agent:** Google Gemini (`gemini-2.5-pro` / `gemini-2.5-flash`) wired via `.kiro/agents/gemini-core.md`, `.kiro/settings/mcp.json` (`scripts/gemini-mcp-server.mjs`), and GitHub Actions Job 2 (`scripts/gemini-agent.mjs`).
- **Pure Domain Rule:** `src/standupTracker.mjs` must have zero `console.log`, zero `@ts-ignore`, zero `as any`, and zero filesystem/HTTP imports.
- **HTTP Delivery (`src/server.mjs`):** Exposes `/healthz`, `/readyz`, `/api/standups`, `/api/standups/:id/resolve`, `/api/standups/summary`, and `/api/members/:id/history` with `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, and `X-Frame-Options: DENY`.
- **Test Traceability:** Every completed EARS requirement (`REQ-1..REQ-8`) in `.kiro/specs/` must have a matching `@ears REQ-X` test in `tests/standupTracker.test.mjs`.
