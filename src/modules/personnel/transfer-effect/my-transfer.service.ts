import { Injectable } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { MyTransferWire } from './transfer-effect.dto';
import { TransferEffectRepo } from './transfer-effect.repo';
import { TransferOldRightsService } from './transfer-old-rights.service';

/**
 * The effective, unclosed (`REVOKING`) transfer of the signed-in person: old and new departments, effective date,
 * and old-department rights not yet ended. Open to every signed-in account and only ever about the caller.
 */
@Injectable()
export class MyTransferService {
  constructor(
    private readonly effects: TransferEffectRepo,
    private readonly organizationReads: OrganizationReadApi,
    private readonly oldRights: TransferOldRightsService,
  ) {}

  async of(principal: AuthenticatedPrincipal): Promise<MyTransferWire> {
    const today = await this.organizationReads.businessToday();
    const found = await this.effects.findRevokingOf(principal.employeeId);
    if (found === null) return null;
    const places = new Map(
      (await this.organizationReads.getDepartmentBriefs([found.fromDepartmentId, found.toDepartmentId])).map(
        (department) => [department.id, department],
      ),
    );
    const place = (id: string) => ({
      department: { id, code: places.get(id)?.code ?? '', name: places.get(id)?.name ?? '' },
    });
    const rights = await this.oldRights.of({
      employeeId: principal.employeeId,
      effectiveOn: found.effectiveOn,
      closed: false,
      snapshot: found.snapshotBefore,
      today,
    });

    return {
      id: found.id,
      from: place(found.fromDepartmentId),
      to: place(found.toDepartmentId),
      effectiveOn: found.effectiveOn,
      rights: rights.filter((right) => right.state !== 'ENDED'),
    };
  }
}
