import { PREVIOUS_DEMO_MONITORING_NOTICE } from '../fixture/shared-demo-v5/devices';
import { DemoApiError } from '../demo-api-client';
import { emptyIds, type DemoRunContext } from '../demo-run.types';
import { SHARED_DEMO_V5 as fixture } from '../fixture/shared-demo-v5';
import { demoSteps } from '../seed-steps';
import {
  DEVICE_INITIAL_STEPS,
  DEVICE_STEPS,
  allowlistBody,
  initialRecordBody,
  signatureRecordBody,
} from './devices.steps';

describe('the monitoring notice and company devices', () => {
  it('declares nine unique old machines, eight signed records and seven acknowledgements by real account holders', () => {
    expect(fixture.devices).toHaveLength(9);
    expect(new Set(fixture.devices.map(({ assetCode }) => assetCode)).size).toBe(9);
    expect(fixture.devices.filter(({ signature }) => signature)).toHaveLength(8);
    expect(fixture.devices.filter(({ acknowledge }) => acknowledge)).toHaveLength(7);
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
    const ctx = { fixture, ids, today: '2026-12-03' } as unknown as DemoRunContext;
    expect(initialRecordBody(ctx, withWindows, 'key-1')).toEqual({
      assetCode: 'SV-LT-001',
      deviceType: 'LAP',
      hostname: 'SV-LT-001',
      os: 'Windows 11',
      serialNumber: 'SV-SN-LT-001',
      bundledPlanIds: ['windows-plan-id'],
      keyActivations: [{ licenseKeyId: 'key-1' }],
      holderEmployeeId: '00000000-0000-4000-8000-000000000001',
      handedOverOn: '2026-10-04',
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
    const codexOnly = {
      ...fixture,
      applications: fixture.applications.filter(({ key }) => !['claude', 'antigravity'].includes(key)),
    };
    expect(allowlistBody({ fixture: codexOnly, ids } as unknown as DemoRunContext).aiTools).toEqual([
      { tool: 'CODEX', applicationId: 'chatgpt-id' },
    ]);
    const withClaude = {
      ...codexOnly,
      applications: [...codexOnly.applications, { ...fixture.applications[0], key: 'claude' }],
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
      ['devices.initial-records', 'devices.demo-account-registry'],
      ['devices.demo-account-registry', 'devices.demo-account-acknowledgement'],
      ['devices.demo-account-acknowledgement', 'collector.demo-account-history'],
      ['collector.demo-account-history', 'rules.first-run'],
      ['rules.first-run', 'devices.registry'],
      ['devices.initial-records', 'devices.registry'],
      ['devices.registry', 'devices.acknowledgements'],
    ])
      expect(keys.indexOf(before)).toBeLessThan(keys.indexOf(after));
  });
  it('publishes the notice with tool status disabled and account identity enabled, and upgrades the exact previous fixture notice', async () => {
    expect(fixture.monitoringNotice).toMatchObject({
      includesToolStatus: false,
      includesAccountIdentity: true,
      requiresReacknowledgement: true,
    });
    expect(fixture.monitoringNotice.collected).not.toContain('email không gửi lên hệ thống');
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
    call.mockResolvedValue({ id: 'notice-1', ...fixture.monitoringNotice });
    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'present' });
    expect(call).toHaveBeenCalledTimes(1);

    // Upgrades the exact previous pre-5B fixture notice
    call.mockClear();
    call
      .mockResolvedValueOnce({ id: 'prev-fixture', ...PREVIOUS_DEMO_MONITORING_NOTICE })
      .mockResolvedValueOnce({ id: 'notice-2' });
    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'done' });
    expect(call).toHaveBeenCalledWith(
      'sa@example.test',
      'POST',
      '/monitoring-notice-versions',
      fixture.monitoringNotice,
    );
  });

  it('VD-62: upgrades pre-5B and first-5B fixture notices, skips current notice, refuses custom notice, and includes all 4 disclosure points plus 14 days', async () => {
    const notice = fixture.monitoringNotice;
    expect(notice).toMatchObject({
      includesToolStatus: false,
      includesAccountIdentity: true,
      requiresReacknowledgement: true,
    });
    expect(notice.collected).not.toContain('email không gửi lên hệ thống');
    expect(notice.collected).toContain('tối đa 14 ngày');
    expect(notice.collected).toContain('tới khi gỡ ghi danh');
    expect(notice.retention).toContain('IT Admin');
    expect(notice.retention).toContain('email tài khoản AI');
    expect(notice.retention).toContain('trưởng phòng');
    expect(notice.retention).toContain('không thấy email');
    expect(notice.retention).toContain('tài khoản ngoài công ty');
    expect(notice.retention).toContain('đồng nghiệp');

    const step = DEVICE_INITIAL_STEPS.find(({ key }) => key === 'devices.notice')!;
    const first5bNotice = {
      collected:
        'Số lượt phản hồi và tổng token theo công cụ AI và ngày; trạng thái đăng nhập, hạn mức và cửa sổ sử dụng trên máy công ty. Bộ thu thập đọc và gửi kèm email tài khoản AI cùng số dùng theo từng tài khoản để đối soát tài khoản công ty với tài khoản ngoài công ty; tại máy lưu 30 ngày để hiển thị cho bạn. Bộ thu thập gửi mỗi ngày lúc 17:00 (tối đa 7 ngày gần nhất) và có thể sửa cấu hình của Claude Code và Antigravity để đếm lượt dùng.',
      notCollected: PREVIOUS_DEMO_MONITORING_NOTICE.notCollected,
      purpose: PREVIOUS_DEMO_MONITORING_NOTICE.purpose,
      retention:
        'Số dùng theo ngày trên hệ thống lưu 6 tháng (và xóa sau 30 ngày kể từ ngày làm việc cuối khi người giữ máy nghỉ việc); bằng chứng đã đưa vào một khuyến nghị lưu theo khuyến nghị đó. Chỉ IT Admin và chính bạn xem chi tiết.',
      stopRight: PREVIOUS_DEMO_MONITORING_NOTICE.stopRight,
      includesToolStatus: true,
      includesAccountIdentity: true,
    };
    const makeCtx = (call: jest.Mock) =>
      ({
        fixture,
        superAdminEmail: 'sa@example.test',
        mode: 'apply',
        api: { call },
      }) as unknown as DemoRunContext;

    // 1. Pre-5B notice -> upgrades by publishing one new version
    const callPre5b = jest
      .fn()
      .mockResolvedValueOnce({ id: 'pre-5b', ...PREVIOUS_DEMO_MONITORING_NOTICE })
      .mockResolvedValueOnce({ id: 'notice-new' });
    await expect(step.run(makeCtx(callPre5b))).resolves.toMatchObject({ status: 'done' });
    expect(callPre5b).toHaveBeenCalledWith('sa@example.test', 'POST', '/monitoring-notice-versions', notice);

    // 2. First 5B notice -> upgrades by publishing one new version
    const callFirst5b = jest
      .fn()
      .mockResolvedValueOnce({ id: 'first-5b', ...first5bNotice })
      .mockResolvedValueOnce({ id: 'notice-new' });
    await expect(step.run(makeCtx(callFirst5b))).resolves.toMatchObject({ status: 'done' });
    expect(callFirst5b).toHaveBeenCalledWith('sa@example.test', 'POST', '/monitoring-notice-versions', notice);

    // 3. Already current notice -> present, no new version
    const callCurrent = jest.fn().mockResolvedValueOnce({ id: 'current', ...notice });
    await expect(step.run(makeCtx(callCurrent))).resolves.toMatchObject({ status: 'present' });
    expect(callCurrent).toHaveBeenCalledTimes(1);

    // 4. Custom notice -> conflict, no overwrite
    const callCustom = jest.fn().mockResolvedValueOnce({ id: 'custom', ...notice, collected: 'Custom org notice' });
    await expect(step.run(makeCtx(callCustom))).resolves.toMatchObject({ status: 'conflict' });
    expect(callCustom).toHaveBeenCalledTimes(1);
  });

  it('refuses an existing notice whose text differs from the required fixture', async () => {
    const step = DEVICE_INITIAL_STEPS.find(({ key }) => key === 'devices.notice')!;
    const call = jest.fn().mockResolvedValue({ id: 'old', ...fixture.monitoringNotice, collected: 'Old notice' });
    const ctx = {
      fixture,
      superAdminEmail: 'sa@example.test',
      mode: 'apply',
      api: { call },
    } as unknown as DemoRunContext;
    await expect(step.run(ctx)).resolves.toMatchObject({ status: 'conflict' });
    expect(call).toHaveBeenCalledTimes(1);
  });
});

describe('historical collector setup', () => {
  function setup(status = 'APPROVED') {
    const machine = { ...fixture.devices[0], history: 'FULL' as const, handedOverDaysAgo: 60 };
    const ids = emptyIds();
    ids.employees.set(machine.holder, 'holder');
    ids.appUsers.set('NV-ITA1', 'publisher-user');
    const applications = ['chatgpt', 'claude', 'antigravity'].map((key) => {
      ids.applications.set(key, `${key}-id`);
      return { ...fixture.applications[0], key };
    });
    const call = jest.fn<Promise<unknown>, [string, string, string]>((_email, _method, path) => {
      if (path === '/collector-allowlist-entries?page=1&pageSize=100') return Promise.resolve({ items: [] });
      if (path.startsWith('/applications/'))
        return Promise.resolve({ kind: 'SAAS', isCommunicationService: false, status });
      if (path.startsWith('/me/devices'))
        return Promise.resolve({
          items: [
            {
              assetCode: machine.assetCode,
              registrationId: 'reg',
              acknowledgementState: 'UNACKNOWLEDGED',
              canAcknowledge: true,
            },
          ],
          pagination: { totalPages: 1 },
        });
      return Promise.resolve({ id: 'notice', versionNumber: 1 });
    });
    const publishAsOf = jest.fn().mockResolvedValue('PUBLISHED');
    const backdateCollectionStart = jest.fn().mockResolvedValue(true);
    const context = {
      fixture: { ...fixture, devices: [machine], applications },
      ids,
      today: '2026-12-03',
      mode: 'apply',
      superAdminEmail: 'sa@example.test',
      api: { call, signIn: jest.fn() },
      allowlistSeed: { publishAsOf },
      collectorSeed: { backdateCollectionStart },
    } as unknown as DemoRunContext;
    return { context, machine, call, publishAsOf, backdateCollectionStart };
  }

  it('uses the actual initial-record handover date field', () => {
    const { context, machine } = setup();
    expect(initialRecordBody(context, machine, null)).toMatchObject({ handedOverOn: '2026-10-04' });
  });

  it('publishes the three eligible application mappings as of 07:00 before the historical window', async () => {
    const h = setup();
    await expect(
      DEVICE_INITIAL_STEPS.find(({ key }) => key === 'devices.allowlist')!.run(h.context),
    ).resolves.toMatchObject({ status: 'done' });
    expect(h.publishAsOf).toHaveBeenCalledWith(
      expect.arrayContaining([
        {
          tool: 'CODEX',
          applicationId: 'chatgpt-id',
          application: { kind: 'SAAS', isCommunicationService: false, retiredAt: null },
        },
        {
          tool: 'CLAUDE_CODE',
          applicationId: 'claude-id',
          application: { kind: 'SAAS', isCommunicationService: false, retiredAt: null },
        },
        {
          tool: 'ANTIGRAVITY_CLI',
          applicationId: 'antigravity-id',
          application: { kind: 'SAAS', isCommunicationService: false, retiredAt: null },
        },
      ]),
      new Date('2026-11-02T00:00:00Z'),
      'publisher-user',
      expect.any(String),
    );
    expect(h.call.mock.calls.every(([, method]) => method === 'GET')).toBe(true);
  });

  it('refuses a retired application without inventing its retirement timestamp', async () => {
    const h = setup('RETIRED');
    await expect(
      DEVICE_INITIAL_STEPS.find(({ key }) => key === 'devices.allowlist')!.run(h.context),
    ).resolves.toMatchObject({ status: 'conflict' });
    expect(h.publishAsOf).not.toHaveBeenCalled();
  });

  it('acknowledges through HTTP before backdating the collection window to 08:00', async () => {
    const h = setup();
    await expect(
      DEVICE_STEPS.find(({ key }) => key === 'devices.acknowledgements')!.run(h.context),
    ).resolves.toMatchObject({ status: 'done' });
    const acknowledgement = h.call.mock.calls.findIndex(
      ([, method, path]) => method === 'POST' && path.endsWith('/acknowledgements'),
    );
    expect(acknowledgement).toBeGreaterThanOrEqual(0);
    expect(h.call.mock.invocationCallOrder[acknowledgement]).toBeLessThan(
      h.backdateCollectionStart.mock.invocationCallOrder[0],
    );
    expect(h.backdateCollectionStart).toHaveBeenCalledWith('reg', new Date('2026-11-02T01:00:00Z'));
  });

  it('backdates an existing acknowledgement without posting another acknowledgement', async () => {
    const h = setup();
    h.call.mockImplementation((_email, _method, path) =>
      Promise.resolve(
        path.startsWith('/me/devices')
          ? {
              items: [{ assetCode: h.machine.assetCode, registrationId: 'reg', acknowledgementState: 'ACKNOWLEDGED' }],
              pagination: { totalPages: 1 },
            }
          : {},
      ),
    );
    h.backdateCollectionStart.mockResolvedValue(false);
    await expect(
      DEVICE_STEPS.find(({ key }) => key === 'devices.acknowledgements')!.run(h.context),
    ).resolves.toMatchObject({ status: 'present' });
    expect(h.backdateCollectionStart).toHaveBeenCalledTimes(1);
    expect(h.call.mock.calls.every(([, method]) => method === 'GET')).toBe(true);
  });
});
