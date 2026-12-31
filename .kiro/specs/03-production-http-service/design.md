# Design — Spec 03: Hardened HTTP Service & Standup Board UI

- **`src/server.mjs`:** Wraps `createStandupTracker()` in a zero-dependency Node HTTP server with `64 KB` body cap, security headers, error status mapping (`DUPLICATE_STANDUP -> 409`, `ENTRY_NOT_FOUND -> 404`, `INVALID_* -> 400`), and static serving of `public/index.html` and `public/workflow.html`.
- **`scripts/staging-smoke.mjs`:** Ephemeral staging smoke test booting `createStandupServer()` and verifying end-to-end HTTP routes before production release.
