# Review lượt 2 — gói bằng chứng IT có tệp (Bảo), 03/12 tối

Nhánh `feat/it-evidence-file-required` tip `6b3cb4212` (Bảo push 18:20). Lượt 1: `coordinator/2026-12-03c/REVIEW-BAO-FIX-R1-opus.md` (A1–A5 đúng). Lượt này kiểm phần
đổi sau `b58427726`: merge `9fab84efd` (dev tới #147) + commit `6b3cb4212`.

## Kết luận

**Code đúng; chưa mở PR được** vì nhánh chưa gộp `dev` mới (#148, #149) và **chưa có CI nào trên tip** (CI xanh cuối là `47059123142` trên `2df6b51c7`, trước lần gộp).

## Đã kiểm

| Mục                                       | Cách kiểm                           | Kết quả                                                                                                                                                                                                                                                 |
| ----------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gỡ xung đột khi gộp #145                  | `git show --remerge-diff 9fab84efd` | Đúng: giữ S06–S08 (của #145) + S09 (của nhánh). `EXPECTED_COUNTS.saasIssues = {NEW 2, IN_PROGRESS 2, WAITING_PROVIDER 1, RESOLVED 2, DUPLICATE 2}` khớp yêu cầu. Spec fixture/steps đổi thành 9 ca; ca trùng `it.each` S08→S01, S09→S02                 |
| S09 hợp lệ                                | fixture `service.ts`                | S09 `NV-DES1` `figma-professional` trùng S02 cùng người cùng gói, S02 `NEW`; bước `DUPLICATE` chỉ chạy từ `NEW` và tải tệp `SAAS_ISSUE_EVIDENCE` (`saas-issues.steps.ts:133-143`)                                                                       |
| Seed đóng phiếu có tệp                    | `saas-issues.steps.ts:108-120`      | chuyển `RESOLVED` kèm `evidenceDocumentIds` (Q-6) — S05, S07 không gãy seed                                                                                                                                                                             |
| `ghost-seat-offboarding` (yêu cầu lượt 1) | `git show 6b3cb4212`                | Ba chỗ gọi `/revocations` và `/mailbox-lock` kèm tệp; thêm assert audit `ACCOUNT_LOCK_RECORDED`/`MAILBOX_LOCK_RECORDED` ghi đúng `evidenceDocumentIds`; assert G2 cũ giữ nguyên. Đúng, không nới test                                                   |
| Test của #148 sau khi gộp                 | grep 4 spec integration của #148    | Đều gọi `h.complete(...)` qua chuỗi harness `Return/Expiry/Group → … → RequestHarness → ProvisioningHarness`; `ProvisioningHarness.complete` tự đính tệp (`evidencePool.withFiles`, `provisioning-harness.ts:270-273`) ⟹ không gãy vì luật tệp bắt buộc |
| Gộp với `dev` hiện tại                    | `git merge-tree origin/dev <nhánh>` | Xung đột **chỉ** `docs/generated/module-graph.md` (file sinh)                                                                                                                                                                                           |
| Gộp với `feat/plan-switch`                | `git merge-tree`                    | Có xung đột — đúng dự kiến, Neon xử ở Đợt 2 sau khi gói này vào `dev`                                                                                                                                                                                   |

## Còn thiếu (Bảo làm, theo `MSG-bao-evidence-r2.md`)

1. `git merge origin/dev`; xung đột `module-graph.md` ⟹ chạy `pnpm arch:graph` + `pnpm arch:routes`, không sửa tay.
2. CI 8/8 + nightly (chỉ đỏ đúng 7 ca như run `47051386855`).
3. Báo cáo `NOTE MD/logs-bao-fix-r1.txt` (SHA, run id, ca đỏ nightly).

Khi có ba mục trên: điều phối kiểm lại nhanh diff merge + CI ⟹ mở PR vào `dev`.
