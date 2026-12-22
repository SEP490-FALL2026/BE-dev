# HANDOFF 17b — chat điều phối 21/12/2026 (tối, sau HANDOFF-CHAT-17) → chat 18

> **Thay** `../2026-12-21b/HANDOFF-CHAT-17.md` ở §1, §3, §4; phần §2 (bài học), §5 (tệp) của handoff 17 vẫn đúng. Đọc thêm `../2026-12-13/DECISIONS.md` dòng `D21-5` → `D21-11`.

## 1. Trạng thái thay đổi so với handoff 17

| Hạng mục                        | Trạng thái                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PR                              | #283 (handoff 17) đã merge. PR tài liệu mới: nhánh `docs/coordinator-2026-12-21c` (gói seat admin 1.1, `D21-11`, handoff này)                                                                                                                                                                                                                                                     |
| Docs                            | Owner đã push tới `3dcdec51` (QĐ-147a). `QĐ-147a` cần sửa theo `D21-11` **sau khi** gói seat admin merge                                                                                                                                                                                                                                                                          |
| Seat admin                      | **SPEC 1.3 + PROMPT-NEON — Codex xác nhận SẴN SÀNG (`egm/07`), giao Neon sau khi PR tài liệu này merge** (`packages/seat-admin-2026-12-21/`). Readiness `egm/04` (1.0) ⟹ 1.1; `egm/05` (1.1): phần luật (T1) đã xử lý, phần seed còn vướng ⟹ 1.2 tách seed: giữ đổi ca `NV-ITA2` (bắt buộc), **hoãn** trưởng phòng IT + 2 Request admin sang gói seed + tài khoản khẩn cấp (§4.3) |
| Tài khoản khẩn cấp trừ sức chứa | **Tách khỏi seat admin** (việc khác: `QĐ-77d` nói tài khoản quản trị khẩn cấp _chiếm seat_ phải trừ sức chứa, code không trừ — backlog 131). Owner chọn **A** (`D21-10`): khi khai _chiếm seat_, IT chọn dòng thuê bao của workspace; sổ số seat giữ 1 seat; tiền vào _Chưa phân bổ — kho_; không Request. Cần migration ⟹ SPEC + EGM đầy đủ                                      |

## 2. Việc của chat 18 (theo thứ tự)

1. **Seat admin** (Neon đang/ sắp code `fix/seat-admin-s`, SPEC 1.2): Owner báo xong ⟹ review 16 dòng (MUT-1 → MUT-6) ⟹ merge ⟹ Codex sửa Docs `QĐ-147a`, US-13-08 AC-6, SBF-08 theo `D21-11` (đóng backlog 129).
2. **Làn S Đợt 4 — SPEC 2.0** gộp một bản (handoff 17 §3.1; `egm/28`, `egm/29`) ⟹ EGM 3 vòng mạnh Codex ⟹ giao Neon sau seat admin (cùng Neon, làm nối tiếp).
3. **Gói 4 sửa AI + bộ giữ kín mới** (handoff 17 §3.2, `D21-5`).
4. **Gói seed + tài khoản khẩn cấp trừ sức chứa** — thiết kế 0.1 (`packages/emergency-seat-2026-12-21/DESIGN-0.1.md`) bị Codex bác mô hình assignment (`egm/01`): viết thiết kế 0.2 theo bảng khoảng chiếm chỗ, hỏi Owner 3 hành vi, rồi SPEC (phương án A, `D21-10`; kèm seat admin §4.3 `D21-11`: trưởng phòng IT vai `MANAGER`, chuyển R07–R09 và R53 sang phòng không trưởng khác, 2 Request admin đã cấp — lưu ý `egm/05`: gate `shared-demo-v5-organization.spec.ts`, BM-10/snapshot Y+1, R53 `PENDING`, chọn cặp người xin + dòng kho đủ ghế, `--continue` exit 2): SPEC/PLAN + migration + EGM đầy đủ ⟹ giao Bảo sau lượt nợ test.
5. **Đợt 5 (5A + 5B)** (handoff 17 §3.4, `D21-9`).
6. Review Bảo khi Owner báo xong (`PROMPT-BAO-TEST-DEBT-2026-12-21.md`).
7. FE chọn thuê bao (`D21-8`), backlog, release `main`, deploy T5 trước 01/01, handoff 18.

## 3. Chờ Owner

- Không có câu mới. Báo khi Bảo / Neon xong.
