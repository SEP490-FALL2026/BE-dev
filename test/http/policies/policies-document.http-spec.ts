import { INestApplication } from '@nestjs/common';
import { PDFDocument } from 'pdf-lib';
import request from 'supertest';
import { App } from 'supertest/types';
import { AuditApi } from '../../../src/modules/audit/public/audit.api';
import {
  PolicyNotFoundError,
  PolicyNotPublishedError,
  PolicyVersionNotFoundError,
} from '../../../src/modules/policies/library/library.errors';
import { PolicyReadingQueryService } from '../../../src/modules/policies/reading/policy-reading-query.service';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';
import { OPENAPI_DOCUMENT_BUDGET_MS } from '../../support/openapi-document-budget';

const DOC_V2 = {
  id: '00000000-0000-4000-8000-000000000002',
  code: 'POL-MF1',
  title: 'Chính sách cấp phát <script>alert(1)</script> & duyệt nhu cầu',
  versionNumber: 2,
  isCurrent: true,
  publishedAt: '2026-11-20T09:30:00.000Z',
  changeNote: 'Quyết định số 02',
  publishedByAppUserId: null,
  requiresReacknowledgement: true,
  applicableRoles: ['EMPLOYEE', 'MANAGER'],
  content: {
    sections: [{ heading: 'Mục 1', body: 'Nội dung <script>bad()</script> & quy định chung.' }],
    steps: [
      {
        code: '1.2',
        title: 'Đánh giá nhu cầu',
        checklist: [{ code: '1.2-01', text: 'Người xin còn làm việc', check: 'SYSTEM' }],
      },
    ],
  },
  myAcknowledgement: 'PENDING',
};

const DOC_V1 = {
  ...DOC_V2,
  id: '00000000-0000-4000-8000-000000000001',
  title: 'Bản đầu tiên',
  versionNumber: 1,
  isCurrent: false,
  content: {
    sections: [{ heading: 'Mục 1', body: 'Nội dung bản 1.' }],
    steps: DOC_V2.content.steps,
  },
};

const reading = {
  list: jest.fn(),
  detail: jest.fn((_caller: unknown, _code: string, version?: number) =>
    Promise.resolve(version === 1 ? DOC_V1 : DOC_V2),
  ),
  versions: jest.fn(),
  step: jest.fn(),
};
const audit = { record: jest.fn() };

describe('GET /api/v1/policies/:code/document (W6-12)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createHttpContractApp({
      overrides: [
        { token: PolicyReadingQueryService, useValue: reading },
        { token: AuditApi, useValue: audit },
      ],
    });
  }, OPENAPI_DOCUMENT_BUDGET_MS);

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => jest.clearAllMocks());

  const getDoc = (path: string, role = 'EMPLOYEE') =>
    request(app.getHttpServer())
      .get(path)
      .set('Authorization', bearer(principal([role])))
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      });

  const errorCodeOf = (response: request.Response): string =>
    (JSON.parse((response.body as Buffer).toString('utf8')) as { error: { code: string } }).error.code;

  it('refuses unauthenticated callers with 401', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/policies/POL-MF1/document').expect(401);

    expect((response.body as { error: { code: string } }).error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it.each([['EMPLOYEE'], ['MANAGER'], ['IT_ADMIN'], ['FINANCE'], ['SPENDING_APPROVER'], ['SUPER_ADMIN']])(
    'allows %s to download the policy document (G)',
    async (role) => {
      const response = await getDoc('/api/v1/policies/POL-MF1/document', role).expect(200);
      expect(response.headers['content-type']).toBe('text/markdown; charset=utf-8');
      expect(response.headers['content-disposition']).toContain('POL-MF1-v2.md');
    },
  );

  it('defaults to markdown of the current version and returns deterministic UTF-8 text (A)', async () => {
    const response = await getDoc('/api/v1/policies/POL-MF1/document').expect(200);

    expect(reading.detail).toHaveBeenCalledWith(expect.any(Object), 'POL-MF1', undefined);
    expect(response.headers['content-type']).toBe('text/markdown; charset=utf-8');
    expect(response.headers['content-disposition']).toContain('attachment; filename="POL-MF1-v2.md"');
    const text = (response.body as Buffer).toString('utf8');
    expect(text).toContain('# POL-MF1 (v2) — Chính sách cấp phát');
    expect(text).toContain('## Mục 1');
    expect(text).toContain('`[1.2-01]` *(SYSTEM)*');
  });

  it('downloads an earlier published version when requested (B)', async () => {
    const response = await getDoc('/api/v1/policies/POL-MF1/document?version=1').expect(200);

    expect(reading.detail).toHaveBeenCalledWith(expect.any(Object), 'POL-MF1', 1);
    expect(response.headers['content-disposition']).toContain('POL-MF1-v1.md');
    expect((response.body as Buffer).toString('utf8')).toContain('Nội dung bản 1.');
  });

  it('renders escaped HTML without unescaped <script> tags when format=html (E)', async () => {
    const response = await getDoc('/api/v1/policies/POL-MF1/document?format=html').expect(200);

    expect(response.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(response.headers['content-disposition']).toContain('attachment; filename="POL-MF1-v2.html"');
    const html = (response.body as Buffer).toString('utf8');
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).not.toMatch(/<script\b/i);
    expect(html).toContain('&lt;script&gt;bad()&lt;/script&gt; &amp; quy định chung.');
  });

  it('downloads a readable PDF with the published version filename', async () => {
    const response = await getDoc('/api/v1/policies/POL-MF1/document?format=pdf').expect(200);

    expect(response.headers['content-type']).toBe('application/pdf');
    expect(response.headers['content-disposition']).toContain('attachment; filename="POL-MF1-v2.pdf"');
    const bytes = response.body as Buffer;
    expect(bytes.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThanOrEqual(1);
  });

  it.each(['markdown', 'html', 'pdf'])('does not audit a %s download', async (format) => {
    await getDoc(`/api/v1/policies/POL-MF1/document?format=${format}`).expect(200);
    expect(audit.record).not.toHaveBeenCalled();
  });

  it.each(['markdown', 'html', 'pdf'])(
    'returns 409 POLICY.NOT_PUBLISHED for an unpublished %s document (C)',
    async (format) => {
      reading.detail.mockRejectedValueOnce(new PolicyNotPublishedError());

      const response = await getDoc(`/api/v1/policies/POL-MF1/document?format=${format}`).expect(409);
      expect(errorCodeOf(response)).toBe('POLICY.NOT_PUBLISHED');
    },
  );

  it('returns 404 POLICY.VERSION_NOT_FOUND for unknown version and POLICY.NOT_FOUND for unknown code (D)', async () => {
    reading.detail.mockRejectedValueOnce(new PolicyVersionNotFoundError());
    const missingVer = await getDoc('/api/v1/policies/POL-MF1/document?version=99').expect(404);
    expect(errorCodeOf(missingVer)).toBe('POLICY.VERSION_NOT_FOUND');

    reading.detail.mockRejectedValueOnce(new PolicyNotFoundError());
    const missingPol = await getDoc('/api/v1/policies/POL-NONE/document').expect(404);
    expect(errorCodeOf(missingPol)).toBe('POLICY.NOT_FOUND');
  });

  it('returns 422 VALIDATION_ERROR for unsupported format=docx, bad version, or extra params (F)', async () => {
    for (const query of ['format=docx', 'version=abc', 'unknown=1']) {
      const response = await getDoc(`/api/v1/policies/POL-MF1/document?${query}`).expect(422);
      expect(errorCodeOf(response)).toBe('VALIDATION_ERROR');
    }
    expect(reading.detail).not.toHaveBeenCalled();
  });
});
