import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { RegistryRepo } from '../registry.repo';
import { CollectorBackdateRepo } from './collector-backdate.repo';

describe('collector backdate repository', () => {
  it('locks the device and registration through the existing registry chain before reading facts', async () => {
    const lockRegistrationChain = jest
      .fn()
      .mockResolvedValue({ deviceId: 'device', organizationId: 'org', endedAt: null });
    const findDevice = jest.fn().mockResolvedValue({ retiredAt: null });
    const repo = new CollectorBackdateRepo({ lockRegistrationChain, findDevice } as unknown as RegistryRepo);
    const tx = {} as DbTx;
    await expect(repo.lockRegistration(tx, 'registration')).resolves.toEqual({
      deviceId: 'device',
      organizationId: 'org',
      endedAt: null,
      retiredAt: null,
    });
    expect(lockRegistrationChain).toHaveBeenCalledWith(tx, 'registration');
    expect(findDevice).toHaveBeenCalledWith('device', tx);
  });

  it('does not read a device for a missing registration', async () => {
    const findDevice = jest.fn();
    const repo = new CollectorBackdateRepo({
      lockRegistrationChain: jest.fn().mockResolvedValue(null),
      findDevice,
    } as unknown as RegistryRepo);
    await expect(repo.lockRegistration({} as DbTx, 'missing')).resolves.toBeNull();
    expect(findDevice).not.toHaveBeenCalled();
  });

  it('locks the registration chain before the credential and reads only its audit facts', async () => {
    const order: string[] = [];
    const lockRegistrationChain = jest.fn(() => {
      order.push('registration');
      return Promise.resolve({ id: 'registration' });
    });
    const repo = new CollectorBackdateRepo({ lockRegistrationChain } as unknown as RegistryRepo);
    const findUnique = jest.fn().mockResolvedValue({ registrationId: 'registration' });
    const query = jest.fn(() => {
      order.push('credential');
      return Promise.resolve([{ organizationId: 'org', lastAcceptedAt: null }]);
    });
    const tx = { deviceCredential: { findUnique }, $queryRaw: query } as unknown as DbTx;
    await expect(repo.lockCredential(tx, 'credential')).resolves.toEqual({
      organizationId: 'org',
      lastAcceptedAt: null,
    });
    expect(order).toEqual(['registration', 'credential']);
    expect(findUnique).toHaveBeenCalledWith({ where: { id: 'credential' }, select: { registrationId: true } });
  });

  it('writes only the requested projection timestamps', async () => {
    const updateRegistration = jest.fn().mockResolvedValue({});
    const updateCredential = jest.fn().mockResolvedValue({});
    const tx = {
      deviceRegistration: { update: updateRegistration },
      deviceCredential: { update: updateCredential },
    } as unknown as DbTx;
    const repo = new CollectorBackdateRepo({} as RegistryRepo);
    const at = new Date('2026-11-01');
    await repo.setCollectionStart(tx, 'registration', at);
    await repo.setLastAccepted(tx, 'credential', at);
    expect(updateRegistration).toHaveBeenCalledWith({ where: { id: 'registration' }, data: { acknowledgedFrom: at } });
    expect(updateCredential).toHaveBeenCalledWith({ where: { id: 'credential' }, data: { lastAcceptedAt: at } });
  });
});
