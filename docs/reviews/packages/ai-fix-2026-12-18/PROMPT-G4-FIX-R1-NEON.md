# PROMPT — Gói 4 sửa AI, lượt sửa R1 sau review — coder: Neon

**Bối cảnh:** mã `bc1f6b698` làm đúng 154 ví dụ và đạt bảng số. Review tìm thêm các câu và hóa đơn ngoài ví dụ mà BE đọc sai. Nặng nhất: BE lật ngược kết luận đúng của AI (_Em ko có Figma_ thành "khớp dữ liệu"), và ngày in `21-1-2026` được nhận là `01/01/2026` với mức **đã xác minh**.

**Thứ tự ưu tiên:** prompt này > `SPEC-G4-FIX.md` **0.6 §9** > các mục khác của SPEC > `PLAN-G4-FIX.md`.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-G4-FIX.md` trên `origin/dev` ghi bản **0.6**; cùng thư mục có `VD-G4-FIX-R1.json`.
- Làm tiếp trên nhánh `feat/ai-g4-fix`, worktree `D:/FPT/FALL2026/worktrees/be-ai-g4`. Gộp `origin/dev` vào nhánh trước khi sửa; không rebase, không force-push.
- **Cấm đọc** `D:/FPT/FALL2026/.dev/ai-fix-holdout-2/`, `ai-fix-holdout-3/`, `ai-fix-meta/` và `D:/FPT/FALL2026/.dev/ai-fix-diag-g4/patches/`.

## Skill (đọc `SKILL.md` trước khi làm)

`systematic-debugging`, `test-driven-development`, `verification-before-completion`.

## Việc

Chép nguyên `VD-G4-FIX-R1.json` vào `test/fixtures/ai-g4-fix/vd-r1.json`. Mỗi task một commit, viết test trước và thấy đỏ rồi mới sửa. Trên mã hiện tại tệp này lệch **68 trên 106** phép kiểm; ca nào chưa sửa mà đã xanh là ca giữ hành vi cũ.

| Task | Luật                   | Tệp chính                                                                                                                | Ví dụ                                                      |
| ---- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| R1a  | P7, P8, P11            | `invoice-span.policy.ts`, `repair/invoice-source-format.policy.ts`                                                       | R1a–R1g, R2a–R2h, R5a–R5d                                  |
| R1b  | P9, P10, P12, P13, P14 | `repair/invoice-row.policy.ts`, `invoice-repair.policy.ts`, `invoice-tax-repair.policy.ts`, `invoice-reading.service.ts` | R3a–R3i, R4a–R4d, VD-R24, VD-R26                           |
| R1c  | P2, P3, P4             | `analysis-instruction.policy.ts`, `analysis-readings.policy.ts`                                                          | R10a–R10s, VD-R20 → R22                                    |
| R1d  | P1, P5, P6             | `analysis-holding.policy.ts`, `analysis-postcheck.policy.ts`                                                             | R11a–R11s, R12a, R12b, R13–R13c, R15a–R15e, VD-R23, VD-R25 |

Sau R1d chạy chấm lại (`PLAN-G4-FIX.md` mục 4). Số phải đạt: SPEC §9.4.

## Kiểm và báo xong

`pnpm check`; `pnpm test:http`; integration `ai-assist` trên Postgres 17 riêng; 154 ca cũ và 80 ca của tệp mới; push; CI rồi nightly đúng SHA cuối. Thêm mục **R1** vào `PROGRESS-G4-FIX.md`: SHA 40 ký tự, run ID, bảng VD, bảng MUT-R1 → R13 (đột biến, lệnh, **tên test đỏ chép từ đầu ra**), bảng chấm lại, bảng GAP, phần chưa kiểm. Một dòng ở `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không mở PR, không merge. Báo Owner.

## Luật cứng

1. Làm đúng SPEC-G4-FIX 0.6. Ghi `GAP-n` vào bảng GAP của `PROGRESS-G4-FIX.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
7. **Vùng nhạy cảm riêng của gói này:** mức tin `VERIFIED` và quan hệ `CONTRADICTS`. Hai nghĩa ở P1, P7, P9 ⟹ dừng task đó, hỏi.
8. Không gọi AI thật, không `git stash`, không ghi công AI trong commit. Không thêm từ hay mẫu câu chỉ để một mẫu cụ thể đạt; thấy cần ⟹ GAP.
