import { HttpStatus } from '@nestjs/common';
import { ApiException } from '../../../../infrastructure/http/errors/api.exception';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { EmployeeNotStartedError } from '../../../organization/public/organization.errors';
import { unplacedWorkKey } from '../../../organization/public/organization.types';
import { DepartureClosureService } from '../../departure-closure/departure-closure.service';
import { OffboardingCancelWriter } from '../change/offboarding-cancel-writer.service';
import type { OffboardingAuditService } from '../offboarding-audit.service';
import { OffboardingFrame } from '../offboarding-frame.service';
import { OffboardingLeftService } from '../offboarding-left.service';
import { MailboxLockService } from '../../departure-closure/mailbox-lock.service';
import { OffboardingRefusedError } from '../offboarding.errors';
import { toOffboardingApiException } from '../offboarding.http-errors';
import type { OffboardingRepo } from '../offboarding.repo';
import type { OffboardingRecord } from '../offboarding.types';

const actorOf = (
  employeeId: string,
  roles: AuthenticatedPrincipal['roles'] = ['IT_ADMIN'],
): AuthenticatedPrincipal => ({
  subject: `app-${employeeId}`,
  appUserId: `app-${employeeId}`,
  sessionId: 'sess-1',
  employeeId,
  directRoles: roles,
  roles,
});

const CASE: OffboardingRecord = {
  id: 'case-1',
  organizationId: 'org-1',
  employeeId: 'emp-leaver',
  departmentId: 'dep-1',
  state: 'LEFT',
  accessBlockMode: 'WITH_LAST_DAY',
  priorWorkState: 'WORKING',
  lastWorkingDay: '2026-10-20',
  departureEffectiveOn: '2026-10-21',
  handoverDueOn: '2026-10-19',
  grounds: { type: null, reference: 'Decision', issuer: null, issuedOn: null },
  headHandover: null,
  placementClosedId: null,
  cancelledPlacementId: null,
  cancelledPlacementDepartmentId: null,
  cancelledPlacementFrom: null,
  recordedByAppUserId: 'app-sa',
  recordedByTicketId: null,
  recordedAt: new Date('2026-10-20T00:00:00Z'),
  leftOn: '2026-10-20',
  leftAt: new Date('2026-10-20T00:00:00Z'),
  leftByAppUserId: 'app-sa',
  cancelledAt: null,
  cancelledByAppUserId: null,
  cancelledByTicketId: null,
  cancelReason: null,
  accountLockAt: null,
  accountLockByAppUserId: null,
  accountLockNote: null,
  revocationDueOn: '2026-10-23',
  mailboxLockAt: null,
  mailboxLockByAppUserId: null,
  mailboxLockNote: null,
  closedAt: null,
  closedByAppUserId: null,
};

function frameHarness(options: {
  held?: OffboardingRecord;
  readScope?: string[];
  acting?: { actors: string[]; substitute: string | null } | undefined;
  unplacedDesignee?: string | null;
  notStartedIds?: string[];
}) {
  const held = options.held ?? CASE;
  const tx = { tag: 'tx' };
  const runner = { run: jest.fn((work: (t: unknown) => Promise<unknown>) => work(tx)) };
  const organization = { lockEmployeeForUpdate: jest.fn() };
  const organizationReads = {
    businessToday: jest.fn().mockResolvedValue('2026-10-21'),
    getOrganization: jest.fn().mockResolvedValue({ timeZone: 'UTC' }),
    lockEmployeeForShare: jest.fn(),
    notStartedAmong: jest.fn().mockResolvedValue(new Set(options.notStartedIds ?? [])),
    getItAdminScope: jest.fn().mockResolvedValue(options.readScope ?? ['dep-1']),
    itAdminsActingFor: jest
      .fn()
      .mockResolvedValue(options.acting ? new Map([[held.departmentId, options.acting]]) : new Map()),
    itAdminsActingForUnplacedWork: jest
      .fn()
      .mockResolvedValue(
        options.unplacedDesignee !== undefined
          ? new Map([[unplacedWorkKey('OFFBOARDING_CASE', held.id), options.unplacedDesignee]])
          : new Map(),
      ),
  };
  const history = { lockDepartments: jest.fn() };
  const guard = { requireWriter: jest.fn(), requireOperatorSubject: jest.fn() };
  const repo = { find: jest.fn().mockResolvedValue(held), lock: jest.fn().mockResolvedValue(held) };
  const identity = { findUsableItAdminEmployeeIds: jest.fn().mockResolvedValue(new Set(['emp-it'])) };
  const catalog = { attachEvidence: jest.fn() };

  const frame = new OffboardingFrame(
    runner as never,
    organization as never,
    organizationReads as never,
    history as never,
    guard as never,
    repo as never,
    identity as never,
    catalog as never,
  );

  return { frame, guard, organizationReads, catalog };
}

describe('OffboardingFrame.runTechnical (acting IT Admin & read scope)', () => {
  it('throws NOT_FOUND when department is outside read scope', async () => {
    const { frame } = frameHarness({ readScope: ['dep-other'] });

    await expect(frame.runTechnical(actorOf('emp-it'), 'case-1', {}, jest.fn())).rejects.toMatchObject<
      Partial<OffboardingRefusedError>
    >({ code: 'NOT_FOUND' });
  });

  it('throws NOT_IN_CHARGE when department is in read scope without acting (common queue)', async () => {
    const { frame } = frameHarness({
      readScope: ['dep-1'],
      acting: { actors: [], substitute: null },
    });

    await expect(frame.runTechnical(actorOf('emp-it'), 'case-1', {}, jest.fn())).rejects.toMatchObject<
      Partial<OffboardingRefusedError>
    >({ code: 'NOT_IN_CHARGE' });
  });

  it('throws NOT_IN_CHARGE when the leaver acts on their own case', async () => {
    const { frame } = frameHarness({
      readScope: ['dep-1'],
      acting: { actors: ['emp-leaver', 'emp-sub'], substitute: 'emp-sub' },
    });

    await expect(frame.runTechnical(actorOf('emp-leaver'), 'case-1', {}, jest.fn())).rejects.toMatchObject<
      Partial<OffboardingRefusedError>
    >({ code: 'NOT_IN_CHARGE' });
  });

  it('throws NOT_IN_CHARGE when case departmentId is null and no designation exists', async () => {
    const { frame } = frameHarness({
      held: { ...CASE, departmentId: null },
      readScope: [],
    });

    await expect(frame.runTechnical(actorOf('emp-it'), 'case-1', {}, jest.fn())).rejects.toMatchObject<
      Partial<OffboardingRefusedError>
    >({ code: 'NOT_IN_CHARGE' });
  });

  it('allows designated IT Admin on an unplaced case with bySubstitute: true and refuses others', async () => {
    const { frame } = frameHarness({
      held: { ...CASE, departmentId: null },
      readScope: [],
      unplacedDesignee: 'emp-des',
    });
    const apply = jest.fn().mockResolvedValue('ok');

    await expect(frame.runTechnical(actorOf('emp-des'), 'case-1', {}, apply)).resolves.toBe('ok');
    expect(apply).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ bySubstitute: true }));

    await expect(frame.runTechnical(actorOf('emp-other'), 'case-1', {}, jest.fn())).rejects.toMatchObject<
      Partial<OffboardingRefusedError>
    >({ code: 'NOT_IN_CHARGE' });
  });

  it('allows usable in-charge IT Admin with bySubstitute: false', async () => {
    const { frame } = frameHarness({
      readScope: ['dep-1'],
      acting: { actors: ['emp-it'], substitute: null },
    });
    const apply = jest.fn().mockResolvedValue('ok');

    await expect(frame.runTechnical(actorOf('emp-it'), 'case-1', {}, apply)).resolves.toBe('ok');
    expect(apply).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ bySubstitute: false }));
  });

  it('allows appointed substitute IT Admin with bySubstitute: true', async () => {
    const { frame } = frameHarness({
      readScope: ['dep-1'],
      acting: { actors: ['emp-sub'], substitute: 'emp-sub' },
    });
    const apply = jest.fn().mockResolvedValue('ok');

    await expect(frame.runTechnical(actorOf('emp-sub'), 'case-1', {}, apply)).resolves.toBe('ok');
    expect(apply).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ bySubstitute: true }));
  });

  it('rejects technical actions on a future-placed leaver with EmployeeNotStartedError (409 EMPLOYEE.NOT_STARTED)', async () => {
    const { frame } = frameHarness({
      held: { ...CASE, departmentId: null, employeeId: 'emp-future' },
      readScope: [],
      notStartedIds: ['emp-future'],
    });
    const apply = jest.fn();

    const err = await frame.runTechnical(actorOf('emp-it'), 'case-1', {}, apply).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(EmployeeNotStartedError);
    expect(apply).not.toHaveBeenCalled();
    const mapped = toOffboardingApiException(err) as ApiException;
    expect(mapped.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(mapped.getResponse()).toMatchObject({ code: 'EMPLOYEE.NOT_STARTED' });
  });

  it('passes locked held record to runEvent afterLocks', async () => {
    const { frame, guard } = frameHarness({});
    const apply = jest.fn().mockResolvedValue('ok');

    await frame.runEvent({ kind: 'USER', principal: actorOf('emp-sa', ['SUPER_ADMIN']) }, 'case-1', {}, apply);
    expect(guard.requireOperatorSubject).toHaveBeenCalledWith(expect.anything(), expect.anything(), CASE.employeeId);
  });
});

describe('OffboardingLeftService.recordAccountLock (bySubstitute audit)', () => {
  it('records bySubstitute: true in audit after when frame passes bySubstitute: true', async () => {
    const tx = { tag: 'tx' };
    const { frame, catalog } = frameHarness({ acting: { actors: ['emp-sub'], substitute: 'emp-sub' } });
    const recordAccountLock = jest.fn().mockResolvedValue(true);
    const repo = {
      recordAccountLock,
      insertChange: jest.fn(),
      find: jest.fn().mockResolvedValue(CASE),
    } as unknown as OffboardingRepo;
    const changed = jest.fn();
    const audit = { changed } as unknown as OffboardingAuditService;
    const identity = {
      findDepartureBlock: jest.fn().mockResolvedValue({ sourceCaseId: CASE.id, blockedFrom: '2026-10-20' }),
    };

    const service = new OffboardingLeftService(
      frame,
      repo,
      {} as never,
      identity as never,
      audit,
      {} as never,
      {} as never,
    );

    await expect(
      service.recordAccountLock(actorOf('emp-sub'), 'case-1', { note: 'Locked by sub' }),
    ).rejects.toMatchObject({
      code: 'EVIDENCE_FILE_REQUIRED',
      field: 'evidenceDocumentIds',
      purpose: 'ACCOUNT_LOCK_EVIDENCE',
    });
    expect(changed).not.toHaveBeenCalled();

    await service.recordAccountLock(actorOf('emp-sub'), 'case-1', { evidenceDocumentIds: ['proof'] });
    expect(recordAccountLock).toHaveBeenCalledWith(tx, CASE.id, { appUserId: 'app-emp-sub', note: null });
    expect(catalog.attachEvidence).toHaveBeenCalledWith(tx, actorOf('emp-sub'), {
      owner: { kind: 'OFFBOARDING_CASE', id: CASE.id },
      purpose: 'ACCOUNT_LOCK_EVIDENCE',
      documentIds: ['proof'],
    });

    expect(changed).toHaveBeenCalledWith(
      tx,
      expect.anything(),
      CASE,
      'OFFBOARDING_CASE.ACCOUNT_LOCK_RECORDED',
      null,
      expect.objectContaining({ employeeId: CASE.employeeId, urgent: false, bySubstitute: true }),
    );
  });
});

describe('Offboarding closure & cancellation close unplaced designations', () => {
  it.each([false, true])(
    'requires a file only for the first manual mailbox lock (already recorded: %s)',
    async (recorded) => {
      const at = new Date('2026-10-20T10:00:00Z');
      const held = { ...CASE, accountLockAt: at, mailboxLockAt: recorded ? at : null };
      const { frame, catalog } = frameHarness({ held, acting: { actors: ['emp-it'], substitute: null } });
      const recordMailboxLock = jest.fn().mockResolvedValue(true);
      const service = new MailboxLockService(
        frame,
        { find: jest.fn().mockResolvedValue(held), insertChange: jest.fn() } as never,
        { recordMailboxLock } as never,
        {
          findDepartureBlock: jest.fn().mockResolvedValue({ sourceCaseId: CASE.id, blockedFrom: '2026-10-20' }),
        } as never,
        { countPersonalSeatsOfKindWithoutCompletedTask: jest.fn().mockResolvedValue(0) } as never,
        { changed: jest.fn() } as never,
        { closeIfDue: jest.fn() } as never,
        {} as never,
      );
      const result = service.record(actorOf('emp-it'), CASE.id, {});
      if (recorded) await expect(result).resolves.toEqual(held);
      else
        await expect(result).rejects.toMatchObject({
          code: 'EVIDENCE_FILE_REQUIRED',
          purpose: 'MAILBOX_LOCK_EVIDENCE',
        });
      expect(catalog.attachEvidence).not.toHaveBeenCalled();
      expect(recordMailboxLock).not.toHaveBeenCalled();
    },
  );

  it('DepartureClosureService.closeIfDue closes active OFFBOARDING_CASE unplaced designations', async () => {
    const tx = { tag: 'tx' } as never;
    const endUnplacedWorkDesignations = jest.fn().mockResolvedValue(1);
    const service = new DepartureClosureService(
      {} as never,
      { endUnplacedWorkDesignations } as never,
      { businessToday: jest.fn().mockResolvedValue('2026-10-21') } as never,
      { countPersonalSeatsWithoutCompletedTaskOf: jest.fn().mockResolvedValue(new Map()) } as never,
      { insertChange: jest.fn() } as never,
      { closeBySystem: jest.fn().mockResolvedValue(true) } as never,
      { systemChanged: jest.fn() } as never,
    );
    const now = new Date('2026-10-21T10:00:00Z');
    const closable: OffboardingRecord = {
      ...CASE,
      accountLockAt: new Date('2026-10-20T10:00:00Z'),
      mailboxLockAt: new Date('2026-10-20T11:00:00Z'),
    };

    const closed = await service.closeIfDue(tx, closable, now);

    expect(closed).toBe(true);
    expect(endUnplacedWorkDesignations).toHaveBeenCalledWith(tx, {
      workKind: 'OFFBOARDING_CASE',
      workId: CASE.id,
      endedByAppUserId: null,
      endedAt: now,
    });
  });

  it('OffboardingCancelWriter.cancel closes active OFFBOARDING_CASE unplaced designations', async () => {
    const tx = { tag: 'tx' } as never;
    const endUnplacedDesignations = jest.fn().mockResolvedValue(1);
    const cancelledRecord: OffboardingRecord = { ...CASE, state: 'CANCELLED', departmentId: null };
    const writer = new OffboardingCancelWriter(
      { cancel: jest.fn().mockResolvedValue(cancelledRecord), insertChange: jest.fn() } as never,
      { setEmployeeWorkState: jest.fn() } as never,
      {
        undo: jest.fn(),
        restoreFirstPlacement: jest.fn().mockResolvedValue(undefined),
        endUnplacedDesignations,
      } as never,
      { resumeAfterCancelledDeparture: jest.fn() } as never,
      { changed: jest.fn() } as never,
      { onCancelled: jest.fn() } as never,
      { departureChanged: jest.fn() } as never,
      {
        settleBlock: jest.fn().mockResolvedValue({
          inForce: false,
          block: 'NONE',
          withdrawn: { cancelled: 0, itAdminToClose: 0, continues: 0, alreadyDone: 0 },
        }),
      } as never,
    );

    await writer.cancel(
      tx,
      { kind: 'USER', principal: actorOf('emp-sa', ['SUPER_ADMIN']) },
      { ...CASE, state: 'HANDING_OVER', departmentId: null },
      { reason: 'Retained', today: '2026-10-20' },
    );

    expect(endUnplacedDesignations).toHaveBeenCalledWith(tx, CASE.id, 'app-emp-sa');
  });
});
