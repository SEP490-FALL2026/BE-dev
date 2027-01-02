import type { DemoFixture, DemoSubscription } from '../demo-fixture.types';

const SUBSCRIPTION_HISTORY: Readonly<Record<string, NonNullable<DemoSubscription['history']>>> = {
  m365: { yearsAgo: 2, month: 1 },
  'google-workspace': { yearsAgo: 2, month: 1 },
  github: { yearsAgo: 2, month: 3 },
  jira: { yearsAgo: 2, month: 3 },
  figma: { yearsAgo: 2, month: 6 },
  canva: { yearsAgo: 2, month: 9 },
  chatgpt: { yearsAgo: 1, month: 2, fullSeatsMonthsAgo: 2 },
  claude: 'SEED_MONTH',
};

/** Adds two-year historical start metadata to `fixture` without altering the base stage-1 fixture (SPEC A3). */
export function withHistory(fixture: DemoFixture): DemoFixture {
  return {
    ...fixture,
    subscriptions: fixture.subscriptions.map((sub) => {
      const history = SUBSCRIPTION_HISTORY[sub.key];
      return history ? { ...sub, history } : sub;
    }),
  };
}
