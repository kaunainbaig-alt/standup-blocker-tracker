# Spec 001: Daily Standup & Blocker Tracker (5 Requirements)

- **Status:** APPROVED

## Acceptance Criteria
1. `submitStandup` validates `memberId`, `date` (`YYYY-MM-DD`), `yesterday`, and `today` as non-empty strings, storing optional `blockerText`.
2. `submitStandup` throws `DUPLICATE_STANDUP` if `(memberId, date)` already exists.
3. `filterStandups` filters by `date`, `memberId`, and `openBlockersOnly`.
4. `resolveBlocker` records `resolvedBy`, `resolvedAt`, and `resolutionNote` without erasing `blockerText`.
5. `summarizeDailyStandup` returns `submittedCount`, `openBlockersCount`, and `missingMemberIds` for a given `date` and `teamRoster`.
