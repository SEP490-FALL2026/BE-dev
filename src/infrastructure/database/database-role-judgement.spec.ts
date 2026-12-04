import {
  RUNTIME_TABLE_EXCEPTIONS,
  RoleFacts,
  RuntimeIdentityFacts,
  SeparationFacts,
  judgeRuntimeIdentity,
  judgeSeparation,
} from './database-role-judgement';

const DML = ['DELETE', 'INSERT', 'SELECT', 'UPDATE'];
const role = (name: string, overrides: Partial<RoleFacts> = {}): RoleFacts => ({
  name,
  superuser: false,
  createdb: false,
  createrole: false,
  replication: false,
  bypassrls: false,
  canLogin: true,
  memberOf: 0,
  members: 0,
  settings: 0,
  ...overrides,
});
const healthy = (): SeparationFacts => ({
  deploy: role('slm_deploy'),
  runtime: role('slm_runtime'),
  databaseOwner: 'slm_deploy',
  runtimeOwnedObjects: 0,
  foreignOwnedObjects: [],
  tables: [
    { name: '_prisma_migrations', privileges: [] },
    { name: 'app_users', privileges: DML },
    { name: 'audit_events', privileges: ['INSERT', 'SELECT'] },
  ],
  sequences: [{ name: 'probe_seq', privileges: ['USAGE'] }],
  schemaPrivileges: ['USAGE'],
  databasePrivileges: ['CONNECT'],
  defaultPrivileges: { tables: DML, sequences: ['USAGE'] },
  securityDefinerRoutines: [],
});
const codes = (facts: SeparationFacts): string[] => judgeSeparation(facts).map((finding) => finding.code);

describe('judgeSeparation', () => {
  it('accepts the role matrix of the spec', () => {
    expect(judgeSeparation(healthy())).toEqual([]);
  });

  it('accepts a database with no table yet (provisioned before the first migration)', () => {
    expect(judgeSeparation({ ...healthy(), tables: [], sequences: [] })).toEqual([]);
  });

  it.each([
    ['superuser', 'SUPERUSER'],
    ['createdb', 'CREATEDB'],
    ['createrole', 'CREATEROLE'],
    ['replication', 'REPLICATION'],
    ['bypassrls', 'BYPASSRLS'],
  ] as const)('refuses either role with %s', (attribute, code) => {
    expect(codes({ ...healthy(), deploy: role('slm_deploy', { [attribute]: true }) })).toEqual([`DEPLOY_${code}`]);
    expect(codes({ ...healthy(), runtime: role('slm_runtime', { [attribute]: true }) })).toEqual([`RUNTIME_${code}`]);
  });

  it('refuses memberships in both directions, role settings and a role that cannot log in', () => {
    expect(codes({ ...healthy(), runtime: role('slm_runtime', { memberOf: 1 }) })).toEqual(['RUNTIME_MEMBERSHIP']);
    expect(codes({ ...healthy(), deploy: role('slm_deploy', { members: 1 }) })).toEqual(['DEPLOY_MEMBERSHIP']);
    expect(codes({ ...healthy(), runtime: role('slm_runtime', { settings: 2 }) })).toEqual(['RUNTIME_ROLE_SETTINGS']);
    expect(codes({ ...healthy(), runtime: role('slm_runtime', { canLogin: false }) })).toEqual(['RUNTIME_NO_LOGIN']);
  });

  it('refuses missing roles', () => {
    expect(codes({ ...healthy(), deploy: null })).toContain('DEPLOY_ROLE_MISSING');
    expect(codes({ ...healthy(), runtime: null })).toEqual(['RUNTIME_ROLE_MISSING']);
  });

  it('requires the deploy role to own the database and every object, and the runtime role to own nothing', () => {
    expect(codes({ ...healthy(), databaseOwner: 'app' })).toEqual(['DEPLOY_NOT_DATABASE_OWNER']);
    expect(codes({ ...healthy(), runtimeOwnedObjects: 1 })).toEqual(['RUNTIME_OWNS_OBJECTS']);
    expect(judgeSeparation({ ...healthy(), foreignOwnedObjects: ['table audit_events (app)'] })).toEqual([
      { code: 'OBJECT_NOT_OWNED_BY_DEPLOY', subject: 'table audit_events (app)' },
    ]);
  });

  it('compares the effective table privileges of the runtime role with the exact expected set', () => {
    const tables = (privileges: Record<string, string[]>): SeparationFacts => ({
      ...healthy(),
      tables: healthy().tables.map((table) => ({ ...table, privileges: privileges[table.name] ?? table.privileges })),
    });

    expect(judgeSeparation(tables({ _prisma_migrations: ['SELECT'] }))).toEqual([
      { code: 'RUNTIME_TABLE_PRIVILEGES', subject: '_prisma_migrations: expected none, has SELECT' },
    ]);
    expect(judgeSeparation(tables({ audit_events: [...DML] }))).toEqual([
      {
        code: 'RUNTIME_TABLE_PRIVILEGES',
        subject: 'audit_events: expected INSERT, SELECT, has DELETE, INSERT, SELECT, UPDATE',
      },
    ]);
    // The records added to and never changed: a ticket of the Super Admin procedure, the history of a budget version (F66, L.2) and an invoice.
    for (const name of ['super_admin_event_tickets', 'budget_version_history', 'invoices']) {
      const withTable = (privileges: string[]): SeparationFacts => ({
        ...healthy(),
        tables: [...healthy().tables, { name, privileges }],
      });

      expect(judgeSeparation(withTable(['INSERT', 'SELECT']))).toEqual([]);
      expect(judgeSeparation(withTable([...DML]))).toEqual([
        {
          code: 'RUNTIME_TABLE_PRIVILEGES',
          subject: `${name}: expected INSERT, SELECT, has DELETE, INSERT, SELECT, UPDATE`,
        },
      ]);
    }
    // Append-only seat ledger, invoice allocations, request tickets (W4 M1) and access request replies (W4 M2): runtime role holds INSERT and SELECT only.
    for (const name of ['seat_changes', 'invoice_allocations', 'request_tickets', 'access_request_replies'] as const) {
      expect(RUNTIME_TABLE_EXCEPTIONS[name]).toEqual(['INSERT', 'SELECT']);
      const withTable = (privileges: string[]): SeparationFacts => ({
        ...healthy(),
        tables: [...healthy().tables, { name, privileges }],
      });

      expect(judgeSeparation(withTable(['INSERT', 'SELECT']))).toEqual([]);
      expect(judgeSeparation(withTable([...DML]))).toEqual([
        {
          code: 'RUNTIME_TABLE_PRIVILEGES',
          subject: `${name}: expected INSERT, SELECT, has DELETE, INSERT, SELECT, UPDATE`,
        },
      ]);
    }
    // Invoice signing, decision, exchange records and exchange rates (invoice-one-touch B7).
    for (const name of [
      'purchase_invoice_decision_records',
      'purchase_invoice_exchange_records',
      'exchange_rates',
    ] as const) {
      expect(RUNTIME_TABLE_EXCEPTIONS[name]).toEqual(['INSERT', 'SELECT']);
      const withTable = (privileges: string[]): SeparationFacts => ({
        ...healthy(),
        tables: [...healthy().tables, { name, privileges }],
      });
      expect(judgeSeparation(withTable(['INSERT', 'SELECT']))).toEqual([]);
      expect(judgeSeparation(withTable([...DML]))).toEqual([
        {
          code: 'RUNTIME_TABLE_PRIVILEGES',
          subject: `${name}: expected INSERT, SELECT, has DELETE, INSERT, SELECT, UPDATE`,
        },
      ]);
    }
    expect(RUNTIME_TABLE_EXCEPTIONS['purchase_invoice_signing_challenges']).toEqual(['INSERT', 'SELECT', 'UPDATE']);
    const withChallenges = (privileges: string[]): SeparationFacts => ({
      ...healthy(),
      tables: [...healthy().tables, { name: 'purchase_invoice_signing_challenges', privileges }],
    });
    expect(judgeSeparation(withChallenges(['INSERT', 'SELECT', 'UPDATE']))).toEqual([]);
    expect(judgeSeparation(withChallenges([...DML]))).toEqual([
      {
        code: 'RUNTIME_TABLE_PRIVILEGES',
        subject:
          'purchase_invoice_signing_challenges: expected INSERT, SELECT, UPDATE, has DELETE, INSERT, SELECT, UPDATE',
      },
    ]);
    // The shared confirmation codes (budget-review-v2) are kept the same way: never deleted.
    expect(RUNTIME_TABLE_EXCEPTIONS['confirmation_challenges']).toEqual(['INSERT', 'SELECT', 'UPDATE']);
    const withConfirmations = (privileges: string[]): SeparationFacts => ({
      ...healthy(),
      tables: [...healthy().tables, { name: 'confirmation_challenges', privileges }],
    });
    expect(judgeSeparation(withConfirmations(['INSERT', 'SELECT', 'UPDATE']))).toEqual([]);
    expect(judgeSeparation(withConfirmations([...DML]))).toEqual([
      {
        code: 'RUNTIME_TABLE_PRIVILEGES',
        subject: 'confirmation_challenges: expected INSERT, SELECT, UPDATE, has DELETE, INSERT, SELECT, UPDATE',
      },
    ]);
    expect(codes(tables({ app_users: [...DML, 'TRUNCATE'] }))).toEqual(['RUNTIME_TABLE_PRIVILEGES']);
    expect(codes(tables({ app_users: ['SELECT'] }))).toEqual(['RUNTIME_TABLE_PRIVILEGES']);
  });

  it('checks sequences, the schema, the database and the default privileges of future objects', () => {
    expect(codes({ ...healthy(), sequences: [{ name: 'probe_seq', privileges: ['UPDATE', 'USAGE'] }] })).toEqual([
      'RUNTIME_SEQUENCE_PRIVILEGES',
    ]);
    expect(codes({ ...healthy(), schemaPrivileges: ['CREATE', 'USAGE'] })).toEqual(['RUNTIME_SCHEMA_PRIVILEGES']);
    expect(codes({ ...healthy(), databasePrivileges: ['CONNECT', 'TEMPORARY'] })).toEqual([
      'RUNTIME_DATABASE_PRIVILEGES',
    ]);
    expect(codes({ ...healthy(), defaultPrivileges: { tables: [], sequences: ['USAGE'] } })).toEqual([
      'DEFAULT_PRIVILEGES_TABLES',
    ]);
    expect(codes({ ...healthy(), defaultPrivileges: { tables: DML, sequences: [] } })).toEqual([
      'DEFAULT_PRIVILEGES_SEQUENCES',
    ]);
  });

  describe('sequence privileges (H7-SEQ: the two legacy-sync sequences of BM-09 and BM-11)', () => {
    const LEGACY_SYNC = ['personnel_notice_seq', 'saas_issue_seq'];
    const finding = (name: string, expected: string, has: string) => ({
      code: 'RUNTIME_SEQUENCE_PRIVILEGES',
      subject: `${name}: expected ${expected}, has ${has}`,
    });
    const withSequences = (...entries: [string, string[]][]): SeparationFacts => ({
      ...healthy(),
      sequences: entries.map(([name, privileges]) => ({ name, privileges })),
    });

    it.each(LEGACY_SYNC)('accepts SELECT and UPDATE on %s (what its nextCode statements execute)', (name) => {
      expect(judgeSeparation(withSequences([name, ['SELECT', 'UPDATE']], ['probe_seq', ['USAGE']]))).toEqual([]);
    });

    it.each(LEGACY_SYNC)('refuses %s when the runtime role only has USAGE, as it had before H7-SEQ', (name) => {
      expect(judgeSeparation(withSequences([name, ['USAGE']]))).toEqual([finding(name, 'SELECT, UPDATE', 'USAGE')]);
    });

    it.each(LEGACY_SYNC)('refuses %s when SELECT (the read of its state) is missing', (name) => {
      expect(judgeSeparation(withSequences([name, ['UPDATE']]))).toEqual([finding(name, 'SELECT, UPDATE', 'UPDATE')]);
    });

    it.each(LEGACY_SYNC)('refuses %s when UPDATE (the setval that lifts it) is missing', (name) => {
      expect(judgeSeparation(withSequences([name, ['SELECT']]))).toEqual([finding(name, 'SELECT, UPDATE', 'SELECT')]);
    });

    it.each(LEGACY_SYNC)('refuses %s when it holds nothing at all', (name) => {
      expect(judgeSeparation(withSequences([name, []]))).toEqual([finding(name, 'SELECT, UPDATE', 'none')]);
    });

    it.each(LEGACY_SYNC)('refuses %s when it holds more than the policy (the old blanket USAGE stays)', (name) => {
      expect(judgeSeparation(withSequences([name, ['SELECT', 'UPDATE', 'USAGE']]))).toEqual([
        finding(name, 'SELECT, UPDATE', 'SELECT, UPDATE, USAGE'),
      ]);
    });

    it.each([['SELECT'], ['UPDATE'], ['SELECT', 'USAGE'], ['UPDATE', 'USAGE'], ['SELECT', 'UPDATE', 'USAGE']])(
      'keeps every other sequence USAGE only: refuses %s on an ordinary one',
      (...privileges) => {
        expect(judgeSeparation(withSequences(['billing_seq', privileges]))).toEqual([
          finding('billing_seq', 'USAGE', privileges.join(', ')),
        ]);
      },
    );

    it('judges each sequence on its own name: a policy of one does not leak to a sequence that merely looks like it', () => {
      expect(
        judgeSeparation(withSequences(['saas_issue_seq_2', ['SELECT', 'UPDATE']], ['my_saas_issue_seq', ['UPDATE']])),
      ).toEqual([
        finding('saas_issue_seq_2', 'USAGE', 'SELECT, UPDATE'),
        finding('my_saas_issue_seq', 'USAGE', 'UPDATE'),
      ]);
    });

    it('does not require a sequence that the schema has not created yet (an older baseline the provisioner supports)', () => {
      expect(judgeSeparation(withSequences(['probe_seq', ['USAGE']]))).toEqual([]);
      expect(judgeSeparation(withSequences(['saas_issue_seq', ['SELECT', 'UPDATE']]))).toEqual([]);
    });

    it('still takes USAGE only as the default privilege of a future sequence, never SELECT or UPDATE', () => {
      expect(
        codes({ ...healthy(), defaultPrivileges: { tables: DML, sequences: ['SELECT', 'UPDATE', 'USAGE'] } }),
      ).toEqual(['DEFAULT_PRIVILEGES_SEQUENCES']);
    });
  });

  it('refuses a SECURITY DEFINER routine, which would run as the owner for the runtime role', () => {
    expect(judgeSeparation({ ...healthy(), securityDefinerRoutines: ['escalate()'] })).toEqual([
      { code: 'SECURITY_DEFINER_ROUTINE', subject: 'escalate()' },
    ]);
  });
});

describe('judgeRuntimeIdentity (API and worker start-up)', () => {
  const runtime = (overrides: Partial<RuntimeIdentityFacts> = {}): RuntimeIdentityFacts => ({
    role: 'slm_runtime',
    superuser: false,
    createdb: false,
    createrole: false,
    replication: false,
    bypassrls: false,
    memberships: 0,
    ownsDatabase: false,
    ownedObjects: 0,
    sessionReplicationRole: 'origin',
    ...overrides,
  });

  it('accepts the runtime role', () => {
    expect(judgeRuntimeIdentity(runtime())).toEqual([]);
  });

  it('names every reason the cluster superuser is refused', () => {
    expect(
      judgeRuntimeIdentity(
        runtime({
          superuser: true,
          createdb: true,
          createrole: true,
          replication: true,
          bypassrls: true,
          ownsDatabase: true,
          ownedObjects: 300,
        }),
      ),
    ).toEqual(['SUPERUSER', 'CREATEDB', 'CREATEROLE', 'REPLICATION', 'BYPASSRLS', 'OWNS_DATABASE', 'OWNS_OBJECTS']);
  });

  it('refuses the deploy role (an owner), a member of any role and disabled triggers', () => {
    expect(judgeRuntimeIdentity(runtime({ ownsDatabase: true, ownedObjects: 120 }))).toEqual([
      'OWNS_DATABASE',
      'OWNS_OBJECTS',
    ]);
    expect(judgeRuntimeIdentity(runtime({ memberships: 1 }))).toEqual(['MEMBERSHIP']);
    expect(judgeRuntimeIdentity(runtime({ sessionReplicationRole: 'replica' }))).toEqual(['SESSION_REPLICATION_ROLE']);
  });
});
