import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const source = readFileSync(new URL('../src/utils/localizeMeetingTemplate.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { localizeMeetingTemplate } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
const template = readFileSync(new URL('../src/assets/docs/templates/notes.html', import.meta.url), 'utf8');

test('translates the new meeting template while preserving its markup', () => {
  const dict = JSON.parse(readFileSync(new URL('../resources/js/i18n/auto/es/docs-meeting-template.json', import.meta.url))).DocsMeetingTemplate;
  const result = localizeMeetingTemplate(template, key => dict[key.split('.').pop()]);
  assert.match(result, /Notas de reunión/);
  assert.match(result, /Fecha \/ hora/);
  assert.match(result, /<table style="width: 100%/);
  assert.match(result, /data-type="taskList"/);
  assert.doesNotMatch(result, /Meeting Notes|Discussion Notes|Action Items/);
  assert.match(template, /Meeting Notes/);
});

test('escapes translated text and leaves unknown text and attributes unchanged', () => {
  const html = '<p title="Owner">Owner</p><p>Custom</p>';
  const result = localizeMeetingTemplate(html, () => 'A & <B>');
  assert.equal(result, '<p title="Owner">A &amp; &lt;B&gt;</p><p>Custom</p>');
});

test('meeting template has translated content for each supported locale', () => {
  for (const locale of ['fr', 'zh', 'pt', 'de', 'es', 'hi', 'id', 'ar', 'ms', 'ta', 'fil']) {
    const dict = JSON.parse(readFileSync(new URL(`../resources/js/i18n/auto/${locale}/docs-meeting-template.json`, import.meta.url))).DocsMeetingTemplate;
    const result = localizeMeetingTemplate(template, key => {
      const value = dict[key.split('.').pop()];
      assert.ok(value, `${locale}: missing ${key}`);
      return value;
    });
    assert.doesNotMatch(result, /Meeting Notes|Discussion Notes|Action Items/, locale);
  }
});

test('localizes business letter content while preserving its styled layout', async () => {
  const { localizeLetterTemplate } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
  const html = readFileSync(new URL('../src/assets/docs/templates/letter.html', import.meta.url), 'utf8');
  for (const locale of ['fr', 'zh', 'pt', 'de', 'es', 'hi', 'id', 'ar', 'ms', 'ta', 'fil']) {
    const dict = JSON.parse(readFileSync(new URL(`../resources/js/i18n/auto/${locale}/docs-letter-template.json`, import.meta.url))).DocsLetterTemplate;
    const result = localizeLetterTemplate(html, key => dict[key.split('.').pop()]);
    assert.doesNotMatch(result, /I am writing to express my strong interest/, locale);
    assert.match(result, /style="/);
    assert.match(result, /@example\.com/);
  }
});

test('localizes résumé template text while preserving example content and layout', async () => {
  const { localizeResumeTemplate } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
  const html = readFileSync(new URL('../src/assets/docs/templates/resume.html', import.meta.url), 'utf8');
  for (const locale of ['fr', 'zh', 'pt', 'de', 'es', 'hi', 'id', 'ar', 'ms', 'ta', 'fil']) {
    const dict = JSON.parse(readFileSync(new URL(`../resources/js/i18n/auto/${locale}/docs-resume-template.json`, import.meta.url))).DocsResumeTemplate;
    const result = localizeResumeTemplate(html, key => dict[key.split('.').pop()]);
    assert.doesNotMatch(result, /Professional Summary|Senior Position Title|Certifications & Awards/, locale);
    assert.match(result, /linkedin\.com\/in\/profile/);
    assert.match(result, /<strong>\[X\]%<\/strong>/);
  }
});

test('localizes project report content while retaining tables and structure', async () => {
  const { localizeReportTemplate } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
  const html = readFileSync(new URL('../src/assets/docs/templates/report.html', import.meta.url), 'utf8');
  for (const locale of ['fr', 'zh', 'pt', 'de', 'es', 'hi', 'id', 'ar', 'ms', 'ta', 'fil']) {
    const dict = JSON.parse(readFileSync(new URL(`../resources/js/i18n/auto/${locale}/docs-report-template.json`, import.meta.url))).DocsReportTemplate;
    const result = localizeReportTemplate(html, key => dict[key.split('.').pop()]);
    assert.doesNotMatch(result, /Project Analysis Report|Key Findings|Recommendations/, locale);
    assert.match(result, /<table/);
    assert.match(result, /email@example\.com/);
  }
});

test('localizes case study and SOP headings without changing styled structure', async () => {
  const { localizeComplexTemplate } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
  for (const name of ['case-study', 'sop']) {
    const html = readFileSync(new URL(`../src/assets/docs/templates/${name}.html`, import.meta.url), 'utf8');
    for (const locale of ['fr', 'zh', 'pt', 'de', 'es', 'hi', 'id', 'ar', 'ms', 'ta', 'fil']) {
      const dict = JSON.parse(readFileSync(new URL(`../resources/js/i18n/auto/${locale}/docs-complex-template.json`, import.meta.url))).DocsComplexTemplate;
      const result = localizeComplexTemplate(html, key => dict[key.split('.').pop()]);
      assert.doesNotMatch(result, /Standard Operating Procedure<|1\. Context<|2\. Definitions</, locale);
      assert.match(result, /<table/);
    }
  }
});

test('localizes SOP instructions in each language while preserving the steps', async () => {
  const { localizeSopProse, localizeComplexTemplate } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
  const html = readFileSync(new URL('../src/assets/docs/templates/sop.html', import.meta.url), 'utf8');
  for (const locale of ['fr', 'zh', 'pt', 'de', 'es', 'hi', 'id', 'ar', 'ms', 'ta', 'fil']) {
    const prose = JSON.parse(readFileSync(new URL(`../resources/js/i18n/auto/${locale}/docs-sop-prose.json`, import.meta.url))).DocsSopProse;
    const headings = JSON.parse(readFileSync(new URL(`../resources/js/i18n/auto/${locale}/docs-complex-template.json`, import.meta.url))).DocsComplexTemplate;
    const translate = key => (key.startsWith('DocsSopProse.') ? prose : headings)[key.split('.').pop()];
    const result = localizeSopProse(localizeComplexTemplate(html, translate), translate);
    assert.doesNotMatch(result, /Follow the steps below|Confirm prerequisites|Initial release/, locale);
    assert.match(result, /<table/);
    assert.match(result, /\[YYYY-MM-DD\]/);
  }
});

test('localizes case study prompts in each language while retaining its tables', async () => {
  const { localizeCaseStudyProse, localizeComplexTemplate } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
  const html = readFileSync(new URL('../src/assets/docs/templates/case-study.html', import.meta.url), 'utf8');
  for (const locale of ['fr', 'zh', 'pt', 'de', 'es', 'hi', 'id', 'ar', 'ms', 'ta', 'fil']) {
    const prose = JSON.parse(readFileSync(new URL(`../resources/js/i18n/auto/${locale}/docs-case-prose.json`, import.meta.url))).DocsCaseProse;
    const headings = JSON.parse(readFileSync(new URL(`../resources/js/i18n/auto/${locale}/docs-complex-template.json`, import.meta.url))).DocsComplexTemplate;
    const translate = key => (key.startsWith('DocsCaseProse.') ? prose : headings)[key.split('.').pop()];
    const result = localizeCaseStudyProse(localizeComplexTemplate(html, translate), translate);
    assert.doesNotMatch(result, /One-line summary of the challenge|What we’d change|Explain the approach/, locale);
    assert.match(result, /<table/);
    assert.match(result, /\[x%\]/);
  }
});
