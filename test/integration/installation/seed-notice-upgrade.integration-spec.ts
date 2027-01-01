import { NestFactory } from '@nestjs/core';
import type { AddressInfo, Server } from 'node:net';
import { DemoApiClient } from '../../../src/cli/seed/demo-api-client';
import { emptyIds, type DemoRunContext } from '../../../src/cli/seed/demo-run.types';
import { SHARED_DEMO_V5 } from '../../../src/cli/seed/fixture/shared-demo-v5';
import {
  PREVIOUS_DEMO_MONITORING_NOTICE,
  SECOND_5B_DEMO_MONITORING_NOTICE,
} from '../../../src/cli/seed/fixture/shared-demo-v5/devices';
import { INSTALLATION, INSTALLATION_OPTIONS } from '../../../src/cli/seed/fixture/shared-demo-v5/installation';
import { DEVICE_INITIAL_STEPS } from '../../../src/cli/seed/steps/devices.steps';
import { InstallationApi } from '../../../src/modules/installation/public/installation.api';
import { createHttpTestApp, type HttpTestApp, SEED_PASSWORD } from '../../support/http-test-app';

const FIRST_5B_NOTICE = {
  collected:
    'Số lượt phản hồi và tổng token theo công cụ AI và ngày; trạng thái đăng nhập, hạn mức và cửa sổ sử dụng trên máy công ty. Bộ thu thập đọc và gửi kèm email tài khoản AI cùng số dùng theo từng tài khoản để đối soát tài khoản công ty với tài khoản ngoài công ty; tại máy lưu 30 ngày để hiển thị cho bạn. Bộ thu thập gửi mỗi ngày lúc 17:00 (tối đa 7 ngày gần nhất) và có thể sửa cấu hình của Claude Code và Antigravity để đếm lượt dùng.',
  notCollected: PREVIOUS_DEMO_MONITORING_NOTICE.notCollected,
  purpose: PREVIOUS_DEMO_MONITORING_NOTICE.purpose,
  retention:
    'Số dùng theo ngày trên hệ thống lưu 6 tháng (và xóa sau 30 ngày kể từ ngày làm việc cuối khi người giữ máy nghỉ việc); bằng chứng đã đưa vào một khuyến nghị lưu theo khuyến nghị đó. Chỉ IT Admin và chính bạn xem chi tiết.',
  stopRight: PREVIOUS_DEMO_MONITORING_NOTICE.stopRight,
  includesToolStatus: true,
  includesAccountIdentity: true,
  requiresReacknowledgement: true,
};

describe('VD-62: devices.notice seed upgrade against real PostgreSQL and HTTP', () => {
  const step = DEVICE_INITIAL_STEPS.find(({ key }) => key === 'devices.notice')!;
  let ctx: HttpTestApp;
  let api: DemoApiClient;

  const makeRunContext = (): DemoRunContext =>
    ({
      fixture: SHARED_DEMO_V5,
      superAdminEmail: INSTALLATION.loginEmail,
      mode: 'apply',
      today: '2026-12-27',
      ids: emptyIds(),
      api,
    }) as unknown as DemoRunContext;

  const resetNoticesTo = async (
    notice: Record<string, unknown>,
  ): Promise<{ count: number; current: Record<string, unknown> }> => {
    await ctx.sql.query(`ALTER TABLE monitoring_notice_versions DISABLE TRIGGER USER`);
    try {
      await ctx.sql.query(`DELETE FROM monitoring_notice_versions`);
    } finally {
      await ctx.sql.query(`ALTER TABLE monitoring_notice_versions ENABLE TRIGGER USER`);
    }
    await api.call(INSTALLATION.loginEmail, 'POST', '/monitoring-notice-versions', notice);
    return noticeState();
  };

  const noticeState = async (): Promise<{ count: number; current: Record<string, unknown> }> => {
    const { rows } = await ctx.sql.query<{ n: string }>(`SELECT count(*) AS n FROM monitoring_notice_versions`);
    const current = await api.call<Record<string, unknown>>(
      INSTALLATION.loginEmail,
      'GET',
      '/monitoring-notices/current',
    );
    return { count: Number(rows[0].n), current };
  };

  beforeAll(async () => {
    ctx = await createHttpTestApp();
    const install = await NestFactory.createApplicationContext(
      (await import('../../../src/modules/installation/installation.module')).InstallationModule,
      { logger: false },
    );
    try {
      await install
        .get(InstallationApi)
        .install(
          { ...INSTALLATION, environment: 'LOCAL_TEST', operatorReference: 'TEST-VD62' },
          SEED_PASSWORD,
          INSTALLATION_OPTIONS,
        );
    } finally {
      await install.close();
    }
    const port = ((ctx.app.getHttpServer() as unknown as Server).address() as AddressInfo).port;
    api = new DemoApiClient(`http://127.0.0.1:${port}/api/v1`);
    await api.signIn(INSTALLATION.loginEmail, SEED_PASSWORD);
  }, 180000);

  afterAll(async () => {
    await ctx.close();
  }, 60000);

  it('VD-7A13 / VD-62: upgrades pre-5B, first-5B, and second-5B notices to Tool 1.5.18, preserves legacy tool_status_snapshots, and refuses custom text', async () => {
    // 1. Pre-5B notice -> adds exactly one version
    await resetNoticesTo({ ...PREVIOUS_DEMO_MONITORING_NOTICE, requiresReacknowledgement: true });
    await expect(step.run(makeRunContext())).resolves.toMatchObject({ status: 'done' });
    const afterPre5b = await noticeState();
    expect(afterPre5b.count).toBe(2);
    expect(afterPre5b.current.collected).toBe(SHARED_DEMO_V5.monitoringNotice.collected);

    // 2. First-5B notice -> adds exactly one version
    await resetNoticesTo(FIRST_5B_NOTICE);
    await expect(step.run(makeRunContext())).resolves.toMatchObject({ status: 'done' });
    const afterFirst5b = await noticeState();
    expect(afterFirst5b.count).toBe(2);
    expect(afterFirst5b.current.collected).toBe(SHARED_DEMO_V5.monitoringNotice.collected);

    // 2b. VD-7A13: immediately previous 14-day notice (includesToolStatus=true) -> upgrades to Tool 1.5.18 while keeping existing tool_status_snapshots intact
    const { rows: orgRows } = await ctx.sql.query<{ id: string }>(`SELECT id FROM organizations LIMIT 1`);
    await ctx.sql.query(
      `INSERT INTO tool_status_snapshots (id, organization_id, device_id, registration_id, credential_id, tool, observed_at, auth_status, quota_status)
       VALUES (gen_random_uuid(), $1, gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'CODEX', now(), 'LOGGED_IN', 'OK')`,
      [orgRows[0].id],
    );
    await resetNoticesTo({ ...SECOND_5B_DEMO_MONITORING_NOTICE, requiresReacknowledgement: true });
    await expect(step.run(makeRunContext())).resolves.toMatchObject({ status: 'done' });
    const afterSecond5b = await noticeState();
    expect(afterSecond5b.count).toBe(2);
    expect(afterSecond5b.current.collected).toBe(SHARED_DEMO_V5.monitoringNotice.collected);
    expect(afterSecond5b.current.stopRight).toBe(SHARED_DEMO_V5.monitoringNotice.stopRight);
    expect(afterSecond5b.current.includesToolStatus).toBe(false);
    const { rows: snapRows } = await ctx.sql.query<{ n: string }>(`SELECT count(*) AS n FROM tool_status_snapshots`);
    expect(Number(snapRows[0].n)).toBe(1);

    // 3. Already current notice -> adds no version
    await expect(step.run(makeRunContext())).resolves.toMatchObject({ status: 'present' });
    expect((await noticeState()).count).toBe(2);

    // 4. Custom notice -> conflict, does not overwrite
    await resetNoticesTo({ ...FIRST_5B_NOTICE, collected: 'Thông báo riêng do đơn vị tự soạn thảo.' });
    await expect(step.run(makeRunContext())).resolves.toMatchObject({ status: 'conflict' });
    const afterCustom = await noticeState();
    expect(afterCustom.count).toBe(1);
    expect(afterCustom.current.collected).toBe('Thông báo riêng do đơn vị tự soạn thảo.');
  });
});
