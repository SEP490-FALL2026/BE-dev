import type {
  LocalDemoStockIdleTask,
  LocalDemoStockIdleTaskApi,
} from '../../modules/budgets/public/local-demo-stock-idle-task.api';
import { INSTALLATION } from './fixture/shared-demo-v5/installation';
import { withHistory } from './fixture/shared-demo-v5/history';
import { seedSecretsProblem } from './seed-secrets';
import type { FinanceApi } from '../../modules/finance/public/finance.api';
import type { LocalDemoConfirmationChallengeApi } from '../../modules/identity-access/public/local-demo-confirmation-challenge.api';
import type { DemoAccountsApi } from '../../modules/installation/public/demo-accounts.api';
import type { LocalDemoOutboxReaderApi } from '../../modules/notifications/public/local-demo-outbox-reader.api';
import type { LocalDemoSigningChallengeApi } from '../../modules/requests/public/local-demo-signing-challenge.api';
import type { SeedCommandArguments } from './seed.arguments';
import { DemoApiClient, DemoApiError, DemoApiUnreachableError, FetchLike } from './demo-api-client';
import { businessYearOf, calendarRefusal } from './seed-calendar';
import { describeDemoFailure, type DemoRunClock } from './demo-failure';
import { exitCodeOf, runDemoSteps } from './seed-runner';
import type { DemoReport } from './seed-report';
import type { DemoSecrets } from './seed-secrets';
import { DEMO_FIXTURES, demoSteps } from './seed-steps';
import { emptyIds, type DemoInvoiceTaskInput, type DemoInvoiceTaskWriter, type DemoRunContext } from './demo-run.types';
import type { DemoFixture } from './fixture/demo-fixture.types';
import type {
  LocalDemoAllowlistApi,
  LocalDemoAllowlistEntry,
} from '../../modules/usage/public/local-demo-allowlist.api';
import type { LocalDemoCollectorApi } from '../../modules/devices/public/local-demo-collector.api';

/**
 * `warnings`: what went wrong after the outcome was known and did not change it (one line each, no secret).
 * `wrote`: the refusal came after `--allow-bootstrap` wrote the installation, so it is not "nothing written" (exit 1, not 3).
 */
export type DemoRunOutcome = ({ refused: string; wrote?: boolean } | { report: DemoReport }) & { warnings?: string[] };

export interface DemoRunInput {
  args: SeedCommandArguments;
  secrets: DemoSecrets;
  accounts: DemoAccountsApi;
  /** Whether to attach two-year historical data (`withHistory`, SPEC A3); `ops:seed` sends `true`, stage-1 suites send `false`. */
  history: boolean;
  finance?: FinanceApi;
  /** Opens the stock idle tasks of the dataset; absent in a run that has no such writer. */
  stockTasks?: LocalDemoStockIdleTaskApi;
  /** Opens invoice submission tasks of the dataset (HĐ-3); wired in T5B.3 once L1b merges. */
  invoiceTasks?: DemoInvoiceTaskWriter;
  signingChallenges?: LocalDemoSigningChallengeApi;
  confirmationChallenges?: LocalDemoConfirmationChallengeApi;
  outboxReader?: LocalDemoOutboxReaderApi;
  fetch?: FetchLike;
  /** Told each phase as the run enters it, so a failure line can place it (demo-failure.ts). */
  clock?: Pick<DemoRunClock, 'enter'>;
  bootstrap?: () => Promise<void>;
  allowlistSeed?: LocalDemoAllowlistApi;
  collectorSeed?: LocalDemoCollectorApi;
}

const API_PREFIX = '/api/v1';

/**
 * One run of `ops:seed`. Before anything is written it proves the target: the database holds an installation of
 * the organization named on the command line, priced in the fixture's currency, and the API at `--api-url` serves that
 * very database (its Super Admin, signed in with the password given, is the holder this database records). It then checks
 * the calendar (`seed-calendar.ts`) and, for `apply`, holds the apply lock of the fixture on this database, so a
 * second `apply` at the same time is refused. Any doubt is a refusal, with no record of the dataset written.
 */
function fixtureOf(id: string, history: boolean): DemoFixture | undefined {
  const base = DEMO_FIXTURES[id];
  return base && history ? withHistory(base) : base;
}

export async function runSeed(input: DemoRunInput): Promise<DemoRunOutcome> {
  const { args } = input;
  const fixture = fixtureOf(args.fixture, input.history);
  if (!fixture) {
    return { refused: `Unknown fixture ${args.fixture}; known: ${Object.keys(DEMO_FIXTURES).join(', ')}.` };
  }
  const secretProblem = seedSecretsProblem(input.secrets, args.superAdminEmail);
  if (secretProblem) return { refused: `SECRETS ${secretProblem}` };
  if (args.mode === 'check') return { refused: 'check uses the inspection graph.' };
  if (args.mode === 'plan') {
    const facts = await installationFacts(input, fixture);
    return 'refused' in facts ? facts : runAgainst(input, fixture, facts);
  }

  input.clock?.enter('apply-lock');
  const lock = await input.accounts.holdApplyLock(fixture.id);
  if (!lock) {
    return {
      refused: 'Another apply of this fixture is running against this database (its lock is held): nothing written.',
    };
  }
  // Not a `finally`: a release that throws there replaces the outcome of the run, or its error, by its own (a bare
  // "Error" when the lock's connection had ended), and the report is never printed.
  let outcome: DemoRunOutcome;
  try {
    outcome = await applyAgainst(input, fixture);
  } catch (error) {
    await lock.release().catch(() => undefined);
    throw error;
  }
  input.clock?.enter('lock-release');
  const released = await lock.release().then(
    () => null,
    (error: unknown) => error,
  );
  if (released === null) return outcome;

  return {
    ...outcome,
    warnings: [
      ...(outcome.warnings ?? []),
      `The apply lock could not be released (${describeDemoFailure(released)}). PostgreSQL frees a session lock ` +
        'when its connection ends; if that connection ended during the run, a second apply was not kept out from then on.',
    ],
  };
}

async function applyAgainst(input: DemoRunInput, fixture: DemoFixture): Promise<DemoRunOutcome> {
  const { args } = input;
  const state = await input.accounts.seedState();
  let bootstrapped = false;
  if (state === 'EMPTY' && args.allowBootstrap && input.bootstrap) {
    // Prove the API answers before the bootstrap writes anything: an unreachable target stays "nothing written".
    if (!(await apiReady(args.apiUrl, input.fetch))) {
      return { refused: `The API at ${args.apiUrl} is not ready: nothing written.` };
    }
    await input.bootstrap();
    bootstrapped = true;
  } else if (state === 'EMPTY') return { refused: 'EMPTY: use --allow-bootstrap or ops:bootstrap.' };
  else if (state !== 'INSTALLED') return { refused: `${state}: seed requires a complete installation.` };
  const facts = await installationFacts(input, fixture);
  const outcome = 'refused' in facts ? facts : await runAgainst(input, fixture, facts);
  if (bootstrapped && 'refused' in outcome) {
    return {
      ...outcome,
      refused: `${outcome.refused} The installation was bootstrapped before this refusal.`,
      wrote: true,
    };
  }
  return outcome;
}

async function apiReady(apiUrl: string, fetchLike: FetchLike = fetch): Promise<boolean> {
  try {
    const response = await fetchLike(`${apiUrl}${API_PREFIX}/health/ready`, {
      method: 'GET',
      signal: AbortSignal.timeout(10000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

type Facts = NonNullable<Awaited<ReturnType<DemoAccountsApi['inspect']>>> & {
  superAdmin: { appUserId: string; employeeId: string; loginEmail: string };
};

/** The installation the database holds, refused unless it is the one named, in the fixture's currency, with a Super Admin. */
async function installationFacts(input: DemoRunInput, fixture: DemoFixture): Promise<Facts | { refused: string }> {
  input.clock?.enter('installation-facts');
  const length = [...input.secrets.demoAccountPassword].length;
  if (length < 12 || length > 128) return { refused: 'DEMO_ACCOUNT_PASSWORD must be 12 to 128 characters.' };
  const facts = await input.accounts.inspect();
  if (!facts) return { refused: 'The database holds no installation: bootstrap it first.' };
  if (facts.organizationName !== INSTALLATION.organizationName) {
    return {
      refused: 'The installed organization is not the one named by the fixture: wrong database, nothing written.',
    };
  }
  if (facts.reportingCurrency !== fixture.currency) {
    return {
      refused: `The fixture is priced in ${fixture.currency}, the installation reports in ${facts.reportingCurrency}.`,
    };
  }
  if (!facts.superAdmin) return { refused: 'The installation has no usable Super Admin to drive the API as.' };

  return { ...facts, superAdmin: facts.superAdmin };
}

async function runAgainst(input: DemoRunInput, fixture: DemoFixture, facts: Facts): Promise<DemoRunOutcome> {
  const { args, secrets } = input;
  const api = new DemoApiClient(`${args.apiUrl}${API_PREFIX}`, { fetch: input.fetch });
  try {
    input.clock?.enter('api-proof');
    const proven = await proveSameInstallation(api, facts.superAdmin, secrets.superAdminPassword);
    if (proven !== null) return { refused: proven };
    input.clock?.enter('calendar');
    const calendar = calendarRefusal({
      mode: args.mode === 'apply' ? 'apply' : 'plan',
      today: facts.today,
      datasetYear: await datasetYear(api, facts, fixture.id),
    });
    if (calendar !== null) return { refused: calendar };
    input.clock?.enter('steps');
    const steps = await runDemoSteps(context(input, fixture, api, facts), demoSteps(fixture));

    return {
      report: {
        fixture: fixture.id,
        mode: args.mode === 'apply' ? 'apply' : 'plan',
        organization: facts.organizationName,
        today: facts.today,
        steps,
        exitCode: exitCodeOf(args.mode === 'apply' ? 'apply' : 'plan', steps),
      },
    };
  } finally {
    await api.signOutAll();
  }
}

/**
 * The business year the fixture first wrote a demo account in on this database, from the Audit Trail, in the
 * organization's time zone; null when it never did.
 */
async function datasetYear(api: DemoApiClient, facts: Facts, fixtureId: string): Promise<number | null> {
  const email = facts.superAdmin.loginEmail;
  const prefix = `DEMO_DATASET:${fixtureId}:`;
  let first: string | null = null;
  for (let page = 1; ; page++) {
    const data = await api.call<{
      items: { occurredAt: string; operatorReference: string | null }[];
      pagination: { totalPages: number };
    }>(email, 'GET', `/audit-events?action=DEMO_DATASET.ACCOUNT_CREATED&page=${page}&pageSize=100`);
    for (const item of data.items)
      if (item.operatorReference?.startsWith(prefix) && (first === null || item.occurredAt < first))
        first = item.occurredAt;
    if (page >= data.pagination.totalPages) break;
  }

  return first === null ? null : businessYearOf(first, facts.timeZone);
}

/** Null when the API signs the Super Admin of this database in; otherwise why the run is refused. */
async function proveSameInstallation(
  api: DemoApiClient,
  superAdmin: { appUserId: string; loginEmail: string },
  password: string,
): Promise<string | null> {
  try {
    await api.signIn(superAdmin.loginEmail, password);
    const me = await api.call<{ appUserId: string }>(superAdmin.loginEmail, 'GET', '/me');
    if (me.appUserId === superAdmin.appUserId) return null;
    await api.signOutAll();

    return 'The API at --api-url serves another installation than this database: nothing written.';
  } catch (error) {
    if (error instanceof DemoApiUnreachableError) {
      return `The API at --api-url cannot be reached (${error.detail}): nothing written.`;
    }
    if (error instanceof DemoApiError && error.status === 401) {
      return 'The API refused the Super Admin password (or serves another installation): nothing written.';
    }
    throw error;
  }
}

/** The code of a confirmation, from the outbox row of its challenge; a run without the readers asks the demo account contract. */
const confirmationCodeReader =
  ({ confirmationChallenges, outboxReader, accounts }: DemoRunInput) =>
  async (challengeId: string): Promise<string> => {
    if (!confirmationChallenges || !outboxReader) return accounts.readConfirmationCode(challengeId);
    const outboxId = await confirmationChallenges.findOutboxId(challengeId);
    if (!outboxId) throw new Error(`Confirmation challenge ${challengeId} was not found.`);
    return outboxReader.readSigningCode(outboxId);
  };

const stockTaskWriter =
  (writer: LocalDemoStockIdleTaskApi, organizationId: string) =>
  (task: LocalDemoStockIdleTask): Promise<boolean> =>
    writer.open(organizationId, task);

const allowlistWriter = (writer: LocalDemoAllowlistApi, organizationId: string) => ({
  publishAsOf: (entries: readonly LocalDemoAllowlistEntry[], publishedAt: Date, byAppUserId: string, reason: string) =>
    writer.publishAsOf(organizationId, entries, publishedAt, byAppUserId, reason),
});

const invoiceTaskWriter =
  (writer: DemoInvoiceTaskWriter, organizationId: string) =>
  (task: DemoInvoiceTaskInput): Promise<boolean> =>
    writer.open(organizationId, task);

function quietSigningCodeIssuer(
  input: DemoRunInput,
  organizationId: string,
): NonNullable<DemoRunContext['accounts']['issueQuietSigningCode']> {
  return async (invoiceId, signer) => {
    if (input.signingChallenges && input.confirmationChallenges) {
      const binding = input.signingChallenges.bindingOf(invoiceId);
      const issued = await input.confirmationChallenges.issueQuietly({
        organizationId,
        actorEmployeeId: signer.employeeId,
        actorAppUserId: signer.appUserId,
        sentTo: signer.sentTo,
        ...binding,
      });
      return { ...issued, statementVersion: binding.statementVersion };
    }
    return input.accounts.issueQuietSigningCode(organizationId, invoiceId, signer);
  };
}

function accountsPort(
  input: DemoRunInput,
  organizationId: string,
  attribution: { operatorReference: string; environment: SeedCommandArguments['environment'] },
): DemoRunContext['accounts'] {
  return {
    findEmployees: (codes) => input.accounts.findEmployees(codes),
    describe: (specs) => input.accounts.describe(organizationId, specs),
    create: (specs) => input.accounts.create(organizationId, specs, input.secrets.demoAccountPassword, attribution),
    lockBudgetCycle: (year, lockedDeadline) =>
      input.accounts.lockBudgetCycle(organizationId, year, lockedDeadline, attribution),
    backdatePlacement: (employeeCode, startsOn) =>
      input.accounts.backdatePlacement(organizationId, employeeCode, startsOn, attribution),
    backdateSubscription: (subscriptionId, days) =>
      input.accounts.backdateSubscription(organizationId, subscriptionId, days, attribution),
    chargeClosedSeatMonths: (year, upToMonth) => input.accounts.chargeClosedSeatMonths(year, upToMonth),
    ...(input.stockTasks ? { openStockIdleTask: stockTaskWriter(input.stockTasks, organizationId) } : {}),
    ...(input.invoiceTasks ? { openInvoiceTask: invoiceTaskWriter(input.invoiceTasks, organizationId) } : {}),
    readSigningCode: async (challengeId) => {
      if (input.signingChallenges && input.outboxReader) {
        const outboxId = await input.signingChallenges.findOutboxId(challengeId);
        if (!outboxId) throw new Error(`Signing challenge ${challengeId} was not found.`);
        return input.outboxReader.readSigningCode(outboxId);
      }
      return input.accounts.readSigningCode(challengeId);
    },
    readConfirmationCode: confirmationCodeReader(input),
    recordExchangeRates: (rows) =>
      input.finance
        ? input.finance.recordRates(
            rows.map((r) => ({
              organizationId,
              currency: r.currency,
              rateDate: r.rateDate,
              rate: r.rate,
            })),
            'MANUAL',
          )
        : input.accounts.recordExchangeRates(organizationId, rows),
    recordSeatHistory: (seatInput) => input.accounts.recordSeatHistory(organizationId, seatInput, attribution),
    recordClosedBudgetYear: (budgetInput) =>
      input.accounts.recordClosedBudgetYear(organizationId, budgetInput, attribution),
    issueQuietSigningCode: quietSigningCodeIssuer(input, organizationId),
  };
}

function context(
  input: DemoRunInput,
  fixture: DemoFixture,
  api: DemoApiClient,
  facts: { organizationId: string; today: string; superAdmin: { loginEmail: string } | null },
): DemoRunContext {
  const attribution = {
    operatorReference: `DEMO_DATASET:${fixture.id}:${input.args.operator}`,
    environment: input.args.environment,
  };

  return {
    mode: input.args.mode === 'apply' ? 'apply' : 'plan',
    fixture,
    api,
    today: facts.today,
    superAdminEmail: facts.superAdmin?.loginEmail ?? '',
    demoPassword: input.secrets.demoAccountPassword,
    demoEmails: parseDemoMailboxOverrides(process.env),
    ids: emptyIds(),
    ...(input.allowlistSeed ? { allowlistSeed: allowlistWriter(input.allowlistSeed, facts.organizationId) } : {}),
    ...(input.collectorSeed ? { collectorSeed: input.collectorSeed } : {}),
    accounts: accountsPort(input, facts.organizationId, attribution),
  };
}

function validatePlainMailbox(name: string, addr: string): void {
  const at = addr.indexOf('@');
  if (at <= 0 || at !== addr.lastIndexOf('@') || addr.slice(0, at).includes('+')) {
    throw new Error(`${name} must be a plain email address without +alias.`);
  }
}

export interface DemoMailboxOverrides {
  finance?: string;
  itAdmin?: string;
  spendingApprover?: string;
  superAdmin?: string;
}

export function parseDemoMailboxOverrides(env: NodeJS.ProcessEnv): DemoMailboxOverrides | undefined {
  const entries: Array<[keyof DemoMailboxOverrides, string, string | undefined]> = [
    ['finance', 'SEED_DEMO_FINANCE_EMAIL', env.SEED_DEMO_FINANCE_EMAIL?.trim().toLowerCase() || undefined],
    ['itAdmin', 'SEED_DEMO_IT_EMAIL', env.SEED_DEMO_IT_EMAIL?.trim().toLowerCase() || undefined],
    [
      'spendingApprover',
      'SEED_DEMO_SPENDING_APPROVER_EMAIL',
      env.SEED_DEMO_SPENDING_APPROVER_EMAIL?.trim().toLowerCase() || undefined,
    ],
    ['superAdmin', 'SEED_DEMO_SUPER_ADMIN_EMAIL', env.SEED_DEMO_SUPER_ADMIN_EMAIL?.trim().toLowerCase() || undefined],
  ];
  const active = entries.filter((entry): entry is [keyof DemoMailboxOverrides, string, string] => Boolean(entry[2]));
  if (active.length === 0) return undefined;
  const seen = new Map<string, string>();
  const result: DemoMailboxOverrides = {};
  for (const [key, envName, addr] of active) {
    validatePlainMailbox(envName, addr);
    const prev = seen.get(addr);
    if (prev) {
      throw new Error(`${prev} and ${envName} must be distinct mailboxes.`);
    }
    seen.set(addr, envName);
    result[key] = addr;
  }
  return result;
}
