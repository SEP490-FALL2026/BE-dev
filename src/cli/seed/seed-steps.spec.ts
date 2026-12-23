import { demoSteps } from './seed-steps';
import { SHARED_DEMO_V5 } from './fixture/shared-demo-v5';

describe('the steps of the shared dataset', () => {
  const steps = demoSteps(SHARED_DEMO_V5);
  const keys = steps.map((step) => step.key);

  it('has each key once, and every step after the steps it needs', () => {
    expect(new Set(keys).size).toBe(steps.length);
    steps.forEach((step, index) => {
      const before = steps.slice(0, index).map((candidate) => candidate.key);
      for (const needed of step.needs) expect(before).toContain(needed);
    });
  });

  it('configures emergency seats after the two admin grants and before the personnel events', () => {
    const step = steps.find(({ key }) => key === 'demo.emergency-seats');
    expect(step?.needs).toEqual(expect.arrayContaining(['requests.R58', 'requests.R59']));
    expect(steps.find(({ key }) => key === 'personnel.events')?.needs).toContain('demo.emergency-seats');
  });

  // budget-lite join: the two Requests blocked by the cap of the reserve are sent while DES holds what the fixture's Requests left it (the transfer of the
  // adjustments would give it room), and before the events of the personnel; the stock tasks read what the dataset holds at the end.
  it('registers the budget-lite steps: the cap Requests after the Requests that fill DES and before what moves its figures, the stock tasks at the end', () => {
    const at = (key: string) => keys.indexOf(key);
    for (const key of ['requests.RC1', 'requests.RC2', 'requests.RC3']) {
      expect(at(key)).toBeGreaterThan(at('requests.R20'));
      expect(at(key)).toBeLessThan(at('personnel.events'));
      expect(at(key)).toBeLessThan(at('demo.budget-adjustments'));
    }
    expect(at('demo.budget-lite-stock')).toBeGreaterThan(at('demo.budget-adjustments'));
    expect(keys).not.toContain('demo.budget-lite-adjustment');
  });

  // budget-review-v2 R2: the requests of the heads make their transfers after the transfers of the fixture, once every Request stands where the fixture puts it.
  it('registers the step of the transfer requests right after the transfers, waiting for every request of the fixture', () => {
    expect(keys.indexOf('demo.budget-adjustment-requests')).toBe(keys.indexOf('demo.budget-adjustments') + 1);
    const step = steps.find((candidate) => candidate.key === 'demo.budget-adjustment-requests')!;
    for (const request of SHARED_DEMO_V5.requests) expect(step.needs).toContain(`requests.${request.key}`);
  });

  it('has no step for the exchange rates: the price of a plan is written in dong and the route of the rates is gone (FX-2)', () => {
    expect(keys).not.toContain('finance.exchange-rates');
    for (const step of steps) expect(step.needs).not.toContain('finance.exchange-rates');
  });

  it('has a step for every scenario request, after the baseline and the approved budgets they stand on', () => {
    for (const request of SHARED_DEMO_V5.requests) {
      expect(keys).toContain(`requests.${request.key}`);
      expect(keys.indexOf(`requests.${request.key}`)).toBeGreaterThan(keys.indexOf('budget.year'));
      expect(keys.indexOf(`requests.${request.key}`)).toBeGreaterThan(keys.indexOf('catalog.baseline-close'));
    }
  });

  it('records SBF-20 and closes the months only once every request stands where the fixture puts it', () => {
    for (const key of ['renewals.adjustments']) {
      const step = steps.find((candidate) => candidate.key === key)!;
      for (const request of SHARED_DEMO_V5.requests) expect(step.needs).toContain(`requests.${request.key}`);
    }
  });

  // W2-25 (S-14): the order of the array is fixed, a `needs` alone does not hold the installation phase open.
  describe('the company machines and their software (W2-25)', () => {
    const at = (key: string) => keys.indexOf(key);

    it('enters the keys with the activations they already had and the old machines before the baseline closes', () => {
      expect(at('assets.keys')).toBeGreaterThan(-1);
      expect(at('assets.keys')).toBeLessThan(at('devices.initial-records'));
      expect(at('devices.initial-records')).toBeLessThan(at('catalog.baseline-close'));
      expect(at('devices.notice')).toBeLessThan(at('devices.initial-records'));
      expect(at('devices.allowlist')).toBeLessThan(at('devices.initial-records'));
    });

    it('keeps the rest of the machines (signatures, a change of holder, the machine taken out of use) after the initial records', () => {
      expect(at('devices.registry')).toBeGreaterThan(at('devices.initial-records'));
      expect(at('devices.registry')).toBeGreaterThan(at('catalog.baseline-close'));
    });

    it('hands the new machine to the person who leaves suddenly before the records of departure, which look for a registration to take back', () => {
      expect(at('devices.new-machines')).toBeGreaterThan(-1);
      expect(at('devices.new-machines')).toBeLessThan(at('personnel.events'));
      expect(at('devices.new-machines')).toBeLessThan(at('personnel.abrupt-departure'));
    });
  });

  it('runs the rules of MF-5 after the usage is imported and the people moved, and the head decides after the rules', () => {
    expect(keys.indexOf('machine-accounts.traps')).toBeGreaterThan(keys.indexOf('catalog.baseline-close'));
    expect(keys.indexOf('machine-accounts.traps')).toBeLessThan(keys.indexOf('usage.sources'));
    expect(keys.indexOf('rules.first-run')).toBeGreaterThan(keys.indexOf('usage.imports'));
    expect(keys.indexOf('rules.first-run')).toBeGreaterThan(keys.indexOf('personnel.events'));
    expect(keys.indexOf('ghost.decisions')).toBeGreaterThan(keys.indexOf('rules.first-run'));
    expect(keys.indexOf('budget.next-year')).toBeGreaterThan(keys.indexOf('budget.year'));
  });

  it('registers personnel.transfer-revocations right after personnel.events', () => {
    const at = (key: string) => keys.indexOf(key);
    expect(at('personnel.transfer-revocations')).toBeGreaterThan(at('personnel.events'));
    expect(steps.find((step) => step.key === 'personnel.transfer-revocations')!.needs).toContain('personnel.events');
  });

  it('opens the revocations of the person who leaves suddenly after his departure is recorded, and closes the Requests he sent only then', () => {
    const at = (key: string) => keys.indexOf(key);
    expect(at('personnel.abrupt-revocations')).toBeGreaterThan(at('personnel.abrupt-departure'));
    expect(at('requests.R48.2')).toBeGreaterThan(at('personnel.abrupt-departure'));
    expect(steps.find((step) => step.key === 'requests.R48.2')!.needs).toContain('personnel.abrupt-departure');
  });

  it('asks the people for the policy only after it is republished', () => {
    expect(keys.indexOf('policy.acknowledgements')).toBeGreaterThan(keys.indexOf('demo.policy-reacknowledgement'));
  });

  describe('the departure that blocks access today recorded among the events of the personnel', () => {
    const leaver = SHARED_DEMO_V5.people.find((person) => person.code === 'NV-ENG1')!.code;
    const withBlockNow = {
      ...SHARED_DEMO_V5,
      personnel: [...SHARED_DEMO_V5.personnel, { kind: 'OFFBOARDING' as const, employee: leaver }],
    };

    it('makes the events wait for every first-moment Request of a person blocked by an event of the personnel and for every Request a job closes afterwards', () => {
      const needsOf = (list: typeof steps) =>
        list.find((step) => step.key === 'personnel.events')!.needs.filter((key) => key.startsWith('requests.'));
      const keyed = (requests: typeof SHARED_DEMO_V5.requests) => requests.map((request) => `requests.${request.key}`);
      const ofLeaver = SHARED_DEMO_V5.requests.filter((request) => request.requester === leaver && !request.phase);

      expect(ofLeaver.length).toBeGreaterThan(0);
      // ENG6 is blocked by an event of the personnel (R51, R52) and ITO1's Request R53 is closed by a job when his transfer takes effect.
      expect(needsOf(steps)).toEqual(
        keyed(['R51', 'R52', 'R53'].map((key) => SHARED_DEMO_V5.requests.find((r) => r.key === key)!)),
      );
      for (const key of keyed(ofLeaver)) expect(needsOf(demoSteps(withBlockNow))).toContain(key);
    });

    it('keeps the order valid: every step after the steps it needs', () => {
      const list = demoSteps(withBlockNow);
      list.forEach((step, index) => {
        const before = list.slice(0, index).map((candidate) => candidate.key);
        for (const needed of step.needs) expect(before).toContain(needed);
      });
    });
  });
});
