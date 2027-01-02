import { Reflector } from '@nestjs/core';
import { z } from 'zod';
import type { OpenAPIObject } from '@nestjs/swagger';
import {
  DEFAULT_SUCCESS_MESSAGE,
  SUCCESS_MESSAGE_METADATA,
} from '../../../src/infrastructure/http/decorators/api-success-response.decorator';
import { findOpenApi30Violations } from '../../../src/infrastructure/http/openapi-dialect';
import { OUTSIDE_PRODUCT_SCOPE_NOTICE } from '../../../src/infrastructure/http/openapi-scope-notice';
import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import { createHttpContractApp } from '../../support/http-contract-app';
import { createOpenApiDocument } from '../../../src/app/configure-application';
import { OPENAPI_DOCUMENT_BUDGET_MS } from '../../support/openapi-document-budget';
import {
  BEARER_REQUIREMENT,
  DEVICE_REQUIREMENT,
  BUSINESS_PATTERNS,
  GENERATED_DATE_TIME_PATTERN,
  GENERATED_DATE_TIME_WITH_OFFSET_PATTERN,
  GENERATED_UUID_PATTERN,
  HTTP_METHODS,
  INTERNAL_CODE,
  operationsOf,
  routeHandlersOf,
  type InventoryOperation,
  visit,
} from '../../support/openapi-inventory';

/** OpenAPI presentation and wire messages */
describe('API inventory (e2e): openapi presentation and wire messages', () => {
  let app: INestApplication<App>;
  let operations: InventoryOperation[];
  let document: OpenAPIObject;

  beforeAll(async () => {
    app = await createHttpContractApp();

    document = createOpenApiDocument(app);
    operations = operationsOf(document);
  }, OPENAPI_DOCUMENT_BUDGET_MS);

  afterAll(async () => {
    await app.close();
  });

  describe('OpenAPI presentation (H2a)', () => {
    /** Effective access of each operation, read from the same metadata the guards read. */
    function accessByOperation(): Map<string, string> {
      const access = new Map<string, string>();
      for (const handler of routeHandlersOf(app)) {
        if (handler.operationId) access.set(handler.operationId, handler.declarations[0]);
      }
      return access;
    }

    it('registers the bearer scheme of people and the one of devices, and no document-wide requirement', () => {
      expect(document.components?.securitySchemes).toEqual({
        bearer: { scheme: 'bearer', bearerFormat: 'JWT', type: 'http' },
        deviceCredential: {
          scheme: 'bearer',
          bearerFormat: 'opaque',
          type: 'http',
          description: 'The credential a collector received when it enrolled.',
        },
      });
      expect((document as { security?: unknown }).security).toBeUndefined();
    });

    it('every operation maps to one handler, and its security matches the access the guard enforces', () => {
      const access = accessByOperation();
      const mismatches = operations.flatMap((operation) => {
        const declared = access.get(operation.operationId ?? '');
        if (declared === undefined) return [`${operation.key}: no handler`];
        const expected =
          declared === 'public' ? undefined : declared === 'device' ? DEVICE_REQUIREMENT : BEARER_REQUIREMENT;
        return JSON.stringify(operation.security) === JSON.stringify(expected)
          ? []
          : [`${operation.key} (${declared}): security ${JSON.stringify(operation.security)}`];
      });

      expect(mismatches).toEqual([]);
    });

    it('VD-32 names the vendor seat reconciliation operation', () => {
      expect(operations.find((operation) => operation.operationId === 'subscriptionLineSeatCorrection')?.summary).toBe(
        'Reconcile the seat count of a subscription line with the vendor',
      );
    });

    it('VD-24 groups each operation tag once and presents the tags in group order', () => {
      const groups = (document as OpenAPIObject & { 'x-tagGroups'?: { name: string; tags: string[] }[] })[
        'x-tagGroups'
      ];
      expect(groups?.map(({ name }) => name)).toEqual([
        'MF-1 Yêu cầu, duyệt, cấp quyền',
        'MF-1 Hóa đơn',
        'MF-2 Nghỉ việc',
        'MF-3 Chuyển phòng',
        'MF-4 Ngân sách',
        'MF-5 Thu hồi quyền không dùng',
        'Kho và thuê bao',
        'Hỗ trợ có demo',
        'Máy và thu thập usage',
        'AI',
        'Nền: tài khoản, tổ chức, cấu hình',
        'Luồng phụ',
      ]);
      const groupedTags = groups!.flatMap(({ tags }) => tags);
      const operationTags = new Set(
        Object.values(document.paths).flatMap((path) => HTTP_METHODS.flatMap((method) => path[method]?.tags ?? [])),
      );
      expect([...groupedTags].sort()).toEqual([...operationTags].sort());
      expect(document.tags?.map(({ name }) => name)).toEqual(groupedTags);
      expect(groups!.at(-1)?.tags).toEqual([
        'out-of-process-cases',
        'vendor-account-discrepancies',
        'invoice-discrepancies',
      ]);
      for (const group of groups!) {
        const prefix = group.name.match(/^MF-\d/)?.[0] ?? group.name;
        for (const name of group.tags) {
          expect(document.tags?.find((tag) => tag.name === name)?.description).toMatch(
            new RegExp(`^\\[${prefix}\\] .+`),
          );
        }
      }
    });

    it('VD-29 marks only the five operations and the one tag outside the current product scope', () => {
      const notice = 'Kept in the code but outside the current product scope (QĐ-145a); not shown in the menus.';
      const markedOperations = Object.values(document.paths)
        .flatMap((path) => HTTP_METHODS.flatMap((method) => path[method] ?? []))
        .filter((operation) => operation.description?.startsWith(notice))
        .map((operation) => operation.operationId)
        .sort();
      expect(markedOperations).toEqual([
        'outOfProcessCaseClose',
        'outOfProcessCaseList',
        'vendorTaxProfileGet',
        'vendorTaxProfileHistory',
        'vendorTaxProfileSet',
      ]);
      expect(document.tags?.filter((tag) => tag.description?.includes(notice))).toEqual([
        { name: 'out-of-process-cases', description: `[Luồng phụ] ${notice}` },
      ]);
    });

    it('every operation has a short summary of its own, not its operationId split into words', () => {
      const words = (id: string) => id.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
      const problems = operations.flatMap((operation) => {
        const summary = operation.summary?.trim() ?? '';
        if (summary === '') return [`${operation.key}: no summary`];
        if (summary.length > 70) return [`${operation.key}: summary longer than 70 characters`];
        if (summary.toLowerCase() === words(operation.operationId ?? ''))
          return [`${operation.key}: summary = operationId`];
        return [];
      });
      const summaries = operations.map((operation) => operation.summary?.trim());

      expect(problems).toEqual([]);
      expect(new Set(summaries).size).toBe(summaries.length);
    });

    it('the schema generator still emits exactly these uuid and date-time patterns (an upgrade alarm)', () => {
      // If zod changes them, this fails first: the cleanup and the expectations below must then be reviewed together.
      for (const [schema, expected] of [
        [z.uuid(), GENERATED_UUID_PATTERN],
        [z.iso.datetime(), GENERATED_DATE_TIME_PATTERN],
        [z.iso.datetime({ offset: true }), GENERATED_DATE_TIME_WITH_OFFSET_PATTERN],
      ] as const) {
        expect((z.toJSONSchema(schema) as { pattern: string }).pattern).toBe(expected);
      }
    });

    it('uses OpenAPI 3.0 keywords only and no pattern that just repeats a uuid or date-time format', () => {
      // CP0-09: the expectation is independent of the cleanup code: literal generator patterns, counted directly.
      const problems: string[] = [];
      const patterns = new Set<string>();
      let formatted = 0;
      visit(document, '#', (node, at) => {
        if ('const' in node && typeof node.type === 'string') problems.push(`${at}: const`);
        if (typeof node.pattern === 'string') patterns.add(node.pattern);
        if (node.format === 'uuid' || node.format === 'date-time') {
          formatted += 1;
          if ('pattern' in node) problems.push(`${at}: pattern next to format ${String(node.format)}`);
        }
      });

      expect(problems).toEqual([]);
      // OPENAPI-EXAMPLE.1-F3: every keyword and shape, not only `const` (type arrays, propertyNames, numeric bounds…).
      expect(findOpenApi30Violations(document)).toEqual([]);
      expect(formatted).toBeGreaterThan(0);
      for (const generated of [
        GENERATED_UUID_PATTERN,
        GENERATED_DATE_TIME_PATTERN,
        GENERATED_DATE_TIME_WITH_OFFSET_PATTERN,
      ]) {
        expect(patterns.has(generated)).toBe(false);
      }
      // Business patterns stay, exactly these.
      expect([...patterns].sort()).toEqual([...BUSINESS_PATTERNS].sort());
    });

    it('shows credentials as short placeholders and never a token-like or secret-like example', () => {
      const examples: Array<{ at: string; value: unknown }> = [];
      visit(document, '#', (node, at) => {
        if ('example' in node) examples.push({ at, value: node.example });
      });
      const exampleAt = (suffix: string) => examples.find((example) => example.at.endsWith(suffix))?.value;
      const session = '/components/schemas/SessionTokenResponseDto/properties/data/properties';

      expect(exampleAt(`${session}/accessToken`)).toBe('<access-token>');
      expect(exampleAt(`${session}/refreshToken`)).toBe('<refresh-token>');
      expect(exampleAt('/components/schemas/RefreshTokenBodyDto/properties/refreshToken')).toBe('<refresh-token>');
      expect(exampleAt('/components/schemas/LoginBodyDto/properties/password')).toBe('<password>');
      const risky = examples.filter(({ value }) => {
        const text = typeof value === 'string' ? value : JSON.stringify(value);
        return /eyJ[A-Za-z0-9_-]{8,}|[A-Za-z0-9_-]{32,}|secret/i.test(text);
      });
      expect(risky).toEqual([]);
    });

    it('describes the guard answers of protected operations once, without internal codes', () => {
      const access = accessByOperation();
      const protectedOperations = operations.filter(
        (operation) => access.get(operation.operationId ?? '') !== 'public',
      );
      // A device route is answered by the device guard, whose 401 says so in words of its own.
      const descriptionsOf = (status: string) =>
        new Set(
          protectedOperations
            .filter((operation) => status !== '401' || access.get(operation.operationId ?? '') !== 'device')
            .map((operation) => operation.responses[status]?.description),
        );
      const leaks: string[] = [];
      visit(document, '#', (node, at) => {
        if (typeof node.description !== 'string') return;
        // D5 explicitly requires the decision reference in this exact notice.
        if (INTERNAL_CODE.test(node.description.replace(OUTSIDE_PRODUCT_SCOPE_NOTICE, ''))) leaks.push(at);
      });

      expect(descriptionsOf('401').size).toBe(1);
      expect(descriptionsOf('503').size).toBe(1);
      expect(leaks).toEqual([]);
    });
  });

  describe('wire messages and declared responses (H2b)', () => {
    const ERROR_ENVELOPE = { $ref: '#/components/schemas/ErrorEnvelopeDto' };
    const errorSchemaOf = (response: { content?: Record<string, { schema?: unknown }> } | undefined) =>
      response?.content?.['application/json']?.schema;
    /** Operations that read no path, query or body input, so no request can fail validation. */
    const WITHOUT_VALIDATION = [
      'currencyList',
      'deviceSessionGet',
      'employeeDashboardGet',
      'ghostSeatOptimizationSummaryGet',
      'healthGetLiveness',
      'healthGetReadiness',
      'itAdminDashboardGet',
      'managerDashboardGet',
      'meAvatarDelete',
      'meDepartmentTransferGet',
      'meDepartureNoticeGet',
      'meGet',
      'monitoringNoticeCurrentGet',
      'notificationMarkAllRead',
      'notificationUnreadCount',
      'onboardingChecklistGet',
      'operatingParameterList',
      'personalDataExport',
      'reportingCurrencyGet',
      'seatBaselineClose',
      'seatBaselineGet',
      'spendingApproverDashboardGet',
      'superAdminDashboardGet',
      'superAdminWatchGet',
    ];
    const NEW_422 = [
      'costCenterList',
      'employeeImportCancel',
      'employeeImportGet',
      'employeeImportPreviewRefresh',
      'employeeImportRowList',
    ];

    it('no mounted handler falls back to COMMON.SUCCESS, and the four named operations have their own message', () => {
      const reflector = app.get(Reflector);
      const messages = new Map(
        routeHandlersOf(app).map((handler) => [
          handler.operationId,
          reflector.get<string | undefined>(SUCCESS_MESSAGE_METADATA, handler.target as () => unknown),
        ]),
      );
      const fallbacks = [...messages].filter(([, message]) => message === DEFAULT_SUCCESS_MESSAGE).map(([id]) => id);

      expect(fallbacks).toEqual([]);
      expect({
        appUserList: messages.get('appUserList'),
        appUserGet: messages.get('appUserGet'),
        healthGetLiveness: messages.get('healthGetLiveness'),
        healthGetReadiness: messages.get('healthGetReadiness'),
      }).toEqual({
        appUserList: 'APP_USER.LISTED',
        appUserGet: 'APP_USER.RETRIEVED',
        healthGetLiveness: 'HEALTH.LIVENESS_CHECKED',
        healthGetReadiness: 'HEALTH.READINESS_CHECKED',
      });
    });

    it('declares 422 VALIDATION_ERROR on every operation with input, including the five that lacked it', () => {
      const without = operations
        .filter((operation) => !operation.responses['422'])
        .map((operation) => operation.operationId)
        .sort();
      const broken = operations
        .filter((operation) => NEW_422.includes(operation.operationId ?? ''))
        .filter(
          (operation) =>
            JSON.stringify(errorSchemaOf(operation.responses['422'])) !== JSON.stringify(ERROR_ENVELOPE) ||
            !operation.responses['422']?.description?.includes('VALIDATION_ERROR'),
        )
        .map((operation) => operation.key);

      expect(without).toEqual(WITHOUT_VALIDATION);
      expect(broken).toEqual([]);
    });

    it('declares the global rate limit (429 HTTP_TOO_MANY_REQUESTS) on all operations, public and protected', () => {
      const missing = operations
        .filter((operation) => {
          const response = operation.responses['429'];
          return (
            JSON.stringify(errorSchemaOf(response)) !== JSON.stringify(ERROR_ENVELOPE) ||
            !response?.description?.includes('HTTP_TOO_MANY_REQUESTS')
          );
        })
        .map((operation) => operation.key);

      // 344 at gói 7; 375 with MF-5 (ghost seats, usage), 381 with K4 withdrawal, the run by hand of G1–G4 and the four routes of the history; 378 with QĐ-111g (five Business Owner routes out, the responsibility transfer and the IT Admin list in); 374 with QĐ-110g (the four routes of the handover out); 375 with the flag of a machine account (P13) and 371 with QĐ-110m (the four routes of the service accounts out); 372 with MF2-G.1 (the lock of the mailbox for good, P28) and 371 with MF2-G.3 (the closing route of the IT Admin out, P4: the system closes the case); 366 with MF3-A.1 (the closing of a transfer and the four routes of the review of the new head out, P9); 367 with MF3-B.5 (the transfer of the person who asks while the grace lasts, P8); 369 with X-IT.3 (the hand-over of an IT Admin who leaves, P5: one route for a departure, one for a transfer). 372 with DS.2 (the list of software of a department: read, change, and the list of my department, P16 and P17); 376 with DS.3 (the proposals to add to it: propose, list, accept, reject, P18); 377 with RD.2 (the report of the SLA of the revocations, P22); 379 with RD.3 (the preview of a departure and of a transfer, P23); 376 with FX-2 (the list and the record of exchange rates and the setting of the reporting currency out); 378 with IN-1.3 (the count of the proposals waiting by department and the list of the assessments decided); 379 with IA-2.1 (the stock of the plans by what they give out); 383 with CO-1.2 (the list of contracts, the change of one, and the link and the unlink of a subscription); 384 with B2D-01 (the usage sources of the applications of a contract, for the IT Admin and Finance); 385 with US-1.2 (the series of the usage by period); 387 with US-1.3 (the software of one person and the detail of one software); 388 with US-1.4 (the history of the usage imports).
      // 404 with the sixteen of lane B (PL-1, PL-3, PF-1: the policies, the template of an import file, the picture and the work phone);
      // 398 once the six routes of the budget lines are gone (BG-2.3: a proposal is a file and an amount, a version one figure).
      // 407 once lane A (PI-1, PI-2: purchase invoices) and lane B (PL-1, PL-3, PF-1, BG-2.3) are merged.
      // 395 with PI-1.4 (the five routes of purchase invoices); 397 with PI-1.6 (Finance signs or returns one); 396 with PI-1.7 (Finance no longer records an invoice by hand); 397 with PI-2 (the periods that have no invoice); 400 with RC-1 (the cases of invoices that differ: list, read, close); 404 with RC-2 (the differences of the accounts at the vendors: list, decide; the cases outside the process: list, close).
      // 414 once lane B (FIX-LB1…LB4) and lane A (RC-1, RC-2: discrepancies of invoices and of vendor accounts, out-of-process cases) are merged again.
      // 418 with RV-1.3 (close a month, list the months closed, read one); 419 with RV-1.4 (sign one).
      // 422 with AD-1.2 (ask for an adjustment, list them, decide one); 423 with RV-3.1 (a head explains a Cost Center of a quarter).
      // 426 with FX-T9a (stop-collection requests: the holder asks, the IT Admin lists and completes).
      // 429 with QĐ-113c/e (the picture of a department: put and delete; the first placement of an employee).
      // 430 with the IT Admin route to reopen a closed-failed transfer revocation.
      // 431 with the Super Admin route that names the IT Admin who answers for a subscription (redesign wave 2).
      // 432 with the IT Admin route that raises the cap of activations of a license key (redesign wave 2).
      // 453 with redesign wave 2 routes (department IT substitutes, unplaced-work designations, device lifecycle, return tasks, activations, initial records, device software reads).
      // 459 with the six workspace routes of redesign wave 3.
      // 465 with the six routes of the lots of licenses.
      // 471 with the six routes of subscription-lines (W3 multi-line & seat ledger); 472 with F-16 missed-adjustment KPI.
      // 474 operations including ticket withdrawal and ticket detail routes.
      // 475 with ticket submission.
      // 477 with ticket need and spend decisions.
      // 479 with the two evidence-file routes of provisioning (PR #105).
      // 480 with auditActionList (audit action catalog).
      // 481 with policyDocumentGet (download published policy).
      // 482 with accessRequestTimingSummaryGet (KPI-2 median summary).
      // 483 with the Finance reconciliation route (W5a B8) and the three decision-analysis routes (W5a B7), minus the three legacy summary operations (W5a T6): 482 + 1.
      // 484 with decision-analysis feedback (W5a B9).
      // 486 with two invoice-reading routes (W5a B11): 482 + 4 in all for wave 5.
      // 488 with invoice-one-touch: purchaseInvoiceConfirmationChallengeCreate (B8) and exchangeRateList (B5).
      // 491 with budget-lite stock: stockReviewList, stockIdleTaskList, stockIdleTaskOutcome.
      // 495 with four evidence-file reads.
      // 497 with budget-review-v2 L2: budgetReviewFiguresGet and budgetReviewPeriodSignChallengeCreate.
      // 501 with budget-review-v2 L3: budgetAdjustmentRequestCreate, budgetAdjustmentRequestList, budgetAdjustmentRequestDecline, budgetAdjustmentTransferChallengeCreate.
      // 503 with budget-review-v2 L4: budgetVersionIssueChallengeCreate and budgetVersionIssue.
      // 505 with invoice-period L1b: invoiceTaskList and invoiceTaskGet.
      // 504 with don-code A1 (X-4): removed budgetAdjustmentDecide.
      // 505 with d1-so-lieu (B): added budgetCycleCarriedOverList.
      // 506 with the BM-10 form check.
      // 507 with D2 branch B: added departmentSuccessorCandidatesList.
      // 508 with D1c Neon N2: added budgetAdjustmentRequestAttachmentDeclare.
      // 509 with the BM-12 template for a budget version.
      // 510 with BM-12 precheck.
      // 516 with the three cycle attachment routes, the two cycle templates and the BM-13 check.
      // 517 with D1c P2: added budgetCycleCeilingDocumentAiCheck.
      // 507 with D3 A-req (R12): removed the 10 case-B proposal / assessment / catalog-link routes.
      // D3-B adds the department cycle list and the review explanation attachment declaration.
      // D6 A replaces two general completion operations with nine typed operations.
      // D6 C adds workspace-change and cancellation and removes the historical outcome operation.
      // D6-J adds personalDataExport (GET /me/personal-data) and spendingApproverDashboardGet (GET /dashboards/spending-approver).
      // D6-I2 adds deviceUsageCorrectionCreate (POST /devices/{id}/usage-corrections).
      // D6-B splits POST /purchase-invoices and /preview into eight typed operations (-2 + 8 = +6).
      // D7 adds purchaseInvoiceTaxReclassify (PATCH /purchase-invoices/{id}/tax-split) and employeeHireDateCorrect (POST /employees/{id}/hire-date-corrections).
      // D7-R1 adds savingsSummaryGet (GET /savings-summary).
      expect(operations).toHaveLength(531);
      expect(missing).toEqual([]);
    });

    it('QĐ-111an: says nothing of a rate, a conversion at a rate or a missing rate outside invoice-one-touch FX routes', () => {
      const STALE =
        /RATE_MISSING|NO_RATE|EXCHANGE_RATE|exchange rate|at the rate|rate entered|rate missing|no rate for/i;
      const FX_OPERATION_IDS = new Set([
        'exchangeRateList',
        'purchaseInvoicePreviewForRequest',
        'purchaseInvoicePreviewForSubscription',
        'purchaseInvoicePreviewForSeatPurchase',
        'purchaseInvoicePreviewForLicenseLot',
        'purchaseInvoiceSubmitForRequest',
        'purchaseInvoiceSubmitForSubscription',
        'purchaseInvoiceSubmitForSeatPurchase',
        'purchaseInvoiceSubmitForLicenseLot',
        'purchaseInvoiceResubmit',
      ]);
      const fxPathPrefixes = new Set<string>();
      for (const [pathKey, item] of Object.entries(document.paths ?? {})) {
        for (const [methodKey, op] of Object.entries((item ?? {}) as Record<string, { operationId?: string }>)) {
          if (op?.operationId && FX_OPERATION_IDS.has(op.operationId)) {
            fxPathPrefixes.add(`#/paths/${pathKey}/${methodKey}`);
          }
        }
      }
      const isAllowedFxNode = (at: string): boolean => {
        for (const prefix of fxPathPrefixes) {
          if (at === prefix || at.startsWith(`${prefix}/`)) return true;
        }
        return /#\/components\/schemas\/ExchangeRate|\/properties\/exchange(?:\/|$)|\/properties\/reasons\/items\/enum/.test(
          at,
        );
      };
      const stale: string[] = [];
      visit(document, '#', (node, at) => {
        if (isAllowedFxNode(at)) return;
        for (const [key, value] of Object.entries(node)) {
          if (typeof value === 'string' && STALE.test(value)) stale.push(`${at}/${key}`);
        }
      });

      expect(stale).toEqual([]);
    });

    it('keeps the account lockout branch next to the global limit where both can answer 429', () => {
      const description = (id: string) =>
        operations.find((operation) => operation.operationId === id)?.responses['429']?.description ?? '';

      for (const id of ['authLogin', 'meChangePassword']) {
        expect(description(id)).toContain('AUTH.LOGIN_TEMPORARILY_BLOCKED');
        expect(description(id)).toContain('HTTP_TOO_MANY_REQUESTS');
      }
      for (const id of ['authRequestPasswordReset', 'authResetPassword']) {
        expect(description(id)).toContain('HTTP_TOO_MANY_REQUESTS');
        expect(description(id)).not.toContain('AUTH.LOGIN_TEMPORARILY_BLOCKED');
      }
    });

    it('no mounted route opts out of the global throttler, so the 429 above is true everywhere', () => {
      const skips = (target: object) =>
        Reflect.getMetadataKeys(target).some(
          (key) => typeof key === 'string' && key.startsWith('THROTTLER:SKIP') && Reflect.getMetadata(key, target),
        );

      expect(routeHandlersOf(app).filter((handler) => skips(handler.target) || skips(handler.controller))).toEqual([]);
    });

    it('says, on the two tables of wasted seats, which department the filter reads, with no internal code in the words', () => {
      const departmentFilter = (path: string): string => {
        const parameters = (document.paths[path]?.get?.parameters ?? []) as { name?: string; description?: string }[];

        return parameters.find((parameter) => parameter.name === 'departmentId')?.description ?? '';
      };
      const recommendations = departmentFilter('/api/v1/ghost-seat-recommendations');
      const seatStates = departmentFilter('/api/v1/ghost-seat-seat-states');

      // The recommendations are filtered by the department that owned the seat when it was recommended, the seat states by where the holder is now.
      expect(recommendations).toContain('owned the seat when it was recommended');
      expect(recommendations).toContain('not where the holder is placed now');
      expect(seatStates).toContain('placed in this department today');
      expect(seatStates).toContain('not the department of a recommendation');
      expect([recommendations, seatStates].filter((description) => INTERNAL_CODE.test(description))).toEqual([]);
    });

    it('B2B-03: says that SOON runs to the last day of the period and EXPIRED starts after it, not after the deadline to cancel', () => {
      const wording: string[] = [];
      visit(document, '#', (node) => {
        const description = (node as { description?: unknown }).description;
        if (typeof description === 'string' && /\bSOON\b/.test(description)) wording.push(description);
      });
      // The expiry filter of the list, the field of a row and the description of the list itself.
      expect(wording.length).toBeGreaterThanOrEqual(3);
      expect(
        wording.filter((description) => !description.includes('last day') || /past the deadline/.test(description)),
      ).toEqual([]);

      const daysLeft: string[] = [];
      visit(document, '#', (node, at) => {
        const description = (node as { description?: unknown }).description;
        if (at.endsWith('/daysLeft') && typeof description === 'string') daysLeft.push(description);
      });
      expect(daysLeft.length).toBeGreaterThan(0);
      const kinds: string[] = [];
      visit(document, '#', (node, at) => {
        const description = (node as { description?: unknown }).description;
        if (at.endsWith('/deadlineKind') && typeof description === 'string') kinds.push(description);
      });
      expect(kinds.length).toBeGreaterThan(0);
      // Once EXPIRED the kind is the one of the last day: not only the renewal or the end day, also the payment day and the deadline itself.
      expect(kinds.filter((description) => !/once EXPIRED, the last day of the period/.test(description))).toEqual([]);
      expect(
        daysLeft.filter(
          (description) => !description.includes('once EXPIRED it counts from the last day of the period'),
        ),
      ).toEqual([]);
    });

    it('keeps the guard and unavailable codes the client already handles (Q8)', () => {
      const guard503 = operations.find((operation) => operation.operationId === 'meGet')?.responses['503'];
      const login503 = operations.find((operation) => operation.operationId === 'authLogin')?.responses['503'];

      expect(guard503?.description).toContain('TOKEN_VERIFICATION_UNAVAILABLE');
      expect(guard503?.description).toContain('SERVICE_UNAVAILABLE');
      expect(login503?.description).not.toContain('TOKEN_VERIFICATION_UNAVAILABLE');
    });
  });
});
