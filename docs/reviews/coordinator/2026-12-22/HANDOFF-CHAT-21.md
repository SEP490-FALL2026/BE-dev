# HANDOFF 21 — chat điều phối 22/12/2026 (09:30–10:45) → chat 22

> Bản này đủ để bắt đầu. Quyết định: `../2026-12-13/DECISIONS.md` dòng `D22-21` → `D22-28`. Việc cũ hơn: `HANDOFF-CHAT-20.md`, `HANDOFF-CHAT-19.md`. Kiểm lại bằng git/gh trước khi tin.

## 1. Trạng thái (10:40)

| Hạng mục | Trạng thái |
| --- | --- |
| BE `origin/dev` | `b254d92d6`. CI đỏ ở `pnpm audit` tới khi PR `mysql2` merge |
| PR #290 | `docs/coordinator-2026-12-22c`, tài liệu chat 20–21, mở, **chờ Owner merge** (sau `mysql2` thì CI mới xanh) |
| Neon `mysql2` | `fix/deps-mysql2` `52ef875ca`: gỡ hẳn (`D22-21`), 2 tệp. CI `50960005479`: audit, quality, http, e2e xanh; ba job integration còn chạy lúc đo. **Chờ Owner báo xong ⟹ review ⟹ Owner merge** |
| Neon làn S | `feat/d4-doi-goi` `d4a4ed5eb`: S1–S4 + bảng 16 MUT đã commit và đã push. Còn: `git merge origin/dev` một lần sau khi `mysql2` merge, CI, nightly. **Chưa review.** Chat 21 lỡ push hộ nhánh này lúc 10:37 (nối tiếp, không ghi đè); Owner đã báo Neon |
| Bảo G4-T | Owner đã gửi prompt (`D22-27`). Nhánh `tests/ai-fix-audit-1218` (`c57265d9d` lúc giao). Chưa review |
| Docs `main` | `1e8890ae` hơn origin 1 commit, **Owner push** |
| AI-SERVICE #12 | Đã merge |

## 2. Ba gói SPEC

| Gói | Bản | Kết quả đọc gần nhất | Việc tiếp |
| --- | --- | --- | --- |
| Gói 4 AI `packages/ai-fix-2026-12-18/` | SPEC-G4 **0.2.4** | `egm/19` chưa sẵn sàng trên 0.2.3; đã sửa, thử VD-6 bằng hàm thật; Owner cho giao | Review G4-T khi Bảo xong; rồi `PROMPT-G4-DIAG-BAO.md` |
| Khẩn cấp `packages/emergency-seat-2026-12-21/` | SPEC **0.8** (69 VD, 52 MUT) | `egm/10` (lượt 5, hẹp) chưa sẵn sàng trên 0.7; **0.8 chưa ai ngoài điều phối đọc**, hết lượt `D22-28` | Hỏi Owner: giao luôn hay thêm lượt. Khuyến nghị thêm một lượt hẹp, chỉ đọc L4 và luồng cấp quyền: hai lần sửa khóa liền nhau đều có lỗi. Giao Bảo **sau khi làn S merge**; sửa dòng trạng thái SPEC và ghi SHA `dev` vào tin giao |
| Đợt 5A `packages/d5-tool-2026-12-21/` | SPEC-5A **0.5** (51 VD, 50 MUT) | `egm/03` (lượt 1) chưa sẵn sàng trên 0.4. **Lượt 2 (`egm/04`): CHƯA SẴN SÀNG cả hai làn, chat 21 chưa kiểm và chưa sửa** | Kiểm từng điểm `egm/04` trên mã, sửa 0.6 (báo cáo có sẵn câu chép vào SPEC). Còn 1 lượt. Đạt ⟹ Neon: `PROMPT-NEON-B.md`, `PROMPT-NEON-T.md` sau làn S |

**Điểm nặng nhất của `egm/04`:** làn B — `received_at` là giờ bắt đầu giao dịch nên không dùng để biết có dữ liệu mới, phải luôn đọc lại bằng chứng sau khi lấy khóa; làn T — ghi danh dở dang cần dấu phục hồi riêng, hai lần xoay token chồng nhau, gỡ dở dang, so boot id.

## 3. Việc của chat 22, theo thứ tự

1. Review `mysql2` khi Owner báo xong (diff 2 tệp, CI đúng SHA) ⟹ Owner merge ⟹ báo Neon merge `dev` vào làn S; báo Bảo cherry-pick đúng commit đó.
2. Sửa SPEC-5A 0.6 theo `egm/04`; hỏi Owner về gói khẩn cấp 0.8.
3. Làn S khi Owner báo xong: review 16 dòng, đọc hết diff, ≥ 5 đột biến, Postgres 17, CI + nightly đúng SHA. Sau merge: so patch, PR thêm migration vào `scripts/verify/merged-migrations.txt`.
4. G4-T khi Bảo báo xong: review 16 dòng. Cho một reviewer độc lập soát phân nhóm ở `review/G4-T2-METADATA-2026-12-22.md`.
5. **G4-H chưa làm:** dựng bộ giữ kín mới `D:/FPT/FALL2026/.dev/ai-fix-holdout-2/` và `holdout-3/` theo SPEC-G4 §4.1–4.2, reviewer nhãn độc lập, công bố hash trước G4-FIX. Coder không được đọc.
6. Sau DIAG: SPEC-G4 0.3 (luật sửa) + EGM.

## 4. Tồn từ các chat trước

- FE chọn thuê bao khi cấp (`D21-8`): chưa làm, team FE phụ trách.
- Release `main` + deploy T5 **trước 01/01/2027**; `main` ở `7198f8f7c`. Hỏi Owner có chờ làn S không.
- Demo xong **trước 30/12/2026**: nhắc Owner chốt thứ tự nếu không kịp cả ba gói.
- Backlog 131, 144, 147 đóng cùng gói khẩn cấp; 133, 134 đóng cùng 5A; mới: 148, 149; 141 (ngày cứng trong test) trước 01/01. Còn lại ở `backlog/BACKLOG.md`. Đợt 5B chỉ nghiên cứu; Đợt 6–9 chưa mở.

## 5. Chờ Owner

Merge `mysql2` rồi #290; push Docs; báo khi Neon / Bảo xong; quyết giao gói khẩn cấp; 5A tắt các lệnh thử nghiệm đọc dữ liệu thật (`run`, `once`, `canary`, `validate`…) — đã báo, chưa có ý kiến.

## 6. Bẫy

- **Push luôn ghi rõ:** `git -C <worktree> push origin <nhánh>`. Không để `git push` sau dấu `;`: lệnh trước lỗi thì nó chạy ở thư mục khác.
- `MSYS_NO_PATHCONV=1` làm đường dẫn `/tmp/...` hỏng với Python; dùng `C:/...`.
- Codex tự tách phiên con; báo cáo tổng hợp tới sau báo cáo từng vai.
- Worktree tài liệu ở thư mục tạm `C:/Users/Asus/AppData/Local/Temp/claude/s/705335705991/scratchpad/be-docs`; mọi thứ đã push.
- Tệp ngoài Git: `.dev/ai-fix-tune-2/`, `.dev/ai-fix-meta/build_meta.py`, và `case-map.json`, `analysis-facts.json`, `EXTRA-MANIFEST.sha256` cạnh `labels.json` trong `Code/ai-fix-g2-audit` (chưa commit; **không** `git clean`).
