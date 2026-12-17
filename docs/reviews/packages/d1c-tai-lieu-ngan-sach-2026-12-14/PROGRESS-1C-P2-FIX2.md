# Tiến độ sửa nhỏ sau phản biện chéo — Đợt 1c pha 2 (Y1–Y2, bản 6)

- **Nhánh:** `fix/d1c-ceiling-span`
- **Worktree:** `Code/be-fix-ceiling-span` (tạo từ SHA bắt đầu `c4546856a0f7ce59d56818fd0c6cab5e312bc93f`, không chạm worktree Đợt 3)
- **Tệp sửa (code/test):** `src/modules/ai-assist/ceiling-document/ceiling-span.policy.ts`, `src/modules/ai-assist/ceiling-document/ceiling-span.policy.spec.ts` (AI-module không sửa)

## Danh sách commit

| Mục | Commit | Nội dung |
| --- | --- | --- |
| **Y1** | `5a35920f9436675b90e447d86c25b1427ff5dd9d` | Chuẩn hóa Unicode chỉ để so (`NFKC` + xóa `\u200B`, `\u200C`, `\u200D`, `\u2060`, `\uFEFF`, `\u00AD`), duyệt mọi vị trí xuất hiện trên `S`, mở rộng cửa sổ trái/phải theo tập ký tự `C` và từ đơn vị (không đòi trọn từ), chuẩn hóa cửa sổ `norm`, giữ `span.text` gốc đưa vào `parseCeilingAmount`, áp sàn `CEILING_AMOUNT_MIN_MINOR = 1_000_000n` (`D17-F`), ghi JSDoc giới hạn đã chấp nhận; thêm 26 test `Y1-a`..`Y1-z` + 7 test `Y1-*-floor` (xem `GAP-1`). |
| **Y2** | `70cbe9dd75c350a635b83ca2d09e24a418bdd919` | Siết `TRIEU_RE` chỉ nhận `[0-9]+`, `[0-9]{1,3}(?:\.[0-9]{3})+`, `[0-9]{1,3}(?:,[0-9]{3}){2,}` (chặn trộn `.`/`,` và chặn 1 nhóm dấu phẩy hai nghĩa); thêm 4 test `Y2-a`..`Y2-d`. |

## Kiểm chứng thực chạy (`be-quick-check` trên SHA `70cbe9dd75c350a635b83ca2d09e24a418bdd919`)

- `pnpm typecheck`: **PASS**
- `pnpm exec eslint src/modules/ai-assist/ceiling-document/ceiling-span.policy.ts src/modules/ai-assist/ceiling-document/ceiling-span.policy.spec.ts`: **PASS** (0 lỗi, 0 cảnh báo)
- `pnpm arch:check`: **PASS**
- `pnpm rules:check`: **PASS** (BE: 567 files, 4248 links, 0 errors)
- `pnpm exec jest --runInBand src/modules/ai-assist/ceiling-document`: **PASS** (2/2 suites, **61/61** tests: toàn bộ `C-37`, `C-X1`, `Y1-a`..`Y1-z`, `Y1-*-floor`, `Y2-a`..`Y2-d`, và `ceiling-document-reading.service.spec.ts`)
- `pnpm test:gates`: **PASS** (19/19 suites, **375/375** tests)
- `pnpm openapi:export` + `git diff --stat openapi.json`: **PASS** (0 drift)
- *Lưu ý theo `be-quick-check`:* `pnpm check` và full suite **CHƯA chạy local** — full suite đã chạy trên CI và Nightly GitHub.

## CI và Nightly (GitHub Actions, đúng SHA code cuối `70cbe9dd75c350a635b83ca2d09e24a418bdd919`)

| Workflow | Run ID & Link | `headSha` | Kết quả |
| --- | --- | --- | --- |
| **Backend CI** (`gh workflow run ci.yml --ref fix/d1c-ceiling-span`) | [Run 50076530852](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50076530852) | `70cbe9dd75c350a635b83ca2d09e24a418bdd919` | **SUCCESS** — 8/8 job kiểm thử xanh (`select`, `quality`, `http-contract`, `e2e-smoke`, `integration-inband`, `integration (1)`, `integration (2)`, `integration (3)`); `Deploy to VPS` `skipped`. |
| **Backend nightly** (`gh workflow run nightly.yml --ref fix/d1c-ceiling-span -f ref=70cbe9dd75c350a635b83ca2d09e24a418bdd919`) | [Run 50076539193](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50076539193) | `70cbe9dd75c350a635b83ca2d09e24a418bdd919` | **SUCCESS** — 6/6 job xanh (`mutation`, `flows`, `integration-inband`, `integration (1)`, `integration (2)`, `integration (3)`). |

## Đột biến cục bộ (unit, hoàn tác bằng `git checkout -- <tệp>` và kiểm `git status --short` sạch sau mỗi MUT)

Lệnh chạy mỗi MUT: `pnpm exec jest --runInBand src/modules/ai-assist/ceiling-document/ceiling-span.policy.spec.ts`

| MUT | Biến đổi thử nghiệm | Ca đỏ thực tế (exit 1) | Ghi chú |
| --- | --- | --- | --- |
| **MUT-Y1a** | Bỏ mở rộng sang trái (`const l = i;`) | `Y1-a`, `Y1-d`, `Y1-m`, `Y1-s`, `Y1-x`, `Y1-n-floor` | `Y1-n` gốc (`200.000 đồng`) bị sàn `1_000_000n` che nên xanh; `Y1-n-floor` (`2.000.000 đồng`) đỏ đúng mục tiêu. |
| **MUT-Y1b** | Bỏ mở rộng sang phải (`const r = i + P.length;`) | `Y1-c`, `Y1-q`, `Y1-b-floor`, `Y1-k-floor`, `Y1-r-floor`, `Y1-t-floor`, `Y1-u-floor` | `Y1-b`, `Y1-k` gốc (`1.200`) bị sàn `1_000_000n` che nên xanh; `Y1-b-floor`, `Y1-k-floor` đỏ đúng mục tiêu. |
| **MUT-Y1c** | Chỉ xét vị trí xuất hiện đầu tiên (`i = -1`) | `Y1-j` | Đỏ đúng ca vị trí thứ hai. |
| **MUT-Y1d** | Bỏ bước 0 (`canon(text)` trả nguyên `text`) | `Y1-r-floor`, `Y1-t-floor` | `Y1-r`, `Y1-t` gốc (`1.200`) bị sàn che; `Y1-s` vẫn xanh vì `\uFF0B` đã thuộc `\p{Sm}` trong Unicode; `Y1-r-floor` và `Y1-t-floor` đỏ chứng minh `canon` (xóa ký tự ẩn + `NFKC`). |
| **MUT-Y1e** | Cắt cửa sổ trên chuỗi gốc (`sourceText.slice(l, r)`) thay `S` | `Y1-v-floor` | `Y1-v` gốc (`1.200`) bị sàn che; `Y1-v-floor` (`1.200.000` sau 9 `\uFEFF`) đỏ đúng mục tiêu. |
| **MUT-Y1f** | Đòi trọn từ cho từ đơn vị (chỉ gộp khi sau đơn vị không phải `/\p{L}/u`) | `Y1-u-floor` | `Y1-u` gốc (`1.200`) bị sàn che; `Y1-u-floor` (`1.200.000 triệuVND`) đỏ đúng mục tiêu. |
| **MUT-Y1g** | Bỏ kiểm sàn `CEILING_AMOUNT_MIN_MINOR` | `Y1-y` | `999.999` lọt thành `VERIFIED` ⟹ đỏ. |
| **MUT-Y1h** | Sàn dùng `<=` thay `<` | `Y1-z` | `1.000.000` bị chặn thành `NEEDS_CHECK` ⟹ đỏ. |
| **MUT-Y2** | Trả `TRIEU_RE` cũ `/^([0-9]{1,3}(?:[.,][0-9]{3})*|[0-9]+)\s*triệu$/iu` | `Y2-a`, `Y2-c` | Đỏ đúng cả 2 ca trộn dấu và 1 nhóm dấu phẩy hai nghĩa. |

## Bảng GAP

| GAP-n | Mục | Tệp | Việc thấy | Đề xuất |
| --- | --- | --- | --- | --- |
| **GAP-1** | Luật cứng #1(c), Y1 / `D17-F` | `src/modules/ai-assist/ceiling-document/ceiling-span.policy.spec.ts` | Bổ sung 7 unit test ngoài bảng VD (`Y1-b-floor`, `Y1-k-floor`, `Y1-n-floor`, `Y1-r-floor`, `Y1-t-floor`, `Y1-u-floor`, `Y1-v-floor`) với kỳ vọng: `Y1-b-floor` (`Trần ngân sách: 1.200.000 tỷ`, span `1.200.000`) ⟹ `(null, NEEDS_CHECK)`, `Y1-k-floor` (`Trần: 1.200.000.\n000 đồng`, span `1.200.000`) ⟹ `(null, NEEDS_CHECK)`, `Y1-n-floor` (`Trần: 1 triệu 2.000.000 đồng`, span `2.000.000 đồng`) ⟹ `(null, NEEDS_CHECK)`, `Y1-r-floor` (`Trần: 1.200.000.\u200B000 đồng`, span `1.200.000`) ⟹ `(null, NEEDS_CHECK)`, `Y1-t-floor` (`Trần: 1.200.000 trie\u0323\u0302u`, span `1.200.000`) ⟹ `(null, NEEDS_CHECK)`, `Y1-u-floor` (`Trần: 1.200.000 triệuVND`, span `1.200.000`) ⟹ `(null, NEEDS_CHECK)`, `Y1-v-floor` (`Trần:\uFEFFx9 1.200.000 đồng`, span `1.200.000`) ⟹ `("1200000", VERIFIED)`. Lý do: khi thêm sàn `CEILING_AMOUNT_MIN_MINOR = 1_000_000n` ở bản 6, các ca VD gốc dùng span `< 1_000_000` (`1.200` ở `Y1-b`, `Y1-k`, `Y1-r`, `Y1-t`, `Y1-u`, `Y1-v`; `200.000 đồng` ở `Y1-n`) đều bị sàn trả về `NEEDS_CHECK` nên không bắt được `MUT-Y1e`, `MUT-Y1f` (và phần của `MUT-Y1a`, `MUT-Y1b`, `MUT-Y1d`); riêng `Y1-s` có `\uFF0B` đã thuộc `\p{Sm}` nên không đỏ khi bỏ `canon`. Bảng VD gốc `Y1-a`..`Y1-z` và `Y2-a`..`Y2-d` giữ nguyên 100% kỳ vọng. | Xin điều phối duyệt giữ 7 test `Y1-*-floor` để bảo đảm toàn bộ 9 MUT đều bị bắt chết. |
