# EGM design (Sonnet) — D1c 1.0
F1 (Major/Blocker) reading xlsx from storage inside send tx holding cycle FOR UPDATE (version.service.ts:63-89) — d1b reads outside tx (proposal-form.service.ts:84). Fix: read+parse before tx, pure check inside tx after locks, re-verify attachment id/key; storage outage = 503 not FILE_UNREADABLE.
F2 (Major) AiServiceClient private to AiAssistModule (ai-assist.module.ts:89-103); ai-assist T6 imports budgets T5 — budgets calling AI = upward import. Put capability in ai-assist (invocation records, queue, breaker, budget); route 202 + poll or capped deadline (client default 120 s); store result via port.
F3 (Major) form_warnings frozen at send but carried rows live; ceiling warnings computed on read — inconsistent. Fix: persist facts, compute warnings on read (+ decision judge), or label snapshot; clear form_lines on edit in CHANGES_REQUESTED.
F4 (Major) double entry; options: file sets base, or BASE_MISMATCH → warn, or TEMPLATE_STALE via figures hash.
F5 (Major) BM10-<row> shifts on proposal resubmit; snapshot hash; CS-<requestId> uniqueness; lock column/protect sheet; blank code on Chạy sang.
F6 (Major) attachment CHECKs: num_nonnulls(owners) <= 1 + per-target rule; recreate once in phase 1 for both targets; NOT VALID + VALIDATE; removed_target_check for CYCLE; partial unique index 1 file/cycle; ≤4 evidence enforcement; README/ADR.
F7 (Major) ASK read outside tx (precheck → read → write re-verify); ProposalFormService.uploadedForm only PROPOSAL — needs generalising.
F8 JSON schemaVersion, size cap; ceiling_document_check stores AI span/text — retention/purge rules.
F9 CEILING_AI_TRUSTED constant untestable — store as parameter/eval record; test both branches.
F10 idempotency: send retries, form-check preview inconsistency documented; ceiling check dedupe/in-flight guard.
F11 xlsx parse CPU bound — cap; carriedOverRowsOf org-wide under cycle lock — filter by CC / call outside tx.
F12 round-trip VD (template → read = 0 problems, 0 warnings).
