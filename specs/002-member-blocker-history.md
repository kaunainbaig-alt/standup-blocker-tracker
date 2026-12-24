# Spec 002: Member Blocker History Summary

- **Status:** APPROVED
- **Target Files:** `src/standupTracker.mjs`, `tests/standupTracker.test.mjs`

## User Story
As an engineering lead running 1-on-1s, I want to view a team member's blocker history across days so I can spot recurring bottlenecks.

## Acceptance Criteria
1. `getMemberBlockerHistory(memberId)` throws `INVALID_MEMBER_ID` if `memberId` is empty.
2. Returns `{ memberId, totalStandups, totalBlockers, openBlockers, resolvedBlockers }` accurately for that member.
3. `npm test` and `npm run review` both pass with 0 findings.
