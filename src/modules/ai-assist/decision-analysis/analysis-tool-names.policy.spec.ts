import {
  heldPlanOf,
  keepsPlanPrefix,
  quotesTool,
  reversedToolNames,
  toolNamesOf,
  withoutRequestedNames,
} from './analysis-tool-names.policy';

describe('analysis tool names', () => {
  it('names a plan made only of tier words by the application and by an explicit plan prefix', () => {
    expect(toolNamesOf('GitHub (plan: Team)')).toEqual(['GitHub', 'GitHub Team', 'goi Team', 'ban Team']);
  });

  it('keeps a plan name that is not only a tier word as an anchor of its own', () => {
    expect(toolNamesOf('Microsoft 365 (plan: Office Home & Business 2024)')).toEqual([
      'Microsoft 365',
      'M365',
      'Office 365',
      'O365',
      'MS365',
      'Office365',
      'Microsoft 365 Office Home & Business 2024',
      'Office Home & Business 2024',
    ]);
  });

  it('reads the held plan from a wire label', () => {
    expect(heldPlanOf('ChatGPT (plan: Team) (aliases: GPT)')).toBe('Team');
    expect(heldPlanOf('Writer')).toBeUndefined();
  });

  it.each([
    ['gói Team', true],
    ['bản Team', true],
    ['Gói Team'.normalize('NFD'), true],
    ['gọi Teams', false],
    ['bạn team', false],
    ['GitHub Team', true],
  ])('accepts the plan prefix %s only with its marks: %s', (candidate, expected) => {
    expect(keepsPlanPrefix(candidate)).toBe(expected);
  });

  it('drops the aliases and plan names that the requested product or plan already carries', () => {
    const names = toolNamesOf('Slack (plan: Pro)');
    expect(withoutRequestedNames(names, ['Zoom', 'Workplace Pro', 'Zoom Workplace Pro'])).toEqual([
      'Slack',
      'Slack Pro',
    ]);
    expect(withoutRequestedNames(['Slack', 'Slack Pro', 'goi Pro'], ['Slack', 'Pro', 'Slack Pro'])).toEqual(['Slack']);
  });

  it('keeps only the anchors that carry the held plan when the request is for the same application', () => {
    const names = toolNamesOf('ChatGPT (plan: Team)');
    expect(withoutRequestedNames(names, ['ChatGPT', 'Plus', 'ChatGPT Plus'], 'Team')).toEqual([
      'ChatGPT Team',
      'goi Team',
      'ban Team',
    ]);
  });

  it('keeps the application name when the request is for another application', () => {
    const names = toolNamesOf('GitHub (plan: Team)');
    expect(withoutRequestedNames(names, ['Jira', 'Standard', 'Jira Standard'], 'Team')).toEqual(names);
  });

  it.each([
    ['Em có gọi Teams với khách hàng nhưng cần Figma để dựng wireframe.', 'Canva (plan: Teams)', false],
    ['Em có bạn team lead đã dùng Jira nên cần để phối hợp.', 'GitHub (plan: Team)', false],
    ['Em dang co goi Teams nhung can Figma.', 'Canva (plan: Teams)', false],
    ['Em đang có gói Teams nhưng cần Figma để vẽ wireframe.', 'Canva (plan: Teams)', true],
    ['Em đang có gói Teams nhưng cần Figma để vẽ wireframe.'.normalize('NFD'), 'Canva (plan: Teams)', true],
    ['Em đang có bản Team của GitHub nhưng cần Jira.', 'GitHub (plan: Team)', true],
    ['Em đang dùng Canva Teams nhưng cần Figma.', 'Canva (plan: Teams)', true],
  ])('matches plan-prefix anchors in quotesTool only when accented: %s', (reason, label, expected) => {
    expect(quotesTool(reason, reason, toolNamesOf(label))).toBe(expected);
  });

  it('generates reversed tool names from (plan: ...) and trailing tier word and strips EQUIVALENT_ASSESSED prefix (A5)', () => {
    expect(reversedToolNames('Nimbus (plan: Basic)')).toEqual([
      'Basic của Nimbus',
      'Basic plan of Nimbus',
      'Basic of Nimbus',
    ]);
    expect(reversedToolNames('Đã đánh giá gói tương đương Nimbus Basic')).toEqual([
      'Basic của Nimbus',
      'Basic plan of Nimbus',
      'Basic of Nimbus',
    ]);
    expect(toolNamesOf('Đã đánh giá gói tương đương Nimbus Basic')).toContain('Nimbus Basic');
  });
});
