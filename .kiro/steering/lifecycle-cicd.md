---
inclusion: always
---
# PR-to-Production CI/CD Policy

1. **Spec First (`.kiro/specs/<feature>/`):** Author `requirements.md` (EARS syntax), `design.md`, and `tasks.md` before changing `src/`.
2. **Feature Branch:** Work on `feat/<feature-name>` or `fix/<issue>` — never push directly to `main`.
3. **Kiro Save Hooks (`.kiro/hooks/`):** Every save on `src/*.mjs` runs `npm run kiro:gate` + `npm test`.
4. **4-Stage GitHub Actions Pipeline (`.github/workflows/kiro-gemini-cicd.yml`):**
   - **Stage 1:** Kiro Spec Traceability, Pure Domain Review & Unit Tests (`npm run kiro:gate && npm test && npm run review`)
   - **Stage 2:** Gemini Core Agent Automated PR Review (`node scripts/gemini-agent.mjs ci-review` -> writes verdict to GitHub Job Summary)
   - **Stage 3:** Ephemeral Staging HTTP Boot & Smoke Verification (`npm run smoke:staging`)
   - **Stage 4:** Production Release Provenance Manifest (`npm run release:prod` on `main`)
