const base = require('./jest.base.cjs');
const { parallel } = require('./release-clock-suites.cjs');

// Real PostgreSQL (and later S3-compatible storage). Never mocks the boundary under test.
// H7-RUN-01: the committed migrations are deployed once per run into a template that every suite copies.
// Each file owns its own database, so files run in parallel; files that share cluster-wide state live in
// test/integration/_serial and run in band through jest.integration-serial.cjs; files that bound wall-clock time are
// *.timing-spec.ts and run in band through jest.integration-timing.cjs.
module.exports = {
  ...base,
  roots: ['<rootDir>/test/integration'],
  testRegex: '\.integration-spec\.ts$',
  testPathIgnorePatterns: [
    '/node_modules/',
    '/test/integration/_serial/',
    ...(process.env.TEST_SKIP_RELEASE_CLOCK === '1'
      ? parallel.map((suite) => `/${suite.replaceAll('.', '\\.')}$`)
      : []),
  ],
  testTimeout: 30000,
  testSequencer: '<rootDir>/test/config/timed-sequencer.cjs',
  // Measures each beforeAll for the timing report (inherited by the timing and _serial runners).
  testEnvironment: '<rootDir>/test/config/timing-environment.cjs',
  // Half the cores of a developer machine (the test server shares them); CI passes --maxWorkers=4.
  maxWorkers: '50%',
  // Recycle 4-worker CI processes between files so ts-jest/VM state stays well below the 16 GB runner ceiling.
  workerIdleMemoryLimit: '2048MB',
  globalSetup: '<rootDir>/test/config/integration-global-setup.ts',
  globalTeardown: '<rootDir>/test/config/integration-global-teardown.ts',
  setupFilesAfterEnv: ['<rootDir>/test/config/integration-setup.cjs'],
  reporters: ['default', ['<rootDir>/test/config/timing-reporter.cjs', { runner: 'integration' }]],
};
