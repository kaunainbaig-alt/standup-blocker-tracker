# Requirements — Spec 02: Member Blocker History Summary (`REQ-6`)

## User Story
As an engineering lead running 1-on-1s, I want a per-member blocker summary across days so I can identify recurring bottlenecks.

## Acceptance Criteria (EARS)
- **REQ-6:** WHEN `getMemberBlockerHistory(memberId)` is called with a non-empty `memberId` THE SYSTEM SHALL return `{ memberId, totalStandups, totalBlockers, openBlockers, resolvedBlockers }`, and IF `memberId` is blank THEN THE SYSTEM SHALL throw `INVALID_MEMBER_ID`.
