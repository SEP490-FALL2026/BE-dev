import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { z } from 'zod';
import { ListAuditEventsQueryDto } from '../../../src/modules/audit/audit-event.dto';
import { AppUserIdParamDto as AccountAppUserIdParamDto } from '../../../src/modules/identity-access/accounts/account-management.dto';
import { AppUserIdParamDto as ProfileAppUserIdParamDto } from '../../../src/modules/identity-access/profile/profile.dto';
import { EmployeeIdParamDto } from '../../../src/modules/organization/employee/employee.dto';
import {
  UsageEmployeeParamDto,
  UsageSoftwareParamDto,
} from '../../../src/modules/usage/usage-overview/usage-employee.dto';
import { bodyOf } from '../../support/api-body';
import { bearer, createHttpContractApp, principal } from '../../support/http-contract-app';
import { OPENAPI_DOCUMENT_BUDGET_MS } from '../../support/openapi-document-budget';
import { routeDtos, type RouteDtos } from '../../support/openapi-semantics';

const UPPER_UUID = 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEEE';
const LOWER_UUID = UPPER_UUID.toLowerCase();
const PERSON_FIELD_PATTERN = /^employeeIds?$|EmployeeIds?$/;

interface ZodDef {
  type: string;
  shape?: Record<string, z.ZodType>;
  element?: z.ZodType;
  innerType?: z.ZodType;
  in?: z.ZodType;
  options?: z.ZodType[];
  valueType?: z.ZodType;
  left?: z.ZodType;
  right?: z.ZodType;
}

const defOf = (schema: z.ZodType): ZodDef => (schema as unknown as { _zod: { def: ZodDef } })._zod.def;

function unwrapScalar(schema: z.ZodType): z.ZodType {
  let current = schema;
  for (;;) {
    const def = defOf(current);
    if (def.type === 'array' && def.element) {
      current = def.element;
    } else if (def.innerType && (def.type === 'optional' || def.type === 'nullable' || def.type === 'default')) {
      current = def.innerType;
    } else {
      return current;
    }
  }
}

function collectPersonFields(schema: z.ZodType, path: string[] = []): Array<{ path: string; schema: z.ZodType }> {
  const def = defOf(schema);
  switch (def.type) {
    case 'object':
      return Object.entries(def.shape ?? {}).flatMap(([name, child]) => {
        const nextPath = [...path, name];
        if (PERSON_FIELD_PATTERN.test(name)) {
          return [{ path: nextPath.join('.'), schema: unwrapScalar(child) }];
        }
        return collectPersonFields(child, nextPath);
      });
    case 'array':
      return def.element ? collectPersonFields(def.element, [...path, '[]']) : [];
    case 'record':
      return def.valueType ? collectPersonFields(def.valueType, [...path, '{}']) : [];
    case 'union':
      return (def.options ?? []).flatMap((opt, idx) => collectPersonFields(opt, [...path, `|${idx}`]));
    case 'pipe':
      return def.in ? collectPersonFields(def.in, path) : [];
    case 'intersection':
      return [
        ...(def.left ? collectPersonFields(def.left, path) : []),
        ...(def.right ? collectPersonFields(def.right, path) : []),
      ];
    default:
      return def.innerType ? collectPersonFields(def.innerType, path) : [];
  }
}

/**
 * Param DTOs whose `:id` field carries a person identifier (employee or app user) and cannot be recognized by field name alone.
 */
const HAND_LISTED_ID_PARAM_DTOS: ReadonlyArray<{
  name: string;
  schema: z.ZodType;
  sample: Record<string, string>;
}> = [
  {
    name: 'EmployeeIdParamDto (employees/:id, incl. hire-date-corrections)',
    schema: EmployeeIdParamDto.schema,
    sample: { id: UPPER_UUID },
  },
  {
    name: 'UsageEmployeeParamDto (employees/:id/usage-software)',
    schema: UsageEmployeeParamDto.schema,
    sample: { id: UPPER_UUID },
  },
  {
    name: 'UsageSoftwareParamDto (employees/:id/usage-software/:applicationId)',
    schema: UsageSoftwareParamDto.schema,
    sample: { id: UPPER_UUID, applicationId: LOWER_UUID },
  },
  {
    name: 'AccountAppUserIdParamDto (app-users/:id)',
    schema: AccountAppUserIdParamDto.schema,
    sample: { id: UPPER_UUID },
  },
  {
    name: 'ProfileAppUserIdParamDto (app-users/:id/avatar)',
    schema: ProfileAppUserIdParamDto.schema,
    sample: { id: UPPER_UUID },
  },
];

describe('person identifier UUIDs are normalized to lowercase at the DTO layer (N3)', () => {
  let app: INestApplication<App>;
  let routes: RouteDtos[];

  beforeAll(async () => {
    app = await createHttpContractApp();
    routes = routeDtos(app).filter((route) => route.operationId !== undefined);
  }, OPENAPI_DOCUMENT_BUDGET_MS);

  afterAll(async () => {
    await app?.close();
  });

  it('gate: every input route field matching /^employeeIds?$|EmployeeIds?$/ normalizes uppercase UUIDs to lowercase', () => {
    const violations: string[] = [];
    let checked = 0;

    for (const route of routes) {
      for (const [part, dto] of [
        ['body', route.body],
        ['query', route.query],
        ['params', route.params],
      ] as const) {
        if (!dto) continue;
        for (const field of collectPersonFields(dto.schema)) {
          checked += 1;
          const parsed = field.schema.safeParse(UPPER_UUID);
          if (!parsed.success || parsed.data !== LOWER_UUID) {
            violations.push(
              `${route.operationId} ${part}.${field.path} -> ${parsed.success ? String(parsed.data) : 'PARSE_FAILED'}`,
            );
          }
        }
      }
    }

    expect(checked).toBeGreaterThanOrEqual(50);
    expect(violations).toEqual([]);
  });

  it('gate: hand-listed :id param DTOs for employees and app-users (including employeeHireDateCorrect) normalize to lowercase', () => {
    expect(routes.some((r) => r.operationId === 'employeeHireDateCorrect')).toBe(true);
    for (const entry of HAND_LISTED_ID_PARAM_DTOS) {
      const parsed = entry.schema.parse(entry.sample) as { id: string };
      expect({ name: entry.name, id: parsed.id }).toEqual({ name: entry.name, id: LOWER_UUID });
    }
    const auditQuery = ListAuditEventsQueryDto.schema.parse({ actorAppUserId: UPPER_UUID });
    expect(auditQuery.actorAppUserId).toBe(LOWER_UUID);
  });

  it('gate self-test: detects a raw z.uuid() person field that forgot personId()', () => {
    const badSchema = z.strictObject({ employeeId: z.uuid() });
    const fields = collectPersonFields(badSchema);
    expect(fields).toHaveLength(1);
    expect(fields[0].schema.parse(UPPER_UUID)).toBe(UPPER_UUID);
    expect(fields[0].schema.parse(UPPER_UUID)).not.toBe(LOWER_UUID);
  });

  it('VD-N3a: Super Admin editing own employee record with uppercase :id receives 403 EMPLOYEE.SELF_CHANGE_FORBIDDEN', async () => {
    const auth = bearer(principal(['SUPER_ADMIN'], { employeeId: LOWER_UUID }));
    const res = await request(app.getHttpServer())
      .patch(`/api/v1/employees/${UPPER_UUID}`)
      .set('Authorization', auth)
      .send({ fullName: 'Changed Name' })
      .expect(403);

    expect(bodyOf(res).error.code).toBe('EMPLOYEE.SELF_CHANGE_FORBIDDEN');
  });

  it('VD-N3b: IT Admin resolving an unmatched identity to self with uppercase employeeId receives 403 USAGE_IDENTITY.SELF_CHANGE_FORBIDDEN', async () => {
    const auth = bearer(principal(['IT_ADMIN'], { employeeId: LOWER_UUID }));
    const res = await request(app.getHttpServer())
      .post(`/api/v1/usage-unmatched-identities/${LOWER_UUID}/resolve`)
      .set('Authorization', auth)
      .send({ employeeId: UPPER_UUID })
      .expect(403);

    expect(bodyOf(res).error.code).toBe('USAGE_IDENTITY.SELF_CHANGE_FORBIDDEN');
  });

  it('VD-N3c: Super Admin recording offboarding or department transfer for self with uppercase employeeId receives 403 PERSONNEL.SELF_CHANGE_FORBIDDEN', async () => {
    const auth = bearer(principal(['SUPER_ADMIN'], { employeeId: LOWER_UUID }));

    const offboarding = await request(app.getHttpServer())
      .post('/api/v1/offboarding-cases')
      .set('Authorization', auth)
      .send({
        employeeId: UPPER_UUID,
        accessBlockMode: 'BLOCK_NOW',
        groundsNote: 'QD-N3C-2026',
      })
      .expect(403);
    expect(bodyOf(offboarding).error.code).toBe('PERSONNEL.SELF_CHANGE_FORBIDDEN');

    const transfer = await request(app.getHttpServer())
      .post('/api/v1/department-transfers')
      .set('Authorization', auth)
      .send({
        employeeId: UPPER_UUID,
        toDepartmentId: LOWER_UUID,
        effectiveOn: '2027-02-01',
        groundsNote: 'QD-N3C-2026',
      })
      .expect(403);
    expect(bodyOf(transfer).error.code).toBe('PERSONNEL.SELF_CHANGE_FORBIDDEN');
  });

  it('VD-N3e: dropEmployeeIds with the same UUID in lowercase and uppercase is rejected as duplicate (422 VALIDATION_ERROR)', async () => {
    const auth = bearer(principal(['MANAGER'], { employeeId: LOWER_UUID }));
    const res = await request(app.getHttpServer())
      .post(`/api/v1/access-requests/${LOWER_UUID}/supplements`)
      .set('Authorization', auth)
      .send({
        dropEmployeeIds: [LOWER_UUID, UPPER_UUID],
        reason: 'Remove duplicate member',
      })
      .expect(422);

    expect(bodyOf(res).error.code).toBe('VALIDATION_ERROR');
  });
});
