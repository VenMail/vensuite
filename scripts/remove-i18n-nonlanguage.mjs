#!/usr/bin/env node
// Remove only reviewed non-language keys, and only after their usages have been restored.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';

const root = resolve(process.cwd());
const manifest = JSON.parse(readFileSync(join(root, 'scripts/i18n-nonlanguage-keys.json'), 'utf8'));
const locales = join(root, 'resources/js/i18n/auto');
const apply = process.argv.includes('--apply');
const crawl = (dir, predicate) => !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  if (entry.name === 'node_modules' || entry.name.startsWith('.')) return [];
  const p = join(dir, entry.name);
  return entry.isDirectory() ? crawl(p, predicate) : entry.isFile() && predicate(p) ? [p] : [];
});
const getParent = (object, key) => {
  const parts = key.split('.'); const leaf = parts.pop(); let node = object;
  for (const part of parts) {
    if (!node || typeof node !== 'object' || Array.isArray(node) || !Object.hasOwn(node, part)) return null;
    node = node[part];
  }
  return node && typeof node === 'object' && !Array.isArray(node) && Object.hasOwn(node, leaf) ? { node, leaf } : null;
};
const sources = ['src', 'resources/js', 'resources/views'].flatMap(dir =>
  crawl(join(root, dir), p => /\.(?:js|jsx|mjs|ts|tsx|vue|svelte|php)$/.test(p)));
for (const { key, sourceLiterals = [] } of manifest) {
  const uses = sources.filter(path => {
    const content = readFileSync(path, 'utf8');
    return [key, ...sourceLiterals].some(reference => content.includes(reference));
  });
  if (uses.length) throw new Error(`Refusing to remove ${key}: still referenced by ${uses.map(p => relative(root, p)).join(', ')}`);
}
const jsonFiles = (dir) => !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true }).flatMap(e => {
  const p = join(dir, e.name);
  return e.isDirectory() ? jsonFiles(p) : e.isFile() && p.endsWith('.json') ? [p] : [];
});
const files = jsonFiles(locales);
const parsed = files.map(path => ({ path, content: JSON.parse(readFileSync(path, 'utf8')) }));
for (const { key, english } of manifest) {
  const baseHits = parsed.filter(f => relative(locales, f.path).startsWith('en/')).map(f => getParent(f.content, key)).filter(Boolean);
  if (!baseHits.length) {
    if (parsed.some(file => getParent(file.content, key))) throw new Error(`English value missing while translations remain for ${key}; review before removing`);
    continue; // Already removed from every catalog.
  }
  if (baseHits.some(({ node, leaf }) => node[leaf] !== english)) throw new Error(`English value changed for ${key}; review before removing`);
}
let changed = 0, removed = 0;
for (const file of parsed) {
  let modified = false;
  for (const { key } of manifest) {
    const found = getParent(file.content, key);
    if (found) { delete found.node[found.leaf]; removed++; modified = true; }
  }
  if (modified) {
    changed++;
    if (apply) writeFileSync(file.path, JSON.stringify(file.content, null, 2) + '\n');
  }
}
console.log(`${apply ? 'Removed' : 'Would remove'} ${removed} occurrences of ${manifest.length} reviewed keys across ${changed} catalog files.`);
