import { ConfirmationRefusedError } from '../../../identity-access/public/confirmation.errors';
import { toPurchaseInvoiceApiException } from '../purchase-invoice.http-errors';
import { mapConfirmationRefusalToInvoice } from './signing-code.policy';
import { CURRENT_SIGNING_STATEMENT_VERSION, SIGNING_STATEMENTS, signingStatementOf } from './signing-statement.policy';

describe('signing-code.policy', () => {
  it('VD-15b: maps SUBJECT_MISMATCH and CODE_EXPIRED to SIGNING_CODE_EXPIRED', () => {
    expect(mapConfirmationRefusalToInvoice(new ConfirmationRefusedError('SUBJECT_MISMATCH'))).toMatchObject({
      reason: 'SIGNING_CODE_EXPIRED',
    });
    expect(mapConfirmationRefusalToInvoice(new ConfirmationRefusedError('CODE_EXPIRED'))).toMatchObject({
      reason: 'SIGNING_CODE_EXPIRED',
    });
  });

  it('VD-19b: maps NO_LOGIN_EMAIL to SIGNING_CODE_EXPIRED with SIGNER_EMAIL_MISSING', () => {
    expect(mapConfirmationRefusalToInvoice(new ConfirmationRefusedError('NO_LOGIN_EMAIL'))).toMatchObject({
      reason: 'SIGNING_CODE_EXPIRED',
      problem: 'SIGNER_EMAIL_MISSING',
    });
  });

  it('maps CODE_IN_PROGRESS to 409 PURCHASE_INVOICE.SIGNING_CODE_IN_PROGRESS', () => {
    const mapped = mapConfirmationRefusalToInvoice(new ConfirmationRefusedError('CODE_IN_PROGRESS'));
    expect(mapped.reason).toBe('SIGNING_CODE_IN_PROGRESS');
    const http = toPurchaseInvoiceApiException(mapped) as { getStatus: () => number; getResponse: () => object };
    expect(http.getStatus()).toBe(409);
    expect(http.getResponse()).toMatchObject({ code: 'PURCHASE_INVOICE.SIGNING_CODE_IN_PROGRESS' });
  });

  it('maps LOCKED, INVALID, RATE_LIMITED, STATEMENT_NOT_ACCEPTED, and STATEMENT_OUTDATED with details', () => {
    expect(mapConfirmationRefusalToInvoice(new ConfirmationRefusedError('CODE_LOCKED'))).toMatchObject({
      reason: 'SIGNING_CODE_LOCKED',
    });
    expect(
      mapConfirmationRefusalToInvoice(new ConfirmationRefusedError('CODE_INVALID', { attemptsLeft: 3 })),
    ).toMatchObject({ reason: 'SIGNING_CODE_INVALID', extra: { attemptsLeft: 3 } });
    expect(
      mapConfirmationRefusalToInvoice(new ConfirmationRefusedError('RATE_LIMITED', { retryAfterSeconds: 45 })),
    ).toMatchObject({ reason: 'SIGNING_CODE_RATE_LIMITED', extra: { retryAfterSeconds: 45 } });
    expect(mapConfirmationRefusalToInvoice(new ConfirmationRefusedError('STATEMENT_NOT_ACCEPTED'))).toMatchObject({
      reason: 'STATEMENT_NOT_ACCEPTED',
    });
    expect(
      mapConfirmationRefusalToInvoice(
        new ConfirmationRefusedError('STATEMENT_OUTDATED', { currentVersion: 'PI-SIGN-2' }),
      ),
    ).toMatchObject({ reason: 'STATEMENT_OUTDATED', extra: { currentVersion: 'PI-SIGN-2' } });
  });

  it('exposes the versioned Vietnamese signing statement', () => {
    expect(CURRENT_SIGNING_STATEMENT_VERSION).toBe('PI-SIGN-1');
    expect(signingStatementOf('PI-SIGN-1')).toBe(SIGNING_STATEMENTS['PI-SIGN-1']);
    expect(signingStatementOf('PI-SIGN-999')).toBeNull();
  });
});
