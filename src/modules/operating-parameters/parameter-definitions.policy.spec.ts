import {
  PARAMETER_DEFINITIONS,
  defaultValues,
  definitionOf,
  validateParameterValue,
} from './parameter-definitions.policy';

describe('operating parameter definitions (US-01-04)', () => {
  it('starts every parameter at the default the stories fix (AC-7)', () => {
    const defaults = defaultValues();

    expect(defaults.APPROVAL_SLA_WORKING_DAYS).toBe(2);
    expect(defaults.SPEND_SUBMISSION_WAIT_WORKING_DAYS).toBe(2);
    // The new head reviews nothing after a transfer, so there is no deadline for it (QĐ-110p).
    expect(defaults).not.toHaveProperty('TRANSFER_REVIEW_WORKING_DAYS');
    expect(definitionOf('TRANSFER_REVIEW_WORKING_DAYS')).toBeUndefined();
    expect(defaults.PERSONNEL_NOTICE_REVIEW_WORKING_DAYS).toBe(2);
    expect(defaults.SAAS_ISSUE_RESPONSE_WORKING_DAYS).toBe(1);
    expect(defaults.SAAS_ISSUE_REOPEN_WORKING_DAYS).toBe(5);
    // D14-8: departure and transfer grace deadlines are fixed (no operating parameters).
    for (const removed of [
      'DEPARTURE_REVOCATION_WORKING_DAYS',
      'TRANSFER_GRACE_WORKING_DAYS',
      'TRANSFER_GRACE_REMINDER_WORKING_DAYS',
    ]) {
      expect(defaults).not.toHaveProperty(removed);
      expect(definitionOf(removed)).toBeUndefined();
    }
    expect(defaults.BACKLOG_ALERT_THRESHOLD).toBe(10);
    expect(defaults.DETECTION_THRESHOLD_DAYS).toEqual([30, 60, 90]);
    expect(defaults.GHOST_SEAT_DECISION_WORKING_DAYS).toBe(5);
    expect(defaults.GHOST_SEAT_REVOCATION_GRACE_DAYS).toBe(0);
    expect(defaults.REVOCATION_DUE_WORKING_DAYS).toBe(5);
    expect(defaults.RULE_SCHEDULE_G1_G2).toBe('DAILY');
    expect(defaults.RULE_SCHEDULE_G3_G4).toBe('WEEKLY');
    expect(defaults.AI_PROVIDER_MODE).toBe('SIMULATED');
    expect(defaults.CEILING_AI_TRUSTED).toBe('OFF');
    expect(defaults.SHARED_POOL_RESERVE_CAP_PERCENT).toBe(30);
  });

  it('has no budget period kind and no high-value threshold: the budget period is the fiscal year (AC-8, AC-14)', () => {
    const keys = PARAMETER_DEFINITIONS.map((definition) => definition.key);

    expect(definitionOf('BUDGET_PERIOD_KIND')).toBeUndefined();
    expect(keys.filter((key) => /BUDGET_PERIOD|HIGH_VALUE|THRESHOLD_PERCENT/.test(key))).toEqual([
      'K2_INVOICE_VARIANCE_THRESHOLD_PERCENT',
    ]);
    expect(keys).toEqual(expect.arrayContaining(['SPEND_SUBMISSION_WAIT_WORKING_DAYS']));
    expect(definitionOf('FISCAL_YEAR_START_MONTH')).toBeUndefined();
  });

  it('gives every parameter a key, a unit, a description and a default that is itself valid', () => {
    expect(new Set(PARAMETER_DEFINITIONS.map((definition) => definition.key)).size).toBe(PARAMETER_DEFINITIONS.length);
    for (const definition of PARAMETER_DEFINITIONS) {
      expect(definition.description.length).toBeGreaterThan(10);
      expect(validateParameterValue(definition.key, definition.default)).toEqual({ ok: true });
    }
  });

  it('excludes the 5 retired unused parameters (X-14, R1)', () => {
    for (const key of [
      'ACTIVITY_WINDOW_MINUTES',
      'FORECAST_ERROR_THRESHOLD_PERCENT',
      'INVITATION_REMINDER_DAYS',
      'INVITATION_WITHDRAW_DAYS',
      'REQUEST_OPEN_NEW_LIMIT',
    ]) {
      expect(defaultValues()).not.toHaveProperty(key);
      expect(definitionOf(key)).toBeUndefined();
    }
  });

  it.each([
    ['a number given as text', 'APPROVAL_SLA_WORKING_DAYS', '3'],
    ['a fraction', 'APPROVAL_SLA_WORKING_DAYS', 2.5],
    ['zero days', 'APPROVAL_SLA_WORKING_DAYS', 0],
    ['no value', 'APPROVAL_SLA_WORKING_DAYS', null],
    ['no waiting days', 'SPEND_SUBMISSION_WAIT_WORKING_DAYS', 0],
    ['more than thirty waiting days', 'SPEND_SUBMISSION_WAIT_WORKING_DAYS', 31],
    ['a backlog threshold of none', 'BACKLOG_ALERT_THRESHOLD', 0],
    ['a backlog threshold above five hundred', 'BACKLOG_ALERT_THRESHOLD', 501],
    ['a backlog threshold with a fraction', 'BACKLOG_ALERT_THRESHOLD', 10.5],
    ['thresholds out of order', 'DETECTION_THRESHOLD_DAYS', [60, 30, 90]],
    ['thresholds with a repeat', 'DETECTION_THRESHOLD_DAYS', [30, 30, 90]],
    ['two thresholds instead of three', 'DETECTION_THRESHOLD_DAYS', [30, 60]],
    ['a schedule that is not one', 'RULE_SCHEDULE_G1_G2', 'HOURLY'],
  ])('refuses %s', (_name, key, value) => {
    expect(validateParameterValue(key, value)).toMatchObject({ ok: false });
  });

  it('keeps the largest file between one and fifty megabytes, ten to begin with (US-04-04 AC-10)', () => {
    expect(defaultValues().DOCUMENT_MAX_SIZE_MB).toBe(10);
    expect(validateParameterValue('DOCUMENT_MAX_SIZE_MB', 25)).toEqual({ ok: true });
    for (const value of [0, 51, 1.5, -1]) {
      expect(validateParameterValue('DOCUMENT_MAX_SIZE_MB', value).ok).toBe(false);
    }
  });

  it('QĐ-111h: there is no GH-3, so no threshold of paid applications is known, set or read', () => {
    expect(defaultValues()).not.toHaveProperty('PAID_SOFTWARE_FLAG_THRESHOLD');
    expect(definitionOf('PAID_SOFTWARE_FLAG_THRESHOLD')).toBeUndefined();
  });

  it('QĐ-111ab: a budget line carries no zero-based-budget explanation, so no ZBB threshold is known, set or read', () => {
    for (const key of ['BUDGET_ZBB_KPI3_BELOW_PERCENT', 'BUDGET_ZBB_PRICE_INCREASE_PERCENT']) {
      expect(defaultValues()).not.toHaveProperty(key);
      expect(definitionOf(key)).toBeUndefined();
    }
  });

  it('has no default share of the reserve any more: Finance types the reserve as an amount (budget-lite H1)', () => {
    expect(defaultValues()).not.toHaveProperty('BUDGET_RESERVE_DEFAULT_PERCENT');
    expect(definitionOf('BUDGET_RESERVE_DEFAULT_PERCENT')).toBeUndefined();
  });

  it('knows its own keys and nothing else', () => {
    expect(definitionOf('APPROVAL_SLA_WORKING_DAYS')?.unit).toBe('working days');
    expect(definitionOf('GRANT_SLA_WORKING_DAYS')).toMatchObject({
      group: 'WORKFLOW',
      default: 2,
      unit: 'working days',
      shape: { kind: 'int', min: 1, max: 30 },
    });
    expect(definitionOf('TIME_ZONE')).toBeUndefined();
    expect(validateParameterValue('TIME_ZONE', 'UTC')).toEqual({ ok: false, reason: 'UNKNOWN_KEY' });
  });
});

describe('retired AI summary parameter', () => {
  it('keeps the retained database key out of the active definitions and defaults', () => {
    expect(definitionOf('AI_ACCESS_REQUEST_SUMMARY_ENABLED')).toBeUndefined();
    expect(defaultValues()).not.toHaveProperty('AI_ACCESS_REQUEST_SUMMARY_ENABLED');
  });
});
