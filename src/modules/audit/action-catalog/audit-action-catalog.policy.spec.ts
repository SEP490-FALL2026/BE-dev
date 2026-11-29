import { listAuditActionsQuerySchema } from './audit-action-catalog.dto';
import { AUDIT_ACTION_CATALOG, DYNAMIC_ACTION_FAMILIES, auditActionPage } from './audit-action-catalog.policy';

describe('AUDIT_ACTION_CATALOG & auditActionPage', () => {
  it('contains unique actions with non-empty Vietnamese labels <= 120 chars and >= 1 resourceType', () => {
    expect(AUDIT_ACTION_CATALOG.length).toBeGreaterThan(300);

    const seen = new Set<string>();
    for (const entry of AUDIT_ACTION_CATALOG) {
      expect(seen.has(entry.action)).toBe(false);
      seen.add(entry.action);
      expect(entry.label.trim().length).toBeGreaterThan(0);
      expect(entry.label.length).toBeLessThanOrEqual(120);
      expect(entry.module.length).toBeGreaterThan(0);
      expect(entry.resourceTypes.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('registers all 5 dynamic action families', () => {
    expect(DYNAMIC_ACTION_FAMILIES.map((family) => family.prefix)).toEqual([
      'APP_USER.',
      'PURCHASE_INVOICE.',
      'BUDGET_ADJUSTMENT.',
      'BUDGET_VERSION.',
      'PROVISIONING_TASK.',
    ]);
  });

  it('includes ACCESS_REQUEST.STEP_NOT_REQUIRED with both step and request resource types (J)', () => {
    const entry = AUDIT_ACTION_CATALOG.find((item) => item.action === 'ACCESS_REQUEST.STEP_NOT_REQUIRED');

    expect(entry).toBeDefined();
    expect(entry?.resourceTypes).toEqual(['ACCESS_REQUEST_STEP', 'ACCESS_REQUEST']);
  });

  it('sorts items by (module, action), filters by module, maps primary resourceType, and paginates cleanly', () => {
    const firstPage = auditActionPage({ page: 1, pageSize: 5 });

    expect(firstPage.items).toHaveLength(5);
    expect(firstPage.pagination).toEqual({
      page: 1,
      pageSize: 5,
      totalItems: AUDIT_ACTION_CATALOG.length,
      totalPages: Math.ceil(AUDIT_ACTION_CATALOG.length / 5),
    });

    const sorted = [...firstPage.items].sort(
      (a, b) => a.module.localeCompare(b.module) || a.action.localeCompare(b.action),
    );
    expect(firstPage.items).toEqual(sorted);

    const reqPage = auditActionPage({ page: 1, pageSize: 500, module: 'requests' });
    expect(reqPage.items.length).toBeGreaterThan(0);
    expect(reqPage.items.every((item) => item.module === 'requests')).toBe(true);

    const stepNotRequired = reqPage.items.find((item) => item.action === 'ACCESS_REQUEST.STEP_NOT_REQUIRED');
    expect(stepNotRequired?.resourceType).toBe('ACCESS_REQUEST_STEP');

    const emptyModule = auditActionPage({ page: 1, pageSize: 50, module: 'nonexistent' });
    expect(emptyModule).toEqual({
      items: [],
      pagination: { page: 1, pageSize: 50, totalItems: 0, totalPages: 0 },
    });
  });

  describe('listAuditActionsQuerySchema', () => {
    it('defaults page=1 and pageSize=500 and accepts optional module filter', () => {
      expect(listAuditActionsQuerySchema.parse({})).toEqual({ page: 1, pageSize: 500 });
      expect(listAuditActionsQuerySchema.parse({ page: '2', pageSize: '50', module: 'requests' })).toEqual({
        page: 2,
        pageSize: 50,
        module: 'requests',
      });
    });

    it.each([
      ['pageSize above 500', { pageSize: '501' }],
      ['non-positive page', { page: '0' }],
      ['empty module string', { module: '' }],
      ['unknown filter parameter', { unexpected: '1' }],
    ])('rejects %s', (_label, query) => {
      expect(listAuditActionsQuerySchema.safeParse(query).success).toBe(false);
    });
  });
});
