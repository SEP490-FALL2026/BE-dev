import { REQUIRED_ROLES_METADATA } from '../../../infrastructure/security/decorators/access.decorators';
import { OutOfProcessCasesController } from './out-of-process-cases.controller';

describe('out-of-process case route roles', () => {
  it('allows Super Admin to list alongside Finance and IT Admin', () => {
    const handler = Object.getOwnPropertyDescriptor(OutOfProcessCasesController.prototype, 'list')?.value as object;
    expect(Reflect.getMetadata(REQUIRED_ROLES_METADATA, handler)).toEqual(['FINANCE', 'IT_ADMIN', 'SUPER_ADMIN']);
  });

  it('keeps closure exclusive to Finance and IT Admin', () => {
    const handler = Object.getOwnPropertyDescriptor(OutOfProcessCasesController.prototype, 'close')?.value as object;
    expect(Reflect.getMetadata(REQUIRED_ROLES_METADATA, handler)).toEqual(['FINANCE', 'IT_ADMIN']);
  });
});
