# EGM inventive (Sonnet) — D1c 1.0 (SPEC + DECISIONS only)
F1 Double entry base/reserve in UI + Excel ⟹ 422 loop. Option: form-check returns suggestedBaseMinor; explicit "apply base from BM-12" action (re-run ceiling/FB-07, audit). Else Owner accepts double entry with preview.
F2 Template stale: version id/reserve stamped; resend creates new version id? HEADER_MISMATCH; carried rows change. Option: hash/generatedAt in hidden cell ⟹ TEMPLATE_STALE warning; tolerant Phiên bản check.
F3 Blocking overlap: compute Số cơ sở/Tổng server-side (formula cells informational) ⟹ drop BASE_SUM/TOTAL_ROW; cached result risk.
F4 Warnings never acknowledged by approver ⟹ acknowledgedWarningCodes in decision; AI trust flag as code constant ⟹ data from eval report; side-by-side AI vs typed.
F5 ASK needs full BM-10 for small amount ⟹ prefilled ASK template / default amount from total; threshold contradicts D14-46.
F6 depends on unmerged 1b; helper move first commit.
F7 resend overwrites form_lines (history lost); replacing CYCLE file must clear stored check; Finance thêm rows must leave Mã dòng empty.
