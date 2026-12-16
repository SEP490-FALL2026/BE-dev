# EGM implementation-readiness (Sonnet) — D2 0.6 — 14/12/2026
Verdict: not ready. 3 critical, 8 major, 8 minor.
C1 0.5 not in tree, only via git show HEAD~1 (breaks); PROMPT-NEON.md still 0.5 (one branch, 4 migrations, §8); no precedence rule. Fix: freeze SPEC-0.5.md/PLAN-0.5.md or cite SHA, list superseded sections, "0.6 wins", rewrite prompts per branch.
C2 A3 closureDue needs RequestsApi.openOldDepartmentGrantsOf from A5; A-5/A-8 notification asserts need A6; CI milestone after A5 would be red. Reorder or temp stub.
C3 A10 (drop columns+Prisma) before A11 seed breaks tsc; readers of dropped columns scattered (transferWindows raw SQL; revocationWindows param); A2 removes param keys before readers gone. Order A0,A1,A3,A6,A5,A4,A7,A8,A9,A11,A2,A10; param removal last with A10; git grep 0 hits gate before A10.
M1 §3.4 "coder chọn chỗ đọc" — specify read (license_assignments by request) + pseudo-code.
M2 A-12/MUT-A11 untestable ("hành vi cũ"); departure fixture, concrete verdict.
M3 TRANSFER_EFFECTIVE interface, "không áp dụng" result, liveTaskStatus type, EXTEND cancel meaning, group-request VD, notification codes, audit fields.
M4 A-19 can't kill MUT-A12 (due = effective); use A-6 (due 16/12 vs effective 14/12); redefine mutation "SLA uses effectiveOn instead of due_on".
M5 migration: list constraints/indexes/triggers by grep of migrations; function bodies (prosrc) referencing dropped columns; no silent CASCADE; A-21 harness.
M6 open-ended file lists ⟹ false stops; offboarding.dto in B5; seed locations; snapshot typo; A3 path after A0; B7 files; IMPACT.md authority.
M7 VD-33 missing; B-33 number clash; VD-34/35 unspecified.
M8 A-18 per-unit expected values.
Minor: PROGRESS names; 0.7 typo + Đợt 1 SPEC path; A0 scope (class renames?); A-15 strict schema; level mismatches + B-1 inclusive counting formula; snapshot [] for zero rights; optional words; acceptance greps; §3.1.2 who sets EFFECTIVE.
B dependency: if B finishes before A merges say wait; migration-order red before rebase expected; B must not edit parameter-definitions.
