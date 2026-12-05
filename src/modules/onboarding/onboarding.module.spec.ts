import 'reflect-metadata';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { UsageModule } from '../usage/usage.module';
import { OnboardingModule } from './onboarding.module';

it('imports usage so the onboarding checklist can read its public setup API', () => {
  const imports = Reflect.getMetadata(MODULE_METADATA.IMPORTS, OnboardingModule) as unknown[];

  expect(imports).toContain(UsageModule);
});
