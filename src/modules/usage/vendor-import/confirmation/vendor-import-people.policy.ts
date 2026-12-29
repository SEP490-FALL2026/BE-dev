import type { BusinessDate } from '../../../../core/business-date';
import type { EvidenceMatchMethod } from '../../public/usage-evidence.types';

export function memberFindingOf(input: {
  capMemberList: boolean;
  matchedBy: EvidenceMatchMethod;
  windowTo: BusinessDate;
  coveredFromWindowToToday: boolean;
  declaredAdmin: boolean;
}): { kind: 'MEMBER'; memberOn: BusinessDate } | null {
  if (
    !input.capMemberList ||
    input.matchedBy === 'ALIAS_RULE' ||
    input.coveredFromWindowToToday ||
    input.declaredAdmin
  ) {
    return null;
  }

  return { kind: 'MEMBER', memberOn: input.windowTo };
}
