# Standup & Blocker Tracker (Software Factory — Tier 1 · 5 Requirements)

Starter Software Factory repository demonstrating spec-driven development (`CLAUDE.md` + `specs/` + automated review gate + GitHub Actions CI).

## Implemented Requirements (5/5)
1. **Validated Standup Submission:** Submit daily entries (`memberId`, `date`, `yesterday`, `today`, `blockerText`) rejecting empty required fields.
2. **Duplicate Prevention:** Block duplicate standup submissions by the same `memberId` on the same `YYYY-MM-DD` date.
3. **Flexible Filtering:** Filter standup entries by `date`, `memberId`, or `openBlockersOnly: true`.
4. **Immutable Blocker Resolution:** Resolve an active blocker (`resolvedBy`, `resolvedAt`, `resolutionNote`) while preserving original `blockerText`.
5. **Daily Roster Summary KPIs:** Compute `submittedCount`, `openBlockersCount`, and `missingMemberIds` against a team roster.

## Quick Start
```bash
npm test
npm run review
```
