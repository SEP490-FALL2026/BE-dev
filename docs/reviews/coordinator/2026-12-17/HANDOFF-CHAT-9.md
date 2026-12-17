# HANDOFF 9 — chat điều phối 17/12/2026 → chat điều phối sau

> **Đọc theo thứ tự:**
>
> 1. File này.
> 2. `../2026-12-13/DECISIONS.md`, các dòng `D16-AM` → `D16-AW`.
> 3. Gói Đợt 4: `../../packages/d4-chu-va-doi-goi-2026-12-17/` — `SPEC.md` 0.2, `PLAN.md` 0.2, `egm/00-TONG-HOP.md` và `egm/01` → `egm/07` (nguyên văn).
> 4. Gói Đợt 3: `../../packages/d3-luat-request-2026-12-16/` — SPEC/PLAN **1.12** (§12.17 → §12.20 cho R13), `PROMPT-BAO.md`, `PROMPT-NEON.md`, `egm/00-TONG-HOP.md` (`egm/15` → `egm/18`).
> 5. Gói Đợt 3b: `../../packages/d3b-quyen-theo-vai-2026-12-16/` — SPEC/PLAN **0.8**, `PROMPT-NEON.md`, `egm/00-TONG-HOP.md` (`egm/11` → `egm/16`).
> 6. Gói 1c: `../../packages/d1c-tai-lieu-ngan-sach-2026-12-14/` — `review/REVIEW-P1-FIX-2026-12-17.md`, `review/REVIEW-P1-FIX-CROSS-CODEX-2026-12-17.md`, `PROMPT-P1-FIX2-BAO.md`, `PROMPT-P2-NEON.md`.
> 7. `../../backlog/BACKLOG.md` mục 104, 108; `../../backlog/TONG-HOP-VIEC.md` (kế hoạch 9 đợt).
> 8. Memory `MEMORY.md`.
>
> Handoff trước: `../2026-12-16/HANDOFF-CHAT-8.md`.

## 1. Luật làm việc

Không có luật mới trong chat này. Giữ nguyên `AGENTS.md` §4 / `CLAUDE.md`: EGM 7 vòng (Codex `gpt-6.2-sol` high cho design / codebase-details / implementation-readiness; Sonnet cho các vòng khác), review code chuẩn đầy đủ + checklist 16 dòng (`D16-Y`), prompt giao code chép khối GAP (`D16-AC`/`D16-AF`), phân vai `D16-AE`.

Bài học chat này:

- **Sửa bảng markdown bằng thay chuỗi:** prettier đổi khoảng đệm cột ⟹ `str.replace` không khớp mà không báo. Sửa bảng bằng regex theo đầu dòng (`| R5 |`…) hoặc `assert` số lần thay; kiểm lại bằng `grep` trước khi spawn reviewer.
- **Worktree tạm có junction `node_modules`:** không `git worktree remove --force` khi còn junction (Windows xóa xuyên junction). Đã ghi memory `reference_workspace_tooling`.

## 2. Trạng thái (17/12/2026, cuối chat)

| Hạng mục        | Trạng thái                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin/dev`    | `787e8af0f` (#248). `origin/main` `7198f8f7c`.                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| PR tài liệu     | **#249** đã merge (phần đầu); **#250** `docs/coordinator-2026-12-17` (mở, chờ Owner merge): Đợt 4 + EGM, prompt Đợt 3b, `D16-AQ` → `D16-AW`, handoff này. Worktree tài liệu: `D:/FPT/FALL2026/Code/_docs-1217`. Worktree `Code/_docs-1216` (PR #248 đã merge) xóa được.                                                                                                                                                                                                                                                                               |
| 1c P1 (Bảo)     | Bản sửa R1–R5 @ `fe0b95313`: review phiên chính **đạt** (16 dòng, 7 đột biến, CI `49952703172` + nightly `49952707897` xanh), nhưng **review chéo Codex** ra 3 Required ⟹ **Chưa đạt** (`D16-AP`). Đã gửi Bảo `PROMPT-P1-FIX2-BAO.md` (X1 header ≥ 2 nhãn, X2 test C-R4 đổi tên sheet, X3 R5 giữ 404). **Chờ Bảo push**, rồi review phần sửa (checklist 16 dòng, CI + nightly + MUT-X1..X3), PR + squash merge. P1 không có migration. 3 Nit ghi backlog 104 (chưa ghi — làm khi review X1–X3). |
| 1c pha 2 (Neon) | **Vẫn làm** (`D16-AQ`): BE chỉ bắt đầu khi P1 merge ≤ 22/12 23:59 (`PROMPT-P2-NEON.md`). Sau P1 merge: báo Neon.                                                                                                                                                                                                                                                                                                                                                                                |
| Đợt 3           | SPEC/PLAN **1.12** sẵn sàng (`D16-AO`; R13 dừng readiness ở 1.12, rủi ro VD-62 chấp nhận). Giao khi 1c merge hết (gồm pha 2 `…5700`). Thứ tự merge A-cat ⟹ A-req ⟹ B.                                                                                                                                                                                                                                                                                                                           |
| Đợt 3b          | SPEC/PLAN **0.8** sẵn sàng (`egm/14`). `PROMPT-NEON.md` đã qua 2 lượt readiness (`egm/15`, `egm/16`; điểm cuối đã sửa — mục "Cách kiểm một lượt CI"). Giao khi Đợt 3 merge hết; điều phối điền SHA bắt đầu, SHA 3 làn, tên M1/M2, `N`.                                                                                                                                                                                                                                                          |
| Đợt 4           | SPEC/PLAN **0.2** (`D16-AS` → `D16-AW`), **EGM 7 vòng xong: chưa giao code**. R1–R5 sửa nhỏ. **R9: Owner chọn C** (`D16-AW`) — thiết kế lại đầy đủ.                                                                                                                                                                                                                                                                                                                                             |
| Docs            | Không đổi trong chat này.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

## 3. Việc của chat sau (theo thứ tự)

1. **1c P1 X1–X3:** khi Bảo push ⟹ review phần sửa đủ checklist 16 dòng (đọc skill trước), kiểm CI/nightly/MUT-X1..X3 đúng SHA cuối; ghi 3 Nit vào backlog 104; đạt ⟹ PR + squash merge (`PROMPT-P1-FIX2-BAO.md`). Sau đó báo Neon pha 2 (`D16-AQ`).
2. **Đợt 4 — viết SPEC/PLAN 0.3** (thay R9 theo `D16-AW`, sửa R1–R5 theo `egm/00`), rồi **trình Owner duyệt thiết kế R9 trước** khi chạy EGM lại:
   - **R9 hướng C:** lúc **mở** tác vụ cấp đổi tại chỗ chỉ **giữ chỗ seat đích** (cần thiết kế cơ chế giữ chỗ — `ProvisioningTask.assignmentId` đang bắt buộc, EXCLUDE `license_assignments_personal_no_overlap` áp cả Assignment chưa cấp; được dùng migration). `L` vẫn hiệu lực (tiền, kho, danh sách thu hồi nghỉ việc / điều chuyển không đổi). Lúc **hoàn tất**, một giao dịch: kiểm lại nguồn ⟹ đóng `L` ngày hoàn tất ⟹ ghi quyền mới `valid_from = grantedOn` ⟹ hoàn cam kết gói cũ qua hook cấp (`SeatReleaseService` tương đương, idempotent theo lần đổi) ⟹ kết quả `IN_PLACE`. Thất bại / hủy ⟹ chỉ nhả giữ chỗ.
   - Phải chốt trong SPEC (từ `egm/01`–`egm/07`): một lịch khóa cho mở / hoàn tất / đóng lỗi / từng đường hủy (thống nhất với `lockPlanSwitchSource`, `lockLiveRevocation`, hai dòng theo id trước plan); định danh `L` đúng kỳ (ca carry sang kỳ sau, `valid_from > today`, `STARTED_TODAY`) và giữ `SWITCH_SAME_SUBSCRIPTION` cho ca ngoài miền hỗ trợ; chỉ `FIXED` (hỏi Owner về `MEMBERS`); tài khoản mới = định danh của `L`; loại quyền theo vai (`L.roleRight` sau Đợt 3b), tài khoản máy; hợp đồng lỗi trên các route Licensing **và** Requests (`toAccessRequestApiException`); `IN_PLACE` trong DTO / view (`access-request-view-facts.service.ts`, `access-request.dto.ts`); thông báo; test AC-11 đang ghim 409 sửa cùng mốc CI đầu; VD đua khóa.
   - Làn S bắt đầu sau khi Đợt 3b merge.
   - Sau khi Owner duyệt ⟹ EGM 7 vòng lại ⟹ readiness hẹp đến khi đạt ⟹ prompt giao Bảo (làn T) và Neon (làn S) chép khối GAP, chạy readiness cho prompt.
3. **Giao Đợt 3** khi 1c merge hết (kể cả pha 2 hoặc ghi rõ đã bỏ). Kiểm điều kiện bắt đầu trong `PROMPT-BAO.md`/`PROMPT-NEON.md`.
4. **Giao Đợt 3b** khi Đợt 3 merge hết (điền mục "Bắt đầu" PLAN, tên M1/M2).
5. **Deploy Đợt 3** một lần sau ba làn, runbook xóa trắng DB (`D16-S`; SPEC §11.3.5, §12.2) — soạn lệnh trước, Owner chạy.
6. Còn mở từ handoff 8: kiểm VPS 22/12 (hồ sơ `HANDING_OVER` DES3/ITA3 sang `LEFT`); tài liệu API cho FE (1c `ASK`, Đợt 3 §9, R13 `NOT_RESPONSIBLE`); Docs còn thiếu (SBF-19, MF-1, use case `QĐ-137a`, chỉ mục US, nâng phiên bản, QĐ cho R2/R12/R8/R10) — giao Sonnet, chat chính review; backlog 101–108.

## 4. Đã trả lời Owner (để không hỏi lại)

- `QĐ-137d`: IT phòng thấy cả `matchResult`/`flags` (kể cả `OVER_APPROVED`), không thêm trường tiền (`D16-AM`).
- Đợt 3b thiết kế đạt; đổi gói Standard ↔ Premium cùng thuê bao vào Đợt 4 (`D16-AN`, backlog 108).
- R13 dừng ở SPEC 1.12 (`D16-AO`).
- 1c: chạy chéo khác hãng, Required phải sửa trước merge (`D16-AP`); pha 2 BE vẫn làm (`D16-AQ`).
- Đợt 4 phạm vi = phần BE của FB-08/09/14/17/18/23, BUG-09, mục 108 (`D16-AS`); D4-1 → D4-10 theo đề xuất (`D16-AU`): FB-08 BE chỉ mô tả, dịch hết mô tả tham số, "seat" mọi nơi trong chữ thông báo, seed Claude ở Đợt 7, BUG-09 dời Đợt 6, làn T Bảo / làn S Neon; D4-4 = khoảng ngày 1 năm theo lịch (`D16-AV`); R9 = C (`D16-AW`).

## 5. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 17/12. Trả lời **tiếng Việt**, làm Skill Preflight trước khi hành động, tuân `D:/FPT/FALL2026/AGENTS.md` + `CLAUDE.md`:
> EGM 7 vòng; Codex review dùng `gpt-6.2-sol` effort `high`; review code theo chuẩn đầy đủ §4, có checklist 16 dòng (`D16-Y`); prompt giao code chép khối GAP (`D16-AC`/`D16-AF`); phân vai `D16-AE`.
> Đọc trước BE `docs/reviews/coordinator/2026-12-17/HANDOFF-CHAT-9.md` và các tệp nó liệt kê (nếu PR #250 chưa merge, đọc bằng `git show origin/docs/coordinator-2026-12-17:<đường dẫn>`), rồi memory `MEMORY.md`.
> Kiểm bằng git/gh: PR mở, `origin/dev`, `origin/main`, nhánh `feat/d1c-tai-lieu`, `git worktree list`, `D:/FPT/FALL2026/NOTE MD/logs.txt`.
> Vai trò: SPEC/PLAN/PROMPT, tài liệu, review code chuẩn đầy đủ, merge khi review đạt (squash, rồi PR `merged-migrations.txt` khi có migration). Không code; không tự quyết — verify rồi hỏi Owner; hỏi trước khi push tài liệu; không lộ IP/khóa VPS.
> Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 của handoff theo thứ tự. Việc chính: viết SPEC/PLAN Đợt 4 bản 0.3 với R9 hướng C (`D16-AW`), trình Owner duyệt thiết kế R9 trước khi chạy EGM lại; song song review 1c X1–X3 khi Bảo push.
