const { spawnSync } = require('node:child_process');
const { parallel, serial } = require('./release-clock-suites.cjs');

const jest = require.resolve('jest/bin/jest');
for (const [config, workerOption, suites] of [
  ['jest.integration.cjs', '--maxWorkers=2', parallel],
  ['jest.integration-serial.cjs', '--runInBand', serial],
]) {
  if (suites.length === 0) continue;
  const result = spawnSync(
    process.execPath,
    [jest, '--config', `test/config/${config}`, workerOption, '--runTestsByPath', ...suites],
    { stdio: 'inherit', env: { ...process.env, TEST_SKIP_RELEASE_CLOCK: '' } },
  );
  if (result.error) console.error(result.error);
  if (result.status !== 0) process.exitCode = 1;
}
