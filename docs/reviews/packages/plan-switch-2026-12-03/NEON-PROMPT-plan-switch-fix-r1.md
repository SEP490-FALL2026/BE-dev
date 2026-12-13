# Prompt sửa lượt 1 — gói đổi gói (plan-switch) sau review Opus 03/12

> **Người làm: Owner (qua Neon).** Dán nguyên văn. Phiên bản: **plan-switch-fix-r1 1.1** (đã qua 1 review Opus); SPEC/PLAN **2.2**. Demo 07/12/2026.
> **Hai đợt:** Đợt 1 làm ngay trên nhánh hiện tại. Đợt 2 **chỉ làm khi điều phối báo** `#145`, `feat/it-evidence-file-required`, `fix/f1-boundary-month` đã vào `dev`.

Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## Đọc trước

- Review: `docs/reviews/packages/plan-switch-2026-12-03/REVIEW-CODE-opus.md` (trên `origin/dev` sau khi PR tài liệu merge; hoặc
  `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/plan-switch-2026-12-03/REVIEW-CODE-opus.md`) — bảng AC, I-1…I-4, Minor.
- Mọi luật của prompt gốc `docs/reviews/coordinator/2026-12-03/NEON-PROMPT-plan-switch.md` và SPEC/PLAN 2.2 giữ nguyên.
- Skill: `superpowers:receiving-code-review`, `superpowers:test-driven-development`, `superpowers:systematic-debugging` khi đỏ lạ, `superpowers:verification-before-completion`;
  repo `be-quick-check`.

Nhánh `feat/plan-switch`, worktree `D:/FPT/FALL2026/Code/plan-switch`.

## LUẬT CỨNG

1. Không đổi nghiệp vụ ngoài SPEC 2.2 ⟹ ghi `D-n "cần Owner"` vào `OVERNIGHT-DECISIONS.md` của gói, giữ hành vi cũ.
2. Refactor giữ mọi kiểm tra cũ (liệt kê trong commit message). 3. Test lỗi assert `error.code`; spec cạnh file.
3. Không nới test/gate/manifest, không xóa test (giữ cả spec mock hiện có), không `.skip`/`.only`; đỏ ⟹ lưu vá WIP, không commit code đỏ; không `git stash` chéo worktree.
4. Tự đọc `git diff` và kiểm từng mục trước khi ghi `xong`.
5. Kiểm nhanh theo `be-quick-check`; không chạy `pnpm check`/`test:http`/integration đầy đủ local; CI GitHub sau commit cuối (`gh workflow run ci.yml --ref feat/plan-switch`).
6. Commit nhỏ tiếng Anh có mô tả, không attribution AI. Push nhánh mình; **không force push**; đồng bộ `dev` bằng `git merge origin/dev` (không rebase); không PR, không push
   `dev`/`main`, không deploy. File sinh (`openapi.json`, `docs/generated/*`) không sửa tay — xung đột thì lấy bản `dev` rồi chạy lại
   `pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`.

## Đợt 1 — làm ngay

1. **I-3 OpenAPI + FE-NOTES:** khai mã lỗi mới của gói (GH-4, `SWITCH_SOURCE_INVALID` + `reason`, `SWITCH_SAME_SUBSCRIPTION`, chặn Request tiếp tục khi đang đổi gói…) trên **mọi** route
   phát ra chúng, tối thiểu: `POST /access-requests`, `POST /access-requests/drafts/{id}/submission`, `POST /access-requests/{id}/resubmission`, `POST /request-tickets`,
   `POST /access-requests/renewals`, route cấp (đối chiếu từng route với code ném lỗi). Cập nhật `test/support/openapi-example-route-codes-requests*.ts`/manifest nếu gate đòi — không nới.
   Sửa `FE-NOTES.md` cho đúng code: tên khóa `details`, danh sách `reason`, đường dẫn route Request tiếp tục, `provisioningType`. `pnpm openapi:export` không drift.
2. **I-4 test còn thiếu (20 AC, AC-1…AC-20, SPEC §11):**
   - **AC-14:** một integration DB thật theo mẫu `test/integration/budgets/k1-early-end-commitment-release.integration-spec.ts`. Quyền Plus `K1` phải sinh từ Request **có cam kết**
     (`budget_commitments.seat_monthly_minor` có giá trị) — **không** dùng quyền baseline (baseline luôn trả 0, ca (b) sẽ xanh vô nghĩa). Cấp Request Team khai thay ⟹ hệ thống mở tác vụ
     `source = PLAN_SWITCH`. Hoàn tất qua route thật với `completion: 'RENEWAL_CANCELLED'`, `paidThroughOn`, `accessState: 'UNTIL_PAID_END'`, `k1Checklist` biến thể
     `STILL_EMPLOYED` (helper `test/support/k1-checklist.ts`). (a) `K1` tháng: Request Plus 3 tháng × 500.000, `paidThroughOn` = ngày cuối tháng 1 ⟹ `released_minor` = 1.000.000 và sổ
     có đúng một dòng `REVOKED`. (b) `personal_commitment_months = 12` ⟹ `released_minor = 0`, không có dòng `REVOKED` cho năm của `paid_through_on`. Dùng **ngày cố định trong
     `h.year`** (CI chạy tháng 12, ngày tương đối sẽ vượt năm). Ghi phép tính số mong đợi trong comment; `afterRevocation` ra số khác ⟹ **dừng, báo**, không sửa assert cho khớp.
   - **AC-16** `liveSuccessorOf` trên DB thật: X mở ⟹ X; `RENEWAL_CARRY` kỳ mới `valid_from` tương lai ⟹ bản ghi mới; kỳ mới đã bắt đầu ⟹ bản ghi mới; Request tiếp tục ⟹ bản ghi đó;
     `HANDOVER` sang người khác ⟹ null; X hết, không nối ⟹ null; bản ghi failed/cancelled bị bỏ qua. **Giữ** `live-successor.repo.spec.ts`.
   - **AC-7:** integration — từ chối hoặc rút Request đổi gói ⟹ quyền Plus còn mở, 0 tác vụ thu hồi. **AC-6:** assert `due_on` = ngày cấp + 2 ngày làm việc. **AC-2:** assert
     `fromPlan.name` và `fromPaidThroughOn` khác null (gói cũ `K1`).
   - Sửa bảng AC trong `PROGRESS.md` cho **đúng số AC của SPEC 2.2** và trạng thái thật.
3. **AC một phần — test sát SPEC:** AC-11 dựng **một thuê bao hai dòng** thật (không đổi `plan_id` bằng SQL); AC-17 chạy song song với **luồng ghi nghỉ việc MF-2 thật** nếu harness cho
   phép — không được thì ghi D-n lý do.
4. **Minor:**
   - Thông báo "cần thu hồi tay" khi phòng không có IT phụ trách ⟹ báo Super Admin chỉ định (tiền lệ trong code: `tellNewRevocationTask`).
   - Mục phiếu `SWITCH_SOURCE_INVALID` phải giữ `reason` trong `details`.
   - `chains?` (DI tùy chọn làm tắt im lặng chặn cùng thuê bao) ⟹ tham số constructor bắt buộc; sửa mock test.
   - `planSwitch` ở danh sách (SPEC §5 dòng 209): thêm vào `assessment-queue`, `spend-queue`/`spend-approvals`, `grant-queue`, `request-history` (của tôi), nạp theo lô (không N+1).
     Không kịp ⟹ ghi `D-n "cần Owner"` + FE-NOTES.
   - **Gửi lại Request tiếp tục trễ:** SPEC 2.2 **không** miễn GH-4 khi gửi lại (§3.2 dòng 119; miễn chỉ ở `redirect`, §3.1 dòng 110, AC-19). **Không sửa code**; ghi
     `D-n "cần Owner"` (review M-3).
   - Bỏ M-1/M-7/M-8 (Consider). Nit rẻ: JSDoc `assignment.service.ts:614-619`; summary R54 `requests-extra.ts:108` đổi `ENG5` ⟹ `NV-ENGH`.
   - Chạy lại `pnpm openapi:export` sau mọi thay đổi DTO/route.
5. CI xanh mọi job sau commit cuối, trừ `seed-rerun` đỏ đúng chữ ký `EXCLUDED 22→24 / INACTIVE 5→3` (nợ theo giờ — hết sau khi `#145` vào `dev`). Báo điều phối.

## Đợt 2 — chỉ khi điều phối báo 3 nhánh kia đã vào `dev`

1. `git fetch origin && git merge origin/dev`.
2. **I-1 (F-1 chuyển thư mục):** sửa **mọi** import cũ (kể cả test mới của Đợt 1) sang `licensing/seat-history/`; tối thiểu `provisioning-holder.service.ts:18`,
   `provisioning-replacement.service.ts:6`, `revocation-open/live-successor.repo.spec.ts:2`. `git grep -n "assignment/assignment-chain.repo\|assignment/assignment-seat-month.repo"` phải rỗng.
   Xung đột `module-graph.md`, `requests/README.md` theo luật 7.
3. **I-2 (bằng chứng IT bắt buộc tệp):** `plan-switch-provisioning.integration-spec.ts` dùng `new RequestHarness(24)` và hoàn tất qua `h.complete` (kèm tệp). Test mới AC-14/AC-16/AC-7 cũng
   kèm tệp — nhánh evidence bắt tệp **cả khi hoàn tất thu hồi** (`revocation-tasks.controller.ts:46`, `EVIDENCE_FILE_REQUIRED`); đủ sức chứa `RequestHarness(n)`. Grep mọi test của gói gọi
   hoàn tất cấp/thu hồi không kèm tệp.
4. Xung đột số đếm seed (`seed-rerun`, `seed-demo-v5-states` với #145) ⟹ giữ phần thay đổi của **cả hai** bên. Migration đã đúng thứ tự — chỉ kiểm lại `ls prisma/migrations | tail -6`.
5. CI xanh **mọi job** (kể cả `seed-rerun`). Báo điều phối.

## Báo cáo (mỗi đợt) — ghi đè `D:/FPT/FALL2026/NOTE MD/log2.txt`

Theo từng mục: xong/dở/chặn, hash, file chính, test mới (tên + chứng minh gì), lệnh kiểm + kết quả; link CI cuối + từng job; D-n mới; `git log --oneline origin/dev..HEAD`.
