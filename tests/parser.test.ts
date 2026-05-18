import test from 'node:test';
import assert from 'node:assert/strict';
import { formatSummary, parseLine, parseStream } from '../src/parser.ts';

test('parseLine builds a structured record', () => {
  const raw = JSON.stringify({ event: 'delta', id: 'req-1', ts: 1710000000, data: { bytes: 42 } });
  const result = parseLine(raw, 7);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(result.record, {
    line: 7,
    event: 'delta',
    id: 'req-1',
    ts: '1710000000',
    data: { bytes: 42 },
    raw,
  });
});

test('parseLine rejects malformed input', () => {
  const result = parseLine('{not json', 2);
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.error.message, 'invalid json');
});

test('parseStream skips blanks and comments', () => {
  const input = [
    '# nginx access stream',
    '',
    JSON.stringify({ event: 'delta', id: 'a', data: { status: 200 } }),
    JSON.stringify({ event: 'done', id: 'b' }),
  ].join(String.fromCharCode(10));
  const result = parseStream(input);
  assert.equal(result.records.length, 2);
  assert.equal(result.stats.blankLines, 1);
  assert.equal(result.stats.comments, 1);
});

test('parseStream filters by event', () => {
  const input = [
    JSON.stringify({ event: 'delta', id: 'a' }),
    JSON.stringify({ event: 'done', id: 'b' }),
    JSON.stringify({ event: 'delta', id: 'c' }),
  ].join(String.fromCharCode(10));
  const result = parseStream(input, { event: 'delta' });
  assert.deepEqual(result.records.map((record) => record.id), ['a', 'c']);
  assert.equal(result.stats.skipped, 1);
  assert.match(formatSummary(result), /matched=2/);
});

test('parseStream reports invalid lines', () => {
  const input = [
    JSON.stringify({ event: 'delta' }),
    'nope',
    JSON.stringify({ id: 'missing' }),
  ].join(String.fromCharCode(10));
  const result = parseStream(input);
  assert.equal(result.errors.length, 2);
  assert.equal(result.stats.invalid, 2);
});
