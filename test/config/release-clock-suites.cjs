// Upgrade suites permanently replay the 2026 release history on the 2026-12-26 runner clock. Seed suites run on the real clock.
const parallel = [
  'budgets/budget-lifecycle-upgrade',
  'catalog/contract-fields-migration',
  'devices/devices-register-schema',
  'identity-access/direct-roles-preflight',
  'organization/cost-center-link-preflight',
  'platform/final-release-upgrade',
  'platform/finance-invoices-upgrade',
  'requests/one-step-routing-migration',
  'requests/term-until-year-end-migration',
  'requests/year-start-commitments-migration',
].map((suite) => `test/integration/${suite}.integration-spec.ts`);

const serial = [];

module.exports = { parallel, serial };
