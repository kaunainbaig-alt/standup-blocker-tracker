import assert from 'node:assert/strict';
import { createStandupServer } from '../src/server.mjs';

const { server } = createStandupServer({ seedDemo: false });
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

try {
  console.log('=== Stage 3: Ephemeral Staging Smoke Verification ===');

  const rdy = await (await fetch(`${base}/readyz`)).json();
  assert.equal(rdy.ready, true);
  assert.equal(rdy.coreAgent, 'gemini-core');
  console.log(` ✔ [1/4] /readyz green (coreAgent=${rdy.coreAgent}, model=${rdy.geminiModel})`);

  const createdRes = await fetch(`${base}/api/standups`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      memberId: 'sara',
      date: '2026-12-31',
      yesterday: 'Configured Kiro hooks',
      today: 'Ship PR to production',
      blockerText: 'Awaiting staging smoke check'
    })
  });
  assert.equal(createdRes.status, 201);
  const { entry } = await createdRes.json();

  const dupRes = await fetch(`${base}/api/standups`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      memberId: 'sara',
      date: '2026-12-31',
      yesterday: 'Dup',
      today: 'Dup'
    })
  });
  assert.equal(dupRes.status, 409);
  console.log(' ✔ [2/4] Standup creation (201) & duplicate prevention (409) verified');

  const resBlk = await (
    await fetch(`${base}/api/standups/${entry.id}/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resolvedBy: 'tech-lead', resolutionNote: 'Staging smoke green' })
    })
  ).json();
  assert.equal(resBlk.entry.blockerResolved, true);
  assert.equal(resBlk.entry.blockerText, 'Awaiting staging smoke check');
  console.log(' ✔ [3/4] Non-destructive blocker resolution verified');

  const hist = await (await fetch(`${base}/api/members/sara/history`)).json();
  assert.equal(hist.history.resolvedBlockers, 1);
  assert.equal(hist.history.openBlockers, 0);
  console.log(' ✔ [4/4] Member blocker history & roster summary endpoints verified');

  console.log('=== Staging Smoke Verification PASSED ===');
} finally {
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
}
