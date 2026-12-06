import { z } from 'zod';
import { createZodDto } from '../../../infrastructure/http/dto/zod-dto';
import { evidenceDocumentIdsField } from '../../../infrastructure/http/dto/evidence-files.dto';

/** Proof of a manual mailbox lock with an optional note. */
const mailboxLockBodySchema = z.strictObject({
  note: z.string().trim().max(1000).optional(),
  evidenceDocumentIds: evidenceDocumentIdsField('MAILBOX_LOCK_EVIDENCE', 3, 'the mailbox lock has yet to be recorded'),
});

export class RecordMailboxLockBodyDto extends createZodDto(mailboxLockBodySchema) {}
