import request from 'supertest';
import { calendarMonthsIn, termEndOf } from '../../../src/core/term-limit';
import { AccessRequestWire, Department, Person, RequestHarness } from '../../support/request-harness';

const h = new RequestHarness();

describe('requests over HTTP: the preview before sending (integration, real PostgreSQL)', () => {
  let design: Department;
  let executive: Department;
  let headless: Department;
  let head: Person; // head of design
  let designer: Person;
  let boss: Person; // the spending approver, a member of executive (QĐ-93b)
  let newcomer: Person; // a member of the department with no head
  let internalPlan: string;
  let paidPlan: string; // 1 000 000 VND per seat per month, billed monthly
  let unpricedPlan: string;

  beforeAll(async () => {
    await h.start();
    design = await h.departmentWithUnit('P-DES');
    executive = await h.departmentWithUnit('P-EXE');
    headless = await h.departmentWithUnit('P-HR');
    head = await h.staff(design, 'DES-H1');
    designer = await h.staff(design, 'DES-E1');
    boss = await h.staff(executive, 'EXE-C1');
    newcomer = await h.staff(headless, 'HR-E4');
    await h.makeHead(design, head);
    await h.makeHead(executive, await h.staff(executive, 'EXE-H1')); // the Spending Approver does not head a department (QĐ-93b)
    await h.setRole('SPENDING_APPROVER', boss);
    internalPlan = await h.plan('K5');
    paidPlan = await h.planOf(await h.subscription(10));
    unpricedPlan = await h.plan('K2');
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const kinds = (preview: Awaited<ReturnType<typeof h.previewed>>) => preview.chain.map((step) => step.kind);

  const k2MonthsInCurrentYear = (months: number) => {
    const today = h.today();
    return calendarMonthsIn({ start: today, lastHeldOn: termEndOf(today, months), year: Number(today.slice(0, 4)) });
  };

  describe('paid software that has a price (AC-1, AC-3)', () => {
    it('shows the amount, the chain with who holds each step, and the time of every step', async () => {
      // K2 charges for each calendar month touched by the term in the current budget year.
      const months = k2MonthsInCurrentYear(6);
      const preview = await h.previewed(designer, paidPlan, { termMonths: 6 });

      expect(preview).toMatchObject({
        branch: 'PAID_IN_CATALOG',
        termMonths: 6,
        termRefusal: null,
        pricing: {
          status: 'PRICED',
          kind: 'RECURRING',
          months,
          amount: { amount: String(1_000_000 * months), currency: 'VND' },
        },
        annualVendorAmount: { amount: '12000000', currency: 'VND' },
        spendSubmission: 'ALLOWED',
        canSubmit: true,
        totalExpectedWorkingDays: 8,
      });
      expect(
        preview.chain.map((step) => [step.kind, step.assignee?.employeeId ?? null, step.expectedWorkingDays]),
      ).toEqual([
        ['NEED', head.employeeId, 2],
        ['SPEND_SUBMISSION', head.employeeId, 2],
        ['SPEND_APPROVAL', boss.employeeId, 2],
        ['IT_EXECUTION', null, 2],
      ]);
    });

    it('never offers the chain of internal software that skips the spend: the free seat does not choose the chain', async () => {
      const subscription = await h.subscription(1);
      const exhausted = await h.planOf(subscription);
      await h.written({ subscriptionId: subscription }, [
        { employee_code: 'DES-H1', account_identifier: 'des-h1@acme.vn' },
      ]);

      const full = await h.previewed(designer, exhausted);
      const free = await h.previewed(designer, paidPlan);

      expect(kinds(full)).toEqual(kinds(free));
      expect(kinds(full)).toContain('SPEND_APPROVAL');
    });

    it('QĐ-97c: says no step may be added later (Finance has no review), and shows no budget figure at all', async () => {
      const preview = await h.previewed(designer, paidPlan);

      expect(preview).not.toHaveProperty('possibleExtraSteps');
      expect(Object.keys(preview).sort()).toEqual(
        [
          'plan',
          'branch',
          'termMonths',
          'termRefusal',
          'department',
          'costCenter',
          'annualVendorAmount',
          'existingAccess',
          'blockedBy',
          'canSubmit',
          'budgetYear',
          'pricing',
          // QĐ-113a: `SUBSCRIPTION` or `PLAN_REFERENCE` for a priced request, null otherwise.
          'priceSource',
          'cost',
          'costEstimate',
          'spendSubmission',
          'chain',
          'totalExpectedWorkingDays',
          // GH-1/2/3 (BR-MF1-01): how many requests are open, how many paid applications, whether a reason is needed.
          'limits',
          // GH-4 (plan-switch): other paid plans of the same application currently held by the requester.
          'otherPlansHeld',
          // P10 (QĐ-110q): `TRANSFER_GRACE` when the person holds the software from before a transfer in its grace; null otherwise.
          'limitExemption',
        ].sort(),
      );
    });
  });

  describe('internal software (AC-10)', () => {
    it('has no cost, no spend step and no seat count: the head, then the IT Admin by hand', async () => {
      const preview = await h.previewed(designer, internalPlan);

      expect(preview).toMatchObject({
        branch: 'INTERNAL_FREE',
        pricing: { status: 'NOT_APPLICABLE', amount: null },
        costEstimate: {
          label: 'NOT_APPLICABLE',
          basis: 'NOT_APPLICABLE',
          taxGroup: null,
          preTax: { amount: '0', currency: 'VND' },
          tax: { amount: '0', currency: 'VND' },
          deductibleTax: { amount: '0', currency: 'VND' },
          nonDeductibleTax: { amount: '0', currency: 'VND' },
          estimatedCost: { amount: '0', currency: 'VND' },
          totalPayable: { amount: '0', currency: 'VND' },
        },
        budgetYear: null,
        spendSubmission: 'NOT_NEEDED',
      });
      expect(preview.chain.map((step) => [step.kind, step.assignee?.employeeId ?? null])).toEqual([
        ['NEED', head.employeeId],
        ['IT_EXECUTION', null],
      ]);
    });
  });

  describe('already holding the plan (AC-2)', () => {
    it('is shown with the seat that is held, and the request is then refused with the same seat', async () => {
      const held = await h.plan('K5');
      await h.hold('DES-E1', held);

      const preview = await h.previewed(designer, held);
      const rows = await h.requestRows();
      const refused = await h.submit(h.form(held), designer.account).expect(409);

      expect(preview.canSubmit).toBe(false);
      expect(preview.existingAccess).toMatchObject({ validUntil: null });
      expect(h.codeOf(refused)).toBe('ACCESS_REQUEST.ALREADY_HOLDS_ACCESS');
      expect(
        (refused.body as { error: { details: { assignment: { assignmentId: string } } } }).error.details.assignment
          .assignmentId,
      ).toBe(preview.existingAccess?.assignmentId);
      expect(await h.requestRows()).toBe(rows);
    });

    it('does not stop somebody else, or the same person asking for another plan', async () => {
      const held = await h.plan('K5');
      await h.hold('DES-E1', held);

      expect((await h.previewed(head, held)).existingAccess).toBeNull();
      expect((await h.previewed(designer, internalPlan)).existingAccess).toBeNull();
    });
  });

  describe('a time of use the plan does not take (QĐ-111i)', () => {
    it('says so in the preview (canSubmit false, the reason) and refuses the sending with the same code (422)', async () => {
      const over = await h.previewed(designer, paidPlan, { termMonths: 13 });
      const short = await h.previewed(designer, paidPlan, { termMonths: 6 });

      const sent = await h.submit(h.form(paidPlan, { termMonths: 13 }), designer.account);

      expect([sent.status, h.codeOf(sent)]).toEqual([422, 'ACCESS_REQUEST.TERM_MONTHS_OUT_OF_RANGE']);
      expect(over).toMatchObject({ canSubmit: false, termRefusal: 'TERM_MONTHS_OUT_OF_RANGE' });
      expect(short).toMatchObject({ canSubmit: true, termRefusal: null });
      expect(kinds(over)).toEqual(kinds(short));
    });
  });

  describe('the routing table (AC-5)', () => {
    it('MF1-D: a head asking for themselves goes one step, straight to the spending approver', async () => {
      const preview = await h.previewed(head, paidPlan);
      const sent = await h.sent(head, paidPlan);

      // One-step routing (BR-MF1-02): no need step; the first step of the chain is the spend step of the approver.
      expect(preview.chain[0]).toMatchObject({ kind: 'SPEND_APPROVAL', assignee: { employeeId: boss.employeeId } });
      expect(sent.routing).toEqual({ mode: 'ONE_STEP', oneStepReason: 'REQUESTER_IS_HEAD' });
      expect(sent.needStep).toMatchObject({ state: 'NOT_REQUIRED', assignee: null });
    });

    it('QĐ-110i: a member of a department with no head waits at the need step: nobody takes it in place of a head, and the chain shown is the chain made', async () => {
      const preview = await h.previewed(newcomer, paidPlan);
      const sent = await h.sent(newcomer, paidPlan);

      // The need step stays in the chain, waiting for a head (R-43, MF1-X); no one-step route is offered to an employee.
      expect(preview.chain.map((step) => step.kind)).toEqual([
        'NEED',
        'SPEND_SUBMISSION',
        'SPEND_APPROVAL',
        'IT_EXECUTION',
      ]);
      expect(preview.chain[0]).toMatchObject({
        kind: 'NEED',
        role: 'MANAGER',
        assignee: null,
        explanation: 'WAITS_FOR_DEPARTMENT_HEAD',
        waitingReason: 'NO_DEPARTMENT_HEAD',
      });
      // The chain shown is the chain made (AC-11).
      expect(sent.routing).toEqual({ mode: 'VIA_HEAD', oneStepReason: null });
      expect(sent.state).toBe('WAITING_CONTROLLED');
      expect(sent.needStep).toMatchObject({
        state: 'WAITING',
        assignee: null,
        routingRow: 4,
        waitingReason: 'NO_DEPARTMENT_HEAD',
      });
      expect(JSON.stringify(preview)).not.toMatch(/FALLBACK|DEPARTMENT_HAS_NO_HEAD|HEAD_IS_THE_APPROVER/);
    });
  });

  describe('no standard toolset any more (QĐ-87h): the reason of the request is the one reason, and it is always required', () => {
    it('shows no flag about a toolset, asks only for the term to be confirmed, and refuses the old field as a malformed body', async () => {
      const preview = await h.previewed(designer, paidPlan);
      const rows = await h.requestRows();

      const old = await h.submit(h.form(paidPlan, { outsideStandardReason: 'The wiki is needed' }), designer.account);
      const bare = await h.submit(h.form(paidPlan, { businessReason: undefined }), designer.account);
      const sent = await h.sent(designer, paidPlan);

      expect(Object.keys(preview)).not.toContain('outsideStandard');
      expect([old.status, h.codeOf(old)]).toEqual([422, 'VALIDATION_ERROR']);
      expect([bare.status, h.codeOf(bare)]).toEqual([422, 'VALIDATION_ERROR']);
      expect(await h.requestRows()).toBe(rows + 1);
      expect(Object.keys(sent)).not.toContain('outsideStandard');
      expect(Object.keys(sent)).not.toContain('outsideStandardReason');
    });

    it('answers 404 to every route of the standard toolset, as to a route that does not exist', async () => {
      // The fixture owns the listener: no individual SuperTest request may close its siblings' server.
      expect(h.server()).toHaveProperty('listening', true);
      const department = design.id;
      const title = '3f0c7d54-9e1b-4f6a-8d2c-5b7a1e9c0d11';
      const answers = await Promise.all([
        request(h.server()).get('/api/v1/standard-toolsets').set(h.as(designer.account)),
        request(h.server()).get('/api/v1/standard-toolsets/mine').set(h.as(designer.account)),
        request(h.server()).get(`/api/v1/standard-toolsets/${department}/${title}`).set(h.as(designer.account)),
        request(h.server()).put(`/api/v1/standard-toolsets/${department}/${title}`).set(h.as(h.it1)).send({}),
        request(h.server()).get(`/api/v1/standard-toolsets/${department}/${title}/history`).set(h.as(designer.account)),
      ]);

      expect(answers.map((answer) => answer.status)).toEqual([404, 404, 404, 404, 404]);
    });
  });

  describe('the Cost Center (AC-7)', () => {
    it('is the Unit of the department of the day, read only: neither a form field nor a project changes it', async () => {
      const preview = await h.previewed(designer, paidPlan);
      const other = await h.previewed(designer, paidPlan);

      expect(preview.costCenter?.id).toBe(design.unitId);
      expect(preview).not.toHaveProperty('projectLabel');
      expect(other.costCenter).toEqual(preview.costCenter);
      expect(other.chain).toEqual(preview.chain);
      expect(
        h.codeOf(
          await h
            .previewRequest({ planId: paidPlan, termMonths: 6, costCenterId: executive.unitId }, designer.account)
            .expect(422),
        ),
      ).toBe('VALIDATION_ERROR');
    });
  });

  describe('software that is not in the catalog (AC-8)', () => {
    it('offers no plan to preview: a plan that does not exist is not found', async () => {
      const response = await h
        .previewRequest({ planId: '00000000-0000-4000-8000-000000000000', termMonths: 6 }, designer.account)
        .expect(404);

      expect(h.codeOf(response)).toBe('ACCESS_REQUEST.PLAN_NOT_FOUND');
    });
  });

  describe('the estimated tax (AC-9, AC-12)', () => {
    let plan: string;
    let vendor: { id: string; name: string };
    beforeAll(async () => {
      plan = await h.planOf(await h.subscription(10));
      vendor = await h.vendorOf(plan);
    });

    const estimateRoute = (net: string) =>
      request(h.server())
        .get(`/api/v1/vendors/${vendor.id}/tax-estimate`)
        .query({ netAmount: net, currency: 'VND' })
        .set(h.as(h.finance));
    const missingForFinance = async () =>
      h
        .dataOf<{ items: Array<{ id: string }> }>(
          await request(h.server())
            .get('/api/v1/vendors')
            .query({ taxProfile: 'MISSING', search: vendor.name })
            .set(h.as(h.finance))
            .expect(200),
        )
        .items.map((item) => item.id);

    it('with no tax profile estimates zero tax (Owner 02/12/2026 and 03/12/2026), says so, still shows the price, and Finance sees the vendor to declare (AC-12)', async () => {
      // The amount covers calendar months touched by the requested 10-month term in this budget year.
      const net = String(1_000_000 * k2MonthsInCurrentYear(10));
      const preview = await h.previewed(designer, plan, { termMonths: 10 });
      const route = h.dataOf<Record<string, unknown>>(await estimateRoute(net).expect(200));

      expect(preview.pricing).toMatchObject({ status: 'PRICED', amount: { amount: net } });
      expect(preview.costEstimate).toEqual({
        label: 'NO_PROFILE',
        basis: 'NO_PROFILE',
        taxGroup: null,
        preTax: { amount: net, currency: 'VND' },
        tax: { amount: '0', currency: 'VND' },
        deductibleTax: { amount: '0', currency: 'VND' },
        nonDeductibleTax: { amount: '0', currency: 'VND' },
        estimatedCost: { amount: net, currency: 'VND' },
        totalPayable: { amount: net, currency: 'VND' },
      });
      expect(route).toMatchObject({ basis: 'NO_PROFILE', netAmount: net, taxAmount: '0', estimatedCost: net });
      expect(await missingForFinance()).toContain(vendor.id);
    });

    it('with a tax profile splits the tax into what is deducted and what is a cost, in four estimated figures (AC-9)', async () => {
      await h
        .declareTaxProfile(vendor.id, [
          { taxType: 'VAT', ratePercent: '10', deductible: true },
          { taxType: 'Foreign contractor tax', ratePercent: '5', deductible: false },
        ])
        .expect(200);

      const preview = await h.previewed(designer, plan, { termMonths: 10 });

      // 10 % deducted and 5 % not, of the price of the months counted (`BR-MF1-06`): in units of 1 000 000 × months a part is exact.
      const net = 1_000_000 * k2MonthsInCurrentYear(10);
      const deductible = net / 10;
      const nonDeductible = net / 20;
      expect(preview.costEstimate).toMatchObject({
        label: 'ESTIMATE',
        basis: 'PROFILE',
        preTax: { amount: String(net), currency: 'VND' },
        tax: { amount: String(deductible + nonDeductible) },
        deductibleTax: { amount: String(deductible) },
        nonDeductibleTax: { amount: String(nonDeductible) },
        estimatedCost: { amount: String(net + nonDeductible) },
        totalPayable: { amount: String(net + deductible + nonDeductible) },
      });
      expect(await missingForFinance()).not.toContain(vendor.id);
    });

    it('is not kept: a request sent before the profile is declared reads the profile of the day it is read', async () => {
      const sent = await h.sent(designer, plan, { termMonths: 1 });
      const stored = await h.ctx.sql.query(`SELECT * FROM access_requests WHERE id = $1`, [sent.id]);

      expect(Object.keys(stored.rows[0] as object).filter((column) => /tax/i.test(column))).toEqual([]);
    });
  });

  describe('paid software with no price (AC-14)', () => {
    it('says the amount cannot be worked out, takes none by hand, and can be sent but not sent on as spend', async () => {
      const preview = await h.previewed(designer, unpricedPlan);

      expect(preview).toMatchObject({
        pricing: { status: 'MISSING', missingReason: 'NO_PRICED_SUBSCRIPTION', amount: null },
        costEstimate: {
          label: 'NO_PRICE',
          basis: 'NO_PRICE',
          taxGroup: null,
          preTax: { amount: '0', currency: 'VND' },
          tax: { amount: '0', currency: 'VND' },
          deductibleTax: { amount: '0', currency: 'VND' },
          nonDeductibleTax: { amount: '0', currency: 'VND' },
          estimatedCost: { amount: '0', currency: 'VND' },
          totalPayable: { amount: '0', currency: 'VND' },
        },
        spendSubmission: 'BLOCKED_UNTIL_PRICED',
        canSubmit: true,
      });
      for (const extra of [{ amount: { amount: '1', currency: 'VND' } }, { unitPrice: '1' }, { budgetYear: 2030 }]) {
        expect(
          h.codeOf(
            await h.previewRequest({ planId: unpricedPlan, termMonths: 6, ...extra }, designer.account).expect(422),
          ),
        ).toBe('VALIDATION_ERROR');
      }
    });
  });

  describe('the spend date', () => {
    it('is not asked: the budget year is worked out from today, and internal software takes none (QĐ-98)', async () => {
      const year = Number(h.today().slice(0, 4));

      const preview = await h.previewed(designer, paidPlan, { termMonths: 1 });
      const internal = await h.previewed(designer, internalPlan, { termMonths: 6 });
      const refused = await h
        .previewRequest({ planId: paidPlan, termMonths: 1, expectedSpendOn: `${year + 1}-01-05` }, designer.account)
        .expect(422);

      expect(preview.budgetYear).toBe(year);
      expect(internal.budgetYear).toBeNull();
      expect(h.codeOf(refused)).toBe('VALIDATION_ERROR');
    });
  });

  describe('what is shown is what sending makes (AC-11)', () => {
    it.each([
      ['paid software with a price', () => paidPlan],
      ['paid software with no price', () => unpricedPlan],
      ['internal software', () => internalPlan],
    ])('%s', async (_name, plan) => {
      const person = await h.staff(design, `DES-P${Math.random().toString(36).slice(2, 8)}`);
      const preview = await h.previewed(person, plan(), { termMonths: 9 });

      const sent: AccessRequestWire = await h.sent(person, plan(), { termMonths: 9 });

      expect(sent).toMatchObject({
        branch: preview.branch,
        pricing: preview.pricing,
        budgetYear: preview.budgetYear,
        costCenter: { id: preview.costCenter?.id, code: preview.costCenter?.code },
        policy: {
          hasSpendStep: kinds(preview).includes('SPEND_APPROVAL'),
          slaWorkingDays: preview.chain[0].expectedWorkingDays,
        },
      });
      expect(sent.needStep.assignee?.employeeId).toBe(preview.chain[0].assignee?.employeeId);
    });
  });

  describe('a preview writes nothing', () => {
    it('leaves no request, step, approval record or audit event behind, however often it is asked', async () => {
      const count = async (table: string) =>
        Number((await h.ctx.sql.query<{ count: string }>(`SELECT count(*) FROM ${table}`)).rows[0].count);
      const tables = ['access_requests', 'access_request_steps', 'approval_records', 'audit_events'];
      const before = await Promise.all(tables.map(count));

      await h.previewed(designer, paidPlan);
      await h.previewed(designer, internalPlan);
      await h.previewed(newcomer, unpricedPlan);
      await h
        .previewRequest({ planId: '00000000-0000-4000-8000-000000000000', termMonths: 6 }, designer.account)
        .expect(404);

      expect(await Promise.all(tables.map(count))).toEqual(before);
    });

    it('is for signed-in people only and rejects what is not a form', async () => {
      await request(h.server())
        .post('/api/v1/access-requests/preview')
        .send({ planId: paidPlan, termMonths: 6 })
        .expect(401);
      for (const body of [
        {},
        { planId: 'x' },
        { planId: paidPlan, expectedEndDate: 'next month' },
        { planId: paidPlan, expectedEndDate: '2027-13-45' },
      ]) {
        expect(h.codeOf(await h.previewRequest(body, designer.account).expect(422))).toBe('VALIDATION_ERROR');
      }
    });
  });

  describe('the spending approver is no party of a request (US-05-01 AC-16, D-S21)', () => {
    it('says who is refused and why, with the rest of the preview as for anybody, and cannot be sent', async () => {
      const preview = await h.previewed(boss, paidPlan);

      expect(preview.blockedBy).toEqual({
        reason: 'SPENDING_APPROVER',
        party: 'REQUESTER',
        employeeIds: [boss.employeeId],
      });
      expect(preview).toMatchObject({ canSubmit: false, branch: 'PAID_IN_CATALOG', department: { id: executive.id } });
      expect((await h.previewed(boss, internalPlan)).blockedBy).toMatchObject({ reason: 'SPENDING_APPROVER' });
    });

    it('names nobody for a person who may send, whose preview is not blocked', async () => {
      expect((await h.previewed(designer, paidPlan)).blockedBy).toBeNull();
    });
  });
});
