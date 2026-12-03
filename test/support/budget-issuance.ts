import request from 'supertest';
import { AccountRateLimiter } from '../../src/infrastructure/security/account-rate-limit';
import { VersionIssueBodyDto } from '../../src/modules/budgets/version/version-issuance.dto';
import { VersionIssuanceService } from '../../src/modules/budgets/version/issuance/version-issuance.service';
import type { IssuedConfirmation } from '../../src/modules/identity-access/public/confirmation.types';
import { principalOf, sent } from './builders/account.builder';
import { confirmationBody, decryptConfirmationCode } from './confirmation-challenge';
import type { HttpTestApp } from './http-test-app';

/*
 * budget-review-v2 R5: an approved version a suite needs as the current budget is issued by Finance with the code of its mail.
 */

/**
 * Issues approved versions through the services the two routes of `budget-version-issuances` call. The quota of 20 codes an hour for
 * one account is not what the suites that only stand on a budget are about, and one of them issues more than that, so the one code
 * asked here does not count against it.
 */
export async function issueVersions(
  ctx: HttpTestApp,
  financeAccount: { accessToken: string },
  versionIds: string[],
): Promise<void> {
  const finance = await principalOf(ctx, financeAccount.accessToken);
  const issuances = ctx.app.get(VersionIssuanceService, { strict: false });
  const quota = jest
    .spyOn(ctx.app.get(AccountRateLimiter, { strict: false }), 'consume')
    .mockResolvedValueOnce({ allowed: true, retryAfterMs: 0 });
  try {
    const issued = await issuances.issueCode(finance, versionIds);
    const code = await decryptConfirmationCode(ctx, issued.challengeId);
    const body = { versionIds, ...confirmationBody(issued, code) };
    await issuances.issue(finance, VersionIssueBodyDto.create(sent(body)));
  } finally {
    quota.mockRestore();
  }
}

/** Asks for the code of these versions over the route and reads it from the mail; returns the issuing with it, not yet sent. */
export async function preparedIssuance(
  ctx: HttpTestApp,
  financeAccount: { accessToken: string },
  versionIds: string[],
): Promise<() => request.Test> {
  const post = (path: string, body: object) =>
    request(ctx.app.getHttpServer())
      .post(`/api/v1/budget-version-issuances${path}`)
      .set({ Authorization: `Bearer ${financeAccount.accessToken}` })
      .send(body);
  const challenge = await post('/confirmation-challenges', { versionIds }).expect(201);
  const issued = (challenge.body as { data: IssuedConfirmation }).data;
  const code = await decryptConfirmationCode(ctx, issued.challengeId);

  return () => post('', { versionIds, ...confirmationBody(issued, code) });
}
