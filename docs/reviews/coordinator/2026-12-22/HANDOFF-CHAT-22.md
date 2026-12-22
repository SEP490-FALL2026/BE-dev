# HANDOFF 22 — chat điều phối 22/12/2026 (10:47–12:25) → chat 23

> Bản này đủ để bắt đầu. Quyết định mới: `D22-29`, `D22-30` ở `../2026-12-13/DECISIONS.md`. Kiểm lại bằng git/gh trước khi tin.

## 1. Trạng thái (12:24)

| Hạng mục | Trạng thái |
| --- | --- |
| BE `origin/dev` | `271531186`. #290, #291 đã merge (Owner), đã so đúng patch. CI `50971373703` **xanh**. `mysql2` review: đạt |
| PR #292 | `docs/coordinator-2026-12-22d` đầu nhánh trên GitHub `e9b1c962c`, chỉ `docs/`. Mở theo đồng ý của Owner. **Chờ Owner merge.** Commit bàn giao này nằm trên máy, chưa push |
| Neon làn S | Đã push `620284250` (sửa sau review vòng 1, SPEC-S 2.0.11), CI `50980369219` đang chạy. **Owner chưa báo xong** ⟹ chưa review vòng 2 |
| Bảo G4-T | Review vòng 1 trên `2795ceb01` / `c6bee25b0`: **chưa đạt**. Sau đó Bảo push thêm `68abc5472`, **chưa đọc**. CI `50974773931` (`c6bee25b0`) đỏ, chưa xem vì sao |
| Docs `main` | `1e8890ae` hơn origin 1 commit, **Owner push** |

## 2. Ba câu chờ Owner (đã hỏi, chưa trả lời)

Owner muốn được hỏi bằng **hộp chọn** (`AskUserQuestion`), không phải gõ. Hộp chọn đã mở một lần nhưng bị dừng vì hết context.

| # | Câu | Khuyến nghị |
| --- | --- | --- |
| 1 | Độ phủ khi chấm AI: mẫu số chỉ gồm ô có giá trị (A), hay cả ô nhãn trống (B)? Ô trống không bao giờ `VERIFIED` được; bộ 21/12 có 100/904 ô trống nên trần chỉ khoảng 89 % | A, giữ ngưỡng 80 % |
| 2 | SPEC-5A 0.7: thêm một lượt Codex hẹp? (đã hết 3 lượt) | Có |
| 3 | SPEC khẩn cấp 0.9: giao Bảo sau khi làn S merge, hay thêm lượt nữa? (đã 6 lượt) | Giao, không thêm lượt |

## 3. Các gói

| Gói | Bản | Việc tiếp |
| --- | --- | --- |
| Làn S `packages/d4-chu-va-doi-goi-2026-12-17/` | SPEC-S 2.0.11; `review/REVIEW-D4-S-2026-12-22.md` | Owner báo Neon xong ⟹ review vòng 2 đúng SHA cuối: diff `d4a4ed5eb..<SHA>`, R-1 → R-3, MUT-22 → 25, phần merge `dev`, CI + nightly; điền dòng 11, 16. Vòng 1 không thấy lỗi mã sản phẩm; migration đã so trên PostgreSQL 17. Sau merge: so patch, PR thêm migration vào `scripts/verify/merged-migrations.txt` |
| AI gói 4 `packages/ai-fix-2026-12-18/` | SPEC-G4 0.2.5; `review/REVIEW-G4-T-2026-12-22.md` | Có câu 1 ⟹ ghi `D22-31`, bỏ dòng trạng thái ở `PROMPT-G4-T-FIX-R1-BAO.md` (chọn B thì sửa việc 3, VD-3c, MUT-T13), rồi Owner gửi Bảo. Đọc trước `68abc5472`. Lỗi nặng: hóa đơn thiếu dòng làm đỏ cả lượt `GATE`; 11/14 đột biến sống. Bảo ở máy khác: G4-DIAG cần `tune-2/` nên phải tính cách đưa dữ liệu hoặc chạy trên máy Owner |
| Khẩn cấp `packages/emergency-seat-2026-12-21/` | SPEC 0.9 (sau `egm/11`) | Câu 3. Giao: sửa dòng trạng thái SPEC, ghi SHA `dev` vào tin giao, `PROMPT-BAO.md`. Vòng chờ khóa cấp / thu hồi ↔ bàn giao là lỗi có sẵn ⟹ backlog 150 |
| Đợt 5A `packages/d5-tool-2026-12-21/` | SPEC-5A 0.7 (sau `egm/05`) | Câu 2. Điểm Owner đã được báo: log mất một phần thì Tool gửi số lớn nhất từng đếm được, ngày đó `PARTIAL`, báo ngày thiếu. Coder Neon sau làn S; tin giao ghi đúng phiên bản SPEC và SHA commit tài liệu |

## 4. Bộ giữ kín AI (G4-H) — đang dở

- Đề bài: `D:/FPT/FALL2026/.dev/ai-fix-meta/PROMPT-G4-H-GEN.md` (**bản 3**, §3b: đa dạng bố cục và câu chữ). Đích: `.dev/ai-fix-holdout-2/`, `.dev/ai-fix-holdout-3/`. Coder không được đọc.
- `invoice` bản 1 bị trả lại (2 bố cục ca thuận, ngày toàn `YYYY-MM-DD`). `ceiling` bản 2 bị trả lại (24/24 văn bản dùng cùng sáu nhãn chữ).
- **Cập nhật sau 12:24:** Codex đã làm lại xong **cả `invoice` và `ceiling`** theo bản 3, cả hai bộ; Codex báo `check_set.py` thoát 0. **Điều phối chưa kiểm, chưa xem ảnh.** SHA-256 của `MANIFEST.sha256` do Codex báo: `invoice` holdout-2 `e7eb6eee…1e21`, holdout-3 `019ec939…d864`; `ceiling` holdout-2 `89a6af05…d5bd`, holdout-3 `0ebaff57…6e04`. Không còn lượt Codex nào của chat 22 đang chạy.
- Chat 23 tự kiểm: script `C:/Users/Asus/AppData/Local/Temp/claude/s/359516278803/scratchpad/hv.py` (hóa đơn), `hc.py` (Trần, có vẽ ảnh ghép). Chú ý: có thể khó quá mức thực tế (hóa đơn 100 % giá trị khác dòng / cột với nhãn, 85 % có khoản dễ nhầm với tổng), và nhãn đúng khi có tiền nhiễu.
- Còn lại: `access_request`. Mỗi phần phải tự kiểm số liệu, xem ảnh ghép, đo độ lặp câu chữ so với `tune-2/`. Đủ ba phần ⟹ reviewer nhãn độc lập ⟹ ghi `MANIFEST-ALL.sha256` ⟹ công bố hash trước G4-FIX.

## 5. Việc của chat 23, theo thứ tự

1. Hỏi Owner ba câu §2 bằng hộp chọn. Nhắc merge #292 và push Docs `main`.
2. Câu 1 có trả lời ⟹ hoàn tất prompt Bảo, push, đưa tin gửi.
3. Owner báo Neon xong ⟹ review vòng 2 làn S. Đây là việc chặn nhiều gói nhất.
4. Kiểm `invoice`, `ceiling` của G4-H. Codex chạy **nối tiếp**: lượt hẹp 5A nếu Owner đồng ý, rồi `access_request`.
5. G4-H phần còn lại, reviewer nhãn, công bố hash.
6. Sau DIAG: SPEC-G4 0.3 (luật sửa) + EGM.

## 6. Tồn

- Mốc: demo xong **trước 30/12/2026**, Owner yêu cầu **đủ cả ba gói** (`D22-30`); release `main` (`7198f8f7c`) + deploy T5 **trước 01/01/2027**, hỏi Owner có chờ làn S không.
- FE chọn thuê bao khi cấp (`D21-8`): team FE. Backlog 141 (ngày cứng trong test) trước 01/01.

## 7. Bẫy

- Lệnh `pnpm exec` trong worktree dùng chung `node_modules` qua junction bị chặn; gọi `node node_modules/jest/bin/jest.js`. Xóa worktree như vậy phải gỡ junction trước (`cmd /c rmdir`).
- Chạy nhiều bộ test cùng lúc làm integration đỏ giả (hết 30 giây, 503). Chạy lại ở tải thấp trước khi kết luận.
- Postgres review riêng cổng 55433 (`slm-review-db`, đã xóa); `slm-test-db` 55432 là của Neon.
- Worktree của chat 22 còn lại, xóa được khi không cần: `C:/Users/Asus/AppData/Local/Temp/claude/s/359516278803/scratchpad/be-lane-s`, `…/g4t`. Worktree tài liệu: `C:/Users/Asus/AppData/Local/Temp/claude/s/705335705991/scratchpad/be-docs`.
- Báo cáo Codex nguyên văn nằm ở tệp `tasks/*.output` của phiên, không ở transcript của agent bọc; lưu vào `egm/` ngay khi nhận.
- Đọc log job CI: `gh api --allow-escape-sequences repos/SEP490-FALL2026/BE-dev/actions/jobs/<id>/logs`.
