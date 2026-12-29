// Upgrade suites permanently replay the 2026 release history. The seed suites are temporary until Wave 7 fixes the seed.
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
  'installation/seed',
  'installation/seed-bootstrap',
  'installation/seed-rerun',
  'installation/seed-emergency-seat',
].map((suite) => `test/integration/${suite}.integration-spec.ts`);

const serial = ['test/integration/_serial/seed-check-runtime.integration-spec.ts'];

module.exports = { parallel, serial };
