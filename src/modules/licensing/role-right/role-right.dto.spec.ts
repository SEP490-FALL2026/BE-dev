import { randomUUID } from 'node:crypto';
import { roleRightGrantSchema } from './role-right.dto';

describe('role-right grant body', () => {
  const body = {
    beneficiaryEmployeeId: randomUUID(),
    source: { kind: 'SUBSCRIPTION_LINE', subscriptionLineId: randomUUID() },
    accountIdentifier: 'staff@example.test',
    evidenceDocumentIds: [randomUUID()],
  };

  it('accepts a valid grant for either source', () => {
    expect(roleRightGrantSchema.safeParse(body).success).toBe(true);
    expect(
      roleRightGrantSchema.safeParse({ ...body, source: { kind: 'LICENSE_LOT', licenseLotId: randomUUID() } }).success,
    ).toBe(true);
  });

  it('rejects an identifier that is empty after normalization', () => {
    const result = roleRightGrantSchema.safeParse({ ...body, accountIdentifier: '   ' });
    expect(result.error?.issues).toEqual([expect.objectContaining({ path: ['accountIdentifier'] })]);
  });

  it('rejects repeated evidence ids', () => {
    const result = roleRightGrantSchema.safeParse({
      ...body,
      evidenceDocumentIds: [body.evidenceDocumentIds[0], body.evidenceDocumentIds[0]],
    });
    expect(result.success).toBe(false);
  });

  it('requires a real calendar date when an expected end date is supplied', () => {
    expect(roleRightGrantSchema.safeParse({ ...body, expectedEndDate: '2026-02-28' }).success).toBe(true);
    expect(roleRightGrantSchema.safeParse({ ...body, expectedEndDate: '2026-02-30' }).success).toBe(false);
  });
});
