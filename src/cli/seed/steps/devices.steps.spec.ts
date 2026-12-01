import { DemoApiError } from '../demo-api-client';
import { emptyIds, type DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 as fixture } from '../fixture/shared-demo-v5';
import { demoSteps } from '../seed-steps';
import { DEVICE_INITIAL_STEPS, allowlistBody, initialRecordBody, signatureRecordBody } from './devices.steps';

describe('the monitoring notice and company devices', () => {
  it('declares five unique old machines, four signed records and three acknowledgements by real account holders', () => {
    expect(fixture.devices).toHaveLength(5);
    expect(new Set(fixture.devices.map(({ assetCode }) => assetCode)).size).toBe(5);
    expect(fixture.devices.filter(({ signature }) => signature)).toHaveLength(4);
    expect(fixture.devices.filter(({ acknowledge }) => acknowledge)).toHaveLength(3);
    for (const device of fixture.devices) {
      expect(fixture.people.find(({ code }) => code === device.holder)!.account).not.toBeNull();
      if (device.acknowledge) expect(device.signature).toBe(true);
    }
    expect(fixture.devices.find(({ assetCode }) => assetCode === 'SV-LT-004')!.holder).toBe('NV-DES3');
  });
  it('enters an old machine with its own code, kind, serial number, bundled Windows, the key it already ran and the collector on it, and binds a signature to the current notice version', () => {
    const ids = emptyIds();
    ids.employees.set('NV-ENG1', '00000000-0000-4000-8000-000000000001');
    ids.plans.set('windows-11-pro-oem', 'windows-plan-id');
    const withWindows = { ...fixture.devices[0], bundled: ['windows-11-pro-oem'] };
    const ctx = { fixture, ids } as unknown as DemoRunContext;
    expect(initialRecordBody(ctx, withWindows, 'key-1')).toEqual({
      assetCode: 'SV-LT-001',
      deviceType: 'LAP',
      hostname: 'SV-LT-001',
      os: 'Windows 11',
      serialNumber: 'SV-SN-LT-001',
      bundledPlanIds: ['windows-plan-id'],
      keyActivations: [{ licenseKeyId: 'key-1' }],
      holderEmployeeId: '00000000-0000-4000-8000-000000000001',
      collectorInstalled: true,
    });
    expect(initialRecordBody(ctx, withWindows, null)).not.toHaveProperty('keyActivations');
    // The old machines of v5 come with no bundled plan: the catalog has no Windows.
    expect(initialRecordBody(ctx, fixture.devices[0], null).bundledPlanIds).toEqual([]);
    expect(signatureRecordBody('document-1', 'notice-1')).toEqual({
      documentId: 'document-1',
      noticeVersionId: 'notice-1',
    });
  });
  it('maps the supported tools whose application the catalog has (Codex here) and publishes their allowlist before acknowledgements', () => {
    const ids = emptyIds();
    ids.applications.set('chatgpt', 'chatgpt-id');
    expect(allowlistBody({ fixture, ids } as unknown as DemoRunContext).aiTools).toEqual([
      { tool: 'CODEX', applicationId: 'chatgpt-id' },
    ]);
    const withClaude = {
      ...fixture,
      applications: [...fixture.applications, { ...fixture.applications[0], key: 'claude' }],
    };
    ids.applications.set('claude', 'claude-id');
    expect(allowlistBody({ fixture: withClaude, ids } as unknown as DemoRunContext).aiTools).toEqual([
      { tool: 'CLAUDE_CODE', applicationId: 'claude-id' },
      { tool: 'CODEX', applicationId: 'chatgpt-id' },
    ]);
    const keys = demoSteps(fixture).map(({ key }) => key);
    for (const [before, after] of [
      ['devices.notice', 'devices.allowlist'],
      ['devices.allowlist', 'devices.initial-records'],
      ['devices.initial-records', 'devices.registry'],
      ['devices.registry', 'devices.acknowledgements'],
    ])
      expect(keys.indexOf(before)).toBeLessThan(keys.indexOf(after));
  });
  it('publishes the notice with tool status enabled only when no notice exists', async () => {
    expect(fixture.monitoringNotice).toMatchObject({ includesToolStatus: true, requiresReacknowledgement: true });
    const step = DEVICE_INITIAL_STEPS.find(({ key }) => key === 'devices.notice')!;
    const call = jest
      .fn()
      .mockRejectedValueOnce(new DemoApiError('GET', '/monitoring-notices/current', 404, 'NOTICE.NOT_FOUND'))
      .mockResolvedValue({ id: 'notice-1' });
    const ctx = {
      fixture,
      superAdminEmail: 'sa@example.test',
      mode: 'apply',
      api: { call },
    } as unknown as DemoRunContext;
    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'done' });
    expect(call).toHaveBeenCalledWith(
      'sa@example.test',
      'POST',
      '/monitoring-notice-versions',
      fixture.monitoringNotice,
    );
    call.mockClear();
    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'present' });
    expect(call).toHaveBeenCalledTimes(1);
  });
});
