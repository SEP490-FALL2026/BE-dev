import type { DemoStep } from './demo-run.types';
import type { DemoFixture } from './fixture/demo-fixture.types';
import { blockedToday } from './fixture/personnel-facts';
import { SHARED_DEMO_V5 } from './fixture/shared-demo-v5';
import { ASSET_STEPS } from './steps/assets.steps';
import { BASELINE_STEPS } from './steps/baseline.steps';
import { BUDGET_ADJUSTMENT_REQUEST_STEPS } from './steps/budget-adjustment-requests.steps';
import { BUDGET_ADJUSTMENT_STEPS } from './steps/budget-adjustments.steps';
import { budgetLiteCapSteps } from './steps/budget-lite-cap.steps';
import { BUDGET_LITE_STOCK_STEPS } from './steps/budget-lite-stock.steps';
import { budgetSteps } from './steps/budget.steps';
import { CATALOG_EXTRA_STEPS } from './steps/catalog-extra.steps';
import { CATALOG_STEPS } from './steps/catalog.steps';
import { CATALOG_LOT_STEPS } from './steps/catalog-lots.steps';
import { DEMO_STEPS } from './steps/demo.steps';
import { DEMO_DOCUMENT_STEPS } from './steps/demo-documents.steps';
import { DEMO_INVOICE_PERIOD_STEPS } from './steps/demo-invoice-period.steps';
import { EMERGENCY_SEAT_STEP } from './steps/emergency-seat.steps';
import { DEMO_ACCOUNT_DEVICE_STEPS, DEVICE_INITIAL_STEPS, DEVICE_STEPS } from './steps/devices.steps';
import { NEW_DEVICE_STEPS } from './steps/device-new.steps';
import { COLLECTOR_STEPS, DEMO_ACCOUNT_COLLECTOR_STEPS } from './steps/collector.steps';
import { STOP_REQUEST_STEPS } from './steps/device-stops.steps';
import { aiAnalysisSteps } from './steps/ai-analysis.steps';
import { draftSteps } from './steps/extras.steps';
import { FINANCE_STEPS } from './steps/finance.steps';
import { HISTORY_BUDGETS_STEP, HISTORY_INVOICES_STEP, HISTORY_SEATS_STEP } from './steps/history.steps';
import { ORGANIZATION_STEPS } from './steps/organization.steps';
import { PEOPLE_ADMIN_STEPS } from './steps/people-admin.steps';
import { POLICY_ACK_STEPS } from './steps/policy-ack.steps';
import { NOTICE_STEPS } from './steps/notices.steps';
import {
  ABRUPT_DEPARTURE_STEPS,
  ABRUPT_REVOCATION_STEPS,
  PERSONNEL_STEPS,
  TRANSFER_REVOCATION_STEPS,
} from './steps/personnel.steps';
import { requestSteps, stepKeyOf } from './steps/request.steps';
import { SAAS_ISSUE_STEPS } from './steps/saas-issues.steps';
import { RETURN_STEPS } from './steps/returns.steps';
import { RENEWAL_STEPS } from './steps/renewals.steps';
import { SOFTWARE_LIST_STEPS } from './steps/software-list.steps';
import { USAGE_STEPS } from './steps/usage.steps';
import { MACHINE_ACCOUNT_STEPS } from './steps/machine-account.steps';

/** The fixtures the command knows, by id. A new version of the data is a new entry, never an edit of an applied one. */
export const DEMO_FIXTURES: Readonly<Record<string, DemoFixture>> = { [SHARED_DEMO_V5.id]: SHARED_DEMO_V5 };

const pick = (key: string): DemoStep => {
  const found = FINANCE_STEPS.find((candidate) => candidate.key === key);
  if (!found) throw new Error(`Unknown step ${key}`);

  return found;
};

/**
 * Steps that freeze what they read once written (the target of SBF-20, the snapshots of the monthly closes): they also need every request of the
 * fixture, so a request left in conflict blocks them instead of being frozen into a figure a later `--continue` can no longer correct.
 */
const AFTER_EVERY_REQUEST: ReadonlySet<string> = new Set([
  'renewals.adjustments',
  'demo.budget-reviews',
  'demo.budget-adjustments',
  'demo.budget-adjustment-requests',
  'demo.purchase-invoices',
]);

function afterRequests(steps: readonly DemoStep[], fixture: DemoFixture): DemoStep[] {
  return steps.map((step) =>
    AFTER_EVERY_REQUEST.has(step.key)
      ? { ...step, needs: [...step.needs, ...fixture.requests.map(({ key }) => `requests.${key}`)] }
      : step,
  );
}

/**
 * Steps v5 does not run: the close of the months and the signature of the quarters (`demo.budget-reviews`) read the whole year of spending, which a dataset
 * made on one day does not have (SEED-TABLE §3.9 "đèn kỳ chốt" is not seeded, D-37).
 */
const NOT_IN_V5: ReadonlySet<string> = new Set(['demo.budget-reviews']);

/** v5 leaves out the steps it does not run; a need on a step that is not in the list is dropped with it. */
function forFixture(steps: DemoStep[], fixture: DemoFixture): DemoStep[] {
  const kept = steps.filter((step) => !NOT_IN_V5.has(step.key));
  const keys = new Set(kept.map((step) => step.key));
  const ofAbruptLeaver = fixture.requests
    .filter((request) => request.requester === fixture.abruptDeparture.employee && !request.phase)
    .map(stepKeyOf);
  // The people whose access the `personnel` events block today (BLOCK_NOW): they send their Requests first, the record comes after (they cannot sign in then).
  const blockedInPersonnel = new Set(
    fixture.personnel
      .filter((event) => event.kind === 'OFFBOARDING' && blockedToday(fixture).has(event.employee))
      .map((event) => event.employee),
  );
  const ofBlockedInPersonnel = fixture.requests
    // A Request a job closes after the seed (R52, R53) must stand where the fixture puts it before the event that makes the job close it: a conflict
    // there must stop the event, or a rerun would send the Request after the event was recorded.
    .filter((request) => !request.phase && (blockedInPersonnel.has(request.requester) || request.closedBySystem))
    .map(stepKeyOf);

  return kept.map((step) => ({
    ...step,
    // The sudden departure comes after every Request the person sent (a job cancels them), whatever their keys are.
    needs: [
      ...step.needs.filter((key) => keys.has(key)),
      ...(step.key === 'personnel.abrupt-departure' ? ofAbruptLeaver : []),
      ...(step.key === 'personnel.events' ? [...ofBlockedInPersonnel, EMERGENCY_SEAT_STEP.key] : []),
    ],
  }));
}

/** The steps of a fixture in an order where every step comes after the steps it needs. */
export function demoSteps(fixture: DemoFixture): DemoStep[] {
  return forFixture(allSteps(fixture), fixture);
}

function allSteps(fixture: DemoFixture): DemoStep[] {
  // The policy with its two questions and the switches of the analysis come before the first Request: the cards are made when a Request reaches a step.
  const [policyStep, switchesStep, levelsStep] = aiAnalysisSteps(fixture);
  const hasHistory = fixture.subscriptions.some((sub) => Boolean(sub.history));
  const [yearBudgetStep, ...otherBudgetSteps] = budgetSteps();

  return [
    ...ORGANIZATION_STEPS,
    ...PEOPLE_ADMIN_STEPS,
    pick('finance.cost-centers'),
    ...CATALOG_STEPS,
    ...(hasHistory ? [HISTORY_SEATS_STEP] : []),
    ...CATALOG_LOT_STEPS,
    ...CATALOG_EXTRA_STEPS,
    pick('finance.tax-profile'),
    // Before the baseline closes (S-14): the keys with the activations they already had, then the old machines that ran them. After it, the
    // initial record and an import of activations already used are refused (the installation phase is over).
    ...ASSET_STEPS,
    ...DEVICE_INITIAL_STEPS,
    ...BASELINE_STEPS,
    ...SOFTWARE_LIST_STEPS,
    policyStep,
    switchesStep,
    pick('budget.cycles'),
    yearBudgetStep,
    ...(hasHistory ? [HISTORY_BUDGETS_STEP] : []),
    ...otherBudgetSteps,
    ...requestSteps(fixture.requests.filter((request) => request.target !== 'CANCELLED')),
    // budget-lite H2: the two Requests blocked by the cap of the reserve are judged on what the Requests above left of DES, before anything moves its
    // figures (returns, departures, the transfer of the adjustments).
    ...budgetLiteCapSteps(),
    ...RETURN_STEPS,
    ...SAAS_ISSUE_STEPS,
    ...draftSteps(),
    // The machines handed to the two people who leave come before their records of departure, which look for an open registration to take back.
    ...NEW_DEVICE_STEPS,
    EMERGENCY_SEAT_STEP,
    ...PERSONNEL_STEPS,
    ...TRANSFER_REVOCATION_STEPS,
    ...NOTICE_STEPS,
    ...ABRUPT_DEPARTURE_STEPS,
    ...ABRUPT_REVOCATION_STEPS,
    // Closed by the IT Admin once the departure is recorded: the person the request was for has left.
    ...requestSteps(fixture.requests.filter((request) => request.target === 'CANCELLED')),
    ...MACHINE_ACCOUNT_STEPS,
    ...DEMO_ACCOUNT_DEVICE_STEPS,
    ...DEMO_ACCOUNT_COLLECTOR_STEPS,
    ...USAGE_STEPS,
    ...afterRequests(RENEWAL_STEPS, fixture),
    ...DEVICE_STEPS,
    ...COLLECTOR_STEPS,
    ...STOP_REQUEST_STEPS,
    levelsStep,
    // Last: the invoices, the closes of the months and the adjustments read what the requests and seats above hold; the policy published
    // again changes the version every checklist answers, so it comes after every decision of the dataset.
    ...DEMO_DOCUMENT_STEPS,
    ...(hasHistory ? [HISTORY_INVOICES_STEP] : []),
    ...afterRequests([...BUDGET_ADJUSTMENT_STEPS, ...BUDGET_ADJUSTMENT_REQUEST_STEPS, ...DEMO_STEPS], fixture),
    // budget-lite H4, H5: the stock review and the stock tasks read what the dataset holds at the end.
    ...BUDGET_LITE_STOCK_STEPS,
    ...POLICY_ACK_STEPS,
    ...DEMO_INVOICE_PERIOD_STEPS,
  ];
}
