import { ArgumentMetadata, HttpStatus } from '@nestjs/common';
import { createZodValidationPipe } from 'nestjs-zod';
import { ZodError } from 'zod';
import { ApiException } from '../errors/api.exception';

/** The default response for request validation failures; `details.issues` lists what failed. */
export const VALIDATION_ERROR_BODY = Object.freeze({ code: 'VALIDATION_ERROR', message: 'Request validation failed.' });

const StrictZodValidationPipe = createZodValidationPipe({
  strictSchemaDeclaration: true,
  createValidationException: (error: unknown): ApiException => {
    const rawIssues = error instanceof ZodError ? error.issues : [];
    const issues = rawIssues.map((issue) => ({ code: issue.code, path: issue.path.join('.') }));
    // Only a schema-authored, translated hint may replace the generic validation message.
    const localizedMessage = rawIssues
      .filter((issue) => issue.code === 'custom')
      .map((issue) => {
        const vi: unknown = issue.params?.publicMessageVi;
        return typeof vi === 'string' ? { en: issue.message, vi } : undefined;
      })
      .find((message) => message !== undefined);

    return new ApiException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      { ...VALIDATION_ERROR_BODY, details: { issues } },
      localizedMessage,
    );
  },
});

/**
 * Request bodies, params and queries must be declared with a Zod DTO (strict). Parameters
 * supplied by a custom decorator (`@CurrentPrincipal()`) are server-resolved values, not client
 * input, so they bypass validation. A custom decorator must therefore never return raw client
 * input; read that through a DTO.
 */
export class ApplicationZodValidationPipe extends StrictZodValidationPipe {
  override transform(value: unknown, metadata: ArgumentMetadata): unknown {
    if (metadata.type === 'custom') return value;

    return super.transform(value, metadata);
  }
}
