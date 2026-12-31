# Requirements — Spec 04: Multi-Day Blocker Escalation Alert (`REQ-9` · Queued Live Kiro Demo)

## User Story
As an engineering director, I want members with `2` or more unresolved blockers (`openBlockers >= 2`) flagged with `needsEscalation: true` so stalled work is escalated during standup.

## Acceptance Criteria (EARS)
- **REQ-9:** WHEN `getMemberBlockerHistory(memberId)` computes `openBlockers >= 2` THE SYSTEM SHALL return `needsEscalation: true` (and `false` when `openBlockers < 2`).
