import { ROLE_GRANTS, type NestedArrayEntry } from './api-collection-registry';
import { NESTED_ARRAYS_FIRST_HALF } from './api-collection-registry-nested-first-half';
import { NESTED_ARRAYS_W8 } from './api-collection-registry-nested-w8';
import { NESTED_ARRAYS_W4_C_VIEW } from './api-collection-registry-nested-w4-c-view';
import { NESTED_ARRAYS_W5A_B3 } from './api-collection-registry-nested-w5a-b3';
import { NESTED_ARRAYS_W5A_B4 } from './api-collection-registry-nested-w5a-b4';
import { NESTED_ARRAYS_W5A_B5 } from './api-collection-registry-nested-w5a-b5';
import { NESTED_ARRAYS_W5A_B7 } from './api-collection-registry-nested-w5a-b7';
import { NESTED_ARRAYS_W5A_B8 } from './api-collection-registry-nested-w5a-b8';

import { NESTED_ARRAYS_W5A_B11 } from './api-collection-registry-nested-w5a-b11';
import { NESTED_ARRAYS_BUDGET_LITE_STOCK } from './api-collection-registry-nested-budget-lite-stock';
import { NESTED_ARRAYS_BRV2 } from './api-collection-registry-nested-brv2';
import { NESTED_ARRAYS_D2B } from './api-collection-registry-nested-d2b';
import { NESTED_ARRAYS_D5B } from './api-collection-registry-nested-d5b';
import { NESTED_ARRAYS_D1C_NEON } from './api-collection-registry-events-d1c-neon';
import { F14_LATE_GRANT_CARRIES } from './api-collection-registry-events-d6-f';
import { J2_NESTED_ARRAYS } from './api-collection-registry-events-d6-j';
import { R1_NESTED_ARRAYS } from './api-collection-registry-events-d7-r1';
import { H4_NESTED_ARRAYS } from './api-collection-registry-events-d6-h';
import { D1C_BAO_NESTED_ARRAYS } from './api-collection-registry-events-d1c-bao';

/** The second half of NESTED_ARRAYS, in the order of the recursive inventory. */
const NESTED_ARRAYS_SECOND_HALF: readonly NestedArrayEntry[] = [
  {
    key: 'budgetProposalGet#proposal.formLines.lines',
    classification: 'bounded',
    findings: ['LD-80'],
    owner: 'openapi-response-examples',
    businessMaximum: {
      maxItems: 200,
      source: 'PROPOSAL_FORM_LINES_MAX in budget.dto.ts limits the saved BM-10 form lines.',
    },
    rationale: 'The rows of the submitted form, available in the proposal detail.',
    removeWhen: 'Review when PROPOSAL_FORM_LINES_MAX or a form persistence path changes.',
  },
  {
    key: 'applicationGet#recommendations',
    classification: 'bounded',
    findings: [],
    owner: 'g3-catalog-entry',
    businessMaximum: {
      maxItems: 1,
      source: 'recommendationsOf in application.service.ts returns none or one K2 recommendation',
    },
    rationale: 'Whether a K2 plan is worth considering.',
    removeWhen: 'Review when recommendationsOf changes.',
  },
  {
    key: 'planGet#workspaceProfile.members',
    classification: 'bounded',
    findings: [],
    owner: 'g3-plan-declaration',
    businessMaximum: {
      maxItems: 100,
      source: 'members .min(1).max(100) of workspaceProfileBodySchema in plan.dto.ts; the profile is saved whole',
    },
    rationale: 'The declared members of the workspace.',
    removeWhen: 'Review when the members limit or the workspace profile write changes.',
  },
  {
    key: 'vendorTaxProfileGet#profile.lines',
    classification: 'bounded',
    findings: [],
    owner: 'g3-vendor-tax-profile',
    businessMaximum: {
      maxItems: 20,
      source: 'MAX_LINES in tax-profile.policy.ts (cleanTaxLines on every declaration)',
    },
    rationale: 'The tax lines of the current profile.',
    removeWhen: 'Review when MAX_LINES or the declaration path changes.',
  },
  {
    key: 'vendorTaxProfileHistory#lines',
    classification: 'bounded',
    findings: [],
    owner: 'g3-vendor-tax-profile',
    businessMaximum: {
      maxItems: 20,
      source: 'MAX_LINES in tax-profile.policy.ts (cleanTaxLines on every declaration)',
    },
    rationale: 'Each history row is a full profile version with its lines (was COLLECTION_EXCEPTIONS nested-bound).',
    removeWhen: 'Review when MAX_LINES or the declaration path changes.',
  },
  {
    key: 'vendorTaxEstimate#lines',
    classification: 'bounded',
    findings: [],
    owner: 'g3-vendor-tax-profile',
    businessMaximum: {
      maxItems: 20,
      source:
        'estimateByProfile maps the vendor profile lines (MAX_LINES) one to one; a vendor with no profile answers none',
    },
    rationale: 'One estimated amount per tax line.',
    removeWhen: 'Review when MAX_LINES or estimateByProfile changes.',
  },
  {
    key: 'subscriptionList#missing',
    classification: 'bounded',
    findings: [],
    owner: 'g3-subscription-purchase',
    businessMaximum: {
      maxItems: 4,
      source: 'missingData in subscription.policy.ts: QUANTITY, START_DATE, BILLING_CYCLE and UNIT_PRICE',
    },
    rationale: 'The data a subscription still lacks.',
    removeWhen: 'Review when missingData or MissingItem changes.',
  },
  {
    key: 'subscriptionList#alerts.dates',
    classification: 'bounded',
    findings: [],
    owner: 'g3-subscription-purchase',
    businessMaximum: {
      maxItems: 2,
      source:
        'alertDates in subscription.policy.ts: the point of adjustment and, for a plan by the year, the red alert',
    },
    rationale:
      'The point of adjustment, and the red alert of a plan by the year; whether alerts stay on list rows is LD-13 decision 3 (subscriptionList#owner-decision).',
    removeWhen: 'Review when alertDates changes.',
  },
  {
    key: 'subscriptionList#warnings',
    classification: 'bounded',
    findings: [],
    owner: 'g3-subscription-purchase',
    businessMaximum: {
      maxItems: 1,
      source: 'noticeWarnings in subscription.policy.ts returns NO_ALERT_ANCHOR or nothing',
    },
    rationale: 'The data-quality warning of a subscription.',
    removeWhen: 'Review when noticeWarnings or SubscriptionWarning changes.',
  },
  {
    key: 'subscriptionGet#missing',
    classification: 'bounded',
    findings: [],
    owner: 'g3-subscription-purchase',
    businessMaximum: {
      maxItems: 4,
      source: 'missingData in subscription.policy.ts: QUANTITY, START_DATE, BILLING_CYCLE and UNIT_PRICE',
    },
    rationale: 'The data the subscription still lacks.',
    removeWhen: 'Review when missingData or MissingItem changes.',
  },
  {
    key: 'subscriptionGet#alerts.dates',
    classification: 'bounded',
    findings: [],
    owner: 'g3-subscription-purchase',
    businessMaximum: {
      maxItems: 2,
      source:
        'alertDates in subscription.policy.ts: the point of adjustment and, for a plan by the year, the red alert',
    },
    rationale: 'The point of adjustment, and the red alert of a plan by the year.',
    removeWhen: 'Review when alertDates changes.',
  },
  {
    key: 'subscriptionGet#warnings',
    classification: 'bounded',
    findings: [],
    owner: 'g3-subscription-purchase',
    businessMaximum: {
      maxItems: 1,
      source: 'noticeWarnings in subscription.policy.ts returns NO_ALERT_ANCHOR or nothing',
    },
    rationale: 'The data-quality warning of the subscription.',
    removeWhen: 'Review when noticeWarnings or SubscriptionWarning changes.',
  },
  {
    key: 'planTermsGet#warnings',
    classification: 'bounded',
    findings: ['LD-16'],
    owner: 'catalog-subscription-read-model',
    businessMaximum: {
      maxItems: 50,
      source:
        'WARNINGS_IN_VIEW in plan-terms.service.ts (the earliest; warningTotal counts all, planWarningList pages them)',
    },
    rationale: 'The earliest review alerts of one plan.',
    removeWhen: 'Review when WARNINGS_IN_VIEW changes.',
  },
  ...(
    [
      [
        'assignments',
        'retirement.blockers.assignments',
        'The first open seats holding the application; assignmentTotal counts all.',
      ],
      [
        'assignmentsByPlan',
        'retirement.blockers.assignmentsByPlan',
        'The plans holding the most seats; the rest are in assignmentTotal.',
      ],
      [
        'subscriptions',
        'retirement.blockers.subscriptions',
        'The first running subscriptions; subscriptionTotal counts all.',
      ],
    ] as const
  ).map(([, path, rationale]): NestedArrayEntry => ({
    key: `applicationRetirementGet#${path}`,
    classification: 'bounded',
    findings: ['LD-06'],
    owner: 'catalog-application-plan-read-contracts',
    businessMaximum: {
      maxItems: 50,
      source: 'RETIREMENT_LIST_LIMIT in application-retirement.policy.ts (blockersOf and confirmations take that many)',
    },
    rationale,
    removeWhen: 'Review when RETIREMENT_LIST_LIMIT changes.',
  })),
  {
    key: 'onboardingChecklistGet#steps',
    classification: 'bounded',
    findings: [],
    owner: 'g2-onboarding-checklist',
    businessMaximum: {
      maxItems: 6,
      source: 'the six-step tuple of the checklist in onboarding.service.ts (FR-9.1, W2-13)',
    },
    rationale: 'The steps of the onboarding checklist.',
    removeWhen: 'Review when the checklist steps change.',
  },
  {
    key: 'onboardingChecklistGet#steps.reasons',
    classification: 'bounded',
    findings: [],
    owner: 'g2-onboarding-checklist',
    businessMaximum: {
      maxItems: 3,
      source:
        'onboarding.service.ts: step 1 has at most NO_DEPARTMENT, NO_EMPLOYEE, IMPORT_HAS_ERRORS; the other steps at most 2',
    },
    rationale: 'Why a step is not done.',
    removeWhen: 'Review when a step reason is added or the steps are built another way.',
  },
  {
    key: 'onboardingChecklistGet#steps.warnings',
    classification: 'unbounded',
    findings: ['LD-16'],
    owner: 'api-list-detail-contract-remediation',
    rationale:
      'Step 1 lists MISSING_HEAD, MISSING_IT_ADMIN and MISSING_COST_CENTER per active department, and the number of departments has no cap (the same bound as departmentWarningList, LD-15).',
    removeWhen:
      'The warnings of the step get a proved maximum or a paginated form; the contract and the future package are not chosen here (LD-16).',
  },
  {
    key: 'meGet#roles',
    classification: 'bounded',
    findings: [],
    owner: 'us-01-bootstrap-login-session',
    businessMaximum: { maxItems: 6, source: ROLE_GRANTS },
    rationale:
      'The roles granted to the caller and still in force (QĐ-93a: MANAGER and SPENDING_APPROVER are granted like the others).',
    removeWhen: 'Review when AppRole or the unique index changes.',
  },
  {
    key: 'meGet#upcomingUnits',
    classification: 'bounded',
    findings: [],
    owner: 'us-01-bootstrap-login-session',
    businessMaximum: {
      maxItems: 5,
      source:
        'UPCOMING_UNITS_LIMIT in department.repo.ts (upcomingHeadedUnits ends in LIMIT), the maxItems of the schema in me.dto.ts: the departments not yet in effect the caller is to head',
    },
    rationale:
      'The units a person is to head from the day their department takes effect (QĐ-106k); a person heads one department each day.',
    removeWhen: 'Review when UPCOMING_UNITS_LIMIT changes.',
  },
  {
    key: 'appUserList#roles',
    classification: 'bounded',
    findings: [],
    owner: 'us-01-account-invitation-activation',
    businessMaximum: { maxItems: 6, source: `${ROLE_GRANTS}; effectiveRolesFor reads the effective grants` },
    rationale: 'The roles granted to one account.',
    removeWhen: 'Review when AppRole or the unique index changes.',
  },
  {
    key: 'appUserGet#roles',
    classification: 'bounded',
    findings: [],
    owner: 'us-01-account-invitation-activation',
    businessMaximum: { maxItems: 6, source: `${ROLE_GRANTS}; effectiveRolesFor reads the effective grants` },
    rationale: 'The roles granted to the account.',
    removeWhen: 'Review when AppRole or the unique index changes.',
  },
  {
    key: 'appUserGet#roleHistory',
    classification: 'bounded',
    findings: ['LD-14'],
    owner: 'organization-identity-read-contracts',
    businessMaximum: {
      maxItems: 50,
      source:
        'ROLE_HISTORY_LIMIT in account-query.service.ts (take of RoleGrantRepo.grantHistory); roleHistoryHasMore says there are older grants',
    },
    rationale: 'The newest grants of the account, with roleHistoryHasMore.',
    removeWhen: 'Review when ROLE_HISTORY_LIMIT changes.',
  },
  {
    key: 'departmentToolsInUse#data.summary',
    classification: 'unbounded',
    findings: ['LD-09'],
    owner: 'licensing-assignment-read-contracts',
    rationale:
      'One line per plan the department holds seats of, counted in SQL by one groupBy of the same snapshot as the page (LD-09 fixed the cost, not the number of plans).',
    removeWhen: 'The summary is capped with a total or paginated.',
  },
  {
    key: 'budgetVersionHistoryList#changes',
    classification: 'bounded',
    findings: ['LD-14'],
    owner: 'g0-g6-final-business-baseline-remediation',
    businessMaximum: {
      maxItems: 16,
      source:
        'HISTORY_CHANGES_MAX in version-history.policy.ts, the maxItems of the schema in budget-history.dto.ts: one entry of the history shows the fields one edit changed, and the widest edit is a line, which has eleven',
    },
    rationale:
      'The fields one edit of a version changed, with their values before and after (F66, spec J.4); the history is paged.',
    removeWhen:
      'Review when a field is added to the figures or to a line of a version, or HISTORY_CHANGES_MAX changes.',
  },
  {
    key: 'employeeGet#placements',
    classification: 'bounded',
    findings: ['LD-14'],
    owner: 'employee-directory-read',
    businessMaximum: {
      maxItems: 50,
      source:
        'EMPLOYEE_PLACEMENT_HISTORY_LIMIT in employee-directory.types.ts, the maxItems of the schema in employee-directory.dto.ts: the placement history of the person',
    },
    rationale: 'The placement history of the employee; the list is paged.',
    removeWhen: 'Review when EMPLOYEE_PLACEMENT_HISTORY_LIMIT changes or placement history is paged.',
  },
  {
    key: 'employeeGet#account.roles',
    classification: 'bounded',
    findings: ['LD-14'],
    owner: 'employee-directory-read',
    businessMaximum: {
      maxItems: 6,
      source: `${ROLE_GRANTS}; describeAccount reads the effective direct grants`,
    },
    rationale: 'The directly granted roles of the employee account.',
    removeWhen: 'Review when AppRole changes.',
  },
  {
    key: 'deviceSessionGet#allowlist.entries',
    classification: 'bounded',
    findings: ['LD-14'],
    owner: 'g7-ai-usage-intake',
    businessMaximum: {
      maxItems: 3,
      source:
        'AI_TOOL_KEYS in allowlist.policy.ts, the maxItems of the schema in credential-session.dto.ts: one entry for each AI tool',
    },
    rationale: 'The tools a collector is told to report: one session, never paged; a tool appears once.',
    removeWhen:
      'Review when AI_TOOL_KEYS changes or the allowlist takes another kind of entry. The Owner agreed on 05/11/2026: a session lists at most the three tools a collector may report, so it needs no pages.',
  },
];

/**
 * Every array below `data` other than a collection's own array (Prompt 09B, LD-R2-RV-02), in the order of the recursive
 * inventory. A bounded entry names the exact source that enforces its number; its review condition is met by the first
 * change of that source.
 */
export const NESTED_ARRAYS: readonly NestedArrayEntry[] = [
  ...NESTED_ARRAYS_FIRST_HALF,
  ...NESTED_ARRAYS_W8,
  ...NESTED_ARRAYS_D2B,
  ...D1C_BAO_NESTED_ARRAYS,
  F14_LATE_GRANT_CARRIES,
  ...NESTED_ARRAYS_SECOND_HALF,
  ...NESTED_ARRAYS_W4_C_VIEW,
  ...NESTED_ARRAYS_W5A_B3,
  ...NESTED_ARRAYS_W5A_B4,
  ...NESTED_ARRAYS_W5A_B5,
  ...NESTED_ARRAYS_W5A_B7,
  ...NESTED_ARRAYS_W5A_B8,
  ...NESTED_ARRAYS_W5A_B11,
  ...NESTED_ARRAYS_BUDGET_LITE_STOCK,
  ...NESTED_ARRAYS_BRV2,
  ...NESTED_ARRAYS_D1C_NEON,
  ...NESTED_ARRAYS_D5B,
  ...J2_NESTED_ARRAYS,
  ...R1_NESTED_ARRAYS,
  ...H4_NESTED_ARRAYS,
];
