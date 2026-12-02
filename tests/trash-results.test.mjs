import { test } from 'node:test';
import assert from 'node:assert/strict';
import { retainUndeletedTrash } from '../src/utils/trashResults.js';

test('partial trash deletion leaves failed entries available for retry', () => {
  const items = [{ id: 'deleted', title: 'A' }, { id: 'failed', title: 'B' }, { title: 'C' }];
  assert.deepEqual(retainUndeletedTrash(items, ['deleted']), [{ id: 'failed', title: 'B' }, { title: 'C' }]);
  assert.equal(items.length, 3);
});
