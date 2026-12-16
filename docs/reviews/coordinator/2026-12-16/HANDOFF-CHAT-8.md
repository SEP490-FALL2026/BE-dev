# HANDOFF 8 — chat điều phối 16/12/2026 (tối) → chat điều phối sau

> **Đọc theo thứ tự:**
>
> 1. File này.
> 2. `../2026-12-13/DECISIONS.md`, mục 16/12 từ `D16-X` tới `D16-AL`.
> 3. Gói Đợt 3: `../../packages/d3-luat-request-2026-12-16/` — `SPEC.md` **1.8**, `PLAN.md` **1.8**, `PROMPT-BAO.md`, `PROMPT-NEON.md`, `egm/00-TONG-HOP.md` và `egm/14-readiness-r13-1.8-codex.md`.
> 4. Gói Đợt 3b: `../../packages/d3b-quyen-theo-vai-2026-12-16/` — `SPEC.md` **0.4**, `PLAN.md` **0.4**, `egm/00-TONG-HOP.md` và `egm/10-implementation-readiness-0.4-codex.md`.
> 5. Gói 1c: `../../packages/d1c-tai-lieu-ngan-sach-2026-12-14/` — `review/REVIEW-P1-2026-12-16.md` và `PROMPT-P1-FIX-BAO.md`.
> 6. `../../backlog/BACKLOG.md`, mục 101 → 107.
> 7. Memory `MEMORY.md`.
>
> Handoff trước: `HANDOFF-CHAT-7.md`.

## 1. Luật làm việc mới trong chat này

Các luật dưới đây đã ghi vào workspace `AGENTS.md` §4, `CLAUDE.md` và memory.

- **Luật phải nằm trong rules (16/12):** Owner chốt luật làm việc mới ⟹ ghi memory **và** `AGENTS.md`/`CLAUDE.md` trong cùng lượt.
- **Checklist review code 16 dòng (`D16-Y`):** mọi báo cáo review code mở đầu bằng bảng theo mẫu BE `docs/reviews/templates/REVIEW-CODE-CHECKLIST.md`. Mỗi dòng ghi `[x]` kèm bằng chứng, hoặc `[-]` kèm lý do. Còn dòng `[ ]` thì không được kết luận "Đạt", không mở PR merge, không merge.
  - Hook `D:/FPT/FALL2026/.claude/settings.json` + `.claude/hooks/review_checklist.py` nhắc khi ghi tệp `REVIEW-*.md` và trước lệnh `gh pr merge`.
- **Khối luật cứng GAP (`D16-AC` + `D16-AF`):** mọi prompt giao code chép nguyên `docs/reviews/templates/PROMPT-CODER-LUAT-CUNG.md`. Coder ghi `GAP-n` khi:
  - SPEC chưa nói tới;
  - SPEC đọc được hai nghĩa: vùng thường thì tự chọn cách hợp lý nhất và ghi lý do; vùng nhạy cảm (tiền, quyền, thu hồi, khóa DB, migration, hợp đồng API) thì dừng task đó và hỏi;
  - test có kỳ vọng nằm ngoài bảng VD/MUT;
  - SPEC lệch code thật.
- **Phân vai (`D16-AE`):**
  - Research và nghiệp vụ: chat chính, thêm tối đa 1 subagent Opus.
  - SPEC/PLAN: chat chính dựng, rồi chạy EGM đủ 7 vòng.
  - Review code: chat chính, thêm 1 subagent Opus khi gói lớn.
  - Sửa Docs/diagram: subagent **Sonnet** làm; chat chính review, có thể thêm 1 Opus hoặc Codex mạnh để kiểm.
- **Readiness lặp lại (thực tế chat này):** mỗi lần sửa lớn sau EGM đều chạy lại một lượt readiness hẹp trên Codex (`gpt-6.2-sol`, `high`, chỉ đọc). Báo cáo lưu **nguyên văn** ngay vào `.dev/docs/egm-<ngày>/<gói>/` và BE `packages/<gói>/egm/`, kèm một dòng ở `00-TONG-HOP.md`.

## 2. Trạng thái (16/12/2026, 23:10)

| Hạng mục        | Trạng thái                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin/dev`    | `30852d362`: Đợt 2 + 1c N1 + 1c N2 (#247 squash merge).                                                                                                                                                                                                                                                                                                                                                                     |
| `origin/main`   | `7198f8f7c` (#243). Chưa có 1c.                                                                                                                                                                                                                                                                                                                                                                                             |
| PR tài liệu     | **#248** `docs/coordinator-2026-12-16-n2`, mở, chờ Owner merge. Đã gồm mọi hồ sơ của chat này và handoff này. Worktree tài liệu: `D:/FPT/FALL2026/Code/_docs-1216`; xóa sau khi #248 merge.                                                                                                                                                                                                                                 |
| 1c P1 (Bảo)     | Review **không đạt**: 5 điểm Required R1–R5, Owner chấp nhận cả 5. Prompt sửa: `PROMPT-P1-FIX-BAO.md`; tin nhắn gửi Bảo đã soạn trong chat. Nhánh `feat/d1c-tai-lieu` vẫn ở `db065c51c` (Bảo **chưa** push bản sửa). P1 không có migration.                                                                                                                                                                                 |
| 1c pha 2 (Neon) | AI-module P2-1/P2-2 làm được ngay. Phần BE chỉ làm khi P1 merge trước **22/12 23:59**.                                                                                                                                                                                                                                                                                                                                      |
| Đợt 3           | SPEC/PLAN **1.8**. Gồm A-cat (Bảo: R1, R4, R5, R7, **R13**, R6, R3), A-req (Neon: R2, R12), B (Bảo: R9, R11, R10). R8 đã tách sang Đợt 3b. **R13** = hóa đơn lần mua thêm seat do người ghi lần mua hoặc IT phụ trách thuê bao nộp (`D16-AK`, `QĐ-137`), gộp vào A-cat task A6. Readiness R13 1.8 (`egm/14`): **chưa giao code** — 1 Blocker, 5 Major, 1 Minor (§3 việc 2). Phần còn lại của Đợt 3 đã qua readiness §12.14. |
| Đợt 3b          | SPEC/PLAN **0.4** (R8 quyền theo vai, Neon một làn). Readiness 0.4 (`egm/10`): **chưa giao code** — 1 Blocker, 5 Major, 1 Minor (§3 việc 3). Chỉ bắt đầu sau khi Đợt 3 merge hết.                                                                                                                                                                                                                                           |
| Docs            | Commit `90deb1f5` (QĐ-137a → 137d) **đã push** `main`.                                                                                                                                                                                                                                                                                                                                                                      |
| VPS             | Đã reset + seed 16/12. Redis bình thường; cảnh báo "connection lost" chỉ xuất hiện lúc tắt process (backlog 103). Seed báo `partial` thiếu kỳ P2/P3 GitHub (backlog 102).                                                                                                                                                                                                                                                   |

## 3. Việc của chat sau (theo thứ tự)

1. **Trình Owner thiết kế hai gói Đợt 3 để Owner review lại, rồi chốt QĐ cần sửa.** Owner yêu cầu xem lại thiết kế trước khi giao code.
   - Viết rõ nghiệp vụ, luồng và logic từng mục, theo kiểu mô tả thiết kế của superpowers:
     - Đợt 3: R1–R7, R9–R13.
     - Đợt 3b: R8.
   - Hỏi Owner xác nhận **cách hiểu `QĐ-137d`** (SPEC Đợt 3 §12.16.8): IT phòng thấy `matchResult`/`flags` giống IT phụ trách; không có trường số tiền cấp thuê bao. Đề xuất: **giữ**.
   - Owner sửa gì ⟹ ghi `D16-AM…`, sửa SPEC, chạy lại readiness hẹp.
2. **Đợt 3 — sửa R13 theo `egm/14`:**
   - **B1:** VD-62 phải buộc cả hai request tới `INSERT`. Codex đề xuất `jest.spyOn` trên instance thật `PurchaseInvoiceRepo.insert` làm barrier trong test, hoặc holder `FOR UPDATE` hàng `seat_purchases`.
   - **M1:** thứ tự nộp lại: lock → quyền → `RETURNED` → `ALREADY_RESUBMITTED` → tạo grant → `keep`. Đối chiếu `grant.returnedInvoiceId`/`seatPurchaseId` ở `keep`.
   - **M2:** `LINK_NOT_FOUND` là **404** (không ghi "404/422").
   - **M3:** `isUniqueViolation` nhận cả tên chỉ mục lẫn tên cột (`seat_purchase_id`, `license_lot_id`, `resubmission_of_id`). Tên chỉ mục số hóa đơn hiện hành là `purchase_invoices_number_open_normalized_key`.
   - **M4:** MUT-30 → MUT-34 theo bảng của Codex. Riêng MUT-31 = bỏ `requireResponsible` ở nhánh không có `seatPurchaseId`.
   - **M5:** allowlist hợp nhất §12.15.5 + §12.16.7, tên thật `purchase-invoice-confirmation-w3.service.spec.ts`, `…-b9.service.spec.ts`. `PROMPT-BAO.md` dòng mốc CI 1 phải ghi chạy **sau A6**.
   - **m1:** vai D/T/T2 trong VD-63 (d)(e)(f) và VD-66 (b); chuyển phụ trách bằng `POST /api/v1/subscriptions/{id}/responsible-it-admin`.
   - Thêm assertion quyền đọc vào VD-58/59.
   - Sửa xong ⟹ readiness hẹp lần nữa.
3. **Đợt 3b — sửa theo `egm/10`:**
   - **Blocker:** ba cột M2 không được lộ ra API Assignment hiện có. Giữ nội bộ, thêm `assignment.mapper.ts` vào M2, chuyển enum `ROLE_RIGHT` của `assignment.dto.ts` và `department-tools.controller.ts` lên **T2**.
   - **M1:** helper chờ trả cả PID lẫn cạnh chờ; một deadline 2.500 ms từ lúc gửi request đầu tới lúc nhả holder.
   - **M2:** VD-24 (b): A và F có placement FIN ngày 15/12. Assert `BudgetsReadApi.runningUncommittedOfYear([fin], 2026)` = `3_100_000n`; MUT-11 phải ra `6_200_000n`.
   - **M3:** VD-25 (b) dùng hồ sơ nghỉ việc `WITH_LAST_DAY` đang bị chặn; IT mở thu hồi kèm `accountLock`; assert `created = 1`.
   - **M4:** bảng dependency ≤ 8 cho ba service T2. Source service nhận bước 1, 6–7, 10; query service dựng `RoleRightItem`.
   - **M5:** `shared-pool-line-facts.service.spec.ts` vào T5. Ba tệp manifest thật: `api-coverage-manifest.ts`, `openapi-example-route-codes-licensing.ts`, `openapi-example-manifest.ts`.
   - **Minor:** `linesOfMonth('2026-12-01', subscriptionId)`, `MoneyView`, `pretendBusinessToday`.
   - Sửa xong ⟹ readiness hẹp.
4. **1c P1:**
   - Khi Bảo push bản sửa R1–R5: review đủ checklist 16 dòng, kiểm CI + nightly + MUT trên SHA cuối.
   - Đạt ⟹ PR + squash merge. Không có migration.
   - Sau đó báo Neon làm phần BE pha 2 nếu còn trước 22/12 23:59. Hết hạn ⟹ ghi bỏ BE pha 2 vào tin nhắn giao Đợt 3.
5. **Giao Đợt 3** khi 1c merge hết (theo mục "Điều kiện bắt đầu" của prompt) **và** R13 qua readiness. Thứ tự merge: A-cat ⟹ A-req ⟹ B.
6. **Deploy Đợt 3:**
   - Một lần, sau khi ba làn đã merge, theo runbook xóa trắng DB (`D16-S`; SPEC §11.3.5, §12.2).
   - Soạn lệnh chi tiết trước, chọn ngày không cần dữ liệu demo cũ. Owner chạy.
7. **Kiểm VPS ngày 22/12** (chỉ đọc): hồ sơ `HANDING_OVER` của DES3/ITA3 (ngày cuối 21/12) có được job hằng giờ chuyển sang `LEFT` không.
8. **Tài liệu API cho FE:**
   - `POST /budget-adjustment-requests` `ASK` nay bắt buộc `attachmentIds` + `formAttachmentId`; kèm ghi chú D15-26.
   - Sau khi merge: các mục ở SPEC Đợt 3 §9, R13 (`NOT_RESPONSIBLE` đổi mô tả) và `Figma UI-UX/API-Integration/` (mã `NOT_RESPONSIBLE`).
9. **Docs còn thiếu** (Owner cho làm sau; giao subagent Sonnet, chat chính review):
   - ảnh/drawio `SBF-19`, `MF-1` (kiểm nhãn "chỉ IT phụ trách thuê bao");
   - đặc tả use case (`use-case-specification.md` dòng ~3820, `uc_content/B.json`) thêm `QĐ-137a`;
   - tệp chỉ mục `BE-UserStory/user-stories-and-epics.md` đang ghi BRD v4.20 (lệch từ trước);
   - nâng phiên bản BRD/Main Flows/US;
   - QĐ cho R2/R12/R8/R10 theo SPEC Đợt 3 §9 (Docs Đ8).
10. **Backlog:**
    - 101 BL-D3-1 (rủi ro cổng mở thu hồi, đã chấp nhận);
    - 102 seed P2/P3 GitHub;
    - 103 log Redis lúc tắt process;
    - 104 nit N2;
    - 105 Đợt 3b;
    - 106 đã chuyển vào Đợt 3 R13;
    - 107 seed `NV-CEO` bỏ placement FIN, đồng thời hỏi Owner có cần luật chặn xếp phòng cho Super Admin / Người duyệt chi không.

## 4. Đã trả lời Owner (để không hỏi lại)

- **Người duyệt chi và Super Admin không thuộc phòng nào về chi phí** (Owner 16/12). Chi phí ghế K2 cấp theo vai vào khoản riêng _Quyền theo vai_ của dòng kho dùng chung, trừ dự phòng kho (`D16-AL`, M1′).
- **Hóa đơn mua thêm seat K2** (`D16-AK`, `QĐ-137a` → `137d`):
  - Người ghi lần mua hoặc IT phụ trách thuê bao đều nộp được.
  - Nộp lại: người đã nộp hoặc IT phụ trách hiện tại.
  - Nhắc quá hạn gửi cả hai.
  - IT phòng chỉ thấy tiền của lần mua.
  - Owner chọn gộp việc này vào Đợt 3 làn A-cat.
- **R7:** hóa đơn K2 nộp theo Request luôn bị chặn; IT nộp theo mã lần mua. Hóa đơn kỳ về sau do IT phụ trách thuê bao nộp.
- **1c:** P1 chưa merge. 1c xong khi P1 merge và phần pha 2 đã quyết.
- **Đợt 3 gồm hai gói:** Đợt 3 (A-cat, A-req, B) và Đợt 3b (R8).
- **Deploy Đợt 3:** xóa trắng DB một lần sau khi đủ ba làn (theo đề xuất của chat này).

## 5. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 16/12 tối. Trả lời **tiếng Việt**, làm Skill Preflight trước khi hành động, tuân `D:/FPT/FALL2026/AGENTS.md` + `CLAUDE.md`:
> EGM 7 vòng; Codex review dùng `gpt-6.2-sol` effort `high`; review code theo chuẩn đầy đủ §4, có checklist 16 dòng (`D16-Y`); prompt giao code chép khối GAP (`D16-AC`/`D16-AF`); phân vai `D16-AE`.
> Đọc trước BE `docs/reviews/coordinator/2026-12-16/HANDOFF-CHAT-8.md` và các tệp nó liệt kê (nếu PR #248 chưa merge, đọc bằng `git show origin/docs/coordinator-2026-12-16-n2:<đường dẫn>`), rồi memory `MEMORY.md`.
> Kiểm bằng git/gh: PR mở, `origin/dev`, `origin/main`, nhánh `feat/d1c-tai-lieu`, `git worktree list`, `D:/FPT/FALL2026/NOTE MD/logs.txt`.
> Vai trò: SPEC/PLAN/PROMPT, tài liệu, review code chuẩn đầy đủ, merge khi review đạt (squash, rồi PR `merged-migrations.txt` khi có migration). Không code; không tự quyết — verify rồi hỏi Owner; hỏi trước khi push tài liệu; không lộ IP/khóa VPS.
> Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 của handoff theo thứ tự. Việc 1 là trình Owner thiết kế hai gói Đợt 3 để review và chốt QĐ.
