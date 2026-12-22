# HANDOFF 23 — chat điều phối 22/12/2026 (12:27–15:40) → chat 24

> Đủ để bắt đầu. Quyết định mới: `D22-31` → `D22-41` ở `../2026-12-13/DECISIONS.md`. Kiểm lại bằng git/gh trước khi tin.

## 1. Trạng thái

| Hạng mục | Trạng thái |
| --- | --- |
| BE `origin/dev` | `74945c828`. #292, #293, #294 đã merge. |
| PR tài liệu chat 23 (cuối) | Nhánh `docs/coordinator-2026-12-22g`: `D22-41`, hai SPEC ghi *sẵn sàng giao*, prompt 5A đổi tên, bài đọc duyệt, tin giao, bàn giao này. Kiểm đã mở / merge chưa. |
| Docs `main` | `QĐ-148a` (`ceebcceb`) Owner đã push. |
| Neon, làn S Đợt 4 | **Đang làm.** `d9e854999` (13:02), nightly `50991480134` xanh; CI `50980369219` ở SHA cũ `620284250` đỏ job `http-contract`, chưa ai xem nguyên nhân. |
| Bảo, G4-T | **Đang làm.** `25bbcf8ed` (13:26), CI `50990353874` đỏ, chưa xem. Prompt: `ai-fix-2026-12-18/PROMPT-G4-T-FIX-R1-BAO.md`. |
| Codex | Hết credit từ khoảng 13:50. `D22-38` cho Claude làm thay **chỉ ba việc** đã xong; việc mới theo `D22-10` phải chờ credit hoặc hỏi Owner. |

## 2. Việc của chat 24, theo thứ tự

1. **Owner đọc duyệt** `DOC-DUYET-5A-VA-KHAN-CAP.md`. Có sửa ⟹ sửa SPEC, kiểm mục liên quan, phát lại `TIN-GIAO-5A-VA-KHAN-CAP.md` với mã blob mới (`git rev-parse origin/dev:<SPEC>`).
2. **5A:** Owner tự code, bắt đầu ngay khi duyệt xong và PR tài liệu đã merge (`D22-41`). Trả lời GAP; review sau việc 0 của làn B, sau T1c, sau T3. Owner vẫn được review như mọi coder.
3. **Owner báo Neon xong** ⟹ review vòng 2 làn S (`d4-chu-va-doi-goi-2026-12-17/`, SPEC-S 2.0.11): diff `d4a4ed5eb..<SHA cuối>`, R-1 → R-3, MUT-22 → 25, phần merge `dev`, CI + nightly đúng SHA. Đây là việc chặn gói khẩn cấp.
4. **Làn S merge** ⟹ so patch; PR thêm migration vào `scripts/verify/merged-migrations.txt`; đối chiếu SPEC khẩn cấp với mã làn S bản cuối (SPEC đối chiếu `eed6c4030`, lượt 7 đọc `620284250`): trigger sức chứa S1, `assignment-carry.repo.ts`, `switch_source_assignment_id`, `subscription-renewal-seat.repo.ts`. Khớp ⟹ điền `<SHA dev>`, Owner gửi Bảo.
5. **Owner báo Bảo xong G4-T** ⟹ review vòng 2 theo `REVIEW-G4-T-2026-12-22.md` (R-1, R-2, R-3, MUT-T7 → T14, nguyên nhân CI đỏ). Đạt ⟹ G4-DIAG ⟹ SPEC-G4 0.3 + EGM ⟹ G4-FIX. Bảo ở máy khác: G4-DIAG cần `D:/FPT/FALL2026/.dev/ai-fix-tune-2/`, phải tính cách đưa dữ liệu hoặc chạy trên máy Owner.

## 3. Thứ tự merge dự kiến

Làn S → 5A làn B (rebase, sinh lại `openapi.json`, `docs/generated/`) → khẩn cấp. Làn T ở repo Tool-SEP, độc lập; VD-25 cần làn B. Hai gói sau cùng sửa `openapi.json` và module `optimization` (5A: `usage-rules-seat`; khẩn cấp: `kpi-missed-adjustment`), khác tệp.

## 4. Bộ giữ kín AI — đã khóa

- `.dev/ai-fix-holdout-2/` (chấm), `-3/` (dự phòng). Hash công bố ở `ai-fix-2026-12-18/review/HOLDOUT-2-MANIFEST-2026-12-22.md`. **Không sửa gì** trong hai thư mục; coder không được đọc.
- Báo cáo soát nhãn ở `.dev/ai-fix-meta/LABEL-REVIEW-1…`, `-2…`: **không đưa vào repo** (lộ đề). Phần vẽ lại của hóa đơn và Trần chưa có người thứ hai xem.
- Thư mục nháp `.ceiling-3-stage`, `.invoice-22-stage` còn trong hai bộ (lệnh xóa của Codex bị chặn); không nằm trong manifest. Owner xóa tay được.

## 5. Tồn

- Mốc: demo xong **trước 30/12/2026**, đủ cả ba gói (`D22-30`); release `main` + deploy T5 **trước 01/01/2027**, hỏi Owner có chờ làn S không. Backlog 141 (ngày cứng trong test) trước 01/01.
- Docs: bộ sinh tài liệu API (`Figma UI-UX/API-Integration/tools/build-api-docs.mjs`) chạy lại ra hàng nghìn dòng khác bản trong repo (bản đó ghi BE `32316c7ea9b2`). Khi 5A lên `dev` phải sinh lại đúng SHA mới và rà cả khối.
- Docs: `Diagrams/` có vài thư mục tên ký tự rác, chưa mở, chưa xóa.
- FE chọn thuê bao khi cấp (`D21-8`): team FE.

## 6. Bẫy

- Generator hóa đơn / Trần chạy bằng `Code/AI-module-SEP/.venv/Scripts/python.exe`, `check_set.py` chạy bằng `python` thường.
- Worktree của chat 22–23 (nằm trong Temp, xóa phải gỡ junction `node_modules` trước): `…/359516278803/scratchpad/be-lane-s`, `…/g4t` (đang ở `dev`), tài liệu `…/705335705991/scratchpad/be-docs`.
- Đột biến bộ chấm AI: chép `scripts/dev/score-ai-audit*` và tệp test vào `mut/<tên>/` rồi chạy một lượt jest, 10 bản trong 8 giây.
- Postgres review tạm: container riêng cổng 55433, thêm `-c fsync=off`; `slm-test-db` 55432 là của Neon.
- CI đỏ ba test tháng 12 ở nhánh cũ ⟹ thiếu `d2fd4f8d0` (#278).
