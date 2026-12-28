import { ProvisioningCompletionRouteMismatchError } from '../provisioning.errors';
import { assertCompletionRoute, grantCompletionRouteOf, revocationRouteOf } from '../completion-route.policy';

it.each([
  ['K1', 'personal-completion', 'personal-revocation'],
  ['K2', 'seat-completion', 'seat-revocation'],
  ['K3', null, null],
  ['K4', 'key-completion', 'key-revocation'],
  ['K5', 'internal-completion', 'internal-revocation'],
] as const)('selects the grant and revocation routes for %s', (type, grant, revocation) => {
  expect(grantCompletionRouteOf('GRANT', type)).toBe(grant);
  expect(grantCompletionRouteOf('EXTEND', type)).toBe('extension-completion');
  expect(revocationRouteOf(type)).toBe(revocation);
});

it('accepts the matching route and reports the expected route or null', () => {
  expect(grantCompletionRouteOf('EXTEND', null)).toBe('extension-completion');
  expect(() => assertCompletionRoute('seat-completion', 'seat-completion')).not.toThrow();
  expect(() => assertCompletionRoute('seat-completion', 'key-completion')).toThrow(
    new ProvisioningCompletionRouteMismatchError('key-completion'),
  );
  expect(() => assertCompletionRoute('seat-revocation', null)).toThrow(
    new ProvisioningCompletionRouteMismatchError(null),
  );
});
