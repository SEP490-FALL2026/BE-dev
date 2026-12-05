import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { SeatLedgerService } from '../subscription-line/ledger/seat-ledger.service';
import type { SeatPurchaseService } from '../subscription-line/purchase/seat-purchase.service';
import { SeatLedgerApi } from './seat-ledger.api';

it('exposes monthly line prices, including free prices, in the caller transaction', async () => {
  const prices = new Map([['line', 0n]]);
  const pricesOfMonth = jest.fn().mockResolvedValue(prices);
  const api = new SeatLedgerApi({ pricesOfMonth } as unknown as SeatLedgerService, {} as SeatPurchaseService);
  const tx = {} as DbTx;
  expect(await api.pricesOfMonth(['line'], '2026-12-01', tx)).toEqual(new Map([['line', 0n]]));
  expect(pricesOfMonth).toHaveBeenCalledWith(['line'], '2026-12-01', tx);
});
