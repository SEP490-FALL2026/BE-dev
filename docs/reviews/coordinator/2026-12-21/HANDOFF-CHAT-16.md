# HANDOFF 16 — chat điều phối 21/12/2026 → chat điều phối sau

> **Đọc theo thứ tự:** (1) tệp này; (2) `../2026-12-13/DECISIONS.md` dòng `D20-1` → `D21-4`; (3) tệp gắn với từng việc ở §3; (4) memory `MEMORY.md`. Handoff trước: `../2026-12-20/HANDOFF-CHAT-15.md` (vẫn đúng cho phần lịch sử, §3 cũ đã thay bằng §3 dưới).

## 1. Trạng thái (21/12/2026, 09:20 — kiểm bằng git/gh)

| Hạng mục                          | Trạng thái                                                                                                                                                                                                                                                                                                                                  |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin/dev`                      | `4fc6f0cdc`, chưa đổi từ 20/12. `main` vẫn `7198f8f7c`. PR mở: #276 (tài liệu, nhánh `docs/coordinator-2026-12-20`) — PR mới của nhánh này thay #276                                                                                                                                                                                        |
| **CI đỏ từ 21/12 trên mọi nhánh** | 3 test ghim ngày `${year}-12-20`: `budget-harness-december`, `budget-table` (ca Q3 = A), `spend-budget-check-years` (ca pending spend). Điều phối đã thử cách sửa trên Postgres riêng: 22/22 đạt; bỏ sửa thì đỏ đúng 3 test. Đã có nhánh **`fix/test-dates-dec` `bd8024729`** (coder làm theo `PROMPT-NEON-TEST-DATES.md`), **chưa review** |
| Neon T5 sửa                       | `fix/d3b-cost-tests`: mã `435aea788`, cuối `1f1894861` (chỉ thêm PROGRESS). logs: "CI đỏ 0" — đỏ do 3 test ngày, không do T5                                                                                                                                                                                                                |
| Neon Gói 3 AI                     | BE `fix/ai-fix-g3` `585308ac8`, AI `c4c93804c`. logs 01:14: "`tune/` đạt, 1 GAP" (PROGRESS ở BE `tests/ai-fix-audit-1218` mục 6 "Sửa 0.6"). **Chưa review đầy đủ**, chưa chấm bộ giữ kín                                                                                                                                                    |
| Neon làn T Đợt 4                  | `feat/d4-chu` `48ffba4fd` "XONG-CHỜ-REVIEW", 3 GAP. CI `50663691486` và nightly `50667743356` đỏ **chỉ** ở 3 test ngày. MUT-10 `50671051896`, MUT-11 `50672750212` (bị hủy — kiểm log trước khi tin)                                                                                                                                        |
| Bảo                               | `fix/d3b-role-right-end` `6fd242ccd` (SPEC 3b 1.0 §17), CI `50711234910` đang chạy lúc 09:19                                                                                                                                                                                                                                                |
| Docs                              | `main` hơn `origin/main` **5 commit**, cuối `712c41e0`. Astra xác nhận **GO** (`docs-sync/17-wave8-confirm2-astra.md`). **Owner push** khi tiện                                                                                                                                                                                             |
| Đợt 5                             | Hai lượt nghiên cứu astra xong, 11 câu chờ Owner (`../../packages/d5-tool-2026-12-21/research/00-CAU-HOI-OWNER.md`)                                                                                                                                                                                                                         |
| Seat admin workspace              | Owner chọn hướng A1 (21/12); EGM 3 vòng: không giao code được. Đã hỏi lại S/A1 (`../../packages/seat-admin-2026-12-21/CAU-HOI-OWNER.md`)                                                                                                                                                                                                    |

**Không đưa `dev` lên `main`** tới khi hai nhánh sửa 3b merge (`D20-3`). T5 phải deploy trước 01/01/2027 (`D19-12`, runbook `../2026-12-18/RUNBOOK-DEPLOY-DOT3.md`).

## 2. Luật và bài học mới trong chat 16

- **`D21-2` (AGENTS.md §4 bước 6e):** không review, không chạy CI, không merge nhánh của coder tới khi Owner báo coder đó xong, dù thấy commit hay CI xanh. Chat 16 đã lỡ chạy CI trùng nightly của Neon — không lặp lại.
- **Review phải theo đủ luật** (Owner nhắc 21/12): checklist 16 dòng có bằng chứng, đọc toàn bộ diff, ≥ 5 đột biến tự chạy, CI + nightly đúng SHA cuối, đối chiếu SPEC/QĐ/kiến trúc, production wiring, báo phần chưa kiểm. Còn dòng trống ⟹ không merge. Prompt 4+6 sau này áp cùng luật cho toàn BE.
- **Codex:** hạn mức có thể hết giữa chừng ("out of credits" lúc 00:42) — kiểm `tail` log mỗi lượt. Owner không mua thêm credit. Lịch hồi hạn mức theo Owner: 02:05 rồi mỗi 5 giờ. Chạy nối tiếp từng lượt.
- **Đề bài EGM cho Codex:** đừng dán phần đầu tệp `egm-*.agent.md` (cấm chạy lệnh) — reviewer sẽ trả "chưa đọc được tệp". Dùng persona gốc `…/egm/0.2.0/agents/<vai>.md` và ghi rõ "được chạy lệnh chỉ đọc". Mẫu: `docs-sync/PROMPT-*.md`, đề bài EGM ở mục 7 dưới.
- **Docs PASS bộ kiểm chưa đủ:** các checker chỉ so nguồn với bản sinh; lỗi nghiệp vụ vẫn lọt (đợt 7 PASS 12/12 mà còn 14 Required). Luôn cần một lượt astra đối chiếu sổ quyết định và code, và điều phối tự kiểm số học ở ví dụ tiền.
- **Bản xem lệnh:** lệnh xóa kiểu `rm -f "$L"/*` bị chặn an toàn — ghi kết quả vào thư mục mới thay vì xóa.
- **Postgres cục bộ cho integration:** cổng 55471/55481 bị Windows giữ; cổng `5439` dùng được. Role phải `LOGIN NOSUPERUSER CREATEDB NOCREATEROLE`. Đã xóa container của điều phối; container `slm-test-db*` là của coder.

## 3. Việc của chat sau (theo thứ tự)

1. **Gỡ CI đỏ:** chờ Owner báo xong `fix/test-dates-dec` ⟹ review (diff chỉ 3 tệp test; kiểm đúng 3 chỗ `-12-20` ⟹ `-12-31`, không đổi kỳ vọng; tự chạy 3 tệp trên Postgres riêng) ⟹ merge ⟹ báo các coder merge `origin/dev` vào nhánh mình và chạy lại CI. Không review nhánh khác khi CI của nó còn đỏ vì 3 test này.
2. **Kiểm Docs đã push** (`git -C D:/FPT/FALL2026/Docs status`). Chưa push ⟹ nhắc Owner.
3. **Review khi Owner báo xong** (mỗi nhánh một báo cáo 16 dòng trong `packages/<gói>/review/`):
   - **T5 sửa** `fix/d3b-cost-tests` (`PROMPT-NEON-T5-FIX.md`). Chat 16 đã làm trước một phần (chưa phải review): diff đúng 4 mục; MUT-15, MUT-16 và 6 đột biến tự thêm đều bị test bắt; bản gốc 88/88. Còn: checklist đủ, CI + nightly xanh sau khi merge test ngày ⟹ merge.
   - **Gói 3 AI** BE + AI-module: review đầy đủ từ đầu. Chat 16 đã chạy (chưa phải review): unit `ai-assist` 890/890; MUT-40 → MUT-50 bị bắt; 6 đột biến thêm, 1 sống: bỏ `stripNegationExceptions` ở phần chữ **sau** tên công cụ (`allowsHeldConsistency`) — code đúng, **thiếu test** (Minor). AI-module 297 test đạt, ruff sạch, MUT-46 + 2 đột biến schema thuế bị bắt. Thuế âm đi vào điền sẵn hóa đơn: `nonDeductibleTax` chỉ ghi khi > 0, net ≤ 0 ⟹ `CREDIT_NOTE` — an toàn. Sau merge: **điều phối tự chấm 3 lượt bộ giữ kín** `D:/FPT/FALL2026/.dev/ai-fix-holdout/` (không cho coder xem) ⟹ Owner deploy AI 27/12.
   - **Làn T Đợt 4** `feat/d4-chu` (3 GAP, `PROGRESS-D4-T.md`): kiểm lại MUT-10/11 vì hai run bị hủy.
   - **Bảo** `fix/d3b-role-right-end`: `PROMPT-BAO-P2-FIX.md`, SPEC 3b 1.0 §17; kỹ cổng thu hồi, VD-29 → VD-29h, MUT-17 → MUT-20 ⟹ merge ⟹ bỏ chữ "đang chờ code / chờ hiện thực" ở `QĐ-146d`, BRD, US-07-14 AC-16, mainflows, SM-02, SBF-18 (Docs).
   - Subagent Opus: tối đa 1 cho cả đợt, effort `high`, chỉ khi quá tải (`D20-1`, `D20-4`).
4. **Seat admin:** Owner chọn S hoặc A1 (§4 câu 1–2).
   - **S:** không đổi code. Giao Codex sửa Docs (bỏ phần seat admin ở `QĐ-121b`, chỉnh `QĐ-77d`, US-07-14 AC-3, US-13-08, SBF-08, ghi cách đóng _Báo nhầm_ cho admin miễn phí); đóng backlog 129; điều phối kiểm màn cấp của FE có cho IT chọn thuê bao (`subscriptionId`) không.
   - **A1:** sửa SPEC theo 10 điểm EGM (`egm/00-TONG-HOP.md`, `01`–`03`), chạy lại đủ EGM. Migration lấy số sau làn S.
5. **Đợt 5:** Owner trả 11 câu ⟹ SPEC/PLAN 5A hai làn (Tool `Code/Tool-SEP` và BE `usage`/`optimization`) ⟹ EGM đầy đủ ⟹ prompt. Ưu tiên P0: cổng dừng thu chung của Tool, bỏ tự `codex logout`, ngày 0 response không tính "đã xuất hiện" (BE).
6. **Làn S Đợt 4:** sau khi T và `fix/d3b-role-right-end` merge: readiness trên SHA giao, điền `<SHA_S>`, `<N_OPENAPI>`, `<MIGRATION_D4>` (> `20261231010500`; nếu seat admin chọn A1 thì xếp hai migration với nhau).
7. **Backlog:** 123 (`OFFB-REVOKE-LASTDAY`), 124–126, 128, 130–134 (mới, §6). Kiểm VPS 22/12 (chỉ đọc). Release `main` theo runbook khi đủ điều kiện `D20-3`; deploy T5 trước 01/01.
8. **Cuối chat:** handoff 17 vào `docs/reviews/coordinator/<ngày>/`, mở PR tài liệu.

## 4. Chờ Owner chốt

1. **Seat admin — S hay A1?** Khuyến nghị **S** (không đổi code, kịp 30/12). Chi tiết và bảng so sánh: `../../packages/seat-admin-2026-12-21/CAU-HOI-OWNER.md`.
2. **Tài khoản khẩn cấp có ô "chiếm seat" nhưng code không trừ sức chứa** (`QĐ-77d`, BRD `INV-01` nói trừ). Khuyến nghị: giữ luật, ghi backlog (dòng 131), IT đối chiếu số seat với hãng trước khi cấp.
3. **Đợt 5 — 11 câu:** `../../packages/d5-tool-2026-12-21/research/00-CAU-HOI-OWNER.md` (khuyến nghị: làm 5A theo máy + báo cáo hãng; dừng cả thu lẫn gửi khi máy bị dừng; tắt hook/telemetry ở bản chạy với công ty; bỏ tự logout; 0 response không tính xuất hiện; gửi bù 14 ngày chia lô 7 ngày …).
4. (Nếu S) có cần giao FE việc cho IT chọn thuê bao khi cấp không — điều phối kiểm FE trước.

## 5. Đã trả lời Owner trong chat 16 (không hỏi lại)

`D21-1` → `D21-4` (sổ `../2026-12-13/DECISIONS.md`). Owner giao Neon làn T Đợt 4 (đã chạy). Owner đặt lịch 02:05 cho Codex.

## 6. Việc mới vào backlog (dòng 130–134)

| Dòng | Việc                                                                                                                                                                                                                                                 |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 130  | Bộ chính sách khởi tạo trong code (`src/modules/policies/initial/pol-gen`, `pol-mf1`, `pol-mf3`, `pol-usage`) còn luật cũ: GH-2, _Dùng lâu dài_, `K1` 1–9 tháng, ân hạn điều chuyển. Docs `Decisions/Bộ chính sách khởi tạo.md` đã đúng ở `712c41e0` |
| 131  | Tài khoản khẩn cấp "chiếm seat" không trừ sức chứa (§4 câu 2)                                                                                                                                                                                        |
| 132  | `K2` cấp trễ có chốt lại phần năm nay/năm sau theo `QĐ-116ah` không — Docs ghi GAP ở `giai-thich-kho-gia-han-chi-phi-ngan-sach.md` bảng luật mục 3                                                                                                   |
| 133  | Tool: không có cổng dừng thu chung; Desktop/hook/OTel/lịch đọc và ghi khi đã bị dừng; tự `codex logout` (Đợt 5)                                                                                                                                      |
| 134  | BE: ngày collector 0 response vẫn tính "đã xuất hiện" ⟹ G3 thành G4, qua cổng danh tính chưa khớp (Đợt 5)                                                                                                                                            |

## 7. Tệp của chat 16

- Docs đợt 7–8: `docs-sync/13` → `17` (báo cáo nguyên văn) và `docs-sync/PROMPT-14` → `PROMPT-17` (đề bài).
- Seat admin: `../../packages/seat-admin-2026-12-21/` (SPEC/PLAN 0.1 nháp, `CAU-HOI-OWNER.md`, `egm/00` → `03`).
- Đợt 5: `../../packages/d5-tool-2026-12-21/research/` (hai báo cáo astra, đề bài, câu hỏi Owner).
- Sửa test ngày: `PROMPT-NEON-TEST-DATES.md`.
- Prompt mở chat mới: `PROMPT-MO-CHAT-17.md`.
