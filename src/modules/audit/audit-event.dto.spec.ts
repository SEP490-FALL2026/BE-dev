import { listAuditEventsQuerySchema } from './audit-event.dto';

describe('listAuditEventsQuerySchema (W6-11 filter)', () => {
  it('parses single and comma-separated action lists (1..20) and array queries', () => {
    expect(listAuditEventsQuerySchema.parse({ action: 'APP_USER.LOCKED' }).action).toEqual(['APP_USER.LOCKED']);
    expect(listAuditEventsQuerySchema.parse({ action: 'X.ONE,Y.TWO' }).action).toEqual(['X.ONE', 'Y.TWO']);
    expect(listAuditEventsQuerySchema.parse({ action: ['X.ONE', 'Y.TWO,Z.THREE'] }).action).toEqual([
      'X.ONE',
      'Y.TWO',
      'Z.THREE',
    ]);
    expect(
      listAuditEventsQuerySchema.parse({
        action: Array.from({ length: 20 }, (_, i) => `A.ACT_${i}`).join(','),
      }).action,
    ).toHaveLength(20);
  });

  it.each([
    ['empty string action', { action: '' }],
    ['trailing comma in action', { action: 'X.ONE,' }],
    ['21 comma-separated actions (C)', { action: Array.from({ length: 21 }, (_, i) => `A.ACT_${i}`).join(',') }],
    ['actionPrefix without trailing dot', { actionPrefix: 'ACCESS_REQUEST' }],
    ['lowercase actionPrefix', { actionPrefix: 'access_request.' }],
    ['both action and actionPrefix', { action: 'X.ONE', actionPrefix: 'ACCESS_REQUEST.' }],
  ])('rejects %s', (_label, query) => {
    expect(listAuditEventsQuerySchema.safeParse(query).success).toBe(false);
  });

  it('accepts a valid actionPrefix ending with a dot', () => {
    expect(listAuditEventsQuerySchema.parse({ actionPrefix: 'ACCESS_REQUEST.' }).actionPrefix).toBe('ACCESS_REQUEST.');
  });
});
