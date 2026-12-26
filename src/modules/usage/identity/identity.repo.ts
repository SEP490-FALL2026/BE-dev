import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import type { DbTx } from '../../../infrastructure/database/transaction-runner';
import type { UsageIdentifierType } from '../vendor-source/vendor-source.types';
import {
  MAX_CANDIDATES,
  type MappingConfidence,
  type MappingMethod,
  type MappingRecord,
  type NewMapping,
  type NewUnmatched,
  type UnmatchedReason,
  type UnmatchedRecord,
  type UnmatchedStatus,
} from './identity.types';

/**
 * The most identifiers one statement names: PostgreSQL takes at most 32 767 bound parameters, and a report of a vendor may name 50 000 people,
 * so a longer list is read in slices of this many (`US-10-02`, the performance case of the confirmation).
 */
const IDENTIFIERS_PER_STATEMENT = 10_000;

const slicesOf = (identifiers: readonly string[]): string[][] => {
  const slices: string[][] = [];
  for (let start = 0; start < identifiers.length; start += IDENTIFIERS_PER_STATEMENT) {
    slices.push(identifiers.slice(start, start + IDENTIFIERS_PER_STATEMENT));
  }

  return slices;
};

const toMapping = (row: Prisma.UsageIdentityMappingGetPayload<object>): MappingRecord => ({ ...row });
const toUnmatched = (row: Prisma.UsageUnmatchedIdentityGetPayload<object>): UnmatchedRecord => ({ ...row });

/** The one writer of `usage_identity_mappings` and `usage_unmatched_identities`: who an identifier is, and who nobody could tell. */
@Injectable()
export class IdentityRepo {
  constructor(private readonly prisma: PrismaService) {}

  // --- mappings -------------------------------------------------------------------------

  /** The mappings in force for these identifiers of one application, by normalized identifier. */
  async mappingsInForce(
    applicationId: string,
    identifierType: UsageIdentifierType,
    normalizedIdentifiers: readonly string[],
    tx?: DbTx,
  ): Promise<Map<string, MappingRecord>> {
    const mappings = new Map<string, MappingRecord>();
    for (const slice of slicesOf(normalizedIdentifiers)) {
      const rows = await (tx ?? this.prisma).usageIdentityMapping.findMany({
        where: { applicationId, identifierType, normalizedIdentifier: { in: slice }, endedAt: null },
      });
      for (const row of rows) mappings.set(row.normalizedIdentifier, toMapping(row));
    }

    return mappings;
  }

  /** The active email mappings pointing to any of these people at one application. */
  async emailMappingsOf(
    employeeIds: readonly string[],
    applicationId: string,
    tx?: DbTx,
  ): Promise<{ employeeId: string; normalizedIdentifier: string }[]> {
    const found: { employeeId: string; normalizedIdentifier: string }[] = [];
    for (const slice of slicesOf(employeeIds)) {
      const rows = await (tx ?? this.prisma).usageIdentityMapping.findMany({
        where: { applicationId, identifierType: 'EMAIL', employeeId: { in: slice }, endedAt: null },
        select: { employeeId: true, normalizedIdentifier: true },
      });
      for (const row of rows) found.push(row);
    }

    return found;
  }

  /** The identifiers of these that had a mapping the IT Admin ended: the match never ties them again by itself (`FR-4.6`, `INV-12`). */
  async identifiersWithEndedMapping(
    applicationId: string,
    identifierType: UsageIdentifierType,
    normalizedIdentifiers: readonly string[],
    tx?: DbTx,
  ): Promise<Set<string>> {
    const ended = new Set<string>();
    for (const slice of slicesOf(normalizedIdentifiers)) {
      const rows = await (tx ?? this.prisma).usageIdentityMapping.findMany({
        where: { applicationId, identifierType, normalizedIdentifier: { in: slice }, endedAt: { not: null } },
        select: { normalizedIdentifier: true },
        distinct: ['normalizedIdentifier'],
      });
      for (const row of rows) ended.add(row.normalizedIdentifier);
    }

    return ended;
  }

  /** Writes the mapping unless one is in force already (the unique index of the identifier says which wins); returns its id or null. */
  async insertMappingIfAbsent(tx: DbTx, input: NewMapping): Promise<string | null> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO usage_identity_mappings (organization_id, application_id, identifier_type, normalized_identifier, raw_identifier,
        employee_id, method, confidence, confirmed_by_app_user_id)
      VALUES (${input.organizationId}::uuid, ${input.applicationId}::uuid, ${input.identifierType}::"UsageIdentifierType",
        ${input.normalizedIdentifier}, ${input.rawIdentifier}, ${input.employeeId}::uuid, ${input.method}::"UsageMatchMethod",
        ${input.confidence}::"UsageMatchConfidence", ${input.confirmedByAppUserId}::uuid)
      ON CONFLICT (organization_id, application_id, identifier_type, normalized_identifier) WHERE ended_at IS NULL DO NOTHING
      RETURNING id`;

    return rows[0]?.id ?? null;
  }

  /**
   * Writes many mappings in one statement, those a match of a report makes, each with the account that confirmed the report (`FR-4.5`: who
   * confirmed a mapping is kept); an identifier that has a mapping in force already is left as it is. Returns the id of each one written, by
   * normalized identifier.
   */
  async insertMappingsIfAbsent(
    tx: DbTx,
    input: Array<
      Omit<NewMapping, 'method' | 'confidence' | 'confirmedByAppUserId'> & {
        method: MappingMethod;
        confidence: MappingConfidence;
      }
    >,
    confirmedByAppUserId: string | null = null,
  ): Promise<Map<string, string>> {
    if (input.length === 0) return new Map();
    const first = input[0];
    const rows = await tx.$queryRaw<{ id: string; normalized_identifier: string }[]>`
      INSERT INTO usage_identity_mappings (organization_id, application_id, identifier_type, normalized_identifier, raw_identifier,
        employee_id, method, confidence, confirmed_by_app_user_id)
      SELECT ${first.organizationId}::uuid, ${first.applicationId}::uuid, ${first.identifierType}::"UsageIdentifierType", t.normalized,
             t.raw, t.employee::uuid, t.method::"UsageMatchMethod", t.confidence::"UsageMatchConfidence", ${confirmedByAppUserId}::uuid
        FROM unnest(${input.map((item) => item.normalizedIdentifier)}::text[], ${input.map((item) => item.rawIdentifier)}::text[],
                    ${input.map((item) => item.employeeId)}::text[], ${input.map((item) => item.method)}::text[],
                    ${input.map((item) => item.confidence)}::text[]) AS t(normalized, raw, employee, method, confidence)
      ON CONFLICT (organization_id, application_id, identifier_type, normalized_identifier) WHERE ended_at IS NULL DO NOTHING
      RETURNING id, normalized_identifier`;

    return new Map(rows.map((row) => [row.normalized_identifier, row.id]));
  }

  async findMapping(id: string, tx?: DbTx): Promise<MappingRecord | null> {
    const row = await (tx ?? this.prisma).usageIdentityMapping.findUnique({ where: { id } });

    return row ? toMapping(row) : null;
  }

  /** The mapping, locked `FOR UPDATE` until the transaction ends. */
  async lockMapping(tx: DbTx, id: string): Promise<MappingRecord | null> {
    const locked = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM usage_identity_mappings WHERE id = ${id}::uuid FOR UPDATE`;

    return locked.length === 0 ? null : this.findMapping(id, tx);
  }

  async endMapping(tx: DbTx, id: string, input: { byAppUserId: string; reason: string; at: Date }): Promise<void> {
    await tx.usageIdentityMapping.update({
      where: { id },
      data: { endedAt: input.at, endedByAppUserId: input.byAppUserId, endReason: input.reason },
    });
  }

  async pageMappings(filter: {
    applicationId?: string;
    /** Only the mappings of these people (the ones the reader may read). */
    employeeIds: readonly string[];
    inForceOnly: boolean;
    skip: number;
    take: number;
  }): Promise<{ items: MappingRecord[]; total: number }> {
    const where: Prisma.UsageIdentityMappingWhereInput = {
      ...(filter.applicationId ? { applicationId: filter.applicationId } : {}),
      employeeId: { in: [...filter.employeeIds] },
      ...(filter.inForceOnly ? { endedAt: null } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.usageIdentityMapping.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: filter.skip,
        take: filter.take,
      }),
      this.prisma.usageIdentityMapping.count({ where }),
    ]);

    return { items: rows.map(toMapping), total };
  }

  // --- the queue of identifiers nobody could tell -----------------------------------------

  /**
   * Opens the identifier in the queue, or, when it is there and not resolved, tells it was seen again in the import (the reason and the
   * candidates are the latest). A dismissed identifier stays dismissed: dismissing does not hide it from the conclusions (`INV-12`).
   */
  async upsertUnmatched(tx: DbTx, input: NewUnmatched): Promise<void> {
    const candidates = input.candidateEmployeeIds.slice(0, MAX_CANDIDATES);
    await tx.$executeRaw`
      INSERT INTO usage_unmatched_identities (organization_id, application_id, source_id, identifier_type, normalized_identifier,
        raw_identifier, reason, status, candidate_employee_ids, first_import_id, last_import_id)
      VALUES (${input.organizationId}::uuid, ${input.applicationId}::uuid, ${input.sourceId}::uuid,
        ${input.identifierType}::"UsageIdentifierType", ${input.normalizedIdentifier}, ${input.rawIdentifier},
        ${input.reason}::"UsageUnmatchedReason", 'OPEN', ${candidates}::uuid[], ${input.importId}::uuid, ${input.importId}::uuid)
      ON CONFLICT (organization_id, application_id, identifier_type, normalized_identifier) WHERE status <> 'RESOLVED'
      DO UPDATE SET last_import_id = EXCLUDED.last_import_id, reason = EXCLUDED.reason,
        candidate_employee_ids = EXCLUDED.candidate_employee_ids, source_id = EXCLUDED.source_id`;
  }

  /** Opens or refreshes many identifiers of one application and source in the queue, in one statement (see `upsertUnmatched`). */
  async upsertUnmatchedMany(
    tx: DbTx,
    input: {
      organizationId: string;
      applicationId: string;
      sourceId: string;
      identifierType: UsageIdentifierType;
      importId: string;
    },
    items: ReadonlyArray<{
      normalizedIdentifier: string;
      rawIdentifier: string;
      reason: UnmatchedReason;
      candidateEmployeeIds: string[];
    }>,
  ): Promise<void> {
    if (items.length === 0) return;
    await tx.$executeRaw`
      INSERT INTO usage_unmatched_identities (organization_id, application_id, source_id, identifier_type, normalized_identifier,
        raw_identifier, reason, status, candidate_employee_ids, first_import_id, last_import_id)
      SELECT ${input.organizationId}::uuid, ${input.applicationId}::uuid, ${input.sourceId}::uuid,
             ${input.identifierType}::"UsageIdentifierType", t.normalized, t.raw, t.reason::"UsageUnmatchedReason", 'OPEN',
             CASE WHEN t.candidates = '' THEN '{}'::uuid[] ELSE string_to_array(t.candidates, ',')::uuid[] END,
             ${input.importId}::uuid, ${input.importId}::uuid
        FROM unnest(${items.map((item) => item.normalizedIdentifier)}::text[], ${items.map((item) => item.rawIdentifier)}::text[],
                    ${items.map((item) => item.reason)}::text[],
                    ${items.map((item) => item.candidateEmployeeIds.slice(0, MAX_CANDIDATES).join(','))}::text[])
             AS t(normalized, raw, reason, candidates)
      ON CONFLICT (organization_id, application_id, identifier_type, normalized_identifier) WHERE status <> 'RESOLVED'
      DO UPDATE SET last_import_id = EXCLUDED.last_import_id, reason = EXCLUDED.reason,
        candidate_employee_ids = EXCLUDED.candidate_employee_ids, source_id = EXCLUDED.source_id`;
  }

  /** The identifiers now matched by a mapping leave the queue as resolved, in one statement. */
  async resolveByMappings(
    tx: DbTx,
    input: { applicationId: string; identifierType: UsageIdentifierType; byAppUserId: string; at: Date },
    mappings: ReadonlyMap<string, string>,
  ): Promise<number> {
    if (mappings.size === 0) return 0;
    const entries = [...mappings.entries()];

    return tx.$executeRaw`
      UPDATE usage_unmatched_identities u
         SET status = 'RESOLVED', resolved_mapping_id = t.mapping::uuid, handled_by_app_user_id = ${input.byAppUserId}::uuid,
             handled_at = ${input.at}
        FROM unnest(${entries.map(([identifier]) => identifier)}::text[], ${entries.map(([, id]) => id)}::text[]) AS t(normalized, mapping)
       WHERE u.application_id = ${input.applicationId}::uuid AND u.identifier_type = ${input.identifierType}::"UsageIdentifierType"
         AND u.normalized_identifier = t.normalized AND u.status <> 'RESOLVED'`;
  }

  /** Marks the identifiers resolved by a mapping: they are matched now, so they leave the queue. */
  async resolveByMapping(
    tx: DbTx,
    input: {
      applicationId: string;
      identifierType: UsageIdentifierType;
      normalizedIdentifier: string;
      mappingId: string;
      byAppUserId: string;
      at: Date;
    },
  ): Promise<number> {
    const result = await tx.usageUnmatchedIdentity.updateMany({
      where: {
        applicationId: input.applicationId,
        identifierType: input.identifierType,
        normalizedIdentifier: input.normalizedIdentifier,
        status: { not: 'RESOLVED' },
      },
      data: {
        status: 'RESOLVED',
        resolvedMappingId: input.mappingId,
        handledByAppUserId: input.byAppUserId,
        handledAt: input.at,
      },
    });

    return result.count;
  }

  async findUnmatched(id: string, tx?: DbTx): Promise<UnmatchedRecord | null> {
    const row = await (tx ?? this.prisma).usageUnmatchedIdentity.findUnique({ where: { id } });

    return row ? toUnmatched(row) : null;
  }

  async lockUnmatched(tx: DbTx, id: string): Promise<UnmatchedRecord | null> {
    const locked = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM usage_unmatched_identities WHERE id = ${id}::uuid FOR UPDATE`;

    return locked.length === 0 ? null : this.findUnmatched(id, tx);
  }

  async setUnmatchedHandled(
    tx: DbTx,
    id: string,
    input: { status: UnmatchedStatus; byAppUserId: string; at: Date; note?: string | null; mappingId?: string | null },
  ): Promise<void> {
    await tx.usageUnmatchedIdentity.update({
      where: { id },
      data: {
        status: input.status,
        handledByAppUserId: input.byAppUserId,
        handledAt: input.at,
        note: input.note ?? null,
        resolvedMappingId: input.mappingId ?? null,
      },
    });
  }

  /**
   * The identifier of a mapping that was ended goes back to the queue as `OPEN`, so the next report cannot tie it to anyone until the IT
   * Admin says who it is: the import it was last seen in comes from the queue row the mapping resolved, or else from the days written.
   */
  async reopenAfterEnd(tx: DbTx, mapping: MappingRecord): Promise<void> {
    const resolved = await tx.usageUnmatchedIdentity.findFirst({
      where: { resolvedMappingId: mapping.id },
      select: { sourceId: true, firstImportId: true, lastImportId: true },
    });
    const seen =
      resolved ??
      (await tx.usageActivityDay
        .findFirst({
          where: {
            applicationId: mapping.applicationId,
            identifierType: mapping.identifierType,
            normalizedIdentifier: mapping.normalizedIdentifier,
          },
          orderBy: { createdAt: 'desc' },
          select: { sourceId: true, importId: true },
        })
        .then((day) =>
          day ? { sourceId: day.sourceId, firstImportId: day.importId, lastImportId: day.importId } : null,
        ));
    if (!seen) return;
    await tx.$executeRaw`
      INSERT INTO usage_unmatched_identities (organization_id, application_id, source_id, identifier_type, normalized_identifier,
        raw_identifier, reason, status, candidate_employee_ids, first_import_id, last_import_id)
      VALUES (${mapping.organizationId}::uuid, ${mapping.applicationId}::uuid, ${seen.sourceId}::uuid,
        ${mapping.identifierType}::"UsageIdentifierType", ${mapping.normalizedIdentifier}, ${mapping.rawIdentifier},
        'NOT_FOUND', 'OPEN', '{}'::uuid[], ${seen.firstImportId}::uuid, ${seen.lastImportId}::uuid)
      ON CONFLICT (organization_id, application_id, identifier_type, normalized_identifier) WHERE status <> 'RESOLVED' DO NOTHING`;
  }

  async pageUnmatched(filter: {
    applicationId?: string;
    importId?: string;
    statuses: readonly UnmatchedStatus[];
    skip: number;
    take: number;
  }): Promise<{ items: UnmatchedRecord[]; total: number }> {
    if (filter.importId) return this.pageUnmatchedOfImport({ ...filter, importId: filter.importId });
    const where: Prisma.UsageUnmatchedIdentityWhereInput = {
      status: { in: [...filter.statuses] },
      ...(filter.applicationId ? { applicationId: filter.applicationId } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.usageUnmatchedIdentity.findMany({
        where,
        orderBy: [{ lastImportId: 'desc' }, { id: 'asc' }],
        skip: filter.skip,
        take: filter.take,
      }),
      this.prisma.usageUnmatchedIdentity.count({ where }),
    ]);

    return { items: rows.map(toUnmatched), total };
  }

  /**
   * The identifiers of the result of one import (`US-08-04` AC-8): the ones whose line in that import was not matched or matched two people, and the
   * ones it first or last met. The page of ids and the count are one snapshot; the records of the page come in one read, in the order of the ids.
   */
  private async pageUnmatchedOfImport(filter: {
    applicationId?: string;
    importId: string;
    statuses: readonly UnmatchedStatus[];
    skip: number;
    take: number;
  }): Promise<{ items: UnmatchedRecord[]; total: number }> {
    const conditions = Prisma.join(
      [
        Prisma.sql`u.status::text = ANY(${[...filter.statuses]}::text[])`,
        filter.applicationId ? Prisma.sql`u.application_id = ${filter.applicationId}::uuid` : Prisma.sql`true`,
        Prisma.sql`(u.first_import_id = ${filter.importId}::uuid OR u.last_import_id = ${filter.importId}::uuid
          OR EXISTS (SELECT 1 FROM usage_import_rows r JOIN usage_imports i ON i.id = r.import_id
                      WHERE r.import_id = ${filter.importId}::uuid AND i.source_id = u.source_id
                        AND r.identifier_normalized = u.normalized_identifier AND r.outcome IN ('UNMATCHED', 'AMBIGUOUS')))`,
      ],
      ' AND ',
    );

    return this.prisma.$transaction(
      async (tx) => {
        const ids = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT u.id FROM usage_unmatched_identities u WHERE ${conditions}
           ORDER BY u.last_import_id DESC, u.id ASC LIMIT ${filter.take} OFFSET ${filter.skip}`;
        const counted = await tx.$queryRaw<Array<{ total: bigint }>>`
          SELECT count(*) AS total FROM usage_unmatched_identities u WHERE ${conditions}`;
        const rows = await tx.usageUnmatchedIdentity.findMany({ where: { id: { in: ids.map((row) => row.id) } } });
        const byId = new Map(rows.map((row) => [row.id, row]));

        return {
          items: ids.flatMap((row) => {
            const found = byId.get(row.id);

            return found ? [toUnmatched(found)] : [];
          }),
          total: Number(counted[0]?.total ?? 0n),
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
}
