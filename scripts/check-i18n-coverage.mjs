#!/usr/bin/env node
// Report missing catalog strings and changed interpolation tokens before a locale is enabled.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(process.cwd());
const catalogs = join(root, 'resources/js/i18n/auto');
const requested = process.argv.slice(2).filter(arg => !arg.startsWith('--'));
const locales = requested.length ? requested : ['pt', 'de', 'es', 'hi', 'id', 'ar', 'ms', 'ta', 'fil', 'zh'];
const detail = process.argv.includes('--details');
const fail = process.argv.includes('--strict');

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : entry.isFile() && entry.name.endsWith('.json') ? [path] : [];
  }).sort();
}
function flatten(value, prefix = '', result = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
  for (const [key, item] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof item === 'string') result[path] = item;
    else flatten(item, path, result);
  }
  return result;
}
function bundle(locale) {
  const result = {};
  for (const file of walk(join(catalogs, locale))) Object.assign(result, flatten(JSON.parse(readFileSync(file, 'utf8'))));
  return result;
}
function placeholders(value) {
  return [...value.matchAll(/\{\{\s*[\w.]+\s*\}\}|\{[\w.]+\}|:[A-Za-z_][A-Za-z_0-9]*/g)].map(m => m[0]).sort();
}
const source = bundle('en');
if (!Object.keys(source).length) throw new Error('English translation catalog is empty or unavailable');
let hasIssues = false;
for (const locale of locales) {
  const target = bundle(locale);
  const missing = [], mismatched = [], identical = [];
  for (const [key, value] of Object.entries(source)) {
    if (typeof target[key] !== 'string' || !target[key].trim()) missing.push(key);
    else {
      if (JSON.stringify(placeholders(value)) !== JSON.stringify(placeholders(target[key]))) mismatched.push(key);
      if (target[key] === value) identical.push(key);
    }
  }
  const serverRoot = join(root, 'lang');
  let missingServer = [];
  if (existsSync(join(serverRoot, 'en'))) {
    const serverBase = join(serverRoot, 'en');
    const phpFiles = (dir, relative = '') => readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
      const name = join(relative, entry.name);
      return entry.isDirectory() ? phpFiles(join(dir, entry.name), name)
        : entry.isFile() && entry.name.endsWith('.php') ? [name] : [];
    });
    missingServer = phpFiles(serverBase).filter(name => !existsSync(join(serverRoot, locale, name)));
  }
  hasIssues ||= missing.length > 0 || mismatched.length > 0 || missingServer.length > 0;
  console.log(`${locale}: ${Object.keys(source).length - missing.length}/${Object.keys(source).length} UI strings; ${mismatched.length} placeholder mismatches; ${missingServer.length} server files missing; ${identical.length} identical to English (review)`);
  if (detail) {
    if (missing.length) console.log(`  Missing UI keys: ${missing.join(', ')}`);
    if (mismatched.length) console.log(`  Placeholder mismatches: ${mismatched.join(', ')}`);
    if (identical.length) console.log(`  Identical to English (review): ${identical.join(', ')}`);
    if (missingServer.length) console.log(`  Missing server files: ${missingServer.join(', ')}`);
  }
}
if (hasIssues && fail) process.exitCode = 1;
