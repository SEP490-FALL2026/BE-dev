import { REQUIRED_ROLES_METADATA } from '../../../infrastructure/security/decorators/access.decorators';
import { VendorAccountDiscrepanciesController } from './vendor-account-discrepancies.controller';

describe('vendor account discrepancy route roles', () => {
  it('allows Super Admin to list alongside IT Admin', () => {
    const handler = Object.getOwnPropertyDescriptor(VendorAccountDiscrepanciesController.prototype, 'list')
      ?.value as object;
    expect(Reflect.getMetadata(REQUIRED_ROLES_METADATA, handler)).toEqual(['IT_ADMIN', 'SUPER_ADMIN']);
  });

  it('keeps decisions exclusive to IT Admin', () => {
    const handler = Object.getOwnPropertyDescriptor(VendorAccountDiscrepanciesController.prototype, 'decide')
      ?.value as object;
    expect(Reflect.getMetadata(REQUIRED_ROLES_METADATA, handler)).toEqual(['IT_ADMIN']);
  });
});
