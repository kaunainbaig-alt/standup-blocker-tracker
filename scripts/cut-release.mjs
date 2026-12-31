import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const version = process.argv[2] || 'v1.1.0';

const specsDir = path.join(root, '.kiro', 'specs');
const shippedSpecs = [];
const verifiedReqs = [];

for (const folder of fs.readdirSync(specsDir).sort()) {
  const full = path.join(specsDir, folder);
  if (!fs.statSync(full).isDirectory()) continue;
  const reqPath = path.join(full, 'requirements.md');
  const tasksPath = path.join(full, 'tasks.md');
  const tasksMd = fs.readFileSync(tasksPath, 'utf8');
  const allDone = !/^\s*-\s+\[ \]/m.test(tasksMd) && /^\s*-\s+\[[xX]\]/m.test(tasksMd);
  if (allDone) {
    const reqMd = fs.readFileSync(reqPath, 'utf8');
    const ids = Array.from(reqMd.matchAll(/\*\*(REQ-\d+):\*\*/g)).map((m) => m[1]);
    verifiedReqs.push(...ids);
    shippedSpecs.push({
      spec: folder,
      requirementsSha256: crypto.createHash('sha256').update(reqMd, 'utf8').digest('hex'),
      earsRequirements: ids
    });
  }
}

const outDir = path.join(root, 'releases');
fs.mkdirSync(outDir, { recursive: true });
const manifest = {
  version,
  repository: 'kaunainbaig-alt/standup-blocker-tracker',
  coreAgent: 'gemini-core',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-pro',
  releasedAt: new Date().toISOString(),
  verifiedEarsRequirements: verifiedReqs,
  shippedSpecs
};

fs.writeFileSync(path.join(outDir, `${version}.json`), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(`Cut production release manifest -> releases/${version}.json (${verifiedReqs.length} EARS REQs sealed).`);
