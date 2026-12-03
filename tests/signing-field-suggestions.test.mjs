import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestSigningFields } from '../src/utils/signingFieldSuggestions.js';
const signer = email => ({ email });
const label = (text, x, y, pageIndex = 0) => ({ text, x, y, pageIndex, width: 15, height: 1.5 });

test('suggests two columns in signer order and positions fields below explicit labels', () => {
  const items = [label('Full name', 8, 20), label('Full name', 55, 20), label('Title or signing capacity', 8, 29), label('Title or signing capacity', 55, 29), label('Signature', 8, 40), label('Signature', 55, 40), label('Date signed', 8, 50), label('Date signed', 55, 50), label('Authorised signatures', 8, 10)];
  const fields = suggestSigningFields(items, [signer('first@example.com'), signer('second@example.com')]);
  assert.equal(fields.length, 8);
  assert.deepEqual(fields.map(f => f.type), ['text','text','text','text','signature','signature','date','date']);
  assert.equal(fields.find(f => f.x === 55 && f.type === 'signature').signerEmail, 'second@example.com');
  assert.ok(fields.find(f => f.type === 'signature').y > 40);
  assert.ok(fields.every(f => f.x + f.width <= 100 && f.y + f.height <= 100));
});

test('does not assign a partial or ambiguous layout to the wrong signer', () => {
  assert.deepEqual(suggestSigningFields([label('Signature', 10, 20)], [signer('a@example.com'), signer('b@example.com')]), []);
  assert.deepEqual(suggestSigningFields([label('Some signature text in a paragraph', 10, 20)], [signer('a@example.com')]), []);
  assert.deepEqual(suggestSigningFields([label('Full name', 10, 20)], [signer('a@example.com')]), []);
});

test('recognizes localized explicit labels and ignores unrelated blocks', () => {
  const fields = suggestSigningFields([label('Unterschrift', 10, 45), label('Vollständiger Name', 10, 37), label('Name of signer', 10, 2)], [signer('a@example.com')]);
  assert.equal(fields.length, 2);
  assert.deepEqual(fields.map(f => f.type).sort(), ['signature', 'text']);
});

test('recognizes labels split into adjacent PDF text runs', () => {
  const fields = suggestSigningFields([
    { ...label('Full', 10, 30), width: 4 },
    { ...label('name', 14.5, 30), width: 5 },
    { ...label('Signature', 10, 40), width: 10 },
  ], [signer('a@example.com')]);
  assert.equal(fields.filter(f => f.type === 'text').length, 1);
  assert.equal(fields.find(f => f.type === 'text').label, 'Full name');
});
