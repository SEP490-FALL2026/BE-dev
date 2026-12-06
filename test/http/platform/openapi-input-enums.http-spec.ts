import { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import { App } from 'supertest/types';
import { createOpenApiDocument } from '../../../src/app/configure-application';
import { createHttpContractApp } from '../../support/http-contract-app';
import { OPENAPI_DOCUMENT_BUDGET_MS } from '../../support/openapi-document-budget';

interface SchemaNode {
  $ref?: string;
  enum?: unknown[];
  description?: string;
  items?: SchemaNode;
  properties?: Record<string, SchemaNode>;
  additionalProperties?: SchemaNode | boolean;
  allOf?: SchemaNode[];
  oneOf?: SchemaNode[];
  anyOf?: SchemaNode[];
}

function collectEnumHits(
  document: OpenAPIObject,
  root: unknown,
  path: string,
  out: Array<{ path: string; enum: unknown[]; description: string | undefined }>,
  seenRefs = new Set<string>(),
): void {
  if (!root || typeof root !== 'object') return;
  if (Array.isArray(root)) {
    root.forEach((item, index) => collectEnumHits(document, item, `${path}[${index}]`, out, seenRefs));
    return;
  }
  const node = root as SchemaNode;
  if (node.$ref) {
    if (seenRefs.has(node.$ref)) return;
    const name = node.$ref.replace('#/components/schemas/', '');
    const resolved = document.components?.schemas?.[name];
    if (resolved) {
      const nextSeen = new Set(seenRefs);
      nextSeen.add(node.$ref);
      collectEnumHits(document, resolved, `${path}($ref:${name})`, out, nextSeen);
    }
  }
  if (Array.isArray(node.enum)) {
    out.push({ path, enum: node.enum, description: node.description });
  }
  if (node.items) collectEnumHits(document, node.items, `${path}[]`, out, seenRefs);
  if (node.properties) {
    for (const [key, prop] of Object.entries(node.properties)) {
      collectEnumHits(document, prop, `${path}.${key}`, out, seenRefs);
    }
  }
  if (node.additionalProperties && typeof node.additionalProperties === 'object') {
    collectEnumHits(document, node.additionalProperties, `${path}{}`, out, seenRefs);
  }
  for (const combo of ['allOf', 'oneOf', 'anyOf'] as const) {
    const branch = node[combo];
    if (branch) collectEnumHits(document, branch, `${path}.${combo}`, out, seenRefs);
  }
}

describe('OpenAPI input enums & legacy K3 response descriptions (W6-15)', () => {
  let app: INestApplication<App>;
  let document: OpenAPIObject;

  beforeAll(async () => {
    app = await createHttpContractApp();
    document = createOpenApiDocument(app);
  }, OPENAPI_DOCUMENT_BUDGET_MS);

  afterAll(async () => {
    await app?.close();
  });

  it('F: contains zero K3 enum values across all operation requestBody and query/path/header parameters', () => {
    const hits: Array<{ path: string; enum: unknown[]; description: string | undefined }> = [];

    for (const [routePath, pathItem] of Object.entries(document.paths ?? {})) {
      if (!pathItem) continue;
      for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
        const op = pathItem[method];
        if (!op) continue;
        const opLabel = op.operationId ?? `${method.toUpperCase()} ${routePath}`;
        for (const param of op.parameters ?? []) {
          if ('schema' in param && param.schema) {
            collectEnumHits(document, param.schema, `${opLabel}.param.${param.in}.${param.name}`, hits);
          }
        }
        if (op.requestBody && 'content' in op.requestBody && op.requestBody.content) {
          for (const [mediaType, media] of Object.entries(op.requestBody.content)) {
            if (media?.schema) {
              collectEnumHits(document, media.schema, `${opLabel}.body.${mediaType}`, hits);
            }
          }
        }
      }
    }

    const k3Inputs = hits.filter((hit) => hit.enum.includes('K3'));
    expect(k3Inputs).toEqual([]);
  });

  it('H: preserves K3 in response enums with a non-empty legacy description', () => {
    const hits: Array<{ path: string; enum: unknown[]; description: string | undefined }> = [];

    for (const [routePath, pathItem] of Object.entries(document.paths ?? {})) {
      if (!pathItem) continue;
      for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
        const op = pathItem[method];
        if (!op) continue;
        const opLabel = op.operationId ?? `${method.toUpperCase()} ${routePath}`;
        for (const [status, resp] of Object.entries(op.responses ?? {})) {
          if (!resp || !('content' in resp) || !resp.content) continue;
          for (const [mediaType, media] of Object.entries(resp.content)) {
            if (media?.schema) {
              collectEnumHits(document, media.schema, `${opLabel}.res.${status}.${mediaType}`, hits);
            }
          }
        }
      }
    }

    const k3Responses = hits.filter((hit) => hit.enum.includes('K3'));
    expect(k3Responses.length).toBeGreaterThan(0);
    const missingDescription = k3Responses.filter((hit) => !hit.description || !hit.description.includes('K3'));
    expect(missingDescription).toEqual([]);
  });
});
