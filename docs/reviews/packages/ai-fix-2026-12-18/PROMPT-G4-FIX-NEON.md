# PROMPT — Gói 4 sửa AI: G4-FIX (BE), coder: Neon

**Bối cảnh:** AI đọc hóa đơn và lý do xin phần mềm khá đúng, nhưng BE bỏ mất nhiều kết quả đúng hoặc không phát hiện lỗi đọc rõ ràng. Gói này sửa luật ở BE để vượt cổng 90 %. **Không** đổi model, prompt hay dịch vụ AI.

**Thứ tự ưu tiên:** prompt này > `SPEC-G4-FIX.md` 0.1 cùng thư mục (`origin/dev`, đúng mã blob ghi ở tin giao) > `PLAN-G4-FIX.md` > skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- SPEC trên `origin/dev` ghi bản **0.1**.
- Nhánh `feat/ai-g4-fix` từ `origin/dev`, worktree riêng `D:/FPT/FALL2026/worktrees/be-ai-g4` (`git worktree add -b feat/ai-g4-fix D:/FPT/FALL2026/worktrees/be-ai-g4 origin/dev`).
- **Cấm đọc** `D:/FPT/FALL2026/.dev/ai-fix-holdout-2/`, `ai-fix-holdout-3/`: đọc là hỏng bộ chấm. Được đọc `tune/`, `ai-fix-tune-2/`, `ai-fix-diag-g4/`.

## Skill (đọc `SKILL.md` trước khi làm)

`executing-plans`, `test-driven-development`, `verification-before-completion`.

## Việc

F1 → F8 theo `PLAN-G4-FIX.md` mục 3, mỗi task một commit, viết test VD trước. Sau F2 và F7 chạy chấm lại (PLAN mục 4), dán số vào PROGRESS.

Luật trong SPEC là luật chung. Không thêm từ, tên phần mềm hay mẫu câu chỉ để một mẫu cụ thể đạt; thấy cần ⟹ GAP.

## Kiểm và báo xong

`pnpm check`; `pnpm test:http`; integration `ai-assist` trên Postgres 17 riêng; push; CI rồi nightly đúng SHA cuối. `PROGRESS-G4-FIX.md` cùng thư mục: SHA 40 ký tự, run ID, bảng VD, bảng MUT, bảng chấm lại, bảng GAP, phần chưa kiểm. Một dòng ở `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không mở PR, không merge. Báo Owner.

## Luật cứng

1. Làm đúng SPEC-G4-FIX 0.1. Ghi `GAP-n` vào bảng GAP của `PROGRESS-G4-FIX.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
5. **Vùng nhạy cảm riêng của gói này:** mức tin `VERIFIED` và quan hệ `CONTRADICTS`. Hai nghĩa ở H3, A3, A4 ⟹ dừng task đó, hỏi.
6. Không gọi AI thật, không `git stash`, không ghi công AI trong commit.
