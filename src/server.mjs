import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStandupTracker } from './standupTracker.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const MAX_BODY_BYTES = 64 * 1024;
const SECURITY_HEADERS = Object.freeze({
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'"
});

function mapErrorStatus(err) {
  const msg = String(err?.message || '');
  if (msg.startsWith('DUPLICATE_STANDUP') || msg.startsWith('BLOCKER_ALREADY_RESOLVED') || msg.startsWith('NO_ACTIVE_BLOCKER')) {
    return 409;
  }
  if (msg.startsWith('ENTRY_NOT_FOUND')) {
    return 404;
  }
  if (msg.startsWith('PAYLOAD_TOO_LARGE')) {
    return 413;
  }
  if (msg.startsWith('INVALID_') || msg.startsWith('MALFORMED_JSON')) {
    return 400;
  }
  return 500;
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body, 'utf8'),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    let aborted = false;
    req.on('data', (chunk) => {
      if (aborted) return;
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        aborted = true;
        reject(new Error('PAYLOAD_TOO_LARGE: request exceeds 64 KB'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (aborted) return;
      if (total === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('MALFORMED_JSON: invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

export function createStandupServer({ seedDemo = true } = {}) {
  const tracker = createStandupTracker();
  const startedAt = Date.now();
  const defaultRoster = ['alice', 'bob', 'cara', 'omar'];

  if (seedDemo) {
    const todayIso = '2026-12-31';
    tracker.submitStandup({
      memberId: 'alice',
      date: todayIso,
      yesterday: 'Authored Kiro EARS Spec 03 for HTTP service',
      today: 'Wire Gemini Core Agent PR review job in GitHub Actions',
      blockerText: 'Need GEMINI_API_KEY added to GitHub repo secrets'
    });
    tracker.submitStandup({
      memberId: 'bob',
      date: todayIso,
      yesterday: 'Completed unit tests for member blocker history',
      today: 'Verify staging smoke drill before production tag'
    });
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      const { pathname } = url;

      if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
        const htmlPath = path.join(PUBLIC_DIR, 'index.html');
        if (fs.existsSync(htmlPath)) {
          res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': 'text/html; charset=utf-8' });
          res.end(fs.readFileSync(htmlPath, 'utf8'));
          return;
        }
      }

      if (req.method === 'GET' && (pathname === '/workflow' || pathname === '/workflow.html')) {
        const wfPath = path.join(PUBLIC_DIR, 'workflow.html');
        if (fs.existsSync(wfPath)) {
          res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': 'text/html; charset=utf-8' });
          res.end(fs.readFileSync(wfPath, 'utf8'));
          return;
        }
      }

      if (req.method === 'GET' && pathname === '/healthz') {
        sendJson(res, 200, {
          status: 'ok',
          service: 'standup-blocker-tracker',
          uptimeSec: Math.floor((Date.now() - startedAt) / 1000)
        });
        return;
      }

      if (req.method === 'GET' && pathname === '/readyz') {
        const hasAgent = fs.existsSync(path.join(ROOT_DIR, '.kiro', 'agents', 'gemini-core.md'));
        const hasMcp = fs.existsSync(path.join(ROOT_DIR, '.kiro', 'settings', 'mcp.json'));
        const ready = hasAgent && hasMcp;
        sendJson(res, ready ? 200 : 503, {
          ready,
          coreAgent: 'gemini-core',
          geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-pro',
          kiroConfigured: ready
        });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/standups') {
        const entries = tracker.filterStandups({
          date: url.searchParams.get('date') || undefined,
          memberId: url.searchParams.get('memberId') || undefined,
          openBlockersOnly: url.searchParams.get('openBlockersOnly') === 'true'
        });
        sendJson(res, 200, { entries });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/standups') {
        const body = await readJsonBody(req);
        const entry = tracker.submitStandup(body);
        sendJson(res, 201, { entry });
        return;
      }

      const resolveMatch = pathname.match(/^\/api\/standups\/([A-Za-z0-9_-]+)\/resolve$/);
      if (req.method === 'POST' && resolveMatch) {
        const body = await readJsonBody(req);
        const entry = tracker.resolveBlocker({
          entryId: resolveMatch[1],
          resolvedBy: body.resolvedBy,
          resolutionNote: body.resolutionNote,
          resolvedAt: body.resolvedAt
        });
        sendJson(res, 200, { entry });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/standups/summary') {
        const date = url.searchParams.get('date') || '2026-12-31';
        const rosterParam = url.searchParams.get('roster');
        const teamRoster = rosterParam
          ? rosterParam.split(',').map((s) => s.trim()).filter(Boolean)
          : defaultRoster;
        const summary = tracker.summarizeDailyStandup({ date, teamRoster });
        sendJson(res, 200, { summary });
        return;
      }

      const histMatch = pathname.match(/^\/api\/members\/([A-Za-z0-9_.-]+)\/history$/);
      if (req.method === 'GET' && histMatch) {
        const history = tracker.getMemberBlockerHistory(decodeURIComponent(histMatch[1]));
        sendJson(res, 200, { history });
        return;
      }

      sendJson(res, 404, { error: `Route ${req.method} ${pathname} not found` });
    } catch (err) {
      sendJson(res, mapErrorStatus(err), { error: err.message });
    }
  });

  return { server, tracker };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4780);
  const { server } = createStandupServer();
  server.listen(port, '127.0.0.1', () => {
    process.stdout.write(`Standup & Blocker Tracker listening on http://127.0.0.1:${port}\n`);
  });
}
