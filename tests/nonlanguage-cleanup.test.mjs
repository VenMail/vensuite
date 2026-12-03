import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const script = resolve('scripts/remove-i18n-nonlanguage.mjs');
test('reviewed cleanup refuses live references, removes only reviewed keys, and preserves text', () => {
  const root = mkdtempSync(join(tmpdir(), 'i18n-cleanup-'));
  const put = (p, content) => { mkdirSync(join(root, p, '..'), { recursive: true }); writeFileSync(join(root, p), content); };
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: 'utf8' });
  try {
    put('scripts/i18n-nonlanguage-keys.json', JSON.stringify([{ key: 'Sample.css', english: 'text-sm font-medium', sourceLiterals: ['translateSample()'] }]));
    put('resources/js/i18n/auto/en/base.json', JSON.stringify({ Sample: { css: 'text-sm font-medium', label: 'Welcome' } }));
    put('resources/js/i18n/auto/fr/other.json', JSON.stringify({ Sample: { css: 'text-sm font-medium', label: 'Bienvenue' } }));
    // Source can live in either application root; the checker scans the appropriate roots.
    put('resources/js/example.ts', "const label = t('Sample.css')");
    put('src/example.ts', "const label = t('Sample.css')");
    assert.notEqual(run('--apply').status, 0);
    assert.equal(JSON.parse(readFileSync(join(root, 'resources/js/i18n/auto/en/base.json'))).Sample.css, 'text-sm font-medium');
    put('resources/js/example.ts', "const label = 'text-sm font-medium'");
    assert.notEqual(run('--apply').status, 0, 'a reference in src alone must block removal');
    assert.equal(JSON.parse(readFileSync(join(root, 'resources/js/i18n/auto/en/base.json'))).Sample.css, 'text-sm font-medium');
    put('src/example.ts', "const label = 'text-sm font-medium'");
    put('resources/js/i18n/helper.ts', "const label = t('Sample.css')");
    assert.notEqual(run('--apply').status, 0, 'a reference in the i18n source directory must block removal');
    put('resources/js/i18n/helper.ts', "const label = 'text-sm font-medium'");
    put('resources/js/example.ts', 'const label = translateSample()');
    put('src/example.ts', 'const label = translateSample()');
    assert.notEqual(run('--apply').status, 0);
    put('resources/js/example.ts', "const label = 'text-sm font-medium'");
    put('src/example.ts', "const label = 'text-sm font-medium'");
    assert.equal(run().status, 0);
    assert.equal(JSON.parse(readFileSync(join(root, 'resources/js/i18n/auto/fr/other.json'))).Sample.css, 'text-sm font-medium');
    assert.equal(run('--apply').status, 0);
    assert.deepEqual(JSON.parse(readFileSync(join(root, 'resources/js/i18n/auto/en/base.json'))), { Sample: { label: 'Welcome' } });
    assert.deepEqual(JSON.parse(readFileSync(join(root, 'resources/js/i18n/auto/fr/other.json'))), { Sample: { label: 'Bienvenue' } });
    assert.equal(run('--apply').status, 0); // Removing the same reviewed key again is safe.
    put('resources/js/i18n/auto/fr/other.json', JSON.stringify({ Sample: { css: 'text-sm font-medium', label: 'Bienvenue' } }));
    assert.notEqual(run('--apply').status, 0); // An orphaned locale entry requires review.
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('broad heuristic cleanup cannot delete catalog entries', () => {
  const result = spawnSync(process.execPath, [resolve('scripts/restore-i18n-invalid.js'), '--apply'], { encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Automatic heuristic deletion is disabled/);
});
