# Requirements — Spec 03: Hardened HTTP Service, Standup Board UI & CI/CD Probes (`REQ-7`..`REQ-8`)

## User Story
As a platform team deploying `standup-blocker-tracker` through our Kiro + Gemini CI/CD pipeline, we need a hardened HTTP API, health/readiness probes, and a live Standup & Blocker web board.

## Acceptance Criteria (EARS)
- **REQ-7:** WHEN HTTP requests hit `/healthz`, `/readyz`, `GET/POST /api/standups`, `POST /api/standups/:id/resolve`, `GET /api/standups/summary`, or `GET /api/members/:id/history` THE SYSTEM SHALL execute `createStandupTracker()` operations and attach `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, and `X-Frame-Options: DENY`.
- **REQ-8:** IF an API caller submits invalid fields, a duplicate `(memberId, date)`, or an unknown `entryId`, THEN THE SYSTEM SHALL return structured JSON error codes with HTTP `400`, `404`, or `409` status codes instead of `500`.
