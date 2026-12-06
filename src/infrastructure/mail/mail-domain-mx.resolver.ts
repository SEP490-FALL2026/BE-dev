import { Injectable } from '@nestjs/common';
import { resolveMx } from 'node:dns/promises';

export type MxLookupResult = 'VALID' | 'INVALID' | 'TRANSIENT_ERROR';

const DNS_MX_TIMEOUT_MS = 3_000;
const INVALID_DNS_CODES = new Set(['ENOTFOUND', 'ENODATA', 'NXDOMAIN']);

export abstract class MailDomainMxResolver {
  abstract lookup(domain: string): Promise<MxLookupResult>;
}

@Injectable()
export class NodeDnsMailDomainMxResolver extends MailDomainMxResolver {
  async lookup(domain: string): Promise<MxLookupResult> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const records = await Promise.race([
        resolveMx(domain),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(
            () => reject(Object.assign(new Error('DNS MX lookup timed out'), { code: 'ETIMEOUT' })),
            DNS_MX_TIMEOUT_MS,
          );
        }),
      ]);
      return Array.isArray(records) && records.length > 0 ? 'VALID' : 'INVALID';
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      if (typeof code === 'string' && INVALID_DNS_CODES.has(code)) return 'INVALID';
      return 'TRANSIENT_ERROR';
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }
}
