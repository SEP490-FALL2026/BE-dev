import { BUDGET_AUDIT_ACTIONS } from './audit-action-catalog-budgets.types';
import { CATALOG_AUDIT_ACTIONS } from './audit-action-catalog-catalog.types';
import { CORE_AUDIT_ACTIONS } from './audit-action-catalog-core.types';
import { DEVICES_AUDIT_ACTIONS } from './audit-action-catalog-devices.types';
import { IDENTITY_AND_ORG_AUDIT_ACTIONS } from './audit-action-catalog-identity.types';
import { LICENSING_AUDIT_ACTIONS } from './audit-action-catalog-licensing.types';
import { OPTIMIZATION_AUDIT_ACTIONS } from './audit-action-catalog-optimization.types';
import { PERSONNEL_AUDIT_ACTIONS } from './audit-action-catalog-personnel.types';
import { REQUEST_STEP_AND_BILLING_AUDIT_ACTIONS } from './audit-action-catalog-requests-steps.types';
import { REQUEST_AUDIT_ACTIONS } from './audit-action-catalog-requests.types';
import type {
  AuditActionEntry,
  AuditActionPage,
  AuditActionPageQuery,
  DynamicActionFamily,
} from './audit-action-catalog.types';

export const DYNAMIC_ACTION_FAMILIES: readonly DynamicActionFamily[] = [
  { prefix: 'APP_USER.', source: 'modules/identity-access/auth/credential-change.service.ts:68' },
  {
    prefix: 'PURCHASE_INVOICE.',
    source: 'modules/requests/purchase-invoice/confirmation/purchase-invoice-confirmation.service.ts:216',
  },
  { prefix: 'BUDGET_ADJUSTMENT.', source: 'modules/budgets/adjustment/budget-adjustment-decision.service.ts:102' },
  { prefix: 'BUDGET_VERSION.', source: 'modules/budgets/version/version-decision-writer.service.ts:63' },
  { prefix: 'PROVISIONING_TASK.', source: 'modules/licensing/provisioning/provisioning-task-frame.service.ts:117' },
];

const compareCodePoints = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export const AUDIT_ACTION_CATALOG: readonly AuditActionEntry[] = [
  ...CORE_AUDIT_ACTIONS,
  ...BUDGET_AUDIT_ACTIONS,
  ...CATALOG_AUDIT_ACTIONS,
  ...DEVICES_AUDIT_ACTIONS,
  ...IDENTITY_AND_ORG_AUDIT_ACTIONS,
  ...LICENSING_AUDIT_ACTIONS,
  ...OPTIMIZATION_AUDIT_ACTIONS,
  ...PERSONNEL_AUDIT_ACTIONS,
  ...REQUEST_AUDIT_ACTIONS,
  ...REQUEST_STEP_AND_BILLING_AUDIT_ACTIONS,
].sort((a, b) => compareCodePoints(a.module, b.module) || compareCodePoints(a.action, b.action));

export function auditActionPage(query: AuditActionPageQuery): AuditActionPage {
  const filtered = query.module
    ? AUDIT_ACTION_CATALOG.filter((entry) => entry.module === query.module)
    : AUDIT_ACTION_CATALOG;
  const totalItems = filtered.length;
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.pageSize);
  const start = (query.page - 1) * query.pageSize;
  const items = filtered.slice(start, start + query.pageSize).map(({ action, label, module, resourceTypes }) => ({
    action,
    label,
    module,
    resourceType: resourceTypes[0],
  }));

  return {
    items,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
    },
  };
}
