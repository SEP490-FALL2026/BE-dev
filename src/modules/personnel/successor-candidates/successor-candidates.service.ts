import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { TransactionRunner } from '../../../infrastructure/database/transaction-runner';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import { successorCandidateRefusal } from '../personnel-successor.policy';
import { TransferGuardService } from '../transfer/transfer-guard.service';
import type { SuccessorCandidatesWire } from './successor-candidates.dto';

@Injectable()
export class SuccessorCandidatesService {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly organizationReads: OrganizationReadApi,
    private readonly guard: TransferGuardService,
  ) {}

  list(departmentId: string, leavingEmployeeId: string, on: BusinessDate): Promise<SuccessorCandidatesWire | null> {
    return this.runner.run(async (tx) => {
      const members = await this.organizationReads.getDepartmentMemberIds(departmentId, on, tx);
      if (members === null) return null;

      const head = await this.organizationReads.getHeadedDepartment(leavingEmployeeId, on, tx);
      if (head?.departmentId !== departmentId) return { required: false, candidates: [] };

      const candidates: SuccessorCandidatesWire['candidates'] = [];
      for (const candidateId of members) {
        if (candidateId === leavingEmployeeId) continue;
        const candidate = await this.guard.successorCandidate(tx, {
          candidateId,
          transfereeId: leavingEmployeeId,
          oldDepartmentId: departmentId,
          day: on,
          lock: false,
        });
        if (candidate && successorCandidateRefusal(candidate.facts) === null) candidates.push(candidate.item);
      }

      candidates.sort((left, right) => left.employeeCode.localeCompare(right.employeeCode));
      return { required: true, candidates };
    });
  }
}
