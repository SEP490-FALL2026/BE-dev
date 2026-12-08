/**
 * The role matrix of the separated runtime and deploy roles as pure rules over facts read from the PostgreSQL catalog (spec
 * `docs/workspace/items/h7-postgresql-runtime-role-separation`). `ops:db-roles` judges the deploy/runtime pair; the API
 * and the worker judge their own login at start-up. No I/O here, so every rule has a unit test of its own.
 */

/** Table privileges the runtime role holds on every application table. */
const RUNTIME_DML = ['DELETE', 'INSERT', 'SELECT', 'UPDATE'];

/**
 * Tables whose runtime privileges differ from plain DML: Prisma's migration history (written by the deploy role only)
 * and the append-only Audit Trail (`INV-05`; its triggers refuse UPDATE/DELETE/TRUNCATE, the privileges refuse them first).
 */
export const RUNTIME_TABLE_EXCEPTIONS: Readonly<Record<string, readonly string[]>> = {
  _prisma_migrations: [],
  audit_events: ['INSERT', 'SELECT'],
  // The same for the two records of QĐ-87d(1): the basis of a link made by procedure, and the one activation row.
  cost_center_department_links: ['INSERT', 'SELECT'],
  cost_center_direction_activations: ['INSERT', 'SELECT'],
  // The approval ticket of an event about the Super Admin and the history of the edits of a budget version are
  // added to and never changed or deleted (their triggers refuse it first).
  super_admin_event_tickets: ['INSERT', 'SELECT'],
  budget_version_history: ['INSERT', 'SELECT'],
  // An invoice Finance recorded is evidence of what was spent: added to and never changed or deleted.
  invoices: ['INSERT', 'SELECT'],
  invoice_pool_variance_resolutions: ['INSERT', 'SELECT'],
  // The files that came with a purchase invoice are evidence added with it and never changed (its trigger refuses it first).
  purchase_invoice_documents: ['INSERT', 'SELECT'],
  // The notice, the signed record and the acknowledgement of a machine are evidence: added to and never changed.
  monitoring_notice_versions: ['INSERT', 'SELECT'],
  device_acknowledgements: ['INSERT', 'SELECT'],
  device_signature_records: ['INSERT', 'SELECT'],
  // Which credential an enrollment produced is evidence too.
  device_enrollment_uses: ['INSERT', 'SELECT'],
  // Which tools a collector may report, version by version: what was allowed on a day stays knowable.
  collector_allowlist_versions: ['INSERT', 'SELECT'],
  collector_allowlist_entries: ['INSERT', 'SELECT'],
  // Who acknowledged which version of a policy is evidence: added to and never changed (its triggers refuse it first).
  policy_acknowledgements: ['INSERT', 'SELECT'],
  // The answers of a checklist a decision was made with are evidence too: added to and never changed (its triggers refuse it first).
  decision_checklists: ['INSERT', 'SELECT'],
  // Append-only seat ledger and invoice allocations: added to and never changed (their triggers refuse UPDATE/DELETE/TRUNCATE first).
  seat_changes: ['INSERT', 'SELECT'],
  invoice_allocations: ['INSERT', 'SELECT'],
  // Multi-item request tickets (QĐ-115aa): added to and never changed or deleted (its trigger refuses UPDATE/DELETE first).
  request_tickets: ['INSERT', 'SELECT'],
  // Reply notes on resubmission (QĐ-114q, QĐ-116f): append-only (its trigger refuses UPDATE/DELETE first).
  access_request_replies: ['INSERT', 'SELECT'],
  // Exchange rates are immutable history; signing decision and exchange records are append-only evidence.
  exchange_rates: ['INSERT', 'SELECT'],
  purchase_invoice_decision_records: ['INSERT', 'SELECT'],
  purchase_invoice_exchange_records: ['INSERT', 'SELECT'],
  // Signing challenges are never deleted; updates only advance attempts or set one terminal timestamp.
  purchase_invoice_signing_challenges: ['INSERT', 'SELECT', 'UPDATE'],
  // The same for the shared codes that confirm an act of Finance (budget-review-v2).
  confirmation_challenges: ['INSERT', 'SELECT', 'UPDATE'],
  // Append-only single-use backstop for confirmed email OTP codes (trigger refuses UPDATE/DELETE/TRUNCATE).
  confirmation_uses: ['INSERT', 'SELECT'],
};

/** Sequence privileges the runtime role holds on every sequence of `public`: drawing numbers (`nextval`) and `currval`. */
export const RUNTIME_SEQUENCE_DEFAULT: readonly string[] = ['USAGE'];

/**
 * The two sequences the runtime role holds more on than {@link RUNTIME_SEQUENCE_DEFAULT} — the one policy that the
 * grant (`ops:db-roles` provision/reconcile) and this judgement both read, so they cannot drift apart again.
 *
 * `NoticeRepo.nextCode` (BM-09, `personnel_notice_seq`) and `SaasIssueRepo.nextCode` (BM-11, `saas_issue_seq`) number a code from a
 * per-year counter and keep the legacy sequence at or above the number issued, so that the compatibility image that still draws
 * from it never repeats one. Each statement of that sync needs one privilege, no more:
 *
 * - SELECT: `… WHERE (SELECT CASE WHEN is_called THEN last_value ELSE last_value - 1 END FROM <sequence>) < n` reads the sequence
 *   as a relation, on every numbering. The manual says only that SELECT "for sequences … also allows use of the currval
 *   function" (ddl-priv); that a plain read needs it is what PostgreSQL 17 does (42501 without it), pinned by
 *   `database-runtime-sequences.integration-spec.ts`.
 * - UPDATE: `SELECT setval('<sequence>', n, true)` when the sequence is behind the counter ("setval requires UPDATE privilege on
 *   the sequence", functions-sequence); UPDATE also allows `nextval`.
 *
 * USAGE is not listed: UPDATE already allows `nextval` and SELECT allows `currval`, so the image that draws from the sequence
 * works without it. Nothing else is granted: not on the other sequences, not in the default privileges of future ones.
 */
export const RUNTIME_SEQUENCE_EXCEPTIONS: Readonly<Record<string, readonly string[]>> = {
  personnel_notice_seq: ['SELECT', 'UPDATE'],
  saas_issue_seq: ['SELECT', 'UPDATE'],
};

/** The exact privileges the runtime role must hold on the sequence `name` of `public`. */
export function runtimeSequencePrivileges(name: string): readonly string[] {
  return Object.hasOwn(RUNTIME_SEQUENCE_EXCEPTIONS, name)
    ? RUNTIME_SEQUENCE_EXCEPTIONS[name]
    : RUNTIME_SEQUENCE_DEFAULT;
}

export interface RoleFacts {
  name: string;
  superuser: boolean;
  createdb: boolean;
  createrole: boolean;
  replication: boolean;
  bypassrls: boolean;
  canLogin: boolean;
  /** Roles this one is a member of. */
  memberOf: number;
  /** Roles that are members of this one. */
  members: number;
  /** `ALTER ROLE … SET` entries, in any database (one could set `session_replication_role`). */
  settings: number;
}

export interface SeparationFacts {
  deploy: RoleFacts | null;
  runtime: RoleFacts | null;
  databaseOwner: string;
  /** Relations, routines, types and schemas of this database owned by the runtime role. */
  runtimeOwnedObjects: number;
  /** Objects of schema `public` (extension members aside) owned by another role than the deploy role: `kind name (owner)`. */
  foreignOwnedObjects: string[];
  /** Effective privileges of the runtime role (PUBLIC included) on every table, view and foreign table of `public`. */
  tables: { name: string; privileges: string[] }[];
  /** Effective privileges of the runtime role (PUBLIC included) on every sequence of `public` that exists in this database. */
  sequences: { name: string; privileges: string[] }[];
  schemaPrivileges: string[];
  databasePrivileges: string[];
  /** What the deploy role's default privileges give the runtime role on future tables and sequences of `public`. */
  defaultPrivileges: { tables: string[]; sequences: string[] };
  securityDefinerRoutines: string[];
}

export interface RoleFinding {
  code: string;
  subject?: string;
}

const ATTRIBUTES = [
  ['superuser', 'SUPERUSER'],
  ['createdb', 'CREATEDB'],
  ['createrole', 'CREATEROLE'],
  ['replication', 'REPLICATION'],
  ['bypassrls', 'BYPASSRLS'],
] as const;

const sorted = (values: readonly string[]): string[] => [...values].sort();
const sameSet = (left: readonly string[], right: readonly string[]): boolean =>
  sorted(left).join(',') === sorted(right).join(',');
const describe = (values: readonly string[]): string => (values.length ? sorted(values).join(', ') : 'none');

/** A login role of the matrix: no elevated attribute, no membership either way, no per-role setting. */
export function judgeRole(prefix: 'DEPLOY' | 'RUNTIME', role: RoleFacts | null): RoleFinding[] {
  if (!role) return [{ code: `${prefix}_ROLE_MISSING` }];
  const findings: RoleFinding[] = ATTRIBUTES.filter(([key]) => role[key]).map(([, code]) => ({
    code: `${prefix}_${code}`,
  }));
  if (!role.canLogin) findings.push({ code: `${prefix}_NO_LOGIN` });
  if (role.memberOf > 0 || role.members > 0) findings.push({ code: `${prefix}_MEMBERSHIP` });
  if (role.settings > 0) findings.push({ code: `${prefix}_ROLE_SETTINGS` });
  return findings;
}

function exact(code: string, subject: string, actual: readonly string[], expected: readonly string[]): RoleFinding[] {
  return sameSet(actual, expected)
    ? []
    : [{ code, subject: `${subject}: expected ${describe(expected)}, has ${describe(actual)}` }];
}

/** Every way the deploy/runtime pair differs from the matrix; empty means the separation holds. */
export function judgeSeparation(facts: SeparationFacts): RoleFinding[] {
  const findings = [...judgeRole('DEPLOY', facts.deploy), ...judgeRole('RUNTIME', facts.runtime)];
  if (!facts.runtime) return findings;

  if (facts.deploy && facts.databaseOwner !== facts.deploy.name) findings.push({ code: 'DEPLOY_NOT_DATABASE_OWNER' });
  if (facts.runtimeOwnedObjects > 0) findings.push({ code: 'RUNTIME_OWNS_OBJECTS' });
  findings.push(...facts.foreignOwnedObjects.map((subject) => ({ code: 'OBJECT_NOT_OWNED_BY_DEPLOY', subject })));
  for (const table of facts.tables) {
    findings.push(
      ...exact(
        'RUNTIME_TABLE_PRIVILEGES',
        table.name,
        table.privileges,
        RUNTIME_TABLE_EXCEPTIONS[table.name] ?? RUNTIME_DML,
      ),
    );
  }
  for (const sequence of facts.sequences) {
    findings.push(
      ...exact(
        'RUNTIME_SEQUENCE_PRIVILEGES',
        sequence.name,
        sequence.privileges,
        runtimeSequencePrivileges(sequence.name),
      ),
    );
  }
  findings.push(...exact('RUNTIME_SCHEMA_PRIVILEGES', 'public', facts.schemaPrivileges, ['USAGE']));
  findings.push(...exact('RUNTIME_DATABASE_PRIVILEGES', 'database', facts.databasePrivileges, ['CONNECT']));
  findings.push(...exact('DEFAULT_PRIVILEGES_TABLES', 'future tables', facts.defaultPrivileges.tables, RUNTIME_DML));
  findings.push(
    ...exact(
      'DEFAULT_PRIVILEGES_SEQUENCES',
      'future sequences',
      facts.defaultPrivileges.sequences,
      RUNTIME_SEQUENCE_DEFAULT,
    ),
  );
  findings.push(...facts.securityDefinerRoutines.map((subject) => ({ code: 'SECURITY_DEFINER_ROUTINE', subject })));

  return findings;
}

/** What the API or the worker reads about its own login (`current_user`) before it does any work. */
export interface RuntimeIdentityFacts {
  role: string;
  superuser: boolean;
  createdb: boolean;
  createrole: boolean;
  replication: boolean;
  bypassrls: boolean;
  memberships: number;
  ownsDatabase: boolean;
  /** Relations, routines, types and schemas of this database it owns: an owner is the deploy role, not the runtime one. */
  ownedObjects: number;
  /** `origin` unless something set `replica`/`local`, which silences the triggers that hold the invariants. */
  sessionReplicationRole: string;
}

/** The reasons the login must not serve the API or the worker; empty means it is a runtime role. */
export function judgeRuntimeIdentity(facts: RuntimeIdentityFacts): string[] {
  const reasons: string[] = ATTRIBUTES.filter(([key]) => facts[key]).map(([, code]) => code);
  if (facts.memberships > 0) reasons.push('MEMBERSHIP');
  if (facts.ownsDatabase) reasons.push('OWNS_DATABASE');
  if (facts.ownedObjects > 0) reasons.push('OWNS_OBJECTS');
  if (facts.sessionReplicationRole !== 'origin') reasons.push('SESSION_REPLICATION_ROLE');
  return reasons;
}
