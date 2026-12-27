import { Client } from 'pg';
import { AiUsageAccountRepo } from '../../../src/modules/usage/ai-usage/ai-usage-account.repo';
import { CollectorUsageListeners } from '../../../src/modules/usage/public/usage.extension-points';
import { ApiAccount } from '../../support/api-accounts';
import { DevicesHarness, type NoticeWire } from '../../support/devices-harness';

const h = new DevicesHarness();
const REF_R = '0000000000000000000000000000000000000000000000000000000000000001';
const REF_S = '0000000000000000000000000000000000000000000000000000000000000002';

interface ResultWire {
  date: string;
  outcome: 'ACCEPTED' | 'UNCHANGED' | 'REJECTED';
  reasonCode: string | null;
}

interface DayRow {
  coverage: string;
  responses: number;
  attributed_responses: number;
  total_tokens: string;
  content_hash: string;
  generated_at: Date;
  received_at: Date;
}

interface AccountRow {
  account_ref: string;
  email: string | null;
  email_conflicted: boolean;
  responses: number;
  total_tokens: string;
  received_at: Date;
}

describe('AI usage account breakdown order-independent merge and persistence (integration, real PostgreSQL)', () => {
  let notice: NoticeWire;
  let apps: Record<string, string>;
  let counter = 0;

  const sql = (): Client => h.ctx.sql;
  const daysAgo = (days: number): string =>
    new Date(Date.parse(`${h.today()}T00:00:00.000Z`) - days * 86_400_000).toISOString().slice(0, 10);
  const resultsOf = (response: { body: unknown }): ResultWire[] =>
    (response.body as { data: { results: ResultWire[] } }).data.results;
  const holder = async (): Promise<ApiAccount> => {
    counter += 1;
    return h.account(`E-ACM${counter}`, await h.person(`E-ACM${counter}`), 'EMPLOYEE');
  };

  const dayOf = async (registrationId: string, date: string, tool = 'CODEX'): Promise<DayRow | undefined> =>
    (
      await sql().query<DayRow>(
        `SELECT coverage::text, responses, attributed_responses, total_tokens::text, content_hash, generated_at, received_at
           FROM ai_usage_days WHERE registration_id = $1 AND tool = $2::"AiToolKey" AND usage_date = $3::date`,
        [registrationId, tool, date],
      )
    ).rows[0];

  const accountsOf = async (registrationId: string, date: string, tool = 'CODEX'): Promise<AccountRow[]> =>
    (
      await sql().query<AccountRow>(
        `SELECT account_ref, email, email_conflicted, responses, total_tokens::text, received_at
           FROM ai_usage_account_days
          WHERE registration_id = $1 AND tool = $2::"AiToolKey" AND usage_date = $3::date
          ORDER BY account_ref`,
        [registrationId, tool, date],
      )
    ).rows;

  const setupMachine = async () => {
    const person = await holder();
    const { device, token, credentialId } = await h.collected(person, notice);
    const registrationId = device.registrationId as string;
    await sql().query(`UPDATE device_registrations SET acknowledged_from = now() - interval '25 days' WHERE id = $1`, [
      registrationId,
    ]);
    const acceptFromAt = await h.sessionAcceptFromAt(token);
    return { person, device, registrationId, token, credentialId, acceptFromAt };
  };

  beforeAll(async () => {
    await h.start();
    notice = await h.published({ includesAccountIdentity: true, requiresReacknowledgement: true });
    apps = await h.allowlisted(['CLAUDE_CODE', 'CODEX']);
    await sql().query(`ALTER TABLE collector_allowlist_versions DISABLE TRIGGER USER`);
    try {
      await sql().query(`UPDATE collector_allowlist_versions SET published_at = now() - interval '30 days'`);
    } finally {
      await sql().query(`ALTER TABLE collector_allowlist_versions ENABLE TRIGGER USER`);
    }
  }, 300000);

  afterAll(async () => {
    await h.stop();
  });

  it('VD-7: null email followed by concrete email stores the email as ACCEPTED and advances received_at; subsequent null is UNCHANGED and preserves email', async () => {
    const { registrationId, token, acceptFromAt } = await setupMachine();
    const day = daysAgo(2);
    const t0 = new Date(Date.now() - 20_000);

    const first = await h
      .sendUsage(token, {
        generatedAt: t0.toISOString(),
        acceptFromAt,
        days: [
          {
            date: day,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 200,
                accounts: [{ ref: REF_R, email: null, responses: 5, totalTokens: 200 }],
              },
            ],
          },
        ],
      })
      .expect(200);
    expect(resultsOf(first)).toEqual([{ date: day, outcome: 'ACCEPTED', reasonCode: null }]);
    const [beforeAcc] = await accountsOf(registrationId, day);
    expect(beforeAcc).toMatchObject({ account_ref: REF_R, email: null, email_conflicted: false, responses: 5 });

    await new Promise((r) => setTimeout(r, 10));
    const second = await h
      .sendUsage(token, {
        generatedAt: t0.toISOString(),
        acceptFromAt,
        days: [
          {
            date: day,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 200,
                accounts: [{ ref: REF_R, email: 'lan.ai@saoviet.example', responses: 5, totalTokens: 200 }],
              },
            ],
          },
        ],
      })
      .expect(200);
    expect(resultsOf(second)).toEqual([{ date: day, outcome: 'ACCEPTED', reasonCode: null }]);
    const [withEmail] = await accountsOf(registrationId, day);
    expect(withEmail).toMatchObject({
      account_ref: REF_R,
      email: 'lan.ai@saoviet.example',
      email_conflicted: false,
      responses: 5,
    });
    expect(withEmail.received_at.getTime()).toBeGreaterThan(beforeAcc.received_at.getTime());

    const third = await h
      .sendUsage(token, {
        generatedAt: t0.toISOString(),
        acceptFromAt,
        days: [
          {
            date: day,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 5,
                totalTokens: 200,
                accounts: [{ ref: REF_R, email: null, responses: 5, totalTokens: 200 }],
              },
            ],
          },
        ],
      })
      .expect(200);
    expect(resultsOf(third)).toEqual([{ date: day, outcome: 'UNCHANGED', reasonCode: null }]);
    const [afterNull] = await accountsOf(registrationId, day);
    expect(afterNull.email).toBe('lan.ai@saoviet.example');
    expect(afterNull.received_at.getTime()).toBe(withEmail.received_at.getTime());
  });

  it('VD-7c: normalized case variants of the same email store lower-case without conflict and report UNCHANGED on the second send in either order', async () => {
    const { registrationId, token, acceptFromAt } = await setupMachine();
    const orders = [
      ['LAN.AI@saoviet.example', 'lan.ai@saoviet.example'],
      ['lan.ai@saoviet.example', 'LAN.AI@saoviet.example'],
    ] as const;

    for (const [idx, [firstEmail, secondEmail]] of orders.entries()) {
      const day = daysAgo(3 + idx);
      const t0 = new Date(Date.now() - 10_000).toISOString();
      const r1 = await h
        .sendUsage(token, {
          generatedAt: t0,
          acceptFromAt,
          days: [
            {
              date: day,
              tools: [
                {
                  tool: 'CODEX',
                  coverage: 'PARTIAL',
                  responses: 3,
                  totalTokens: 90,
                  accounts: [{ ref: REF_R, email: firstEmail, responses: 3, totalTokens: 90 }],
                },
              ],
            },
          ],
        })
        .expect(200);
      expect(resultsOf(r1)[0].outcome).toBe('ACCEPTED');

      const r2 = await h
        .sendUsage(token, {
          generatedAt: t0,
          acceptFromAt,
          days: [
            {
              date: day,
              tools: [
                {
                  tool: 'CODEX',
                  coverage: 'PARTIAL',
                  responses: 3,
                  totalTokens: 90,
                  accounts: [{ ref: REF_R, email: secondEmail, responses: 3, totalTokens: 90 }],
                },
              ],
            },
          ],
        })
        .expect(200);
      expect(resultsOf(r2)[0].outcome).toBe('UNCHANGED');
      const [stored] = await accountsOf(registrationId, day);
      expect(stored).toMatchObject({ account_ref: REF_R, email: 'lan.ai@saoviet.example', email_conflicted: false });
    }
  });

  it('VD-7b: two distinct emails for ref R mark email_conflicted = true and clear email permanently in both orders while ref S stays intact', async () => {
    const { registrationId, token, acceptFromAt } = await setupMachine();
    const orders = [
      ['a@saoviet.example', 'b@saoviet.example'],
      ['b@saoviet.example', 'a@saoviet.example'],
    ] as const;

    for (const [idx, [e1, e2]] of orders.entries()) {
      const day = daysAgo(5 + idx);
      const t0 = new Date(Date.now() - 10_000).toISOString();
      await h
        .sendUsage(token, {
          generatedAt: t0,
          acceptFromAt,
          days: [
            {
              date: day,
              tools: [
                {
                  tool: 'CODEX',
                  coverage: 'PARTIAL',
                  responses: 6,
                  totalTokens: 120,
                  accounts: [
                    { ref: REF_R, email: e1, responses: 3, totalTokens: 60 },
                    { ref: REF_S, email: 'c@saoviet.example', responses: 3, totalTokens: 60 },
                  ],
                },
              ],
            },
          ],
        })
        .expect(200);

      const second = await h
        .sendUsage(token, {
          generatedAt: t0,
          acceptFromAt,
          days: [
            {
              date: day,
              tools: [
                {
                  tool: 'CODEX',
                  coverage: 'PARTIAL',
                  responses: 6,
                  totalTokens: 120,
                  accounts: [
                    { ref: REF_R, email: e2, responses: 3, totalTokens: 60 },
                    { ref: REF_S, email: 'c@saoviet.example', responses: 3, totalTokens: 60 },
                  ],
                },
              ],
            },
          ],
        })
        .expect(200);
      expect(resultsOf(second)[0].outcome).toBe('ACCEPTED');

      // Sending another email after conflict does not revive an email on R (sending 3 out of 6 also widens unattributed from 0 to 3).
      const third = await h
        .sendUsage(token, {
          generatedAt: t0,
          acceptFromAt,
          days: [
            {
              date: day,
              tools: [
                {
                  tool: 'CODEX',
                  coverage: 'PARTIAL',
                  responses: 6,
                  totalTokens: 120,
                  accounts: [
                    { ref: REF_R, email: e1, responses: 3, totalTokens: 60 },
                    { ref: REF_S, email: 'c@saoviet.example', responses: 3, totalTokens: 60 },
                  ],
                },
              ],
            },
          ],
        })
        .expect(200);
      expect(resultsOf(third)[0].outcome).toBe('UNCHANGED');

      const rows = await accountsOf(registrationId, day);
      expect(rows).toMatchObject([
        { account_ref: REF_R, email: null, email_conflicted: true, responses: 3 },
        { account_ref: REF_S, email: 'c@saoviet.example', email_conflicted: false, responses: 3 },
      ]);
    }
  });

  it('VD-61: raising counts on an already conflicted ref updates responses as ACCEPTED while keeping email null and conflicted', async () => {
    const { registrationId, token, acceptFromAt } = await setupMachine();
    const day = daysAgo(4);
    const t0 = new Date(Date.now() - 10_000).toISOString();
    const send = (responses: number, refResponses: number, email: string) =>
      h.sendUsage(token, {
        generatedAt: t0,
        acceptFromAt,
        days: [
          {
            date: day,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses,
                totalTokens: responses * 20,
                accounts: [{ ref: REF_R, email, responses: refResponses, totalTokens: refResponses * 20 }],
              },
            ],
          },
        ],
      });

    await send(6, 3, 'a@saoviet.example').expect(200);
    await send(6, 3, 'b@saoviet.example').expect(200);
    const third = await send(8, 5, 'a@saoviet.example').expect(200);

    expect(resultsOf(third)).toEqual([{ date: day, outcome: 'ACCEPTED', reasonCode: null }]);
    expect(await accountsOf(registrationId, day)).toMatchObject([
      { account_ref: REF_R, email: null, email_conflicted: true, responses: 5 },
    ]);
  });

  it('VD-8: per-account responses and totalTokens merge by independent field maxima in both orders', async () => {
    const { registrationId, token, acceptFromAt } = await setupMachine();
    const pairs = [
      [
        { responses: 10, totalTokens: 500 },
        { responses: 6, totalTokens: 700 },
      ],
      [
        { responses: 6, totalTokens: 700 },
        { responses: 10, totalTokens: 500 },
      ],
    ] as const;

    for (const [idx, [first, second]] of pairs.entries()) {
      const day = daysAgo(7 + idx);
      const t0 = new Date(Date.now() - 10_000).toISOString();
      for (const item of [first, second]) {
        await h
          .sendUsage(token, {
            generatedAt: t0,
            acceptFromAt,
            days: [
              {
                date: day,
                tools: [
                  {
                    tool: 'CODEX',
                    coverage: 'PARTIAL',
                    responses: item.responses,
                    totalTokens: item.totalTokens,
                    accounts: [{ ref: REF_R, email: 'lan.ai@saoviet.example', ...item }],
                  },
                ],
              },
            ],
          })
          .expect(200);
      }
      const [stored] = await accountsOf(registrationId, day);
      expect({ responses: stored.responses, totalTokens: Number(stored.total_tokens) }).toEqual({
        responses: 10,
        totalTokens: 700,
      });
    }
  });

  it('VD-8b: keeps maximum unattributed responses (5) across two batches with distinct 5-response accounts in both orders', async () => {
    const { registrationId, token, acceptFromAt } = await setupMachine();
    const b1 = { ref: REF_R, email: 'x@gmail.com', responses: 5, totalTokens: 200 };
    const b2 = { ref: REF_S, email: 'y@gmail.com', responses: 5, totalTokens: 200 };

    for (const [idx, [first, second]] of [
      [b1, b2],
      [b2, b1],
    ].entries()) {
      const day = daysAgo(9 + idx);
      const t0 = new Date(Date.now() - 10_000).toISOString();
      for (const acc of [first, second]) {
        await h
          .sendUsage(token, {
            generatedAt: t0,
            acceptFromAt,
            days: [
              {
                date: day,
                tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 10, totalTokens: 400, accounts: [acc] }],
              },
            ],
          })
          .expect(200);
      }
      const row = (await dayOf(registrationId, day))!;
      expect({
        responses: row.responses,
        attributed: row.attributed_responses,
        unattributed: row.responses - row.attributed_responses,
      }).toEqual({ responses: 10, attributed: 5, unattributed: 5 });
      expect(await accountsOf(registrationId, day)).toHaveLength(2);
    }
  });

  it('VD-8c, VD-8d, VD-8e, VD-8f: unattributed without accounts, newer generatedAt UNCHANGED, lower counts raising unattributed without touching coverage, and null-email ref', async () => {
    const { registrationId, token, acceptFromAt } = await setupMachine();
    const emitSpy = jest.spyOn(h.ctx.app.get(CollectorUsageListeners), 'emit');
    try {
      // VD-8c: morning 8 without accounts -> afternoon 8 with x@gmail.com 8 => unattributed stays 8 (attributed = 0).
      const d8c = daysAgo(11);
      const t0 = new Date(Date.now() - 20_000);
      await h
        .sendUsage(token, {
          generatedAt: t0.toISOString(),
          acceptFromAt,
          days: [{ date: d8c, tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 8, totalTokens: 300 }] }],
        })
        .expect(200);
      await h
        .sendUsage(token, {
          generatedAt: t0.toISOString(),
          acceptFromAt,
          days: [
            {
              date: d8c,
              tools: [
                {
                  tool: 'CODEX',
                  coverage: 'PARTIAL',
                  responses: 8,
                  totalTokens: 300,
                  accounts: [{ ref: REF_R, email: 'x@gmail.com', responses: 8, totalTokens: 300 }],
                },
              ],
            },
          ],
        })
        .expect(200);
      const row8c = (await dayOf(registrationId, d8c))!;
      expect(row8c.responses - row8c.attributed_responses).toBe(8);

      // VD-8d: resending identical batch with newer generatedAt is UNCHANGED and emits no event.
      emitSpy.mockClear();
      const d8dRes = await h
        .sendUsage(token, {
          generatedAt: new Date(t0.getTime() + 5_000).toISOString(),
          acceptFromAt,
          days: [
            {
              date: d8c,
              tools: [
                {
                  tool: 'CODEX',
                  coverage: 'PARTIAL',
                  responses: 8,
                  totalTokens: 300,
                  accounts: [{ ref: REF_R, email: 'x@gmail.com', responses: 8, totalTokens: 300 }],
                },
              ],
            },
          ],
        })
        .expect(200);
      expect(resultsOf(d8dRes)).toEqual([{ date: d8c, outcome: 'UNCHANGED', reasonCode: null }]);
      expect(emitSpy).not.toHaveBeenCalled();

      // VD-8e: existing (10, 500) PARTIAL with unattributed 0; send (6, 300) COVERED without accounts => keeps (10, 500) PARTIAL, unattributed becomes 6, ACCEPTED.
      const d8e = daysAgo(12);
      await h
        .sendUsage(token, {
          generatedAt: t0.toISOString(),
          acceptFromAt,
          days: [
            {
              date: d8e,
              tools: [
                {
                  tool: 'CODEX',
                  coverage: 'PARTIAL',
                  responses: 10,
                  totalTokens: 500,
                  accounts: [{ ref: REF_R, email: 'x@gmail.com', responses: 10, totalTokens: 500 }],
                },
              ],
            },
          ],
        })
        .expect(200);
      const r8e = await h
        .sendUsage(token, {
          generatedAt: t0.toISOString(),
          acceptFromAt,
          days: [{ date: d8e, tools: [{ tool: 'CODEX', coverage: 'COVERED', responses: 6, totalTokens: 300 }] }],
        })
        .expect(200);
      expect(resultsOf(r8e)).toEqual([{ date: d8e, outcome: 'ACCEPTED', reasonCode: null }]);
      const row8e = (await dayOf(registrationId, d8e))!;
      expect({
        coverage: row8e.coverage,
        responses: row8e.responses,
        totalTokens: Number(row8e.total_tokens),
        attributed: row8e.attributed_responses,
        unattributed: row8e.responses - row8e.attributed_responses,
      }).toEqual({ coverage: 'PARTIAL', responses: 10, totalTokens: 500, attributed: 4, unattributed: 6 });

      // VD-8f: single send 10 responses: x@gmail.com 5, ref with null email 5 => unattributed 0 (attributed 10).
      const d8f = daysAgo(13);
      await h
        .sendUsage(token, {
          generatedAt: t0.toISOString(),
          acceptFromAt,
          days: [
            {
              date: d8f,
              tools: [
                {
                  tool: 'CODEX',
                  coverage: 'PARTIAL',
                  responses: 10,
                  totalTokens: 400,
                  accounts: [
                    { ref: REF_R, email: 'x@gmail.com', responses: 5, totalTokens: 200 },
                    { ref: REF_S, email: null, responses: 5, totalTokens: 200 },
                  ],
                },
              ],
            },
          ],
        })
        .expect(200);
      const row8f = (await dayOf(registrationId, d8f))!;
      expect(row8f.responses - row8f.attributed_responses).toBe(0);
    } finally {
      emitSpy.mockRestore();
    }
  });

  it('VD-8g & VD-8h: pre-migration row and rolled-back BE 5A SQL statement preserve unattributed counts safely', async () => {
    const { device, registrationId, credentialId, token, acceptFromAt } = await setupMachine();
    const t0 = new Date(Date.now() - 20_000);

    // VD-8g case 1: pre-migration row with 8 responses (DEFAULT attributed_responses = 0), then send 12 with x@gmail.com 12 => total 12, unattributed 8.
    const d8g1 = daysAgo(14);
    await sql().query(
      `INSERT INTO ai_usage_days (id, organization_id, device_id, registration_id, credential_id, tool, application_id,
        usage_date, coverage, responses, total_tokens, generated_at, content_hash)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, 'CODEX', $5, $6::date, 'PARTIAL', 8, 240, $7, 'PARTIAL|8|240')`,
      [h.seed.organizationId, device.id, registrationId, credentialId, apps.CODEX, d8g1, t0],
    );
    await h
      .sendUsage(token, {
        generatedAt: t0.toISOString(),
        acceptFromAt,
        days: [
          {
            date: d8g1,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 12,
                totalTokens: 360,
                accounts: [{ ref: REF_R, email: 'x@gmail.com', responses: 12, totalTokens: 360 }],
              },
            ],
          },
        ],
      })
      .expect(200);
    const r8g1 = (await dayOf(registrationId, d8g1))!;
    expect({ responses: r8g1.responses, unattributed: r8g1.responses - r8g1.attributed_responses }).toEqual({
      responses: 12,
      unattributed: 8,
    });

    // VD-8g case 2: send 12 with x@gmail.com 12, then send 8 without accounts => total 12, unattributed 8.
    const d8g2 = daysAgo(15);
    await h
      .sendUsage(token, {
        generatedAt: t0.toISOString(),
        acceptFromAt,
        days: [
          {
            date: d8g2,
            tools: [
              {
                tool: 'CODEX',
                coverage: 'PARTIAL',
                responses: 12,
                totalTokens: 360,
                accounts: [{ ref: REF_R, email: 'x@gmail.com', responses: 12, totalTokens: 360 }],
              },
            ],
          },
        ],
      })
      .expect(200);
    await h
      .sendUsage(token, {
        generatedAt: t0.toISOString(),
        acceptFromAt,
        days: [{ date: d8g2, tools: [{ tool: 'CODEX', coverage: 'PARTIAL', responses: 8, totalTokens: 240 }] }],
      })
      .expect(200);
    const r8g2 = (await dayOf(registrationId, d8g2))!;
    expect({ responses: r8g2.responses, unattributed: r8g2.responses - r8g2.attributed_responses }).toEqual({
      responses: 12,
      unattributed: 8,
    });

    // VD-8h: BE 5B receives 8 (x@gmail.com 8) -> verbatim BE 5A INSERT ... ON CONFLICT SQL writes 12 -> BE 5B receives 8 (x@gmail.com 8) again => total 12, unattributed 4.
    const d8h = daysAgo(16);
    const batch8 = {
      generatedAt: t0.toISOString(),
      acceptFromAt,
      days: [
        {
          date: d8h,
          tools: [
            {
              tool: 'CODEX',
              coverage: 'PARTIAL',
              responses: 8,
              totalTokens: 240,
              accounts: [{ ref: REF_R, email: 'x@gmail.com', responses: 8, totalTokens: 240 }],
            },
          ],
        },
      ],
    };
    await h.sendUsage(token, batch8).expect(200);

    // Exact INSERT ... ON CONFLICT statement from origin/dev before 5B (does not mention attributed_responses).
    await sql().query(
      `INSERT INTO ai_usage_days (id, organization_id, device_id, registration_id, credential_id, tool, application_id, usage_date,
                                  coverage, responses, total_tokens, generated_at, content_hash)
       SELECT gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, $4::uuid, v.tool::"AiToolKey", v.application_id::uuid, v.usage_date::date,
              v.coverage::"UsageCoverage", v.responses, v.total_tokens::bigint, $5::timestamptz, v.content_hash
         FROM unnest(ARRAY['CODEX']::text[], ARRAY[$6]::text[], ARRAY[$7]::text[], ARRAY['PARTIAL']::text[],
                     ARRAY[12]::int[], ARRAY['360']::text[], ARRAY['hash5a']::text[])
           AS v(tool, application_id, usage_date, coverage, responses, total_tokens, content_hash)
       ON CONFLICT (registration_id, tool, usage_date) DO UPDATE SET
         credential_id = EXCLUDED.credential_id, application_id = EXCLUDED.application_id,
         coverage = CASE
           WHEN (EXCLUDED.responses > ai_usage_days.responses AND EXCLUDED.total_tokens < ai_usage_days.total_tokens)
             OR (EXCLUDED.responses < ai_usage_days.responses AND EXCLUDED.total_tokens > ai_usage_days.total_tokens)
             THEN 'PARTIAL'::"UsageCoverage"
           WHEN EXCLUDED.responses > ai_usage_days.responses OR EXCLUDED.total_tokens > ai_usage_days.total_tokens
             THEN EXCLUDED.coverage
           ELSE LEAST(ai_usage_days.coverage, EXCLUDED.coverage)
         END,
         responses = GREATEST(ai_usage_days.responses, EXCLUDED.responses),
         total_tokens = GREATEST(ai_usage_days.total_tokens, EXCLUDED.total_tokens),
         generated_at = GREATEST(ai_usage_days.generated_at, EXCLUDED.generated_at),
         content_hash = encode(sha256(convert_to(
           (CASE
             WHEN (EXCLUDED.responses > ai_usage_days.responses AND EXCLUDED.total_tokens < ai_usage_days.total_tokens)
               OR (EXCLUDED.responses < ai_usage_days.responses AND EXCLUDED.total_tokens > ai_usage_days.total_tokens)
               THEN 'PARTIAL'
             WHEN EXCLUDED.responses > ai_usage_days.responses OR EXCLUDED.total_tokens > ai_usage_days.total_tokens
               THEN EXCLUDED.coverage::text
             ELSE LEAST(ai_usage_days.coverage, EXCLUDED.coverage)::text
           END) || '|' || GREATEST(ai_usage_days.responses, EXCLUDED.responses)::text
                || '|' || GREATEST(ai_usage_days.total_tokens, EXCLUDED.total_tokens)::text,
           'UTF8')), 'hex'),
         received_at = now()
       WHERE EXCLUDED.responses > ai_usage_days.responses OR EXCLUDED.total_tokens > ai_usage_days.total_tokens
          OR (EXCLUDED.responses = ai_usage_days.responses AND EXCLUDED.total_tokens = ai_usage_days.total_tokens
              AND EXCLUDED.coverage < ai_usage_days.coverage)`,
      [h.seed.organizationId, device.id, registrationId, credentialId, t0.toISOString(), apps.CODEX, d8h],
    );

    await h.sendUsage(token, batch8).expect(200);
    const r8h = (await dayOf(registrationId, d8h))!;
    expect({
      responses: r8h.responses,
      attributed: r8h.attributed_responses,
      unattributed: r8h.responses - r8h.attributed_responses,
    }).toEqual({ responses: 12, attributed: 8, unattributed: 4 });
  });

  it('VD-17 & VD-17b: drops accounts of a tool not in that day’s allowlist even when a day row pre-exists, and rolls back the whole batch on account write failure', async () => {
    const { device, registrationId, credentialId, token, acceptFromAt } = await setupMachine();
    const d17 = daysAgo(17);
    const t0 = new Date(Date.now() - 20_000);

    // Pre-existing day row for ANTIGRAVITY_CLI (which is NOT in the allowlist).
    await sql().query(
      `INSERT INTO ai_usage_days (id, organization_id, device_id, registration_id, credential_id, tool, application_id,
        usage_date, coverage, responses, total_tokens, generated_at, content_hash)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, 'ANTIGRAVITY_CLI', $5, $6::date, 'PARTIAL', 4, 100, $7, 'pre')`,
      [h.seed.organizationId, device.id, registrationId, credentialId, apps.CODEX, d17, t0],
    );

    await h
      .sendUsage(token, {
        generatedAt: t0.toISOString(),
        acceptFromAt,
        days: [
          {
            date: d17,
            tools: [
              { tool: 'CODEX', coverage: 'PARTIAL', responses: 3, totalTokens: 60 },
              {
                tool: 'ANTIGRAVITY_CLI',
                coverage: 'PARTIAL',
                responses: 4,
                totalTokens: 100,
                accounts: [{ ref: REF_R, email: 'lan.ai@saoviet.example', responses: 4, totalTokens: 100 }],
              },
            ],
          },
        ],
      })
      .expect(200);
    expect(await accountsOf(registrationId, d17, 'ANTIGRAVITY_CLI')).toEqual([]);

    // VD-17b: error while writing account rows rolls back day rows as well.
    const d17b = daysAgo(18);
    const accountRepo = h.ctx.app.get(AiUsageAccountRepo);
    const spy = jest.spyOn(accountRepo, 'upsertAccounts').mockRejectedValueOnce(new Error('simulated account failure'));
    try {
      await h
        .sendUsage(token, {
          generatedAt: t0.toISOString(),
          acceptFromAt,
          days: [
            {
              date: d17b,
              tools: [
                {
                  tool: 'CODEX',
                  coverage: 'PARTIAL',
                  responses: 5,
                  totalTokens: 100,
                  accounts: [{ ref: REF_R, email: 'lan.ai@saoviet.example', responses: 5, totalTokens: 100 }],
                },
              ],
            },
          ],
        })
        .expect(500);
      expect(await dayOf(registrationId, d17b)).toBeUndefined();
      expect(await accountsOf(registrationId, d17b)).toEqual([]);
    } finally {
      spy.mockRestore();
    }
  });
});
