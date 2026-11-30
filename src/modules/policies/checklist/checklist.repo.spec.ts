import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { JsonColumnShapeError } from '../../../infrastructure/database/json-column.errors';
import { ChecklistRepo } from './checklist.repo';

const answer = { itemCode: '1.2-08', answer: 'YES', check: 'PERSON', systemResult: 'FAIL', confirmedNote: null };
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
