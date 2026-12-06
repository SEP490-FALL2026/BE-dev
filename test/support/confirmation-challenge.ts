import { PayloadCipher } from '../../src/modules/notifications/email/payload-cipher.service';
import type {
  ConfirmationFields,
  IssuedConfirmation,
} from '../../src/modules/identity-access/public/confirmation.types';

interface SqlQuery {
  query<T>(text: string, values?: unknown[]): Promise<{ rows: T[] }>;
}

interface OutboxContext {
  app: { get<T>(token: new (...args: never[]) => T, options?: { strict?: boolean }): T };
  sql: SqlQuery;
}

/** The 6-digit code a confirmation challenge mailed, read from its sealed outbox row (budget-review-v2). */
export async function decryptConfirmationCode(ctx: OutboxContext, challengeId: string): Promise<string> {
  const { rows } = await ctx.sql.query<{ email_outbox_id: string; payload_key_id: string; payload_ciphertext: Buffer }>(
    `SELECT c.email_outbox_id, o.payload_key_id, o.payload_ciphertext
       FROM confirmation_challenges c
       JOIN email_outbox o ON o.id = c.email_outbox_id
      WHERE c.id = $1`,
    [challengeId],
  );
  const row = rows[0];
  if (!row) throw new Error(`Missing confirmation challenge outbox row for ${challengeId}`);
  const cipher = ctx.app.get(PayloadCipher, { strict: false });

  return String(cipher.decrypt(row.email_outbox_id, row.payload_key_id, row.payload_ciphertext).code);
}

/** The four fields a route takes to confirm with this challenge and code, the statement accepted. */
export function confirmationBody(
  issued: Pick<IssuedConfirmation, 'challengeId' | 'statement'>,
  code: string,
): ConfirmationFields {
  return { challengeId: issued.challengeId, code, statementVersion: issued.statement.version, statementAccepted: true };
}
