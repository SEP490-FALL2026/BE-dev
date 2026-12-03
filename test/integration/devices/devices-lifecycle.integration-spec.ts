import { Client } from 'pg';
import request from 'supertest';
import { insertPendingEvidence } from '../../support/evidence-file';
import { DevicesHarness, type DeviceWire } from '../../support/devices-harness';
import { createDepartment, enterEmployee } from '../../support/builders/organization.builder';

const h = new DevicesHarness();

describe('device lifecycle: handover, holder change, and return to stock (integration, real PostgreSQL)', () => {
  let dept2Id: string;
  let dept2Code: string;
  let seq = 0;
  const sql = (): Client => h.ctx.sql;

  const placedInSeed = async (tag: string): Promise<string> => h.person(`E-LC${(seq += 1)}${tag}`);

  const createItInDept = async (departmentCode: string, tag: string) => {
    seq += 1;
    const code = `E-ITLC${seq}${tag}`;
    const { id: employeeId } = await enterEmployee(h.ctx, h.admin, {
      employeeCode: code,
      fullName: `IT ${code}`,
      workEmail: `${code.toLowerCase()}@acme.vn`,
      employmentType: 'STAFF',
      hireDate: '2025-01-01',
      departmentCode,
      jobTitle: 'IT Admin',
    });
    const account = await h.account(code, employeeId, 'IT_ADMIN');
    return { employeeId, account };
  };

  beforeAll(async () => {
    await h.start();
    const d2 = await createDepartment(h.ctx, h.admin, { code: 'LC-D2', name: 'Lifecycle Dept 2' });
    dept2Id = d2.id;
    dept2Code = d2.code;
  }, 300_000);

  afterAll(async () => {
    await h.stop();
  });

  it.each([
    ['retirements', { reason: 'End of service' }],
    ['condition-changes', { condition: 'BROKEN', note: 'Screen broken' }],
    ['voids', { reason: 'Duplicate register entry' }],
  ])('requires device evidence for %s', async (operation, body) => {
    const machine = h.dataOf<DeviceWire>(
      await h.createDevice({ deviceType: 'LAP', hostname: `LC-PROOF-${operation}`, os: 'Windows 11' }).expect(201),
    );
    const response = await request(h.server())
      .post(`/api/v1/devices/${machine.id}/${operation}`)
      .set(h.as(h.it1))
      .send({ ...body, evidenceDocumentIds: [] })
      .expect(422);

    expect(h.codeOf(response)).toBe('EVIDENCE_FILE_REQUIRED');
    expect(h.detailsOf(response)).toMatchObject({
      field: 'evidenceDocumentIds',
      purpose: 'DEVICE_EVIDENCE',
      maxFiles: 3,
    });
  });

  it('W2-06 (a)-(e): assigns from stock without tick, requires softwareRemoval on transfer, blocks NOT_USABLE & AWAITING_RETURN', async () => {
    const [an, binh, chi] = [await placedInSeed('AN'), await placedInSeed('BI'), await placedInSeed('CH')];

    // (e) In-stock device handed over to Chi without softwareRemoval -> 201.
    const inStock = h.dataOf<DeviceWire>(
      await h.createDevice({ deviceType: 'LAP', hostname: 'LC-STOCK', os: 'Windows 11' }).expect(201),
    );
    const assignedChi = h.dataOf<DeviceWire>(
      await h.changeHolderRaw(inStock.id, { holderEmployeeId: chi, collectorInstalled: false }).expect(201),
    );
    expect(assignedChi).toMatchObject({ custody: 'ASSIGNED', state: 'NO_COLLECTOR', holder: { id: chi } });

    // (b) Reassigning ASSIGNED device without softwareRemoval -> 422 DEVICE.SOFTWARE_REMOVAL_REQUIRED; history unchanged.
    const missingRemoval = await h
      .changeHolderRaw(inStock.id, { holderEmployeeId: an, collectorInstalled: true })
      .expect(422);
    expect(h.codeOf(missingRemoval)).toBe('DEVICE.SOFTWARE_REMOVAL_REQUIRED');
    const missingEvidence = await h
      .changeHolderRaw(inStock.id, {
        holderEmployeeId: an,
        collectorInstalled: true,
        softwareRemoval: { outcome: 'NOT_REMOVABLE', note: '   ' },
        evidenceDocumentIds: [],
      })
      .expect(422);
    expect(h.codeOf(missingEvidence)).toBe('EVIDENCE_FILE_REQUIRED');
    expect(h.detailsOf(missingEvidence)).toMatchObject({ purpose: 'DEVICE_EVIDENCE' });

    // (a) Handover An -> Binh with REMOVED -> old reg ended HOLDER_CHANGED + REMOVED, new reg collectorInstalled.
    const first = await h.registered(an);
    const transferred = h.dataOf<DeviceWire>(
      await h
        .changeHolder(first.id, binh, {
          collectorInstalled: true,
          softwareRemoval: { outcome: 'REMOVED' },
        })
        .expect(201),
    );
    expect(transferred.holder?.id).toBe(binh);
    const oldReg = (
      await sql().query<{ end_cause: string; software_removal: string }>(
        `SELECT end_cause, software_removal FROM device_registrations WHERE device_id = $1 AND ended_at IS NOT NULL`,
        [first.id],
      )
    ).rows[0];
    expect(oldReg).toEqual({ end_cause: 'HOLDER_CHANGED', software_removal: 'REMOVED' });

    // (c) Broken device cannot be assigned -> 409 DEVICE.NOT_USABLE.
    const broken = h.dataOf<DeviceWire>(
      await h.createDevice({ deviceType: 'PC', hostname: 'LC-BRK', os: 'Linux' }).expect(201),
    );
    await sql().query(`UPDATE managed_devices SET condition = 'BROKEN' WHERE id = $1`, [broken.id]);
    const brokenRes = await h
      .changeHolderRaw(broken.id, { holderEmployeeId: an, collectorInstalled: false })
      .expect(409);
    expect(h.codeOf(brokenRes)).toBe('DEVICE.NOT_USABLE');

    // (d) Device with OPEN return task -> 409 DEVICE.AWAITING_RETURN.
    const awaiting = await h.registered(an);
    await sql().query(
      `INSERT INTO device_return_tasks (id, organization_id, device_id, registration_id, employee_id, offboarding_case_id, department_id, due_on)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, gen_random_uuid(), $5, $6)`,
      [h.seed.organizationId, awaiting.id, awaiting.registrationId, an, h.seed.departmentId, h.today()],
    );
    const awaitingRes = await h
      .changeHolderRaw(awaiting.id, {
        holderEmployeeId: binh,
        collectorInstalled: true,
        softwareRemoval: { outcome: 'REMOVED' },
      })
      .expect(409);
    expect(h.codeOf(awaitingRes)).toBe('DEVICE.AWAITING_RETURN');
  });

  it('W2-08 (a)-(c): returns the device to stock and rejects a missing file or an in-stock machine', async () => {
    const an = await placedInSeed('RET-AN');
    const machine = await h.registered(an);

    // A software-removal outcome still needs a file.
    const noFile = await h
      .returnDevice(machine.id, {
        condition: 'USABLE',
        softwareRemoval: { outcome: 'NOT_REMOVABLE' },
        evidenceDocumentIds: [],
      })
      .expect(422);
    expect(h.codeOf(noFile)).toBe('EVIDENCE_FILE_REQUIRED');
    expect(h.detailsOf(noFile)).toMatchObject({ purpose: 'DEVICE_EVIDENCE' });

    // (a) Return to stock -> registration RETURNED + REMOVED, custody = IN_STOCK, condition updated.
    const returned = h.dataOf<DeviceWire>(
      await h
        .returnDevice(machine.id, {
          condition: 'IN_REPAIR',
          conditionNote: 'Keyboard check',
          softwareRemoval: { outcome: 'REMOVED' },
        })
        .expect(201),
    );
    expect(returned).toMatchObject({
      custody: 'IN_STOCK',
      condition: 'IN_REPAIR',
      conditionNote: 'Keyboard check',
      holder: null,
      registrationId: null,
    });

    // (c) Returning an IN_STOCK machine -> 409 DEVICE.NOT_HELD.
    const notHeld = await h
      .returnDevice(machine.id, {
        condition: 'USABLE',
        softwareRemoval: { outcome: 'REMOVED' },
      })
      .expect(409);
    expect(h.codeOf(notHeld)).toBe('DEVICE.NOT_HELD');
  });

  it('H17, QĐ-118i: judges a change of holder and a return-to-stock on the department of the person who holds the machine, auditing bySubstitute', async () => {
    const itDept2 = await createItInDept(dept2Code, 'D2');
    await sql().query(`UPDATE departments SET it_admin_employee_id = $2 WHERE id = $1`, [dept2Id, itDept2.employeeId]);

    const anSeed = await placedInSeed('H17A');
    const { id: targetDept2 } = await enterEmployee(h.ctx, h.admin, {
      employeeCode: 'E-H17D2',
      fullName: 'Dept2 Holder',
      workEmail: 'h17d2@acme.vn',
      employmentType: 'STAFF',
      hireDate: '2025-01-01',
      departmentCode: dept2Code,
      jobTitle: 'Developer',
    });

    const machine = await h.registered(anSeed);

    // QĐ-118i: the department of the person who holds the machine governs, not the one of the receiver. itDept2 covers only dept2, the
    // receiver, so it cannot take the machine from the person of the seed department.
    expect(h.codeOf(await h.changeHolder(machine.id, targetDept2, {}, itDept2.account).expect(403))).toBe(
      'DEVICE.NOT_IN_CHARGE',
    );

    // Return-to-stock by non-acting IT -> 403 DEVICE.NOT_IN_CHARGE.
    expect(
      h.codeOf(
        await h
          .returnDevice(machine.id, { condition: 'USABLE', softwareRemoval: { outcome: 'REMOVED' } }, itDept2.account)
          .expect(403),
      ),
    ).toBe('DEVICE.NOT_IN_CHARGE');

    // h.it1 covers the seed department of the holder: it changes the holder to a person of dept2, with no appointment.
    const moved = h.dataOf<DeviceWire>(await h.changeHolder(machine.id, targetDept2, {}, h.it1).expect(201));
    expect(moved.holder?.id).toBe(targetDept2);
    const holderChangedAudit = async () =>
      (
        await sql().query<{ after: { bySubstitute?: boolean } }>(
          `SELECT after FROM audit_events WHERE resource_id = $1 AND action = 'DEVICE.HOLDER_CHANGED' ORDER BY occurred_at DESC LIMIT 1`,
          [machine.id],
        )
      ).rows[0]?.after;
    expect((await holderChangedAudit())?.bySubstitute).not.toBe(true);

    // The holder is now of dept2: h.it1 no longer covers the department that governs, until appointed on it.
    expect(h.codeOf(await h.changeHolder(machine.id, anSeed, {}, h.it1).expect(403))).toBe('DEVICE.NOT_IN_CHARGE');
    await sql().query(
      `INSERT INTO department_it_substitutes (id, organization_id, department_id, substitute_employee_id, replaced_employee_id, reason, appointed_at, appointed_by_app_user_id)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, 'Cross-dept cover', now(), $5)`,
      [h.seed.organizationId, dept2Id, h.it1.employeeId, itDept2.employeeId, h.it1.appUserId],
    );
    const back = h.dataOf<DeviceWire>(await h.changeHolder(machine.id, anSeed, {}, h.it1).expect(201));
    expect(back.holder?.id).toBe(anSeed);
    expect((await holderChangedAudit())?.bySubstitute).toBe(true);
  });

  it('lets IT in another department read the evidence once a return puts the machine back in stock', async () => {
    const otherIt = await createItInDept(dept2Code, 'EV');
    const machine = await h.registered(await placedInSeed('RETURN-EV'));
    const listFiles = (account: typeof h.it1) =>
      request(h.server())
        .get('/api/v1/evidence-files')
        .query({ ownerKind: 'MANAGED_DEVICE', ownerId: machine.id })
        .set(h.as(account));
    await listFiles(otherIt.account).expect(404);

    const options = { organizationId: h.seed.organizationId, appUserId: h.it1.appUserId };
    const wrong = await insertPendingEvidence(h.ctx.sql, { ...options, purpose: 'RENEWAL_EVIDENCE' });
    const body = { condition: 'USABLE', softwareRemoval: { outcome: 'NOT_REMOVABLE' } };
    const refused = await h.returnDevice(machine.id, { ...body, evidenceDocumentIds: [wrong] }).expect(422);
    expect(h.codeOf(refused)).toBe('EVIDENCE_FILE_INVALID');
    expect(h.detailsOf(refused)).toEqual({ problem: 'PURPOSE_MISMATCH' });

    const fileId = await insertPendingEvidence(h.ctx.sql, { ...options, purpose: 'DEVICE_EVIDENCE' });
    const after = h.dataOf<DeviceWire>(
      await h.returnDevice(machine.id, { ...body, evidenceDocumentIds: [fileId] }).expect(201),
    );
    expect(after).toMatchObject({ custody: 'IN_STOCK', holder: null });
    for (const account of [h.it1, otherIt.account]) {
      const response = await listFiles(account).expect(200);
      expect(h.dataOf<{ items: Array<{ id: string }> }>(response).items).toMatchObject([{ id: fileId }]);
    }
  });

  it('W2-09 (a)-(b) & H17: updates condition preserving holder, enforces condition unchanged, and guards retirement', async () => {
    const itDept2 = await createItInDept(dept2Code, 'COND2');
    await sql().query(`UPDATE departments SET it_admin_employee_id = $2 WHERE id = $1`, [dept2Id, itDept2.employeeId]);
    const binh = await placedInSeed('BINH-COND');
    const machine = await h.registered(binh);

    // W2-09 (a): IN_REPAIR preserves holder & unchanged condition is 409 DEVICE.CONDITION_UNCHANGED.
    const inRepair = h.dataOf<DeviceWire>(
      await h.changeCondition(machine.id, { condition: 'IN_REPAIR', note: 'Cooling fan' }, h.it1).expect(201),
    );
    expect(inRepair).toMatchObject({
      condition: 'IN_REPAIR',
      conditionNote: 'Cooling fan',
      custody: 'ASSIGNED',
      holder: { id: binh },
    });
    expect(h.codeOf(await h.changeCondition(machine.id, { condition: 'IN_REPAIR' }, h.it1).expect(409))).toBe(
      'DEVICE.CONDITION_UNCHANGED',
    );

    // H17: another IT Admin cannot change condition or retire an ASSIGNED device.
    expect(h.codeOf(await h.changeCondition(machine.id, { condition: 'USABLE' }, itDept2.account).expect(403))).toBe(
      'DEVICE.NOT_IN_CHARGE',
    );
    expect(h.codeOf(await h.retire(machine.id, 'Not my dept', itDept2.account).expect(403))).toBe(
      'DEVICE.NOT_IN_CHARGE',
    );

    // W2-09 (b): back to USABLE succeeds for acting IT Admin, and retiring succeeds for acting IT Admin.
    const usable = h.dataOf<DeviceWire>(
      await h.changeCondition(machine.id, { condition: 'USABLE' }, h.it1).expect(201),
    );
    expect(usable).toMatchObject({ condition: 'USABLE', conditionNote: null, holder: { id: binh } });

    const retired = h.dataOf<DeviceWire>(await h.retire(machine.id, 'End of service', h.it1).expect(201));
    expect(retired).toMatchObject({ custody: 'RETIRED', holder: null });
  });
});
