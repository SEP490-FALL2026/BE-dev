# Review Đợt 3b P2-Bảo (T3, T4, T6) — `feat/d3b-role-right-2` @ `f5da6d1d1` (+ `a5727efc3` PROGRESS) — 19/12/2026

Người review: chat điều phối 15. Kết luận: mã đúng SPEC 0.9; merge #274 theo quyết định Owner (`D20-3`) khi R-2 (đăng ký sweeper) chưa sửa. R-1 và R-2 sửa trên `fix/d3b-role-right-end` (`PROMPT-BAO-P2-FIX.md`); không release `main` trước đó.

| #   | Bước | Trạng thái | Bằng chứng |
| --- | ---- | ---------- | ---------- |
| 1   | Skill đã đọc | [x] | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development` |
| 2   | Nhánh, base, SHA | [x] | base `61860dbd39326eebcc0f1d7b1b51981bc4c96729`; mã `f5da6d1d1a4abc05d1c0d7e420347ecf49a6067b`; cuối `a5727efc3` (PROGRESS); 16 tệp +800/−8 |
| 3   | Đọc toàn bộ diff src | [x] | listener T3, `role-right-end.service.ts`/`.job.ts`, `AssignmentRepo.openRoleRights`, carry, `hasStandardDeadline`, `licensing.module.ts`; không `prisma/` |
| 4   | Diff test / tệp sinh | [x] | Chỉ thêm test (VD-16, VD-18 → VD-23, VD-25; unit listener/end/carry/deadline); `module-graph.md` sinh lại (GAP-1); không kỳ vọng cũ bị đổi |
| 5   | Đối chiếu SPEC/PLAN, GAP | [x] | §3.3/§3.4/§3.5/§11.5/§11.7/§12.4, PLAN Sửa 1.0 §7: khớp (`L` = `status NOT IN ('CLOSED_FAILED','CANCELLED')` như `lockLiveRevocation`; lọc theo bảng lý do). GAP-1 duyệt; GAP-2 (VD-23 đặt ngày sau hạn báo trước) duyệt — hành vi gia hạn có sẵn, kỳ vọng VD giữ nguyên; GAP-3 duyệt |
| 6   | Kiến trúc / khóa | [x] | Job: `employees FOR SHARE` → `app_users` (`lockSpendingApproverAmong`) → cổng; `database-business.md` thêm tầng `1a app_users` |
| 7   | Migration | [-] | Không có |
| 8   | Production wiring | [x] | `RoleRightEvidenceReadListener`, `RoleRightEndService`, `RoleRightEndSweeper` khai provider trong `licensing.module.ts`; sweeper chép mẫu `ExpiryRevocationSweeper` (diff chỉ khác tên + thông điệp); listener `add` vào `EvidenceReadAccess` ở `onModuleInit` |
| 9   | Bảo mật / quyền | [x] | Listener: chỉ hàng gốc `ROLE_RIGHT`; SA true; IT so IT phụ trách nguồn của **hàng hiện tại** (K4 qua `role_right_lot_id`, map `licenseLotId`); khác ⟹ 404. Là reader `LICENSE_ASSIGNMENT` duy nhất (trước đây không có reader ⟹ 404 cho mọi owner loại này) — không mở thêm quyền cho tệp khác |
| 10  | ≥ 5 đột biến tự chạy | [x] | PG17 cục bộ, baseline 2 spec 36/36. 6/6 bị bắt: listener cho mọi IT (VD-18: 404→200); bỏ kiểm vai trong job (VD-20 `tasksOf` ≠ []); carry không chép cờ (VD-21 `role_right` false); bỏ nhánh loại `CLOSED_FAILED` (VD-25 `openRoleRights` trả hàng A); bỏ `ROLE_ENDED` khỏi `hasStandardDeadline` (VD-19 `due_on` null); listener dùng hàng gốc thay hàng hiện tại (VD-21 200→404) |
| 11  | CI + nightly đúng SHA | [x] | CI `50494166784` f5da6d1d1 success 8/8; nightly `50497262057` success 6/6 |
| 12  | Phản biện độc lập | [x] | Opus đối kháng: `REVIEW-D3B-P2-BAO-ADVERSARIAL-OPUS-2026-12-19.md`; chéo khác hãng: Owner đồng ý bỏ (`D19-13`) |
| 13  | git show/grep đúng SHA | [x] | `lockSpendingApproverAmong` trả `string | null`; `contract-evidence-query.service.ts:16` chọn reader theo `kind` |
| 14  | Lưu nguyên văn reviewer phụ | [x] | tệp ADVERSARIAL cùng thư mục |
| 15  | Báo cáo trung thực | [x] | MUT-9 của Bảo làm trên biến thể fixture — điều phối tự chạy lại trên mã sản phẩm (dòng 10), bắt được |
| 16  | Sau merge | [x] | #274 squash `8dae2b7a2`; cây `dev` sau #275 trùng bản gộp đã test cục bộ: typecheck, unit licensing + budgets 2129/2129, gate 376/376, integration role-right 39/39, tài liệu sinh không lệch; không migration |

## Ghi chú

- FYI: VD-23/GAP-2 cho thấy gia hạn **trước** hạn báo trước trả `QUANTITY_NOT_SEATS_NEEDED` trước khi tới `SEATS_HAVE_OPEN_TASKS` khi ghế có tác vụ thu hồi — hành vi có sẵn của luồng gia hạn, không phải lỗi làn này.
- Bảo ghi log ở `D:/Đồ án/NOTE MD/logs.txt` (máy của Bảo), không ở `D:/FPT/FALL2026/NOTE MD/logs.txt`.

## Kiểm từng điểm Opus (trên `f5da6d1d1`)

| Điểm | Kiểm của điều phối | Phân loại |
| --- | --- | --- |
| R-1 thôi vai lần hai sau khi IT đã đóng lỗi tác vụ lần một ⟹ không mở thu hồi | Đúng: cổng tìm `CLOSED_FAILED` theo `referenceId` = id hàng (`revocation-read.repo.ts:305`), câu ứng viên cũng loại. Mã đúng SPEC §3.5; hiếm (phải thôi vai, cấp lại, IT đóng lỗi, thôi vai lần nữa). Đường khác vẫn còn: người giữ trả quyền hoặc trưởng phòng báo không cần (`return-seat-gate.service.ts:66`) | **Hỏi Owner**; đề xuất backlog 127 |
| R-2 sweeper chưa có trong `SWEEPER_OVERRIDES` và `security-jobs.md` | Đúng (`flow-template.ts:53-71`, `security-jobs.md:103`) | **Required**, giao Bảo |
| O-1 gia hạn qua Request làm mất cờ | Mã đúng như mô tả, nhưng người đang giữ vai bị chặn làm bên của Request (`REQUEST_PARTY_INELIGIBLE`, `SPENDING_APPROVER`), thôi vai thì tác vụ thu hồi chặn gia hạn; chỉ hở tối đa khoảng một giờ trước lượt quét | Backlog 128 |
| O-2 lỗi cổng khác chỉ ghi log mỗi giờ | Đúng SPEC §3.5 ("lỗi khác ⟹ ghi log") | Backlog 128 |
| O-3, O-5 | Đúng thiết kế (`BR-MF5-04`, `D16-AD`) | Chấp nhận |
| O-4 tác vụ `ROLE_ENDED` chặn gia hạn tự động cả thuê bao | Hành vi có sẵn của mọi tác vụ thu hồi | Backlog 128 |
| N-1 | `reference_id` không có test bắt | Gộp vào lượt sửa (MUT-17) |
| N-2 → N-4 | Đúng | Chấp nhận |

## Đính chính 20/12 (điều phối tự kiểm lại)

- Dòng 4: lúc đánh `[x]` mới đọc tên test và một phần VD-16. Đã đọc hết diff test ngày 20/12: không kỳ vọng cũ nào bị đổi, assertion khớp VD-16, VD-18 → VD-23, VD-25.
- Dòng 6: dựa vào `arch:check` và đọc thứ tự khóa; không đối chiếu đủ `docs/rules/security-jobs.md`, nên sót việc đăng ký sweeper (R-2, Opus phát hiện).
