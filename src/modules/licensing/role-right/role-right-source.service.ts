import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { CatalogApi } from '../../catalog/public/catalog.api';
import { LicenseLotApi } from '../../catalog/public/license-lot.api';
import { LicenseLotStockApi } from '../../catalog/public/license-lot-stock.api';
import { SeatLedgerApi } from '../../catalog/public/seat-ledger.api';
import { SubscriptionPeriodApi } from '../../catalog/public/subscription-period.api';
import { nextPeriodStart } from '../assignment/assignment.policy';
import { LicenseKeyAssignmentService } from '../license-key/license-key-assignment.service';
import { LicenseKeyRepo } from '../license-key/license-key.repo';
import { SharedPoolService } from '../shared-pool/shared-pool.service';
import type { RoleRightGrantDto } from './role-right.dto';
import { RoleRightError } from './role-right.errors';

type SourceInput = RoleRightGrantDto['source'];
type Source = {
  organizationId: string;
  planId: string;
} & (
  | { kind: 'SUBSCRIPTION_LINE'; id: string; subscriptionId: string }
  | { kind: 'LICENSE_LOT'; id: string; subscriptionId: null }
);

@Injectable()
export class RoleRightSourceService {
  constructor(
    private readonly catalog: CatalogApi,
    private readonly ledger: SeatLedgerApi,
    private readonly periods: SubscriptionPeriodApi,
    private readonly pool: SharedPoolService,
    private readonly lots: LicenseLotApi,
    private readonly lotStock: LicenseLotStockApi,
    private readonly keys: LicenseKeyRepo,
    private readonly keyAssignments: LicenseKeyAssignmentService,
  ) {}

  async read(tx: DbTx, input: SourceInput): Promise<Source> {
    if (input.kind === 'LICENSE_LOT') {
      const lot = await this.lots.findLot(input.licenseLotId, tx);
      if (!lot) throw new RoleRightError({ code: 'SOURCE_NOT_FOUND' });

      return {
        kind: input.kind,
        id: lot.id,
        subscriptionId: null,
        planId: lot.planId,
        organizationId: lot.organizationId,
      };
    }
    const context = await this.ledger.findWithPurchaseContext(input.subscriptionLineId, tx);
    if (!context) throw new RoleRightError({ code: 'SOURCE_NOT_FOUND' });

    return {
      kind: input.kind,
      id: context.line.id,
      subscriptionId: context.period.id,
      planId: context.plan.id,
      organizationId: context.period.organizationId,
    };
  }

  async lock(tx: DbTx, actor: AuthenticatedPrincipal, source: Source, today: BusinessDate): Promise<string | null> {
    if (source.kind === 'LICENSE_LOT') return this.lockLotKey(tx, actor, source.id);

    const target = await this.catalog.lockSeatTarget(tx, {
      subscriptionId: source.subscriptionId,
      planId: source.planId,
      servingOn: today,
    });
    if (!target || target.subscriptionLineId !== source.id || target.status !== 'ACTIVE') {
      throw new RoleRightError({ code: 'SOURCE_NOT_POOL', reason: 'LINE_NOT_SERVING' });
    }
    if (target.responsibleItAdminEmployeeId !== actor.employeeId) throw new RoleRightError({ code: 'FORBIDDEN' });
    if (target.applicationStatus === 'RETIRED') {
      throw new RoleRightError({ code: 'SOURCE_NOT_POOL', reason: 'APPLICATION_RETIRED' });
    }
    if (target.seatCounting !== 'FIXED')
      throw new RoleRightError({ code: 'SOURCE_NOT_POOL', reason: 'MEMBER_COUNTED' });
    if (await this.pool.isEnding(tx, source.subscriptionId)) {
      throw new RoleRightError({ code: 'SOURCE_NOT_POOL', reason: 'SUBSCRIPTION_ENDING' });
    }
    const [period] = await this.periods.getPeriods([source.subscriptionId], tx);
    if (period?.renewedById) {
      const [next] = await this.periods.getPeriods([period.renewedById], tx);
      const start = nextPeriodStart(next, today);
      if (start) throw new RoleRightError({ code: 'NEXT_PERIOD_RECORDED', nextPeriodStart: start });
    }

    return null;
  }

  async assignKey(
    tx: DbTx,
    actor: AuthenticatedPrincipal,
    source: Extract<Source, { kind: 'LICENSE_LOT' }>,
    assignmentId: string,
    licenseKeyId: string,
  ): Promise<void> {
    await this.keyAssignments.assign(tx, actor, {
      organizationId: source.organizationId,
      licenseKeyId,
      assignmentId,
      subscriptionId: null,
      licenseLotId: source.id,
    });
  }

  private async lockLotKey(tx: DbTx, actor: AuthenticatedPrincipal, lotId: string): Promise<string> {
    const lot = await this.lots.lockLot(tx, lotId);
    if (!lot) throw new RoleRightError({ code: 'SOURCE_NOT_FOUND' });
    if (lot.responsibleItAdminEmployeeId !== actor.employeeId) throw new RoleRightError({ code: 'FORBIDDEN' });
    if (lot.applicationStatus !== 'APPROVED') {
      throw new RoleRightError({ code: 'SOURCE_NOT_POOL', reason: 'APPLICATION_RETIRED' });
    }
    if (lot.planProvisioningType !== 'K4' || lot.keyBinding !== 'ACCOUNT') {
      throw new RoleRightError({ code: 'SOURCE_NOT_POOL', reason: 'NOT_ACCOUNT_KEY' });
    }
    if (lot.purpose === 'REQUEST')
      throw new RoleRightError({ code: 'NO_FREE_SEAT', reason: 'LOT_RESERVED_FOR_REQUEST' });

    const candidates = await this.lotStock.accountLotCandidates(lot.planId, undefined, tx);
    const match = candidates.find((candidate) => candidate.id === lotId);
    if (!match || match.grantable <= 0) throw new RoleRightError({ code: 'NO_FREE_SEAT', reason: 'NO_FREE_KEY' });
    const key = await this.keys.lockFreeOfLot(tx, lotId);
    if (!key) throw new RoleRightError({ code: 'NO_FREE_SEAT', reason: 'NO_FREE_KEY' });

    return key.id;
  }
}
