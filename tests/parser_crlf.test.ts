import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStream } from '../src/parser.ts';

test('parseStream handles CRLF input', () => {
  const input = [
    JSON.stringify({ event: 'delta', id: 'a' }),
    JSON.stringify({ event: 'done', id: 'b' }),
  ].join(String.fromCharCode(13, 10));
  const result = parseStream(input);
  assert.equal(result.records.length, 2);
  assert.equal(result.records[0].id, 'a');
  assert.equal(result.errors.length, 0);
});
