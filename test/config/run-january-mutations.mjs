import { MUTANTS, runTargetedMutations } from '../../scripts/verify/targeted-mutation.mjs';

const config = 'test/config/jest.integration.cjs';
const sweep = 'test/integration/budgets/transfer-grace-sweep-ledger.integration-spec.ts';
const preview = 'test/integration/requests/access-request-preview.integration-spec.ts';

MUTANTS.splice(
  0,
  MUTANTS.length,
  {
    id: 'MUT-L1a',
    file: sweep,
    before: [
      '      await h.ctx.sql.query(',
      '        `UPDATE budget_commitment_months SET released_minor = 0',
      '          WHERE commitment_id IN (SELECT id FROM budget_commitments WHERE request_id = $1)`,',
      '        [requestId],',
      '      );',
    ].join('\n'),
    after: '',
    probes: [{ config, file: sweep, name: 'D-87 end to end' }],
  },
  {
    id: 'MUT-L1b',
    file: 'src/modules/requests/access-request/pricing.policy.ts',
    before: "if (input.provisioningType === 'K2') return calendarMonthsIn({ start, lastHeldOn: input.endDate, year });",
    after: "if (input.provisioningType === 'K2') return monthsBeginningIn({ start, end: input.endDate, year });",
    probes: [
      { config, file: preview, name: 'shows the amount' },
      { config, file: preview, name: 'with a tax profile' },
    ],
  },
);

const summary = await runTargetedMutations();
console.log(JSON.stringify(summary, null, 2));
if (
  summary.status !== 'KILLED' ||
  summary.results.some(({ probes }) => probes.some(({ status }) => status !== 'KILLED'))
) {
  process.exitCode = 1;
}
