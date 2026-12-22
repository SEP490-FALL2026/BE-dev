# PROMPT Bảo — G4-T, sửa sau review vòng 1 — 22/12/2026

> Trạng thái: **chỉ gửi sau khi Owner chốt độ phủ (việc 3)**.

Nhánh `tests/ai-fix-audit-1218`, từ `c6bee25b0505803119ce018db4ef293e6ad10c1d` hoặc mới hơn của bạn. Đọc bằng `git show origin/<ref>:docs/reviews/packages/ai-fix-2026-12-18/<tệp>` (`<ref>` ghi ở tin giao): `SPEC-G4.md` bản **0.2.5** §1.1, §1.2, §3; `review/REVIEW-G4-T-2026-12-22.md`.

## Việc

1. **R-1** (`scripts/dev/score-ai-audit.ts`): số dòng hàng / dòng thuế khác nhãn không tạo `MISSING_OUTPUT_KEY` / `EXTRA_OUTPUT_KEY`. Dòng thiếu ⟹ mọi ô của dòng sai; dòng dư giữ luật nền. Thiếu trường trong một dòng **có** ở đầu ra vẫn là lỗi cấu trúc. Test trước: VD-2g, VD-3b.
2. **R-2**: thêm VD-1h, VD-1i, VD-2h, VD-6(b3) theo bảng "Bổ sung 0.2.5". Bộ của VD-1h dựng bằng một hàm dùng chung; mỗi biến thể chỉ đổi một điều.
3. **Độ phủ** (Hóa đơn, Trần): mẫu số chỉ gồm ô đúng có nhãn khác `null`. **VD-3c**: 6 ô, 5 nhãn `null` đều đúng, 1 ô `VERIFIED` đúng ⟹ độ đúng 6/6, độ phủ 1/1.

## Đột biến (mỗi cái làm đỏ đúng VD)

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-T7 | Tính lại lỗi cấu trúc khi số dòng lệch | VD-2g, VD-3b |
| MUT-T8 | `passed` bỏ `structure` / bỏ `legacy` / `unexpectedCalls` luôn đạt | VD-1h (từng biến thể) |
| MUT-T9 | Bỏ ngoại lệ `recall_CONTRADICTS` ở `NEW/HAPPY` | VD-1h |
| MUT-T10 | Cặp A/B chỉ so `case` / nhận `stratum` `TUNE` ở `GATE` | VD-1i |
| MUT-T11 | `AI_TIMEOUT` dùng mã `UNAVAILABLE` / `SCAN` cho `VERIFIED` / `NOT_DOCUMENT` bỏ kiểm `lines` / `EMPTY_REASON` nhận danh sách rỗng | VD-2h |
| MUT-T12 | Không lọc `TERM` khỏi `wire` | VD-6(b3) |
| MUT-T13 | Độ phủ tính cả ô nhãn `null` | VD-3c |

## Kiểm và báo xong

Chạy lại hai tệp test, `pnpm lint`, `pnpm typecheck`, 11 MUT cũ vẫn đỏ; push, CI xanh đúng SHA cuối; cập nhật `PROGRESS-G4-T.md` (SHA 40 ký tự, run ID, bảng MUT, bảng GAP). Báo Owner. Không mở PR, không merge, không sửa `src/`.

**Luật cứng:** giữ nguyên khối của `PROMPT-G4-T-BAO.md`. SPEC đọc được hai nghĩa về **cách chấm** ⟹ ghi GAP và dừng task đó, kể cả khi thấy cách hiểu nào cũng hợp lý.
