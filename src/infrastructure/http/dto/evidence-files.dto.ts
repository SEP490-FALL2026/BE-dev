import { z } from 'zod';

/** The service enforces the evidence requirement after checking access and workflow state. */
export function evidenceDocumentIdsField(purpose: string, maxFiles: number, condition?: string) {
  const when = condition ? ` when ${condition}` : '';
  return z
    .array(z.uuid())
    .max(20)
    .optional()
    .meta({
      description: `IDs of uploaded ${purpose} documents. Attach 1 to ${maxFiles} files${when}.`,
    });
}
