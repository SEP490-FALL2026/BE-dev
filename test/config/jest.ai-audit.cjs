const base = require('./jest.base.cjs');

module.exports = {
  ...base,
  roots: ['<rootDir>/test/ai-audit'],
  testMatch: ['<rootDir>/test/ai-audit/**/*.ai-audit.ts'],
  testTimeout: 180000,
  maxWorkers: 1,
  globalSetup: '<rootDir>/test/config/integration-global-setup.ts',
  globalTeardown: '<rootDir>/test/config/integration-global-teardown.ts',
  setupFilesAfterEnv: ['<rootDir>/test/config/integration-setup.cjs'],
};
