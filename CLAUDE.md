# Software Factory Rules (`CLAUDE.md` / `AGENTS.md`)

1. **Spec First:** Every feature must be documented in `specs/` with Acceptance Criteria before modifying `src/`.
2. **Pure Domain:** `src/` must remain free of `console.log`, `@ts-ignore`, `as any`, and external I/O.
3. **Verification Gate:** Run `npm test && npm run review` before opening or merging any Pull Request.
