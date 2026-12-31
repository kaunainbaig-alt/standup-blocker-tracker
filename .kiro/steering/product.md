---
inclusion: always
---
# Product Context — Standup & Blocker Tracker (Tier-1 Reference Service)

## Overview
**Standup & Blocker Tracker** (`kaunainbaig-alt/standup-blocker-tracker`) is the Tier-1 Starter project in our 5-repository Software Factory suite (`standup-blocker-tracker`, `it-asset-checkout-desk`, `clinic-appointment-scheduler`, `invoice-payout-platform`, `support-helpdesk-sla`). We use this compact, easy-to-understand domain to onboard teams onto **Kiro IDE + Gemini Core Agent + Automated PR-to-Production CI/CD**.

## Core Domain Rules
1. **Daily Submission (`REQ-1`):** Team members submit one daily update (`memberId`, `date` in `YYYY-MM-DD`, `yesterday`, `today`, optional `blockerText`).
2. **One Standup Per Member Per Day (`REQ-2`):** Duplicate `(memberId, date)` submissions must be rejected with `DUPLICATE_STANDUP`.
3. **Blocker Triage Filtering (`REQ-3`):** Engineering leads filter updates by `date`, `memberId`, or `openBlockersOnly: true`.
4. **Non-Destructive Blocker Resolution (`REQ-4`):** Resolving a blocker records `{ resolvedBy, resolvedAt, resolutionNote }` without erasing the original `blockerText`.
5. **Roster Participation KPIs (`REQ-5`):** Daily summaries compute `submittedCount`, `openBlockersCount`, and `missingMemberIds` against the team roster.
6. **1-on-1 Blocker History (`REQ-6`):** Leads inspect `getMemberBlockerHistory(memberId)` across days (`totalStandups`, `totalBlockers`, `openBlockers`, `resolvedBlockers`).
