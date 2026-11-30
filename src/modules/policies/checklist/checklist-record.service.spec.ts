import type { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { ChecklistDecision, ChecklistVerdict } from '../public/policy-checklist.types';
import { ChecklistRecordService } from './checklist-record.service';
import { ChecklistRepo } from './checklist.repo';

const verdict: ChecklistVerdict = {
  policyVersionId: 'version',
  versionNumber: 2,
  stepCode: '1.2',
  hasNo: false,
  noItems: [],
  answers: [{ itemCode: '1.2-08', answer: 'YES', check: 'PERSON', crossCheck: 'SAME_GROUP_HELD' }],
};

const result = (subjectId: string, lineEmployeeId: string | null, systemResult: 'PASS' | 'FAIL' | 'NOT_CHECKED') => ({
  subjectId,
  lineEmployeeId,
  questionCode: '1.2-08',
  systemResult,
  confirmedNote: null,
});

describe('ChecklistRecordService with real repository and JSON codec', () => {
  const setup = () => {
    const createMany = jest
      .fn<Promise<{ count: number }>, [{ data: Prisma.DecisionChecklistCreateManyInput[] }]>()
      .mockResolvedValue({ count: 3 });
    const tx = { decisionChecklist: { createMany } } as unknown as DbTx;
    const service = new ChecklistRecordService(new ChecklistRepo({} as PrismaService));
    const input = {
      organizationId: 'organization',
      verdict,
      decision: 'APPROVE' as ChecklistDecision,
      decidedByEmployeeId: 'decider',
      decidedAt: new Date('2026-11-30T00:00:00Z'),
      subjects: [
        { kind: 'ACCESS_REQUEST' as const, id: 'request', lineEmployeeId: 'a' },
        { kind: 'ACCESS_REQUEST' as const, id: 'request', lineEmployeeId: 'b' },
        { kind: 'ACCESS_REQUEST' as const, id: 'other' },
      ],
    };
    return { service, tx, input, createMany };
  };

  it('writes the result of each subject and line, never internal crossCheck metadata', async () => {
    const { service, tx, input, createMany } = setup();
    await service.record(tx, input, [
      result('request', 'a', 'FAIL'),
      result('request', 'b', 'PASS'),
      result('other', null, 'NOT_CHECKED'),
    ]);
    expect(createMany.mock.calls[0][0].data).toEqual([
      expect.objectContaining({
        subjectId: 'request',
        lineEmployeeId: 'a',
        answers: [{ itemCode: '1.2-08', answer: 'YES', check: 'PERSON', systemResult: 'FAIL', confirmedNote: null }],
      }),
      expect.objectContaining({
        subjectId: 'request',
        lineEmployeeId: 'b',
        answers: [{ itemCode: '1.2-08', answer: 'YES', check: 'PERSON', systemResult: 'PASS', confirmedNote: null }],
      }),
      expect.objectContaining({
        subjectId: 'other',
        lineEmployeeId: null,
        answers: [
          { itemCode: '1.2-08', answer: 'YES', check: 'PERSON', systemResult: 'NOT_CHECKED', confirmedNote: null },
        ],
      }),
    ]);
  });

  it.each(['REJECT', 'RETURN', 'CONFIRM'] as const)('does not keep cross-check results on %s', async (decision) => {
    const { service, tx, input, createMany } = setup();
    await service.record(tx, { ...input, decision }, [result('request', 'a', 'FAIL')]);
    expect(createMany.mock.calls[0][0].data[0].answers).toEqual([
      { itemCode: '1.2-08', answer: 'YES', check: 'PERSON' },
    ]);
  });

  it('uses the decision of the line and ignores unmatched question results', async () => {
    const { service, tx, input, createMany } = setup();
    await service.record(
      tx,
      {
        ...input,
        subjects: [{ ...input.subjects[0], decision: 'REJECT' }, input.subjects[1]],
      },
      [result('request', 'a', 'FAIL'), { ...result('request', 'b', 'FAIL'), questionCode: '1.2-09' }],
    );
    expect(createMany.mock.calls[0][0].data.map((row: { answers: unknown }) => row.answers)).toEqual([
      [{ itemCode: '1.2-08', answer: 'YES', check: 'PERSON' }],
      [{ itemCode: '1.2-08', answer: 'YES', check: 'PERSON' }],
    ]);
  });

  it('keeps old records unchanged without results and writes nothing for no subjects', async () => {
    const { service, tx, input, createMany } = setup();
    await service.record(tx, {
      ...input,
      verdict: { ...verdict, answers: [{ itemCode: '1.2-04', answer: 'YES', check: 'PERSON' }] },
    });
    expect(createMany.mock.calls[0][0].data[0].answers).toEqual([
      { itemCode: '1.2-04', answer: 'YES', check: 'PERSON' },
    ]);
    createMany.mockClear();
    await service.record(tx, { ...input, subjects: [] });
    expect(createMany).not.toHaveBeenCalled();
  });
});
import type { Prisma } from '../../../generated/prisma/client';
