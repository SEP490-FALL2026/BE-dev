# EGM zoom-out (Sonnet) — D1c SPEC 1.0 — 14/12/2026 (SPEC text only, no code search)

Major
1. Phase 2 first to cut; pre-agree cut line (phase 1 not merged by ~22/12 ⟹ drop phase 2). Cheaper: smoke eval ~5 PDFs, ship CEILING_AI_TRUSTED=false by default; §6 "eval fails" = default.
2. Collapse 5 warning codes into one diff structure {lineCode, kind CHANGED|MISSING|ADDED, expected, actual, reason}; one parametrised test.
3. Too many blocking codes: keep BASE_MISMATCH + RESERVE_MISMATCH; drop BASE_SUM/TOTAL_ROW (formulas; cached result fragility — read cached value, don't recompute). Cut seat/price/months columns (informational, never consumed).
4. Derive Nguồn from code prefix (CS-, CP-, BM10-, else Finance thêm) — no Nguồn validation.
5. New ADJUSTMENT_REQUEST target forces recreating 5 CHECKs (highest-risk migration). Alternative: form_attachment_id/attachment_ids on request, files as PROPOSAL-like uploads. If kept: do ADJUSTMENT_REQUEST + CYCLE CHECK rewrite once in phase 1.
6. form-check preview droppable (send 422 already returns problems); version form_lines / adjustment form_lines stored without reader — store warnings + count only.
Nits: 7 build template on exceljs already used (verify dep); 8 don't move cell helpers (touches 1b code) — export in place; 9 merge CEILING_UNREADABLE into CEILING_NEEDS_CHECK; 10 reuse VERSION attachment guard; 11 ~12 tests instead of 23; 12 budget a day for AI repo pipeline.
Cut order: phase 2 → form-check → form_lines storage → helper move → seat/price/months + extra blocks → keep ASK+BM-10 and BM-12 gate.
