import { CORE_AUDIT_ACTIONS } from './audit-action-catalog-core.types';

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
