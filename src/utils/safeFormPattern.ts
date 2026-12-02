import { RE2JS } from 're2js';

// Keep the limits in sync with the form submission API. RE2 matches in linear
// time, and the limits also bound pattern compilation and memory consumption.
const MAX_PATTERN_BYTES = 512;
const MAX_ANSWER_BYTES = 10_000;
const encoder = new TextEncoder();
const cache = new Map<string, RE2JS | null>();

// This is the same conservative RE2/PCRE intersection enforced by the API.
function isSupported(pattern: string): boolean {
  if (pattern.includes('\x01')) return false;
  let inClass = false;
  let escaped = false;
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i];
    if (escaped) {
      if (/[a-zA-Z0-9]/.test(char) && !'aftnrdDsSwWbBAzxpP'.includes(char)) return false;
      escaped = false;
      continue;
    }
    if (char === '\\') { escaped = true; continue; }
    if (char === '[' && !inClass) { inClass = true; continue; }
    if (char === ']' && inClass) { inClass = false; continue; }
    if (inClass) continue;
    if (char === '(' && pattern[i + 1] === '*') return false;
    if (char === '(' && pattern[i + 1] === '?' && !/^\(\?(?::|[imsU-]+[:)])/.test(pattern.slice(i))) return false;
    if (char === '+' && ['*', '+', '?', '}'].includes(pattern[i - 1] ?? '')) return false;
  }
  return !escaped && !inClass;
}

function compilePattern(pattern: string): RE2JS | null {
  if (!pattern || encoder.encode(pattern).length > MAX_PATTERN_BYTES || !isSupported(pattern)) return null;
  if (cache.has(pattern)) return cache.get(pattern) ?? null;
  let compiled: RE2JS | null = null;
  try { compiled = RE2JS.compile(pattern); } catch { /* Invalid or unsupported expression. */ }
  if (cache.size >= 100) cache.delete(cache.keys().next().value!);
  cache.set(pattern, compiled);
  return compiled;
}

export function isValidFormPattern(pattern: string): boolean {
  return !pattern || compilePattern(pattern) !== null;
}

export function matchFormPattern(pattern: string, value: string): 'match' | 'mismatch' | 'invalid' | 'too_long' {
  if (encoder.encode(value).length > MAX_ANSWER_BYTES) return 'too_long';
  const compiled = compilePattern(pattern);
  if (!compiled) return 'invalid';
  try { return compiled.test(value) ? 'match' : 'mismatch'; } catch { return 'invalid'; }
}
