import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import { App } from 'supertest/types';
import { createOpenApiDocument } from '../../../src/app/configure-application';
import { createHttpContractApp } from '../../support/http-contract-app';
import { OPENAPI_DOCUMENT_BUDGET_MS } from '../../support/openapi-document-budget';

type SchemaLike = {
  $ref?: string;
  allOf?: SchemaLike[];
  properties?: Record<string, SchemaLike>;
  items?: SchemaLike;
  description?: string;
};

type Operation = {
  operationId?: string;
  requestBody?: { content?: Record<string, { schema?: SchemaLike }> };
  responses?: Record<string, { content?: Record<string, { schema?: SchemaLike }> }>;
};

const GROUNDS_NOTE_DESCRIPTION =
  'Số hoặc mã quyết định / văn bản làm căn cứ (vd. "QĐ nghỉ việc số 12/2026"); không tải văn bản gốc.';

const BUDGET_CYCLE_DESCRIPTIONS = {
  submissionDeadline: 'Hạn chót nộp đề xuất (ngày cuối được nộp; kỳ khóa nhận từ ngày hôm sau).',
  openedAt: 'Thời điểm Finance mở kỳ — từ đây các phòng bắt đầu nộp đề xuất.',
  available:
    'Tổng ngân sách được chia cho các phòng ban cộng lại: Trần trừ dự phòng hiệu lực, không nhỏ hơn 0; không chia sẵn cho từng phòng.',
} as const;

const GROUNDS_NOTE_OPERATIONS = [
  'longLeaveStart',
  'longLeaveChangeReturnDate',
  'longLeaveConfirmReturn',
  'offboardingCaseRecord',
  'offboardingCaseChangeLastDay',
  'offboardingCaseCancel',
  'offboardingCasePreview',
  'departmentTransferRecord',
  'departmentTransferReschedule',
  'departmentTransferCancel',
  'departmentTransferPreview',
] as const;

const BUDGET_CYCLE_OPERATIONS = [
  ['budgetCycleCreate', '201', false],
  ['budgetCycleList', '200', true],
  ['budgetCycleGet', '200', false],
  ['budgetCycleUpdate', '200', false],
  ['budgetCycleOpen', '201', false],
] as const;

const USAGE_RANGE_DESCRIPTION =
  'Khoảng tối đa 1 năm theo lịch: ngày kết thúc không quá ngày bắt đầu cộng 1 năm trừ 1 ngày (bắt đầu 29/02 thì ngày cuối là 28/02 năm sau).';

describe('D4 R5 usage date range in exported OpenAPI', () => {
  let exported: OpenAPIObject;

  beforeAll(() => {
    exported = JSON.parse(readFileSync(join(__dirname, '../../../openapi.json'), 'utf8')) as OpenAPIObject;
  });

  it.each(['usageOverviewList', 'usageEmployeeSoftwareList', 'usageEmployeeSoftwareGet'])(
    'VD-21b describes both calendar-year bounds on %s',
    (operationId) => {
      const operation = Object.values(exported.paths).find((path) => path.get?.operationId === operationId)?.get;
      const parameters = operation?.parameters?.flatMap((parameter) => ('$ref' in parameter ? [] : [parameter]));
      for (const bound of ['from', 'to']) {
        expect(
          parameters?.find((parameter) => parameter.in === 'query' && parameter.name === bound)?.description,
        ).toContain(USAGE_RANGE_DESCRIPTION);
      }
    },
  );
});

function resolveSchema(document: OpenAPIObject, schema: SchemaLike | undefined): SchemaLike | undefined {
  if (!schema) return undefined;
  if (schema.$ref) {
    const name = schema.$ref.split('/').pop();
    const target = name ? document.components?.schemas?.[name] : undefined;

    return resolveSchema(document, target);
  }
  if (schema.allOf?.length) {
    const merged: SchemaLike = { ...schema, properties: { ...schema.properties } };
    for (const part of schema.allOf) {
      const resolved = resolveSchema(document, part);
      if (resolved?.properties) merged.properties = { ...merged.properties, ...resolved.properties };
    }

    return merged;
  }

  return schema;
}

describe('D4 R4 OpenAPI descriptions (VD-21)', () => {
  let app: INestApplication<App>;
  let document: OpenAPIObject;
  let operations: Map<string, Operation>;

  beforeAll(async () => {
    app = await createHttpContractApp();
    document = createOpenApiDocument(app);
    operations = new Map();
    for (const pathItem of Object.values(document.paths)) {
      for (const op of Object.values(pathItem as Record<string, Operation | undefined>)) {
        if (op?.operationId) operations.set(op.operationId, op);
      }
    }
  }, OPENAPI_DOCUMENT_BUDGET_MS);

  afterAll(async () => {
    await app.close();
  });

  it.each(GROUNDS_NOTE_OPERATIONS)('VD-21: sets groundsNote description on request body of %s', (operationId) => {
    const op = operations.get(operationId);
    const bodySchema = resolveSchema(document, op?.requestBody?.content?.['application/json']?.schema);
    const property = resolveSchema(document, bodySchema?.properties?.groundsNote);

    expect(property?.description).toBe(GROUNDS_NOTE_DESCRIPTION);
  });

  it.each(BUDGET_CYCLE_OPERATIONS)(
    'VD-21: sets submissionDeadline, openedAt and available descriptions on %s (%s)',
    (operationId, status, isList) => {
      const op = operations.get(operationId);
      const resSchema = resolveSchema(document, op?.responses?.[status]?.content?.['application/json']?.schema);
      const dataSchema = resolveSchema(document, resSchema?.properties?.data);
      const cycleSchema = isList
        ? resolveSchema(document, resolveSchema(document, dataSchema?.properties?.items)?.items)
        : dataSchema;

      expect(resolveSchema(document, cycleSchema?.properties?.submissionDeadline)?.description).toBe(
        BUDGET_CYCLE_DESCRIPTIONS.submissionDeadline,
      );
      expect(resolveSchema(document, cycleSchema?.properties?.openedAt)?.description).toBe(
        BUDGET_CYCLE_DESCRIPTIONS.openedAt,
      );
      expect(resolveSchema(document, cycleSchema?.properties?.available)?.description).toBe(
        BUDGET_CYCLE_DESCRIPTIONS.available,
      );
    },
  );
});
