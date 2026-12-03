import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('form block descriptions track locale changes after the menu is imported', async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  try {
    const { initI18n, setLocale } = await server.ssrLoadModule('/src/i18n/index.ts');
    const { slashMenuItems } = await server.ssrLoadModule('/src/components/forms/blocks/types.ts');
    const { computed } = await import('vue');
    const key = 'Forms.Blocks.Types.text.single_line_text_input';
    initI18n('en', { en: { [key]: 'Single line' }, es: { [key]: 'Una línea' } });
    const description = computed(() => slashMenuItems.find(item => item.id === 'short').description);
    assert.equal(description.value, 'Single line');
    setLocale('es');
    assert.equal(description.value, 'Una línea');
  } finally {
    await server.close();
  }
});
