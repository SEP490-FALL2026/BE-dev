import { ApiException } from '../../../infrastructure/http/errors/api.exception';
import { ApplicationZodValidationPipe } from '../../../infrastructure/http/pipes/zod-validation.pipe';
import { PolicyDocumentQueryDto } from './policy-reading.dto';

describe('PolicyDocumentQueryDto', () => {
  const pipe = new ApplicationZodValidationPipe();
  const metadata = { type: 'query' as const, metatype: PolicyDocumentQueryDto };

  it('accepts pdf with a published version number', () => {
    expect(pipe.transform({ format: 'pdf', version: '2' }, metadata)).toEqual({ format: 'pdf', version: 2 });
  });

  it('defaults to markdown', () => {
    expect(pipe.transform({}, metadata)).toEqual({ format: 'markdown' });
  });

  it.each([{ format: 'docx' }, { version: '0' }, { format: 'pdf', extra: '1' }])(
    'rejects invalid document query %j with VALIDATION_ERROR',
    (query) => {
      let caught: unknown;
      try {
        pipe.transform(query, metadata);
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(ApiException);
      expect((caught as ApiException).getStatus()).toBe(422);
      expect((caught as ApiException).getResponse()).toMatchObject({ code: 'VALIDATION_ERROR' });
    },
  );
});
