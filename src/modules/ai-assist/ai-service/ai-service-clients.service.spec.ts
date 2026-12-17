import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AiServiceClients } from './ai-service-clients.service';
import { SimulatedAiServiceClient } from './ai-service-simulated-client.service';
import { AiServiceClient } from './ai-service.types';

class UnconfiguredModel extends AiServiceClient {
  analyzeAccessRequest(): never {
    throw new Error('the model is never called here');
  }

  readInvoice(): never {
    throw new Error('the model is never called here');
  }

  readCeilingDecision(): never {
    throw new Error('the model is never called here');
  }

  configured(): boolean {
    return false;
  }
}

describe('AiServiceClients', () => {
  async function clients(configured: Record<string, string> = {}) {
    const model = new UnconfiguredModel();
    const simulated = new SimulatedAiServiceClient();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AiServiceClients,
        { provide: AiServiceClient, useValue: model },
        { provide: SimulatedAiServiceClient, useValue: simulated },
        { provide: ConfigService, useValue: { get: (key: string) => configured[key] } },
      ],
    }).compile();

    return { found: moduleRef.get(AiServiceClients), model, simulated };
  }

  it('bounds a call by AI_SERVICE_TIMEOUT_MS from the configuration, 120 seconds when it is not set', async () => {
    expect((await clients()).found.timeoutMs()).toBe(120_000);
    expect((await clients({ AI_SERVICE_TIMEOUT_MS: '45000' })).found.timeoutMs()).toBe(45_000);
  });

  it('gives the client behind the token AiServiceClient for MODEL', async () => {
    const { found, model } = await clients();

    expect(found.forMode('MODEL')).toBe(model);
    expect(found.forMode('MODEL').configured()).toBe(false);
  });

  it('gives the simulation for SIMULATED, configured whatever the AI service is', async () => {
    const { found, simulated } = await clients();

    expect(found.forMode('SIMULATED')).toBe(simulated);
    expect(found.forMode('SIMULATED').configured()).toBe(true);
  });
});
