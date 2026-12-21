# HANDOFF 18 — chat điều phối 21–22/12/2026 → chat 19

> Đọc kèm: `../2026-12-21c/HANDOFF-CHAT-17b.md` (bối cảnh), `../2026-12-13/DECISIONS.md` dòng `D21-5` → `D22-4`, memory `MEMORY.md`. Bài học §2 của `../2026-12-21b/HANDOFF-CHAT-17.md` vẫn đúng.

## 1. Trạng thái (22/12/2026, kiểm bằng git/gh)

| Hạng mục | Trạng thái |
| --- | --- |
| `origin/dev` | `39410673f` — đã merge #286 seat admin S (mã `91be18cfe`) và #287 nợ test Bảo (`b5248e2b6`); cả hai đã review 16 dòng (`packages/seat-admin-2026-12-21/review/REVIEW-SEAT-ADMIN-S-2026-12-21.md`, `coordinator/2026-12-21/REVIEW-TEST-DEBT-BAO-2026-12-21.md`). PR tài liệu #285 (nhánh `docs/coordinator-2026-12-21d`) chứa mọi tài liệu chat 18 + handoff này — Owner merge |
| Dòng 16 checklist hai review | Chưa làm: kiểm `dev` chứa đúng patch (#286 squash của `fix/seat-admin-s`, #287 squash của `tests/review-1221-debt`) — chat 19 làm đầu tiên |
| Đợt 4 làn S | **SẴN SÀNG.** `packages/d4-chu-va-doi-goi-2026-12-17/SPEC-S-2.0.md` **2.0.9** + `PROMPT-NEON-S-2.0.md`; readiness Codex `egm/30` → `egm/37` (lượt cuối `egm/37` SẴN SÀNG). Giao Neon sau khi #285 merge. Làn T đã merge (#281) — Bảo không còn việc Đợt 4 |
| Gói 4 sửa AI | `packages/ai-fix-2026-12-18/SPEC-G4.md` **0.2** (giao được G4-T tooling, G4-DIAG chẩn đoán; G4-H bộ giữ kín mới do điều phối; luật sửa ở 0.3 sau chẩn đoán). EGM 0.1: `egm/11` Codex (3 vai) + `egm/12`–`egm/15` Sonnet — đều CHƯA ĐẠT, đã xử lý ở 0.2 theo `D22-1`…`D22-4`. **Readiness Codex cho 0.2 chưa chạy xong (đã dừng khi đóng chat)** ⟹ chat 19 chạy lại một lượt readiness rồi mới viết prompt giao coder |
| Tài khoản khẩn cấp trừ sức chứa | Hành vi Owner chốt `D21-10` (A), `D21-13` (trả seat ngay khi IT ghi), `D21-14` (tự chuyển sang dòng cùng gói kỳ kế; không có dòng / đổi workspace ⟹ kết thúc + cảnh báo), `D21-15` (dữ liệu cũ chưa có dòng ⟹ chưa trừ, cảnh báo). Bản đồ code: `packages/emergency-seat-2026-12-21/research/CODE-MAP-OCCUPANCY-opus-2026-12-22.md` (2 trigger D1/D2, cửa `SeatOccupancyHook`, ~10 chỗ đếm, đường ghi `updateInTx`, `recordNext`, tiền `emergencySeat`, gate/recovery, seed). **Chưa viết thiết kế 0.2 / SPEC** |
| Đợt 5 | `D21-16`: chat này làm 5A (SPEC + EGM), 5B chỉ nghiên cứu + câu hỏi QĐ định danh. **Chưa bắt đầu** |
| Docs | `main` sạch, khớp origin. **Chưa** sửa theo seat admin đã merge (`D21-11`: `QĐ-147a`, US-13-08 AC-6, SBF-08; đóng backlog 129) |
| Backlog mới | 142 (lượt đầu năm giữ thừa cho thu hồi / cấp muộn thường), 143 (thứ tự khóa tầng 9), 144 (ghi kỳ kế hồi tố khi `N` đổi tại chỗ đã cấp), 145 (fixture thuê bao đã đóng — seat admin). Đóng được 138, 139, 140 (#287 đã merge) |

## 2. Bài học chat 18

- SPEC lớn vùng tiền viết lại một bản (không vá chồng) hội tụ nhanh hơn, nhưng **mỗi phần mở rộng phạm vi giữa chừng** (§5.10 lượt đầu năm) tốn 6 lượt readiness. Hỏi Owner phạm vi *trước* khi viết.
- Giới hạn lượt dùng 5 giờ của Claude làm dừng subagent giữa chừng: báo cáo vẫn đọc được trong thông báo — lưu nguyên văn ngay.
- Gộp 3 vai Codex (design / codebase / readiness) vào **một** lượt gọi tiết kiệm thời gian nối tiếp; báo cáo vẫn tách từng vai.
- Lệnh `gh pr merge` bị chế độ tự duyệt chặn ⟹ Owner merge.

## 3. Việc của chat 19 (theo thứ tự)

1. Kiểm `dev` chứa đúng patch #286, #287 (dòng 16 checklist); đóng backlog 138–140 trong `BACKLOG.md`.
2. **Giao Neon làn S Đợt 4**: gửi `docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/PROMPT-NEON-S-2.0.md` (prompt tự kiểm điều kiện bắt đầu). Chờ Owner báo xong mới review (AGENTS.md §4 bước 6e).
3. **Gói 4 AI**: chạy lại readiness Codex (gpt-6.2-sol high, chỉ đọc) cho `SPEC-G4.md` 0.2 → sửa → viết prompt G4-T + G4-DIAG cho coder (Bảo hoặc Neon theo Owner) → song song điều phối làm G4-T2 (chép `tune-2/`) và G4-H (bộ giữ kín mới qua Codex/Sonnet sinh + reviewer nhãn độc lập, công bố hash).
4. **Tài khoản khẩn cấp**: viết thiết kế 0.2 + SPEC (bảng khoảng chiếm chỗ theo workspace + dòng K2, model thuộc `catalog`, D1/D2 cộng khoảng, `SeatOccupancyHook`, chuyển khoảng trong `recordNext` trước `carry`, kết thúc khi đóng dòng / hủy / hết hạn / đổi workspace, dòng con `emergencySeat`, migration + recovery + gate, seed demo) → EGM đầy đủ → giao Bảo.
5. **Đợt 5A** SPEC/PLAN + EGM; 5B nghiên cứu + câu hỏi QĐ (`packages/d5-tool-2026-12-21/research/`, `D21-9`).
6. Docs sync seat admin (Codex ghi tệp + phản biện chéo), FE chọn thuê bao (`D21-8`), release `main` + deploy T5 trước 01/01, handoff 19.

## 4. Chờ Owner

- Merge #285.
- Chọn coder cho Gói 4 G4-T + G4-DIAG và cho gói tài khoản khẩn cấp (đề xuất: Bảo làm Gói 4 tooling/chẩn đoán vì đang rảnh; tài khoản khẩn cấp giao người xong trước).
