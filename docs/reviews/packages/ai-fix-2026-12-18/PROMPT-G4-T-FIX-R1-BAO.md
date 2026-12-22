# PROMPT Bảo — G4-T, sửa sau review vòng 1 — 22/12/2026

> Trạng thái: **sẵn sàng gửi** (`D22-31` đã chốt độ phủ).

Nhánh `tests/ai-fix-audit-1218`, từ đầu nhánh hiện tại `68abc5472deea3a86c8a7567c7bf65161e6ed16e`. Đọc bằng `git show origin/<ref>:docs/reviews/packages/ai-fix-2026-12-18/<tệp>` (`<ref>` ghi ở tin giao): `SPEC-G4.md` bản **0.2.6** §1.1, §1.2, §3; `review/REVIEW-G4-T-2026-12-22.md`.

## Việc

1. **R-1** (`scripts/dev/score-ai-audit.ts`): số dòng hàng / dòng thuế khác nhãn không tạo `MISSING_OUTPUT_KEY` / `EXTRA_OUTPUT_KEY`. Dòng thiếu ⟹ mọi ô của dòng sai; dòng dư giữ luật nền. Thiếu trường trong một dòng **có** ở đầu ra vẫn là lỗi cấu trúc. Test trước: VD-2g, VD-3b.
2. **R-2**: thêm VD-1h, VD-1i, VD-2h, VD-6(b3) theo bảng "Bổ sung 0.2.5". Bộ của VD-1h dựng bằng một hàm dùng chung; mỗi biến thể chỉ đổi một điều.
3. **Độ phủ** (Hóa đơn, Trần): mẫu số chỉ gồm ô đúng có nhãn khác `null`. **VD-3c**: 6 ô, 5 nhãn `null` đều đúng, 1 ô `VERIFIED` đúng ⟹ độ đúng 6/6, độ phủ 1/1.
4. **R-3**: mẫu `SCAN`, `AI_UNAVAILABLE`, `AI_TIMEOUT` có `final` `null` không tạo lỗi cấu trúc, kể cả khi mẫu sai mã. Hiện `scoreCell` chỉ miễn khi `scoreErrorCase` trả đúng, nên một mẫu sai mã sinh 14 lỗi cấu trúc và làm đỏ cả lượt. Test trước: **VD-2i**.
5. **CI đỏ**: cả ba test hỏng (`budget-harness-december`, `spend-budget-check-years` ở shard 1; `budget-table` ở shard 2) là lỗi ngày giả lập 20/12, đã sửa trên `dev`. Làm `git cherry-pick d2fd4f8d0a6e69eb6e73ac804d15d7ac6d218682` (chỉ ba tệp test integration, áp sạch, điều phối đã chạy 22/22 xanh trên nhánh của bạn). Không merge cả `dev`, không sửa gì thêm ở ba tệp này.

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
| MUT-T14 | Chỉ miễn lỗi cấu trúc khi mẫu lỗi đúng (như mã hiện tại) | VD-2i |

## Kiểm và báo xong

Chạy lại hai tệp test, `pnpm lint`, `pnpm typecheck`, 11 MUT cũ vẫn đỏ; push, CI xanh đúng SHA cuối; cập nhật `PROGRESS-G4-T.md` (SHA 40 ký tự, run ID, bảng MUT, bảng GAP). Báo Owner. Không mở PR, không merge, không sửa `src/`.

## Luật cứng

1. Làm đúng `SPEC-G4.md` 0.2.6. Ghi `GAP-n` vào bảng GAP của `PROGRESS-G4-T.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa** (hai câu / hai bước cho kết quả khác nhau ở cùng một ca), theo mức rủi ro (D16-AF):
     - **Vùng thường** (chữ, hiển thị, validation, đọc / lọc dữ liệu): tự phân tích code + nghiệp vụ, chọn cách hiểu hợp lý nhất, làm tiếp; ghi GAP gồm cả hai cách hiểu, cách đã chọn và lý do. Điều phối duyệt khi review.
     - **Vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB / thứ tự khóa, migration, hợp đồng API / mã lỗi): ghi GAP nêu cả hai cách hiểu, **dừng task đó**, báo điều phối; làm task khác không phụ thuộc trong lúc chờ.
   - (c) Viết test có **kỳ vọng không nằm trong bảng VD/MUT** (ca lai, ca biên tự nghĩ ra) ⟹ ghi GAP kèm tên test và kỳ vọng để điều phối duyệt; không tự coi đó là luật.
   - (d) SPEC lệch code thật (tên hàm, tệp, dòng không đúng) ⟹ ghi GAP; lệch làm đổi hành vi ⟹ dừng task, báo.
   - GAP chặn task thì dừng và báo.
2. Mỗi `VD-n` có ít nhất 1 test; tên test bắt đầu bằng mã VD. Không sửa kỳ vọng VD.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó; ghi lý do trong thân commit `SPEC <mục>: <cũ> ⟹ <mới>`.
4. Lựa chọn chưa có trong SPEC: vùng thường được tự chọn sau khi phân tích (ghi GAP, lý do); vùng nhạy cảm không tự quyết — đi qua GAP và dừng task đó (D16-AF).

**Riêng gói này:** định nghĩa chấm ở `SPEC-G4.md` §1 là **cổng** — đọc được hai nghĩa ở §1 coi như vùng nhạy cảm (dừng T đó, hỏi). Không ghi token, URL app, secret vào tệp hay log.
