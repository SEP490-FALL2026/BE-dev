# PROMPT làn Bảo — Đợt 3b: quyền theo vai (R8) — P1 (T1, T2) rồi P2-Bảo (T3, T4, T6) — SPEC 0.8, PLAN 0.8 + "Sửa 0.9" + "Sửa 1.0"

**Thứ tự ưu tiên khi tài liệu khác nhau:** SPEC 0.8 > PLAN ("Sửa 1.0" thắng "Sửa 0.9"; hai mục này thắng mọi mục khác về người làm / nhánh / thứ tự / tệp) > prompt này > skill > tài liệu repo. Trong SPEC: §15 > §14 > §13 > §12 > §11 > §0–§9.

Prompt gốc của gói là `PROMPT-NEON.md` (viết khi gói còn một làn). **Đọc nó**, và áp các mục sau của nó cho bạn: "Đọc trước", "Cách kiểm một lượt CI", "Migration", "Skill", "Báo cáo". Khối GAP dưới áp nguyên văn. Luật kỹ thuật 5–9 của `PROMPT-NEON.md` áp với **allowlist, nhánh push, PROGRESS và bảng MUT của pha đang làm** quy định ở prompt này và PLAN "Sửa 1.0" §3–§4; luật 7 có ngoại lệ ở mục "Kiểm" dưới. Mỗi pha sửa CI tối đa 3 vòng trên nhánh của pha đó. Prompt này **thay** "Điều kiện bắt đầu" và "Nhánh và thứ tự" của prompt gốc.

## P1 — T1, T2 (VD-1–15, VD-17; MUT-1–5)

### Điều kiện bắt đầu

Tin nhắn giao việc của điều phối ghi **`<SHA_P1>`** (40 ký tự), ba SHA tích hợp Đợt 3 và số operation `N`. Sau `git fetch origin`, kiểm đủ (PLAN "Sửa 1.0" §2):

1. `git merge-base --is-ancestor <SHA_P1> origin/dev`; ba SHA tích hợp Đợt 3 đều là tổ tiên của `<SHA_P1>`.
2. `git show <SHA_P1>:scripts/verify/merged-migrations.txt` có `20261231010200_budgets_review_target_value` và `20261231010300_budgets_review_explanation_files`; dòng cuối < `20261231010400_licensing_role_right_values` < `20261231010500_licensing_role_right_flag`.
3. `N` = số operation dưới `paths` của `openapi.json` tại `<SHA_P1>`.
4. `git show <SHA_P1>:docs/reviews/packages/d3b-quyen-theo-vai-2026-12-16/PLAN.md` có "Sửa 0.9" và "Sửa 1.0"; `SPEC.md` cùng SHA ghi bản 0.8.

Thiếu hoặc lệch ⟹ không tạo nhánh, ghi `<dd/mm hh:mm> feat/d3b-role-right CHƯA-BẮT-ĐẦU <lý do>` vào dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`, dừng.

### Nhánh và thứ tự

1. `git switch -c feat/d3b-role-right <SHA_P1>`; ghi mục "Bắt đầu" (SHA, kết quả 4 bước kiểm) vào đầu `PROGRESS-D3B.md`.
2. T1 (hai commit M1, M2 với **đúng** tên trên; mở `SeatInForceSource` có `ROLE_RIGHT`, enum HTTP + `openapi.json` cùng commit) ⟹ T2 (sinh `openapi.json`, `docs/generated/routes.md`, `docs/generated/module-graph.md`; `openapi-presentation` = `N + 2`) ⟹ kiểm máy ⟹ **mốc CI 1** xanh ⟹ nightly xanh ⟹ MUT-1 → MUT-5.
3. Ghi `PROGRESS-D3B.md` và một dòng `logs.txt`. **Dừng chờ điều phối review và merge P1.** Không làm T3–T6 trên nhánh này.

## P2-Bảo — T3, T4, T6 (VD-16, VD-18–23, VD-25; MUT-6/7/9)

1. Điều phối gửi **`<SHA_P2>`** (sau squash P1 và PR sổ M1/M2) — Neon nhận cùng SHA. Kiểm (PLAN "Sửa 1.0" §2): SHA merge P1 là tổ tiên; hai tệp migration M1/M2 và hai dòng sổ có mặt; `SeatInForceSource` có `ROLE_RIGHT`; số operation = `N + 2`. Lệch ⟹ dừng, ghi `logs.txt`.
2. `git switch -c feat/d3b-role-right-2 <SHA_P2>`; ghi "Bắt đầu" vào `PROGRESS-D3B-P2-BAO.md`.
3. T3 ⟹ T4 ⟹ T6 theo PLAN và các mục "Sửa". Bạn **sở hữu** `licensing/licensing.module.ts` (đăng ký listener T3, job T4). T4: áp PLAN "Sửa 1.0" §7 (predicate `L`). Không đổi DTO HTTP ⟹ không sửa `openapi.json`; cần ⟹ GAP, dừng. Không sửa tệp T5 (PLAN "Sửa 0.9" + "Sửa 1.0" §3); không tạo migration.
4. Cuối: kiểm máy, CI + nightly trên SHA cuối, MUT-6, MUT-7, MUT-9. Ghi `PROGRESS-D3B-P2-BAO.md` và một dòng `logs.txt` (`… feat/d3b-role-right-2 <SHA7> CI <xanh|đỏ> <số GAP>`). Dừng chờ review.

## Kiểm (mỗi pha)

- `be-quick-check` (+ `pnpm test:gates`, `pnpm arch:check`).
- **Ngoại lệ luật 7 cho gói 3b (PLAN "Sửa 1.0" §5):** chạy `pnpm test:integration -- <các spec integration của pha>` trên PostgreSQL 17 test cô lập với `TEST_DATABASE_ADMIN_URL` theo `test/README.md`.
- Push SHA cần kiểm rồi mới `gh workflow run ci.yml --ref <nhánh>`, sau đó `gh workflow run nightly.yml --ref <nhánh> -f ref=<SHA 40>`; theo "Cách kiểm một lượt CI" của prompt gốc, **theo dõi một run mỗi lần** (`gh run watch <ID> --exit-status -i 30`).
- MUT: integration ưu tiên chạy máy (đỏ đúng assertion VD đích, hoàn tác ngay, `git status` sạch); không chạy được ⟹ nhánh `mut/d3b-mut-<n>` từ SHA xanh, ghi link, xóa nhánh.
- PROGRESS ghi: SHA bắt đầu, commit, lệnh + kết quả theo task, bảng GAP, ID/link CI + nightly, tên assertion đỏ + link của từng MUT được giao.

Push chỉ `feat/d3b-role-right`, `feat/d3b-role-right-2` và `mut/d3b-*`. Không mở PR, không merge, không deploy.

## Luật cứng

1. Làm đúng SPEC 0.8. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D3B.md` / `PROGRESS-D3B-P2-BAO.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
