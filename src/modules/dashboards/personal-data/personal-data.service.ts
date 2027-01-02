import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { AccountRateLimiter } from '../../../infrastructure/security/account-rate-limit';
import type { AuthenticatedPrincipal } from '../../../infrastructure/security/tokens/access-token-verifier.port';
import { AuditApi } from '../../audit/public/audit.api';
import { PersonalDataFactsService, type PersonalDataPayload } from './personal-data-facts.service';
import { PersonalDataRateLimitedError } from './personal-data.errors';

export type { PersonalDataPayload };

export const PERSONAL_DATA_EXPORT_LIMIT = 5;
export const PERSONAL_DATA_EXPORT_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface PersonalDataExportFile {
  fileName: string;
  data: PersonalDataPayload;
}

/** Exports the caller's own personal data JSON (`QĐ-121c`, `D24-16`), rate-limited to 5 times per 24 hours. */
@Injectable()
export class PersonalDataService {
  constructor(
    private readonly facts: PersonalDataFactsService,
    private readonly audit: AuditApi,
    private readonly runner: TransactionRunner,
    private readonly rateLimiter: AccountRateLimiter,
  ) {}

  async export(actor: AuthenticatedPrincipal): Promise<PersonalDataExportFile> {
    const quota = await this.rateLimiter.consume({
      bucket: 'personal-data-export',
      appUserId: actor.appUserId,
      limit: PERSONAL_DATA_EXPORT_LIMIT,
      windowMs: PERSONAL_DATA_EXPORT_WINDOW_MS,
    });
    if (!quota.allowed) {
      throw new PersonalDataRateLimitedError(Math.max(1, Math.ceil(quota.retryAfterMs / 1000)));
    }

    const { organizationId, employeeCode, data } = await this.facts.readFor(actor.appUserId, actor.employeeId);

    await this.runner.run(async (tx) => {
      await this.audit.record(tx, {
        organizationId,
        actorKind: 'USER',
        actorAppUserId: actor.appUserId,
        actorRoles: actor.roles,
        action: 'PERSONAL_DATA.EXPORTED',
        resourceType: 'Employee',
        resourceId: actor.employeeId,
        after: {
          departments: data.departments.length,
          rights: data.rights.length,
          deviceRights: data.deviceRights.length,
          requests: data.requests.length,
          devices: data.devices.length,
          usageDays: data.usageDays.length,
          vendorUsage: data.vendorUsage.length,
        },
        correlationId: actor.sessionId,
      });
    });

    return {
      fileName: `personal-data-${employeeCode}.json`,
      data,
    };
  }
}
