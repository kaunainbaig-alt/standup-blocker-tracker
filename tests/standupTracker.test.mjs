import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStandupTracker } from '../src/standupTracker.mjs';
import { createStandupServer } from '../src/server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

test('@ears REQ-1 @ears REQ-2 validates required fields and blocks duplicate standup on same date', () => {
  const tracker = createStandupTracker();
  assert.throws(
    () => tracker.submitStandup({ memberId: '', date: '2026-12-24', yesterday: 'A', today: 'B' }),
    /INVALID_MEMBER_ID/
  );
  assert.throws(
    () => tracker.submitStandup({ memberId: 'alice', date: '12/24/2026', yesterday: 'A', today: 'B' }),
    /INVALID_DATE/
  );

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

test('@ears REQ-3 @ears REQ-4 filters open blockers and resolves blocker while preserving original text', () => {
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

test('@ears REQ-5 computes daily roster summary KPIs accurately', () => {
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

test('@ears REQ-6 computes per-member blocker history across multiple days', () => {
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

test('@ears REQ-7 @ears REQ-8 serves hardened HTTP routes, security headers, /readyz Gemini status, and structured 400/404/409 errors', async () => {
  const { server } = createStandupServer({ seedDemo: false });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    const readyRes = await fetch(`${base}/readyz`);
    assert.equal(readyRes.status, 200);
    assert.equal(readyRes.headers.get('x-frame-options'), 'DENY');
    assert.equal(readyRes.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(readyRes.headers.get('content-security-policy').includes("default-src 'self'"));
    const rdy = await readyRes.json();
    assert.equal(rdy.ready, true);
    assert.equal(rdy.coreAgent, 'gemini-core');

    const badRes = await fetch(`${base}/api/standups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberId: '', date: 'bad', yesterday: '', today: '' })
    });
    assert.equal(badRes.status, 400);

    const okRes = await fetch(`${base}/api/standups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        memberId: 'omar',
        date: '2026-12-31',
        yesterday: 'Kiro setup',
        today: 'Gemini MCP tests',
        blockerText: 'Needs PR approval'
      })
    });
    assert.equal(okRes.status, 201);

    const dupRes = await fetch(`${base}/api/standups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        memberId: 'omar',
        date: '2026-12-31',
        yesterday: 'Dup',
        today: 'Dup'
      })
    });
    assert.equal(dupRes.status, 409);

    const missingRes = await fetch(`${base}/api/standups/STD-999/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resolvedBy: 'lead', resolutionNote: 'n/a' })
    });
    assert.equal(missingRes.status, 404);
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Gemini Core MCP stdio server completes JSON-RPC 2.0 handshake, lists Gemini tools, and executes health check', async () => {
  const mcpPath = path.join(REPO_ROOT, 'scripts', 'gemini-mcp-server.mjs');
  const child = spawn(process.execPath, [mcpPath], {
    cwd: REPO_ROOT,
    stdio: ['pipe', 'pipe', 'pipe']
  });

  const responses = [];
  let outBuf = '';

  const waitForCount = (expected) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('MCP response timeout')), 5000);
      const check = () => {
        if (responses.length >= expected) {
          clearTimeout(timer);
          resolve();
        }
      };
      child.stdout.on('data', (chunk) => {
        outBuf += chunk.toString('utf8');
        let idx;
        while ((idx = outBuf.indexOf('\n')) !== -1) {
          const line = outBuf.slice(0, idx).trim();
          outBuf = outBuf.slice(idx + 1);
          if (line) responses.push(JSON.parse(line));
        }
        check();
      });
      check();
    });

  try {
    child.stdin.write(
      JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } }) + '\n'
    );
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }) + '\n');
    child.stdin.write(
      JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'gemini_health_check', arguments: {} } }) + '\n'
    );

    await waitForCount(3);

    assert.equal(responses[0].result.serverInfo.name, 'gemini-core');
    assert.equal(responses[1].result.tools.length, 4);
    const healthPayload = JSON.parse(responses[2].result.content[0].text);
    assert.equal(healthPayload.coreAgent, 'gemini-core');
    assert.equal(healthPayload.earsSpecGatePassed, true);
  } finally {
    child.kill();
  }
});
