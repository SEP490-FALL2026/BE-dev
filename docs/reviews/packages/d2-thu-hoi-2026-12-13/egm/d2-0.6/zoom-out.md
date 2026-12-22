# EGM zoom-out (Sonnet) — D2 SPEC/PLAN 0.6 — 14/12/2026

Major
1. Branch A mixes four jobs: core grace removal (A1,A2,A3,A5,A6, minimal A7, SLA TRANSFER due, seed) vs R-49/K1 deletion (A4) + column drop (A10) vs 0.5 scope (A9 PC return, SLA TASK unit). Suggest A-core first (stop writing grace, keep columns), A-cleanup (A4 then A10), move A9 + SLA TASK to B / separate.
2. Late-grant listener + pendingOldGrants + openOldDepartmentGrantsOf is heaviest new machinery and SPEC leaves "coder chọn chỗ đọc". Cheaper: hourly sweep reconciles EFFECTIVE unclosed transfers — current personal rights from fromDepartment without TRANSFER reason ⟹ open with due max(effectiveOn,today) (≤1 h lag). Keep pendingOldGrants from the same sweep read / reshaped regrantsPendingOf.
3. revocationDueOn on transfer APIs adds LicensingApi fn + shared-file edits; goal only needs grace removal (due = effectiveOn already exposed). Move to B or assert only on list/detail.
4. Per-assignment late-grant notification key not in D14-16; send nothing for late grant.
5. B scope vs 30/12: B1,B2 required; B3 next; B4,B5 first to slip; B6 (tests for existing behavior) cut. Write priority rule into PLAN.

Minor
6. A0 rename as its own tiny PR; rewrite grace comments only in touched files.
7. Migration §3.9 deletes parameter_values (data step, contradicts D14-27); recreating limit_exemption CHECK is cosmetic — leave CHECKs, drop value from TS union only.
8. Too many CI MUTs: keep A4/A5, A6/A7, A11; fold A8, A9, A12, A14, A15 into unit tests.
9. Delete grace-only integration specs rather than rewrite 12 files.
10. Seed: one record per state, docs only where they mention grace.

Nits: transferRevocationDueOn ok; audit catalog keep ok; TRANSFER_EFFECTIVE cause ok (don't extend); confirm snapshot_before non-null for zero-rights transfer; keep DepartureDeadlineService signature.

Suggested order: A0 PR → A-core → A-cleanup → B1,B2 → B3 → B4,B5; PC return + SLA TASK separate. Goal diff ≈ 40–50 src files.
