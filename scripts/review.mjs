import fs from 'node:fs';
import path from 'node:path';

const errors = [];
if (!fs.existsSync('specs') || fs.readdirSync('specs').length === 0) {
  errors.push('Missing approved spec in specs/');
}
for (const file of fs.readdirSync('src')) {
  const src = fs.readFileSync(path.join('src', file), 'utf8');
  if (/\bconsole\.log\s*\(/.test(src)) errors.push(`src/${file}: console.log forbidden`);
  if (/@ts-ignore|\bas\s+any\b/.test(src)) errors.push(`src/${file}: type escapes forbidden`);
}
for (const file of fs.readdirSync('tests')) {
  const tst = fs.readFileSync(path.join('tests', file), 'utf8');
  if (/\b(test|it)\.(only|skip)\b/.test(tst)) errors.push(`tests/${file}: .only/.skip forbidden`);
}
if (errors.length) {
  console.error('Review Gate FAILED:\n - ' + errors.join('\n - '));
  process.exit(1);
}
console.log('Review Gate PASS: 0 findings.');
