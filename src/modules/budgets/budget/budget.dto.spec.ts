import {
  BudgetSummaryResponseDto,
  VersionPageResponseDto,
  VersionResponseDto,
  mineVersionSummarySchema,
  proposalBodySchema,
  resubmissionBodySchema,
} from './budget.dto';

describe('G5-06 R-I08 the wire of a version has neither a kind nor SUPERSEDED (QĐ-97b)', () => {
  it('budgetVersionGet: no kind, nothing it is based on, and a state that is never SUPERSEDED', () => {
    const version = VersionResponseDto.schema.shape.data.unwrap().shape.version;

    expect(Object.keys(version.shape)).not.toContain('kind');
    expect(Object.keys(version.shape)).not.toContain('basedOn');
    expect(version.shape.state.options).not.toContain('SUPERSEDED');
  });

  it('budgetVersionList: no kind, and a state that is never SUPERSEDED', () => {
    const item = VersionPageResponseDto.schema.shape.data.unwrap().shape.items.element;

    expect(Object.keys(item.shape)).not.toContain('kind');
    expect(item.shape.state.options).not.toContain('SUPERSEDED');
  });

  it('budgetMineVersionList: a state that is never SUPERSEDED', () => {
    expect(mineVersionSummarySchema.shape.state.options).not.toContain('SUPERSEDED');
  });
});

describe('BudgetSummaryResponseDto spend timing difference (SPEC S4.3)', () => {
  it.each([{ amount: '5000000', currency: 'VND' }, { amount: '-500000', currency: 'VND' }, null])(
    'accepts a signed amount or null: %p',
    (value) => {
      const summary = BudgetSummaryResponseDto.schema.shape.data.unwrap();
      const field = Object.entries(summary.shape).find(([key]) => key === 'spendTimingDifference')?.[1];

      expect(field?.safeParse(value)).toMatchObject({ success: true, data: value });
    },
  );
});

const file = '87035904-7681-4c37-9a6d-c2d1d69ff095';
const other = '8b87d8dd-a379-44c8-b4d6-2b07f9e44635';
const figures = { attachmentIds: [other, file], requestedAmount: { amount: '70200000' } };

describe.each([
  ['submission', (body: object) => proposalBodySchema.safeParse({ year: 2027, ...body })],
  ['resubmission', (body: object) => resubmissionBodySchema.safeParse(body)],
] as const)('BM-10 %s body', (_name, parse) => {
  it('requires the form id to name a file included in attachmentIds', () => {
    expect(parse(figures).success).toBe(false);
    expect(parse({ ...figures, attachmentIds: [other], formAttachmentId: file }).error?.issues).toMatchObject([
      { path: ['formAttachmentId'] },
    ]);
    expect(parse({ ...figures, formAttachmentId: file }).success).toBe(true);
  });
});
