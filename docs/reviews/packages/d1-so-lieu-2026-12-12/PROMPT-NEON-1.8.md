# PROMPT cho Neon — Đợt 1 `1.8-fix`: sửa theo review điều phối (R-2) trên `feat/d1-so-lieu`

> 14/12/2026. Căn cứ [`REVIEW.md`](REVIEW.md) cùng thư mục. SPEC 1.7 §8–§9 và LUẬT CỨNG của `PROMPT-NEON.md` vẫn áp. Không mở nhánh mới.

## Việc

1. `git fetch origin && git switch feat/d1-so-lieu && git pull --ff-only && git rebase origin/dev` (dev đã có bản sửa PDF #217 ⟹ `D-1` hết). Xung đột chỉ ở tệp đăng ký/manifest
   hay `openapi.json`/`docs/generated/*` ⟹ giữ cả hai phía, sinh lại bằng `pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`; xung đột ở tệp nghiệp vụ ⟹ dừng phiên.
   Push `git push --force-with-lease` (chỉ nhánh này).
2. **R-2** — `src/modules/requests/spend-approval-view/next-year-budget.policy.spec.ts`: thêm ca trần 1.000.000.000, dự phòng 100.000.000, Σ APPROVED 800.000.000,
   Σ PENDING_SPEND của Request khác 80.000.000, Request này 30.000.000 ⟹ `ceilingRemainingAfterMinor` = −10.000.000, `ceilingWarning` true. Kiểm: thay `ceiling.pendingOtherAllMinor -`
   bằng `0n -` ⟹ ca mới đỏ; hoàn tác.
3. Không đổi mã `src/` nào khác; không sửa kỳ vọng có sẵn. Lệnh máy SPEC §8 cho spec đã sửa.
4. Push; `gh workflow run ci.yml --ref feat/d1-so-lieu` và `gh workflow run nightly.yml --ref feat/d1-so-lieu -f ref=$(git rev-parse HEAD)`. **Đạt** = CI 8/8 + nightly 6/6.
   Không chạy lại MUT CI (code không đổi).

## Báo cáo

Thêm vào `PROGRESS.md`: dòng "1.8-fix" (commit, đột biến chết, link CI + nightly), đóng `D-1`. Một dòng `logs.txt`: `<dd/mm hh:mm> feat/d1-so-lieu <SHA 7> <CI> <nightly x/6> <số D-n>`.
