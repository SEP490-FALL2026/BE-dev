# EGM codebase-details (Sonnet) — D1c 1.0 (resumed after rate limit)
Verified: send flow/locks, routes, enum + 5 CHECKs (only 20261103140100), carriedOverRowsOf shape, cycle routes/table (uuid, annual_ceiling_minor), adjustment submit/write + strict DTO, d1b names, exceljs dep.
BLOCKER 1 trigger budget_attachment_guard() (migration.sql:92-187) hard-codes targets (insert, immutability, set-once, transitions, target lock) — must CREATE OR REPLACE in …7100/…7200 + M VDs (55000).
BLOCKER 2 CHECKs need exact owner set per target; removed_target for CYCLE; uploaded_target; ADJUSTMENT_REQUEST needs binder like ProposalAttachmentBinder; 7-day expiry for unattached.
MAJOR 3 consumers of target: types.ts, dto.ts (z.enum ×2), completion.service ternary + assertTargetRole, link.service assertCanRead, repo, mapper, expiry, removal, prisma relations.
MAJOR 4 declare routes are per-target (no target body field) — new routes/operationIds, per-target limits (1 CYCLE, 5 ASK), extension restrictions.
MAJOR 5 formAttachmentId: ATTACHED + removedAt null; repo lookup; read outside tx (d1b pattern).
MAJOR 6 send body breaking: seed, mf4 flow, budget-versions integration, flow-budget support; route-codes registry; openapi example manifest; RawResponse for xlsx; openapi-presentation count 505; api-collection-registry; vi/en catalogs.
MAJOR 7 template: reuse ImportTemplateService.workbookOf pattern, @RawResponse + StreamableFile + attachmentDisposition; formula without cached result; 200-row cap ⟹ BM-12 cap / TOO_MANY_LINES.
MAJOR 8 reuse: also normalizeLabel/cellText; FormProblemKind closed union (widen or separate); BM10 size consts private; new codecs/tokens; readProposalFormBytes / ProposalFormService.read; uploadedForm PROPOSAL-only; error naming + registry; requireVnd private.
MAJOR 9 ASK: lock order + read outside; reuse budget.dto formAttachmentId helper; wire strictObject change + N+1; approver read permission new; repo formLines; removal never.
MAJOR 10 formCheck visibility vs budgetRecordView (head sees AS_LAST_SENT once sent) — C-11 contradicts.
MAJOR 11 AI: no PDF_TEXT-only selector (read_document falls back to OCR) — new flag; Field format doesn't exist (service returns Span, BE types VERIFIED via invoice-span.policy) — redefine; new prompt/schema/parser/contract files; body limits; PDF-only media type; amount normalisation owner.
MAJOR 12 BE client: new readCeilingDecision + schema; classify DOCUMENT_UNREADABLE only for invoice path; simulated client, breaker; invocation recorder/budget; module boundary (ai-assist/public API or port); file fetch/base64 5 MiB.
MAJOR 13 eval: token/sources/cases.jsonl/pytest; PDF generator (reportlab) dependency; VERIFIED computed in BE ⟹ eval must run BE-side.
MINOR 14–16 wording, tests (55000 guard), migration style.
