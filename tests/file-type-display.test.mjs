import test from 'node:test';
import assert from 'node:assert/strict';
import { displayFileType } from '../src/utils/fileTypeDisplay.mjs';

test('shows compact types for extensions and common MIME values', () => {
  assert.equal(displayFileType({ file_type: 'application/x-compressed' }), 'zip');
  assert.equal(displayFileType({ file_type: 'application/pdf; charset=binary' }), 'pdf');
  assert.equal(displayFileType({ file_type: 'DOCX' }), 'docx');
  assert.equal(displayFileType({ file_type: 'application/octet-stream', file_name: 'notes.xlsx' }), 'xlsx');
  assert.equal(displayFileType({ file_type: 'application/unknown', title: 'Budget' }), '');
  assert.equal(displayFileType({ is_folder: true, file_type: 'application/zip' }), 'folder');
});
