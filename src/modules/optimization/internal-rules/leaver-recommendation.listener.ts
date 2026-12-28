import { Injectable, OnModuleInit } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import {
  PersonnelFileHookContributions,
  type PersonnelFileEvent,
} from '../../personnel/public/personnel.extension-points';
import { InternalRulesG2Service } from './internal-rules-g2.service';

const LEAVER_RECOMMENDATION_LISTENER = 'optimization.leaver-recommendation';

/** Replaces leave-paused G3/G4 recommendations with G2 inside the offboarding departure transaction (#57). */
@Injectable()
export class LeaverRecommendationListener implements OnModuleInit {
  static readonly binds = [PersonnelFileHookContributions] as const;

  constructor(
    private readonly hooks: PersonnelFileHookContributions,
    private readonly g2: InternalRulesG2Service,
    private readonly organizationReads: OrganizationReadApi,
  ) {}

  onModuleInit(): void {
    this.hooks.add(LEAVER_RECOMMENDATION_LISTENER, {
      onRecorded: () => Promise.resolve(),
      onDueChanged: () => Promise.resolve(),
      onCancelled: () => Promise.resolve(),
      onLeft: (tx, event) => this.onLeft(tx, event),
    });
  }

  private async onLeft(tx: DbTx, event: PersonnelFileEvent): Promise<void> {
    if (event.fileKind !== 'OFFBOARDING') return;
    const organization = await this.organizationReads.getOrganization(tx);
    if (!organization) return;
    const now = new Date();
    const today = await this.organizationReads.businessToday(now, tx);
    await this.g2.replacePausedOfLeaver(tx, {
      organizationId: organization.id,
      employeeId: event.employeeId,
      today,
      now,
    });
  }
}
