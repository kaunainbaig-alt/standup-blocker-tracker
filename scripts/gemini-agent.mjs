import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '..');

export function loadDotEnvIfPresent(rootDir = REPO_ROOT) {
  const envPath = path.join(rootDir, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

export function collectKiroContext(rootDir = REPO_ROOT) {
  const steeringDir = path.join(rootDir, '.kiro', 'steering');
  const specsDir = path.join(rootDir, '.kiro', 'specs');
  const agentPath = path.join(rootDir, '.kiro', 'agents', 'gemini-core.md');

  const agentPrompt = fs.existsSync(agentPath) ? fs.readFileSync(agentPath, 'utf8') : '';
  const steering = [];
  if (fs.existsSync(steeringDir)) {
    for (const f of fs.readdirSync(steeringDir).filter((x) => x.endsWith('.md')).sort()) {
      steering.push(`### .kiro/steering/${f}\n${fs.readFileSync(path.join(steeringDir, f), 'utf8')}`);
    }
  }

  const specs = [];
  if (fs.existsSync(specsDir)) {
    for (const folder of fs.readdirSync(specsDir).sort()) {
      const reqFile = path.join(specsDir, folder, 'requirements.md');
      const taskFile = path.join(specsDir, folder, 'tasks.md');
      if (fs.existsSync(reqFile)) {
        specs.push(
          `### .kiro/specs/${folder}\n${fs.readFileSync(reqFile, 'utf8')}\n${
            fs.existsSync(taskFile) ? fs.readFileSync(taskFile, 'utf8') : ''
          }`
        );
      }
    }
  }

  return { agentPrompt, steeringText: steering.join('\n\n'), specsText: specs.join('\n\n') };
}

export async function callGeminiApi({ systemInstruction, userPrompt, model, apiKey }) {
  const resolvedModel = model || process.env.GEMINI_MODEL || 'gemini-2.5-pro';
  const resolvedKey = apiKey || process.env.GEMINI_API_KEY || '';
  if (!resolvedKey) {
    return {
      liveApiUsed: false,
      model: resolvedModel,
      text: null,
      reason: 'GEMINI_API_KEY_NOT_SET'
    };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    resolvedModel
  )}:generateContent?key=${encodeURIComponent(resolvedKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: systemInstruction
        ? { parts: [{ text: systemInstruction }] }
        : undefined,
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 2048
      }
    }),
    signal: AbortSignal.timeout(25000)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 240)}`);
  }

  const payload = await res.json();
  const text =
    payload?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || '')
      .join('\n')
      .trim() || '';

  return {
    liveApiUsed: true,
    model: resolvedModel,
    text
  };
}

export function runStaticSpecAndCodeAudit(rootDir = REPO_ROOT) {
  const findings = [];
  const srcDir = path.join(rootDir, 'src');
  const testFile = path.join(rootDir, 'tests', 'standupTracker.test.mjs');
  const testContent = fs.existsSync(testFile) ? fs.readFileSync(testFile, 'utf8') : '';

  const trackerPath = path.join(srcDir, 'standupTracker.mjs');
  if (fs.existsSync(trackerPath)) {
    const trackerCode = fs.readFileSync(trackerPath, 'utf8');
    if (/\bnode:(fs|http|https)\b|\bfetch\s*\(/.test(trackerCode)) {
      findings.push('Domain purity violation: src/standupTracker.mjs imports I/O.');
    }
    if (/\bconsole\.log\s*\(/.test(trackerCode)) {
      findings.push('Domain purity violation: src/standupTracker.mjs contains console.log.');
    }
  }

  const specsDir = path.join(rootDir, '.kiro', 'specs');
  const verifiedReqs = [];
  if (fs.existsSync(specsDir)) {
    for (const folder of fs.readdirSync(specsDir).sort()) {
      const tasksPath = path.join(specsDir, folder, 'tasks.md');
      const reqPath = path.join(specsDir, folder, 'requirements.md');
      if (!fs.existsSync(tasksPath) || !fs.existsSync(reqPath)) continue;
      const tasksMd = fs.readFileSync(tasksPath, 'utf8');
      const isComplete =
        !/^\s*-\s+\[ \]/m.test(tasksMd) && /^\s*-\s+\[[xX]\]/m.test(tasksMd);
      if (isComplete) {
        const reqMd = fs.readFileSync(reqPath, 'utf8');
        for (const m of reqMd.matchAll(/\*\*(REQ-\d+):\*\*/g)) {
          verifiedReqs.push(m[1]);
          if (!testContent.includes(`@ears ${m[1]}`)) {
            findings.push(`Untraced EARS requirement ${m[1]} in completed spec ${folder}.`);
          }
        }
      }
    }
  }

  return {
    passed: findings.length === 0,
    verifiedReqs,
    findings
  };
}

export async function runGeminiPrReview({ rootDir = REPO_ROOT, focus = 'full PR review' } = {}) {
  loadDotEnvIfPresent(rootDir);
  const ctx = collectKiroContext(rootDir);
  const staticAudit = runStaticSpecAndCodeAudit(rootDir);

  let gitDiff = '';
  try {
    gitDiff = execSync('git diff HEAD~1..HEAD -- src tests .kiro', {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).slice(0, 12000);
  } catch {
    gitDiff = '(Initial commit or clean working tree)';
  }

  const prompt = [
    `Perform a strict Kiro Spec-Driven PR review (focus: ${focus}).`,
    `Active Specifications:\n${ctx.specsText}`,
    `Static Invariant Audit: ${JSON.stringify(staticAudit)}`,
    `Git Diff:\n${gitDiff}`,
    'Return a concise Markdown review covering: 1) EARS Spec Compliance, 2) Pure Domain & HTTP Security, 3) Release Verdict.'
  ].join('\n\n');

  let aiSection = '';
  let mode = 'deterministic-static-guard';
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-pro';

  if (process.env.GEMINI_API_KEY) {
    try {
      const resp = await callGeminiApi({
        systemInstruction: `${ctx.agentPrompt}\n\n${ctx.steeringText}`,
        userPrompt: prompt,
        model
      });
      if (resp.liveApiUsed && resp.text) {
        mode = `live-google-gemini-api (${resp.model})`;
        aiSection = resp.text;
      }
    } catch (err) {
      mode = `fallback-after-api-error (${err.message})`;
    }
  }

  if (!aiSection) {
    aiSection = [
      '### Deterministic Gemini Core Guard Summary',
      `- **Static Spec & Domain Audit:** ${staticAudit.passed ? 'PASSED (0 findings)' : 'FAILED'}`,
      `- **Verified EARS Requirements (${staticAudit.verifiedReqs.length}):** ${staticAudit.verifiedReqs.join(', ')}`,
      `- **Live Gemini LLM Synthesis:** Set \`GEMINI_API_KEY\` in local \`.env\` or GitHub Actions Repository Secrets to enable live \`${model}\` natural-language diff commentary.`
    ].join('\n');
  }

  return {
    approved: staticAudit.passed,
    model,
    mode,
    verifiedReqs: staticAudit.verifiedReqs,
    findings: staticAudit.findings,
    markdownReport: [
      `## Gemini Core Agent — PR & Spec Review Report`,
      `- **Verdict:** ${staticAudit.passed ? 'APPROVED FOR MERGE' : 'CHANGES REQUESTED'}`,
      `- **Agent Mode:** \`${mode}\``,
      '',
      aiSection
    ].join('\n')
  };
}

export async function draftEarsSpecWithGemini({ featureTitle, userRequest, rootDir = REPO_ROOT }) {
  loadDotEnvIfPresent(rootDir);
  const ctx = collectKiroContext(rootDir);
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-pro';

  if (process.env.GEMINI_API_KEY) {
    const resp = await callGeminiApi({
      systemInstruction: `${ctx.agentPrompt}\n\n${ctx.steeringText}`,
      userPrompt: `Draft a Kiro EARS requirements.md, design.md, and tasks.md for feature "${featureTitle}":\n${userRequest}`,
      model
    });
    if (resp.liveApiUsed && resp.text) {
      return { mode: `live-google-gemini-api (${resp.model})`, content: resp.text };
    }
  }

  return {
    mode: 'deterministic-ears-template',
    content: [
      `# Requirements — ${featureTitle}`,
      '',
      '## User Story',
      userRequest,
      '',
      '## Acceptance Criteria (EARS)',
      `- **REQ-NEW-1:** WHEN ${featureTitle} is invoked with valid inputs THE SYSTEM SHALL return a deterministic cloned result.`,
      `- **REQ-NEW-2:** IF required inputs are missing or invalid, THEN THE SYSTEM SHALL throw a typed validation error.`
    ].join('\n')
  };
}

// CLI entrypoint (`node scripts/gemini-agent.mjs <status|ci-review>`)
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  loadDotEnvIfPresent();
  const cmd = process.argv[2] || 'status';

  if (cmd === 'status') {
    const audit = runStaticSpecAndCodeAudit();
    console.log(
      JSON.stringify(
        {
          agent: 'gemini-core',
          configuredModel: process.env.GEMINI_MODEL || 'gemini-2.5-pro',
          apiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
          staticSpecAuditPassed: audit.passed,
          verifiedEarsRequirements: audit.verifiedReqs
        },
        null,
        2
      )
    );
  } else if (cmd === 'ci-review') {
    const review = await runGeminiPrReview({ focus: 'GitHub Actions CI Pull Request Gate' });
    console.log(review.markdownReport);
    if (process.env.GITHUB_STEP_SUMMARY) {
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${review.markdownReport}\n`, 'utf8');
    }
    if (!review.approved) {
      process.exit(1);
    }
  }
}
