import { readFileSync, appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

// Rules come from the immutable base checkout, never the candidate branch.
export function planRelease(files, rules) {
  if (!Array.isArray(files) || files.some(file => typeof file !== 'string') || rules.schema !== 1 || rules.mode !== 'observe' || !Array.isArray(rules.rules)) throw new Error('Invalid changed-file inventory or trusted rules');
  const checks = new Set();
  const triggered = [];
  for (const rule of rules.rules) {
    if (!Array.isArray(rule.patterns) || !Array.isArray(rule.checks)) throw new Error('Invalid trusted rule');
    if (files.some(file => rule.patterns.some(pattern => new RegExp(pattern).test(file)))) {
      triggered.push(rule.id);
      for (const check of rule.checks) {
        if (!['test', 'lint', 'build', 'verify', 'verify:calibrate', 'verify:integration', 'verify:integration:calibrate', 'verify:pdf', 'verify:properties', 'verify:differential'].includes(check)) throw new Error(`Unsupported required check: ${check}`);
        checks.add(check);
      }
    }
  }
  const gateChange = files.some(file => /^(scripts\/release\/|\.github\/workflows\/production-gate)/.test(file));
  if (gateChange) { checks.add('verify:calibrate'); triggered.push('release-gate'); }
  const quality = files.some(file => /^(src\/app\/api\/rules\/query\/|src\/lib\/(knowledge-evidence|rules-knowledge|local-grounded-answer)|src\/components\/(AnswerReferences|EditorialConversation)|scripts\/check-knowledge-quality)/.test(file));
  const review = gateChange || files.some(file => /^(scripts\/verification\/|\.github\/workflows\/verification|vitest\.config|package(-lock)?\.json$|AGENTS\.md$|docs\/verification-mechanism\.md$)/.test(file));
  return { checks: [...checks].sort(), triggered, integration: checks.has('verify:integration') || checks.has('verify:integration:calibrate'), integrationCalibration: checks.has('verify:integration:calibrate'), pdf: checks.has('verify:pdf'), calibration: checks.has('verify:calibrate'), differential: checks.has('verify:differential'), properties: checks.has('verify:properties'), quality, review };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const files = JSON.parse(process.env.RELEASE_CHANGED_FILES || 'null');
  const rules = JSON.parse(readFileSync('scripts/verification/observe-rules.json', 'utf8'));
  const plan = planRelease(files, rules);
  if (!process.env.GITHUB_OUTPUT) throw new Error('GITHUB_OUTPUT is required');
  appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(plan).map(([key, value]) => `${key}=${JSON.stringify(value)}\n`).join(''));
  console.log(JSON.stringify(plan));
}
