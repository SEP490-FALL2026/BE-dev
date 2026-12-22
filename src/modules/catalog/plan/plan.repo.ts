import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { fromDateColumn } from '../../../core/business-date';
import type { PlanRevocationInfo, PlanSummary, PlanSummaryWithLogo, WorkspaceDuty } from '../public/catalog.types';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { readSimilarPlanIds, readTierLines } from './plan-cross-check.repo';
import { DbTx } from '../../../infrastructure/database/transaction-runner';
import { escapeLikePattern } from '../../../core/search-key';
import { searchKey } from '../vendor-dictionary/vendor-matcher.policy';
import type {
  NewPlan,
  PlanChanges,
  PlanListFilter,
  PlanLookup,
  PlanRecord,
  PlanSummaryRecord,
  ProvisioningType,
  ReferenceCommitmentMonths,
  ReferencePrice,
  WorkspaceProfileRecord,
} from './plan.types';
import { applicationPlanName } from './plan.policy';
import { mapWorkspaceDutyRow, type WorkspaceDutyRow } from './plan.mapper';

const WITH_APPLICATION = { application: { select: { name: true, kind: true, logoUrl: true } } } as const;
type PlanRow = Prisma.PlanGetPayload<{ include: typeof WITH_APPLICATION }>;
type WorkspaceRow = Prisma.WorkspaceGetPayload<{ include: { admins: true } }>;

/** The reference price of a plan row (`QĐ-113a`): both columns or none (a CHECK of the table). */
const referencePriceOf = (row: {
  referencePriceMinor: bigint | null;
  referencePriceCurrency: string | null;
}): ReferencePrice | null =>
  row.referencePriceMinor === null || row.referencePriceCurrency === null
    ? null
    : { amountMinor: row.referencePriceMinor, currency: row.referencePriceCurrency };

/** The columns of a reference price to write: none when the change leaves it, both null when it clears it. */
const referencePriceColumns = (price: ReferencePrice | null | undefined) =>
  price === undefined
    ? {}
    : { referencePriceMinor: price?.amountMinor ?? null, referencePriceCurrency: price?.currency ?? null };

const toPlan = (row: PlanRow): PlanRecord => ({
  id: row.id,
  applicationId: row.applicationId,
  applicationName: row.application.name,
  applicationLogoUrl: row.application.logoUrl,
  applicationKind: row.application.kind,
  name: row.name,
  provisioningType: row.provisioningType,
  tier: row.tier,
  keyBinding: row.keyBinding,
  pricingModel: row.pricingModel,
  controlLevel: row.controlLevel,
  revocationNote: row.revocationNote,
  sharingPolicy: row.sharingPolicy,
  hasAdminConsole: row.hasAdminConsole,
  referencePrice: referencePriceOf(row),
  referenceCommitmentMonths: row.referenceCommitmentMonths as ReferenceCommitmentMonths | null,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

/**
 * The profile of a plan as the workspace of its vendor says it: the workspace is the source, the old profile of the plan is old data. A workspace
 * nobody is named in (no primary owner and no owner among the administrators) is no profile yet.
 */
const toProfile = (planId: string, row: WorkspaceRow): WorkspaceProfileRecord | null => {
  const members = row.admins.map((member) => ({ employeeId: member.employeeId, role: member.role }));
  const owner = row.primaryOwnerEmployeeId ?? members.find((member) => member.role === 'OWNER')?.employeeId ?? null;
  if (owner === null) return null;

  return {
    planId,
    primaryOwnerEmployeeId: owner,
    members,
    ownerLimit: row.ownerLimit,
    adminLimit: row.adminLimit,
    ownerTransferProcedure: row.ownerTransferProcedure,
    emergencyAccount:
      row.emergencyIdentity === null
        ? null
        : {
            identity: row.emergencyIdentity,
            occupiesSeat: row.emergencyOccupiesSeat as boolean,
            holderEmployeeId: row.emergencyHolderEmployeeId as string,
            lastReviewedOn: fromDateColumn(row.emergencyLastReviewedOn as Date),
          },
    ownerAccountEmail: row.ownerAccountEmail,
    adminNote: row.adminNote,
    updatedAt: row.updatedAt,
  };
};

/** The one writer of `plans`: the plan aggregate (US-04-02). It reads the profile of a plan from the workspace of its vendor. */
@Injectable()
export class PlanRepo {
  constructor(private readonly prisma: PrismaService) {}

  async insert(tx: DbTx, input: NewPlan): Promise<PlanRecord> {
    const row = await tx.plan.create({
      data: {
        organizationId: input.organizationId,
        applicationId: input.applicationId,
        name: input.name,
        normalizedName: searchKey(input.name),
        provisioningType: input.provisioningType,
        tier: input.tier,
        keyBinding: input.keyBinding,
        pricingModel: input.pricingModel,
        controlLevel: input.controlLevel,
        revocationNote: input.revocationNote,
        sharingPolicy: input.sharingPolicy,
        hasAdminConsole: input.hasAdminConsole,
        referencePriceMinor: input.referencePrice?.amountMinor ?? null,
        referencePriceCurrency: input.referencePrice?.currency ?? null,
        referenceCommitmentMonths: input.referenceCommitmentMonths,
      },
      include: WITH_APPLICATION,
    });

    return toPlan(row);
  }

  /** The plan, locked for the rest of the transaction, or null. */
  async lock(tx: DbTx, id: string): Promise<PlanRecord | null> {
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM plans WHERE id = ${id}::uuid FOR UPDATE`;
    if (locked.length === 0) return null;

    return this.find(id, tx);
  }

  async lockSharedMany(tx: DbTx, ids: readonly string[]): Promise<PlanLookup[]> {
    if (ids.length === 0) return [];
    await tx.$queryRaw`SELECT id FROM plans WHERE id = ANY(${[...ids]}::uuid[]) ORDER BY id FOR SHARE`;
    return this.findLookups(ids, tx);
  }

  tierLinesOf = readTierLines;

  /** The plans of the application, locked `FOR UPDATE` for the rest of the transaction, so a grant that holds one is waited for. */
  async lockOfApplication(tx: DbTx, applicationId: string): Promise<void> {
    await tx.$queryRaw`SELECT id FROM plans WHERE application_id = ${applicationId}::uuid ORDER BY id FOR UPDATE`;
  }

  /** The plans declared under an application, by name: the plan, its name and its kind of provisioning. */
  async findOfApplication(
    applicationId: string,
    tx?: DbTx,
  ): Promise<{ id: string; name: string; provisioningType: ProvisioningType }[]> {
    const rows = await (tx ?? this.prisma).plan.findMany({
      where: { applicationId },
      select: { id: true, name: true, provisioningType: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });

    return rows;
  }

  /** The plan of the application with this name (compared as the unique index does), or null: what a 409 on a name shows. */
  async findByName(
    applicationId: string,
    name: string,
  ): Promise<{ id: string; name: string; provisioningType: ProvisioningType } | null> {
    return this.prisma.plan.findFirst({
      where: { applicationId, normalizedName: searchKey(name) },
      select: { id: true, name: true, provisioningType: true },
    });
  }

  async count(): Promise<number> {
    return this.prisma.plan.count();
  }

  async find(id: string, tx?: DbTx): Promise<PlanRecord | null> {
    const row = await (tx ?? this.prisma).plan.findUnique({ where: { id }, include: WITH_APPLICATION });

    return row ? toPlan(row) : null;
  }

  async update(tx: DbTx, id: string, changes: PlanChanges): Promise<PlanRecord> {
    const row = await tx.plan.update({
      where: { id },
      data: {
        ...(changes.name !== undefined ? { name: changes.name, normalizedName: searchKey(changes.name) } : {}),
        ...(changes.provisioningType !== undefined ? { provisioningType: changes.provisioningType } : {}),
        ...(changes.keyBinding !== undefined ? { keyBinding: changes.keyBinding } : {}),
        ...(changes.pricingModel !== undefined ? { pricingModel: changes.pricingModel } : {}),
        ...(changes.tier === undefined ? {} : { tier: changes.tier }),
        ...(changes.controlLevel !== undefined ? { controlLevel: changes.controlLevel } : {}),
        ...(changes.revocationNote !== undefined ? { revocationNote: changes.revocationNote } : {}),
        ...(changes.sharingPolicy !== undefined ? { sharingPolicy: changes.sharingPolicy } : {}),
        ...(changes.hasAdminConsole !== undefined ? { hasAdminConsole: changes.hasAdminConsole } : {}),
        ...referencePriceColumns(changes.referencePrice),
        ...(changes.referenceCommitmentMonths !== undefined
          ? { referenceCommitmentMonths: changes.referenceCommitmentMonths }
          : {}),
      },
      include: WITH_APPLICATION,
    });

    return toPlan(row);
  }

  /** An unlocked read of the plan as the capabilities that hang off it need it (subscriptions, terms); null when absent. */
  async findLookup(id: string, tx?: DbTx): Promise<PlanLookup | null> {
    const row = await (tx ?? this.prisma).plan.findUnique({
      where: { id },
      include: {
        application: { select: { name: true, kind: true, catalogStatus: true } },
      },
    });

    return row
      ? {
          id: row.id,
          name: row.name,
          provisioningType: row.provisioningType,
          tier: row.tier,
          keyBinding: row.keyBinding,
          pricingModel: row.pricingModel,
          sharingPolicy: row.sharingPolicy,
          hasAdminConsole: row.hasAdminConsole,
          referencePriceMinor: row.referencePriceMinor,
          referenceCommitmentMonths: row.referenceCommitmentMonths as ReferenceCommitmentMonths | null,
          applicationId: row.applicationId,
          applicationName: row.application.name,
          applicationKind: row.application.kind,
          applicationStatus: row.application.catalogStatus,
        }
      : null;
  }

  /** The plans with these ids as `findLookup` answers them, in one read; an id that does not exist is absent. */
  async findLookups(ids: readonly string[], tx?: DbTx): Promise<PlanLookup[]> {
    if (ids.length === 0) return [];
    const rows = await (tx ?? this.prisma).plan.findMany({
      where: { id: { in: [...ids] } },
      include: {
        application: { select: { name: true, kind: true, catalogStatus: true, vendorId: true } },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      provisioningType: row.provisioningType,
      tier: row.tier,
      keyBinding: row.keyBinding,
      pricingModel: row.pricingModel,
      sharingPolicy: row.sharingPolicy,
      hasAdminConsole: row.hasAdminConsole,
      referencePriceMinor: row.referencePriceMinor,
      referenceCommitmentMonths: row.referenceCommitmentMonths as ReferenceCommitmentMonths | null,
      applicationId: row.applicationId,
      applicationName: row.application.name,
      applicationKind: row.application.kind,
      applicationStatus: row.application.catalogStatus,
      applicationVendorId: row.application.vendorId,
    }));
  }

  /** How the seats of these plans are taken away, in one read; a plan that does not exist is absent. */
  async findRevocationInfos(ids: readonly string[], tx?: DbTx): Promise<PlanRevocationInfo[]> {
    if (ids.length === 0) return [];
    const rows = await (tx ?? this.prisma).plan.findMany({
      where: { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        applicationId: true,
        provisioningType: true,
        revocationNote: true,
        application: { select: { name: true, logoUrl: true } },
      },
    });

    return rows.map((row) => ({
      planId: row.id,
      planName: row.name,
      applicationId: row.applicationId,
      applicationName: row.application.name,
      applicationLogoUrl: row.application.logoUrl,
      provisioningType: row.provisioningType,
      revocationNote: row.revocationNote,
    }));
  }

  /** The plans with these ids, as far as they exist, with the name and the logo of their application; `tx` reads in the caller's transaction, which sees the plans it made. */
  async findSummaries(ids: readonly string[], tx?: DbTx): Promise<PlanSummary[]> {
    // Only the fields of a summary: a view that answers the object whole must not carry the logo it did not ask for.
    return (await this.findSummariesWithLogo(ids, tx)).map((row) => ({
      planId: row.planId,
      planName: row.planName,
      applicationId: row.applicationId,
      applicationName: row.applicationName,
    }));
  }

  /** The same with the logo of the application, for a view that shows it beside the name (`CT-1`). */
  async findSummariesWithLogo(ids: readonly string[], tx?: DbTx): Promise<PlanSummaryWithLogo[]> {
    if (ids.length === 0) return [];
    const rows = await (tx ?? this.prisma).plan.findMany({
      where: { id: { in: [...ids] } },
      select: { id: true, name: true, applicationId: true, application: { select: { name: true, logoUrl: true } } },
    });

    return rows.map((row) => ({
      planId: row.id,
      planName: row.name,
      applicationId: row.applicationId,
      applicationName: row.application.name,
      applicationLogoUrl: row.application.logoUrl,
    }));
  }

  /**
   * The plans of the other applications in the functional group of this plan's application: what a person may already
   * have that does the same work (`US-05-04` AC-3). Empty when the application is in no group, and when its group is the fixed
   * one that takes every application declared with none (`Khác`, by its system key, not its name): two tools there have no
   * function in common. The first `limit` by id.
   */
  async findSimilarIds(planId: string, limit: number, tx?: DbTx): Promise<string[]> {
    const rows = await (tx ?? this.prisma).$queryRaw<{ id: string }[]>`
      SELECT other.id
        FROM plans own
        JOIN applications own_app ON own_app.id = own.application_id
        JOIN functional_groups own_group ON own_group.id = own_app.functional_group_id
        JOIN applications other_app
          ON other_app.functional_group_id = own_app.functional_group_id AND other_app.id <> own_app.id
        JOIN plans other ON other.application_id = other_app.id
       WHERE own.id = ${planId}::uuid AND own_group.system_key IS DISTINCT FROM 'OTHER'
       ORDER BY other.id
       LIMIT ${limit}`;

    return rows.map((row) => row.id);
  }

  /** The vendor of the application of the plan: null when the application has none (internal software) or the plan does not exist. */
  async findVendorId(planId: string, tx?: DbTx): Promise<string | null> {
    const row = await (tx ?? this.prisma).plan.findUnique({
      where: { id: planId },
      select: { application: { select: { vendorId: true } } },
    });

    return row?.application.vendorId ?? null;
  }

  /** The vendor of the application of each plan, in one read; internal software has none, and a plan that does not exist is not in the map. */
  async findVendorIds(planIds: readonly string[]): Promise<Map<string, string | null>> {
    if (planIds.length === 0) return new Map();
    const rows = await this.prisma.plan.findMany({
      where: { id: { in: [...planIds] } },
      select: { id: true, application: { select: { vendorId: true } } },
    });

    return new Map(rows.map((row) => [row.id, row.application.vendorId]));
  }

  /** The IT Admin responsible for the application of the plan now (`QĐ-111g`); null when there is none or the plan does not exist. */
  async findResponsibleItAdminId(planId: string, tx?: DbTx): Promise<string | null> {
    const row = await (tx ?? this.prisma).plan.findUnique({
      where: { id: planId },
      select: { application: { select: { responsibleItAdminEmployeeId: true } } },
    });

    return row?.application.responsibleItAdminEmployeeId ?? null;
  }

  /** The same, locked `FOR SHARE` for the rest of the transaction so its kind cannot change under the caller. */
  async lockSharedLookup(tx: DbTx, id: string): Promise<PlanLookup | null> {
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM plans WHERE id = ${id}::uuid FOR SHARE`;
    if (locked.length === 0) return null;

    return this.findLookup(id, tx);
  }

  /**
   * Locks the application `FOR SHARE` first, then the plan `FOR SHARE` (`applications` before `plans`, matching
   * `ApplicationRetirementService` so retirement and lot creation serialize without deadlocking); returns null when absent.
   */
  async lockSharedWithApplicationLookup(tx: DbTx, id: string): Promise<PlanLookup | null> {
    const lockedApp = await tx.$queryRaw<{ id: string }[]>`
      SELECT a.id
        FROM applications a
        JOIN plans p ON p.application_id = a.id
       WHERE p.id = ${id}::uuid
       FOR SHARE OF a
    `;
    if (lockedApp.length === 0) return null;
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM plans WHERE id = ${id}::uuid FOR SHARE`;
    if (locked.length === 0) return null;

    return this.findLookup(id, tx);
  }

  /**
   * The same, locked `FOR UPDATE` for the rest of the transaction: two writers that decide something across the subscriptions of a
   * plan (which one prices it) take turns, and a reader that holds the plan `FOR SHARE` waits for them.
   */
  async lockExclusiveLookup(tx: DbTx, id: string): Promise<PlanLookup | null> {
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM plans WHERE id = ${id}::uuid FOR UPDATE`;
    if (locked.length === 0) return null;

    return this.findLookup(id, tx);
  }

  /**
   * One page by application name then plan name, and the total for the same filter, from one snapshot. The revocation note
   * (up to 2000 characters a plan) is not selected: the list does not show it (`LD-05`).
   */
  async list(filter: PlanListFilter): Promise<{ items: PlanSummaryRecord[]; total: number }> {
    const key = filter.search ? searchKey(filter.search) : '';
    const application: Prisma.ApplicationWhereInput = {
      ...(filter.functionalGroupId ? { functionalGroupId: filter.functionalGroupId } : {}),
      ...(filter.status ? { catalogStatus: filter.status } : {}),
    };
    const where: Prisma.PlanWhereInput = {
      ...(filter.applicationId ? { applicationId: filter.applicationId } : {}),
      ...(filter.provisioningType ? { provisioningType: filter.provisioningType } : {}),
      ...(filter.keyBinding ? { keyBinding: filter.keyBinding } : {}),
      ...(Object.keys(application).length > 0 ? { application: { is: application } } : {}),
    };

    return this.prisma.$transaction(
      async (tx) => {
        // A search is text, not a pattern: a `%` or `_` in it matches itself, so the match is made in SQL with the pattern escaped.
        if (key) where.id = { in: await this.idsMatching(tx, key) };
        const rows = await tx.plan.findMany({
          where,
          select: {
            id: true,
            applicationId: true,
            name: true,
            provisioningType: true,
            keyBinding: true,
            pricingModel: true,
            controlLevel: true,
            sharingPolicy: true,
            hasAdminConsole: true,
            referencePriceMinor: true,
            referencePriceCurrency: true,
            referenceCommitmentMonths: true,
            tier: true,
            createdAt: true,
            updatedAt: true,
            application: { select: { name: true, kind: true, logoUrl: true } },
          },
          orderBy: [{ application: { normalizedName: 'asc' } }, { normalizedName: 'asc' }, { id: 'asc' }],
          skip: filter.skip,
          take: filter.take,
        });

        return {
          items: rows.map(
            ({ application, referencePriceMinor, referencePriceCurrency, referenceCommitmentMonths, ...row }) => ({
              ...row,
              referencePrice: referencePriceOf({ referencePriceMinor, referencePriceCurrency }),
              referenceCommitmentMonths: referenceCommitmentMonths as ReferenceCommitmentMonths | null,
              applicationName: application.name,
              applicationLogoUrl: application.logoUrl,
              applicationKind: application.kind,
            }),
          ),
          total: await tx.plan.count({ where }),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  /** The plans whose own name, or the name of their application, contains the text (a search key), the text taken literally. */
  private async idsMatching(tx: DbTx, key: string): Promise<string[]> {
    const pattern = `%${escapeLikePattern(key)}%`;
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT p.id FROM plans p JOIN applications a ON a.id = p.application_id
       WHERE p.normalized_name LIKE ${pattern} ESCAPE '\\' OR a.normalized_name LIKE ${pattern} ESCAPE '\\'`;

    return rows.map((row) => row.id);
  }

  async findProfile(planId: string, tx?: DbTx): Promise<WorkspaceProfileRecord | null> {
    return (await this.findProfilesOf([planId], tx)).get(planId) ?? null;
  }

  /**
   * The plans that need at least two admins at the vendor (a `K2` plan, or a `K4` plan with an admin console, `QĐ-110k`, `R-53`) and have a subscription
   * in use: the ones whose flag a reader of the subscriptions sees. One read.
   */
  async findIdsNeedingVendorAdminsInUse(tx?: DbTx): Promise<string[]> {
    const rows = await (tx ?? this.prisma).plan.findMany({
      where: {
        OR: [{ provisioningType: 'K2' }, { provisioningType: 'K4', hasAdminConsole: true }],
        subscriptions: { some: { status: 'ACTIVE' } },
      },
      select: { id: true },
      orderBy: { id: 'asc' },
    });

    return rows.map((row) => row.id);
  }

  /**
   * The workspace each of these plans reads its profile from (B2-R5): the only workspace of the vendor of its application; with several, the one that
   * holds a live subscription of the plan, else the one made first. A plan of no vendor, or of a vendor with no workspace, is absent.
   */
  private async workspacesOfPlans(planIds: readonly string[], tx?: DbTx): Promise<Map<string, WorkspaceRow>> {
    const db = tx ?? this.prisma;
    const plans = await db.plan.findMany({
      where: { id: { in: [...planIds] } },
      select: { id: true, application: { select: { vendorId: true } } },
    });
    const vendorIds = [
      ...new Set(plans.flatMap((plan) => (plan.application.vendorId ? [plan.application.vendorId] : []))),
    ];
    if (vendorIds.length === 0) return new Map();
    const workspaces = await db.workspace.findMany({
      where: { vendorId: { in: vendorIds } },
      include: { admins: true },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    const several = plans.filter(
      (plan) => workspaces.filter((workspace) => workspace.vendorId === plan.application.vendorId).length > 1,
    );
    const live =
      several.length === 0
        ? []
        : await db.subscription.findMany({
            where: {
              planId: { in: several.map((plan) => plan.id) },
              workspaceId: { not: null },
              status: { in: ['DRAFT', 'ACTIVE'] },
              renewedBy: null,
            },
            select: { planId: true, workspaceId: true },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          });
    const chosen = new Map<string, WorkspaceRow>();
    for (const plan of plans) {
      const ofVendor = workspaces.filter((workspace) => workspace.vendorId === plan.application.vendorId);
      const held = live.find((row) => row.planId === plan.id)?.workspaceId;
      const workspace = ofVendor.length > 1 ? (ofVendor.find((row) => row.id === held) ?? ofVendor[0]) : ofVendor[0];
      if (workspace) chosen.set(plan.id, workspace);
    }

    return chosen;
  }

  /** The profiles of these plans in one read, by plan; a plan with none is absent. */
  async findProfilesOf(planIds: readonly string[], tx?: DbTx): Promise<Map<string, WorkspaceProfileRecord>> {
    if (planIds.length === 0) return new Map();
    const profiles = new Map<string, WorkspaceProfileRecord>();
    for (const [planId, workspace] of await this.workspacesOfPlans(planIds, tx)) {
      const profile = toProfile(planId, workspace);
      if (profile) profiles.set(planId, profile);
    }

    return profiles;
  }

  /**
   * The workspaces these people own or administer, one row for each person and workspace, the primary owner first (one read, `US-03-04` AC-28). A
   * row names the plan the workspace is known by: the first plan (by name) with a live subscription in it, else the first plan of the vendor the company
   * administers at the vendor; a workspace with no such plan is left out. One constant SQL query regardless of how many workspaces match.
   */
  async findWorkspaceDuties(employeeIds: readonly string[], tx?: DbTx): Promise<WorkspaceDuty[]> {
    if (employeeIds.length === 0) return [];
    const ids = [...employeeIds];
    const rows = await (tx ?? this.prisma).$queryRaw<WorkspaceDutyRow[]>`
      WITH matched_ws AS (
        SELECT w.id, w.name, w.vendor_id, w.primary_owner_employee_id,
               w.responsible_it_admin_employee_id, (w.emergency_identity IS NOT NULL) AS emergency_account_declared
          FROM workspaces w
         WHERE w.primary_owner_employee_id = ANY(${ids}::uuid[])
            OR EXISTS (SELECT 1 FROM workspace_admins wa WHERE wa.workspace_id = w.id AND wa.employee_id = ANY(${ids}::uuid[]))
      ),
      ws_admins AS (
        SELECT wa.workspace_id,
               COALESCE(jsonb_agg(jsonb_build_object('employeeId', wa.employee_id::text, 'role', wa.role::text) ORDER BY wa.employee_id), '[]'::jsonb) AS members
          FROM workspace_admins wa JOIN matched_ws mw ON mw.id = wa.workspace_id GROUP BY wa.workspace_id
      ),
      picked_plan AS (
        SELECT DISTINCT ON (mw.id) mw.id AS workspace_id, p.id AS plan_id, p.name AS plan_name, a.name AS application_name
          FROM matched_ws mw JOIN applications a ON a.vendor_id = mw.vendor_id JOIN plans p ON p.application_id = a.id
         WHERE p.provisioning_type = 'K2' OR (p.provisioning_type = 'K4' AND p.has_admin_console = true)
         ORDER BY mw.id,
                  EXISTS (SELECT 1 FROM subscriptions s WHERE s.workspace_id = mw.id AND s.plan_id = p.id
                             AND s.status IN ('DRAFT', 'ACTIVE') AND s.closed_at IS NULL AND NOT EXISTS (SELECT 1 FROM subscriptions r WHERE r.renewed_from_id = s.id)) DESC,
                  p.name ASC, p.id ASC
      )
      SELECT mw.id::text AS workspace_id, mw.name AS workspace_name, mw.vendor_id::text AS vendor_id,
             mw.primary_owner_employee_id::text AS primary_owner_employee_id, mw.responsible_it_admin_employee_id::text AS responsible_it_admin_employee_id,
             mw.emergency_account_declared, COALESCE(wa.members, '[]'::jsonb) AS members,
             pp.plan_id::text AS plan_id, pp.plan_name, pp.application_name
        FROM matched_ws mw JOIN picked_plan pp ON pp.workspace_id = mw.id LEFT JOIN ws_admins wa ON wa.workspace_id = mw.id
       ORDER BY mw.id ASC
    `;

    return rows.flatMap((row) => mapWorkspaceDutyRow(row, ids));
  }

  /** The name of each of these plans as a sentence names it ("application – plan"), by id, in one read; an id that does not exist is absent. */
  async namesOf(ids: readonly string[], tx?: DbTx): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const rows = await (tx ?? this.prisma).plan.findMany({
      where: { id: { in: [...ids] } },
      select: { id: true, name: true, application: { select: { name: true } } },
    });

    return new Map(rows.map((row) => [row.id, applicationPlanName(row.application.name, row.name)]));
  }

  /** Batched candidates for policy cross-checks, without expanding this repository's query body. */
  findSimilarPlanIdsOf(planIds: readonly string[], options: { includeSameApplication: true }, tx?: DbTx) {
    return readSimilarPlanIds(tx ?? this.prisma, planIds, options);
  }
}
