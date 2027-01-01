import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { UsageStaleNoticeService } from './usage-stale-notice.service';

describe('UsageStaleNoticeService (notify-clarity T11 F4)', () => {
  const tx = { tag: 'tx' } as unknown as DbTx;
  const run = { organizationId: 'org-1' } as never;
  const stale = [
    { sourceId: 'src-1', name: 'Okta CSV', coverage: { to: '2026-11-10' }, ageDays: 9 },
    { sourceId: 'src-2', name: 'Slack API', coverage: { to: '2026-11-09' }, ageDays: 10 },
  ];

  function setup(opts: { responsible?: string | null; usable?: string[]; superAdmin?: string | null }) {
    const runner = { run: jest.fn((fn: (client: DbTx) => Promise<void>) => fn(tx)) };
    const catalog = {
      getApplicationResponsibleItAdminId: jest
        .fn()
        .mockResolvedValue(opts.responsible === undefined ? 'it-app' : opts.responsible),
    };
    const identity = {
      findUsableItAdminEmployeeIds: jest.fn().mockResolvedValue(new Set(opts.usable ?? ['it-app'])),
      findUsableSuperAdminEmployeeId: jest
        .fn()
        .mockResolvedValue(opts.superAdmin === undefined ? 'sa-1' : opts.superAdmin),
    };
    const notifyInApp = jest.fn<Promise<boolean>, [DbTx, Record<string, unknown>]>().mockResolvedValue(true);
    const service = new UsageStaleNoticeService(
      runner as never,
      identity as never,
      { notifyInApp } as never,
      catalog as never,
      { namesOf: jest.fn().mockResolvedValue(new Map()) } as never,
    );
    return { service, catalog, identity, notifyInApp };
  }

  it('tells only the usable responsible IT Admin of the application with audience IT_ADMIN, reading once before the loop', async () => {
    const { service, catalog, identity, notifyInApp } = setup({ responsible: 'it-app', usable: ['it-app'] });

    await service.tell(run, 'app-1', stale);

    expect(catalog.getApplicationResponsibleItAdminId).toHaveBeenCalledTimes(1);
    expect(catalog.getApplicationResponsibleItAdminId).toHaveBeenCalledWith('app-1');
    expect(identity.findUsableSuperAdminEmployeeId).not.toHaveBeenCalled();
    expect(notifyInApp).toHaveBeenCalledTimes(2);
    expect(notifyInApp.mock.calls[0][1]).toMatchObject({
      recipientEmployeeId: 'it-app',
      code: 'USAGE_SOURCE_STALE',
      params: {
        applicationId: 'app-1',
        source: 'Okta CSV',
        coverageTo: '2026-11-10',
        freshnessDays: 9,
        audience: 'IT_ADMIN',
      },
    });
  });

  it('falls back to usable Super Admin with audience SUPER_ADMIN when responsible IT Admin is null or unusable', async () => {
    const unusable = setup({ responsible: 'it-locked', usable: [], superAdmin: 'sa-1' });
    await unusable.service.tell(run, 'app-1', [stale[0]]);
    expect(unusable.notifyInApp.mock.calls[0][1]).toMatchObject({
      recipientEmployeeId: 'sa-1',
      params: expect.objectContaining({ audience: 'SUPER_ADMIN' }) as unknown,
    });

    const missing = setup({ responsible: null, usable: [], superAdmin: 'sa-1' });
    await missing.service.tell(run, 'app-1', [stale[0]]);
    expect(missing.notifyInApp.mock.calls[0][1]).toMatchObject({
      recipientEmployeeId: 'sa-1',
      params: expect.objectContaining({ audience: 'SUPER_ADMIN' }) as unknown,
    });
  });

  it('writes nothing when neither responsible IT Admin nor Super Admin is usable', async () => {
    const { service, notifyInApp } = setup({ responsible: null, usable: [], superAdmin: null });
    await service.tell(run, 'app-1', stale);
    expect(notifyInApp).not.toHaveBeenCalled();
  });
});
