import { createAdjustmentRequestBodySchema } from './budget-adjustment-request.dto';

const MINE = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const FORM = '33333333-3333-4333-8333-333333333333';
const DOC = '44444444-4444-4444-8444-444444444444';
const base = { year: 2026, costCenterId: MINE, amount: { amount: '4000000' }, reason: 'Gia hạn giữa năm' };
const askFiles = { attachmentIds: [FORM, DOC], formAttachmentId: FORM };

const pathsOf = (body: object): string[] => {
  const parsed = createAdjustmentRequestBodySchema.safeParse(body);

  return parsed.success ? [] : parsed.error.issues.map((issue) => issue.path.join('.'));
};

describe('the body of a request of a head, either direction (budget-review-v2 R2, SPEC §4.6)', () => {
  it('GIVE names another Cost Center to give to; ASK names none and requires attachmentIds + formAttachmentId', () => {
    expect(pathsOf({ ...base, direction: 'GIVE', counterpartCostCenterId: OTHER })).toEqual([]);
    expect(pathsOf({ ...base, direction: 'ASK', ...askFiles })).toEqual([]);
  });

  it('refuses a GIVE with no counterpart or its own Cost Center, and an ASK that names one: the path is counterpartCostCenterId', () => {
    for (const body of [
      { ...base, direction: 'GIVE' },
      { ...base, direction: 'GIVE', counterpartCostCenterId: MINE },
      { ...base, direction: 'ASK', counterpartCostCenterId: OTHER, ...askFiles },
    ]) {
      expect(pathsOf(body)).toEqual(['counterpartCostCenterId']);
    }
  });

  it('C-23 & C-24: enforces ASK attachments (1-5, unique, form included) and forbids them on GIVE', () => {
    expect(pathsOf({ ...base, direction: 'ASK' })).toEqual(['attachmentIds', 'formAttachmentId']);
    expect(pathsOf({ ...base, direction: 'ASK', formAttachmentId: FORM })).toEqual(['attachmentIds']);
    expect(pathsOf({ ...base, direction: 'ASK', attachmentIds: [DOC], formAttachmentId: FORM })).toEqual([
      'formAttachmentId',
    ]);
    expect(pathsOf({ ...base, direction: 'ASK', attachmentIds: [FORM, FORM], formAttachmentId: FORM })).toEqual([
      'attachmentIds',
    ]);
    expect(
      pathsOf({
        ...base,
        direction: 'ASK',
        attachmentIds: [
          FORM,
          DOC,
          '55555555-5555-4555-8555-555555555555',
          '66666666-6666-4666-8666-666666666666',
          '77777777-7777-4777-8777-777777777777',
          '88888888-8888-4888-8888-888888888888',
        ],
        formAttachmentId: FORM,
      }),
    ).toEqual(['attachmentIds']);
    expect(pathsOf({ ...base, direction: 'GIVE', counterpartCostCenterId: OTHER, attachmentIds: [FORM] })).toEqual([
      'attachmentIds',
    ]);
    expect(pathsOf({ ...base, direction: 'GIVE', counterpartCostCenterId: OTHER, formAttachmentId: FORM })).toEqual([
      'formAttachmentId',
    ]);
  });

  it('knows no other direction', () => {
    expect(pathsOf({ ...base, direction: 'SUPPLEMENT' })).toContain('direction');
  });
});
