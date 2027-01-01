# Review đối kháng: phần Neon Đợt 6 (H2, gộp M6, việc 4, Tool R4). Opus, 30/12/2026

SHA: BE `e0a3368d0a20276954b8f552d0a8de3721586752` (mã H2 trong `src/modules/requests/purchase-invoice`, `ai-assist` không đổi từ `646996126`); Tool `095afef492b4c63173285f08a6e776bbb2222944`.

## Checklist 16 dòng

| # | Trạng thái | Bằng chứng |
| --- | --- | --- |
| 1 | [x] | Đọc `code-review-and-quality`, `security-and-hardening`, `doubt-driven-development`, `verification-before-completion` trước khi soi diff |
| 2 | [x] | H2 `a63acdeb6..646996126` 44 tệp; sau H2 `646996126..7f5ad7db2` 6 tệp; Tool `6760544..095afef` 6 tệp |
| 3 | [x] | Đọc hết `src/`, `prisma/` của diff H2 và `ai_collector/` của Tool, xem sổ tệp |
| 4 | [x] | Mục _Kỳ vọng cũ bị đổi_ |
| 5 | [x] | Bảng H2, bảng GAP. SPEC-D6-M, M6 chỉ tra dòng liên quan (M6 đã duyệt trước) |
| 6 | [x] | Hook, listener đúng mẫu `docs/rules/module-structure.md`; đọc phần liên quan của `ARCHITECTURE.md`, `database-business.md`, không đọc hết. Lệch: O-3 |
| 7 | [x] | `diff` thân hàm `purchase_invoices_guard` với `20261203000200`: đúng hai dòng khác, thêm `seller_name` ở cả hai vế; không migration nào ở giữa định nghĩa lại hàm. Không dựng DB để so trước/sau: `[-] chat chính` |
| 8 | [x] | Listener khai trong `AiAssistModule`; hook khai và export ở `RequestsModule`; `openapi.json` có `documentIds` ở 4 route xem trước, `sellerName`, trần 4; không còn route nộp cũ dạng `POST /purchase-invoices` |
| 9 | [x] | Tệp của người khác: xem trước 422, nộp 422, không lộ tên (P6); gửi `sellerName`, `flags` ⟹ 422 (P2) |
| 10 | [x] | BE 16 đột biến H2 + 6 của bảng coder; Tool 10 |
| 11 | [x] / [-] | `gh run view` 11 run, đúng SHA họ ghi. CI ở `e0a3368d0`: chat chính |
| 12 | [x] | Báo cáo này. Không chạy chéo khác hãng |
| 13 | [x] | `git grep`, `git show`; không dùng Graphify |
| 14 | [x] | Tệp này; log ở `neon/logs/` |
| 15 | [x] | Mục _Chưa làm_ |
| 16 | [-] | chat chính, sau merge |

## Kết luận từng phần

| Phần | Kết luận |
| --- | --- |
| H2, mã sản phẩm | Không tìm thấy lỗi hành vi. Đúng cả bốn chỗ không được làm sai |
| H2, test | **Chưa đạt:** 6 đột biến ở luật SPEC nêu rõ vẫn sống (R-2) |
| Gộp M6 và ba lần gộp sau | Đạt: `git show --remerge-diff` của `a63acdeb6`, `6f99789eb`, `b2244ce71`, `7f5ad7db2` đều rỗng |
| Bảng đột biến M/M6 | Chạy lại 5 vế, đỏ đúng như ghi; vế _tương đương_ cũng đúng |
| Tool R4-1 | **Chưa đạt:** còn một cửa sổ mất dấu chờ xóa (R-1) |
| Tool R4-2 | Đạt |
| Việc 4 | Số liệu có thật ở SHA họ ghi. Hai lượt đồng hồ 2027 chạy **trước** khi gộp Bảo, chưa nói gì về `e0a3368d0` |

## Lỗi

### R-1. Required, Tool: tắt app trong lúc xóa dữ liệu công cụ thì báo cáo HTML vẫn mất dấu

- **Chỗ:** `ai_collector/desktop.py:2367-2380` (`_commit_agent_selection`), `ai_collector/tool_data.py:342-367` (`purge_tools`).
- **Vì sao:** thứ tự hiện tại là lưu lựa chọn mới ⟹ chờ `state_lock` tối đa 1 giây ⟹ xóa CSDL của công cụ ⟹ **rồi** `_purge_reports` mới ghi dấu. R4 chỉ che đoạn từ lúc bắt đầu xóa báo cáo.
- **Kịch bản:** Lan bỏ chọn Claude, bấm đồng ý; máy có 4 báo cáo chứa `lan@congty.vn`. App bị tắt ngay sau khi xóa `claude-account-usage.db`. Mở lại: lựa chọn mới đã lưu, CSDL đã hết, 4 báo cáo còn nguyên, `has_leftover_reports` là `False`. App không báo, không bao giờ thử lại.
- **Trái:** R4-1 "ghi dấu chờ xóa cho mọi báo cáo … **trước**, rồi mới xóa", và tên lỗi "App tắt giữa lúc xóa thì mất dấu chờ xóa".
- **Chứng minh:** `neon/test_zz_opus.py`, ca `test_a` (tắt sau khi xóa CSDL) và `test_b` (tắt lúc chờ khóa) đều đỏ, còn đủ 4 tệp, log `logs/opus-probe.txt`.
- **Sửa:** gọi `mark_reports_for_purge(runtime)` ngay sau `save_agents`, trước khi chờ `state_lock`. Đã thử 2 dòng này trong `rv-tool`: cả hai ca xanh. `test_c2_tool_data_left_clears_after_finish_run_when_cleaned` đỏ vì ca đó thay `purge_tools` bằng hàm giả nên báo cáo vẫn còn; test phải xóa cả báo cáo ở bước dọn. Không ghi dấu trước `save_agents`: lưu lỗi thì lần mở sau sẽ xóa báo cáo dù lựa chọn chưa đổi. Còn khe rất ngắn giữa hai lần ghi tệp.

### R-2. Required (chỉ thêm test), H2: sáu đột biến sống ở luật SPEC nêu rõ

Mã đang đúng, tôi đã chạy phép thử riêng. Nhưng sửa hỏng những chỗ này thì không test nào của H2 đỏ.

| Đột biến sống | Luật SPEC H2 | Hậu quả nếu hỏng |
| --- | --- | --- |
| H6: `[...plan.flags, 'SELLER_NAME_DIFFERS']` ⟹ `['SELLER_NAME_DIFFERS']` (`purchase-invoice-submission.service.ts:189`) | Mục 4, 6 | Hóa đơn vừa vượt tiền duyệt vừa khác tên hãng **mất cờ `OVER_APPROVED`** |
| H5: nộp lại không tra tên | Mục 5 "Nộp lại tính lại theo tệp mới" | Hóa đơn nộp lại không còn cảnh báo |
| H2, H3, H4: xem trước bỏ kiểm trạng thái, mục đích, trùng tệp | API "Kiểm trùng, người tải, mục đích, trạng thái chờ gắn như lúc nộp" | Xem trước xanh, bấm nộp mới bị 422 |
| H7: khớp tên thì giấu `sellerName` | GAP-2 của coder | Lựa chọn coder tự ghi nhưng không có test |

Thêm nữa, `VD-H2d` (http) dùng `confirm` giả rồi tự gọi `schema.parse`, nên không chứng minh _ký được khi đủ bốn cờ_. Phép thử P3 của tôi (Postgres thật, chữ ký thật) cho kết quả 201 và ảnh chụp có 4 cờ.

**Sửa:** chép ca P1, P3, P4 từ `neon/rvtmp-h2.integration-spec.ts`; thêm ca một hóa đơn có sẵn `OVER_APPROVED` và khác tên hãng.

### Optional

- **O-1. So tên báo _khác_ nhầm khi hai bên đều mang đuôi pháp nhân ngoài danh sách SPEC.** Đã chạy: `Atlassian Pty Ltd` và `Atlassian Corporation`; `Microsoft Ireland Operations Limited` và `Microsoft Corporation`; `Anthropic Ireland, Limited` và `Anthropic, PBC`; `MISA Joint Stock Company` và `MISA JSC`; `Công ty TNHH MTV Phần mềm FPT` và `Công ty Trách nhiệm hữu hạn Phần mềm FPT`. Coder làm đúng danh sách đóng của SPEC mục 3, nên đây là việc của SPEC. Cờ không chặn, và nhà cung cấp trong dữ liệu demo đặt tên ngắn (`Microsoft`, `Figma`) nên không gặp. Đề xuất hỏi Owner thêm: `corporation`, `limited`, `pty`, `jsc`, `joint stock company`, `company`, `pbc`, `plc`, `trách nhiệm hữu hạn`, `một thành viên`, `mtv`. Ba cặp vẫn lệch dù thêm đuôi, vì tên riêng khác: `Zoom Communications` và `Zoom Video Communications`; `Digital Ocean` và `DigitalOcean`; `Tập đoàn … Quân đội` và `Viettel`.
- **O-2. So tên báo _giống_ nhầm:** luật "chứa trọn chuỗi từ" cho `Zoom Travel Co., Ltd` khớp `Zoom`, `Công ty TNHH Dịch vụ Google Ads Việt` khớp `Google`. Đúng SPEC, và là giá phải trả để nhận tên công ty con. Không đề xuất đổi.
- **O-3.** `docs/rules/module-structure.md` yêu cầu module card liệt kê điểm mở và người đăng ký. `src/modules/requests/README.md` mục _Extension point_ thiếu `InvoiceSellerNameHook` (thiếu sẵn cả `PurchaseInvoiceReconciliationSnapshotHook`).
- **O-4. Test Tool còn hở:** T2 (bỏ `pre_mark_failed` ở lần ghi cuối) và T8 (báo cáo `pending` không được ghi dấu trước) sống. T6 (nhớ tệp lúc mở app) cũng sống, nhưng theo cách tôi đọc thì nhánh đó thừa: lúc mở app chỉ xử lý tệp đã có dấu.
- **O-5.** Đổi `đ` thành `d` không có test (H14 sống).
- **Nit.** `VD-12b` trong SPEC đòi nhãn `SEAT_PURCHASE`; ca được gắn mã không kiểm nhãn.

## H2: từng việc, VD, MUT

P1 → P6 là phép thử của tôi, `neon/rvtmp-h2.integration-spec.ts`, 6/6 xanh trên Postgres thật (`logs/p-h2.txt`).

| Điều phải đúng | Bằng chứng | Chứng minh thật? |
| --- | --- | --- |
| Không chặn nộp, ký | `VD-H2`, ca đại lý FPT; P1, P5 | Có |
| Không vào phiếu lệch | P1, P3: `MATCHED`, 0 dòng `invoice_discrepancy_cases` sau khi ký | Có, test của coder không kiểm |
| Không nhận tên, cờ từ FE | `z.strictObject`; P2: 422 | Có |
| Đủ bốn cờ vẫn ký được | P3 | Có; test của coder thì không (R-2) |
| Không inject hook vào dịch vụ | `git grep InvoiceSellerNameHook`: chỉ hai controller; dịch vụ chỉ `import type` | Có |
| Route `subscription`, `seat-purchase`, `license-lot` như nhau | `VD-H2`, P5 | Có |
| Route `request` | Cùng `runPreview`, `runSubmit` | Chỉ đọc mã |
| Nộp lại | P1: có cờ ⟹ hết cờ ⟹ có cờ; hóa đơn cũ giữ tên cũ | Có, test của coder không kiểm |
| Danh sách và đối soát của Finance | P1 (danh sách), P3 (đối soát trước ký, ảnh chụp sau ký) | Có |

| Mã | Test | Chứng minh thật? |
| --- | --- | --- |
| VD-H2 | integration | Có |
| VD-H2b | unit | Có |
| VD-H2c | integration | Có; phần _ô khác vẫn dùng được_ chỉ kiểm ở ca bản đọc cũ |
| VD-H2d | http | Một phần (R-2) |
| VD-H2e, H2f, H2g | integration | Có |
| MUT-H2, MUT-H2b | bảng của coder | Không chạy lại nguyên vế. Đột biến gần nghĩa H8, H10, H11, H12, H13 đều đỏ |

## Đột biến tự chạy

| Mã | Đột biến | Kết quả | Dòng đỏ |
| --- | --- | --- | --- |
| H1 | xem trước bỏ kiểm người tải | Đỏ | `expected 422 "Unprocessable Entity", got 200 "OK"` |
| H2, H3, H4, H5, H6, H7 | bảng R-2 | **Sống** | |
| H8 | đảo thứ tự tệp | Đỏ | `VD-H2g`, nhận `["SELLER_NAME_DIFFERS"]` |
| H9 | bỏ điều kiện `VERIFIED` | Sống, gần tương đương: bản OCR đã bị lọc, tên không nguyên văn có `value = null` | |
| H10 | bỏ công tắc đối soát | Đỏ | nhận `["SELLER_NAME_DIFFERS"]` |
| H11 | không lưu tên | Đỏ, 4 ca | `Expected: "Figma, Inc." / Received: null` |
| H12 | so chuỗi con | Đỏ | `Expected: false / Received: true` |
| H13 | bỏ bước bỏ dấu | Đỏ | `Expected: true / Received: false` |
| H14 | bỏ đổi `đ` | **Sống** | |
| H15 | chỉ bỏ cụm pháp nhân ở cuối | Sống, phần lớn ca đã khớp nhờ luật chứa trọn chuỗi | |
| H17 | đọc tên ngoài giao dịch | Sống, không đổi kết quả nhìn thấy | |
| C2 MUT-M1b | | Đỏ | `Expected: 5 / Received: 10`, đúng như ghi |
| C20 MUT-M2i | | Đỏ | `expected 201 "Created", got 409 "Conflict"`, đúng |
| C27 MUT-M4e | | Đỏ | ca `VD-M4h`, đúng ca họ ghi |
| C31 MUT-M5 (2) | | Đỏ | ca `VD-M5`, đúng ca họ ghi |
| C41 MUT-M6i | | Đỏ | `expected 422 …, got 409 "Conflict"`, đúng |
| C30 MUT-M5 (1) | | Sống | đúng như họ ghi _tương đương_ |
| T1 | Tool: không ghi dấu trước | Đỏ, 6 ca | `False is not true` |
| T3 | lượt thử lại xóa cả tệp chưa dấu | Đỏ | `False is not true` |
| T4 | xóa cả tệp người dùng sửa | Đỏ | `False is not true` |
| T5 | ghi sổ lỗi mà không trả tên tệp | Đỏ | `False is not true` |
| T7 | không nhớ tệp chưa dấu lúc bỏ chọn | Đỏ | `False is not true` |
| T9 | `release` không dọn | Đỏ | `Items in the first set but not the second` |
| T10 | tệp đã sửa vẫn giữ dấu | Đỏ | `'purge' unexpectedly found` |
| T2, T6, T8 | O-4 | **Sống** | |

(H16 tôi viết sai, không đổi hành vi, không tính.)

## Tool: các ca soi thêm

| Ca | Kết quả |
| --- | --- |
| `bao/test_zz_t1.py` | Xanh: còn 2 tệp, có báo còn sót |
| `tests.test_tool_data` | 39/39 |
| `tests.test_desktop_cleanup` | 18/18 |
| `test_desktop_app` | 13 ca, 1 lỗi `test_startup_removed_outside_app_is_not_recreated_on_next_launch`, là nhiễu đã biết của desktop ẩn (prompt R3-4) |
| Tệp đang bị chương trình khác mở (`CreateFileW` thật), xóa hai lần liên tiếp | Báo còn sót cả hai lần; đóng tệp rồi mở lại app thì xóa hết |
| Người dùng sửa tệp, trước hoặc sau khi ghi dấu | Giữ tệp, không báo sót |
| Sổ hỏng | Không xóa gì, báo còn sót |
| Chỉ lần ghi cuối lỗi | Tệp đã xóa hết, không báo sót nhầm, sổ vẫn dùng được cho báo cáo mới |
| Tắt app giữa lúc ghi sổ | Đọc mã: ghi tệp tạm rồi thay, sổ cũ còn nguyên. Không chạy riêng; tắt ở đúng lần ghi dấu thì hậu quả như R-1 |

SHA-256 của ZIP khớp báo cáo; tệp nguồn sửa lần cuối 10:23, ZIP dựng 10:24, nên bản dựng khớp mã đã commit lúc 11:11. Băm 6 tệp cấu hình thật trước và sau lượt của tôi giống nhau. `.codex/config.toml` khác số Neon ghi, vì tệp đổi lúc 18:57, trước khi tôi chạy lệnh Python đầu tiên.

## Việc 4

- **CI đồng hồ 2027:** `52706130380` và `52706135200` đều `success`, 9 job xanh và 1 job deploy bỏ qua, SHA `e4e2e4bf5` = `7f5ad7db2` + ba tệp khung. Log có đúng ngày `2027-01-02` và `2027-01-29`. Chạy 14:48; Bảo gộp lúc 15:34 đến 15:41 ⟹ **cần chạy lại ở SHA cuối**.
- **Nightly `52706125832`:** chạy từ `main`, log checkout đúng `7f5ad7db2`.
- **Lượt đầu:** `52692816482` đỏ, `52692821933` bị hủy, đúng như họ kể.
- **Bảng phiếu lệch demo:** hợp lý. Tính lại: Figma 1 × 375.000 + 8 × 500.000 = 4.375.000; `W9-INV-14` 1 × 375.000 + 9 × 500.000 = 4.875.000; Claude 4 × 625.000 + 2 × 3.125.000 = 8.750.000. Bỏ trống đơn giá là đúng M1. Họ so ở `a63acdeb6`, **trước** H2, trong khi prompt nói `int/d6` mới. Tôi không chạy lại.
- **Cho Đợt 7:** cả 30 hóa đơn demo không có cờ nào, và bản đọc mẫu luôn dùng đúng tên nhà cung cấp, nên chưa diễn được cảnh báo khác tên hãng.

## Kỳ vọng cũ bị đổi

| Test | Đổi | Lý do |
| --- | --- | --- |
| `purchase-invoices.http-spec.ts` | xem trước có tệp 422 ⟹ chỉ quá 20 tệp mới 422 | SPEC H2, API. Đúng |
| Hai sổ `api-collection-registry-*` | trần 3 ⟹ 4 | SPEC H2. Đúng |
| `openapi-example-route-codes-purchase-invoice.ts` | thêm `DOCUMENT_INVALID` cho xem trước | PLAN H2. Đúng |
| `VD-65` | 8 ⟹ 9 trường | SPEC H2. Đúng |
| `purchase-invoice-submission.service.spec.ts`, 4 fixture | thêm tham số hook, `sellerName: null` | Không đổi kỳ vọng |
| `VD-M6m` | tách sang thuê bao riêng | Không đổi kỳ vọng; làm MUT-M6i đỏ thật |
| `purchase-invoice-h2` | ghim ngày 15/12 | Không đổi kỳ vọng |
| `VD-J1e`, `VD-J1f`, `VD-12b` | chỉ thêm mã | Đã đọc nội dung, đúng ca; xem Nit |

## Nhận xét GAP của coder

| GAP | Nhận xét |
| --- | --- |
| H2 GAP-1 (đổi tên tệp) | Đồng ý |
| H2 GAP-2 (khớp vẫn trả tên) | Đồng ý, đúng SPEC mục 3 và 4. Thiếu test (H7) |
| H2 GAP-3 (đặt `VERIFIED` thẳng vào bản OCR) | Đồng ý |
| H2 GAP-4 (test cũ, sổ OpenAPI) | Đồng ý |
| H2 GAP-5 (ghim ngày) | Đồng ý |
| M GAP-9 | Đồng ý, đã chạy lại |
| M GAP-10 | Đồng ý, đã chạy lại vế (1); vế 1b chỉ đọc |
| M GAP-11 | Đồng ý |
| M GAP-4 | Đóng được, kèm lưu ý so trước H2 |
| M GAP-1 → 3, 5 → 8 | Đã duyệt ở lượt trước, không soi lại |
| T GAP-93 | Đồng ý phần đã làm; thiếu cửa sổ R-1 |

Ca coder không ghi GAP: SPEC đòi _nộp lại tính lại_ mà không có VD, coder không nêu và cũng không viết test (R-2).

## Sổ tệp

- **Đọc hết:** migration; `requests.prisma` (phần diff); mọi tệp `src/` trong diff H2 (kèm `invoice-reconciliation.service.ts` cả tệp); `purchase-invoice-h2.integration-spec.ts`; hai spec tên hãng; diff của mọi spec, http-spec, gate, `test/support/*`; `FE-HANDOFF.md` (diff); `PROGRESS-D6-H2.md`; `module-graph.md` (diff). Tool: `tool_data.py` cả tệp, diff `desktop.py`, `runtime.py`, `test_tool_data.py`, ghi chú, PROGRESS.
- **Đọc một phần:** `openapi.json` (các dòng đổi, mô tả dài bị cắt); `PROGRESS-D6-M.md` (bảng đột biến, demo, GAP); `purchase-invoice-seat-purchase-recorder` và `personal-data` (ca liên quan); `desktop.py` ngoài diff (các hàm gọi).
- **Chưa đọc:** không có tệp `src/`, `prisma/`, `ai_collector/` nào trong diff.

## Chưa làm

- CI và đồng hồ 2027 ở `e0a3368d0`; dựng DB so migration trước và sau.
- Không chạy lại nạp dữ liệu demo, trọn bộ test Tool, test EXE, 36 vế đột biến M/M6 còn lại, đột biến bỏ `seller_name` khỏi hàm chặn.
- Route `request` không chạy phép thử có cờ, chỉ đọc mã.
- Không đo AI đọc tên hãng đúng bao nhiêu.
- `feat/ai-90` (`167940070`) gộp thử bằng `git merge-tree` với `e0a3368d0`: không xung đột, dòng điền `sellerName` còn nguyên. Chưa chạy test trên bản gộp đó.
