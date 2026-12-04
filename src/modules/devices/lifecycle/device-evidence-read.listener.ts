import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { EvidenceReadAccess, type EvidenceOwnerReader } from '../../catalog/public/catalog.extension-points';
import { IdentityAccessApi } from '../../identity-access/public/identity-access.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { EmployeeNotStartedError } from '../../organization/public/organization.errors';
import { RegistryRepo } from '../registry/registry.repo';
import { DeviceNotInChargeError } from '../public/devices.errors';
import { requireLifecycleActor } from './lifecycle.mapper';

@Injectable()
export class DeviceEvidenceReadListener implements EvidenceOwnerReader, OnModuleInit {
  static readonly binds = [EvidenceReadAccess] as const;
  readonly kind = 'MANAGED_DEVICE';

  constructor(
    private readonly access: EvidenceReadAccess,
    private readonly registry: RegistryRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly identity: IdentityAccessApi,
  ) {}

  onModuleInit(): void {
    this.access.add('devices.evidence-read-access', this);
  }

  async canRead(actor: AuthenticatedPrincipal, ownerId: string, tx?: DbTx): Promise<boolean> {
    const device = await this.registry.findDevice(ownerId, tx);
    if (!device) return false;
    if (actor.roles.includes('SUPER_ADMIN')) return true;
    if (!actor.roles.includes('IT_ADMIN')) return false;

    const holder = await this.registry.findOpenRegistration(ownerId, tx);
    if (!holder) return true;
    const today = await this.organizationReads.businessToday(new Date(), tx);
    try {
      await requireLifecycleActor(
        tx,
        { organizationReads: this.organizationReads, identity: this.identity },
        {
          actorEmployeeId: actor.employeeId,
          today,
          deviceId: ownerId,
          oldHolderEmployeeId: holder.holderEmployeeId,
          recipientEmployeeId: null,
        },
      );
      return true;
    } catch (error) {
      if (error instanceof DeviceNotInChargeError || error instanceof EmployeeNotStartedError) return false;
      throw error;
    }
  }
}
