import { randomUUID } from 'node:crypto';
import { BudgetHarness } from '../../support/budget-harness';

const h = new BudgetHarness();
const CHECK = '23514';
const RESTRICT = '55000';

async function sqlError(text: string, values: unknown[] = []): Promise<{ code: string; constraint?: string } | null> {
  try {
    await h.ctx.sql.query(text, values);
    return null;
  } catch (error) {
    const err = error as { code?: string; constraint?: string };
    return { code: err.code ?? 'unknown', constraint: err.constraint };
  }
}

describe('budget_attachments target migration 5500/5600 (C-26a, C-26b, C-26c)', () => {
  let employeeId: string;
  let counter = 0;

  beforeAll(async () => {
    await h.start();
    const unit = await h.departmentWithHead('P-D1C-N1');
    employeeId = unit.head.employeeId;
  }, 240000);

  afterAll(async () => {
    await h.stop();
  });

  const freshCostCenter = async (): Promise<string> => (await h.departmentWithUnit(`P-N1CC${(counter += 1)}`)).unitId;

  const insertProposal = async (state: 'SUBMITTED' | 'RETURNED' = 'SUBMITTED') => {
    const id = randomUUID();
    const costCenterId = await freshCostCenter();
    await h.ctx.sql.query(
      `INSERT INTO budget_proposals
         (id, organization_id, cost_center_id, year, state, total_minor, currency, submitted_by_employee_id,
          returned_reason, returned_by_employee_id, returned_at)
       VALUES ($1, $2, $3, 2027, $4::"BudgetProposalState", 100, 'VND', $5, $6, $7, $8)`,
      [
        id,
        h.seed.organizationId,
        costCenterId,
        state,
        employeeId,
        state === 'RETURNED' ? 'Needs revision' : null,
        state === 'RETURNED' ? employeeId : null,
        state === 'RETURNED' ? new Date() : null,
      ],
    );
    return { id, costCenterId };
  };

  const insertVersion = async (state: 'DRAFT' | 'SENT' = 'DRAFT') => {
    const p = await insertProposal();
    const id = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO budget_versions
         (id, organization_id, cost_center_id, year, number, kind, state, proposal_id,
          base_minor, reserve_minor, total_minor, currency, created_by_employee_id, sent_at, sent_by_employee_id)
       VALUES ($1, $2, $3, 2027, 1, 'INITIAL'::"BudgetVersionKind", $4::"BudgetVersionState", $5,
               60, 20, 80, 'VND', $6, $7, $8)`,
      [
        id,
        h.seed.organizationId,
        p.costCenterId,
        state,
        p.id,
        employeeId,
        state === 'SENT' ? new Date() : null,
        state === 'SENT' ? employeeId : null,
      ],
    );
    return { id, costCenterId: p.costCenterId };
  };

  const insertCycle = async (year: number) => {
    const id = randomUUID();
    await h.ctx.sql.query(
      `INSERT INTO budget_cycles
         (id, organization_id, year, submission_deadline, decision_deadline, annual_ceiling_minor, currency, updated_at)
       VALUES ($1, $2, $3, $4::date, $5::date, 1000000000, 'VND', NOW())`,
      [id, h.seed.organizationId, year, `${year - 1}-11-15`, `${year - 1}-12-15`],
    );
    return id;
  };

  const insertAdjustmentRequest = async (state: 'SUBMITTED' | 'DECLINED' = 'SUBMITTED') => {
    const id = randomUUID();
    const costCenterId = await freshCostCenter();
    await h.ctx.sql.query(
      `INSERT INTO budget_adjustment_requests
         (id, organization_id, year, cost_center_id, direction, amount_minor, currency, reason, state,
          requested_by_employee_id, requested_at, answered_by_employee_id, answered_at, decline_reason)
       VALUES ($1, $2, 2027, $3, 'ASK', 20000000, 'VND', 'Need seats', $4, $5, NOW(), $6, $7, $8)`,
      [
        id,
        h.seed.organizationId,
        costCenterId,
        state,
        employeeId,
        state === 'DECLINED' ? employeeId : null,
        state === 'DECLINED' ? new Date() : null,
        state === 'DECLINED' ? 'No budget' : null,
      ],
    );
    return id;
  };

  const insertAttachment = (over: Record<string, unknown>) => {
    const id = randomUUID();
    const row: Record<string, unknown> = {
      id,
      organization_id: h.seed.organizationId,
      target: 'PROPOSAL',
      status: 'AWAITING_UPLOAD',
      file_name: 'bm10.xlsx',
      content_type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      size_bytes: 1024,
      object_key: `pending-documents/2026/12/${(counter += 1)}-${id}`,
      uploaded_by_employee_id: employeeId,
      ...over,
    };
    const columns = Object.keys(row);
    const cast = (col: string) =>
      col === 'target' ? '::"BudgetAttachmentTarget"' : col === 'status' ? '::"BudgetAttachmentStatus"' : '';
    return {
      id,
      execute: () =>
        sqlError(
          `INSERT INTO budget_attachments (${columns.join(', ')})
           VALUES (${columns.map((c, i) => `$${i + 1}${cast(c)}`).join(', ')})`,
          columns.map((c) => row[c]),
        ),
    };
  };

  it('C-26a: enforces ADJUSTMENT_REQUEST owner, lifecycle, immutability, and submitted-state guard', async () => {
    const req1 = await insertAdjustmentRequest('SUBMITTED');
    const req2 = await insertAdjustmentRequest('SUBMITTED');
    const declinedReq = await insertAdjustmentRequest('DECLINED');
    const prop = await insertProposal();

    // Cannot insert with adjustment_request_id already set
    const bornErr = await insertAttachment({ target: 'ADJUSTMENT_REQUEST', adjustment_request_id: req1 }).execute();
    expect(bornErr?.code).toBe(RESTRICT);
    expect(bornErr?.constraint).toBe('budget_attachments_born_awaiting');

    // Insert without owner -> UPLOADED -> ATTACHED with adjustment_request_id
    const { id, execute } = insertAttachment({ target: 'ADJUSTMENT_REQUEST' });
    expect(await execute()).toBeNull();

    const finalKey = `budget-documents/2026/12/ask-${id}`;
    expect(
      await sqlError(`UPDATE budget_attachments SET status = 'UPLOADED', final_object_key = $1 WHERE id = $2`, [
        finalKey,
        id,
      ]),
    ).toBeNull();

    // Attaching to non-SUBMITTED adjustment request fails
    const lockedErr = await sqlError(
      `UPDATE budget_attachments SET status = 'ATTACHED', adjustment_request_id = $1, attached_at = NOW() WHERE id = $2`,
      [declinedReq, id],
    );
    expect(lockedErr?.code).toBe(RESTRICT);
    expect(lockedErr?.constraint).toBe('budget_attachments_target_locked');

    expect(
      await sqlError(
        `UPDATE budget_attachments SET status = 'ATTACHED', adjustment_request_id = $1, attached_at = NOW() WHERE id = $2`,
        [req1, id],
      ),
    ).toBeNull();

    // Adding a second owner (proposal_id) violates owner CHECK (23514)
    const twoOwnersErr = await sqlError(`UPDATE budget_attachments SET proposal_id = $1 WHERE id = $2`, [prop.id, id]);
    expect(twoOwnersErr?.code).toBe(CHECK);
    expect(twoOwnersErr?.constraint).toBe('budget_attachments_target_owner_check');

    // Changing adjustment_request_id once set violates trigger (55000)
    const fixedErr = await sqlError(`UPDATE budget_attachments SET adjustment_request_id = $1 WHERE id = $2`, [
      req2,
      id,
    ]);
    expect(fixedErr?.code).toBe(RESTRICT);
    expect(fixedErr?.constraint).toBe('budget_attachments_fixed');
  });

  it.each(['CYCLE', 'CYCLE_FORM'] as const)(
    'C-26b: enforces %s owner CHECK, lifecycle (ATTACHED -> REMOVED, no UPLOADED), and immutable cycle_id',
    async (target) => {
      const cycle1 = await insertCycle(2040 + (counter += 1));
      const cycle2 = await insertCycle(2040 + (counter += 1));

      // Insert without cycle_id -> 23514 (CHECK, not trigger)
      const missingOwnerErr = await insertAttachment({ target }).execute();
      expect(missingOwnerErr?.code).toBe(CHECK);
      expect(missingOwnerErr?.constraint).toBe('budget_attachments_target_owner_check');

      // Insert with cycle_id -> cannot transition AWAITING_UPLOAD -> UPLOADED (55000 budget_attachments_one_way)
      const { id, execute } = insertAttachment({ target, cycle_id: cycle1 });
      expect(await execute()).toBeNull();

      const uploadedErr = await sqlError(
        `UPDATE budget_attachments SET status = 'UPLOADED', final_object_key = $1 WHERE id = $2`,
        [`budget-documents/2026/12/cycle-u-${id}`, id],
      );
      expect(uploadedErr?.code).toBe(RESTRICT);
      expect(uploadedErr?.constraint).toBe('budget_attachments_one_way');

      // Changing cycle_id -> 55000 (budget_attachments_declared)
      const cycleChangeErr = await sqlError(`UPDATE budget_attachments SET cycle_id = $1 WHERE id = $2`, [cycle2, id]);
      expect(cycleChangeErr?.code).toBe(RESTRICT);
      expect(cycleChangeErr?.constraint).toBe('budget_attachments_declared');

      // Valid path: AWAITING_UPLOAD -> ATTACHED -> REMOVED
      expect(
        await sqlError(
          `UPDATE budget_attachments SET status = 'ATTACHED', final_object_key = $1, attached_at = NOW() WHERE id = $2`,
          [`budget-documents/2026/12/cycle-a-${id}`, id],
        ),
      ).toBeNull();

      expect(
        await sqlError(
          `UPDATE budget_attachments SET status = 'REMOVED', removed_at = NOW(), removed_by_employee_id = $1 WHERE id = $2`,
          [employeeId, id],
        ),
      ).toBeNull();
    },
  );

  it('C-26c: preserves existing PROPOSAL and VERSION CHECK constraints and trigger behavior', async () => {
    const p1 = await insertProposal('SUBMITTED');
    const p2 = await insertProposal('SUBMITTED');
    const pReturned = await insertProposal('RETURNED');
    const vDraft = await insertVersion('DRAFT');
    const vDraft2 = await insertVersion('DRAFT');
    const vSent = await insertVersion('SENT');

    // PROPOSAL path
    const propAtt = insertAttachment({ target: 'PROPOSAL' });
    expect(await propAtt.execute()).toBeNull();
    expect(
      await sqlError(`UPDATE budget_attachments SET status = 'UPLOADED', final_object_key = $1 WHERE id = $2`, [
        `budget-documents/2026/12/prop-${propAtt.id}`,
        propAtt.id,
      ]),
    ).toBeNull();
    expect(
      (
        await sqlError(
          `UPDATE budget_attachments SET status = 'ATTACHED', proposal_id = $1, attached_at = NOW() WHERE id = $2`,
          [pReturned.id, propAtt.id],
        )
      )?.constraint,
    ).toBe('budget_attachments_target_locked');
    expect(
      await sqlError(
        `UPDATE budget_attachments SET status = 'ATTACHED', proposal_id = $1, attached_at = NOW() WHERE id = $2`,
        [p1.id, propAtt.id],
      ),
    ).toBeNull();
    expect(
      (await sqlError(`UPDATE budget_attachments SET proposal_id = $1 WHERE id = $2`, [p2.id, propAtt.id]))?.constraint,
    ).toBe('budget_attachments_fixed');
    expect(
      (
        await sqlError(
          `UPDATE budget_attachments SET status = 'REMOVED', removed_at = NOW(), removed_by_employee_id = $1 WHERE id = $2`,
          [employeeId, propAtt.id],
        )
      )?.constraint,
    ).toBe('budget_attachments_one_way');

    // VERSION path
    expect((await insertAttachment({ target: 'VERSION' }).execute())?.code).toBe(CHECK);
    expect((await insertAttachment({ target: 'VERSION', version_id: vSent.id }).execute())?.constraint).toBe(
      'budget_attachments_target_locked',
    );

    const verAtt = insertAttachment({ target: 'VERSION', version_id: vDraft.id });
    expect(await verAtt.execute()).toBeNull();
    expect(
      (
        await sqlError(`UPDATE budget_attachments SET status = 'UPLOADED', final_object_key = $1 WHERE id = $2`, [
          `budget-documents/2026/12/ver-u-${verAtt.id}`,
          verAtt.id,
        ])
      )?.constraint,
    ).toBe('budget_attachments_one_way');
    expect(
      (await sqlError(`UPDATE budget_attachments SET version_id = $1 WHERE id = $2`, [vDraft2.id, verAtt.id]))
        ?.constraint,
    ).toBe('budget_attachments_declared');
    expect(
      await sqlError(
        `UPDATE budget_attachments SET status = 'ATTACHED', final_object_key = $1, attached_at = NOW() WHERE id = $2`,
        [`budget-documents/2026/12/ver-a-${verAtt.id}`, verAtt.id],
      ),
    ).toBeNull();
    expect(
      await sqlError(
        `UPDATE budget_attachments SET status = 'REMOVED', removed_at = NOW(), removed_by_employee_id = $1 WHERE id = $2`,
        [employeeId, verAtt.id],
      ),
    ).toBeNull();
  });
});
