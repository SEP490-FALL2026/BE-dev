import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { assignShards, suiteKey } from '../../test/config/suite-shards.cjs';
import TimedSequencer from '../../test/config/timed-sequencer.cjs';

const require = createRequire(import.meta.url);
const root = new URL('../../', import.meta.url);
const rootPath = fileURLToPath(root);

test('VD-7B3: unmeasured file appears exactly once and deleted files do not skew median or enter shards', () => {
  const files = ['a.ts', 'b.ts', 'c.ts', 'new.ts'];
  const seconds = {
    'a.ts': 10,
    'b.ts': 20,
    'c.ts': 30,
    'deleted-huge.ts': 999999,
  };
  const shards = assignShards(files, seconds, 2);
  const flat = shards.flat();
  assert.equal(flat.filter((f) => f === 'new.ts').length, 1);
  assert.equal(flat.includes('deleted-huge.ts'), false);
  // Measured in files are [10, 20, 30] -> median 20 (not 25 or higher from deleted-huge).
  // Weights: c=30, b=20, new=20, a=10 -> shard0: [c(30), a(10)]=40, shard1: [b(20), new(20)]=40.
  assert.deepEqual(shards, [
    ['c.ts', 'a.ts'],
    ['b.ts', 'new.ts'],
  ]);
});

test('assignShards uses even-count median, treats 0 as valid, and defaults to 1 when none measured', () => {
  // Even measured: [0, 10] -> median 5. Order: b(10), new(5), z(0).
  assert.deepEqual(assignShards(['z.ts', 'b.ts', 'new.ts'], { 'z.ts': 0, 'b.ts': 10 }, 2), [
    ['b.ts'],
    ['new.ts', 'z.ts'],
  ]);
  // Zero measured: all weight 1, tie-break by code unit order into lightest/lowest shard.
  assert.deepEqual(assignShards(['c.ts', 'a.ts', 'b.ts'], {}, 2), [['a.ts', 'c.ts'], ['b.ts']]);
});

test('assignShards covers every input exactly once for shardCount 1..6', () => {
  const files = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9'];
  const seconds = { f1: 1, f2: 15, f3: 0, f4: 7.5, f5: 3, f6: 22 };
  for (let count = 1; count <= 6; count += 1) {
    const shards = assignShards(files, seconds, count);
    assert.equal(shards.length, count);
    assert.deepEqual([...shards.flat()].sort(), [...files].sort());
  }
});

test('assignShards balances heaviest-first into lightest shard with deterministic tie-breaks', () => {
  assert.deepEqual(assignShards(['a', 'b', 'c', 'd'], { a: 10, b: 9, c: 2, d: 1 }, 2), [
    ['a', 'd'],
    ['b', 'c'],
  ]);
  assert.deepEqual(assignShards(['a', 'b', 'c', 'd'], { a: 10, b: 10, c: 5, d: 5 }, 2), [
    ['a', 'c'],
    ['b', 'd'],
  ]);
});

test('assignShards is invariant to input order', () => {
  const files = ['alpha.ts', 'beta.ts', 'gamma.ts', 'delta.ts', 'epsilon.ts', 'zeta.ts'];
  const seconds = { 'alpha.ts': 12.4, 'beta.ts': 8, 'gamma.ts': 8, 'delta.ts': 3.1, 'epsilon.ts': 1 };
  const forward = assignShards(files, seconds, 4);
  const reversed = assignShards([...files].reverse(), seconds, 4);
  assert.deepEqual(reversed, forward);
});

test('suiteKey produces identical POSIX keys on win32 and posix paths', () => {
  const win = suiteKey('D:\\repo', 'D:\\repo\\test\\integration\\foo\\bar.integration-spec.ts', path.win32);
  const posix = suiteKey('/repo', '/repo/test/integration/foo/bar.integration-spec.ts', path.posix);
  assert.equal(win, 'test/integration/foo/bar.integration-spec.ts');
  assert.equal(posix, win);
});

test('TimedSequencer.shard returns exact Test objects and sort orders heaviest-first only after sharding', () => {
  const makeTest = (rel, duration) => ({
    path: path.join(rootPath, rel),
    duration,
    context: { config: { rootDir: rootPath } },
  });
  const seconds = JSON.parse(readFileSync(new URL('test/config/suite-seconds.json', root), 'utf8'));
  const sortedEntries = Object.entries(seconds)
    .filter(([, s]) => s > 0)
    .sort(([, a], [, b]) => b - a);
  assert.ok(sortedEntries.length >= 4, 'suite-seconds.json must contain measured suites');

  const sampleKeys = [
    sortedEntries[sortedEntries.length - 1][0],
    sortedEntries[0][0],
    sortedEntries[1][0],
    sortedEntries[2][0],
  ];
  const tests = sampleKeys.map((k, i) => makeTest(k, i + 1));

  const shardedSeq = new TimedSequencer();
  const shard1 = shardedSeq.shard(tests, { shardIndex: 1, shardCount: 2 });
  const expectedShard1 = assignShards(sampleKeys, seconds, 2)[0];
  assert.deepEqual(
    shard1.map((t) => suiteKey(rootPath, t.path)),
    expectedShard1,
  );
  for (const t of shard1) assert.ok(tests.includes(t), 'shard must return original Test objects');

  const sortedAfterShard = shardedSeq.sort([...shard1].reverse());
  assert.equal(sortedAfterShard[0].path, path.join(rootPath, sortedEntries[0][0]));

  // Unsharded runner (_serial, timing) must keep super.sort ordering (hasteFS size desc), not suite-seconds.json.
  const unshardedSeq = new TimedSequencer();
  const sizes = new Map([
    [path.join(rootPath, sortedEntries[sortedEntries.length - 1][0]), 1000],
    [path.join(rootPath, sortedEntries[0][0]), 1],
  ]);
  const hasteFS = { getSize: (p) => sizes.get(p) };
  const fakeA = {
    path: path.join(rootPath, sortedEntries[sortedEntries.length - 1][0]),
    context: { config: { rootDir: rootPath, cacheDirectory: path.join(rootPath, '.jest-cache-test') }, hasteFS },
  };
  const fakeB = {
    path: path.join(rootPath, sortedEntries[0][0]),
    context: { config: { rootDir: rootPath, cacheDirectory: path.join(rootPath, '.jest-cache-test') }, hasteFS },
  };
  const superSorted = unshardedSeq.sort([fakeB, fakeA]);
  assert.equal(superSorted[0], fakeA);
});

test('real Jest --shard=1/4..4/4 matches assignShards exactly with no missing or duplicate suites', () => {
  const jestBin = require.resolve('jest/bin/jest');
  const list = (extraArgs = []) => {
    const out = execFileSync(
      process.execPath,
      [jestBin, '--config', 'test/config/jest.integration.cjs', '--listTests', '--json', ...extraArgs],
      {
        cwd: rootPath,
        encoding: 'utf8',
        env: { ...process.env, TEST_SKIP_RELEASE_CLOCK: '1' },
      },
    );
    return JSON.parse(out).map((f) => suiteKey(rootPath, f));
  };

  const all = list();
  const seconds = JSON.parse(readFileSync(new URL('test/config/suite-seconds.json', root), 'utf8'));
  const expected = assignShards(all, seconds, 4);
  const actual = [1, 2, 3, 4].map((i) => list([`--shard=${i}/4`]));

  for (let i = 0; i < 4; i += 1) {
    assert.deepEqual([...actual[i]].sort(), [...expected[i]].sort(), `shard ${i + 1}/4 mismatch`);
  }
  assert.equal(
    actual.reduce((sum, s) => sum + s.length, 0),
    all.length,
  );
  for (let i = 0; i < 4; i += 1) {
    const setI = new Set(actual[i]);
    for (let j = i + 1; j < 4; j += 1) {
      for (const f of actual[j]) assert.equal(setI.has(f), false, `duplicate ${f} in shards ${i + 1} and ${j + 1}`);
    }
  }
});
