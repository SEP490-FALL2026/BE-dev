import { uploadEvidence } from './file-kit';
import { addWorkingDays } from '../../../core/working-days';
import { dayOffset } from '../demo-dates';
import { as, listAll, summarize } from '../demo-step-kit';
import type { DemoRunContext, DemoStep, StepOutcome } from '../demo-run.types';
import type { DemoPersonnelEvent } from '../fixture/demo-fixture.types';

type Result = { status: StepOutcome['status']; label: string };

/** The basis the Super Admin records an event on, in one box (`QĐ-110a`): a document from outside the application. */
function groundsNote(ctx: DemoRunContext, code: string): string {
  return `${ctx.fixture.marker}-QD-${code}: quyết định của phòng Nhân sự (nguồn ban hành ngoài hệ thống)`;
}

/** The event of the person in any state counts as the dataset's: a run never records a second one. */
async function exists(ctx: DemoRunContext, path: string, employeeId: string): Promise<boolean> {
  const rows = await ctx.api.call<{ items: unknown[] }>(
    ctx.superAdminEmail,
    'GET',
    `${path}?employeeId=${employeeId}&pageSize=1`,
  );

  return rows.items.length > 0;
}

/**
 * The days nobody works that the system knows for the next two months (`GET /non-working-dates`, Super Admin): the last working day of a departure with notice is
 * counted over them, as the system counts the deadline it derives from it. The weekends need no row.
 */
export async function nonWorkingDatesAhead(ctx: DemoRunContext): Promise<Set<string>> {
  const rows = await listAll<{ date: string }>(
    ctx,
    ctx.superAdminEmail,
    `/non-working-dates?from=${ctx.today}&to=${dayOffset(ctx.today, 60)}`,
  );

  return new Set(rows.map((row) => row.date));
}

/** What the Super Admin writes for an event: the list a rerun reads to find it, the route, the body. */
export function eventSpec(
  ctx: DemoRunContext,
  event: DemoPersonnelEvent,
  employeeId: string,
  nonWorkingDates: ReadonlySet<string> = new Set(),
): { list: string; write: string; body: Record<string, unknown> } {
  const grounds = groundsNote(ctx, event.employee);
  switch (event.kind) {
    case 'LONG_LEAVE':
      return {
        list: '/long-leaves',
        write: '/long-leaves',
        body: {
          employeeId,
          startedOn: ctx.today,
          approvedReturnOn: dayOffset(ctx.today, event.returnInDays),
          groundsNote: grounds,
        },
      };
    case 'OFFBOARDING': {
      // None of the people who leave heads a department, so no successor is named.
      const days = event.lastDayInWorkingDays;
      return {
        list: '/offboarding-cases',
        write: '/offboarding-cases',
        body: {
          employeeId,
          lastWorkingDay: days === undefined ? ctx.today : addWorkingDays(ctx.today, days, nonWorkingDates),
          accessBlockMode: days === undefined ? 'BLOCK_NOW' : 'WITH_LAST_DAY',
          groundsNote: grounds,
          successor: { kind: 'NONE' },
        },
      };
    }
    case 'TRANSFER':
      return {
        list: '/department-transfers',
        write: '/department-transfers',
        body: {
          employeeId,
          toDepartmentId: ctx.ids.departments.get(event.toDepartment),
          effectiveOn: dayOffset(ctx.today, event.effectiveInDays),
          groundsNote: grounds,
        },
      };
  }
}

interface OffboardingCaseView {
  state?: string;
  closed?: boolean;
  closedAt?: string | null;
  accountLock?: { recordedAt?: string | null } | null;
  mailboxLock?: { recordedAt?: string | null } | null;
}

const isOffboardingClosed = (rec: OffboardingCaseView, outerClosed?: boolean): boolean =>
  Boolean(rec.closed || rec.closedAt || outerClosed || rec.mailboxLock?.recordedAt);

async function submitOffboardingLock(
  ctx: DemoRunContext,
  email: string,
  caseId: string,
  kind: 'account-lock' | 'mailbox-lock',
  evidence: {
    type: 'ACCOUNT_LOCK_EVIDENCE' | 'MAILBOX_LOCK_EVIDENCE';
    key: string;
    title: string;
    detail: string;
    note: string;
  },
): Promise<void> {
  const docId = await uploadEvidence(ctx, email, evidence.type, {
    key: evidence.key,
    title: evidence.title,
    detail: evidence.detail,
  });
  await ctx.api.call(email, 'POST', `/offboarding-cases/${caseId}/${kind}`, {
    evidenceDocumentIds: [docId],
    note: evidence.note,
  });
}

async function closeBlockedOffboarding(
  ctx: DemoRunContext,
  employeeCode: string,
  employeeId: string,
): Promise<boolean> {
  const department = ctx.fixture.people.find((person) => person.code === employeeCode)?.department;
  const admin = ctx.fixture.departments.find((candidate) => candidate.code === department)?.itAdmin;
  if (!admin) return false;
  const email = await as(ctx, admin);
  const cases = await listAll<{ id: string }>(ctx, email, `/offboarding-cases?employeeId=${employeeId}`);
  const found = cases[0];
  if (!found) return false;
  const detail = await ctx.api.call<OffboardingCaseView & { case?: OffboardingCaseView }>(
    email,
    'GET',
    `/offboarding-cases/${found.id}`,
  );
  const rec = detail.case ?? detail;
  if (isOffboardingClosed(rec, detail.closed)) return false;
  if (rec.state !== 'LEFT') {
    await ctx.api.call(ctx.superAdminEmail, 'POST', `/offboarding-cases/${found.id}/mark-left`, {});
  }
  if (!rec.accountLock?.recordedAt) {
    await submitOffboardingLock(ctx, email, found.id, 'account-lock', {
      type: 'ACCOUNT_LOCK_EVIDENCE',
      key: `${employeeCode}-acc`,
      title: 'Xác nhận khóa tài khoản công ty (1a)',
      detail: 'Đã đặt lại mật khẩu và đăng xuất mọi phiên đăng nhập.',
      note: `${ctx.fixture.marker}-QD-${employeeCode}: đã khóa tài khoản công ty (mục 1a).`,
    });
  }
  await submitOffboardingLock(ctx, email, found.id, 'mailbox-lock', {
    type: 'MAILBOX_LOCK_EVIDENCE',
    key: `${employeeCode}-mbx`,
    title: 'Xác nhận khóa hộp thư vĩnh viễn (1b)',
    detail: 'Đã khóa hộp thư công ty vĩnh viễn, hồ sơ nghỉ việc đủ điều kiện đóng.',
    note: `${ctx.fixture.marker}-QD-${employeeCode}: đã khóa hộp thư vĩnh viễn (mục 1b).`,
  });
  return true;
}

const eventLabel = (event: DemoPersonnelEvent): string =>
  event.kind === 'TRANSFER' ? `TRANSFER ${event.employee} → ${event.toDepartment}` : `${event.kind} ${event.employee}`;

const shouldCloseOffboarding = (event: DemoPersonnelEvent): boolean =>
  event.kind === 'OFFBOARDING' && Boolean(event.closeAfterBlock);

async function record(ctx: DemoRunContext, event: DemoPersonnelEvent): Promise<Result> {
  const label = eventLabel(event);
  const employeeId = ctx.ids.employees.get(event.employee);
  if (!employeeId) return { status: 'conflict', label: `${label}: chưa có nhân viên` };
  const withNotice = event.kind === 'OFFBOARDING' && event.lastDayInWorkingDays !== undefined;
  const spec = eventSpec(ctx, event, employeeId, withNotice ? await nonWorkingDatesAhead(ctx) : new Set());
  if (await exists(ctx, spec.list, employeeId)) {
    if (
      shouldCloseOffboarding(event) &&
      ctx.mode === 'apply' &&
      (await closeBlockedOffboarding(ctx, event.employee, employeeId))
    ) {
      return { status: 'done', label: `${label} (đã đóng)` };
    }
    return { status: 'present', label };
  }
  if (ctx.mode === 'plan') return { status: 'planned', label };
  await ctx.api.call(ctx.superAdminEmail, 'POST', spec.write, spec.body);
  if (shouldCloseOffboarding(event)) await closeBlockedOffboarding(ctx, event.employee, employeeId);

  return { status: 'done', label };
}

/**
 * The events of the people, recorded by the Super Admin after the baseline and the requests (the baseline refuses a person who is no longer
 * working, and a request is sent by a person who still works): a long leave, a departure that blocks access today, the departure of an IT
 * Admin with a last working day ahead, and a transfer that takes effect tomorrow.
 */
async function personnel(ctx: DemoRunContext): Promise<StepOutcome> {
  const results: Result[] = [];
  for (const event of ctx.fixture.personnel) results.push(await record(ctx, event));

  return summarize(results);
}

export const PERSONNEL_STEPS: readonly DemoStep[] = [
  {
    key: 'personnel.events',
    title: 'Nghỉ dài, nghỉ việc (chặn ngay; IT Admin có ngày cuối) và điều chuyển (Super Admin, có căn cứ)',
    needs: ['catalog.baseline-close', 'org.accounts', 'org.it-admins'],
    run: personnel,
  },
];

interface TransferDetailView {
  id: string;
  phase: string;
  oldRights: Array<{
    assignmentId: string;
    state: 'HELD' | 'REVOKING' | 'ENDED';
    revocation: { taskId: string; status: string } | null;
  }>;
}

async function completeTransferTasks(
  ctx: DemoRunContext,
  email: string,
  employeeCode: string,
  transferId: string,
): Promise<void> {
  const detail = await ctx.api.call<TransferDetailView>(email, 'GET', `/department-transfers/${transferId}`);
  for (const right of detail.oldRights) {
    if (!right.revocation || right.revocation.status === 'COMPLETED') continue;
    if (right.revocation.status === 'QUEUED') {
      await ctx.api.call(email, 'POST', `/provisioning-tasks/${right.revocation.taskId}/claim`);
    }
    const documentId = await uploadEvidence(ctx, email, 'PROVISIONING_EVIDENCE', {
      key: `${employeeCode}-${right.revocation.taskId.slice(0, 8)}`,
      title: 'Xác nhận thu hồi quyền sau điều chuyển',
      detail: 'Đã gỡ tài khoản khỏi workspace sau điều chuyển phòng ban.',
    });
    await ctx.api.call(email, 'POST', `/provisioning-tasks/${right.revocation.taskId}/revocation-completion`, {
      evidenceDocumentIds: [documentId],
      completion: 'ACCOUNT_REMOVED',
      evidence: `${ctx.fixture.marker}-TR-${employeeCode}: Đã gỡ tài khoản khỏi workspace sau điều chuyển.`,
    });
  }
}

const needsTransferOpen = (detail: TransferDetailView): boolean =>
  detail.oldRights.some((right) => right.state === 'HELD' && right.revocation === null);

const hasOpenTransferTask = (detail: TransferDetailView): boolean =>
  detail.oldRights.some(
    (right) =>
      right.revocation !== null && (right.revocation.status === 'QUEUED' || right.revocation.status === 'IN_PROGRESS'),
  );

function transferRevocationWork(
  detail: TransferDetailView,
  closeAfterRevoke: boolean,
): { needsOpen: boolean; needsWork: boolean } {
  if (detail.phase === 'CLOSED') return { needsOpen: false, needsWork: false };
  const needsOpen = needsTransferOpen(detail);
  const needsClose = closeAfterRevoke && (needsOpen || hasOpenTransferTask(detail));

  return { needsOpen, needsWork: needsOpen || needsClose };
}

async function handleOneTransferRevocation(
  ctx: DemoRunContext,
  event: Extract<DemoPersonnelEvent, { kind: 'TRANSFER' }>,
): Promise<Result> {
  const label = eventLabel(event);
  const employeeId = ctx.ids.employees.get(event.employee);
  const admin = ctx.fixture.departments.find((candidate) => candidate.code === event.toDepartment)?.itAdmin;
  if (!employeeId || !admin) return { status: 'conflict', label: `${label}: thiếu nhân viên hoặc IT Admin phòng mới` };
  const email = await as(ctx, admin);
  const transfer = (await listAll<{ id: string }>(ctx, email, `/department-transfers?employeeId=${employeeId}`))[0];
  if (!transfer) return { status: 'conflict', label: `${label}: chưa có điều chuyển` };
  const detail = await ctx.api.call<TransferDetailView>(email, 'GET', `/department-transfers/${transfer.id}`);
  const { needsOpen, needsWork } = transferRevocationWork(detail, Boolean(event.closeAfterRevoke));
  if (!needsWork) return { status: 'present', label };
  if (ctx.mode === 'plan') return { status: 'planned', label };
  if (needsOpen) await ctx.api.call(email, 'POST', `/department-transfers/${transfer.id}/revocations`);
  if (event.closeAfterRevoke) await completeTransferTasks(ctx, email, event.employee, transfer.id);

  return {
    status: 'done',
    label: event.closeAfterRevoke ? `${label} (đã thu hồi & đóng)` : `${label} (đã mở thu hồi)`,
  };
}

/**
 * Opens transfer revocation tasks (due D0) for effective-today transfers whose holder has >= 1 personal seat
 * (`NV-ITO1`, `NV-ENG8`, `NV-ENG9`), and completes them for `closeAfterRevoke` (`NV-ENG9`) so the transfer closes.
 * Transfers with 0 seats (`NV-ITO2`) are intentionally skipped and auto-close on the first API sweep (SPEC §14.4).
 */
export async function openTransferRevocations(ctx: DemoRunContext): Promise<StepOutcome> {
  const seatHolders = new Set(ctx.fixture.seats.map((seat) => seat.holder));
  const targets = ctx.fixture.personnel.filter(
    (event): event is Extract<DemoPersonnelEvent, { kind: 'TRANSFER' }> =>
      event.kind === 'TRANSFER' && event.effectiveInDays === 0 && seatHolders.has(event.employee),
  );
  const results: Result[] = [];
  for (const event of targets) results.push(await handleOneTransferRevocation(ctx, event));

  return summarize(results);
}

export const TRANSFER_REVOCATION_STEPS: readonly DemoStep[] = [
  {
    key: 'personnel.transfer-revocations',
    title: 'Điều chuyển hiệu lực hôm nay: mở tác vụ thu hồi (hạn D0) và hoàn tất ca đóng',
    needs: ['personnel.events'],
    run: openTransferRevocations,
  },
];

/** DEV7 sends R57 first; the departure then blocks access without preventing a rerun from reading R57 as the head. */
export const ABRUPT_DEPARTURE_STEPS: readonly DemoStep[] = [
  {
    key: 'personnel.abrupt-departure',
    title: 'Nghỉ đột ngột: người bị chặn ngay sau khi gửi các Request của mình',
    needs: ['personnel.events'],
    run: async (ctx) => {
      const result = await record(ctx, ctx.fixture.abruptDeparture);
      return { status: result.status, detail: result.label };
    },
  },
];

/**
 * The IT Admin of the department of the person who leaves suddenly takes the rights away (item 1a and the revocations of BM-08): the lock of the
 * company account is recorded with the revocations, and a task of the queue is made for each seat the person still holds, the K1 seat included
 * (its checklist is the IT Admin's to complete). Only the dataset that names a sudden departure with seats to take away (v5) runs it.
 */
async function openAbruptRevocations(ctx: DemoRunContext): Promise<StepOutcome> {
  const event = ctx.fixture.abruptDeparture;
  const employeeId = ctx.ids.employees.get(event.employee);
  const department = ctx.fixture.people.find((person) => person.code === event.employee)?.department;
  const admin = ctx.fixture.departments.find((candidate) => candidate.code === department)?.itAdmin;
  if (!employeeId || !admin)
    return { status: 'conflict', detail: `${event.employee}: không có hồ sơ hoặc IT Admin phụ trách` };
  const email = await as(ctx, admin);
  const cases = await listAll<{ id: string }>(ctx, email, `/offboarding-cases?employeeId=${employeeId}`);
  if (!cases[0]) return { status: 'conflict', detail: `${event.employee}: chưa có hồ sơ nghỉ việc` };
  const rights = await listAll<{ revocation: { taskId: string } | null }>(
    ctx,
    email,
    `/offboarding-cases/${cases[0].id}/rights`,
  );
  const open = rights.filter((right) => right.revocation !== null).length;
  if (open > 0) return { status: 'present', detail: `${open} tác vụ thu hồi đã mở` };
  if (ctx.mode === 'plan') return { status: 'planned', detail: 'ghi khóa tài khoản và mở thu hồi' };
  const documentId = await uploadEvidence(ctx, email, 'ACCOUNT_LOCK_EVIDENCE', {
    key: event.employee,
    title: 'Xác nhận khóa tài khoản',
    detail: 'Đã đặt lại mật khẩu và đăng xuất mọi phiên.',
  });
  await ctx.api.call(email, 'POST', `/offboarding-cases/${cases[0].id}/revocations`, {
    note: `${ctx.fixture.marker}-QD-${event.employee}: nghỉ đột ngột, thu hồi mọi quyền đang giữ.`,
    accountLock: {
      evidenceDocumentIds: [documentId],
      note: 'Đã đặt lại mật khẩu hộp thư và đăng xuất mọi phiên của người nghỉ việc.',
    },
  });

  return { status: 'done', detail: `${rights.length} quyền được mở thu hồi` };
}

export const ABRUPT_REVOCATION_STEPS: readonly DemoStep[] = [
  {
    key: 'personnel.abrupt-revocations',
    title: 'Nghỉ đột ngột: IT Admin ghi khóa tài khoản và mở thu hồi mọi quyền đang giữ (BM-08, 1a)',
    needs: ['personnel.abrupt-departure'],
    run: openAbruptRevocations,
  },
];
