# Requirements — Spec 01: Daily Standup & Blocker Core (`REQ-1`..`REQ-5`)

## Acceptance Criteria (EARS)
- **REQ-1:** WHEN a team member submits a standup with non-empty `memberId`, valid `YYYY-MM-DD` `date`, `yesterday`, and `today` THE SYSTEM SHALL store the entry and set `hasBlocker: true` when `blockerText` is non-empty.
- **REQ-2:** IF a standup entry already exists for the same `(memberId, date)`, THEN THE SYSTEM SHALL reject the submission with `DUPLICATE_STANDUP`.
- **REQ-3:** WHEN `filterStandups({ date, memberId, openBlockersOnly })` is called THE SYSTEM SHALL return cloned entries matching all supplied criteria.
- **REQ-4:** WHEN `resolveBlocker({ entryId, resolvedBy, resolutionNote, resolvedAt })` is called on an unresolved blocker THE SYSTEM SHALL mark `blockerResolved: true` and preserve the original `blockerText`.
- **REQ-5:** WHEN `summarizeDailyStandup({ date, teamRoster })` is called THE SYSTEM SHALL return `{ date, submittedCount, openBlockersCount, missingMemberIds }`.
