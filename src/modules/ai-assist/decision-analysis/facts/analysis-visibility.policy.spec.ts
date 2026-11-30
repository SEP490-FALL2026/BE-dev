import { filterByRole } from './analysis-visibility.policy';

const allFacts = [
  'SAME_GROUP_HELD',
  'SAME_GROUP_OPEN',
  'DEPT_HAS_EQUIVALENT',
  'EQUIVALENT_ASSESSED',
  'BUDGET_AFTER',
  'RESERVE_USED',
  'TERM_CROSS_YEAR',
  'STOCK_FREE',
  'EXISTING_UNUSED',
  'TERM',
  'DATA_MISSING',
] as const;

describe('filterByRole', () => {
  it.each([
    [
      'NEED',
      [
        'SAME_GROUP_HELD',
        'SAME_GROUP_OPEN',
        'DEPT_HAS_EQUIVALENT',
        'BUDGET_AFTER',
        'STOCK_FREE',
        'EXISTING_UNUSED',
        'TERM',
        'DATA_MISSING',
      ],
    ],
    [
      'SPEND',
      [
        'SAME_GROUP_HELD',
        'EQUIVALENT_ASSESSED',
        'BUDGET_AFTER',
        'RESERVE_USED',
        'TERM_CROSS_YEAR',
        'STOCK_FREE',
        'TERM',
        'DATA_MISSING',
      ],
    ],
    [
      'SPEND_ONE_STEP',
      [
        'SAME_GROUP_HELD',
        'SAME_GROUP_OPEN',
        'EQUIVALENT_ASSESSED',
        'BUDGET_AFTER',
        'RESERVE_USED',
        'TERM_CROSS_YEAR',
        'STOCK_FREE',
        'TERM',
        'DATA_MISSING',
      ],
    ],
  ] as const)('only shows facts visible during %s', (role, codes) => {
    const facts = allFacts.map((code) => ({ code, label: code }));
    expect(filterByRole(facts, role).map((fact) => fact.code)).toEqual(codes);
  });
});
