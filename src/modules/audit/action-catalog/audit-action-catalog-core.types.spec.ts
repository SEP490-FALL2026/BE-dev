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
