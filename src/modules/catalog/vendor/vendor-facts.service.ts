import { Injectable } from '@nestjs/common';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import { VendorRepo } from './vendor.repo';

/** What the facade of the catalog says of a vendor to the other modules: its name, and whether it exists. */
@Injectable()
export class VendorFactsService {
  constructor(private readonly vendors: VendorRepo) {}

  /** The name of the vendor, or null when there is none. */
  async nameOf(id: string, tx?: DbTx): Promise<string | null> {
    return (await this.vendors.findPublic(id, tx))?.name ?? null;
  }
}
