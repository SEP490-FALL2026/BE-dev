import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const TimingReporter = require('../../test/config/timing-reporter.cjs');
const ciWorkflow = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8');

function withTempDir(run) {
  const dir = mkdtempSync(join(tmpdir(), 'slm-timing-reporter-'));
  try {
    return run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('buildRow returns POSIX file, counters, hook timings, and duplicate/all-status cases', () => {
  assert.equal(typeof TimingReporter.buildRow, 'function', 'timing-reporter.cjs must export buildRow');
  withTempDir((rootDir) => {
    const testFilePath = join(rootDir, 'test', 'integration', 'sample.integration-spec.ts');
    const hooksFile = TimingReporter.hookTimingsFile(rootDir, testFilePath);
    mkdirSync(join(rootDir, 'reports', 'test-timings', 'hooks'), { recursive: true });
    writeFileSync(hooksFile, JSON.stringify({ writtenAt: 2000, beforeAll: [1.2, 3.5] }));

    const suite = {
      testFilePath,
      perfStats: { start: 1000, end: 4250 },
      numPassingTests: 2,
      numFailingTests: 1,
      numPendingTests: 2,
      testExecError: { message: 'boom' },
      testResults: [
        { fullName: 'dup case', status: 'passed' },
        { fullName: 'dup case', status: 'passed' },
        { fullName: 'bad case', status: 'failed' },
        { fullName: 'skip case', status: 'pending' },
        { fullName: 'todo case', status: 'todo' },
      ],
    };

    const row = TimingReporter.buildRow(rootDir, suite);
    assert.deepEqual(row, {
      file: 'test/integration/sample.integration-spec.ts',
      seconds: 3.25,
      tests: 5,
      failed: 2,
      beforeAllSeconds: 3.5,
      beforeAllHooks: 2,
      cases: [
        { name: 'dup case', status: 'passed' },
        { name: 'dup case', status: 'passed' },
        { name: 'bad case', status: 'failed' },
        { name: 'skip case', status: 'pending' },
        { name: 'todo case', status: 'todo' },
      ],
    });
  });
});

test('TimingReporter.onRunComplete writes rows[].cases into reports/test-timings/<runner>.json', () => {
  withTempDir((rootDir) => {
    const reporter = new TimingReporter({ rootDir }, { runner: 'e2e', top: 5 });
    const origWrite = process.stderr.write;
    process.stderr.write = () => true;
    try {
      reporter.onRunComplete([], {
        startTime: Date.now() - 500,
        numTotalTests: 2,
        numFailedTests: 0,
        testResults: [
          {
            testFilePath: join(rootDir, 'test', 'e2e', 'smoke.e2e-spec.ts'),
            perfStats: { start: 100, end: 600 },
            numPassingTests: 1,
            numFailingTests: 0,
            numPendingTests: 1,
            testResults: [
              { fullName: 'smoke passes', status: 'passed' },
              { fullName: 'smoke skipped', status: 'pending' },
            ],
          },
        ],
      });
    } finally {
      process.stderr.write = origWrite;
    }

    const report = JSON.parse(readFileSync(join(rootDir, 'reports', 'test-timings', 'e2e.json'), 'utf8'));
    assert.deepEqual(report.rows[0].cases, [
      { name: 'smoke passes', status: 'passed' },
      { name: 'smoke skipped', status: 'pending' },
    ]);
  });
});

test('ci.yml e2e-smoke job uploads test-timings-e2e artifact with if: always()', () => {
  const body = ciWorkflow.match(/^  e2e-smoke:\r?\n([\s\S]*?)(?=^  [a-z][a-z0-9-]*:|$(?![\s\S]))/m)?.[1];
  assert.ok(body, 'e2e-smoke job must exist');
  assert.match(body, /if:\s*always\(\)[\s\S]*?uses:\s*actions\/upload-artifact@v4[\s\S]*?name:\s*test-timings-e2e/);
  assert.match(body, /path:\s*reports\/test-timings\//);
});
