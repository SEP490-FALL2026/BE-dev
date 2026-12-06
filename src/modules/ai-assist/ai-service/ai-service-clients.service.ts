import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DEFAULT_AI_SERVICE_TIMEOUT_MS } from './ai-service-environment.policy';
import { SimulatedAiServiceClient } from './ai-service-simulated-client.service';
import { type AiProviderMode, AiServiceClient } from './ai-service.types';

/**
 * The source of answers of a call by its mode: the client of the AI service for MODEL (the token `AiServiceClient`, unchanged), the
 * simulation for SIMULATED (QĐ-102f). A call asks for the client of the mode it was recorded with, so a change of `AI_PROVIDER_MODE`
 * never reaches a call already made, and a model that fails is never replaced by the simulation (QĐ-102b).
 */
@Injectable()
export class AiServiceClients {
  constructor(
    private readonly model: AiServiceClient,
    @Inject(SimulatedAiServiceClient) private readonly simulated: AiServiceClient,
    private readonly config: ConfigService,
  ) {}

  forMode(mode: AiProviderMode): AiServiceClient {
    return mode === 'MODEL' ? this.model : this.simulated;
  }

  /**
   * The whole call, retry included, is bounded by AI_SERVICE_TIMEOUT_MS (default 120 s, read from the loaded configuration).
   * The workers ask here so the bound is one value for both of them.
   */
  timeoutMs(): number {
    const raw = this.config.get<string>('AI_SERVICE_TIMEOUT_MS');
    return raw === undefined || raw === '' ? DEFAULT_AI_SERVICE_TIMEOUT_MS : Number(raw);
  }
}
