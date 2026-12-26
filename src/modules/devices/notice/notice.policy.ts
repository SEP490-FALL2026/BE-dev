export interface NoticeCollectionFlags {
  includesToolStatus: boolean;
  includesAccountIdentity: boolean;
}

/**
 * A version that starts collecting the status of tools or the identity of AI accounts where the version in force did
 * not must be acknowledged again (`US-09-03` AC-11): otherwise a holder would be collected from on a notice that never
 * named it. The first version has nobody to ask yet.
 */
export function needsReacknowledgement(current: NoticeCollectionFlags | null, next: NoticeCollectionFlags): boolean {
  if (current === null) return false;
  return (
    (!current.includesToolStatus && next.includesToolStatus) ||
    (!current.includesAccountIdentity && next.includesAccountIdentity)
  );
}
