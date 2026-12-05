import { CORE_AUDIT_ACTIONS } from './audit-action-catalog-core.types';

describe('collector retention audit action', () => {
  it('describes the system purge under usage', () => {
    expect(CORE_AUDIT_ACTIONS.find(({ action }) => action === 'COLLECTOR_DATA.PURGED')).toEqual({
      action: 'COLLECTOR_DATA.PURGED',
      label: 'Xóa dữ liệu collector hết hạn lưu trữ',
      module: 'usage',
      resourceTypes: ['Organization'],
    });
  });
});

it.each([
  ['DEMO_DATASET.ALLOWLIST_PUBLISHED_AS_OF', 'usage', 'CollectorAllowlistVersion'],
  ['DEMO_DATASET.COLLECTION_BACKDATED', 'devices', 'DeviceRegistration'],
  ['DEMO_DATASET.LAST_ACCEPTED_SET', 'devices', 'DeviceCredential'],
])('registers the owner and resource of %s', (action, module, resource) => {
  const entry = CORE_AUDIT_ACTIONS.find((item) => item.action === action);
  expect(entry?.module).toBe(module);
  expect(entry?.resourceTypes).toEqual([resource]);
  expect(entry?.label.length).toBeGreaterThan(0);
});
