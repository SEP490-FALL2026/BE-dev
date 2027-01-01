import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { ApiAccount } from '../../support/api-accounts';
import { ProvisioningHarness } from '../../support/provisioning-harness';
import { changeRoleTo } from '../../support/builders/account.builder';
import { intakeBodyOf } from '../../support/application-body';

const h = new ProvisioningHarness();

interface Summary {
  purchased: number | null;
  usableKeys: number;
  capacity: number;
  warning: string | null;
}
interface ImportData {
  imported: number;
  errors: { line: number; code: string }[];
  summary: Summary;
}
interface ListData {
  items: { id: string; subscriptionId: string | null; masked: string; status: string; importedAt: string }[];
  pagination: { page: number; pageSize: number; totalItems: number; totalPages: number };
  summary: Summary;
}

describe('the vault of license keys over HTTP (integration, real PostgreSQL)', () => {
  let head: ApiAccount;
  let superAdmin: ApiAccount;
  let batch = 0;

  /** Keys that no other test uses: a key is kept once in the whole vault, so each test names its own. */
  const keys = (count: number, tag = 'T'): string[] => {
    batch += 1;

    return Array.from(
      { length: count },
      (_, index) => `KEY-${tag}${batch}-${String(index + 1).padStart(4, '0')}-ABCDE-12345`,
    );
  };
  const importKeys = (lotId: string, list: string[], account: ApiAccount = h.it1) =>
    request(h.server()).post(`/api/v1/license-lots/${lotId}/keys`).set(h.as(account)).send({ keys: list });
  const listKeys = (query: string, account: ApiAccount = h.it1) =>
    request(h.server()).get(`/api/v1/license-keys?${query}`).set(h.as(account));
  const reveal = (id: string, account: ApiAccount = h.it1) =>
    request(h.server()).post(`/api/v1/license-keys/${id}/reveal`).set(h.as(account));
  const imported = async (lotId: string, list: string[]): Promise<ImportData> =>
    h.dataOf<ImportData>(await importKeys(lotId, list).expect(201));
  const listed = async (lotId: string, extra = ''): Promise<ListData> =>
    h.dataOf<ListData>(await listKeys(`licenseLotId=${lotId}&pageSize=100${extra}`).expect(200));
  const keyCount = async (lotId?: string): Promise<number> =>
    Number(
      (
        await h.ctx.sql.query<{ n: string }>(
          `SELECT count(*) AS n FROM license_keys WHERE $1::uuid IS NULL OR license_lot_id = $1`,
          [lotId ?? null],
        )
      ).rows[0].n,
    );
  const auditCount = async (action: string): Promise<number> =>
    Number(
      (await h.ctx.sql.query<{ n: string }>(`SELECT count(*) AS n FROM audit_events WHERE action = $1`, [action]))
        .rows[0].n,
    );
  const idOfLine = async (lotId: string, masked: string): Promise<string> =>
    (
      await h.ctx.sql.query<{ id: string }>(`SELECT id FROM license_keys WHERE license_lot_id = $1 AND masked = $2`, [
        lotId,
        masked,
      ])
    ).rows[0].id;

  beforeAll(async () => {
    await h.start();
    const designer = await h.jobTitle('Designer');
    const department = await h.department('P-DES');
    const headId = await h.member('P-DES', 'E-HEAD', designer);
    head = await h.account('E-HEAD', headId, 'EMPLOYEE');
    await changeRoleTo(h.ctx, h.admin, headId, 'MANAGER');
    await request(h.server())
      .post(`/api/v1/departments/${department.id}/head-assignments`)
      // The head of a department is named by the Super Admin (QĐ-87).
      .set({ Authorization: `Bearer ${h.admin}` })
      .send({ employeeId: headId, effectiveFrom: h.today() })
      .expect(200);
    superAdmin = { ...h.it1, accessToken: h.admin };
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('US-04-12 AC-1: keeps the 50 keys of a purchase of 50, in the store, with a capacity of 50 and no warning', async () => {
    const { lotId } = await h.openingLot(50);

    const result = await imported(lotId, keys(50));

    expect(result).toEqual({
      imported: 50,
      errors: [],
      // The summary of a lot also says how many licenses are free, how many keys are on an account, and how the plan binds its keys (W3-24).
      summary: {
        purchased: 50,
        usableKeys: 50,
        capacity: 50,
        warning: null,
        free: 50,
        occupied: 0,
        keyBinding: 'ACCOUNT',
      },
    });
    const page = await listed(lotId);
    expect(page.items).toHaveLength(50);
    expect(page.items.every((item) => item.status === 'IN_STORE')).toBe(true);
    expect(page.summary).toEqual(result.summary);
    expect(await auditCount('LICENSE_KEY.IMPORTED')).toBeGreaterThanOrEqual(1);
  });

  it('US-04-12 AC-1: reports a line of the wrong shape by its number and keeps the others', async () => {
    const { lotId } = await h.openingLot(50);
    const [first, second, third] = keys(3);

    const result = await imported(lotId, [first, 'short', second, 'has a space inside', '', third]);

    expect(result.imported).toBe(3);
    expect(result.errors).toEqual([
      { line: 2, code: 'INVALID_FORMAT' },
      { line: 4, code: 'INVALID_FORMAT' },
      { line: 5, code: 'INVALID_FORMAT' },
    ]);
    expect(await keyCount(lotId)).toBe(3);
  });

  it('US-04-12 AC-1: keeps a batch of the most keys it takes, each of a usual length, in one request', async () => {
    const { lotId } = await h.openingLot(200);

    const result = await imported(lotId, keys(200, 'BIG'));

    expect(result).toMatchObject({ imported: 200, errors: [] });
    expect(await keyCount(lotId)).toBe(200);
  }, 120000);

  it('US-04-12 AC-1: refuses an empty batch, more than 200 keys, a missing or malformed purchase, and a field it does not know', async () => {
    const { lotId } = await h.openingLot(5);
    const before = await keyCount();
    const post = (body: object, targetId = lotId) =>
      request(h.server()).post(`/api/v1/license-lots/${targetId}/keys`).set(h.as(h.it1)).send(body).expect(422);

    for (const body of [
      { keys: [] },
      { keys: Array.from({ length: 201 }, (_, index) => `K${index}`) },
      {},
      { keys: keys(1), extra: true },
      { keys: 'KEY-ONE' },
      { keys: [123] },
    ]) {
      expect(h.codeOf(await post(body))).toBe('VALIDATION_ERROR');
    }
    expect(h.codeOf(await post({ keys: keys(1) }, 'not-a-uuid'))).toBe('VALIDATION_ERROR');
    expect(await keyCount()).toBe(before);
  });

  it('US-04-12 AC-2: shows a key masked, and keeps it only as ciphertext with a fingerprint, never in the clear', async () => {
    const { lotId } = await h.openingLot(5);
    const [secret] = keys(1, 'SECRET');
    await imported(lotId, [secret]);

    const response = await listKeys(`licenseLotId=${lotId}`).expect(200);
    const row = (
      await h.ctx.sql.query<{ masked: string; ciphertext: Buffer; fingerprint: string; cipher_key_id: string }>(
        `SELECT masked, ciphertext, fingerprint, cipher_key_id FROM license_keys WHERE license_lot_id = $1`,
        [lotId],
      )
    ).rows[0];

    expect(h.dataOf<ListData>(response).items[0].masked).toBe(`••••${secret.slice(-4)}`);
    expect(JSON.stringify(response.body)).not.toContain(secret);
    expect(JSON.stringify(response.body)).not.toContain(row.fingerprint);
    // BR-MF1-09 (K4 key pool): a key also names the seat it is assigned to and whether it was withdrawn from the store, with why.
    expect(Object.keys(h.dataOf<ListData>(response).items[0]).sort()).toEqual([
      'activationsUsed',
      'assignmentId',
      'capReached',
      'id',
      'importedAt',
      'licenseLot',
      'masked',
      'maxActivations',
      'openActivations',
      'status',
      'subscriptionId',
      'updatedAt',
      'withdrawalReason',
      'withdrawnAt',
    ]);
    expect(row.ciphertext.includes(Buffer.from(secret))).toBe(false);
    expect(row.ciphertext.length).toBeGreaterThan(28 + secret.length - 1);
    expect(row.cipher_key_id).toBe('test');
    const everything = (await h.ctx.sql.query(`SELECT to_jsonb(k)::text AS text FROM license_keys k`)).rows
      .map((r: { text: string }) => r.text)
      .join('');
    expect(everything).not.toContain(secret);
  });

  it('US-04-12 AC-2: leaves no key, fingerprint or secret in the audit trail of an import', async () => {
    const { lotId } = await h.openingLot(5);
    const [secret] = keys(1, 'AUD');
    await imported(lotId, [secret, 'short', secret]);

    // The keys belong to the lot born from the purchase (the lot has its id), and the import is audited on the lot (W3-24).
    const events = await h.auditOf('LicenseLot', lotId);
    const event = events.find((e) => e.action === 'LICENSE_KEY.IMPORTED');

    expect(event?.after).toEqual({
      licenseLotId: lotId,
      imported: 1,
      rejected: 2,
      maxActivations: 1,
      initialActivationsUsed: 0,
    });
    expect(JSON.stringify(events)).not.toContain(secret);
  });

  it('US-04-12 AC-3: gives the key in full to the IT Admin, with a trace of the viewer and the key each time, and no cache', async () => {
    const { lotId } = await h.openingLot(5);
    const [secret] = keys(1, 'REV');
    await imported(lotId, [`  ${secret}  `]);
    const id = await idOfLine(lotId, `••••${secret.slice(-4)}`);

    const first = await reveal(id).expect(200);
    const second = await reveal(id, await h.account('E-IT2', await h.person('E-IT2'), 'IT_ADMIN')).expect(200);

    expect(h.dataOf<{ id: string; value: string }>(first)).toEqual({ id, value: secret });
    expect(first.headers['cache-control']).toBe('no-store');
    expect(second.headers['cache-control']).toBe('no-store');
    const events = (await h.auditOf('LicenseKey', id)).filter((e) => e.action === 'LICENSE_KEY.REVEALED');
    expect(events).toHaveLength(2);
    expect(events[0].after).toEqual({ licenseKeyId: id, subscriptionId: lotId, assignmentId: null });
    expect(events[0].actor_roles).toEqual(['IT_ADMIN']);
    expect(JSON.stringify(events)).not.toContain(secret);
    const actors = (
      await h.ctx.sql.query<{ actor_app_user_id: string }>(
        `SELECT actor_app_user_id FROM audit_events WHERE action = 'LICENSE_KEY.REVEALED' AND resource_id = $1
          ORDER BY occurred_at, id`,
        [id],
      )
    ).rows.map((r) => r.actor_app_user_id);
    expect(new Set(actors).size).toBe(2);
  });

  it('US-04-12 AC-3: a key that does not exist is not found, and an id that is not an id is refused', async () => {
    expect(h.codeOf(await reveal(randomUUID()).expect(404))).toBe('LICENSE_KEY.NOT_FOUND');
    expect(h.codeOf(await reveal('not-a-uuid').expect(422))).toBe('VALIDATION_ERROR');
  });

  it('US-04-12 AC-3: a key that cannot be opened is a server error that names nothing, and leaves no trace of a reveal', async () => {
    const { lotId } = await h.openingLot(5);
    const [secret] = keys(1, 'BAD');
    await imported(lotId, [secret]);
    const id = await idOfLine(lotId, `••••${secret.slice(-4)}`);
    await h.ctx.sql.query(`UPDATE license_keys SET ciphertext = $2 WHERE id = $1`, [id, Buffer.alloc(40, 7)]);
    const before = await auditCount('LICENSE_KEY.REVEALED');
    const written: string[] = [];
    const stdout = jest.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
      written.push(String(chunk));

      return true;
    });
    const stderr = jest.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
      written.push(String(chunk));

      return true;
    });

    try {
      const response = await reveal(id).expect(500);

      expect(JSON.stringify(response.body)).not.toContain(secret);
    } finally {
      stdout.mockRestore();
      stderr.mockRestore();
    }

    expect(written.join('')).not.toContain(secret);
    expect(await auditCount('LICENSE_KEY.REVEALED')).toBe(before);
  });

  it('US-04-12 AC-4, AC-11: refuses every route to Finance, the department head, an employee and the Super Admin, and the vault does not change', async () => {
    const { lotId } = await h.openingLot(5);
    const [secret] = keys(1, 'ROLE');
    await imported(lotId, [secret]);
    const id = await idOfLine(lotId, `••••${secret.slice(-4)}`);
    const [stranger] = keys(1, 'ROLE2');
    const keysBefore = await keyCount();
    const revealsBefore = await auditCount('LICENSE_KEY.REVEALED');
    const importsBefore = await auditCount('LICENSE_KEY.IMPORTED');

    for (const account of [h.finance, head, h.employee, superAdmin]) {
      const responses = [
        await reveal(id, account).expect(403),
        await listKeys(`licenseLotId=${lotId}`, account).expect(403),
        await importKeys(lotId, [stranger], account).expect(403),
      ];
      for (const response of responses) {
        expect(h.codeOf(response)).toBe('AUTHORIZATION.FORBIDDEN');
        expect(JSON.stringify(response.body)).not.toContain(secret);
      }
    }
    expect(await keyCount()).toBe(keysBefore);
    expect(await auditCount('LICENSE_KEY.REVEALED')).toBe(revealsBefore);
    expect(await auditCount('LICENSE_KEY.IMPORTED')).toBe(importsBefore);
    await request(h.server()).post(`/api/v1/license-keys/${id}/reveal`).expect(401);
    await request(h.server()).get(`/api/v1/license-keys?licenseLotId=${lotId}`).expect(401);
  });

  it('US-04-12 AC-9: reports a key repeated in the batch on its later line, and one already in the vault, and keeps one copy', async () => {
    const { lotId } = await h.openingLot(10);
    const [one, two, three] = keys(3, 'DUP');
    await imported(lotId, [one]);

    const result = await imported(lotId, [two, `  ${two}  `, one, three, two]);

    expect(result.imported).toBe(2);
    expect(result.errors).toEqual([
      { line: 2, code: 'DUPLICATE_IN_BATCH' },
      { line: 3, code: 'ALREADY_IN_STORE' },
      { line: 5, code: 'DUPLICATE_IN_BATCH' },
    ]);
    expect(await keyCount(lotId)).toBe(3);
    expect(JSON.stringify(result)).not.toContain(one);
  });

  it('US-04-12 AC-9: a key is one key for the whole vault, whichever purchase it was imported for, and a key that differs in case is another', async () => {
    const { lotId: first } = await h.openingLot(10);
    const { lotId: second } = await h.openingLot(10);
    const [one] = keys(1, 'ORG');
    await imported(first, [one]);

    const result = await imported(second, [one, one.toLowerCase()]);

    expect(result.imported).toBe(1);
    expect(result.errors).toEqual([{ line: 1, code: 'ALREADY_IN_STORE' }]);
    expect(await keyCount(second)).toBe(1);
  });

  it('US-04-12 AC-9: two batches that add the same keys at the same time keep each key once, and every line of the loser is reported', async () => {
    const { lotId } = await h.openingLot(50);
    const list = keys(20, 'RACE');

    const [a, b] = await Promise.all([importKeys(lotId, list), importKeys(lotId, [...list].reverse())]);
    expect([a.status, b.status]).toEqual([201, 201]);
    const results = [h.dataOf<ImportData>(a), h.dataOf<ImportData>(b)];

    expect(results[0].imported + results[1].imported).toBe(20);
    expect(results[0].errors.length + results[1].errors.length).toBe(20);
    expect(results.flatMap((r) => r.errors).every((error) => error.code === 'ALREADY_IN_STORE')).toBe(true);
    expect(await keyCount(lotId)).toBe(20);
  }, 60000);

  it('US-04-12 AC-10: refuses a purchase of another kind of plan and keeps nothing, and keeps the keys of a K4 lot', async () => {
    const k2 = await h.subscription(5, 'K2');
    const k1 = await h.subscription(5, 'K1');
    const before = await keyCount();
    const [one] = keys(1, 'PLAN');

    // Only a K4 plan has lots, and keys go to a lot: the subscription of seats or of an account is no lot (W3-24).
    for (const lotId of [k2, k1]) {
      const response = await importKeys(lotId, [one]).expect(404);
      expect(h.codeOf(response)).toBe('LICENSE_LOT.NOT_FOUND');
    }
    expect(await keyCount()).toBe(before);

    const application = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/applications')
        .set(h.as(h.it1))
        .send(
          intakeBodyOf({
            name: h.unique('Office'),
            kind: 'LICENSED',
            vendorName: h.unique('Vendor'),
            dataSensitivity: 'LOW',
            communication: { personToPersonMessaging: false, callsOrMeetings: false, mailbox: false },
          }),
        )
        .expect(201),
    );
    const planId = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/plans')
        .set(h.as(h.it1))
        .send({
          applicationId: application.id,
          name: h.unique('Plan'),
          provisioningType: 'K4',
          controlLevel: 'FULL',
        })
        .expect(201),
    ).id;
    // What is bought once is a lot (W3-24): the keys go to the lot, and the subscription route no longer takes a perpetual purchase.
    const lot = h.dataOf<{ id: string }>(
      await request(h.server())
        .post('/api/v1/license-lots')
        .set(h.as(h.it1))
        .send({
          planId,
          purchasedOn: '2026-01-05',
          licenseCount: 3,
          unitPrice: { amount: '5000000', currency: 'VND' },
          purpose: 'REPLACEMENT',
        })
        .expect(201),
    );
    const stored = await request(h.server())
      .post(`/api/v1/license-lots/${lot.id}/keys`)
      .set(h.as(h.it1))
      .send({ keys: keys(3, 'PERP') })
      .expect(201);
    expect(h.dataOf<ImportData>(stored)).toMatchObject({
      imported: 3,
      summary: { purchased: 3, usableKeys: 3, capacity: 3, warning: null },
    });
  });

  it('F23, US-04-01 AC-9: refuses to enter a key for a purchase whose application is retired: 422 LICENSE_KEY.APPLICATION_RETIRED, nothing is kept', async () => {
    const { lotId } = await h.openingLot(5);
    await imported(lotId, keys(2, 'LIVE'));
    await h.ctx.sql.query(
      `UPDATE applications SET catalog_status = 'RETIRED', retired_at = now()
        WHERE id = (SELECT p.application_id FROM plans p JOIN license_lots l ON l.plan_id = p.id WHERE l.id = $1)`,
      [lotId],
    );
    const before = await keyCount();

    const refused = await importKeys(lotId, keys(3, 'GONE')).expect(422);

    expect(h.codeOf(refused)).toBe('LICENSE_KEY.APPLICATION_RETIRED');
    expect(await keyCount()).toBe(before);
  });

  it('US-04-12 AC-10: a purchase that does not exist is not found, for an import and for a list', async () => {
    const missing = randomUUID();
    const before = await keyCount();

    expect(h.codeOf(await importKeys(missing, keys(1, 'NF')).expect(404))).toBe('LICENSE_LOT.NOT_FOUND');
    expect(h.codeOf(await listKeys(`licenseLotId=${missing}`).expect(404))).toBe('SUBSCRIPTION.NOT_FOUND');
    expect(await keyCount()).toBe(before);
  });

  it('US-04-12 AC-12: the capacity is the smaller of the seats bought and the keys, with a warning when they differ', async () => {
    const { lotId } = await h.openingLot(50);

    expect((await imported(lotId, keys(48, 'CAP'))).summary).toEqual({
      purchased: 50,
      usableKeys: 48,
      capacity: 48,
      warning: 'KEY_COUNT_DIFFERS',
      free: 48,
      occupied: 0,
      keyBinding: 'ACCOUNT',
    });
    // A lot holds no more keys than its licenses (W3-24): the four keys that would make 52 of 50 are refused whole, and the summary stays.
    const over = await importKeys(lotId, keys(4, 'CAP')).expect(422);
    expect(h.codeOf(over)).toBe('LICENSE_LOT.KEYS_EXCEED_LICENSES');
    expect((await listed(lotId)).summary).toEqual({
      purchased: 50,
      usableKeys: 48,
      capacity: 48,
      warning: 'KEY_COUNT_DIFFERS',
      free: 48,
      occupied: 0,
      keyBinding: 'ACCOUNT',
    });
  });

  // Rewritten for BR-MF1-09 / QĐ-103v (Q-10 B): a key withdrawn from the store replaces the retired one; the assigned keys are counted
  // in k4-key-pool-return.integration-spec.ts, where a seat holds them.
  it('US-04-12 AC-12: a key withdrawn from the store is not counted, and stays IN_STORE in the list', async () => {
    const { lotId } = await h.openingLot(50);
    await imported(lotId, keys(50, 'RET'));
    await h.ctx.sql.query(
      `UPDATE license_keys SET withdrawn_at = now(), withdrawal_reason = 'Broken'
        WHERE id IN (SELECT id FROM license_keys WHERE license_lot_id = $1 ORDER BY id LIMIT 2)`,
      [lotId],
    );

    const page = await listed(lotId);

    expect(page.summary).toEqual({
      purchased: 50,
      usableKeys: 48,
      capacity: 48,
      warning: 'KEY_COUNT_DIFFERS',
      free: 48,
      occupied: 0,
      keyBinding: 'ACCOUNT',
    });
    expect((await listed(lotId, '&withdrawn=true')).items).toHaveLength(2);
    expect((await listed(lotId, '&withdrawn=false')).items).toHaveLength(48);
    expect((await listed(lotId, '&status=IN_STORE')).items).toHaveLength(50);
    expect(h.codeOf(await listKeys(`licenseLotId=${lotId}&status=RETIRED`).expect(422))).toBe('VALIDATION_ERROR');
  });

  it('US-04-12 AC-12: a lot always knows the licenses bought (at least one) and holds no more keys than that, so the capacity is never 0 for want of the number', async () => {
    // The database holds a lot to at least one license (`license_lots_license_count_check`), so a purchase with no number is no lot: QUANTITY_UNKNOWN cannot arise (W3-24).
    const { lotId } = await h.openingLot(1);

    const over = await importKeys(lotId, keys(5, 'UNK')).expect(422);
    expect(h.codeOf(over)).toBe('LICENSE_LOT.KEYS_EXCEED_LICENSES');

    const result = await imported(lotId, keys(1, 'UNK'));

    expect(result.imported).toBe(1);
    expect(result.summary).toMatchObject({ purchased: 1, usableKeys: 1, capacity: 1, warning: null });
  });

  it('lists the keys of a purchase page by page, the oldest first, and refuses a page that is not a page', async () => {
    const { lotId } = await h.openingLot(10);
    await imported(lotId, keys(7, 'PAGE'));

    const first = h.dataOf<ListData>(await listKeys(`licenseLotId=${lotId}&pageSize=3`).expect(200));
    const last = h.dataOf<ListData>(await listKeys(`licenseLotId=${lotId}&pageSize=3&page=3`).expect(200));

    expect(first.items).toHaveLength(3);
    expect(first.pagination).toEqual({ page: 1, pageSize: 3, totalItems: 7, totalPages: 3 });
    expect(last.items).toHaveLength(1);
    const everyId = new Set([
      ...first.items.map((i) => i.id),
      ...h.dataOf<ListData>(await listKeys(`licenseLotId=${lotId}&pageSize=3&page=2`)).items.map((i) => i.id),
      ...last.items.map((i) => i.id),
    ]);
    expect(everyId.size).toBe(7);
    for (const query of ['pageSize=0', 'pageSize=101', 'page=0', 'status=LOST', 'unknown=1']) {
      expect(h.codeOf(await listKeys(`licenseLotId=${lotId}&${query}`).expect(422))).toBe('VALIDATION_ERROR');
    }
    expect(h.codeOf(await listKeys('').expect(422))).toBe('VALIDATION_ERROR');
  });

  it('VD-N3d: importing a license key formatted as an uppercase UUID preserves exact uppercase case on reveal', async () => {
    const { lotId } = await h.openingLot(5);
    const uppercaseUuidKey = 'ABCDEF01-2345-4678-9ABC-DEF012345678';
    const result = await imported(lotId, [uppercaseUuidKey]);

    expect(result.imported).toBe(1);
    const id = await idOfLine(lotId, `••••${uppercaseUuidKey.slice(-4)}`);
    const revealed = await reveal(id).expect(200);
    expect(h.dataOf<{ id: string; value: string }>(revealed)).toEqual({ id, value: uppercaseUuidKey });
  });
});
