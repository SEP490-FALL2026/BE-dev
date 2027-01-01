import { Prisma } from '../../../../generated/prisma/client';
import { JsonColumnShapeError } from '../../../../infrastructure/database/json-column.errors';
import { createProposalFormLinesCodec } from './proposal-form-lines.json';

const proposalFormLinesJson = createProposalFormLinesCodec('budget_proposals', 'form_lines');

const example = {
  attachmentId: '8b87d8dd-a379-44c8-b4d6-2b07f9e44635',
  lines: [
    {
      row: 3,
      software: 'Figma',
      plan: '',
      seats: 6,
      monthlyPriceMinor: '375000',
      months: 12,
      amountMinor: '27000000',
      reason: 'Thiết kế',
    },
  ],
  linesTotalMinor: '27000000',
};

describe('the BM-10 form lines codec', () => {
  it('keeps old proposals nullable and round-trips a file with decimal strings', () => {
    expect(proposalFormLinesJson.decode(null)).toBeNull();
    expect(proposalFormLinesJson.encode(null)).toBe(Prisma.DbNull);
    expect(proposalFormLinesJson.decode(proposalFormLinesJson.encode(example))).toEqual(example);
  });

  it('limits persisted text fields to 200 characters', () => {
    const long = 'a'.repeat(230);
    const line = { ...example.lines[0], software: long, plan: long, reason: long };
    const stored = proposalFormLinesJson.decode(proposalFormLinesJson.encode({ ...example, lines: [line] }));
    expect(stored?.lines[0]).toEqual({
      ...line,
      software: 'a'.repeat(200),
      plan: 'a'.repeat(200),
      reason: 'a'.repeat(200),
    });
  });

  it('refuses malformed stored money and out-of-bound arrays', () => {
    for (const amountMinor of [27000000, '27000000.5']) {
      const badAmount = { ...example.lines[0], amountMinor };
      expect(() => proposalFormLinesJson.decode({ ...example, lines: [badAmount] })).toThrow(JsonColumnShapeError);
    }
    const tooMany = Array.from({ length: 201 }, () => example.lines[0]);
    expect(() => proposalFormLinesJson.decode({ ...example, lines: tooMany })).toThrow(JsonColumnShapeError);
  });
});
