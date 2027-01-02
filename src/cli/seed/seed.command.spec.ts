import type { INestApplicationContext } from '@nestjs/common';
import * as nestCommand from '../run-command';
import * as secretsModule from './seed-secrets';
import * as seedRun from './seed-run';
import { seedCommand } from './seed.command';
import { SeedGraphModule } from './seed-graph.module';
import { LocalDemoAllowlistApi } from '../../modules/usage/public/local-demo-allowlist.api';
import { LocalDemoCollectorApi } from '../../modules/devices/public/local-demo-collector.api';

it('uses the extended seed graph and passes its two owning writers to runSeed', async () => {
  const allowlistSeed = {};
  const collectorSeed = {};
  const app = {
    get: (token: unknown) =>
      token === LocalDemoAllowlistApi ? allowlistSeed : token === LocalDemoCollectorApi ? collectorSeed : {},
  };
  jest
    .spyOn(secretsModule, 'readDemoSecrets')
    .mockResolvedValue({ superAdminPassword: 'sa-password-123', demoAccountPassword: 'demo-password-123' });
  const run = jest.spyOn(seedRun, 'runSeed').mockResolvedValue({ refused: 'test completed' });
  jest.spyOn(process.stderr, 'write').mockImplementation(() => true);
  jest.spyOn(nestCommand, 'runInNestContext').mockImplementation(async (input) => {
    expect(await input.graph()).toBe(SeedGraphModule);
    return input.work(app as unknown as INestApplicationContext);
  });
  try {
    expect(
      await seedCommand.run([
        'plan',
        '--api-url',
        'http://localhost:4000',
        '--environment',
        'LOCAL_TEST',
        '--operator-reference',
        'test',
        '--secrets-stdin',
      ]),
    ).toBe(3);
    expect(run).toHaveBeenCalledWith(expect.objectContaining({ allowlistSeed, collectorSeed, history: true }));
  } finally {
    jest.restoreAllMocks();
  }
});
