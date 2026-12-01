import { z } from 'zod';
import { successEnvelopeSchema } from '../../../infrastructure/http/dto/success-envelope.dto';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { AI_PROVIDER_MODES } from '../ai-service/ai-service.types';

export const invocationContentParamSchema = z.strictObject({ invocationId: z.uuid() });

/**
 * `context`, `parsed` and `result` are JSON objects of the stored record, documented as free objects (as the `before` and `after` of
 * the Audit Trail are): their shape is the one of the AI service contract and of the checks of the backend, and the reader is a person
 * of the support, not a client that builds on it. They are not listed here, so no array of them is part of this contract.
 */
const contentSchema = z.strictObject({
  invocationId: z.uuid(),
  providerMode: z.enum(AI_PROVIDER_MODES).meta({
    description:
      "Where the answer came from: MODEL, the AI service; SIMULATED, the simulation that calls no model (show the label 'Giả lập — không phải AI').",
  }),
  context: z.record(z.string(), z.unknown()).meta({
    description:
      'The allow-listed AI context with opaque references (R001, C001). New invoice-reading calls store only documentId, sha256, and sizeBytes.',
  }),
  promptText: z
    .string()
    .nullable()
    .meta({ description: 'The model prompt. Null for new invoice readings and while a call has not been answered.' }),
  rawResponse: z.string().nullable().meta({
    description: 'The raw model answer. Null for new invoice readings and while a call has not been answered.',
  }),
  parsed: z.record(z.string(), z.unknown()).nullable().meta({
    description: 'The parsed model answer. Null for new invoice readings and when no model answer could be parsed.',
  }),
  result: z.record(z.string(), z.unknown()).nullable().meta({
    description:
      'What the checks of the backend kept: the steps behind each reference, the lines that passed and why each other line was rejected, a JSON object; null until the checks have run.',
  }),
});

export class InvocationContentParamDto extends createZodDto(invocationContentParamSchema) {}
export class InvocationContentResponseDto extends createZodDto(successEnvelopeSchema(contentSchema)) {}
