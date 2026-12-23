# PROMPT Bảo — tài khoản quản trị khẩn cấp chiếm seat, lượt sửa R1

**Bối cảnh:** review mã `7f6e2b273`. Phần trừ sức chứa, khóa, migration và tổng tiền đều đúng: không tìm thấy đường nào cấp vượt seat. Còn sáu chỗ phải sửa và một nhóm test bắt buộc chưa có. Hai chỗ trong đó là do SPEC cũ nói ngược nhau hoặc chưa nói, nay đã chốt.

**Thứ tự ưu tiên:** prompt này > `SPEC.md` **0.9.3 §5.4** > phần còn lại của SPEC > `PLAN.md` 1.3 mục 7 > skill.

| Task | Lỗi đang có | Luật |
| --- | --- | --- |
| R1a | Thuê bao đổi workspace rồi ghi gia hạn trễ ⟹ lỗi 500, không ghi được. Kỳ quá hạn, gửi lại đúng dòng đang giữ ⟹ 422. `database-business.md` có bốn dòng mất dấu tiếng Việt, thiếu L2, L3 | §5.4-C, F, G |
| R1b | Chỉ còn seat khẩn cấp thì IT không ghi hủy, không bỏ dòng được | §5.4-A |
| R1c | Ghi gia hạn trễ sau khi hệ thống đánh dấu hết hạn: quyền thường sang kỳ mới, seat khẩn cấp mất | §5.4-B |
| R1d | Chi tiết điều chuyển ghi quyền cũ "đã kết thúc" trong khi tác vụ thu hồi đang chờ (GAP-4 sửa 2 trên 3 nơi) | §5.4-D |
| R1e | Số liệu nền ngân sách năm gọi seat khẩn cấp là seat trống | §5.4-E |
| R1f | Các VD bắt buộc chưa có test; nhiều đột biến không test nào bắt | SPEC §11 bảng R1, VD-46, MUT-63 → 67 |

GAP-1, 2, 3, 5: duyệt (GAP-1 đã ghi vào SPEC §2.2). GAP-4: duyệt hướng, làm nốt ở R1d. Báo cáo: `review/REVIEW-EMERGENCY-SEAT-2026-12-23.md`.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `origin/dev` có `SPEC.md` ghi bản **0.9.3** và `PLAN.md` ghi bản **1.3**.
- Làm tiếp trên `feat/emergency-seat`. Gộp `origin/dev` vào nhánh trước; không rebase, không force-push. Điều phối đã thử gộp `e77e49943`: không xung đột, `tsc` và gate xanh.

## Skill (đọc `SKILL.md` trước khi làm)

`executing-plans`, `test-driven-development`, `verification-before-completion`.

## Việc

Làm R1a → R1f đúng thứ tự, mỗi task một commit hoặc hơn. Viết test VD trước, chạy đỏ, sửa, chạy xanh. Tệp và chữ ký: `PLAN.md` mục 7. Không migration mới; thấy cần migration ⟹ GAP vùng nhạy cảm, dừng.

- **R1b:** "nhu cầu khác" phải đọc lúc ghi. Lấy từ bản mục tiêu đã khóa là sai (VD-40(h)).
- **R1c:** bốn điều kiện nối lại nằm trong **một** câu truy vấn, mọi nơi dùng chung. Đọc kỹ đoạn "Dấu bỏ chọn": thiếu nó thì seat người quản lý đã bỏ sẽ tự sống lại. Đây là phần chưa ai chạy thử; lệch với mã ⟹ GAP, dừng R1c, làm R1d trước. Test tranh khóa chạy cả hai thứ tự và kiểm dữ liệu sau commit.
- **R1f:** VD-13b, 15, 15c, 15d, 35 đi qua `RenewalOutcomeService.record`, không gọi thẳng `recordNextPeriod`.

## Kiểm và báo xong

1. `pnpm check`; integration liên quan trên Postgres 17 cục bộ sau mỗi task; `pnpm openapi:export` và `pnpm test:http` khi đổi DTO.
2. MUT-51 → MUT-67: mỗi biến thể đỏ đúng VD ghi ở SPEC §10. Biến thể sống ⟹ báo, không sửa kỳ vọng. Chạy lại MUT-7, 8, 12, 13, 17, 18, 24, 35, 36 vì mã quanh đó đổi.
3. Push; `gh workflow run ci.yml --ref feat/emergency-seat`, xong thì nightly với SHA mã cuối 40 ký tự; đối chiếu SHA thật sự được kiểm.
4. Mục **R1** trong `PROGRESS-EMERGENCY-SEAT.md`: SHA, run ID, bảng **mọi** VD của SPEC ⟹ tên test (gồm VD cũ), bảng MUT, bảng GAP, phần chưa làm. VD nào chưa có test phải ghi rõ.
5. Không mở PR, không merge. Báo Owner.

## Luật cứng

1. Làm đúng SPEC 0.9.3. Ghi `GAP-n` vào bảng GAP của `PROGRESS-EMERGENCY-SEAT.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
5. **Đọc rồi mới viết (`D22-62`):** trước mỗi task đọc `AGENTS.md`, `ARCHITECTURE.md` và quy tắc liên quan trong `docs/rules/`, cùng ít nhất một chỗ làm tương tự đang có trong repo; theo đúng ranh giới module, cách đặt tên và hàm dùng chung sẵn có. Không tạo lớp / hàm mới khi đã có cái dùng được.
6. **Gặp chỗ chưa rõ thì phân tích trước khi chọn hoặc hỏi (`D22-62`):** nêu 2–3 phương án (chỉ có một cách hợp lý thì nói vì sao), so theo nghiệp vụ, code hiện có và rủi ro, rồi chọn cách giải quyết trọn vấn đề. Ghi phương án, lựa chọn, lý do vào `GAP-n`. Vùng thường ⟹ làm luôn theo lựa chọn. Vùng nhạy cảm ⟹ dừng task đó và hỏi, kèm phương án khuyến nghị; không hỏi trống.
7. Không `git stash`, không sửa migration đã có trên nhánh, không sửa CI, không ghi công AI trong commit.
