import request from 'supertest';
import { UsageHarness } from '../../support/vendor-usage-harness';

const h = new UsageHarness();

const USERNAME_SOURCE = {
  identifierType: 'USERNAME',
  reportShape: 'AGGREGATE',
  template: { columns: { identifier: 'username', lastActivityDate: 'last_active' }, eventClasses: {} },
  capabilities: { memberList: true, lastActivity: true, eventDetail: false },
};

describe('IT Admin identity mapping self-change prohibition (integration, real PostgreSQL; VD-I7, VD-I7c)', () => {
  beforeAll(async () => {
    await h.start();
  }, 240000);

  afterAll(async () => {
    await h.stop();
  }, 120000);

  it('VD-I7: refuses resolve targeting the calling IT Admin with USAGE_IDENTITY.SELF_CHANGE_FORBIDDEN', async () => {
    const { applicationId } = await h.usageApp();
    const peer = await h.person('ID-PEER');
    const source = await h.source(applicationId, USERNAME_SOURCE);
    await h.confirmed(
      source.id,
      h.report(
        ['username', 'last_active'],
        [
          ['it1.self', '2026-08-01'],
          ['peer.one', '2026-08-02'],
        ],
      ),
      { coverageFrom: '2026-08-01', coverageTo: '2026-08-05' },
    );

    const queue = h.dataOf<{ items: Array<{ id: string; identifier: string; status: string }> }>(
      await request(h.server())
        .get('/api/v1/usage-unmatched-identities')
        .query({ applicationId, pageSize: 100 })
        .set(h.as(h.it1))
        .expect(200),
    ).items;
    const item = queue.find((row) => row.identifier === 'it1.self');
    expect(item).toBeDefined();

    // VD-I7: IT Admin cannot resolve an unmatched identifier to themselves.
    const resolveSelf = await request(h.server())
      .post(`/api/v1/usage-unmatched-identities/${item!.id}/resolve`)
      .set(h.as(h.it1))
      .send({ employeeId: h.it1.employeeId })
      .expect(403);
    expect(h.codeOf(resolveSelf)).toBe('USAGE_IDENTITY.SELF_CHANGE_FORBIDDEN');

    const { rows: stillOpen } = await h.ctx.sql.query<{ status: string }>(
      `SELECT status::text FROM usage_unmatched_identities WHERE id = $1`,
      [item!.id],
    );
    expect(stillOpen[0].status).toBe('OPEN');

    // Also prove peer resolution works so resolve route is healthy.
    await request(h.server())
      .post(`/api/v1/usage-unmatched-identities/${item!.id}/resolve`)
      .set(h.as(h.it1))
      .send({ employeeId: peer })
      .expect(200);
  });

  it('VD-I7c: refuses endMapping targeting the calling IT Admin with USAGE_IDENTITY.SELF_CHANGE_FORBIDDEN', async () => {
    const { applicationId } = await h.usageApp();
    // VD-I7c: seed an active mapping belonging to h.it1; IT Admin cannot end their own mapping.
    const { rows: inserted } = await h.ctx.sql.query<{ id: string }>(
      `INSERT INTO usage_identity_mappings (organization_id, application_id, identifier_type, normalized_identifier, raw_identifier, employee_id, method, confidence)
       VALUES ($1, $2, 'USERNAME', 'it1.seeded', 'it1.seeded', $3, 'EXACT_EMAIL', 'HIGH')
       RETURNING id`,
      [h.seed.organizationId, applicationId, h.it1.employeeId],
    );
    const mappingId = inserted[0].id;

    const endSelf = await request(h.server())
      .post(`/api/v1/usage-identity-mappings/${mappingId}/end`)
      .set(h.as(h.it1))
      .send({ reason: 'Trying to unlink myself' })
      .expect(403);
    expect(h.codeOf(endSelf)).toBe('USAGE_IDENTITY.SELF_CHANGE_FORBIDDEN');

    const { rows: mappingAfter } = await h.ctx.sql.query<{ ended_at: Date | null }>(
      `SELECT ended_at FROM usage_identity_mappings WHERE id = $1`,
      [mappingId],
    );
    expect(mappingAfter[0].ended_at).toBeNull();
  });
});
