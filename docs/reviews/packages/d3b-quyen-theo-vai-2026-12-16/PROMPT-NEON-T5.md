# PROMPT làn Neon — Đợt 3b P2-Neon: T5 chi phí ghế quyền theo vai vào dòng kho — SPEC 0.8, PLAN 0.8 + "Sửa 0.9" + "Sửa 1.0"

**Thứ tự ưu tiên:** SPEC 0.8 > PLAN ("Sửa 1.0" thắng "Sửa 0.9"; hai mục này thắng về người làm / nhánh / thứ tự / tệp) > prompt này > skill > tài liệu repo. Trong SPEC: §15 > §14 > §13 > §12 > §11 > §0–§9.

Gói 3b chia hai làn (`D18-AA`): Bảo làm T1–T4, T6; **bạn chỉ làm T5 (VD-24 a, b; MUT-8, MUT-10, MUT-11)**. Prompt gốc `PROMPT-NEON.md` (viết khi còn một làn): **đọc nó** và áp các mục "Đọc trước", "Cách kiểm một lượt CI", "Skill" (trừ phần T1), "Báo cáo" — tệp báo cáo là `PROGRESS-D3B-P2-NEON.md`. Khối GAP dưới áp nguyên văn. Luật kỹ thuật 5–9 của `PROMPT-NEON.md` áp với **allowlist, nhánh push, PROGRESS và bảng MUT của pha này** (dưới và PLAN "Sửa 1.0" §3–§4); luật 7 có ngoại lệ ở mục "Kiểm". Sửa CI tối đa 3 vòng trên `feat/d3b-cost`. Prompt này **thay** "Điều kiện bắt đầu" và "Nhánh và thứ tự".

Dùng worktree riêng (vd. `D:/FPT/FALL2026/Code/be-d3b-cost`), không dùng chung thư mục với Gói sửa AI.

## Điều kiện bắt đầu

Điều phối gửi **`<SHA_P2>`** (sau squash P1 và PR sổ M1/M2; Bảo nhận cùng SHA) và `N`. `git fetch`; kiểm (PLAN "Sửa 1.0" §2): SHA merge P1 là tổ tiên của `<SHA_P2>`; `prisma/migrations/20261231010400_licensing_role_right_values/` và `…010500_licensing_role_right_flag/` có mặt và hai dòng trong `scripts/verify/merged-migrations.txt`; `SeatInForceSource` có `ROLE_RIGHT`; số operation dưới `paths` của `openapi.json` = `N + 2`. Lệch ⟹ ghi `<dd/mm hh:mm> feat/d3b-cost CHƯA-BẮT-ĐẦU <lý do>` vào dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`, dừng.

T5 **không** phụ thuộc T4 của Bảo (PLAN "Sửa 1.0" §1): bắt đầu ngay khi đạt điều kiện trên.

## Nhánh và việc

1. `git switch -c feat/d3b-cost <SHA_P2>`; ghi mục "Bắt đầu" vào đầu `PROGRESS-D3B-P2-NEON.md`.
2. **T5** theo PLAN (task T5 + "Sửa 0.4" T5 + "Sửa 0.5" T5) và SPEC §3.6, §11.2, §11.3, §12.3, §12.7: VD-24 (a), (b).
   - **Fixture VD-24(a):** dựng trực tiếp trong `role-right-cost.integration-spec.ts` đúng PLAN "Sửa 1.0" §1 (quyền K2 `ROLE_RIGHT` của A, `valid_until = 2026-12-26`, placement FIN; `pretendBusinessToday(app, '2027-01-01')`); không gọi sweep / job của T4.
   - **Assertion thêm (PLAN "Sửa 1.0" §6):** `yearFigures(2026, 12, subscriptionId)` trả `roleRightMinor = 2_500_000n`, `unallocatedMinor = 3_100_000n`; ca mapper với hàng `source = RENEWAL_CARRY`, `role_right = true` ⟹ cả hai đường đọc ghế trả `roleRight: true`.
3. **Tệp được sửa (PLAN "Sửa 1.0" §3):** tệp T5 ở PLAN "Sửa 0.9" + `roleRight?: true` trong `SeatOfMonth` và `SeatInForce` (`licensing/public/licensing-seat-month.types.ts`), DTO `sharedPoolLines.roleRight` (`budgets/budget/budget.dto.ts`) và `openapi.json` **cùng commit** (`pnpm openapi:export`), fixture theo SPEC §11.2/§12.6 gồm `test/http/budgets/budget-summary.http-spec.ts` và manifest ví dụ OpenAPI nếu gate đòi. Không sửa `licensing.module.ts` (của Bảo), không tạo migration. Cần tệp khác ⟹ GAP, dừng.
4. Cuối: kiểm máy, CI + nightly xanh trên SHA cuối, MUT-8, MUT-10, MUT-11 (đỏ đúng assertion VD-24 đích).
5. Ghi `PROGRESS-D3B-P2-NEON.md` (Bắt đầu, commit, lệnh, kết quả, bảng MUT, bảng GAP, link CI + nightly) và một dòng `logs.txt` (`… feat/d3b-cost <SHA7> CI <xanh|đỏ> <số GAP>`). Dừng chờ review.

## Kiểm

- `be-quick-check` (+ `pnpm test:gates`, `pnpm arch:check`).
- **Ngoại lệ luật 7 cho gói 3b (PLAN "Sửa 1.0" §5):** `pnpm test:integration -- test/integration/**/role-right-cost.integration-spec.ts` (+ spec integration khác bạn sửa) trên PostgreSQL 17 test cô lập với `TEST_DATABASE_ADMIN_URL` theo `test/README.md`.
- Push rồi `gh workflow run ci.yml --ref feat/d3b-cost`, sau đó `gh workflow run nightly.yml --ref feat/d3b-cost -f ref=<SHA 40>`; **một run mỗi lần** (`gh run watch <ID> --exit-status -i 30`).
- MUT: ưu tiên chạy máy, hoàn tác ngay; không được ⟹ nhánh `mut/d3b-cost-mut-<n>` từ SHA xanh, ghi link, xóa nhánh.

Push chỉ `feat/d3b-cost` và `mut/d3b-cost-*`. Không mở PR, không merge, không deploy.

## Luật cứng

1. Làm đúng SPEC 0.8. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D3B-P2-NEON.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
