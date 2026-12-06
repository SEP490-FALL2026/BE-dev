import type { Client } from 'pg';
import type { EvidencePurpose, ProvisioningEvidencePurpose } from '../../src/modules/catalog/public/catalog.types';
import type { ApiAccount } from './api-accounts';

export type EvidenceFixturePurpose = EvidencePurpose | ProvisioningEvidencePurpose | 'PURCHASE_DOCUMENT';
type Account = Pick<ApiAccount, 'appUserId' | 'email'>;
interface PendingEvidence {
  organizationId: string;
  appUserId: string;
  purpose: EvidenceFixturePurpose;
}

async function insertPendingFiles(sql: Client, input: PendingEvidence, count: number): Promise<string[]> {
  const { rows } = await sql.query<{ id: string }>(
    `INSERT INTO document_attachments
       (id, organization_id, uploaded_by_app_user_id, purpose, status, file_name, content_type, size_bytes,
        object_key, final_object_key)
     SELECT id, $1::uuid, $2::uuid, $3::"DocumentPurpose", 'PENDING_ATTACH', 'evidence.pdf', 'application/pdf', 64,
            'evidence-fixtures/pending/' || id, 'evidence-fixtures/final/' || id
       FROM (SELECT gen_random_uuid() AS id FROM generate_series(1, $4::int)) files
     RETURNING id`,
    [input.organizationId, input.appUserId, input.purpose, count],
  );
  return rows.map(({ id }) => id);
}

export async function insertPendingEvidence(sql: Client, input: PendingEvidence): Promise<string> {
  return (await insertPendingFiles(sql, input, 1))[0];
}

export function insertProvisioningEvidenceFor(
  harness: { ctx: { sql: Client }; seed: { organizationId: string } },
  account: Account,
): Promise<string> {
  return insertPendingEvidence(harness.ctx.sql, {
    organizationId: harness.seed.organizationId,
    appUserId: account.appUserId,
    purpose: 'PROVISIONING_EVIDENCE',
  });
}

/** Each test database owns its pool. Refills replace only the IDs handed out since the last test. */
export class EvidencePool {
  private readonly accounts = new Map<string, Map<EvidenceFixturePurpose, string[]>>();

  constructor(
    private readonly sql: Client,
    private readonly organizationId: string,
    private readonly purposes: readonly EvidenceFixturePurpose[],
    private readonly capacity = 8,
  ) {}

  async add(account: Account): Promise<void> {
    const files = new Map(this.purposes.map((purpose) => [purpose, [] as string[]]));
    await this.fill(account.appUserId, files);
    this.accounts.set(account.appUserId, files);
  }

  private async fill(appUserId: string, files: Map<EvidenceFixturePurpose, string[]>): Promise<void> {
    for (const [purpose, ids] of files) {
      const count = this.capacity - ids.length;
      if (count > 0) {
        ids.push(
          ...(await insertPendingFiles(this.sql, { organizationId: this.organizationId, appUserId, purpose }, count)),
        );
      }
    }
  }

  async refill(): Promise<void> {
    for (const [appUserId, files] of this.accounts) await this.fill(appUserId, files);
  }

  take(account: Account, purpose: EvidenceFixturePurpose): string {
    const ids = this.accounts.get(account.appUserId)?.get(purpose);
    if (!ids) throw new Error(`EvidencePool: account ${account.email} not pooled for ${purpose}`);
    const id = ids.pop();
    if (!id)
      throw new Error(`EvidencePool: account ${account.email} for ${purpose} pool exhausted (K=${this.capacity})`);
    return id;
  }

  withFiles(body: object, account: Account, purpose: EvidenceFixturePurpose): object {
    return 'evidenceDocumentIds' in body || !this.accounts.has(account.appUserId)
      ? body
      : { ...body, evidenceDocumentIds: [this.take(account, purpose)] };
  }
}

export const activeEvidencePools = new Set<EvidencePool>();
