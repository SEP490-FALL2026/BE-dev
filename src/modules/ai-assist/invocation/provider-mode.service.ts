import { Injectable, Logger, type LoggerService } from '@nestjs/common';
import { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import type { AiProviderMode } from '../ai-service/ai-service.types';
import type { AiFeature } from './invocation.types';

/** Shared with the legacy caller, which already injects the parameter store and has eight constructor dependencies. */
export async function readProviderMode(
  parameters: OperatingParametersApi,
  logger: Pick<LoggerService, 'warn'>,
  feature: AiFeature,
): Promise<AiProviderMode> {
  const value = await parameters.getValue('AI_PROVIDER_MODE');
  if (value === 'MODEL' || value === 'SIMULATED') return value;
  logger.warn(`feature=${feature} AI_PROVIDER_MODE is not MODEL or SIMULATED (${typeof value}): SIMULATED is used`);
  return 'SIMULATED';
}

@Injectable()
export class ProviderModeService {
  private readonly logger = new Logger('AiProviderMode');

  constructor(private readonly parameters: OperatingParametersApi) {}

  current(feature: AiFeature): Promise<AiProviderMode> {
    return readProviderMode(this.parameters, this.logger, feature);
  }
}
