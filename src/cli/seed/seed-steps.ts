import type { DemoStep } from './demo-run.types';
import type { DemoFixture } from './fixture/demo-fixture.types';
import { SHARED_DEMO_V4 } from './fixture/shared-demo-v4';
import { SHARED_DEMO_V5 } from './fixture/shared-demo-v5';
import { ASSET_STEPS } from './steps/assets.steps';
import { BASELINE_STEPS } from './steps/baseline.steps';
import { budgetSteps } from './steps/budget.steps';
import { CATALOG_EXTRA_STEPS } from './steps/catalog-extra.steps';
import { CATALOG_STEPS, SEAT_PURCHASE_STEPS } from './steps/catalog.steps';
import { CATALOG_LOT_STEPS } from './steps/catalog-lots.steps';
import { DEMO_STEPS } from './steps/demo.steps';
import { DEMO_DOCUMENT_STEPS } from './steps/demo-documents.steps';
import { DEVICE_INITIAL_STEPS, DEVICE_STEPS } from './steps/devices.steps';
import { NEW_DEVICE_STEPS } from './steps/device-new.steps';
import { DEPARTMENT_SUBSTITUTE_STEPS } from './steps/department-substitutes.steps';
import { COLLECTOR_STEPS } from './steps/collector.steps';
import { STOP_REQUEST_STEPS } from './steps/device-stops.steps';
import { aiAnalysisSteps } from './steps/ai-analysis.steps';
import { draftSteps, extraSteps } from './steps/extras.steps';
import { FINANCE_STEPS } from './steps/finance.steps';
import { ORGANIZATION_STEPS } from './steps/organization.steps';
import { PEOPLE_ADMIN_STEPS } from './steps/people-admin.steps';
import { NOTICE_STEPS } from './steps/notices.steps';
import { ABRUPT_DEPARTURE_STEPS, ABRUPT_REVOCATION_STEPS, PERSONNEL_STEPS } from './steps/personnel.steps';
import { requestSteps, stepKeyOf } from './steps/request.steps';
import { SAAS_ISSUE_STEPS } from './steps/saas-issues.steps';
import { RETURN_STEPS } from './steps/returns.steps';
import { RENEWAL_STEPS } from './steps/renewals.steps';
import { SOFTWARE_LIST_STEPS } from './steps/software-list.steps';
import { USAGE_STEPS } from './steps/usage.steps';

/** The fixtures the command knows, by id. A new version of the data is a new entry, never an edit of an applied one. */
export const DEMO_FIXTURES: Readonly<Record<string, DemoFixture>> = {
  [SHARED_DEMO_V4.id]: SHARED_DEMO_V4,
  [SHARED_DEMO_V5.id]: SHARED_DEMO_V5,
};

const pick = (key: string): DemoStep => {
  const found = FINANCE_STEPS.find((candidate) => candidate.key === key);
  if (!found) throw new Error(`Unknown step ${key}`);

  return found;
};

/**
 * Steps that freeze what they read once written (the target of SBF-20, the snapshots of the monthly closes): they also need every request of the
 * fixture, so a request left in conflict blocks them instead of being frozen into a figure a later `--continue` can no longer correct.
 */
const AFTER_EVERY_REQUEST: ReadonlySet<string> = new Set(['renewals.adjustments', 'demo.budget-reviews']);

function afterRequests(steps: readonly DemoStep[], fixture: DemoFixture): DemoStep[] {
  return steps.map((step) =>
    AFTER_EVERY_REQUEST.has(step.key)
      ? { ...step, needs: [...step.needs, ...fixture.requests.map(({ key }) => `requests.${key}`)] }
      : step,
  );
}

/**
 * Steps written for the data of v4 (a request, a person or a subscription of it is named in the step). v5 leaves them out until its own
 * package writes the step it needs (D-13); each package of the wave takes its names out of this set.
 */
const V4_ONLY_STEPS: ReadonlySet<string> = new Set([
  'requests.draft',
  'catalog.seat-purchases',
  'catalog.retirement',
  'personnel.notices',
  'requests.returns',
  'saas.issues',
  'devices.initial-records',
  'devices.registry',
  'devices.acknowledgements',
  'devices.collector',
  'devices.stop-requests',
  'devices.new-machines',
  'devices.allowlist',
  'devices.notice',
  'personnel.department-substitutes',
  'ai.short-reason',
  'ai.analysis-levels',
  'demo.budget-adjustments',
  'demo.out-of-process',
  'demo.machine-account',
  'demo.renewal',
  'demo.contracts',
  'demo.purchase-invoices',
  'demo.budget-reviews',
  'demo.policy-reacknowledgement',
]);

/** Steps only the data of v5 needs: v4 never ran them and its tests do not expect them. */
const V5_ONLY_STEPS: ReadonlySet<string> = new Set(['personnel.abrupt-revocations']);

/** v5 reuses the generic steps and drops what only v4 can run; a need on a step that is not in the list is dropped with it. */
function forFixture(steps: DemoStep[], fixture: DemoFixture): DemoStep[] {
  if (fixture.id !== SHARED_DEMO_V5.id) return steps.filter((step) => !V5_ONLY_STEPS.has(step.key));
  const kept = steps.filter((step) => !V4_ONLY_STEPS.has(step.key));
  const keys = new Set(kept.map((step) => step.key));
  const ofAbruptLeaver = fixture.requests
    .filter((request) => request.requester === fixture.abruptDeparture.employee && !request.phase)
    .map(stepKeyOf);

  return kept.map((step) => ({
    ...step,
    // The sudden departure comes after every Request the person sent (a job cancels them), whatever their keys are.
    needs: [
      ...step.needs.filter((key) => keys.has(key)),
      ...(step.key === 'personnel.abrupt-departure' ? ofAbruptLeaver : []),
    ],
  }));
}

/** The steps of a fixture in an order where every step comes after the steps it needs. */
export function demoSteps(fixture: DemoFixture): DemoStep[] {
  return forFixture(allSteps(fixture), fixture);
}

function allSteps(fixture: DemoFixture): DemoStep[] {
  return [
    ...ORGANIZATION_STEPS,
    ...PEOPLE_ADMIN_STEPS,
    pick('finance.cost-centers'),
    ...CATALOG_STEPS,
    ...CATALOG_LOT_STEPS,
    ...CATALOG_EXTRA_STEPS,
    pick('finance.tax-profile'),
    // Before the baseline closes (S-14): the keys with the activations they already had, then the old machines that ran them. After it, the
    // initial record and an import of activations already used are refused (the installation phase is over).
    ...ASSET_STEPS,
    ...DEVICE_INITIAL_STEPS,
    ...BASELINE_STEPS,
    ...SOFTWARE_LIST_STEPS,
    pick('budget.cycles'),
    ...budgetSteps(),
    ...requestSteps(fixture.requests.filter((request) => request.target !== 'CANCELLED')),
    ...SEAT_PURCHASE_STEPS,
    ...RETURN_STEPS,
    ...SAAS_ISSUE_STEPS,
    ...extraSteps(),
    ...draftSteps(),
    // The machines handed to the two people who leave come before their records of departure, which look for an open registration to take back.
    ...NEW_DEVICE_STEPS,
    ...PERSONNEL_STEPS,
    ...DEPARTMENT_SUBSTITUTE_STEPS,
    ...NOTICE_STEPS,
    ...ABRUPT_DEPARTURE_STEPS,
    ...ABRUPT_REVOCATION_STEPS,
    // Closed by the IT Admin once the departure is recorded: the person the request was for has left.
    ...requestSteps(fixture.requests.filter((request) => request.target === 'CANCELLED')),
    ...USAGE_STEPS,
    ...afterRequests(RENEWAL_STEPS, fixture),
    ...DEVICE_STEPS,
    ...COLLECTOR_STEPS,
    ...STOP_REQUEST_STEPS,
    ...aiAnalysisSteps(fixture),
    // Last: the invoices, the closes of the months and the adjustments read what the requests and seats above hold; the policy published
    // again changes the version every checklist answers, so it comes after every decision of the dataset.
    ...DEMO_DOCUMENT_STEPS,
    ...afterRequests(DEMO_STEPS, fixture),
  ];
}
