import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCli } from '../src/cli.ts';

function capture() {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out,
    err,
    io: {
      out: (line: string) => out.push(line),
      err: (line: string) => err.push(line),
    },
  };
}

test('runCli filters records and prints a summary', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'sparity-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'stream.log');
  await writeFile(file, [
    JSON.stringify({ event: 'delta', id: 'a' }),
    JSON.stringify({ event: 'done', id: 'b' }),
  ].join(String.fromCharCode(10)));
  const captured = capture();
  const code = await runCli([file, '--event', 'delta'], captured.io);
  assert.equal(code, 0);
  assert.match(captured.out.join(String.fromCharCode(10)), /delta/);
  assert.doesNotMatch(captured.out.join(String.fromCharCode(10)), /done/);
  assert.match(captured.err.join(String.fromCharCode(10)), /matched=1/);
});

test('runCli returns json and strict exit code', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'sparity-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'stream.log');
  await writeFile(file, [
    JSON.stringify({ event: 'delta' }),
    'not-json',
  ].join(String.fromCharCode(10)));
  const captured = capture();
  const code = await runCli([file, '--json', '--strict'], captured.io);
  assert.equal(code, 1);
  const payload = JSON.parse(captured.out.join(String.fromCharCode(10)));
  assert.equal(payload.records.length, 1);
  assert.equal(payload.errors.length, 1);
});
