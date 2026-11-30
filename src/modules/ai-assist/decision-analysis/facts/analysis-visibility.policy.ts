export type AnalysisRole = 'NEED' | 'SPEND' | 'SPEND_ONE_STEP';

const common = ['SAME_GROUP_HELD', 'BUDGET_AFTER', 'STOCK_FREE', 'TERM', 'DATA_MISSING'];
const spend = ['EQUIVALENT_ASSESSED', 'RESERVE_USED', 'TERM_CROSS_YEAR'];

const visible: Record<AnalysisRole, ReadonlySet<string>> = {
  NEED: new Set([...common, 'SAME_GROUP_OPEN', 'DEPT_HAS_EQUIVALENT', 'EXISTING_UNUSED']),
  SPEND: new Set([...common, ...spend]),
  SPEND_ONE_STEP: new Set([...common, ...spend, 'SAME_GROUP_OPEN']),
};

export function filterByRole<T extends { code: string }>(facts: readonly T[], role: AnalysisRole): T[] {
  return facts.filter((fact) => visible[role].has(fact.code));
}
