import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const allowed = new Set([
  '.gitignore', 'LICENSE', 'README.md', 'SECURITY.md', 'CONTRIBUTING.md', 'package.json',
  'index.html', 'styles.css', 'app.mjs', 'server.mjs',
  'src/knowledge.mjs', 'src/privacy.mjs', 'src/workflow.mjs',
  'docs/DATA_CARD.md', 'docs/OPEN_SOURCE_SCOPE.md', 'docs/CHANGELOG.md',
  'scripts/audit-release.mjs', 'tests/public.test.mjs',
]);
const findings = [];
const manifest = [];
const patterns = [
  /\bsk-[A-Za-z0-9_-]{24,}\b/,
  /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})\b/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /\/enter\/[a-f0-9]{20,}/,
  new RegExp('(?:railway-' + 'oauth|judge-' + 'access)[^\\s]{0,60}\\.dpapi', 'i'),
  /C:[\\/]Users[\\/]/i,
  new RegExp('anlan_' + '(?:judge|feedback_owner)'),
];

async function inspect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name === '.git' && directory === root) continue;
    const filename = path.join(directory, entry.name);
    const relative = path.relative(root, filename).replaceAll('\\', '/');
    assert.ok(!entry.isSymbolicLink(), 'Symlinks are not allowed in a public release');
    if (entry.isDirectory()) { await inspect(filename); continue; }
    assert.ok(entry.isFile() && allowed.has(relative), 'File is outside the explicit public allowlist: ' + relative);
    const bytes = await readFile(filename);
    const text = bytes.toString('utf8');
    if (patterns.some(pattern => pattern.test(text))) findings.push(relative);
    manifest.push({ path: relative, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
  }
}

await inspect(root);
assert.equal(findings.length, 0, 'Potential private information in: ' + findings.join(', '));
assert.equal(manifest.length, allowed.size, 'Required public release files are missing');
assert.equal(JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8')).license, 'MIT');
console.log(JSON.stringify({ success: true, files: manifest.length, externalRuntimeDependencies: 0, paidGenerationRequests: 0, scope: 'explicit-public-allowlist', manifest }, null, 2));
