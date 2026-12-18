# PROMPT sửa nhỏ sau phản biện chéo — làn Neon — Đợt 1c pha 2 (Y1–Y2) — bản 6 — 17/12/2026

**Thứ tự ưu tiên:** prompt này > SPEC 1.5 > PLAN 1.6 > skill > tài liệu repo. Căn cứ: `DECISIONS D17-A` (Owner chọn C), `review/REVIEW-P2-FIX-CROSS-CODEX-2026-12-17.md` (Critical 1, Required 1), backlog 109. Readiness bản 1: `review/PROMPT-P2-FIX2-READINESS-CODEX-2026-12-17.md`; bản 2: `review/PROMPT-P2-FIX2-READINESS2-CODEX-2026-12-17.md`; bản 3: `review/PROMPT-P2-FIX2-READINESS3-CODEX-2026-12-17.md`; bản 4: `review/PROMPT-P2-FIX2-READINESS4-CODEX-2026-12-17.md` (đã sửa ở bản 5); bản 6 thêm sàn số tiền theo `D17-F`.

## Điều kiện bắt đầu

1c pha 2 đã squash merge vào `dev`; điều phối báo **SHA merge**. `git fetch origin`; tạo nhánh từ **đúng SHA đó** (`git switch -c fix/d1c-ceiling-span <SHA>`). Chưa có SHA ⟹ không tạo nhánh. **SHA bắt đầu: `c4546856a0f7ce59d56818fd0c6cab5e312bc93f`** (`dev` sau #254 + #255). Chạy song song Đợt 3 được, nhưng **phải ở thư mục riêng** (`git worktree add ../be-fix-ceiling-span c4546856a0f7ce59d56818fd0c6cab5e312bc93f -b fix/d1c-ceiling-span` hoặc clone khác) — không dùng chung thư mục với chat đang làm Đợt 3.

## Tệp được sửa

`src/modules/ai-assist/ceiling-document/ceiling-span.policy.ts`, `ceiling-span.policy.spec.ts`. Ngoại lệ bàn giao: `docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/PROGRESS-1C-P2-FIX2.md` và `D:/FPT/FALL2026/NOTE MD/logs.txt`. AI-module **không** sửa.

## Việc (mỗi mục một commit; tên test bắt đầu bằng mã)

### Y1 — span số tiền phải là **trọn một cụm số tiền** trong văn bản

Chỉ áp cho trường số tiền (`ceilingAmount`) trong `verifyCeilingSpans`; `year`, `signedOn` giữ nguyên. Thay phép `sourceText.includes(span.text)` của số tiền bằng:

0. **Chuẩn hóa Unicode chỉ để so** (không đổi `span.text` đưa vào parser): `canon(x)` = `x.normalize('NFKC')` rồi xóa mọi ký tự `\u200B`, `\u200C`, `\u200D`, `\u2060`, `\uFEFF`, `\u00AD`. Đặt `S = canon(sourceText)`, `P = canon(span.text)`; các bước 1–4 **chỉ** dùng `S`, `P` và chỉ số của chúng.
1. Xét **mọi** vị trí `i` mà `P` xuất hiện trong `S` (không chỉ vị trí đầu).
2. Với mỗi vị trí, **mở rộng cửa sổ** `[l, r)` (bắt đầu `l = i`, `r = i + P.length`, trên `S`) sang trái rồi sang phải, lặp tới khi không mở rộng được:
   - nếu ký tự kề cửa sổ thuộc tập **C** = chữ số `[0-9]`, `.`, `,`, `(`, `)`, mọi ký tự gạch nối / dấu toán (`/[\p{Pd}\p{Sm}]/u`, gồm `+`, `-`, `−` U+2212, `–`), hoặc ký tự trắng (`/\s/u`, gồm xuống dòng và `\u202F`) ⟹ gộp ký tự đó;
   - nếu không, nếu đoạn kề cửa sổ là một **từ đơn vị** (không phân biệt hoa thường) trong {`tỷ`, `tỉ`, `triệu`, `nghìn`, `ngàn`, `đồng`, `VNĐ`, `VND`} ⟹ gộp cả từ, **không** đòi trọn từ (`triệuVND` gộp được cả hai; gộp thừa chỉ làm ra `NEEDS_CHECK`, an toàn);
   - còn lại ⟹ dừng phía đó.
3. **Chuẩn hóa** `norm(x)`: thay mọi dãy ký tự trắng bằng một dấu cách, `trim`; rồi lặp tới khi không đổi: bỏ `(` ở đầu; bỏ một ký tự `)`, `.`, `,`, `;`, `:` ở cuối; bỏ từ tiền tệ `đồng` / `VNĐ` / `VND` (không phân biệt hoa thường) ở cuối; `trim`.
4. Vị trí **hợp lệ** khi `norm(S.slice(l, r)) === norm(P)`. Parser (bước 5) vẫn nhận `span.text` **gốc**.
5. Có ít nhất một vị trí hợp lệ ⟹ chạy parser như cũ (`VERIFIED` nếu parse được, `NEEDS_CHECK` nếu `null`). **Sàn (`D17-F`):** giá trị parse được nhỏ hơn `1000000` (1 triệu đồng) ⟹ `{ value: null, status: 'NEEDS_CHECK' }` (hằng `CEILING_AMOUNT_MIN_MINOR = 1_000_000n` trong `ceiling-span.policy.ts`, JSDoc ghi lý do: Trần năm không thể dưới 1 triệu; chặn ca AI cắt mất đơn vị). Không có ⟹ `{ value: null, status: 'NEEDS_CHECK' }`. Span vắng ⟹ `NOT_FOUND` như cũ.

**Giới hạn đã chấp nhận (ghi vào JSDoc):** Y1 chỉ xác minh span là trọn một cụm số tiền có trong văn bản; **không** xác minh AI chọn đúng cụm (vd. văn bản có cả "Dự phòng: 200 tỷ" và "Trần: 12.200 tỷ", span `200 tỷ` vẫn `VERIFIED` 200 tỷ). Việc chọn đúng cụm do eval đo; `CEILING_AI_TRUSTED` giữ `OFF`. Ca nghi ngờ được phép ra `NEEDS_CHECK` thừa (an toàn), không được ra `VERIFIED` sai.

### Y2 — "triệu" không trộn dấu

`TRIEU_RE` chỉ nhận một trong ba dạng phần số: `[0-9]+`, `[0-9]{1,3}(?:\.[0-9]{3})+`, `[0-9]{1,3}(?:,[0-9]{3}){2,}`. Trộn `.` và `,` trong cùng số ⟹ `null`. Dấu phẩy với **đúng một** nhóm 3 chữ số (`1,200 triệu`) **hai nghĩa** (cách viết Việt Nam: 1,2 triệu; cách viết Anh: 1 200 triệu) ⟹ `null` (`NEEDS_CHECK`). Các dạng khác của `parseCeilingAmount` không đổi.

## Ví dụ bắt buộc (test unit `ceiling-span.policy.spec.ts`)

**Y1:** gọi `verifyCeilingSpans({ ceilingAmount: { text: <span> }, year: null, signedOn: null }, <sourceText>)` (theo kiểu `CeilingDecisionParsedV2` hiện có), kiểm cặp `ceilingAmountMinor.value` (chuỗi hoặc `null`) **và** `ceilingAmountMinor.status`. `\n` là xuống dòng, `\u202F` là khoảng trắng hẹp.

| Mã   | `sourceText`                                                       | span             | Kỳ vọng                                                            |
| ---- | ------------------------------------------------------------------ | ---------------- | ------------------------------------------------------------------ |
| Y1-a | `Trần ngân sách: 1.200 tỷ`                                         | `200 tỷ`         | `null`, `NEEDS_CHECK`                                              |
| Y1-b | `Trần ngân sách: 1.200 tỷ`                                         | `1.200`          | `null`, `NEEDS_CHECK`                                              |
| Y1-c | `Trần ngân sách: 1 tỷ 200 triệu đồng`                              | `1 tỷ`           | `null`, `NEEDS_CHECK`                                              |
| Y1-d | `Trần ngân sách: 1 tỷ 200 triệu đồng`                              | `200 triệu`      | `null`, `NEEDS_CHECK`                                              |
| Y1-e | `Trần ngân sách: 1 tỷ 200 triệu đồng`                              | `1 tỷ 200 triệu` | `"1200000000"`, `VERIFIED`                                         |
| Y1-f | `Trần ngân sách: 1,2 tỷ.`                                          | `1,2 tỷ`         | `"1200000000"`, `VERIFIED`                                         |
| Y1-g | `Mức 200 tỷ cho năm, tổng 1.200 tỷ`                                | `200 tỷ`         | `"200000000000"`, `VERIFIED`                                       |
| Y1-h | `Trần ngân sách: 1.200.000.000 đồng`                               | `1.200.000.000`  | `"1200000000"`, `VERIFIED`                                         |
| Y1-i | `Trần ngân sách: 1.200 tỷ`                                         | `1.200 tỷ`       | `null`, `NEEDS_CHECK`                                              |
| Y1-j | `Tổng 1.200 tỷ, mức 200 tỷ`                                        | `200 tỷ`         | `"200000000000"`, `VERIFIED` (vị trí thứ hai)                      |
| Y1-k | `Trần: 1.200.\n000.000 đồng`                                       | `1.200`          | `null`, `NEEDS_CHECK`                                              |
| Y1-l | `Trần: 1.200.\u202F000.000 đồng`                                   | `1.200`          | `null`, `NEEDS_CHECK`                                              |
| Y1-m | `Trần: 1 tỷ + 200 triệu đồng`                                      | `200 triệu`      | `null`, `NEEDS_CHECK`                                              |
| Y1-n | `Trần: 1 triệu 200.000 đồng`                                       | `200.000 đồng`   | `null`, `NEEDS_CHECK`                                              |
| Y1-o | `Trần: 1.200 (triệu VNĐ)`                                          | `1.200`          | `null`, `NEEDS_CHECK`                                              |
| Y1-p | `Trần ngân sách (1,2 tỷ đồng).`                                    | `1,2 tỷ`         | `"1200000000"`, `VERIFIED` (parser nhận nguyên `span.text`)        |
| Y1-q | `Trần: 1,2 tỷ\n2. Ký duyệt`                                        | `1,2 tỷ`         | `null`, `NEEDS_CHECK` (thừa nhưng an toàn — giới hạn đã chấp nhận) |
| Y1-r | `Trần: 1.200.\u200B000.000 đồng`                                   | `1.200`          | `null`, `NEEDS_CHECK`                                              |
| Y1-s | `Trần: 1 tỷ ＋ 200 triệu đồng` (dấu cộng toàn chiều rộng U+FF0B)   | `200 triệu`      | `null`, `NEEDS_CHECK`                                              |
| Y1-t | `Trần: 1.200 trie\u0323\u0302u` (chữ `triệu` viết bằng dấu tổ hợp) | `1.200`          | `null`, `NEEDS_CHECK`                                              |
| Y1-u | `Trần: 1.200 triệuVND`                                             | `1.200`          | `null`, `NEEDS_CHECK`                                              |
| Y1-v | `Trần:` + 9 ký tự `\uFEFF` + ` 1.200.000 đồng`                     | `1.200`          | `null`, `NEEDS_CHECK` (chỉ số trên `S`)                            |
| Y1-w | `Trần: 1.200 tỉ đồng`                                              | `1.200`          | `null`, `NEEDS_CHECK`                                              |
| Y1-x | `Trần: 10 tỷ − 200 triệu đồng` (dấu trừ U+2212)                    | `200 triệu`      | `null`, `NEEDS_CHECK`                                              |
| Y1-y | `Trần: 999.999 đồng`                                               | `999.999`        | `null`, `NEEDS_CHECK` (sàn)                                        |
| Y1-z | `Trần: 1.000.000 đồng`                                             | `1.000.000`      | `"1000000"`, `VERIFIED` (đúng sàn)                                 |

**Y2:** gọi `parseCeilingAmount(<chuỗi>)`, kiểm giá trị trả về (chuỗi hoặc `null`).

| Mã   | Đầu vào           | Kỳ vọng            |
| ---- | ----------------- | ------------------ |
| Y2-a | `1.234,567 triệu` | `null`             |
| Y2-b | `1.200 triệu`     | `"1200000000"`     |
| Y2-c | `1,200 triệu`     | `null` (hai nghĩa) |
| Y2-d | `1,200,000 triệu` | `"1200000000000"`  |

Mọi ca C-37, C-X1 hiện có giữ nguyên kỳ vọng (kể cả ca xác minh `1,2 tỷ. Ký…`).

## Cuối

- `be-quick-check`. Push `fix/d1c-ceiling-span`; push **không** tự chạy CI ⟹ `gh workflow run ci.yml --ref fix/d1c-ceiling-span` và `gh workflow run nightly.yml --ref fix/d1c-ceiling-span -f ref=<SHA 40 ký tự>`; đối chiếu `headSha` của run với SHA cuối.
- Đột biến chạy máy (unit), mỗi cái hoàn tác ngay sau khi chạy (`git checkout -- <tệp>`, kiểm `git status` sạch): **MUT-Y1a** bỏ mở rộng sang trái ⟹ Y1-a, Y1-n đỏ; **MUT-Y1b** bỏ mở rộng sang phải ⟹ Y1-b, Y1-c, Y1-k đỏ; **MUT-Y1c** chỉ xét vị trí xuất hiện đầu tiên ⟹ Y1-j đỏ; **MUT-Y1d** bỏ bước 0 (`canon`) ⟹ Y1-r, Y1-s, Y1-t đỏ; **MUT-Y1e** cắt cửa sổ trên chuỗi gốc thay `S` ⟹ Y1-v đỏ; **MUT-Y1f** đòi trọn từ cho từ đơn vị ⟹ Y1-u đỏ; **MUT-Y1g** bỏ sàn ⟹ Y1-y đỏ; **MUT-Y1h** sàn dùng `<=` ⟹ Y1-z đỏ; **MUT-Y2** trả `TRIEU_RE` cũ ⟹ Y2-a, Y2-c đỏ. Ghi lệnh + kết quả.
- Ghi `PROGRESS-1C-P2-FIX2.md` (commit, lệnh, kết quả, link CI / nightly, bảng GAP) và một dòng cuối `logs.txt`. Không mở PR, không merge.

## Luật cứng

1. Làm đúng SPEC 1.5. Ghi `GAP-n` vào bảng GAP của `PROGRESS-1C-P2-FIX2.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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

Thêm: đây là **vùng tiền**; prompt này (đứng trên SPEC 1.5 theo thứ tự ưu tiên) là phần SPEC của Y1–Y2, bảng "Ví dụ bắt buộc" đóng vai bảng VD. Chỉ sửa tệp ở mục "Tệp được sửa"; cần tệp khác ⟹ dừng, báo. Push chỉ `fix/d1c-ceiling-span`. Không `git stash`. Commit không attribution AI.
