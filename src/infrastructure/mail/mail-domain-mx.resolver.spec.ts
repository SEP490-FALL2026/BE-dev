import { resolveMx } from 'node:dns/promises';
import { NodeDnsMailDomainMxResolver } from './mail-domain-mx.resolver';

jest.mock('node:dns/promises', () => ({ resolveMx: jest.fn() }));

describe('NodeDnsMailDomainMxResolver (VD-5, VD-6, VD-7)', () => {
  const mockedResolveMx = resolveMx as jest.MockedFunction<typeof resolveMx>;
  const resolver = new NodeDnsMailDomainMxResolver();

  beforeEach(() => mockedResolveMx.mockReset());

  it('returns VALID when MX records exist', async () => {
    mockedResolveMx.mockResolvedValue([{ exchange: 'aspmx.l.google.com', priority: 1 }]);
    await expect(resolver.lookup('gmail.com')).resolves.toBe('VALID');
  });

  it('VD-6: returns INVALID when MX array is empty or ENODATA', async () => {
    mockedResolveMx.mockResolvedValue([]);
    await expect(resolver.lookup('co-web-khong-mail.vn')).resolves.toBe('INVALID');

    mockedResolveMx.mockRejectedValue(Object.assign(new Error('no data'), { code: 'ENODATA' }));
    await expect(resolver.lookup('co-web-khong-mail.vn')).resolves.toBe('INVALID');
  });

  it('VD-5: returns INVALID on ENOTFOUND / NXDOMAIN', async () => {
    mockedResolveMx.mockRejectedValue(Object.assign(new Error('not found'), { code: 'ENOTFOUND' }));
    await expect(resolver.lookup('khong-ton-tai-123.vn')).resolves.toBe('INVALID');
  });

  it('VD-7: returns TRANSIENT_ERROR on ESERVFAIL or network errors', async () => {
    mockedResolveMx.mockRejectedValue(Object.assign(new Error('servfail'), { code: 'ESERVFAIL' }));
    await expect(resolver.lookup('gmail.com')).resolves.toBe('TRANSIENT_ERROR');
  });
});
