import { z } from 'zod';
import { evidenceDocumentIdsField } from '../../../infrastructure/http/dto/evidence-files.dto';

export const CANCEL_CAUSES = ['BENEFICIARY_LEFT', 'BENEFICIARY_TRANSFERRED'] as const;

/** Text to keep with the closing and the files that confirm the grant was undone. */
export const closingFields = {
  note: z.string().trim().min(1).max(1000).optional(),
  evidence: z.string().trim().min(1).max(1000).optional(),
  evidenceDocumentIds: evidenceDocumentIdsField(
    'CANCELLATION_EVIDENCE',
    3,
    'a grant task must be cancelled. Omit this field when no grant task needs cancellation',
  ),
};

export const transferNeedsReason = (
  body: { cause: (typeof CANCEL_CAUSES)[number]; note?: string },
  ctx: z.RefinementCtx,
): void => {
  if (body.cause === 'BENEFICIARY_TRANSFERRED' && body.note === undefined) {
    ctx.addIssue({ code: 'custom', path: ['note'], message: 'A closing for a transfer gives its reason.' });
  }
};
