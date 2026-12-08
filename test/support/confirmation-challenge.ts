import {
  CONFIRMATION_CODE_STORE,
  type ConfirmationCodeStore,
} from '../../src/infrastructure/confirmation-code/confirmation-code-store.port';
import type {
  ConfirmationFields,
  IssuedConfirmation,
} from '../../src/modules/identity-access/public/confirmation.types';
import { PayloadCipher } from '../../src/modules/notifications/email/payload-cipher.service';

interface SqlQuery {
  query<T>(text: string, values?: unknown[]): Promise<{ rows: T[] }>;
}

interface OutboxContext {
  app: { get<T>(token: (new (...args: never[]) => T) | symbol | string, options?: { strict?: boolean }): T };
  sql: SqlQuery;
}

/** The 6-digit code a confirmation challenge mailed, resolved from the store and decrypted from `email_outbox`. */
export async function decryptConfirmationCode(ctx: OutboxContext, challengeId: string): Promise<string> {
  const store = ctx.app.get<ConfirmationCodeStore>(CONFIRMATION_CODE_STORE, { strict: false });
  const outboxId = await store.findOutboxId(challengeId);
  if (!outboxId) throw new Error(`Missing confirmation code outbox id in store for ${challengeId}`);

  const { rows } = await ctx.sql.query<{ id: string; payload_key_id: string; payload_ciphertext: Buffer }>(
    `SELECT id, payload_key_id, payload_ciphertext FROM email_outbox WHERE id = $1`,
    [outboxId],
  );
  const row = rows[0];
  if (!row) throw new Error(`Missing confirmation challenge outbox row for ${challengeId}`);
  const cipher = ctx.app.get(PayloadCipher, { strict: false });

  return String(cipher.decrypt(row.id, row.payload_key_id, row.payload_ciphertext).code);
}

/** The four fields a route takes to confirm with this challenge and code, the statement accepted. */
export function confirmationBody(
  issued: Pick<IssuedConfirmation, 'challengeId' | 'statement'>,
  code: string,
): ConfirmationFields {
  return { challengeId: issued.challengeId, code, statementVersion: issued.statement.version, statementAccepted: true };
}
