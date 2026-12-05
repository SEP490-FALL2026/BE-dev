import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../../infrastructure/database/transaction-runner';
import { RegistryRepo, type RegistrationRecord } from '../registry.repo';

export interface CollectorRegistrationFacts extends RegistrationRecord {
  retiredAt: Date | null;
}

export interface CollectorCredentialFacts {
  organizationId: string;
  lastAcceptedAt: Date | null;
}

@Injectable()
export class CollectorBackdateRepo {
  constructor(private readonly registry: RegistryRepo) {}

  async lockRegistration(tx: DbTx, id: string): Promise<CollectorRegistrationFacts | null> {
    const registration = await this.registry.lockRegistrationChain(tx, id);
    if (!registration) return null;
    const device = await this.registry.findDevice(registration.deviceId, tx);
    return device ? { ...registration, retiredAt: device.retiredAt } : null;
  }

  async lockCredential(tx: DbTx, id: string): Promise<CollectorCredentialFacts | null> {
    const credential = await tx.deviceCredential.findUnique({ where: { id }, select: { registrationId: true } });
    if (!credential || !(await this.registry.lockRegistrationChain(tx, credential.registrationId))) return null;
    const rows = await tx.$queryRaw<CollectorCredentialFacts[]>`
      SELECT organization_id AS "organizationId", last_accepted_at AS "lastAcceptedAt"
      FROM device_credentials WHERE id = ${id}::uuid FOR UPDATE`;
    return rows[0] ?? null;
  }

  async setCollectionStart(tx: DbTx, id: string, from: Date): Promise<void> {
    await tx.deviceRegistration.update({ where: { id }, data: { acknowledgedFrom: from } });
  }

  async setLastAccepted(tx: DbTx, id: string, at: Date): Promise<void> {
    await tx.deviceCredential.update({ where: { id }, data: { lastAcceptedAt: at } });
  }
}
