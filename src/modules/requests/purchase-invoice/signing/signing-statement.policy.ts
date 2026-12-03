export const SIGNING_STATEMENTS = {
  'PI-SIGN-1': 'Tôi đã đối chiếu hóa đơn này với chứng từ kèm theo và chịu trách nhiệm xác nhận khoản chi này.',
} as const;

export type SigningStatementVersion = keyof typeof SIGNING_STATEMENTS;
export const CURRENT_SIGNING_STATEMENT_VERSION: SigningStatementVersion = 'PI-SIGN-1';

export function signingStatementOf(version: string): string | null {
  return Object.prototype.hasOwnProperty.call(SIGNING_STATEMENTS, version)
    ? SIGNING_STATEMENTS[version as SigningStatementVersion]
    : null;
}
