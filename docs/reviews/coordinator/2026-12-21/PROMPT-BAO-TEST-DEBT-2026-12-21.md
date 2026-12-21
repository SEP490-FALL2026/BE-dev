# PROMPT Bảo — trả nợ test sau review 21/12 (4 nhánh đã merge) — 21/12/2026

Chat điều phối 17 đã review và merge 4 nhánh: #279 (T5), #280 (Gói 3 AI), #281 (Đợt 4 làn T), #282 (thôi vai lần nữa). **Mã sản phẩm đều đúng SPEC**; đột biến cho thấy vài chỗ test chưa bắt. Lượt này **chỉ thêm test** (+ 1 câu README). **Không sửa mã sản phẩm.**

**Nhánh:** pull `origin/dev` mới nhất (≥ `8e28d5dc8`), tạo `test/review-1221-debt`, ghi SHA nền vào `docs/reviews/coordinator/2026-12-21/PROGRESS-TEST-DEBT-BAO.md` (tệp mới). Commit theo phần A → B → C → D, mỗi phần một commit.

**Ưu tiên:** SPEC từng gói (dẫn dưới) > prompt này > skill.

## A. Thu hồi quyền theo vai (SPEC 3b 1.1 §18 — VD-30 → VD-34, MUT-21 → MUT-25)

Làm đúng `docs/reviews/packages/d3b-quyen-theo-vai-2026-12-16/PROMPT-BAO-P2-TESTS.md` (phần "Được sửa", bảng VD, bảng MUT). Riêng PROGRESS ghi vào tệp PROGRESS mới ở trên, không vào `PROGRESS-D3B-P2-BAO.md`.

## B. Tiền ghế theo vai — một dòng không giá (backlog 138; SPEC 3b 0.9 §3.6)

Tệp: `src/modules/budgets/shared-pool-line/shared-pool-line-facts.service.spec.ts`.

| VD      | Cho                                                                                                                                                                                                  | Khi                                          | Thì                                         |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------- |
| VD-T5-N | Thuê bao hai dòng, trả cả tháng 12/2026, mỗi dòng mua 1 ghế: dòng 1 giá `3_100_000n` ghế thường; dòng 2 **không giá** (`monthlyUnitPriceMinor: null`) ghế `roleRight` (dựng như test MUT-16 đang có) | `linesOfMonth('2026-12-01', subscriptionId)` | `roleRightMinor` của dòng kết quả là `null` |

| MUT      | Đột biến                                                                                          | Test phải đỏ |
| -------- | ------------------------------------------------------------------------------------------------- | ------------ |
| MUT-T5-N | `evaluatePeriodCosts`: `roleRightValues.some((v) => v === null)` ⟹ `some((v) => v === undefined)` | VD-T5-N      |

## C. Phân tích AI — ngoại lệ phủ định phía sau tên công cụ (backlog 139; SPEC ai-fix 0.6 §13.4.1)

Tệp: `src/modules/ai-assist/decision-analysis-model/analysis-postcheck-g3.policy.spec.ts` (hoặc tệp spec mới cùng thư mục nếu vượt 400 dòng).

| VD     | Cho                                                                                                                                                          | Khi         | Thì                     |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | ----------------------- |
| VD-45b | Fact `SAME_GROUP_HELD` (label `ChartPulse`); lý do "Tôi dùng ChartPulse không chỉ cho báo cáo tuần mà còn cho dashboard"; model `CONSISTENT`, quote = cả câu | `postCheck` | `CONSISTENT`, quote giữ |

| MUT     | Đột biến                                                                                                    | Test phải đỏ |
| ------- | ----------------------------------------------------------------------------------------------------------- | ------------ |
| MUT-44b | `allowsHeldConsistency`: `const afterClean = stripNegationExceptions(after);` ⟹ `const afterClean = after;` | VD-45b       |

Nếu VD-45b không xanh trên mã hiện tại ⟹ GAP, dừng phần C (không sửa mã).

## D. Đợt 4 làn T — ghim chữ (backlog 140; SPEC d4 1.4 §3.2, §3.3, §3.5(4), §22.1 VD-20)

Tệp mới: `src/modules/notifications/inbox/notification-text/notification-text.no-legacy-words.spec.ts`, `src/modules/operating-parameters/parameter-ai-keys.policy.spec.ts`; thêm ca vào `test/http/platform/openapi-descriptions-d4.http-spec.ts`. Không sửa `parameter-definitions.policy.spec.ts` (399/400 dòng).

| VD     | Cho                                                                                                                                                                 | Khi                    | Thì                                                                                                                                                                                                                                |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VD-20c | Mọi chuỗi `vi` của catalog thông báo (`notification-labels.types.ts`, `notification-texts-*.types.ts`)                                                              | Quét                   | Không còn `chỗ` / `ghế` (không phân biệt hoa thường), **trừ** hai câu ngân sách ở `notification-texts-mf1.types.ts` (dòng ~187, ~189 — ghim đúng hai câu đó làm ngoại lệ); không còn chuỗi `bị từ chối truy cập từ` (SPEC §3.2 #6) |
| VD-20d | 6 khóa AI (`AI_ENABLED`, `AI_APPROVER_ASSIST_ENABLED`, `AI_INVOICE_READING_ENABLED`, `AI_FINANCE_RECONCILIATION_ENABLED`, `AI_PROVIDER_MODE`, `CEILING_AI_TRUSTED`) | Đọc định nghĩa tham số | `label` và `description` của từng khóa **bằng nguyên văn** giá trị trên `origin/dev` hiện tại (SPEC §22.1: "các khóa còn lại giữ nguyên")                                                                                          |
| VD-21b | 3 operation usage (overview, danh sách phần mềm, chi tiết) trong `openapi.json`                                                                                     | Đọc mô tả `from`, `to` | Chứa câu R5 của SPEC §3.5(4) "Khoảng tối đa 1 năm theo lịch: ngày kết thúc không quá ngày bắt đầu cộng 1 năm trừ 1 ngày (bắt đầu 29/02 thì ngày cuối là 28/02 năm sau)."                                                           |

| MUT      | Đột biến                                                                                       | Test phải đỏ |
| -------- | ---------------------------------------------------------------------------------------------- | ------------ |
| MUT-D4-a | `notification-labels.types.ts` `REDUCE` vi `giảm số seat` ⟹ `giảm số chỗ`                      | VD-20c       |
| MUT-D4-b | `notification-texts-org.types.ts` nhánh `otherwise` về `bị từ chối truy cập từ`                | VD-20c       |
| MUT-D4-c | Đổi một chữ trong mô tả `AI_INVOICE_READING_ENABLED`                                           | VD-20d       |
| MUT-D4-d | Bỏ `.meta({ description })` của `from` trong `usage-overview.dto.ts` rồi `pnpm openapi:export` | VD-21b       |

## Kiểm

`be-quick-check`, `pnpm test:gates`, unit các thư mục đã chạm, `pnpm test:http` cho tệp d4, integration `role-right*` trên Postgres 17 cô lập; chạy đủ bảng MUT (hoàn tác ngay); push; CI rồi nightly trên SHA cuối (**`-f ref=<SHA 40 ký tự>`**). PROGRESS ghi kết quả từng MUT và **bảng GAP** (không có thì ghi "Không có"); thêm một dòng `NOTE MD/logs.txt`. Không mở PR, không merge. Dừng chờ review.

## Luật cứng

1. Làm đúng SPEC từng phần. Ghi `GAP-n` vào bảng GAP của PROGRESS (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
