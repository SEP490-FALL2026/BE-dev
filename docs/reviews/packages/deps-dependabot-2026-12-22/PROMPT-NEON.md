# PROMPT Neon — dọn cảnh báo Dependabot của BE — 22/12/2026

**Bối cảnh:** GitHub đang mở 35 cảnh báo trên `main`. Trên `dev`, `pnpm audit --prod` không còn mức high / critical, chỉ còn 2 moderate. Phần lớn cảnh báo thuộc gói dùng lúc phát triển và test, không vào image chạy thật.

**Điều kiện:** gói này chỉ sửa `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `scripts/README.md` và README của spike dịch. Không sửa `src/`, `prisma/`, test, CI. Cần sửa thêm ⟹ ghi GAP, dừng.

Nhánh `fix/deps-dependabot` từ `origin/dev`, worktree riêng `D:/FPT/FALL2026/Code/be-deps-dependabot`. Skill đọc trước: `security-and-hardening`, `verification-before-completion`.

## Việc — mỗi dòng một commit, chạy `pnpm install` rồi kiểm sau từng commit

| #   | Sửa                                                                                                                                                                                                                           | Đóng                     | Lý do chọn                                                                                                                                                          |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Gỡ `@huggingface/transformers` khỏi `devDependencies`; bỏ `sharp`, `onnxruntime-node`, `protobufjs` khỏi `allowBuilds` nếu lockfile không còn gói đó; ghi ở `scripts/README.md` và README spike cách cài tạm khi cần chạy lại | 22 (`tar` 19, `sharp` 3) | Không mã nào trong `src/`, `scripts/`, `test/` dùng; chỉ bộ thử dịch máy ở `docs/workspace/items/dynamic-content-translation/spike/` dùng, và hạng mục đó đang dừng |
| 2   | `ts-jest` lên `29.4.15` (cần `handlebars ^4.7.10`)                                                                                                                                                                            | 2 (critical)             | Bản vá cùng major                                                                                                                                                   |
| 3   | `smtp-server` lên `3.23.0` (dùng `nodemailer` 10.6.10)                                                                                                                                                                        | 4                        | Chỉ dùng trong test mail. `nodemailer` 10.1.7 của sản phẩm giữ nguyên                                                                                               |
| 4   | override `"bullmq>cron-parser": 5.10.7`, `"bullmq>semver": 7.8.6`                                                                                                                                                             | 1                        | Đúng hai phiên bản `bullmq` 6.9.0 dùng; không nâng `bullmq` trước demo                                                                                              |
| 5   | override `"brace-expansion@5": 5.0.12`, `"terser@5": 5.51.4`                                                                                                                                                                  | 2                        | Bản vá cùng major                                                                                                                                                   |

`mysql2` (1) đã gỡ trên `dev`, tự đóng khi `dev` vào `main`.

**Không làm:** `glob`, `minimatch` (3 cảnh báo moderate, chỉ trong `@nestjs/cli`). Muốn hết phải lên `@nestjs/cli` 12, kéo TypeScript 6; để sau demo.

## Kiểm

1. Sau từng commit: `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`. Sau #2: toàn bộ unit. Sau #3, #4: test mail và hàng đợi (`src/worker`, integration `redis`, `email`).
2. `pnpm audit --prod --audit-level moderate`: 0. `pnpm audit`: chỉ còn `glob`, `minimatch` của `@nestjs/cli` và `semver` 6 của `jest`; còn gói khác ⟹ ghi ra, không tự thêm override.
3. Đọc diff lockfile: không gói nào **ngoài** bảng đổi phiên bản. Có ⟹ nêu tên và lý do.
4. `gh workflow run ci.yml --ref fix/deps-dependabot`, xanh đúng SHA cuối.

Báo cáo: SHA 40 ký tự, run ID, kết quả audit trước và sau, bảng gói đổi phiên bản, bảng GAP; một dòng `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không mở PR, không merge.

## Luật cứng

1. Làm đúng prompt này. Ghi `GAP-n` vào bảng GAP của báo cáo cuối (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
5. Không `pnpm audit --fix`, không sửa tay lockfile, không `git stash`, không ghi công AI trong commit.
