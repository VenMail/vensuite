import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const script = resolve('scripts/check-i18n-coverage.mjs');
test('coverage checks missing entries, placeholders and server catalogs', () => {
  const root = mkdtempSync(join(tmpdir(), 'locale-check-'));
  try {
    for (const dir of ['resources/js/i18n/auto/en', 'resources/js/i18n/auto/es', 'lang/en', 'lang/es']) mkdirSync(join(root, dir), { recursive: true });
    const write = (path, data) => writeFileSync(join(root, path), data);
    write('resources/js/i18n/auto/en/base.json', JSON.stringify({ title: 'Hello {name}', next: 'Next', template: 'Hello {{ first_name }}' }));
    write('resources/js/i18n/auto/es/base.json', JSON.stringify({ title: 'Hola {name}', next: 'Siguiente', template: 'Hola {{ first_name }}' }));
    write('lang/en/messages.php', '<?php return [];');
    write('lang/es/messages.php', '<?php return [];');
    const run = () => spawnSync(process.execPath, [script, '--strict', 'es'], { cwd: root, encoding: 'utf8' });
    assert.equal(run().status, 0);
    write('resources/js/i18n/auto/es/base.json', JSON.stringify({ title: 'Hola {nombre}', template: 'Hola {{ firstName }}' }));
    rmSync(join(root, 'lang/es/messages.php'));
    const failed = run();
    assert.equal(failed.status, 1);
    assert.match(failed.stdout, /2\/3 UI strings; 2 placeholder mismatches; 1 server files missing/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
