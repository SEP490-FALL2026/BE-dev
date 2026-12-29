import type { AssignmentView } from '../public/licensing.types';

/** An assignment as the wire carries it, with instants as ISO strings and internal fields omitted. */
export const toAssignmentWire = (view: AssignmentView) => {
  const sent: Partial<AssignmentView> = { ...view };
  delete sent.personalCommitmentMonths;
  delete sent.billingAnchorOn;
  delete sent.roleRight;
  delete sent.roleRightOriginId;
  delete sent.roleRightLotId;

  return {
    ...sent,
    failedAt: view.failedAt?.toISOString() ?? null,
    cancelledAt: view.cancelledAt?.toISOString() ?? null,
    createdAt: view.createdAt.toISOString(),
  };
};
