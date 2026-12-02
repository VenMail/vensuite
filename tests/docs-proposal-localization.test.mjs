import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../src/utils/localizeProposalTemplate.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { localizeProposalTemplate } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
const template = readFileSync(new URL('../src/assets/docs/templates/proposal.html', import.meta.url), 'utf8');
const flatten = (object, prefix = '') => Object.fromEntries(Object.entries(object).flatMap(([key, value]) => {
  const path = prefix ? `${prefix}.${key}` : key;
  return typeof value === 'string' ? [[path, value]] : Object.entries(flatten(value, path));
}));

test('proposal text is translated in each locale without changing template markup', () => {
  for (const locale of ['fr', 'zh', 'pt', 'de', 'es', 'hi', 'id', 'ar', 'ms', 'ta', 'fil']) {
    const dir = new URL(`../resources/js/i18n/auto/${locale}/`, import.meta.url);
    const messages = Object.assign({}, ...readdirSync(dir).filter(name => name.endsWith('.json')).sort().map(name => flatten(JSON.parse(readFileSync(new URL(name, dir))))));
    const result = localizeProposalTemplate(template, key => {
      const value = messages[key];
      assert.equal(typeof value, 'string', `${locale}: missing ${key}`);
      return value;
    });
    assert.doesNotMatch(result, /Project Proposal|One-line description of the initiative|Risks & Mitigations/, locale);
    assert.match(result, /<table style="width: 100%/);
    assert.match(result, /\[YYYY-MM-DD\]/);
  }
  assert.match(template, /Project Proposal/);
});

test('escapes translated text and leaves attributes and unknown text intact', () => {
  const result = localizeProposalTemplate('<p title="Objective">Objective</p><p>Custom</p>', () => 'A & <B>');
  assert.equal(result, '<p title="Objective">A &amp; &lt;B&gt;</p><p>Custom</p>');
});
