import request from 'supertest';
import { AccountManagementHttpHarness, dataOf } from '../../support/account-management-http-harness';
import { bodyOf } from '../../support/api-body';

const h = new AccountManagementHttpHarness();

describe('GET /api/v1/policies/:code/document published-only invariant (integration, real PostgreSQL) (H)', () => {
  beforeAll(async () => {
    await h.start();
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('serves only published version 1 when an unpublished v2 draft exists, never leaking draft text or serving version=2 (H)', async () => {
    const draftMarker = 'DRAFT_ONLY_UNPUBLISHED_MARKER_V2';
    const account = await h.activatedAccount(['EMPLOYEE']);
    const { token } = await h.signIn(account.email, account.password);
    const asEmployee = (req: request.Test) => req.set(h.as(token));

    const v1Detail = dataOf<{ title: string; versionNumber: number }>(
      await asEmployee(request(h.server()).get('/api/v1/policies/POL-GEN')).expect(200),
    );
    expect(v1Detail.versionNumber).toBe(1);

    await h.admin
      .put('/api/v1/policies/POL-GEN/draft', {
        title: `Bản nháp ${draftMarker}`,
        content: {
          sections: [{ heading: 'Mục nháp', body: `Nội dung nháp ${draftMarker}` }],
          steps: [],
        },
      })
      .expect(200);

    try {
      const mdRes = await asEmployee(request(h.server()).get('/api/v1/policies/POL-GEN/document')).expect(200);
      expect(mdRes.headers['content-type']).toContain('text/markdown');
      expect(mdRes.headers['content-disposition']).toContain('POL-GEN-v1.md');
      expect(mdRes.text).toContain(v1Detail.title);
      expect(mdRes.text).not.toContain(draftMarker);

      const htmlRes = await asEmployee(request(h.server()).get('/api/v1/policies/POL-GEN/document?format=html')).expect(
        200,
      );
      expect(htmlRes.headers['content-type']).toContain('text/html');
      expect(htmlRes.headers['content-disposition']).toContain('POL-GEN-v1.html');
      expect(htmlRes.text).toContain(v1Detail.title);
      expect(htmlRes.text).not.toContain(draftMarker);

      const draftVersionAttempt = await asEmployee(
        request(h.server()).get('/api/v1/policies/POL-GEN/document?version=2'),
      ).expect(404);
      expect(bodyOf(draftVersionAttempt).error.code).toBe('POLICY.VERSION_NOT_FOUND');
    } finally {
      await h.admin.delete('/api/v1/policies/POL-GEN/draft').expect(200);
    }
  });
});
