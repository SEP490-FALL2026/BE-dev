import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { JsonColumnShapeError } from '../../../infrastructure/database/json-column.errors';
import { ChecklistRepo } from './checklist.repo';

const answer = { itemCode: '1.2-08', answer: 'YES', check: 'PERSON', systemResult: 'FAIL', confirmedNote: null };

describe('batched year-start checklist confirmations', () => {
  it('reads both approval steps for every selected request in one query', async () => {
    const rows = [
      { subjectId: 'need', lineEmployeeId: null, stepCode: '1.2', decision: 'APPROVE', answers: [answer] },
      { subjectId: 'need', lineEmployeeId: null, stepCode: '1.7', decision: 'APPROVE', answers: [] },
      {
        subjectId: 'spend',
        lineEmployeeId: null,
        stepCode: '1.7',
        decision: 'APPROVE',
        answers: [{ ...answer, itemCode: '1.7-08' }],
      },
    ];
    const f = setup(rows);
    await expect(f.repo.confirmedCrossCheckRequests(['need', 'spend'])).resolves.toEqual(new Set(['need', 'spend']));
    expect(f.findMany).toHaveBeenCalledTimes(1);
    expect(f.findMany.mock.calls[0][0]).toMatchObject({
      where: { stepCode: { in: ['1.2', '1.7'] }, subjectId: { in: ['need', 'spend'] } },
      orderBy: [{ decidedAt: 'desc' }, { id: 'desc' }],
      distinct: ['subjectId', 'lineEmployeeId', 'stepCode'],
    });
    expect(f.findMany.mock.calls[0][0].where).not.toHaveProperty('decision');
  });
  it('does not ask for the rejected beneficiary when only B has an approved line', async () => {
    const rows = [
      { subjectId: 'group', lineEmployeeId: 'A', stepCode: '1.2', decision: 'APPROVE', answers: [answer] },
      { subjectId: 'group', lineEmployeeId: 'A', stepCode: '1.7', decision: 'REJECT', answers: [] },
      {
        subjectId: 'group',
        lineEmployeeId: 'B',
        stepCode: '1.2',
        decision: 'APPROVE',
        answers: [{ ...answer, systemResult: 'PASS' }],
      },
      { subjectId: 'group', lineEmployeeId: 'B', stepCode: '1.7', decision: 'APPROVE', answers: [] },
    ];
    const f = setup(rows);
    await expect(f.repo.confirmedCrossCheckRequests(['group'])).resolves.toEqual(new Set());
  });
  it('does not query for an empty selection', async () => {
    const f = setup([]);
    await expect(f.repo.confirmedCrossCheckRequests([])).resolves.toEqual(new Set());
    expect(f.findMany).not.toHaveBeenCalled();
  });
  it('fails rather than silently losing a malformed stored confirmation', async () => {
    const rows = [{ subjectId: 'request', lineEmployeeId: null, stepCode: '1.7', decision: 'APPROVE', answers: null }];
    await expect(setup(rows).repo.confirmedCrossCheckRequests(['request'])).rejects.toThrow(JsonColumnShapeError);
  });
});
const setup = (rows: { answers: unknown }[]) => {
  const findMany = jest
    .fn<Promise<{ answers: unknown }[]>, [Prisma.DecisionChecklistFindManyArgs]>()
    .mockResolvedValue(rows);
  const db = { decisionChecklist: { findMany } } as unknown as PrismaService;
  return { repo: new ChecklistRepo(db), findMany };
};

describe('ChecklistRepo.hasConfirmedCrossCheck', () => {
  it('recognizes a confirmation with a null note in the latest need APPROVE', async () => {
    const { repo, findMany } = setup([{ answers: [answer] }]);
    await expect(repo.hasConfirmedCrossCheck('request', {})).resolves.toBe(true);
    expect(findMany).toHaveBeenCalledWith({
      where: { subjectKind: 'ACCESS_REQUEST', subjectId: 'request', stepCode: '1.2', decision: 'APPROVE' },
      orderBy: [{ decidedAt: 'desc' }, { id: 'desc' }],
      distinct: ['lineEmployeeId'],
      select: { answers: true },
    });
  });

  it.each(
    [
      [],
      [{ answers: [{ itemCode: '1.2-04', answer: 'YES', check: 'PERSON' }] }],
      [{ answers: [{ itemCode: '1.2-08', answer: 'YES', check: 'PERSON', systemResult: 'FAIL' }] }],
      [{ answers: [{ ...answer, systemResult: 'PASS' }] }],
      [{ answers: [{ ...answer, answer: 'NO' }] }],
      [{ answers: [{ ...answer, check: 'SYSTEM' }] }],
      [{ answers: [{ ...answer, itemCode: '1.7-08' }] }],
    ].map((rows) => ({ rows })),
  )('returns false for latest rows without a confirmed need mismatch (%#)', async ({ rows }) => {
    await expect(setup(rows).repo.hasConfirmedCrossCheck('request', {})).resolves.toBe(false);
  });

  it('reads only selected group lines using the caller transaction', async () => {
    const { repo, findMany: outside } = setup([]);
    const findMany = jest
      .fn<Promise<{ answers: unknown }[]>, [Prisma.DecisionChecklistFindManyArgs]>()
      .mockResolvedValue([{ answers: [answer] }]);
    await expect(
      repo.hasConfirmedCrossCheck('request', { lineEmployeeIds: ['approved'] }, {
        decisionChecklist: { findMany },
      } as unknown as DbTx),
    ).resolves.toBe(true);
    expect(findMany.mock.calls[0][0].where).toEqual({
      subjectKind: 'ACCESS_REQUEST',
      subjectId: 'request',
      stepCode: '1.2',
      decision: 'APPROVE',
      lineEmployeeId: { in: ['approved'] },
    });
    expect(outside).not.toHaveBeenCalled();
  });

  it('never uses other group lines when none are approved', async () => {
    const { repo, findMany } = setup([{ answers: [answer] }]);
    await expect(repo.hasConfirmedCrossCheck('request', { lineEmployeeIds: [] })).resolves.toBe(false);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('does not turn corrupt stored answers into an absent flag', async () => {
    await expect(setup([{ answers: null }]).repo.hasConfirmedCrossCheck('request', {})).rejects.toThrow(
      JsonColumnShapeError,
    );
  });
});
import type { Prisma } from '../../../generated/prisma/client';
