import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { updateSuiteSeconds } from '../ci/update-suite-seconds.mjs';

function withTemp(run) {
  const dir = mkdtempSync(join(tmpdir(), 'slm-suite-seconds-'));
  try {
    return run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function writeShard(baseDir, name, payload) {
  const dir = join(baseDir, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, 'integration.json'),
    typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2),
  );
}

test('merges valid shards, rounds to 1 decimal, sorts keys, ignores inband/release-clock and deleted files, reports unmeasured', () => {
  withTemp((dir) => {
    const artifacts = join(dir, 'artifacts');
    const outFile = join(dir, 'suite-seconds.json');
    writeShard(artifacts, 'test-timings-integration-1', {
      runner: 'integration',
      failedTests: 0,
      rows: [
        { file: 'test/integration/z.integration-spec.ts', seconds: 12.36, failed: 0 },
        { file: 'test/integration/zero.integration-spec.ts', seconds: 0, failed: 0 },
      ],
    });
    writeShard(artifacts, 'test-timings-integration-2', {
      runner: 'integration',
      rows: [
        { file: 'test/integration/a.integration-spec.ts', seconds: 4.14 },
        { file: 'test/integration/deleted.integration-spec.ts', seconds: 99 },
      ],
    });
    // Must be ignored by artifact directory filter.
    writeShard(artifacts, 'test-timings-integration-inband', { runner: 'integration-serial', rows: [] });
    writeShard(artifacts, 'test-timings-integration-release-clock', {
      runner: 'integration',
      rows: [{ file: 'bad', seconds: -5 }],
    });

    const repoSuites = [
      'test/integration/a.integration-spec.ts',
      'test/integration/z.integration-spec.ts',
      'test/integration/zero.integration-spec.ts',
      'test/integration/new.integration-spec.ts',
    ];
    const result = updateSuiteSeconds({ dir: artifacts, shards: 2, outFile, repoSuites });
    assert.deepEqual(result.unmeasured, ['test/integration/new.integration-spec.ts']);
    const raw = readFileSync(outFile, 'utf8');
    const parsed = JSON.parse(raw);
    assert.deepEqual(Object.keys(parsed), [
      'test/integration/a.integration-spec.ts',
      'test/integration/z.integration-spec.ts',
      'test/integration/zero.integration-spec.ts',
    ]);
    assert.deepEqual(parsed, {
      'test/integration/a.integration-spec.ts': 4.1,
      'test/integration/z.integration-spec.ts': 12.4,
      'test/integration/zero.integration-spec.ts': 0,
    });
  });
});

test('refuses invalid inputs and preserves existing output file bytes verbatim', () => {
  const cases = [
    {
      name: 'missing shard',
      shards: 3,
      setup: (a) => {
        writeShard(a, 'test-timings-integration-1', { runner: 'integration', rows: [{ file: 'a', seconds: 1 }] });
        writeShard(a, 'test-timings-integration-2', { runner: 'integration', rows: [{ file: 'b', seconds: 1 }] });
      },
    },
    {
      name: 'extra shard beyond --shards',
      shards: 1,
      setup: (a) => {
        writeShard(a, 'test-timings-integration-1', { runner: 'integration', rows: [{ file: 'a', seconds: 1 }] });
        writeShard(a, 'test-timings-integration-2', { runner: 'integration', rows: [{ file: 'b', seconds: 1 }] });
      },
    },
    {
      name: 'invalid JSON',
      shards: 1,
      setup: (a) => writeShard(a, 'test-timings-integration-1', '{broken'),
    },
    {
      name: 'wrong runner',
      shards: 1,
      setup: (a) => writeShard(a, 'test-timings-integration-1', { runner: 'http', rows: [{ file: 'a', seconds: 1 }] }),
    },
    {
      name: 'duplicate file across shards',
      shards: 2,
      setup: (a) => {
        writeShard(a, 'test-timings-integration-1', { runner: 'integration', rows: [{ file: 'a', seconds: 1 }] });
        writeShard(a, 'test-timings-integration-2', { runner: 'integration', rows: [{ file: 'a', seconds: 2 }] });
      },
    },
    {
      name: 'negative seconds',
      shards: 1,
      setup: (a) =>
        writeShard(a, 'test-timings-integration-1', { runner: 'integration', rows: [{ file: 'a', seconds: -0.1 }] }),
    },
    {
      name: 'non-finite seconds',
      shards: 1,
      setup: (a) =>
        writeShard(a, 'test-timings-integration-1', { runner: 'integration', rows: [{ file: 'a', seconds: 'NaN' }] }),
    },
    {
      name: 'empty rows across shards',
      shards: 1,
      setup: (a) => writeShard(a, 'test-timings-integration-1', { runner: 'integration', rows: [] }),
    },
    {
      name: 'duplicate shard index with leading zero',
      shards: 1,
      setup: (a) => {
        writeShard(a, 'test-timings-integration-1', { runner: 'integration', rows: [{ file: 'a', seconds: 1 }] });
        writeShard(a, 'test-timings-integration-01', { runner: 'integration', rows: [{ file: 'b', seconds: 2 }] });
      },
    },
    {
      name: 'invalid --shards value',
      shards: 0,
      setup: () => {},
    },
    {
      name: 'row with failed > 0',
      shards: 1,
      setup: (a) =>
        writeShard(a, 'test-timings-integration-1', {
          runner: 'integration',
          failedTests: 0,
          rows: [{ file: 'a', seconds: 1, failed: 1 }],
        }),
    },
    {
      name: 'summary with failedTests > 0',
      shards: 1,
      setup: (a) =>
        writeShard(a, 'test-timings-integration-1', {
          runner: 'integration',
          failedTests: 1,
          rows: [{ file: 'a', seconds: 1, failed: 0 }],
        }),
    },
    {
      name: 'non-numeric row failed',
      shards: 1,
      setup: (a) =>
        writeShard(a, 'test-timings-integration-1', {
          runner: 'integration',
          failedTests: 0,
          rows: [{ file: 'a', seconds: 1, failed: '0' }],
        }),
    },
    {
      name: 'non-numeric summary failedTests',
      shards: 1,
      setup: (a) =>
        writeShard(a, 'test-timings-integration-1', {
          runner: 'integration',
          failedTests: null,
          rows: [{ file: 'a', seconds: 1, failed: 0 }],
        }),
    },
  ];

  for (const c of cases) {
    withTemp((dir) => {
      const artifacts = join(dir, 'artifacts');
      mkdirSync(artifacts, { recursive: true });
      const outFile = join(dir, 'suite-seconds.json');
      const sentinel = '{"keep":1}\n';
      writeFileSync(outFile, sentinel);
      c.setup(artifacts);
      assert.throws(
        () => updateSuiteSeconds({ dir: artifacts, shards: c.shards, outFile, repoSuites: ['a', 'b'] }),
        undefined,
        c.name,
      );
      assert.equal(existsSync(outFile), true, c.name);
      assert.equal(readFileSync(outFile, 'utf8'), sentinel, c.name);
    });
  }
});
