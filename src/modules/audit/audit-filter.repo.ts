import type { Prisma } from '../../generated/prisma/client';

/** What the Super Admin may narrow the trail by (US-01-06 main flow). Every field is optional and they combine. */
export interface AuditEventFilter {
  resourceType?: string;
  /** Only meaningful with `resourceType`: an id means nothing without knowing what it identifies. */
  resourceId?: string;
  actorAppUserId?: string;
  /** Exact match (single value). */
  action?: string;
  /** Match any of these exact actions (`in`). */
  actions?: readonly string[];
  /** Match actions starting with this prefix (`startsWith`). */
  actionPrefix?: string;
  /** Inclusive start of the time window. */
  occurredFrom?: Date;
  /** Exclusive end of the time window: the window is `[from, to)`, so adjacent windows never share an event. */
  occurredTo?: Date;
}

function actionFilterOf(filter: AuditEventFilter): Prisma.AuditEventWhereInput['action'] {
  if (filter.actions && filter.actions.length > 0) return { in: [...filter.actions] };
  if (filter.action !== undefined) return filter.action;
  if (filter.actionPrefix !== undefined) return { startsWith: filter.actionPrefix };

  return undefined;
}

function occurredAtFilterOf(filter: AuditEventFilter): Prisma.AuditEventWhereInput['occurredAt'] {
  if (filter.occurredFrom === undefined && filter.occurredTo === undefined) return undefined;

  return {
    ...(filter.occurredFrom !== undefined ? { gte: filter.occurredFrom } : {}),
    ...(filter.occurredTo !== undefined ? { lt: filter.occurredTo } : {}),
  };
}

/**
 * The one `where` the page and its total are both built from. It never carries an organization: this is
 * one installation for one organization (ADR-01), and the client does not get to choose which log to read.
 */
export function buildAuditEventWhere(filter: AuditEventFilter): Prisma.AuditEventWhereInput {
  const { resourceType, resourceId, actorAppUserId } = filter;
  const actionWhere = actionFilterOf(filter);
  const occurredAtWhere = occurredAtFilterOf(filter);

  return {
    ...(resourceType !== undefined ? { resourceType } : {}),
    ...(resourceType !== undefined && resourceId !== undefined ? { resourceId } : {}),
    ...(actorAppUserId !== undefined ? { actorAppUserId } : {}),
    ...(actionWhere !== undefined ? { action: actionWhere } : {}),
    ...(occurredAtWhere !== undefined ? { occurredAt: occurredAtWhere } : {}),
  };
}
