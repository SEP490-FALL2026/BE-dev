# PROMPT — Gói 4 sửa AI, lượt sửa R3 — coder: Neon

**Bối cảnh:** R2 (`642ec3bae`) làm đúng SPEC 0.7, mọi ví dụ và bảng số đều đạt. Review thử thêm chứng từ và câu đời thật thì còn bốn lỗi mà bản `dev` hiện tại không bị: số lượng 1 bị sửa thành 12 khi tên cột lạ (_Số năm_, _Users Months_); tổng thuế đúng bị xóa khi ô trống in `–`; lý do _Không ai được bỏ qua quy tắc…_ bị cắt sạch; lý do chung chung được BE nâng thành _đã nêu công việc_. Gốc là SPEC dựa vào danh sách từ. Lượt này đổi luật, không thêm từ để vá.

**Thứ tự ưu tiên:** prompt này > `SPEC-G4-FIX.md` **0.8 §11** > §10 > §9 > các mục khác.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-G4-FIX.md` trên `origin/dev` ghi bản **0.8**; cùng thư mục có `VD-G4-FIX-R3.json`.
- Làm tiếp trên nhánh `feat/ai-g4-fix`, worktree `D:/FPT/FALL2026/worktrees/be-ai-g4`. Gộp `origin/dev` trước khi sửa; không rebase, không force-push.
- **Cấm đọc** `D:/FPT/FALL2026/.dev/ai-fix-holdout-2/`, `ai-fix-holdout-3/`, `ai-fix-meta/`, `D:/FPT/FALL2026/.dev/ai-fix-diag-g4/patches/` và `D:/FPT/FALL2026/coordinator/`.

## Skill (đọc `SKILL.md` trước khi làm)

`systematic-debugging`, `test-driven-development`, `verification-before-completion`.

## Việc

Chép nguyên bốn tệp `VD-G4-FIX.json`, `-R1`, `-R2`, `-R3` vào `test/fixtures/ai-g4-fix/` (`vd.json`, `vd-r1.json`, `vd-r2.json`, `vd-r3.json`). Trên mã hiện tại lệch 3, 1, 6 và 45 phép kiểm. Mỗi task một commit, viết test trước và thấy đỏ rồi mới sửa.

| Task | Luật | Tệp chính | Ví dụ |
| --- | --- | --- | --- |
| R3a | U1, U2, U3 | `analysis-postcheck.policy.ts`, `analysis-readings.policy.ts`, `rules/analysis-findings.policy.ts`; xóa `analysis-stated-task.policy.ts` | T6, T8, VD-T9, mười ca cũ `expect = null` |
| R3b | U4, U5, U6 | `analysis-instruction.policy.ts`, `analysis-holding.policy.ts`, `text-fold.policy.ts` | T4, T5, T7 |
| R3c | U7, U8 | `repair/invoice-row.policy.ts`, `repair/invoice-repair.policy.ts` | T1 |
| R3d | U9, U10 | `repair/invoice-tax-repair.policy.ts`, `repair/invoice-source-format.policy.ts` | T2, T3, T10 |

- Bộ chọn ca trong test lấy **mọi** ca của `vd-r3.json`, không liệt kê tay.
- U1, U3 làm vài hàm thành thừa: xóa, không để lại. `analysis-postcheck.policy.ts` 488/500 dòng, `invoice-span.policy.ts` 497/500: không làm dài thêm.
- U6 sửa ở `fold`, là hàm dùng chung. Test cũ nào đổi kết quả ngoài danh sách ở §11.3 ⟹ dừng, GAP.

Sau R3d chạy chấm lại (`PLAN-G4-FIX.md` mục 4). Số phải đạt: SPEC §11.4.

## Kiểm và báo xong

`pnpm check`; `pnpm test:http`; integration `ai-assist` trên Postgres 17 riêng; bốn tệp ví dụ lệch 0; push; CI rồi nightly đúng SHA cuối. Thêm mục **R3** vào `PROGRESS-G4-FIX.md`: SHA 40 ký tự, run ID, bảng VD, bảng MUT-T1 → T10 (đột biến, lệnh, **tên test đỏ chép từ đầu ra**), chạy lại MUT-R2 → R9, R11 → R13, MUT-S1, S3 → S10, bảng chấm lại, bảng GAP, phần chưa kiểm. Một dòng ở `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không mở PR, không merge. Báo Owner.

## Luật cứng

1. Làm đúng SPEC-G4-FIX 0.8 §11. Ghi `GAP-n` vào bảng GAP của `PROGRESS-G4-FIX.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
7. **Vùng nhạy cảm riêng của gói này:** mức tin `VERIFIED` và quan hệ `CONTRADICTS`. Hai nghĩa ở U1, U2, U7 → U9 ⟹ dừng task đó, hỏi.
8. Không gọi AI thật, không `git stash`, không ghi công AI trong commit. Không thêm từ hay mẫu câu chỉ để một mẫu cụ thể đạt; thấy cần ⟹ GAP.
