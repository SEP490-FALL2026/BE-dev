# Prompt sửa sau merge — PR #134 nhắc quá SLA cấp (review bù 03/12)

> **Người làm: Owner chọn (Neon hoặc Bảo).** Gói nhỏ, độc lập với hóa đơn. Dán nguyên văn.

Bạn sửa các phát hiện của review bù PR #134 (đã merge vào `dev`, commit `84282c356`). Trả lời tiếng Việt; tên file/hàm/lệnh/commit giữ tiếng Anh.

## Đọc trước

- Review: `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management show origin/docs/coordinator-2026-12-03b:docs/reviews/coordinator/2026-12-03b/REVIEW-CODE-pr134-opus.md`
  (bảng §2 có `file:line`, đường kích hoạt, đề xuất sửa).
- Skill: `superpowers:receiving-code-review`, `superpowers:test-driven-development`, `superpowers:verification-before-completion`; kiểm nhanh theo skill `be-quick-check`;
  migration/gate theo `/create-migration`.

## Nhánh

`git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin` rồi
`git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add D:/FPT/FALL2026/Code/pr134-fix -b fix/grant-sla-followup origin/dev`.

## Việc

1. **I-1** mốc SLA của Request mà bước nhu cầu bị kết thúc `NOT_REQUIRED` sau khi gửi: ghi `decidedAt` trong `endNeedStepNotRequired`
   (`src/modules/requests/step-routing/step-reassignment.repo.ts`) và cho `grantStartOf` (`access-request.policy.ts`) dùng mốc đó trước khi rơi về `submittedAt`.
   Kiểm mọi chỗ khác đọc `decided_at` của bước nhu cầu (KPI-2 `approvedAtOf`, màn tiến trình) — ghi kết quả vào commit message; thay đổi làm lệch KPI-2 ⟹ dừng, ghi D-n cần Owner.
   Test đỏ trước: integration — Request K5 miễn phí, phòng mất trưởng phòng không kế nhiệm sau khi gửi ⟹ `dueOn` tính từ lúc kết thúc bước, không nhắc ngay.
2. **M-1** cập nhật `scripts/verify/merged-migrations.txt` tới migration cuối đã deploy trên `dev` (không đổi tên migration nào) để gate `migration-order` có tác dụng lại.
3. **M-2** test thật cho điều kiện chọn Request trong SQL (`sla-subject.repo.ts`): integration RENEWAL và CANCELLED không bị nhắc, Request đang thực thi vẫn bị nhắc, Request nhóm,
   ngày nghỉ trong lịch tổ chức không nhắc. Xóa hoặc đổi test T4 chỉ kiểm hàm không dùng (đổi, không xóa, nếu chưa được duyệt).
4. **M-4** `beneficiaryCount` chỉ đếm dòng còn chờ cấp (không tính dòng bị từ chối/đã cấp/đã kết thúc) + test.
5. **M-3** giảm tần suất quét: chỉ quét lời nhắc SLA cấp tối đa một lần mỗi giờ (giữ idempotent), không mỗi tick 10 s + unit test.

6. **M-6 (Owner 03/12 chốt):** **không nhắc IT** khi phần đang chờ không phải việc của IT (Request/dòng đang chờ phía nhân viên — xem đường kích hoạt trong review M-6);
   chỉ nhắc khi việc đang nằm ở IT. Integration: Request chờ nhân viên ⟹ không có `GRANT_SLA_REMINDER`; quay lại IT ⟹ nhắc như cũ.

**Không** làm M-5. **M-7 (Owner 03/12 chốt): không backfill `due_on`** cho tác vụ cũ (seed được reset khi deploy) — không viết migration/script backfill.
Không đổi nghiệp vụ ngoài review.

## Luật

LUẬT CỨNG như các prompt trước: không đổi nghiệp vụ ngoài phạm vi; refactor giữ mọi kiểm tra; spec cạnh file, test lỗi assert `error.code`; không nới test/gate; không xóa test chưa
duyệt. Kiểm nhanh mỗi việc; CI GitHub `gh workflow run ci.yml --ref fix/grant-sla-followup` sau cùng — mọi job xanh. Commit nhỏ tiếng Anh, không attribution. Push nhánh của mình;
không PR, không push `dev`/`main`, không deploy. Cần chọn ⟹ phương án an toàn nhất, ghi `docs/reviews/packages/grant-sla-followup-2026-12-03/OVERNIGHT-DECISIONS.md`.

## Báo cáo — ghi đè `D:/FPT/FALL2026/NOTE MD/logs-pr134.txt`

Theo từng việc: xong/dở/chặn, hash, file, test mới (chứng minh điều gì), lệnh kiểm + kết quả; link CI + job; D-n; `git log --oneline origin/dev..HEAD`.
