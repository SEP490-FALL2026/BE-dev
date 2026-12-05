export function overdueRecipientsOf(input: {
  claimerEmployeeId: string | null;
  responsibleEmployeeId: string | null;
  usableItAdmins: ReadonlySet<string>;
}): string[] {
  const { claimerEmployeeId, responsibleEmployeeId, usableItAdmins } = input;
  if (claimerEmployeeId && usableItAdmins.has(claimerEmployeeId)) return [claimerEmployeeId];
  if (responsibleEmployeeId && usableItAdmins.has(responsibleEmployeeId)) return [responsibleEmployeeId];

  return [...usableItAdmins];
}
