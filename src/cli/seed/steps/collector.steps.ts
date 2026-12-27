import { randomBytes } from 'node:crypto';
import { businessDateAt } from '../../../core/business-date';
import { instantAtWallClock } from '../../../core/working-days';
import { parseDeviceToken } from '../../../infrastructure/security/tokens/device-token';
import { listAll, summarize } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import type { DemoDevice } from '../fixture/demo-fixture.types';
import { INSTALLATION } from '../fixture/shared-demo-v5/installation';
import { historySnapshotsBody, historyUsageBody, runsOf } from './collector-history.policy';
import { deviceAdmin, EARLY_COLLECTOR_DEVICES, findDevice, type DeviceWire } from './devices.steps';

export function installKey(): string {
  return randomBytes(32).toString('base64url');
}
export function machinesToCollect<T extends { state: string }>(devices: readonly T[]): T[] {
  return devices.filter(({ state }) => state === 'ACTIVE');
}

function valueFor(assetCode: string, day: string): number {
  let hash = 0;
  for (const character of `${assetCode}:${day}`) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return (hash % 70) + 10;
}

/**
 * The usage of one day as the collector sends it. `day` is the business day of `now` on the machine (the session's time zone), not the day the
 * seed started: a first run that passes midnight acknowledges on the new day, and the server takes no day before the acknowledgement.
 */
export function usageBatchBody(
  ctx: DemoRunContext,
  machine: DemoDevice,
  now: Date,
  acceptFromAt: string,
  day: string = ctx.today,
) {
  const value = valueFor(machine.assetCode, day);
  const tools = [...(machine.tools ?? []), ...(machine.unlistedTools ?? [])].map((tool, index) => {
    const unobservable = machine.assetCode === 'SV-LT-003' && tool === 'CODEX';
    return {
      tool,
      coverage: unobservable ? 'NOT_OBSERVABLE' : 'PARTIAL',
      responses: unobservable ? 0 : value + index * 7,
      totalTokens: unobservable ? 0 : (value + index * 7) * 1200,
    };
  });
  return { generatedAt: now.toISOString(), acceptFromAt, days: [{ date: day, tools }] };
}

export function statusSnapshotsBody(ctx: DemoRunContext, machine: DemoDevice, now: Date) {
  if (machine.history) return historySnapshotsBody(machine, now);
  const usedPercent = valueFor(machine.assetCode, ctx.today);
  return {
    snapshots: (machine.tools ?? []).map((tool) => ({
      tool,
      observedAt: now.toISOString(),
      auth: { status: 'LOGGED_IN' },
      quota: {
        status: 'OK',
        windows: (tool === 'CLAUDE_CODE' ? ['SESSION', 'WEEKLY_ALL'] : ['PRIMARY', 'SECONDARY']).map((code) => ({
          code,
          usedPercent,
          resetsAt: null,
        })),
      },
    })),
  };
}

function accepted(results: { outcome: string }[]): boolean {
  return results.length > 0 && results.every(({ outcome }) => outcome === 'ACCEPTED' || outcome === 'UNCHANGED');
}

async function sendBatch(ctx: DemoRunContext, spec: DemoDevice, token: string, now: Date): Promise<StepOutcome> {
  const session = await ctx.api.callAsDevice<{ state: string; timezone: string; acceptFromAt: string | null }>(
    token,
    'GET',
    '/device-session',
  );
  if (session.state !== 'ACTIVE' || !session.acceptFromAt)
    return { status: 'conflict', detail: 'Device session is not ACTIVE' };
  const usage = await ctx.api.callAsDevice<{ results: { outcome: string }[] }>(
    token,
    'POST',
    '/ai-usage-batches',
    usageBatchBody(ctx, spec, now, session.acceptFromAt, businessDateAt(now, session.timezone)),
  );
  if (!accepted(usage.results)) return { status: 'conflict', detail: 'Usage batch was not fully accepted' };
  const status = await ctx.api.callAsDevice<{ results: { outcome: string }[] }>(
    token,
    'POST',
    '/ai-tool-status-snapshots',
    statusSnapshotsBody(ctx, spec, now),
  );
  if (!accepted(status.results)) return { status: 'conflict', detail: 'Tool status was not fully accepted' };
  return { status: 'done' };
}

interface UsageRow {
  date: string;
  tool: string;
  registrationId: string;
  generatedAt: string;
}
interface StatusRow {
  tool: string;
  observedAt: string;
  authStatus: string;
  quotaStatus: string;
  windowCode: string | null;
  usedPercent: number | null;
}

function snapshotsComplete(spec: DemoDevice, usage: readonly UsageRow[], statuses: readonly StatusRow[]): boolean {
  return (spec.tools ?? []).every((tool) => {
    const latest = Math.max(...usage.filter((row) => row.tool === tool).map((row) => Date.parse(row.generatedAt)));
    if (!Number.isFinite(latest)) return false;
    const expected = historySnapshotsBody({ ...spec, tools: [tool] }, new Date(latest)).snapshots[0];
    const rows = statuses.filter((row) => row.tool === tool && Date.parse(row.observedAt) >= latest);
    if (
      !rows.length ||
      rows.some((row) => row.authStatus !== expected.auth.status || row.quotaStatus !== expected.quota.status)
    )
      return false;
    if (!expected.quota.windows.length) return rows.length === 1 && rows[0].windowCode === null;
    return (
      rows.length === expected.quota.windows.length &&
      expected.quota.windows.every((window) =>
        rows.some((row) => row.windowCode === window.code && row.usedPercent === window.usedPercent),
      )
    );
  });
}

async function enroll(ctx: DemoRunContext, email: string, registrationId: string): Promise<string> {
  const { code } = await ctx.api.call<{ code: string }>(
    email,
    'POST',
    `/device-registrations/${registrationId}/enrollment-codes`,
    { collectorKind: 'AI_COLLECTOR' },
  );
  const { token } = await ctx.api.callPublic<{ token: string }>(
    'POST',
    '/device-enrollments',
    { enrollmentCode: code },
    { 'Idempotency-Key': installKey() },
  );
  return token;
}

function activeHistoryAcceptFromAt(session: {
  state: string;
  timezone: string;
  acceptFromAt: string | null;
}): string | null {
  return session.state === 'ACTIVE' && session.timezone === INSTALLATION.timeZone ? session.acceptFromAt : null;
}

async function sendHistory(ctx: DemoRunContext, spec: DemoDevice, token: string, now: Date): Promise<StepOutcome> {
  const credential = parseDeviceToken(token);
  if (!credential) return { status: 'conflict', detail: 'Historical credential token is invalid' };
  if (spec.history === 'STALE' && !ctx.collectorSeed)
    return { status: 'conflict', detail: 'STALE credential or historical collector writer absent' };
  const today = businessDateAt(now, INSTALLATION.timeZone);
  let lastBuilt = now;
  for (const run of runsOf(spec, today)) {
    const session = await ctx.api.callAsDevice<{ state: string; timezone: string; acceptFromAt: string | null }>(
      token,
      'GET',
      '/device-session',
    );
    const acceptFromAt = activeHistoryAcceptFromAt(session);
    if (!acceptFromAt)
      return { status: 'conflict', detail: 'Historical device session is not ACTIVE in the seed timezone' };
    lastBuilt = run.generatedOn
      ? instantAtWallClock({ date: run.generatedOn, msOfDay: 8 * 60 * 60 * 1000 }, session.timezone)
      : now;
    const usage = await ctx.api.callAsDevice<{ results: { outcome: string }[] }>(
      token,
      'POST',
      '/ai-usage-batches',
      historyUsageBody(spec, run, lastBuilt, session.timezone, acceptFromAt, ctx.today),
    );
    if (!accepted(usage.results))
      return { status: 'conflict', detail: 'Historical usage batch was not fully accepted' };
    const status = await ctx.api.callAsDevice<{ results: { outcome: string }[] }>(
      token,
      'POST',
      '/ai-tool-status-snapshots',
      historySnapshotsBody(spec, lastBuilt),
    );
    if (!accepted(status.results))
      return { status: 'conflict', detail: 'Historical tool status was not fully accepted' };
  }
  if (spec.history === 'STALE' && ctx.collectorSeed)
    await ctx.collectorSeed.setLastAccepted(credential.credentialId, lastBuilt);
  return { status: 'done' };
}

function historyComplete(
  spec: DemoDevice,
  device: DeviceWire,
  usage: readonly UsageRow[],
  statuses: readonly StatusRow[],
): boolean {
  const required = spec.history === 'STALE' ? 14 : 31;
  const complete = (spec.tools ?? []).every(
    (tool) => new Set(usage.filter((row) => row.tool === tool).map(({ date }) => date)).size >= required,
  );
  if (!complete || !snapshotsComplete(spec, usage, statuses)) return false;
  if (spec.history !== 'STALE') return true;
  const lastBuild = Math.max(...usage.map((row) => Date.parse(row.generatedAt)));
  return Number.isFinite(lastBuild) && Date.parse(device.collection?.lastAcceptedAt ?? '') === lastBuild;
}

async function collectHistory(
  ctx: DemoRunContext,
  spec: DemoDevice,
  device: DeviceWire,
  email: string,
  allUsage: readonly UsageRow[],
  now: Date,
): Promise<StepOutcome> {
  const usage = allUsage.filter((row) => row.registrationId === device.registrationId);
  const statuses = await listAll<StatusRow>(ctx, email, `/devices/${device.id}/tool-status`);
  if (historyComplete(spec, device, usage, statuses)) return { status: 'present' };
  // shortcut: partial STALE state needs an isolated demo reset; add audited recovery if resets stop being sufficient.
  if (spec.history === 'STALE' && (usage.length || statuses.length || device.collection?.lastAcceptedAt))
    return { status: 'conflict', detail: 'Incomplete STALE history or timestamp; no credential replaced' };
  if (ctx.mode === 'plan') return { status: 'planned' };
  if (spec.history === 'STALE' && !ctx.collectorSeed)
    return { status: 'conflict', detail: 'STALE collector writer absent' };
  return sendHistory(ctx, spec, await enroll(ctx, email, device.registrationId as string), now);
}

async function collectOne(ctx: DemoRunContext, spec: DemoDevice, now: Date) {
  const email = await deviceAdmin(ctx, spec);
  const device = await findDevice(ctx, email, spec.assetCode);
  if (!device) return { status: 'conflict' as const, label: `${spec.assetCode}: no machine` };
  if (device.state === 'COLLECTION_STOPPED')
    return {
      status: spec.history ? ('conflict' as const) : ('present' as const),
      label: `${spec.assetCode}: usage only on D0`,
    };
  if (!machinesToCollect([device]).length || !device.registrationId)
    return { status: 'conflict' as const, label: `${spec.assetCode}: not ACTIVE` };
  const usage = await listAll<UsageRow>(ctx, email, `/devices/${device.id}/usage`);
  if (spec.history) {
    const outcome = await collectHistory(ctx, spec, device, email, usage, now);
    return { status: outcome.status, label: `${spec.assetCode}${outcome.detail ? `: ${outcome.detail}` : ''}` };
  }
  // Usage of any day counts: a rerun on the next business day (or a first run that passed midnight) must not enroll the machine again nor send a second batch.
  const hasUsage = (spec.tools ?? []).every((tool) => usage.some((row) => row.tool === tool));
  if (hasUsage) return { status: 'present' as const, label: spec.assetCode };
  if (ctx.mode === 'plan') return { status: 'planned' as const, label: spec.assetCode };
  const token = await enroll(ctx, email, device.registrationId);
  const outcome = await sendBatch(ctx, spec, token, now);
  return { status: outcome.status, label: `${spec.assetCode}${outcome.detail ? `: ${outcome.detail}` : ''}` };
}

async function collectorFor(ctx: DemoRunContext, devices: readonly DemoDevice[], now: Date): Promise<StepOutcome> {
  const results = [];
  for (const spec of devices.filter((row) => row.tools?.length)) results.push(await collectOne(ctx, spec, now));
  return summarize(results);
}

export async function collector(ctx: DemoRunContext, now: Date = new Date()): Promise<StepOutcome> {
  return collectorFor(
    ctx,
    ctx.fixture.devices.filter((row) => !EARLY_COLLECTOR_DEVICES.has(row.assetCode)),
    now,
  );
}

export async function demoAccountCollector(ctx: DemoRunContext, now: Date = new Date()): Promise<StepOutcome> {
  return collectorFor(
    ctx,
    ctx.fixture.devices.filter((row) => EARLY_COLLECTOR_DEVICES.has(row.assetCode)),
    now,
  );
}

export const DEMO_ACCOUNT_COLLECTOR_STEPS: readonly DemoStep[] = [
  {
    key: 'collector.demo-account-history',
    title: 'Nạp lịch sử collector cho máy demo tài khoản cá nhân (SV-LT-009)',
    needs: ['devices.demo-account-acknowledgement'],
    run: demoAccountCollector,
  },
];

export const COLLECTOR_STEPS: readonly DemoStep[] = [
  {
    key: 'devices.collector',
    title: 'Các máy còn lại gửi lịch sử usage AI và trạng thái công cụ mô phỏng',
    needs: ['devices.registry', 'devices.allowlist', 'devices.acknowledgements'],
    run: collector,
  },
];
