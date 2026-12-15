import type { DemoSeat } from '../demo-fixture.types';

const seat = (subscription: string, holders: string[], extra: Partial<DemoSeat> = {}): DemoSeat[] =>
  holders.map((holder) => ({ subscription, holder, ...extra }));

/*
 * The seats the baseline files put in the shared pool before the dataset starts (SEED-TABLE §2 "Giữ", §3.10). Bought = these rows plus the
 * seats still free (`freeAfterBaseline` of the subscription); the seats the Requests grant (R31…R39, G01) come on top of these, so the column
 * "Giữ sau seed" of §2 is the rows below plus the Requests that complete, less the returns that complete (T03 ITA3·Google Workspace, T04 ITA2·Canva).
 * Traps and cases of the optimization rules: FINH·Figma and DESH·Canva idle for long, ENG5·Jira never used, FIN1·Figma
 * granted 5 days ago (too new to judge), CEO·Figma whose usage identity does not match.
 */
export const SEATS_V5: DemoSeat[] = [
  // Microsoft 365 Business Standard: bought 12, 9 baseline; DES2 is on long leave before the rules run (T2).
  ...seat('m365', ['NV-CEO', 'NV-FINH', 'NV-FIN1', 'NV-ENGH', 'NV-DESH', 'NV-ITA1', 'NV-ITA2', 'NV-ITA3']),
  ...seat('m365', ['NV-DES2']),
  // Google Workspace: bought 10, 5 baseline; ITA3 owns the workspace; ENG6 (leaves suddenly) holds one.
  ...seat('google-workspace', ['NV-ITA3', 'NV-ITA1', 'NV-ITA2', 'NV-CEO', 'NV-ENG6']),
  // Figma: bought 8, 6 baseline; ITA1 has only 40 days of coverage (T3).
  ...seat('figma', ['NV-FINH', 'NV-ENG4', 'NV-ITA2', 'NV-CEO']),
  ...seat('figma', ['NV-FIN1'], { grantedDaysAgo: 5 }),
  ...seat('figma', ['NV-ITA1'], { grantedDaysAgo: 40 }),
  // Canva: bought 6, 3 baseline (ITO1 holds one outside the software list of ENG).
  ...seat('canva', ['NV-DESH', 'NV-ITA2', 'NV-ITO1']),
  // GitHub: bought 8, 6 baseline.
  ...seat('github', ['NV-ENGH', 'NV-ENG4', 'NV-ITA1', 'NV-ENG5', 'NV-ENG8', 'NV-ENG9']),
  // Jira: bought 8, 5 baseline; ITA1 flags ITA2's seat as a machine account before the rules run (T1).
  ...seat('jira', ['NV-ENG5', 'NV-ITA1', 'NV-ENGH', 'NV-FIN1']),
  ...seat('jira', ['NV-ITA2']),
  // ChatGPT Business: bought 5, 3 baseline; R55 grants one more, leaving one free.
  ...seat('chatgpt', ['NV-ITA1', 'NV-FIN1', 'NV-DES1']),
];
