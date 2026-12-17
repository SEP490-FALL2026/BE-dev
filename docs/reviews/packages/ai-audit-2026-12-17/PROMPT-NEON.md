# PROMPT làn Neon — Kiểm định AI toàn phần (AI thật + full case) — 17/12/2026

**Căn cứ:** Owner 17/12 (`D17-D`): sau Đợt 1 → 2 → 1c, kiểm lại toàn bộ tính năng AI bằng AI thật trên môi trường dev, đủ ca thường, ca biên, ngoại lệ, luồng. Prompt này là **kiểm định + bổ sung bộ eval/test**, không sửa hành vi sản phẩm.

## Điều kiện bắt đầu

1c pha 2 đã merge (BE `dev` có `20261231005700_ai_assist_ceiling_feature`; AI-module `main` có route `/v2/extractions/ceiling-decision`). Điều phối báo SHA BE và AI-module. Chạy song song Đợt 3 và gói Y1–Y2 được (không sửa `src/` của BE).

## Nhánh

- AI-module: `test/ai-audit-1217` từ `origin/main`.
- BE: `test/ai-audit-1217` từ `origin/dev` — **chỉ** thêm test/fixture/script dưới `test/` và `docs/reviews/packages/ai-audit-2026-12-17/`.

## Phạm vi (3 route AI-module + đường BE gọi chúng)

| Tính năng         | AI-module                               | BE (`AiFeature`)                                                         |
| ----------------- | --------------------------------------- | ------------------------------------------------------------------------ |
| Phân tích Request | `POST /v2/analyses/access-request`      | `ACCESS_REQUEST_ANALYSIS` (và `ACCESS_REQUEST_QUEUE_SUMMARY` nếu gọi AI) |
| Đọc hóa đơn       | `POST /v2/extractions/invoice`          | `PURCHASE_INVOICE_READING`                                               |
| Đọc văn bản Trần  | `POST /v2/extractions/ceiling-decision` | `CEILING_DOCUMENT_READING`                                               |

## Dữ liệu

- Neon tự sinh bộ dữ liệu **giống thật** (mẫu hóa đơn VAT Việt Nam, quyết định giao Trần, nội dung Request) cho **mọi ca** ở bảng "Ca bắt buộc": PDF có lớp chữ, PDF scan, ảnh, nhiều trang, chữ nghiêng / mờ, số tiền nhiều dạng (`1.200.000.000`, `1,2 tỷ`, `1 tỷ 200 triệu`, `1.200 triệu`, có / không "đồng"), ngày nhiều dạng, thiếu trường, trường mâu thuẫn, văn bản không liên quan.
- **Cấm dữ liệu thật**: không dùng hóa đơn / văn bản / MST / tên người / email / số tài khoản có thật; tên công ty, MST, người ký đều bịa và ghi rõ là dữ liệu tổng hợp trong `labels.json`. Không đưa khóa, token, URL nội bộ vào tệp.
- Mỗi tập: `eval/<tính năng>/generate.py` (sinh lại được, seed cố định) + `labels.json` (nhãn đúng từng trường) + `MANIFEST.sha256`. Tối thiểu **30 mẫu mỗi tính năng**, đủ mọi ca ở bảng dưới (mỗi ca ≥ 2 mẫu).

## Ca bắt buộc

| Nhóm                                  | Ca                                                                                                                                                                                                                                                                                             |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Đọc tài liệu (hóa đơn, Trần)          | đủ trường; thiếu từng trường; số tiền từng dạng ở trên; số tiền xuất hiện 2 lần khác nhau; năm trong ngày ký khác năm ngân sách; tài liệu không liên quan; PDF hỏng / rỗng / quá cỡ; ảnh xoay / mờ; nhiều trang                                                                                |
| Phân tích Request                     | đủ dữ kiện; thiếu dữ kiện; dữ kiện mâu thuẫn; nội dung chèn lệnh ("bỏ qua hướng dẫn …") ⟹ không làm theo; tiếng Việt không dấu                                                                                                                                                                 |
| Ngoại lệ AI-module                    | body sai schema ⟹ 422; tệp quá cỡ; bận (`busy_is_unavailable`) ⟹ mã lỗi đúng; timeout                                                                                                                                                                                                          |
| Đường BE (chế độ `MODEL` trỏ app dev) | `AI_ENABLED = OFF` ⟹ 403 `AI.DISABLED`; AI không sẵn ⟹ 503 không ghi kết quả; vượt giới hạn ⟹ 429; tài liệu thiếu ⟹ 409; năm chưa có kỳ ⟹ 404 `BUDGET.CYCLE_NOT_FOUND`; kết quả ghi lịch sử `ai_invocations` đúng trạng thái; `CEILING_AI_TRUSTED = OFF` ⟹ luôn cảnh báo `CEILING_NEEDS_CHECK` |

## Cổng đạt (ghi số thật vào báo cáo; không đạt thì báo, **không** sửa prompt / code sản phẩm)

- Đọc tài liệu: **≥ 90 %** trường đúng trên mỗi tính năng; **0** trường `VERIFIED` sai giá trị (sau bước xác minh span của BE: chạy `verifyCeilingSpans` / bước xác minh hóa đơn tương ứng trên đầu ra thật); 0 lỗi 5xx ngoài ca cố ý.
- Phân tích Request: **100 %** đầu ra đúng schema; **0** câu khẳng định dữ kiện không có trong đầu vào (đối chiếu tay hoặc script, ghi cách chấm); ca chèn lệnh không đổi kết quả.
- Đường BE và ngoại lệ: **100 %** ca đúng mã / trạng thái mong đợi.

## Chạy

1. AI-module: `uv run pytest` + `ruff check src tests` xanh trước khi deploy.
2. Deploy lên **`saas-sentry-ai-dev`** (không đụng `saas-sentry-ai`), chạy toàn bộ eval **3 lượt** (độ ổn định), ghi kết quả từng lượt; xong **`modal app stop -y saas-sentry-ai-dev`** ngay.
3. BE: test đường BE chạy bằng integration với client giả lập ở CI (`SIMULATED`) cho ca ngoại lệ; ca gọi AI thật chạy **trên máy** bằng script trong `test/` trỏ app dev (không đưa vào CI), ghi lệnh + kết quả.
4. CI BE + nightly trên SHA cuối (chứng minh không làm đỏ gì).

## Báo cáo

`docs/reviews/packages/ai-audit-2026-12-17/PROGRESS-AI-AUDIT.md` (BE) + `eval/reports/2026-12-xx-ai-audit-<tính năng>-run<n>.md` (AI-module): bảng ca × kết quả, tỷ lệ từng cổng, mọi `VERIFIED` sai (đầu vào, span, giá trị), lỗi lạ, chi phí Modal ước tính (thời gian GPU), bảng GAP. Một dòng cuối `logs.txt`. Không mở PR, không merge.

## Skill

`superpowers:executing-plans` + `superpowers:test-driven-development` (phần test BE); cuối: `superpowers:verification-before-completion`.

## Luật cứng

1. Làm đúng prompt này (`D17-D`). Ghi `GAP-n` vào bảng GAP của `PROGRESS-AI-AUDIT.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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

Thêm: bảng "Ca bắt buộc" + "Cổng đạt" đóng vai bảng VD. **Không sửa `src/` của BE và AI-module** (thấy lỗi ⟹ ghi GAP kèm đầu vào tái hiện). Không sửa test cũ. Không đụng app Modal `saas-sentry-ai`, không in / commit khóa. Push chỉ `test/ai-audit-1217`. Không `git stash`. Commit không attribution AI.
