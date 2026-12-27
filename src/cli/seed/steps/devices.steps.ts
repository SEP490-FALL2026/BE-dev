import { DemoApiError } from '../demo-api-client';
import { instantAtWallClock } from '../../../core/working-days';
import type { LocalDemoAllowlistEntry } from '../../../modules/usage/public/local-demo-allowlist.api';
import { dayOffset } from '../demo-dates';
import { as, listAll, person, summarize } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import type { DemoDevice } from '../fixture/demo-fixture.types';
import { UPGRADEABLE_DEMO_MONITORING_NOTICES } from '../fixture/shared-demo-v5/devices';
import { INSTALLATION } from '../fixture/shared-demo-v5/installation';
import { uploadDocument, uploadEvidence } from './file-kit';
import { signaturePdf } from './pdf-builders';

/** Machine seeded before `rules.first-run` so NV-FIN1's Codex recommendation carries outside-account days. */
export const EARLY_COLLECTOR_DEVICES: ReadonlySet<string> = new Set(['SV-LT-009']);

export interface DeviceWire {
  id: string;
  assetCode: string;
  hostname: string;
  os: string;
  holder: { id: string; employeeCode: string } | null;
  registrationId: string | null;
  state: string;
  signatureRecorded: boolean;
  collection?: { lastAcceptedAt: string | null };
}
interface Notice {
  id: string;
  versionNumber: number;
}
export interface MyDevice {
  assetCode: string;
  registrationId: string;
  acknowledgementState: string;
  canAcknowledge: boolean;
  stopRequestPending: boolean;
}
type Result = { status: StepOutcome['status']; label: string };

/** The ids of the plans the fixture bundles with a machine (the operating system that comes with it). */
export function bundledPlanIds(ctx: DemoRunContext, bundled: readonly string[]): string[] {
  return bundled.map((key) => {
    const id = ctx.ids.plans.get(key);
    if (!id) throw new Error(`No plan ${key} for a bundled machine`);

    return id;
  });
}

/** The first key of the store of a lot bought per machine, listed by the IT Admin who answers for the lot. */
export async function storeKeyId(ctx: DemoRunContext, lotKey: string): Promise<string | null> {
  const lot = ctx.fixture.lots.find(({ key }) => key === lotKey);
  const lotId = ctx.ids.lots.get(lotKey);
  if (!lot || !lotId) return null;
  const keys = await listAll<{ id: string }>(
    ctx,
    await as(ctx, lot.responsible),
    `/license-keys?licenseLotId=${lotId}`,
  );

  return keys[0]?.id ?? null;
}

/**
 * The body of the initial record of an old machine (W2-13): its own code kept as it is, its kind, serial number and bundled plans, the one who holds
 * it with the collector already on it, and the key activation it already had (`keyId`).
 */
export function initialRecordBody(ctx: DemoRunContext, spec: DemoDevice, keyId: string | null) {
  const holderEmployeeId = ctx.ids.employees.get(spec.holder);
  if (!holderEmployeeId) throw new Error(`No employee for ${spec.assetCode}`);
  return {
    assetCode: spec.assetCode,
    deviceType: spec.deviceType,
    hostname: spec.assetCode,
    os: 'Windows 11',
    serialNumber: spec.serialNumber,
    bundledPlanIds: bundledPlanIds(ctx, spec.bundled),
    ...(keyId ? { keyActivations: [{ licenseKeyId: keyId }] } : {}),
    holderEmployeeId,
    ...(spec.handedOverDaysAgo === undefined ? {} : { handedOverOn: dayOffset(ctx.today, -spec.handedOverDaysAgo) }),
    collectorInstalled: true,
  };
}

export function signatureRecordBody(documentId: string, noticeVersionId: string) {
  return { documentId, noticeVersionId };
}

/** Each supported collector tool maps to its application when the fixture declares it. */
const COLLECTOR_TOOLS = [
  { tool: 'CLAUDE_CODE', application: 'claude' },
  { tool: 'CODEX', application: 'chatgpt' },
  { tool: 'ANTIGRAVITY_CLI', application: 'antigravity' },
] as const;

export function allowlistBody(ctx: DemoRunContext) {
  const names = COLLECTOR_TOOLS.filter(({ application }) =>
    ctx.fixture.applications.some((candidate) => candidate.key === application),
  );
  return {
    reason: `[${ctx.fixture.marker}] Simulated collector: ${names.map(({ tool }) => tool).join(', ')}`,
    aiTools: names.map(({ tool, application }) => ({ tool, applicationId: ctx.ids.applications.get(application) })),
  };
}

/** Whether the machine runs, or ran, a key of the plan. */
async function deviceRunsPlan(ctx: DemoRunContext, email: string, deviceId: string, planId: string): Promise<boolean> {
  const rows = await listAll<{ plan: { id: string } }>(
    ctx,
    email,
    `/device-activations?deviceId=${deviceId}&state=ALL`,
  );

  return rows.some((row) => row.plan.id === planId);
}

/** Whether the machine already runs the key of the lot the fixture names. */
export async function deviceRunsLot(
  ctx: DemoRunContext,
  email: string,
  deviceId: string,
  lotKey: string,
): Promise<boolean> {
  const lot = ctx.fixture.lots.find(({ key }) => key === lotKey);
  const planId = lot ? ctx.ids.plans.get(lot.plan) : undefined;

  return planId !== undefined && deviceRunsPlan(ctx, email, deviceId, planId);
}

/** Runs the key of the lot on the machine: nothing to run it with, already running, or written now. */
export async function runKeyOnDevice(
  ctx: DemoRunContext,
  email: string,
  deviceId: string,
  lotKey: string,
): Promise<'missing' | 'present' | 'done'> {
  const lot = ctx.fixture.lots.find(({ key }) => key === lotKey);
  const planId = lot ? ctx.ids.plans.get(lot.plan) : undefined;
  if (planId && (await deviceRunsPlan(ctx, email, deviceId, planId))) return 'present';
  const keyId = await storeKeyId(ctx, lotKey);
  if (!planId || !keyId) return 'missing';
  await ctx.api.call(email, 'POST', `/devices/${deviceId}/activations`, { planId, licenseKeyId: keyId });

  return 'done';
}

/** The IT Admin assigned to the holder's department performs registry and collector operations. */
export async function deviceAdmin(ctx: DemoRunContext, spec: DemoDevice): Promise<string> {
  const department = person(ctx, spec.holder).department;
  const admin = ctx.fixture.departments.find(({ code }) => code === department)?.itAdmin;
  if (!admin) throw new Error(`No IT Admin for ${spec.assetCode}`);
  return as(ctx, admin);
}

export async function findDevice(ctx: DemoRunContext, email: string, assetCode: string) {
  const rows = await listAll<DeviceWire>(ctx, email, `/devices?search=${encodeURIComponent(assetCode)}`);
  return rows.find((row) => row.assetCode === assetCode);
}

/** This route permits only 50 rows per page; fail closed if the holder has a longer inventory. */
export async function myDevices(ctx: DemoRunContext, email: string): Promise<MyDevice[]> {
  const data = await ctx.api.call<{ items: MyDevice[]; pagination: { totalPages: number } }>(
    email,
    'GET',
    '/me/devices?page=1&pageSize=50',
  );
  if (data.pagination.totalPages > 1) throw new Error('The holder has more devices than this seed reads');
  return data.items;
}

async function notice(ctx: DemoRunContext): Promise<StepOutcome> {
  try {
    const current = await ctx.api.call<Record<string, unknown>>(
      ctx.superAdminEmail,
      'GET',
      '/monitoring-notices/current',
    );
    const matches = Object.entries(ctx.fixture.monitoringNotice).every(([key, value]) => current[key] === value);
    if (matches) return { status: 'present' };
    const matchesPreviousFixture = UPGRADEABLE_DEMO_MONITORING_NOTICES.some((previous) =>
      Object.entries(previous).every(([key, value]) => current[key] === value),
    );
    if (!matchesPreviousFixture) {
      return { status: 'conflict', detail: 'The monitoring notice differs from the required fixture' };
    }
  } catch (error) {
    if (!(error instanceof DemoApiError) || error.status !== 404) throw error;
  }
  if (ctx.mode === 'plan') return { status: 'planned' };
  await ctx.api.call(ctx.superAdminEmail, 'POST', '/monitoring-notice-versions', ctx.fixture.monitoringNotice);
  return { status: 'done' };
}

async function allowlist(ctx: DemoRunContext): Promise<StepOutcome> {
  const email = await as(ctx, 'NV-ITA1');
  const rows = await listAll<{ key: string; application: { id: string } }>(ctx, email, '/collector-allowlist-entries');
  const body = allowlistBody(ctx);
  if (body.aiTools.some(({ applicationId }) => !applicationId))
    return { status: 'conflict', detail: 'Missing tool applications' };
  const matches =
    rows.length === body.aiTools.length &&
    body.aiTools.every(({ tool, applicationId }) =>
      rows.some((row) => row.key === tool && row.application.id === applicationId),
    );
  const historical = ctx.fixture.devices.some(({ history }) => history);
  if (matches && !historical) return { status: 'present' };
  if (rows.length && !matches)
    return { status: 'conflict', detail: 'The collector allowlist differs from the fixture' };
  if (ctx.mode === 'plan') return { status: matches ? 'present' : 'planned' };
  if (historical) return publishHistoricalAllowlist(ctx, email, body);
  await ctx.api.call(email, 'POST', '/collector-allowlist-versions', body);
  return { status: 'done' };
}

async function publishHistoricalAllowlist(
  ctx: DemoRunContext,
  email: string,
  body: ReturnType<typeof allowlistBody>,
): Promise<StepOutcome> {
  const publisher = ctx.ids.appUsers.get('NV-ITA1');
  if (!ctx.allowlistSeed || !publisher)
    return { status: 'conflict', detail: 'Historical allowlist writer or publisher absent' };
  const entries: LocalDemoAllowlistEntry[] = [];
  for (const { tool, applicationId } of body.aiTools) {
    if (!applicationId) return { status: 'conflict', detail: 'Missing tool application' };
    const application = await ctx.api.call<{
      kind: LocalDemoAllowlistEntry['application']['kind'];
      isCommunicationService: boolean;
      status: string;
    }>(email, 'GET', `/applications/${applicationId}`);
    if (application.status !== 'APPROVED')
      return { status: 'conflict', detail: `Collector application ${applicationId} is not APPROVED` };
    entries.push({
      tool,
      applicationId,
      application: {
        kind: application.kind,
        isCommunicationService: application.isCommunicationService,
        retiredAt: null,
      },
    });
  }
  const at = instantAtWallClock(
    { date: dayOffset(ctx.today, -31), msOfDay: 7 * 60 * 60 * 1000 },
    INSTALLATION.timeZone,
  );
  const result = await ctx.allowlistSeed.publishAsOf(entries, at, publisher, body.reason);
  return { status: result === 'PUBLISHED' ? 'done' : 'present' };
}

async function recordSignature(ctx: DemoRunContext, email: string, spec: DemoDevice, device: DeviceWire) {
  const current = await ctx.api.call<Notice>(ctx.superAdminEmail, 'GET', '/monitoring-notices/current');
  const file = await signaturePdf({
    assetCode: spec.assetCode,
    holder: person(ctx, spec.holder).fullName,
    noticeVersion: String(current.versionNumber),
    signedOn: ctx.today,
  });
  const documentId = await uploadDocument(ctx, email, 'SIGNATURE_RECORD', file);
  await ctx.api.call(
    email,
    'POST',
    `/device-registrations/${device.registrationId}/signature-records`,
    signatureRecordBody(documentId, current.id),
  );
}

function registryProblem(spec: DemoDevice, device: DeviceWire): string | null {
  if (device.hostname !== spec.assetCode || device.os !== 'Windows 11') return 'Machine identity differs';
  if (spec.retire && device.state === 'RETIRED') return null;
  if (device.holder?.employeeCode !== spec.holder && device.holder?.employeeCode !== spec.changeTo)
    return 'Holder differs';
  if (!device.registrationId) return 'No open registration';
  return null;
}

function needsRegistryWrite(spec: DemoDevice, device: DeviceWire | undefined, keyMissing: boolean) {
  return (
    !device ||
    keyMissing ||
    (spec.signature && !device.signatureRecorded) ||
    (spec.changeTo && device.holder?.employeeCode !== spec.changeTo) ||
    (spec.retire && device.state !== 'RETIRED')
  );
}

async function writeRegistry(
  ctx: DemoRunContext,
  email: string,
  spec: DemoDevice,
  device: DeviceWire,
): Promise<Result> {
  if (spec.laterKeyOf && (await runKeyOnDevice(ctx, email, device.id, spec.laterKeyOf)) === 'missing')
    return { status: 'conflict', label: `${spec.assetCode}: no key to run` };
  if (spec.signature && !device.signatureRecorded) await recordSignature(ctx, email, spec, device);
  if (spec.changeTo && device.holder?.employeeCode !== spec.changeTo) {
    const holderEmployeeId = ctx.ids.employees.get(spec.changeTo);
    if (!holderEmployeeId) return { status: 'conflict', label: `${spec.assetCode}: new holder absent` };
    // An assigned machine changes hands with the word of IT on the software of the one who gives it up; the collector of the new holder is not on it yet.
    const documentId = await uploadEvidence(ctx, email, 'DEVICE_EVIDENCE', {
      key: spec.assetCode,
      title: 'Biên bản bàn giao thiết bị',
      detail: 'Đã gỡ phần mềm của người giữ trước khi bàn giao.',
    });
    await ctx.api.call(email, 'POST', `/devices/${device.id}/holder-changes`, {
      evidenceDocumentIds: [documentId],
      holderEmployeeId,
      collectorInstalled: false,
      softwareRemoval: { outcome: 'REMOVED', note: '[SV] Software of the former holder removed' },
    });
  }
  if (spec.retire && device.state !== 'RETIRED') {
    const documentId = await uploadEvidence(ctx, email, 'DEVICE_EVIDENCE', {
      key: spec.assetCode,
      title: 'Biên bản loại thiết bị',
      detail: 'Đã xác nhận đưa thiết bị ra khỏi sử dụng.',
    });
    await ctx.api.call(email, 'POST', `/devices/${device.id}/retirements`, {
      reason: '[SV] Demo machine retired',
      evidenceDocumentIds: [documentId],
    });
  }
  return { status: 'done', label: spec.assetCode };
}

/**
 * An old machine is entered through the initial record while the installation phase is open (W2-13), by the IT Admin who answers for the
 * department of its holder (QĐ-118). A machine the registry already has is left as it is.
 */
async function enterOldDevice(ctx: DemoRunContext, spec: DemoDevice): Promise<Result> {
  const email = await deviceAdmin(ctx, spec);
  const device = await findDevice(ctx, email, spec.assetCode);
  if (device) return { status: 'present', label: spec.assetCode };
  if (ctx.mode === 'plan') return { status: 'planned', label: spec.assetCode };
  const keyId = spec.initialKeyOf ? await storeKeyId(ctx, spec.initialKeyOf) : null;
  if (spec.initialKeyOf && !keyId) return { status: 'conflict', label: `${spec.assetCode}: the key store is empty` };
  await ctx.api.call(email, 'POST', '/device-initial-records', initialRecordBody(ctx, spec, keyId));

  return { status: 'done', label: spec.assetCode };
}

async function initialRecords(ctx: DemoRunContext): Promise<StepOutcome> {
  const results: Result[] = [];
  for (const spec of ctx.fixture.devices) results.push(await enterOldDevice(ctx, spec));
  return summarize(results);
}

async function oneDevice(ctx: DemoRunContext, spec: DemoDevice): Promise<Result> {
  const email = await deviceAdmin(ctx, spec);
  const device = await findDevice(ctx, email, spec.assetCode);
  if (!device) return { status: 'conflict', label: `${spec.assetCode}: not entered by the initial record` };
  const problem = registryProblem(spec, device);
  if (problem) return { status: 'conflict', label: `${spec.assetCode}: ${problem}` };
  const keyMissing = spec.laterKeyOf ? !(await deviceRunsLot(ctx, email, device.id, spec.laterKeyOf)) : false;
  if (!needsRegistryWrite(spec, device, keyMissing)) return { status: 'present', label: spec.assetCode };
  if (ctx.mode === 'plan') return { status: 'planned', label: spec.assetCode };
  return writeRegistry(ctx, email, spec, device);
}

async function registryFor(ctx: DemoRunContext, devices: readonly DemoDevice[]): Promise<StepOutcome> {
  const results: Result[] = [];
  for (const spec of devices) results.push(await oneDevice(ctx, spec));
  return summarize(results);
}

async function registry(ctx: DemoRunContext): Promise<StepOutcome> {
  return registryFor(
    ctx,
    ctx.fixture.devices.filter((spec) => !EARLY_COLLECTOR_DEVICES.has(spec.assetCode)),
  );
}

async function demoAccountRegistry(ctx: DemoRunContext): Promise<StepOutcome> {
  return registryFor(
    ctx,
    ctx.fixture.devices.filter((spec) => EARLY_COLLECTOR_DEVICES.has(spec.assetCode)),
  );
}

async function acknowledge(ctx: DemoRunContext, spec: DemoDevice): Promise<Result> {
  const email = await as(ctx, spec.holder);
  const device = (await myDevices(ctx, email)).find((row) => row.assetCode === spec.assetCode);
  if (!device) return { status: 'conflict', label: `${spec.assetCode}: not held by this account` };
  if (spec.history && !ctx.collectorSeed)
    return { status: 'conflict', label: `${spec.assetCode}: historical collector writer absent` };
  if (device.acknowledgementState === 'STOPPED')
    return { status: spec.history ? 'conflict' : 'present', label: `${spec.assetCode}: collection stopped` };
  const acknowledged = device.acknowledgementState === 'ACKNOWLEDGED';
  if (acknowledged && !spec.history) return { status: 'present', label: spec.assetCode };
  if (!acknowledged && !device.canAcknowledge)
    return { status: 'conflict', label: `${spec.assetCode}: cannot acknowledge` };
  if (ctx.mode === 'plan') return { status: 'planned', label: spec.assetCode };
  return writeAcknowledgement(ctx, email, device, spec);
}

async function writeAcknowledgement(
  ctx: DemoRunContext,
  email: string,
  device: MyDevice,
  spec: DemoDevice,
): Promise<Result> {
  const acknowledged = device.acknowledgementState === 'ACKNOWLEDGED';
  if (!acknowledged) {
    const current = await ctx.api.call<Notice>(ctx.superAdminEmail, 'GET', '/monitoring-notices/current');
    await ctx.api.call(email, 'POST', `/me/device-registrations/${device.registrationId}/acknowledgements`, {
      noticeVersionId: current.id,
    });
  }
  const changed =
    spec.history && ctx.collectorSeed
      ? await ctx.collectorSeed.backdateCollectionStart(
          device.registrationId,
          instantAtWallClock({ date: dayOffset(ctx.today, -31), msOfDay: 8 * 60 * 60 * 1000 }, INSTALLATION.timeZone),
        )
      : false;
  return { status: !acknowledged || changed ? 'done' : 'present', label: spec.assetCode };
}

async function acknowledgementsFor(ctx: DemoRunContext, devices: readonly DemoDevice[]): Promise<StepOutcome> {
  const results: Result[] = [];
  for (const spec of devices.filter((row) => row.acknowledge)) results.push(await acknowledge(ctx, spec));
  return summarize(results);
}

async function acknowledgements(ctx: DemoRunContext): Promise<StepOutcome> {
  return acknowledgementsFor(
    ctx,
    ctx.fixture.devices.filter((spec) => !EARLY_COLLECTOR_DEVICES.has(spec.assetCode)),
  );
}

async function demoAccountAcknowledgements(ctx: DemoRunContext): Promise<StepOutcome> {
  return acknowledgementsFor(
    ctx,
    ctx.fixture.devices.filter((spec) => EARLY_COLLECTOR_DEVICES.has(spec.assetCode)),
  );
}

/**
 * What comes before the baseline closes (W2-25, S-14): the notice, the tools the collector may read, and the seven old machines entered through
 * the initial record, which is refused once the installation phase has closed.
 */
export const DEVICE_INITIAL_STEPS: readonly DemoStep[] = [
  {
    key: 'devices.notice',
    title: 'Thông báo giám sát máy công ty (Super Admin)',
    needs: ['org.accounts'],
    run: notice,
  },
  {
    key: 'devices.allowlist',
    title: 'Các công cụ AI được phép thu thập (IT Admin)',
    needs: ['devices.notice', 'catalog.applications'],
    run: allowlist,
  },
  {
    key: 'devices.initial-records',
    title: 'Máy công ty cũ nhập hiện trạng và lượt Office đã dùng (IT Admin)',
    needs: ['devices.allowlist', 'org.it-admins', 'catalog.plans', 'assets.keys'],
    run: initialRecords,
  },
];

export const DEMO_ACCOUNT_DEVICE_STEPS: readonly DemoStep[] = [
  {
    key: 'devices.demo-account-registry',
    title: 'Bản ký BM-06 cho máy demo tài khoản cá nhân (SV-LT-009)',
    needs: ['devices.initial-records', 'org.it-admins'],
    run: demoAccountRegistry,
  },
  {
    key: 'devices.demo-account-acknowledgement',
    title: 'Xác nhận thông báo và lùi mốc thu cho máy demo tài khoản cá nhân (SV-LT-009)',
    needs: ['devices.demo-account-registry', 'devices.allowlist'],
    run: demoAccountAcknowledgements,
  },
];

export const DEVICE_STEPS: readonly DemoStep[] = [
  {
    key: 'devices.registry',
    title: 'Bản ký BM-06, đổi người giữ và ngừng dùng của máy công ty (IT Admin)',
    needs: ['devices.initial-records', 'org.it-admins'],
    run: registry,
  },
  {
    key: 'devices.acknowledgements',
    title: 'Người giữ máy xác nhận thông báo và cửa sổ collector demo',
    needs: ['devices.registry', 'devices.allowlist'],
    run: acknowledgements,
  },
];
