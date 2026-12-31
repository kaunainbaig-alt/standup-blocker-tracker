# Design — Spec 01: Daily Standup & Blocker Core

- Pure factory `createStandupTracker()` in `src/standupTracker.mjs` holding an encapsulated `Map` of entries and returning `structuredClone` copies to prevent external state mutation.
