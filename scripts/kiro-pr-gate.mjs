import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];

// 1. Verify Gemini Core Agent & MCP settings in .kiro/
const agentPath = path.join(root, '.kiro', 'agents', 'gemini-core.md');
const mcpPath = path.join(root, '.kiro', 'settings', 'mcp.json');
if (!fs.existsSync(agentPath)) {
  errors.push('Missing .kiro/agents/gemini-core.md custom Gemini Core Agent definition.');
}
if (!fs.existsSync(mcpPath)) {
  errors.push('Missing .kiro/settings/mcp.json Gemini MCP configuration.');
} else {
  const mcp = JSON.parse(fs.readFileSync(mcpPath, 'utf8'));
  if (!mcp.mcpServers || !mcp.mcpServers['gemini-core']) {
    errors.push('.kiro/settings/mcp.json must register the "gemini-core" MCP server.');
  }
}

// 2. Verify .kiro/steering/*.md frontmatter
const steeringDir = path.join(root, '.kiro', 'steering');
for (const file of ['product.md', 'tech.md', 'lifecycle-cicd.md']) {
  const full = path.join(steeringDir, file);
  if (!fs.existsSync(full)) {
    errors.push(`Missing .kiro/steering/${file}`);
  } else if (!/^---\s*\ninclusion:\s*(always|fileMatch|manual|auto)/m.test(fs.readFileSync(full, 'utf8'))) {
    errors.push(`.kiro/steering/${file} missing frontmatter inclusion rule.`);
  }
}

// 3. Verify .kiro/hooks/*.json v1 schema
const hooksDir = path.join(root, '.kiro', 'hooks');
if (!fs.existsSync(hooksDir)) {
  errors.push('Missing .kiro/hooks directory.');
} else {
  for (const f of fs.readdirSync(hooksDir).filter((x) => x.endsWith('.json'))) {
    const h = JSON.parse(fs.readFileSync(path.join(hooksDir, f), 'utf8'));
    if (h.version !== 'v1' || !Array.isArray(h.hooks)) {
      errors.push(`.kiro/hooks/${f} must follow Kiro v1 hook schema.`);
    }
  }
}

// 4. Verify Pure Domain & 100% @ears REQ-* coverage for completed specs
const domainCode = fs.readFileSync(path.join(root, 'src', 'standupTracker.mjs'), 'utf8');
if (/\bnode:(fs|http|https)\b|\bfetch\s*\(/.test(domainCode)) {
  errors.push('src/standupTracker.mjs must remain pure (no file or HTTP I/O).');
}

const testCode = fs.readFileSync(path.join(root, 'tests', 'standupTracker.test.mjs'), 'utf8');
const specsDir = path.join(root, '.kiro', 'specs');
const verifiedReqs = [];

for (const folder of fs.readdirSync(specsDir).sort()) {
  const full = path.join(specsDir, folder);
  if (!fs.statSync(full).isDirectory()) continue;
  const reqPath = path.join(full, 'requirements.md');
  const tasksPath = path.join(full, 'tasks.md');
  const reqMd = fs.readFileSync(reqPath, 'utf8');
  const tasksMd = fs.readFileSync(tasksPath, 'utf8');

  if (!/\bTHE SYSTEM SHALL\b/.test(reqMd)) {
    errors.push(`.kiro/specs/${folder}/requirements.md must use EARS "THE SYSTEM SHALL" syntax.`);
  }

  const allDone = !/^\s*-\s+\[ \]/m.test(tasksMd) && /^\s*-\s+\[[xX]\]/m.test(tasksMd);
  if (allDone) {
    for (const m of reqMd.matchAll(/\*\*(REQ-\d+):\*\*/g)) {
      verifiedReqs.push(m[1]);
      if (!testCode.includes(`@ears ${m[1]}`)) {
        errors.push(`Completed spec ${folder} requirement ${m[1]} is missing "@ears ${m[1]}" in tests/standupTracker.test.mjs.`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error('Kiro + Gemini Gate FAILED:\n - ' + errors.join('\n - '));
  process.exit(1);
}

console.log(
  `Kiro + Gemini Gate PASS: gemini-core agent + MCP active, pure domain verified, ${verifiedReqs.length}/${verifiedReqs.length} completed EARS requirements (${verifiedReqs.join(', ')}) traced to @ears tests.`
);
