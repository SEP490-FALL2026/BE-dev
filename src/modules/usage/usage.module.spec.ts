import 'reflect-metadata';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { CollectorRetentionRepo } from './collector-retention/collector-retention.repo';
import { CollectorRetentionService } from './collector-retention/collector-retention.service';
import { CollectorRetentionSweeper } from './collector-retention/collector-retention.job';
import { UsageSetupApi } from './public/usage-setup.api';
import { UsageSetupRepo } from './usage-setup/usage-setup.repo';
import { UsageModule } from './usage.module';

describe('usage retention and onboarding wiring', () => {
  it.each([
    CollectorRetentionRepo,
    CollectorRetentionService,
    CollectorRetentionSweeper,
    UsageSetupRepo,
    UsageSetupApi,
  ])('provides %p', (provider) => {
    const providers = Reflect.getMetadata(MODULE_METADATA.PROVIDERS, UsageModule) as unknown[];

    expect(providers).toContain(provider);
  });

  it('exports the setup facade to onboarding and keeps its repository private', () => {
    const exports = Reflect.getMetadata(MODULE_METADATA.EXPORTS, UsageModule) as unknown[];

    expect(exports).toContain(UsageSetupApi);
    expect(exports).not.toContain(UsageSetupRepo);
  });
});
