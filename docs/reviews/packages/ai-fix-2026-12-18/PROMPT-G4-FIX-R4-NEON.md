# PROMPT — Gói 4 sửa AI, lượt sửa R4 — coder: Neon

**Bối cảnh:** R3 (`89fef0f45`) làm đúng SPEC 0.8, nhưng chấm bằng AI thật trên bộ chưa từng thấy thì **không đạt**. Phần Phân tích kém cả bản `dev`: câu _Em chưa được cấp ghế Figma_, AI nói đúng là _trái_, BE bỏ đi vì chữ `ghế` không có trong danh sách từ. Phần Hóa đơn: mô tả dính đơn vị tính ở bảng có thứ tự cột lạ vẫn ghi _chắc chắn_. Lượt này chỉ sửa hai điểm đó. Số đo: `review/HOLDOUT-G4-2026-12-24.md`.

**Thứ tự ưu tiên:** prompt này > `SPEC-G4-FIX.md` **0.9 §12** > §11 > §10 > các mục khác.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-G4-FIX.md` trên `origin/dev` ghi bản **0.9**; cùng thư mục có `VD-G4-FIX-R4.json`.
- Làm tiếp trên `feat/ai-g4-fix` (đầu nhánh `f24783987`), worktree `D:/FPT/FALL2026/worktrees/be-ai-g4`. Gộp `origin/dev` trước; không rebase, không force-push.
- **Cấm đọc** `D:/FPT/FALL2026/.dev/ai-fix-holdout-2/`, `ai-fix-holdout-3/`, `ai-fix-holdout-results/`, `ai-fix-meta/`, `D:/FPT/FALL2026/.dev/ai-fix-diag-g4/patches/` và `D:/FPT/FALL2026/coordinator/`.

## Skill (đọc `SKILL.md` trước khi làm)

`systematic-debugging`, `test-driven-development`, `verification-before-completion`.

## Việc

Chép năm tệp `VD-G4-FIX.json`, `-R1` → `-R4` vào `test/fixtures/ai-g4-fix/` (`vd.json`, `vd-r1.json` → `vd-r4.json`). Trên `89fef0f45`: `vd-r4.json` lệch 17 / 30 phép kiểm, `vd.json` lệch 1 (`F11k6`), ba tệp kia lệch 0. Mỗi task một commit, viết test trước và thấy đỏ rồi mới sửa. Riêng R4c: mã vốn đúng, test phải xanh ngay và đỏ trên bản đột biến.

| Task | Luật | Tệp chính | Ví dụ |
| --- | --- | --- | --- |
| R4a | W1, W2 | `analysis-postcheck.policy.ts` (`fallbackRelationForClause`) | W1, W2, `F11k6` |
| R4b | W3 | `invoice-reading/repair/invoice-row.policy.ts`, `invoice-repair.policy.ts` | W3 |
| R4c | MUT-W4 (bảng ở SPEC §12.3) | tệp test tương ứng; **không** sửa mã | bảy test |

- Bộ chọn ca lấy **mọi** ca của `vd-r4.json`, không liệt kê tay.
- **Không thêm từ nào** vào danh sách từ đệm hay danh sách đơn vị. Thấy cần ⟹ GAP.
- `analysis-postcheck.policy.ts` sát trần 500 dòng: tách hằng hoặc hàm của W2 sang tệp có sẵn cùng thư mục nếu vượt.

Sau R4b chạy chấm lại (`PLAN-G4-FIX.md` mục 4). Số phải đạt: SPEC §12.3.

## Kiểm và báo xong

`pnpm check`; `pnpm test:http`; integration `ai-assist` trên Postgres 17 riêng; năm tệp ví dụ lệch 0; push; CI rồi nightly đúng SHA cuối. Thêm mục **R4** vào `PROGRESS-G4-FIX.md`: SHA 40 ký tự, run ID, bảng VD, bảng MUT-W1 → W4 (đột biến, lệnh, **tên test đỏ chép từ đầu ra**), chạy lại MUT-T1 → T10, bảng chấm lại, bảng GAP, phần chưa kiểm. Một dòng ở `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không mở PR, không merge. Báo Owner.

## Luật cứng

1. Làm đúng SPEC-G4-FIX 0.9 §12. Ghi `GAP-n` vào bảng GAP của `PROGRESS-G4-FIX.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
7. **Vùng nhạy cảm riêng của gói này:** mức tin `VERIFIED` và quan hệ `CONTRADICTS`. Hai nghĩa ở W1, W2, W3 ⟹ dừng task đó, hỏi.
8. Không gọi AI thật, không `git stash`, không ghi công AI trong commit. Không thêm từ hay mẫu câu chỉ để một mẫu cụ thể đạt; thấy cần ⟹ GAP.
