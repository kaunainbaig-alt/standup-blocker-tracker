import test from 'node:test';
import assert from 'node:assert/strict';
import { createStandupTracker } from '../src/standupTracker.mjs';

test('Req 1 & 2: validates required fields and blocks duplicate standup on same date', () => {
  const tracker = createStandupTracker();
  assert.throws(() => tracker.submitStandup({ memberId: '', date: '2026-12-24', yesterday: 'A', today: 'B' }), /INVALID_MEMBER_ID/);
  assert.throws(() => tracker.submitStandup({ memberId: 'alice', date: '12/24/2026', yesterday: 'A', today: 'B' }), /INVALID_DATE/);

  const saved = tracker.submitStandup({
    memberId: 'alice',
    date: '2026-12-24',
    yesterday: 'Built auth spec',
    today: 'Wire login endpoint',
    blockerText: 'Waiting on staging DB credentials'
  });
  assert.equal(saved.hasBlocker, true);
  assert.equal(saved.blockerResolved, false);

  assert.throws(
    () => tracker.submitStandup({ memberId: 'alice', date: '2026-12-24', yesterday: 'X', today: 'Y' }),
    /DUPLICATE_STANDUP/
  );
});

test('Req 3 & 4: filters open blockers and resolves blocker while preserving original text', () => {
  const tracker = createStandupTracker();
  const b1 = tracker.submitStandup({
    memberId: 'alice',
    date: '2026-12-24',
    yesterday: 'Spec',
    today: 'API',
    blockerText: 'VPN access pending'
  });
  tracker.submitStandup({
    memberId: 'bob',
    date: '2026-12-24',
    yesterday: 'UI',
    today: 'Tests'
  });

  assert.equal(tracker.filterStandups({ date: '2026-12-24', openBlockersOnly: true }).length, 1);

  const resolved = tracker.resolveBlocker({
    entryId: b1.id,
    resolvedBy: 'lead-sara',
    resolutionNote: 'Granted VPN role',
    resolvedAt: '2026-12-24T10:00:00Z'
  });
  assert.equal(resolved.blockerText, 'VPN access pending');
  assert.equal(resolved.blockerResolved, true);
  assert.equal(resolved.resolution.resolvedBy, 'lead-sara');
  assert.equal(tracker.filterStandups({ date: '2026-12-24', openBlockersOnly: true }).length, 0);
});

test('Req 5: computes daily roster summary KPIs accurately', () => {
  const tracker = createStandupTracker();
  tracker.submitStandup({
    memberId: 'alice',
    date: '2026-12-24',
    yesterday: 'Done A',
    today: 'Doing B',
    blockerText: 'CI runner quota'
  });
  tracker.submitStandup({
    memberId: 'bob',
    date: '2026-12-24',
    yesterday: 'Done C',
    today: 'Doing D'
  });

  const summary = tracker.summarizeDailyStandup({
    date: '2026-12-24',
    teamRoster: ['alice', 'bob', 'cara', 'dan']
  });

  assert.deepEqual(summary, {
    date: '2026-12-24',
    submittedCount: 2,
    openBlockersCount: 1,
    missingMemberIds: ['cara', 'dan']
  });
});

test('Spec 002 (Req 6): computes per-member blocker history across multiple days', () => {
  const tracker = createStandupTracker();
  const d1 = tracker.submitStandup({
    memberId: 'alice',
    date: '2026-12-23',
    yesterday: 'Setup',
    today: 'Auth',
    blockerText: 'Missing OAuth client ID'
  });
  tracker.submitStandup({
    memberId: 'alice',
    date: '2026-12-24',
    yesterday: 'Auth',
    today: 'Deploy',
    blockerText: 'Staging firewall rule'
  });
  tracker.resolveBlocker({
    entryId: d1.id,
    resolvedBy: 'lead-sara',
    resolutionNote: 'Issued OAuth client ID'
  });

  assert.throws(() => tracker.getMemberBlockerHistory('   '), /INVALID_MEMBER_ID/);
  assert.deepEqual(tracker.getMemberBlockerHistory('alice'), {
    memberId: 'alice',
    totalStandups: 2,
    totalBlockers: 2,
    openBlockers: 1,
    resolvedBlockers: 1
  });
});
