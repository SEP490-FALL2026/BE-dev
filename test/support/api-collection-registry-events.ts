import { PROVISIONING_EVIDENCE_REGISTRY_EVENTS } from './api-collection-registry-events-provisioning-evidence';
import type { NestedClassification, RegistryEvent } from './api-collection-registry';
import { W2_REGISTRY_EVENTS } from './api-collection-registry-events-w2';
import { W8_REGISTRY_EVENTS } from './api-collection-registry-nested-w8';
import { QD111_REGISTRY_EVENTS } from './api-collection-registry-events-qd111';
import { REDESIGN_W3_TECH_REGISTRY_EVENTS } from './api-collection-registry-events-redesign-w3-tech';
import { W3_REGISTRY_EVENTS } from './api-collection-registry-events-w3';
import { W4_C_VIEW_REGISTRY_EVENTS } from './api-collection-registry-events-w4-c-view';
import { W5A_B3_REGISTRY_EVENTS } from './api-collection-registry-nested-w5a-b3';
import { W5A_B4_REGISTRY_EVENTS } from './api-collection-registry-nested-w5a-b4';
import { W5A_B5_REGISTRY_EVENTS } from './api-collection-registry-nested-w5a-b5';
import { W5A_B7_REGISTRY_EVENTS } from './api-collection-registry-nested-w5a-b7';
import { W5A_B8_REGISTRY_EVENTS } from './api-collection-registry-nested-w5a-b8';

import { W5A_B11_REGISTRY_EVENTS } from './api-collection-registry-nested-w5a-b11';

export const closedException = (
  key: string,
  finding: string,
  item: string,
  reason: string,
  date: RegistryEvent['date'] = '2026-10-23',
): RegistryEvent => ({ registry: 'exceptions', key, change: 'closed', finding, item, date, reason });

/** The entry of an operation the compatibility release removed (spec L.6): the live registry loses it, the frozen one keeps it. */
export const removedOperation = (
  registry: RegistryEvent['registry'],
  key: string,
  finding: string,
  reason: string,
  from?: NestedClassification,
): RegistryEvent => ({
  registry,
  key,
  change: 'closed',
  ...(from === undefined ? {} : { from }),
  finding,
  item: 'g0-g6-final-business-baseline-remediation',
  date: '2026-10-28',
  reason,
});

export const boundedNested = (
  key: string,
  bound: string,
  finding: string,
  item: string,
  reason: string,
  change: 'reclassified' | 'added' = 'reclassified',
  date: RegistryEvent['date'] = '2026-10-23',
): RegistryEvent => ({
  registry: 'nested',
  key,
  change,
  ...(change === 'reclassified' ? { from: 'unbounded' as const } : {}),
  to: 'bounded',
  bound,
  finding,
  item,
  date,
  reason,
});

/** QĐ-93h removes the project capability and its profile arrays. */
export const removedByDecision = (key: string, from: NestedClassification): RegistryEvent => ({
  registry: 'nested',
  key,
  change: 'closed',
  from,
  finding: 'QĐ-93h',
  item: 'qd93-remove-department-projects',
  date: '2026-11-02',
  reason: 'The project capability and the profile fields were retired by the Owner decision.',
});

/**
 * Every difference between INITIAL_EXCEPTION_KEYS / INITIAL_NESTED_ARRAYS and COLLECTION_EXCEPTIONS / NESTED_ARRAYS,
 * one event each (P28-07). The gate fails on a difference without an event (a silent rewrite) and on an event without
 * its difference. Prompt 10 (23/10/2026, commit 4cc9a47) closed these with the remediation items of the G0-G4 review.
 */
export const REGISTRY_EVENTS_SINCE_INITIAL: readonly RegistryEvent[] = [
  ...PROVISIONING_EVIDENCE_REGISTRY_EVENTS,
  ...W2_REGISTRY_EVENTS,
  ...W8_REGISTRY_EVENTS,
  ...W3_REGISTRY_EVENTS,
  ...REDESIGN_W3_TECH_REGISTRY_EVENTS,
  ...QD111_REGISTRY_EVENTS,
  ...W4_C_VIEW_REGISTRY_EVENTS,
  ...W5A_B3_REGISTRY_EVENTS,
  ...W5A_B4_REGISTRY_EVENTS,
  ...W5A_B5_REGISTRY_EVENTS,
  ...W5A_B7_REGISTRY_EVENTS,
  ...W5A_B8_REGISTRY_EVENTS,
  ...W5A_B11_REGISTRY_EVENTS,
  // QĐ-93a, D-S19 (Owner 01/11/2026): `GET /me` returns `roles` as one array of the granted roles; the object { direct, derived, effective } goes.
  ...['meGet#roles.direct', 'meGet#roles.derived', 'meGet#roles.effective'].map((key): RegistryEvent => ({
    registry: 'nested',
    key,
    change: 'closed',
    from: 'bounded',
    finding: 'LD-17',
    item: 'qd93-direct-manager-spending-approver-roles',
    date: '2026-11-02',
    reason: '`roles` of `GET /me` is one array of the granted roles; no role is derived any more (QĐ-93a, D-S19).',
  })),
  {
    registry: 'nested',
    key: 'meGet#roles',
    change: 'added',
    to: 'bounded',
    bound: 'role_grants_one_effective_per_role',
    finding: 'LD-17',
    item: 'qd93-direct-manager-spending-approver-roles',
    date: '2026-11-02',
    reason: 'The granted roles of the caller as one array, at most one effective grant per role (QĐ-93a, D-S19).',
  },
  removedOperation('exceptions', 'standardToolsetList#detail-reuse', 'F04', 'standardToolsetList is removed (QĐ-87h).'),
  removedOperation(
    'exceptions',
    'standardToolsetHistory#detail-reuse',
    'F04',
    'standardToolsetHistory is removed (QĐ-87h).',
  ),
  removedOperation('nested', 'standardToolsetList#plans', 'F04', 'standardToolsetList is removed (QĐ-87h).', 'bounded'),
  removedOperation(
    'nested',
    'standardToolsetMine#toolset.plans',
    'F04',
    'standardToolsetMine is removed (QĐ-87h).',
    'bounded',
  ),
  removedOperation(
    'nested',
    'standardToolsetGet#toolset.plans',
    'F04',
    'standardToolsetGet is removed (QĐ-87h).',
    'bounded',
  ),
  removedOperation(
    'nested',
    'standardToolsetHistory#plans',
    'F04',
    'standardToolsetHistory is removed (QĐ-87h).',
    'bounded',
  ),
  removedOperation(
    'nested',
    'subscriptionCostAllocationGet#allocation.lines',
    'F05',
    'subscriptionCostAllocationGet is removed (QĐ-87g).',
    'bounded',
  ),
  removedOperation(
    'nested',
    'subscriptionCostAllocationHistory#lines',
    'F05',
    'subscriptionCostAllocationHistory is removed (QĐ-87g).',
    'bounded',
  ),
  removedOperation(
    'nested',
    'onboardingChecklistGet#suggestions',
    'F04',
    'The onboarding checklist no longer has suggestions: the standard toolset was the only one (QĐ-87h).',
    'bounded',
  ),
  closedException(
    'provisioningTaskList#detail-reuse',
    'LD-08',
    'licensing-provisioning-task-read-contracts',
    'The queue item is a task summary; provisioningTaskGet extends it with the long fields.',
  ),
  closedException(
    'applicationList#detail-projection',
    'LD-04',
    'catalog-application-plan-read-contracts',
    'The application summary selects its columns and no longer carries domains, communication or the dictionary link.',
  ),
  closedException(
    'planList#detail-projection',
    'LD-05',
    'catalog-application-plan-read-contracts',
    'The plan summary no longer carries the revocation note.',
  ),
  closedException(
    'projectList#unbounded',
    'LD-12',
    'organization-identity-read-contracts',
    'GET /projects is paginated (pageSize maximum 100) without the description; GET /projects/{id} returns it.',
  ),
  closedException(
    'applicationBusinessOwnerHistory#unbounded',
    'LD-06',
    'catalog-application-plan-read-contracts',
    'The Business Owner history is paginated.',
  ),
  closedException(
    'departmentWarningList#unbounded',
    'LD-15',
    'organization-identity-read-contracts',
    'The department warnings are paginated.',
  ),
  closedException(
    'nonWorkingDateList#unbounded',
    'LD-15',
    'g2-fiscal-year-operating-parameters',
    'The non-working dates are paginated.',
  ),
  closedException(
    'subscriptionList#query',
    'LD-01',
    'catalog-subscription-read-model',
    'Tax estimates are read in batches (readCurrentMany, estimateMany) with a narrow select, proven by a query-count test.',
  ),
  closedException(
    'planWarningList#query',
    'LD-02',
    'catalog-subscription-read-model',
    'Paging moved into SQL (listTermsWithMilestoneBetween), proven by a query-count test.',
  ),
  closedException(
    'subscriptionCostAllocationHistory#query',
    'LD-03',
    'catalog-subscription-read-model',
    'Cost Centers are read once per page, proven by a query-count test.',
  ),
  closedException(
    'standardToolsetList#query',
    'LD-07',
    'catalog-standard-toolset-read-batching',
    'Versions, plans, departments and job titles are read in batches with a stable order, proven by a query-count test.',
  ),
  closedException(
    'standardToolsetHistory#query',
    'LD-07',
    'catalog-standard-toolset-read-batching',
    'Plans are read once per page, proven by a query-count test.',
  ),
  closedException(
    'provisioningTaskList#query',
    'LD-08',
    'licensing-provisioning-task-read-contracts',
    'Plans are read in one batch per page (findPlanSeatTargets), proven by a query-count test.',
  ),
  closedException(
    'departmentToolsInUse#query',
    'LD-09',
    'licensing-assignment-read-contracts',
    'Paging and the summary moved into SQL in one snapshot, proven by a query-count test.',
  ),
  closedException(
    'licenseAssignmentList#query',
    'LD-10',
    'licensing-assignment-read-contracts',
    'A direct select of the summary with employee, plan and Cost Center read in batches, proven by a query-count test; which person fields stay is still LD-13 point 5 (licenseAssignmentList#owner-decision).',
  ),
  closedException(
    'licenseKeyList#query',
    'LD-11',
    'licensing-assignment-read-contracts',
    'Count and page share one RepeatableRead transaction.',
  ),
  closedException(
    'departmentMemberList#query',
    'LD-11',
    'organization-identity-read-contracts',
    'Count and page share one RepeatableRead transaction.',
  ),
  closedException(
    'costCenterEmployeeList#query',
    'LD-11',
    'organization-identity-read-contracts',
    'Count and page share one RepeatableRead transaction.',
  ),
  {
    registry: 'nested',
    key: 'provisioningTaskList#steps',
    change: 'closed',
    from: 'bounded',
    finding: 'LD-08',
    item: 'licensing-provisioning-task-read-contracts',
    date: '2026-10-23',
    reason: 'The task summary no longer carries the steps; provisioningTaskGet#task.steps keeps them.',
  },
  {
    registry: 'nested',
    key: 'applicationList#domains',
    change: 'closed',
    from: 'bounded',
    finding: 'LD-04',
    item: 'catalog-application-plan-read-contracts',
    date: '2026-10-23',
    reason: 'The application summary no longer carries the domains; applicationGet#domains keeps them.',
  },
  boundedNested(
    'applicationRetirementGet#retirement.blockers.assignmentsByPlan',
    'RETIREMENT_LIST_LIMIT',
    'LD-06',
    'catalog-application-plan-read-contracts',
    'Added with the capped retirement blockers: the plans holding the most seats, since the seats themselves are cut.',
    'added',
  ),
  // QĐ-93c: the configuration of the substitute and the fallback approver is retired; approvalRoleList goes with it.
  ...[
    { registry: 'exceptions' as const, key: 'approvalRoleList#bounded' },
    { registry: 'nested' as const, key: 'approvalRoleList#history', from: 'bounded' as const },
  ].map(({ registry, key, from }): RegistryEvent => ({
    registry,
    key,
    change: 'closed',
    ...(from === undefined ? {} : { from }),
    finding: 'QĐ-93c',
    item: 'qd93-remove-fallback-substitute-approvers',
    date: '2026-11-03',
    reason:
      'approvalRoleList is removed: the substitute and the fallback approver are gone, the spending approver is a role grant.',
  })),
  removedByDecision('departmentGet#projects', 'unbounded'),
  removedByDecision('departmentGet#projects.departments', 'bounded'),
  removedByDecision('projectList#departments', 'bounded'),
  boundedNested(
    'applicationGet#similarApplications',
    'SIMILAR_APPLICATION_LIMIT',
    'LD-06',
    'catalog-application-plan-read-contracts',
    'The detail embeds the first similar applications with similarTotal.',
  ),
  boundedNested(
    'planTermsGet#warnings',
    'WARNINGS_IN_VIEW',
    'LD-16',
    'catalog-subscription-read-model',
    'The terms embed the earliest review alerts with warningTotal; planWarningList pages them all.',
  ),
  ...['retirement.blockers.assignments', 'retirement.blockers.subscriptions'].map((path) =>
    boundedNested(
      `applicationRetirementGet#${path}`,
      'RETIREMENT_LIST_LIMIT',
      'LD-06',
      'catalog-application-plan-read-contracts',
      'The retirement view takes at most RETIREMENT_LIST_LIMIT of them, with a total.',
    ),
  ),
  boundedNested(
    'appUserGet#roleHistory',
    'ROLE_HISTORY_LIMIT',
    'LD-14',
    'organization-identity-read-contracts',
    'The account embeds the newest grants with roleHistoryHasMore.',
  ),
  boundedNested(
    'budgetVersionHistoryList#changes',
    'HISTORY_CHANGES_MAX',
    'LD-14',
    'g0-g6-final-business-baseline-remediation',
    'The new history route of a version (F66, spec J.4): each entry shows the fields one edit changed, at most HISTORY_CHANGES_MAX.',
    'added',
  ),
  {
    registry: 'nested',
    key: 'operatingParameterList#constraints.options',
    change: 'added',
    to: 'bounded',
    bound: 'ENUM_OPTIONS_MAX',
    finding: 'LD-17',
    item: 'qd93-parameter-labels-dashboard-queues',
    date: '2026-11-02',
    reason:
      'The constraints of an operating parameter are typed (int, enum, int-list); the enum shape lists its options, at most ENUM_OPTIONS_MAX (QĐ-93, API-DOC-F07).',
    ownerDecision: 'Owner 01/11/2026',
  },
  boundedNested(
    'employeeGet#placements',
    'EMPLOYEE_PLACEMENT_HISTORY_LIMIT',
    'LD-14',
    'employee-directory-read',
    'The placement history of an employee is cut to at most EMPLOYEE_PLACEMENT_HISTORY_LIMIT items.',
    'added',
    '2026-11-03',
  ),
  boundedNested(
    'employeeGet#account.roles',
    'role_grants_one_effective_per_role',
    'LD-14',
    'employee-directory-read',
    'The directly granted roles of an account are at most the values of AppRole (ROLE_GRANTS).',
    'added',
    '2026-11-03',
  ),
  boundedNested(
    'deviceSessionGet#allowlist.entries',
    'AI_TOOL_KEYS',
    'LD-14',
    'g7-ai-usage-intake',
    'The session of a collector lists the tools it is told to report, at most one for each AI tool (AI_TOOL_KEYS); the Owner agreed on 05/11/2026 because it lists at most three tools and needs no pages.',
    'added',
    '2026-11-05',
  ),
  {
    registry: 'nested',
    key: 'vendorTaxProfileGet#defaultProfile.lines',
    change: 'closed',
    from: 'bounded',
    finding: 'QĐ-60b',
    item: 'g3-vendor-tax-profile',
    date: '2026-12-02',
    reason:
      'vendorTaxProfileGet no longer answers defaultProfile: a vendor with no tax profile is not estimated (Owner 02/12/2026, replaces part of QĐ-60b).',
  },
];
