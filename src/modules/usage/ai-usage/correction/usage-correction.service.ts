import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../../core/business-date';
import { TransactionRunner, type DbTx } from '../../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../../audit/public/audit.api';
import { DevicesApi } from '../../../devices/public/devices.api';
import { DeviceNotFoundError } from '../../../devices/public/devices.errors';
import { NotificationsApi } from '../../../notifications/public/notifications.api';
import { OrganizationReadApi } from '../../../organization/public/organization-read.api';
import type { AiToolKey } from '../../allowlist/allowlist.policy';
import { usageAuditEvent } from '../../usage-audit-event.mapper';
import { UsageOverviewScopeService } from '../../usage-overview/usage-overview-scope.service';
import { AiUsageRepo } from '../ai-usage.repo';
import { UsageCorrectionForbiddenError, UsageCorrectionSelfChangeError } from './usage-correction.errors';

export interface UsageCorrectionInput {
  from: BusinessDate;
  to: BusinessDate;
  tool: AiToolKey;
  reason: string;
}

/**
 * Deletes erroneous collector AI usage days (and cascaded per-account rows) for a device within acting IT Admin scope (`SPEC-D6-I` I4).
 */
@Injectable()
export class UsageCorrectionService {
  constructor(
    private readonly devices: DevicesApi,
    private readonly scope: UsageOverviewScopeService,
    private readonly usage: AiUsageRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly audit: AuditApi,
    private readonly notifications: NotificationsApi,
    private readonly runner: TransactionRunner,
  ) {}

  async apply(
    actor: AuthenticatedPrincipal,
    deviceId: string,
    input: UsageCorrectionInput,
  ): Promise<{ deletedDays: number }> {
    const now = new Date();
    const organization = await this.organizationReads.getOrganization();
    if (!organization) throw new Error('Collector usage correction called before installation');

    return this.runner.run((tx) => this.applyInTx(tx, actor, organization.id, deviceId, input, now));
  }

  private async applyInTx(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    organizationId: string,
    deviceId: string,
    input: UsageCorrectionInput,
    now: Date,
  ): Promise<{ deletedDays: number }> {
    const actingRegistrations = await this.assertAllowed(tx, actor, deviceId, input);
    if (actingRegistrations.length === 0) return { deletedDays: 0 };
    const actingIds = actingRegistrations.map((reg) => reg.id);
    const { deletedCount: deletedDays, affectedRegistrationIds } = await this.usage.deleteDays(tx, {
      registrationIds: actingIds,
      tool: input.tool,
      from: input.from,
      to: input.to,
    });
    if (deletedDays === 0) return { deletedDays: 0 };

    await this.recordEffects(tx, {
      actor,
      organizationId,
      deviceId,
      input,
      actingRegistrations,
      affectedRegIds: affectedRegistrationIds,
      deletedDays,
      now,
    });
    return { deletedDays };
  }

  private async assertAllowed(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    deviceId: string,
    input: UsageCorrectionInput,
  ): Promise<ReadonlyArray<{ id: string; holderEmployeeId: string }>> {
    if (!(await this.devices.deviceExists(deviceId, tx))) throw new DeviceNotFoundError();
    const allRegistrations = await this.devices.registrationsOfDevice(deviceId, tx);
    const ownIds = allRegistrations.filter((reg) => reg.holderEmployeeId === actor.employeeId).map((reg) => reg.id);
    if (ownIds.length > 0) {
      const ownUsed = await this.usage.registrationsWithToolUsage(tx, {
        registrationIds: ownIds,
        tool: input.tool,
        from: input.from,
        to: input.to,
      });
      if (ownUsed.length > 0) throw new UsageCorrectionSelfChangeError();
    }
    const scopedRegistrations = await this.scope.actingRegistrationsOfDevice(actor, deviceId, tx);
    if (scopedRegistrations.length === 0) throw new UsageCorrectionForbiddenError();
    const ownIdSet = new Set(ownIds);
    return scopedRegistrations.filter((reg) => !ownIdSet.has(reg.id));
  }

  private async recordEffects(
    tx: DbTx,
    ctx: {
      actor: AuthenticatedPrincipal;
      organizationId: string;
      deviceId: string;
      input: UsageCorrectionInput;
      actingRegistrations: ReadonlyArray<{ id: string; holderEmployeeId: string }>;
      affectedRegIds: readonly string[];
      deletedDays: number;
      now: Date;
    },
  ): Promise<void> {
    const { actor, organizationId, deviceId, input, actingRegistrations, affectedRegIds, deletedDays, now } = ctx;
    await this.audit.record(
      tx,
      usageAuditEvent(actor, organizationId, 'COLLECTOR_DATA.CORRECTED', 'Device', deviceId, null, {
        tool: input.tool,
        from: input.from,
        to: input.to,
        deletedDays,
        reason: input.reason,
      }),
    );
    const holderByReg = new Map(actingRegistrations.map((reg) => [reg.id, reg.holderEmployeeId]));
    const recipients = [
      ...new Set(affectedRegIds.map((id) => holderByReg.get(id)).filter((id): id is string => !!id)),
    ].sort();
    const stamp = now.toISOString();
    for (const recipientEmployeeId of recipients) {
      await this.notifications.notifyInApp(tx, {
        organizationId,
        recipientEmployeeId,
        code: 'COLLECTOR_DATA_CORRECTED',
        subject: { type: 'DEVICE', id: deviceId },
        params: { deviceId, tool: input.tool, from: input.from, to: input.to, reason: input.reason },
        eventKey: `collector-data-corrected:${deviceId}:${actor.appUserId}:${stamp}:${recipientEmployeeId}`,
      });
    }
  }
}
