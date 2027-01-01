import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { DeviceActivationCloseService } from '../device-activation/device-activation-close.service';
import { DeviceActivationQueryService } from '../device-activation/device-activation-query.service';
import { DeviceActivationRepo } from '../device-activation/device-activation.repo';
import { DeviceActivationService } from '../device-activation/device-activation.service';
import type {
  ActivationPageFilter,
  ActivationPageResult,
  ActivationRecord,
  CloseActivationInput,
  CloseAllDeviceActivationsInput,
  MoveActivationInput,
  OpenActivationByKeyInput,
  OpenActivationInput,
  OpenedActivation,
} from '../device-activation/device-activation.types';
import type { PersonalDeviceRight } from './licensing.types';

/**
 * Public facade for machine software activations (`DEVICE_KEY` and `DEVICE_BUNDLED`), callable by `devices`.
 * Callers hold the device lock before entering write methods and execute within an existing transaction.
 */
@Injectable()
export class LicensingDeviceActivationApi {
  constructor(
    private readonly service: DeviceActivationService,
    private readonly closer: DeviceActivationCloseService,
    private readonly queries: DeviceActivationQueryService,
    private readonly repo: DeviceActivationRepo,
    private readonly catalog: CatalogApi,
  ) {}

  open(tx: DbTx, input: OpenActivationInput): Promise<OpenedActivation> {
    return this.service.open(tx, input);
  }

  openByKey(tx: DbTx, input: OpenActivationByKeyInput): Promise<OpenedActivation> {
    return this.service.openByKey(tx, input);
  }

  close(tx: DbTx, input: CloseActivationInput): Promise<ActivationRecord> {
    return this.closer.close(tx, input);
  }

  move(tx: DbTx, input: MoveActivationInput): Promise<OpenedActivation> {
    return this.closer.move(tx, input);
  }

  closeAllOfDevice(tx: DbTx, input: CloseAllDeviceActivationsInput): Promise<ActivationRecord[]> {
    return this.closer.closeAllOfDevice(tx, input);
  }

  find(activationId: string, tx?: DbTx): Promise<ActivationRecord | null> {
    return this.queries.find(activationId, tx);
  }

  /**
   * Resolves the purchase of each key, keyed by `licenseKeyId`, without locking; missing keys are omitted. The purchase of a key is its lot (a lot born
   * from a perpetual purchase has the id of that subscription); the name `subscriptionId` of the wave-2 signature is kept.
   */
  keySubscriptionIds(licenseKeyIds: readonly string[], tx?: DbTx): Promise<Map<string, string>> {
    return this.queries.keySubscriptionIds(licenseKeyIds, tx);
  }

  openOfDevice(deviceId: string, tx?: DbTx): Promise<ActivationRecord[]> {
    return this.queries.openOfDevice(deviceId, tx);
  }

  hasKeyActivationHistory(deviceId: string, tx?: DbTx): Promise<boolean> {
    return this.queries.hasKeyActivationHistory(deviceId, tx);
  }

  page(
    filter: ActivationPageFilter,
    pagination: { skip: number; take: number },
    tx?: DbTx,
  ): Promise<ActivationPageResult> {
    return this.queries.page(filter, pagination, tx);
  }

  openPlansOfDevices(deviceIds: readonly string[], tx?: DbTx): Promise<Map<string, string[]>> {
    return this.repo.openPlansOfDevices(deviceIds, tx);
  }

  /** Open machine rights on `deviceIds` for personal-data export (`QĐ-116p`). */
  async openRightsOfDevices(deviceIds: readonly string[], tx?: DbTx): Promise<PersonalDeviceRight[]> {
    const rows = await this.repo.openRightsOfDevices(deviceIds, tx);
    if (rows.length === 0) return [];
    const plans = await this.catalog.getPlanSummariesWithLogo([...new Set(rows.map((r) => r.planId))], tx);
    const byPlan = new Map(plans.map((p) => [p.planId, p]));

    return rows.map((row) => {
      const plan = byPlan.get(row.planId);
      return {
        deviceId: row.deviceId,
        applicationName: plan?.applicationName ?? '',
        planName: plan?.planName ?? '',
        bindingKind: row.bindingKind,
        activatedOn: row.activatedOn,
      };
    });
  }
}
