const base = require('./jest.base.cjs');

// HTTP contract through the real Nest application, with external ports stubbed and no database.
// One application per file (test/support/http-contract-app.ts); files run in parallel.
module.exports = {
  ...base,
  roots: ['<rootDir>/test/http'],
  testRegex: '\.http-spec\.ts$',
  testTimeout: 30000,
  // Recycle 4-worker CI processes between files so Nest/ts-jest state stays well below the 16 GB runner ceiling.
  workerIdleMemoryLimit: '2048MB',
  reporters: ['default', ['<rootDir>/test/config/timing-reporter.cjs', { runner: 'http' }]],
};
