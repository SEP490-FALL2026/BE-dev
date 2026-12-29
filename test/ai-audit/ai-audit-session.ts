export const SESSION_REFRESH_MS = 10 * 60 * 1000;

export function needsRefresh(issuedAt: number, now: number): boolean {
  return now - issuedAt > SESSION_REFRESH_MS;
}
