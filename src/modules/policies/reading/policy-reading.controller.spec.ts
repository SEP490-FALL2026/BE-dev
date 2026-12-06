import { buffer } from 'node:stream/consumers';
import type { Response } from 'express';
import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { PolicyNotPublishedError } from '../library/library.errors';
import type { PolicyDocumentInput } from './policy-document.policy';
import { PolicyReadingController } from './policy-reading.controller';
import type { PolicyDocumentQueryDto } from './policy-reading.dto';
import type { PolicyReadingQueryService } from './policy-reading-query.service';

const detail: PolicyDocumentInput = {
  code: 'POL-MF1',
  title: 'Chính sách kỹ thuật và dữ liệu',
  versionNumber: 2,
  publishedAt: '2026-11-20T09:30:00.000Z',
  applicableRoles: ['EMPLOYEE'],
  content: { sections: [{ heading: 'Mục đích', body: 'Giữ dữ liệu an toàn.' }], steps: [] },
};
const caller: AuthenticatedPrincipal = {
  subject: 'user-1',
  appUserId: 'user-1',
  sessionId: 'session-1',
  employeeId: 'employee-1',
  directRoles: ['EMPLOYEE'],
  roles: ['EMPLOYEE'],
};

describe('PolicyReadingController document download', () => {
  afterEach(() => jest.restoreAllMocks());

  const build = () => {
    const reading = { detail: jest.fn().mockResolvedValue(detail) };
    const response = { setHeader: jest.fn() };
    const record = jest.spyOn(AuditApi.prototype, 'record').mockResolvedValue();

    return {
      reading,
      response,
      record,
      controller: new PolicyReadingController(reading as unknown as PolicyReadingQueryService),
    };
  };

  it.each([
    { format: 'markdown', mime: 'text/markdown; charset=utf-8', extension: 'md', prefix: '# POL-MF1' },
    { format: 'html', mime: 'text/html; charset=utf-8', extension: 'html', prefix: '<!DOCTYPE html>' },
    { format: 'pdf', mime: 'application/pdf', extension: 'pdf', prefix: '%PDF-' },
  ])('downloads $format with its MIME, filename and no audit', async ({ format, mime, extension, prefix }) => {
    const { controller, reading, response, record } = build();

    const file = await controller.document(
      caller,
      { code: 'POL-MF1' },
      { format, version: 2 } as PolicyDocumentQueryDto,
      response as unknown as Response,
    );
    const bytes = await buffer(file.getStream());

    expect(reading.detail).toHaveBeenCalledWith(caller, 'POL-MF1', 2);
    expect(response.setHeader).toHaveBeenCalledWith('Content-Type', mime);
    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      expect.stringContaining(`POL-MF1-v2.${extension}`),
    );
    expect(bytes.toString('utf8').startsWith(prefix)).toBe(true);
    expect(record).not.toHaveBeenCalled();
  });

  it.each(['markdown', 'html', 'pdf'])('refuses unpublished %s with 409 POLICY.NOT_PUBLISHED', async (format) => {
    const { controller, reading, response, record } = build();
    reading.detail.mockRejectedValue(new PolicyNotPublishedError());
    let caught: unknown;
    try {
      await controller.document(
        caller,
        { code: 'POL-MF1' },
        { format } as PolicyDocumentQueryDto,
        response as unknown as Response,
      );
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiException);
    expect((caught as ApiException).getStatus()).toBe(409);
    expect((caught as ApiException).getResponse()).toMatchObject({ code: 'POLICY.NOT_PUBLISHED' });
    expect(response.setHeader).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });
});
