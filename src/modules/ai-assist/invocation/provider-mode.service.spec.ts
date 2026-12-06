import { Logger } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { OperatingParametersApi } from '../../operating-parameters/public/operating-parameters.api';
import { ProviderModeService, readProviderMode } from './provider-mode.service';

describe('ProviderModeService', () => {
  const parameters = (value: string) =>
    ({ getValue: () => Promise.resolve(value) }) as unknown as OperatingParametersApi;

  it.each(['MODEL', 'SIMULATED'] as const)('keeps the configured %s source', async (mode) => {
    expect(await new ProviderModeService(parameters(mode)).current('ACCESS_REQUEST_QUEUE_SUMMARY')).toBe(mode);
  });

  it('uses simulation for an unknown value without logging its contents', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    try {
      expect(
        await new ProviderModeService(parameters('private-invalid-value')).current('ACCESS_REQUEST_QUEUE_SUMMARY'),
      ).toBe('SIMULATED');
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain('AI_PROVIDER_MODE');
      expect(warn.mock.calls[0][0]).not.toContain('private-invalid-value');
    } finally {
      warn.mockRestore();
    }
  });

  it('propagates a parameter read failure rather than silently changing provider', async () => {
    const failure = new Error('unavailable parameter store');
    const source = { getValue: () => Promise.reject(failure) } as unknown as OperatingParametersApi;
    await expect(new ProviderModeService(source).current('ACCESS_REQUEST_QUEUE_SUMMARY')).rejects.toBe(failure);
  });

  it('lets the legacy caller share the same rule with its injected parameter store and logger', async () => {
    const logger = { warn: jest.fn() };
    expect(await readProviderMode(parameters('MODEL'), logger, 'ACCESS_REQUEST_QUEUE_SUMMARY')).toBe('MODEL');
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('reads the provider inside the confirmation transaction for reconciliation', async () => {
    const getValue = jest.fn().mockResolvedValue('SIMULATED');
    const tx = {} as DbTx;
    const service = new ProviderModeService({ getValue } as unknown as OperatingParametersApi);

    await expect(service.current('PURCHASE_INVOICE_RECONCILIATION', tx)).resolves.toBe('SIMULATED');
    expect(getValue).toHaveBeenCalledWith('AI_PROVIDER_MODE', tx);
  });
});
