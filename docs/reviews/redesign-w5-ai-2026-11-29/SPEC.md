# SPEC — Đợt 5 phần 2: AI hỗ trợ duyệt (thẻ đánh giá, đối chiếu chính sách, F4, F5) (29/11/2026, bản 2.0)

> **Bản 2.0 (29/11 đêm):** soát cuối 1.9 + Owner **W5A-10** (F5 tô lệch tệp ghi ↔ IT nhập khi `VERIFIED`, so tuyệt đối) và **W5A-11** (F4 chỉ điền sẵn hóa
> đơn một dòng; bỏ ô _Đơn vị xuất hóa đơn_) — bảng [§22](#22-đã-áp-soát-cuối-19).

> **Bản 1.9 (29/11 đêm):** Owner **thu hồi W5A-9** — F5 và cờ Finance **làm trong đợt 5**; gỡ nhãn hoãn, B5 và B8 trở lại PLAN; số operation
> đợt 5 **+4** ⟹ 482 + 4 = **486**. Bảng [§19](#19-owner-w5a-9-thu-hồi--f5-và-cờ-finance-làm-trong-đợt).

> **Bản 1.8 (29/11):** kiểm cuối bản 1.7 — bảng [§21](#21-đã-áp-kiểm-cuối-17): T4 dời thêm mã lỗi lần gọi, ánh xạ HTTP và hàm gập khỏi
> `queue-summary/`; bỏ khẳng định test của phần hoãn; số operation 482 + 3 = **485**; `PUBLIC_CONTRACT_EXPORTS` ở B6; `analysisId` qua recorder/writer; PLAN §1.2 một
> người một nhánh.

> **Bản 1.7 (29/11):** Owner **W5A-9** — **F5** (phiếu đối chiếu hóa đơn) và **cờ Finance** (`flags[]` ở danh sách khoản cam kết, `QĐ-116aa`) vẫn trong
> phạm vi nhưng **hoãn tới sau buổi báo cáo**: đặc tả giữ nguyên, gắn nhãn **Hoãn sau báo cáo (W5A-9)**; gói tách sang _Giai đoạn sau báo cáo_ ở PLAN. **Làm bây giờ:** audit
> `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN` (cờ _duyệt dù hệ thống báo không đạt_ — Super Admin xem qua Audit Trail, `QĐ-118b`). Bảng [§19](#19-owner-w5a-9-hoãn-f5-và-cờ-finance).
> **Cũng bản 1.7 — đợt 6 rút gọn** (Owner 29/11 tối, kỹ thuật, không QĐ): đợt 6 **không tách route** ⟹ F4 dùng route hóa đơn **hiện có**
> (`purchaseInvoiceSubmit`/`Preview`), không chờ đợt 6; §9 chỉ còn file của đợt 6 rút gọn ([§20](#20-đợt-6-rút-gọn)).

> **Bản 1.6 (29/11):** kiểm vòng 2 bản 1.5 — bảng [§18](#18-đã-áp-kiểm-vòng-2-bản-15): cạnh `requests → devices` chuyển về **B2**; `ai_invocations`
> chèn thẳng `RUNNING` trong tx; vòng quét ánh xạ bước → subject, lọc theo subject, bước mới trước; số operation đợt 6 = 497.

> **Bản 1.5 (29/11):** áp hai review độc lập bản 1.4 (kiến trúc + nghiệp vụ — K1, N1, 1…16, nhỏ) và Owner trả lời `W5A-8` (đang giữ gồm cả phần
> mềm gắn máy) — bảng [§17](#17-đã-áp-review-14). Đổi chính: `source_revision` có `subject`; `replyNote` vào contract trước C0; **bỏ extension point** — vòng chạy tự
> quét bước mở; việc hỏng không chạy lại; chuỗi 200 + code point; warm-up + `not_before`; cờ Finance đủ đường và chỉ cho Finance; phiếu/lô chỉ chấm mục đã qua guard.

> **Bản 1.4 (29/11):** áp **Owner trả lời 29/11** (`W5A-1…7` — [§16](#16-owner-trả-lời-2911)): Request **nhóm** có chấm `1.2-08`/`1.7-08` + xác nhận lần
> hai theo (Request, người của dòng, câu) và có thẻ theo từng người; xác nhận lần hai chỉ khi `APPROVE` (**sửa `QĐ-115aj`**); năm câu còn lại theo khuyến nghị. Thêm gói
> B12 (nhóm — đối chiếu), B13 (nhóm — thẻ). Giả định khung thông điệp vi/en của đợt 6.

> **Bản 1.3 (29/11):** áp kiểm lần 3 (B-1, R-1…R-6, nit) — bảng [§15](#15-đã-áp-kiểm-lần-3): listener giao bước chỉ ghi dấu; vòng chạy ngoài tx, nhận việc tự
> commit, `finish` có điều kiện, F4 ưu tiên; việc tự sinh không tính hạn mức; OQ cũ 1, 3 thành Tự chốt T23, T24; còn 7 câu.

> **Bản 1.2 (29/11):** áp kiểm vòng 2 (11 mục + câu hỏi) — bảng [§14](#14-đã-áp-kiểm-vòng-2): vòng chạy ở DB, kẹt chỉ `RUNNING`; đọc lô khóa theo Request; xếp
> việc lúc giao bước + lưới an toàn khi đọc; #3 lọc theo mức; đụng đợt 6 bổ sung; câu hỏi còn 9.

> **Bản 1.1 (29/11):** áp review độc lập bản 1.0 (BL-1…BL-3, R-1…R-10, NIT) — bảng [§13](#13-đã-áp-review-10). Đổi chính: vòng đời `request_analyses` (unique
> có điều kiện, kẹt 150 s, thử lại một lần, khởi động lại API); chế độ chấm đối chiếu trong dịch vụ quyết định dùng chung; `confirmations[].questionCode` và
> `mismatches?` trong **từng** kết quả mục (đúng SPEC đợt 4 §7.13); đọc theo lô; route hóa đơn đợt 6 thật; gỡ tóm tắt chuyển sang làn kỹ thuật; sáu câu hỏi
> chuyển thành _Tự chốt_.

- **Trạng thái:** bản 2.0 — qua review kiến trúc + nghiệp vụ (1.4), kiểm vòng 2 (1.5), kiểm cuối (1.7), soát cuối (1.9); Owner trả lời `W5A-1…11`; chờ giao code. **Không còn câu mở** — Owner trả lời ngày 29/11 (`W5A-1…11`, [QUESTIONS.md](QUESTIONS.md)).
  Chưa code, chưa commit.
- **Nền đọc code:** BE `origin/dev` `1076133c` (worktree `D:/FPT/FALL2026/Code/w5-spec`; đợt 4 đã vào — #107, #108); repo AI `D:/FPT/FALL2026/Code/AI-module-SEP`
  `main` `94d0110`; SPEC đợt 6 bản 1.0 `D:/FPT/FALL2026/Code/w6-spec/docs/reviews/redesign-w6-2026-11-29/SPEC.md` (gọi `W6:`). `file:line` BE tính từ gốc repo BE;
  `AI:` = repo AI. Chỉ đọc, không chạy test/build/DB/model.
- **Nguồn (thứ tự thẩm quyền):** (1) sổ QĐ `Docs/Decisions/project-decisions.md` — chính: **`QĐ-118a`** (dòng 856), `QĐ-115ae`, `QĐ-115af`, `QĐ-115ag`, `QĐ-115ah`,
  `QĐ-115ai`, `QĐ-115aj`, `QĐ-115ak`, `QĐ-115al`, `QĐ-115ap`, `QĐ-116a`, `QĐ-116aa`, `QĐ-116ab`, `QĐ-116bg`, `QĐ-116e`, `QĐ-116f`, `QĐ-116g`, `QĐ-117d`, `QĐ-112a`,
  `QĐ-102b`→`QĐ-102h`, `QĐ-118b`; (2) Owner 29/11 qua điều phối (hai repo, [§0.2](#02-bổ-sung-owner-2911-kiến-trúc-hai-repo)); (3) sổ phiên
  `Docs/Research-AI/redesign-2026-11-21/DECISIONS.md` (CUT-5 dòng 260, W4c-Q1…Q5, W4-roles, W4-recheck, B-Q1, B-Q7, M6); (4) thiết kế bản cuối
  [W4c](../../../../../Docs/Research-AI/redesign-2026-11-21/W4c-ai-ban-cuoi.md) (thay W4, W4b); (5) BRD §3.1 dòng _AI hỗ trợ_, §6.4, `FR-8.4`, `FR-8.13`;
  [Bộ chính sách khởi tạo](../../../../../Docs/Decisions/Bộ%20chính%20sách%20khởi%20tạo.md) bảng _Câu hệ thống đối chiếu_; (6) BE: SPEC đợt 4 §7.13, SPEC Redis
  §5.6/§9, SPEC đợt 6 (§9 dưới), `docs/guides/quy-trinh-code-ai.md`, `docs/rules/*`, ADR-0019, ADR-0020.
- **Ghi `QĐ-118`:** phần cắt CUT-5 **đã ghi** là `QĐ-118a` (23/11; BRD 4.18) — sửa `QĐ-115ae`(1), `QĐ-116g` (vế làn), `QĐ-115ak`. Không xin số mới. Trả lời
  `OQ-W5-n` và các dòng _Tự chốt_ cần Owner xác nhận ghi vào `DECISIONS.md` (mã `W5A-*`), sổ QĐ ở lượt tài liệu cuối (`QĐ-121+`).
- **Skill đã đọc:** `superpowers:brainstorming` (không hỏi trực tiếp; phương án §5.0, §6.1), `agent-skills:spec-driven-development`,
  `agent-skills:api-and-interface-design`, `agent-skills:security-and-hardening` (§6.13), `superpowers:verification-before-completion` (mọi `file:line` của bản
  1.1 mở lại; mục review mở lại trước khi ghi).

## Mục lục

| §                                                             | Nội dung                                            |
| ------------------------------------------------------------- | --------------------------------------------------- |
| [0](#0-tóm-tắt)                                               | Tóm tắt, bổ sung Owner 29/11                        |
| [1](#1-mục-tiêu-và-tiêu-chí-thành-công)                       | Mục tiêu, tiêu chí                                  |
| [2](#2-phạm-vi)                                               | Giữ / cắt / ngoài phạm vi / giả định                |
| [3](#3-hiện-trạng-đã-có--còn-thiếu)                           | Đã có / còn thiếu (BE + repo AI)                    |
| [4](#4-từ-vựng)                                               | Từ vựng                                             |
| [5](#5-phần-a--contract-be--ai-v2)                            | **Phần A** — Contract v2                            |
| [6](#6-phần-b--be)                                            | **Phần B** — BE                                     |
| [7](#7-phần-c--repo-ai)                                       | **Phần C** — repo AI, test trên Modal               |
| [8](#8-test-bắt-buộc)                                         | Test bắt buộc, LUẬT CỨNG                            |
| [9](#9-điểm-đụng-đợt-6-và-file-gộp)                           | Điểm đụng đợt 6                                     |
| [10](#10-tự-chốt-theo-nguồn)                                  | Tự chốt                                             |
| [11](#11-tài-liệu-phải-sửa-sau-đợt)                           | Tài liệu                                            |
| [12](#12-chỗ-không-chắc--chưa-kiểm-chứng)                     | Chỗ không chắc                                      |
| [13](#13-đã-áp-review-10)                                     | Đã áp review 1.0                                    |
| [14](#14-đã-áp-kiểm-vòng-2)                                   | Đã áp kiểm vòng 2                                   |
| [15](#15-đã-áp-kiểm-lần-3)                                    | Đã áp kiểm lần 3                                    |
| [16](#16-owner-trả-lời-2911)                                  | Owner trả lời 29/11                                 |
| [17](#17-đã-áp-review-14)                                     | Đã áp review 1.4                                    |
| [18](#18-đã-áp-kiểm-vòng-2-bản-15)                            | Đã áp kiểm vòng 2 bản 1.5                           |
| [19](#19-owner-w5a-9-thu-hồi--f5-và-cờ-finance-làm-trong-đợt) | Owner W5A-9 thu hồi: F5 và cờ Finance làm trong đợt |
| [20](#20-đợt-6-rút-gọn)                                       | Đợt 6 rút gọn                                       |
| [21](#21-đã-áp-kiểm-cuối-17)                                  | Đã áp kiểm cuối 1.7                                 |
| [22](#22-đã-áp-soát-cuối-19)                                  | Đã áp soát cuối 1.9                                 |

---

## 0. Tóm tắt

Thay **tóm tắt hàng đợi** bằng **AI phân tích có căn cứ theo vai** (`QĐ-115ae`) ở mức cắt của `QĐ-118a`:

1. **Thẻ đánh giá hồ sơ duyệt** — căn cứ theo vai, phát hiện, **mức** (`Chưa thấy điểm vướng` / `Cân nhắc` / `Cần hỏi thêm`) bằng **luật tất định, câu mẫu BE**,
   chạy khi AI tắt (`QĐ-115af`). Hàng đợi một danh sách, mỗi Request có mức + điểm vướng chính + _x/y_ (`QĐ-117d`).
2. **Model đọc lý do** (repo AI) — nhãn đóng + cụm trích nguyên văn (đọc lý do, M1, M2) + câu hỏi gợi ý; BE hậu kiểm; **chỉ làm mức nặng lên**; chưa có ⟹
   **mức tạm**.
3. **Đối chiếu chính sách + xác nhận lần hai** — `1.2-08`/`1.7-08` hệ thống chấm _Đạt/Không đạt_; trả lời _Có_ cho câu _Không đạt_ ⟹ lần đầu không lưu, trả cặp
   (Request, câu) lệch; gửi lại kèm `confirmations` ⟹ lưu + cờ audit (`QĐ-116a`, `QĐ-115aj`).
4. **F5** — Finance, bằng luật, hai cột _IT nhập — được duyệt/cam kết_; cột _tệp ghi_ khi có F4.
5. **F4** — IT Admin, repo AI rút chữ PDF (pypdf) + chỉ span; BE chuyển số/ngày. Dùng route hóa đơn **hiện có** (đợt 6 không tách route).
6. **Rate-limit Redis** theo tài khoản cho việc gọi model; **lịch sử gọi/audit** giữ khung `QĐ-102g`; BullMQ qua outbox **tùy chọn**.

### 0.1. Cỡ việc

Gói chung **C0**; làn BE biz **13 gói** (B1–B13); làn BE kỹ thuật **5 gói** (T1–T4, T6) + T5 tùy chọn; làn repo AI **5 gói** (AI-1…AI-5). Chi tiết
[PLAN.md](PLAN.md).

### 0.2. Bổ sung Owner 29/11 (kiến trúc hai repo)

- BE (`ai-assist` + `requests`/`policies` cho đối chiếu) **chỉ** API + luật + client (HTTP và **SIMULATED** trong BE, `QĐ-102f`).
- Model làm ở repo AI (`AI-module-SEP`, FastAPI trên Modal, Qwen) do **agent khác**, test thẳng trên Modal.
- **Contract v2 (Phần A) là ranh giới duy nhất**; zod BE và pydantic AI khớp qua cùng bộ ví dụ vàng (§5.6).
- Làn BE và làn AI chạy **song song sau khi C0 chốt**.

---

## 1. Mục tiêu và tiêu chí thành công

**Người dùng:** trưởng phòng (1.2), Người duyệt chi (1.7) — thẻ, đối chiếu, phiếu; IT Admin — F4; Finance — F5; Super Admin — công tắc, giả lập, đọc lịch sử
gọi (đã có).

| #   | Tiêu chí                                                                                                                                                                                                                                 | Kiểm bằng                                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| S1  | Thẻ trả đủ căn cứ/phát hiện/mức khi `AI_ENABLED=OFF`; `modelStatus=OFF`, `provisional=true`; không gọi dịch vụ AI                                                                                                                        | integration `decision-analysis-rules`                            |
| S2  | Không ca nào mức chính thức **nhẹ hơn** mức tạm (N3), kể cả lý do có chỉ dẫn chèn                                                                                                                                                        | unit `analysis-level.policy` (đối kháng) + property test 200 ca  |
| S3  | Căn cứ chỉ hiện cho vai được phép (§6.3.1); không giữ bước mở ⟹ 403 `DECISION_ANALYSIS.NOT_STEP_HOLDER`                                                                                                                                  | integration DB thật theo vai                                     |
| S4  | (7 route quyết, §6.2.1) `APPROVE` với _Có_ ở `1.2-08` _Không đạt_ ⟹ lần đầu 422 `POLICY.CROSS_CHECK_UNCONFIRMED` + cặp lệch, **không ghi gì**; lần hai có `confirmations` ⟹ lưu + đúng một audit `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN` | integration lẻ/phiếu/lô                                          |
| S5  | Vượt hạn mức tài khoản ⟹ F4 429 `AI.RATE_LIMITED` (việc phân tích tự sinh không tính hạn mức — §6.4.1); bộ đếm ở Redis; Redis chết ⟹ dự phòng bộ nhớ, 0 phản hồi 5xx                                                                     | integration Redis thật                                           |
| S6  | Mỗi lần gọi model có `ai_invocations` + `ai_invocation_contents` (ngữ cảnh, prompt, câu gốc, kết quả sau kiểm, ô bị hủy); audit chỉ siêu dữ liệu                                                                                         | integration                                                      |
| S7  | Bộ vàng v2 parse ở **cả** zod và pydantic; sha256 hai repo bằng `MANIFEST.sha256`                                                                                                                                                        | unit hai repo                                                    |
| S8  | F4: trường `VERIFIED` luôn có span ⊂ `sourceText` và giá trị BE tự chuyển; PDF không lớp chữ ⟹ `NOT_READABLE`, không gọi model                                                                                                           | unit + integration (model mock) + smoke Modal                    |
| S9  | `/ai/access-request-summaries*` và `AI_ACCESS_REQUEST_SUMMARY_ENABLED` không còn; lần gọi tóm tắt cũ vẫn đọc qua `aiInvocationContentGet`                                                                                                | http-spec + integration                                          |
| S10 | Khởi động lại API ⟹ dòng `PENDING` được tiến trình mới chạy tiếp, dòng `RUNNING` cũ quá 150 s ⟹ `FAILED` rồi thử lại tối đa một lần; 20 việc xếp lúc GPU lạnh đều chạy, không dòng nào hỏng vì chờ lượt                                  | integration `decision-analysis-model` ca `restart`, `retry-once` |

---

## 2. Phạm vi

### 2.1. Giữ

| Tính năng (`QĐ-115ae`)                                 | Vai                                 | Ghi chú                                          |
| ------------------------------------------------------ | ----------------------------------- | ------------------------------------------------ |
| (1) Phân tích hàng đợi + đối chiếu — **một danh sách** | trưởng phòng, Người duyệt chi       | route riêng của `ai-assist` (§6.5 #3)            |
| (2) Thẻ đánh giá hồ sơ duyệt                           | như trên                            | luật + câu mẫu; model đọc lý do                  |
| (3) Đối chiếu chính sách + xác nhận lần hai            | như trên (web + mobile, `QĐ-116ab`) | `confirmations?` ở thân, `mismatches?` ở kết quả |
| (4) Phân tích phiếu nhiều gói (M2)                     | như trên                            | thẻ cấp phiếu                                    |
| (5) F4 đọc PDF hóa đơn                                 | IT Admin                            | dùng route hóa đơn hiện có                       |
| (6) F5 phiếu đối chiếu                                 | Finance                             | hai cột; ba cột khi có F4                        |
| Rate-limit Redis theo tài khoản; gỡ tóm tắt hàng đợi   | —                                   | W4c-Q4 (a), BRD §6.4                             |

### 2.2. Cắt (`QĐ-118a`)

Hàng đợi **hai làn** · bộ đánh giá `analysis_v1` + **ablation**. Repo AI vẫn có bộ **smoke** nhỏ trên Modal để chứng minh contract (§7.4).

### 2.3. Ngoài phạm vi / hoãn

Checklist điền sẵn · F7 · lớp kiểm suy diễn · căn cứ chức danh · căn cứ sổ số seat · ảnh/scan · XML · 9B · `US-15-06` · route danh sách lịch sử gọi AI
(`QĐ-118b`) · AI trên mobile · model viết câu sự kiện, hạ mức, đề xuất từ chối, tự trả về/gửi câu hỏi.

### 2.4. Giả định

- A1. Đợt 4 và đợt 5 phần 1 (Redis, rate-limit Redis, relay) đã ở `dev` (`src/infrastructure/security/rate-limit.options.ts:25-36`,
  `src/worker/outbox-relay.job.ts:12-60`).
- A2. Đợt 6 rút gọn (Owner 29/11 tối) **không** tách route hóa đơn ⟹ F4 nhắm route hiện có `purchaseInvoicePreview` (POST `/purchase-invoices/preview`),
  `purchaseInvoiceSubmit` (POST `/purchase-invoices`): `link` — đúng một trong `requestId` (+ `provisioningTaskId?`), `subscriptionId` (+ `seatPurchaseId?` hoặc
  `subscriptionLineIds?`), `licenseLotId` (`requests/purchase-invoice/purchase-invoice.dto.ts:28-70`); trường hóa đơn `vendorInvoiceNumber`, `issuedOn`,
  `servicePeriodMonth`, `quantity`, `unitPriceOriginal{amount,currency}`, `netAmount`, `deductibleTax`, `nonDeductibleTax`, `paymentSource` (`:72-99`). F4 **không** sửa
  `requests/purchase-invoice/**`.
- A3. Dữ liệu dùng với AI chỉ là dữ liệu giả lập/demo (`QĐ-102c`).
- A4. Production một instance API (SPEC Redis §2.3); thiết kế vẫn đúng khi nhiều instance (§6.4.2).

---

## 3. Hiện trạng: đã có / còn thiếu

### 3.1. BE

| Mảng                | Đã có (file:line)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Còn thiếu                                                                                                                                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Client dịch vụ AI   | bearer + `X-Request-Id`, một hạn cho cả lần thử lại, thử lại 1 lần với 429/500/503/lỗi nối (`src/modules/ai-assist/ai-service/ai-service-client.service.ts:18-22,94-104,122-162`); từ chối `stub` (`:176-177`); cấu hình (`ai-service-environment.policy.ts`)                                                                                                                                                                                                                                                    | `analyzeAccessRequest`, `readInvoice`; zod v2                                                                                                                                                 |
| Contract            | v1: `AI_CONTRACT_VERSION='1'` (`ai-service.types.ts:8`), 8 mã lỗi (`:32-41`), response (`:91-108`)                                                                                                                                                                                                                                                                                                                                                                                                               | v2 (Phần A); giữ schema **đọc** v1 cho lịch sử cũ                                                                                                                                             |
| Giả lập             | `SimulatedAiServiceClient` (`ai-service-simulated-client.service.ts:7,24-42`); `AiServiceClients.forMode` (`ai-service-clients.service.ts:11`)                                                                                                                                                                                                                                                                                                                                                                   | giả lập v2                                                                                                                                                                                    |
| Chế độ nguồn        | đọc `AI_PROVIDER_MODE` lúc tạo lần gọi, lạ ⟹ `SIMULATED` + WARN (`queue-summary/queue-summary.service.ts:155-163`)                                                                                                                                                                                                                                                                                                                                                                                               | dời sang `invocation/` (dùng chung)                                                                                                                                                           |
| Lịch sử gọi         | `ai_invocations` + `ai_invocation_contents` (`prisma/models/ai-assist.prisma:30-73`); unique có điều kiện `WHERE status IN ('PENDING','RUNNING','COMPLETED')` (`prisma/migrations/20261117120000_ai_provider_mode/migration.sql:15-16`); port `AiInvocationHistoryStore`; đọc nội dung chỉ Super Admin + audit (`README.md:119-123`); purge (`:124-128`)                                                                                                                                                         | `AiFeature` chỉ `ACCESS_REQUEST_QUEUE_SUMMARY` (`ai-assist.prisma:1-3`, `invocation/invocation.types.ts:5`); `InvocationContentRecord.context/parsed` kiểu v1 (`invocation.types.ts:1,85,88`) |
| Audit lần gọi       | `AI_INVOCATION.REQUESTED/COMPLETED/FAILED` ở mapper của tóm tắt (`queue-summary/queue-summary-audit-event.mapper.ts:70-81`); `RUN_STUCK_AFTER_MS = 150_000` (`queue-summary.types.ts:8`)                                                                                                                                                                                                                                                                                                                         | dời sang `invocation/` **trước** B9                                                                                                                                                           |
| Chạy nền            | promise nền, **song song không giới hạn** (`queue-summary-run.service.ts:116-122`), hủy khi tắt module (`:134-137`)                                                                                                                                                                                                                                                                                                                                                                                              | hàng nội bộ **tuần tự**, nhận việc nguyên tử                                                                                                                                                  |
| Hàng đợi Redis      | `QUEUE_NAMES` (`src/infrastructure/queue/queue-registry.ts:3`), `OutboxRelayLoop` (`src/worker/outbox-relay.job.ts:12-60`)                                                                                                                                                                                                                                                                                                                                                                                       | hàng `ai-analysis` (T5 tùy chọn)                                                                                                                                                              |
| Rate-limit          | toàn cục route + IP, Redis + dự phòng (`rate-limit.options.ts:10-36`; mặc định 120/60 s — `src/infrastructure/config/env-schema.ts:87-88`); bucket theo danh tính `device:<id>` (`guards/device-authentication.guard.ts:76-91`)                                                                                                                                                                                                                                                                                  | bucket **theo tài khoản** `ai:<bucket>:<appUserId>`                                                                                                                                           |
| Kiểm đầu ra v1      | gập NFKC/bỏ dấu (`queue-summary-output.policy.ts:207-233`), từ quyết định (`:104-118`), câu khẳng định (`:151-173`), URL (`:178`)                                                                                                                                                                                                                                                                                                                                                                                | hậu kiểm H1–H7 (tái dùng, dời file)                                                                                                                                                           |
| Công tắc            | `AI_ENABLED`, `AI_ACCESS_REQUEST_SUMMARY_ENABLED`, `AI_PROVIDER_MODE` (`operating-parameters/parameter-definitions.policy.ts:438-470`)                                                                                                                                                                                                                                                                                                                                                                           | ba công tắc nhóm vai; gỡ công tắc tóm tắt                                                                                                                                                     |
| Căn cứ cùng nhóm    | `SimilarSeatsService` chỉ người giữ bước nhu cầu (`requests/need-decision/similar-seats.service.ts:39-99`, guard `:84`); `findSimilarIds` **một gói**, `LIMIT` (gọi với 500), loại nhóm _Khác_ (`catalog/plan/plan.repo.ts:315-329`, `:324`); `pageHeldOfPlans` **một người**, chỉ `kind: 'PERSONAL'` (`licensing/assignment/assignment.repo.ts:378-393`)                                                                                                                                                        | đọc **theo lô** nhiều Request/người (method mới ở facade sẵn có; `catalog/public`, `licensing/public` đã 25 file)                                                                             |
| Checklist           | chấm theo phiên bản hiện hành (`policies/checklist/checklist-judge.service.ts:35-66`); `SYSTEM_GUARDS` (`checklist/system-guards.policy.ts:21-75`); kiểu câu `SYSTEM`/`PERSON` (`policies/library/library.json.ts:8`); chữ câu sửa tự do (`library/library-content.policy.ts:14-18`); `decision_checklists.answers` JSON (`prisma/models/policies.prisma:64-85`)                                                                                                                                                 | `1.2-08`/`1.7-08` **chưa có** (`policies/initial/pol-mf1.types.ts:41-80,113-151`); chấm _Đạt/Không đạt_, xác nhận lần hai, cờ                                                                 |
| Route quyết 1.2/1.7 | lẻ `need-decision.service.ts:57-89`, `spend-decision.service.ts:55-80`; phiếu `ticket-need-decision.service.ts:41-100` (ánh xạ lỗi `:91-100`), `ticket-spend-decision.service.ts:40`; lô `spend-batch-decision.service.ts:55-103` (`spendItemOutcome` `:92-95`, `spend-item-outcome.policy.ts:46-60`); thân `access-request/access-request.dto.ts:49`, `request-ticket/request-ticket.dto.ts:106`, `spend-approval-view/spend-approval.dto.ts:23,51`; lô ≤ `BATCH_MAX = 50` (`spend/spend-submission.dto.ts:13`) | chế độ chấm trong `decide`, `confirmations?`, `mismatches?`                                                                                                                                   |
| Giữ cam kết         | `holdForRequest` gọi ở `spend-effects.service.ts:81`, từ recorder **trước** `checklists.record` (`spend-approval/spend-decision-recorder.service.ts:70`)                                                                                                                                                                                                                                                                                                                                                         | truyền cờ trong bộ nhớ (B5)                                                                                                                                                                   |
| Hóa đơn mua hàng    | `purchase_invoices` có số IT nhập + `expectedQuantity`, `expectedUnitPriceOriginal*` (`prisma/models/requests.prisma:1264-1323`, `:1300-1305`), `matchResult`, `flags` (`requests/purchase-invoice/purchase-invoice.dto.ts:15-16`); tệp `PURCHASE_DOCUMENT` (`catalog/contract/contract.policy.ts:55`), trần 10 MB (`contract.http-errors.ts:123-124`)                                                                                                                                                           | F5, F4. `requests/purchase-invoice/` đã **25 file** (`module-structure.md:61`)                                                                                                                |
| Tầng module         | `ai-assist` tầng 6, `optimization` tầng 7 (`scripts/arch/tiers.cjs:9,11`)                                                                                                                                                                                                                                                                                                                                                                                                                                        | chuyển tầng (Tự chốt T10)                                                                                                                                                                     |

### 3.2. Repo AI (`AI-module-SEP` `94d0110`)

| Mảng     | Đã có (file:line)                                                                                                                                                                                                                                                    | Còn thiếu                                                                           |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Contract | pydantic v1 chép zod, `extra="forbid"` (`AI:src/ai_service/contract.py:1-127`), version `"1"` (`:16`)                                                                                                                                                                | `contract_v2.py`, bộ vàng                                                           |
| Front    | `/healthz` không đánh thức GPU, `/v1/warmup`, `POST /v1/summaries/access-request-queue`; token trước thân; thân ≤ 256 KiB (`AI:src/ai_service/app.py:29-30,76-117`)                                                                                                  | `/v2/*` (thân lớn hơn cho PDF)                                                      |
| Lỗi      | phong bì `{error:{code,message}}` (`AI:src/ai_service/errors.py`)                                                                                                                                                                                                    | `DOCUMENT_UNREADABLE`                                                               |
| Schema   | dựng theo lần gọi, mảng `minItems/maxItems` (`AI:src/ai_service/schema.py:7-34`)                                                                                                                                                                                     | schema v2 thuộc tính có tên                                                         |
| Runner   | `StubRunner` (tóm tắt) + `ModalRunner.generate` dùng chung (`AI:src/ai_service/runner.py:31-105`)                                                                                                                                                                    | stub v2                                                                             |
| Modal    | `--parallel 1`, `--reasoning off` (`AI:modal_app.py:129-146`), `max_containers=1`, `scaledown_window=60` (`:215-224`), GPU L4→A10G→L40S (`:213`), `AI_DEMO_WARM` (`:101-102`), `AI_DEPLOY_GPU=0` (`:105`); ảnh **thẻ trôi** (`:49`); một app + một Secret (`:23,40`) | ghim digest; app **dev**/**demo**; `pypdf` (chưa có trong `AI:pyproject.toml:5-11`) |
| Test     | pytest với stub (`AI:tests/*`), eval 60 ca tóm tắt (`AI:eval/`)                                                                                                                                                                                                      | test v2 + smoke Modal                                                               |
| Git      | `core.autocrlf=true` ở cả hai repo; BE `.gitattributes` chỉ ghim `openapi.json` (`.gitattributes:1-2`); repo AI không có `.gitattributes`                                                                                                                            | `-text` cho bộ vàng (BL-3)                                                          |

---

## 4. Từ vựng

| Từ            | Nghĩa                                                                   |
| ------------- | ----------------------------------------------------------------------- |
| _Căn cứ_      | sự kiện BE tính, mã ổn định (`SAME_GROUP_HELD`…), nguồn, thời điểm      |
| _Phát hiện_   | luật trên căn cứ ⟹ mã + mức (`DUP_HELD`…)                               |
| _Mức_         | `NO_ISSUE_FOUND` < `CONSIDER` < `ASK_MORE`                              |
| _Mức tạm_     | `provisional=true`: chưa có kết quả model hợp lệ                        |
| _Cặp_         | (Request, câu) — đơn vị chấm và xác nhận (`QĐ-116a`)                    |
| _Chế độ chấm_ | `ENFORCE` (route lẻ) · `COLLECT` (trong vòng mục của phiếu/lô) · `SKIP` |
| _Dấu vân tay_ | băm ngữ cảnh model (§6.4.2)                                             |
| _Vàng_        | file JSON ví dụ contract dùng chung hai repo                            |

---

## 5. Phần A — Contract BE ↔ AI v2

### 5.0. Phương án

| Phương án                                                         | Được                               | Mất                          | Chọn |
| ----------------------------------------------------------------- | ---------------------------------- | ---------------------------- | ---- |
| **A.** Hai endpoint `/v2/…`; v1 giữ tới khi BE gỡ tóm tắt rồi xóa | hai repo deploy lệch nhau vẫn chạy | AI giữ hai bản một thời gian | ✅   |
| B. Sửa tại chỗ `contractVersion="1"`                              | ít file                            | phải deploy cùng lúc         | ✗    |
| C. Một endpoint `/v2/run` có `feature`                            | một route                          | schema hợp khó ép grammar    | ✗    |

### 5.1. Chung

- **Vận chuyển:** `POST`, JSON, `Authorization: Bearer <AI_SERVICE_TOKEN>`, `X-Request-Id: <invocationId>`; token kiểm **trước** khi đọc thân (giữ `AI:app.py:92-94`).
- **Thân:** `{ contractVersion: "2", invocationId: uuid, locale: "vi" | "en", … }`; mọi object **strict** (zod `z.strictObject`, pydantic `extra="forbid"`);
  độ dài theo **code point**.
- **Trả lời 200:** `{ contractVersion: "2", invocationId, modelId, modelRevision, promptVersion, schemaVersion, promptText, rawResponse, parseStatus: OK |
INVALID_JSON | SCHEMA_MISMATCH, parsed | null, usage: { promptTokens, completionTokens }, latencyMs }`; `parsed != null` ⟺ `OK` (như `ai-service.types.ts:106-108`);
  `modelId = "stub"` ⟹ BE coi là không có model (`ai-service-client.service.ts:176-177`).
- **Lỗi** `{ error: { code, message } }`:

| HTTP | `code`                                  | BE làm                                                                                        |
| ---- | --------------------------------------- | --------------------------------------------------------------------------------------------- |
| 400  | `CONTEXT_INVALID`                       | `FAILED` `AI.INTERNAL_ERROR` (BE dựng ngữ cảnh sai — lỗi lập trình, log ERROR), không thử lại |
| 401  | `UNAUTHORIZED`                          | `FAILED` `AI.PROVIDER_UNAVAILABLE`, không thử lại                                             |
| 409  | `CONTRACT_VERSION_MISMATCH`             | như 401                                                                                       |
| 413  | `CONTEXT_TOO_LARGE`                     | như 400                                                                                       |
| 422  | `DOCUMENT_UNREADABLE` (**mới**, chỉ F4) | đọc hóa đơn `NOT_READABLE`                                                                    |
| 429  | `BUSY`                                  | thử lại 1 lần sau 2 s (trong client)                                                          |
| 500  | `MODEL_ERROR`                           | như 429                                                                                       |
| 503  | `MODEL_LOADING`                         | như 429                                                                                       |
| 504  | `MODEL_TIMEOUT`                         | `FAILED` `AI.PROVIDER_TIMEOUT`                                                                |

- **Thời gian:** hạn dịch vụ `AI_REQUEST_DEADLINE_S=105` < hạn client `AI_SERVICE_TIMEOUT_MS=120000` (gồm lần thử lại) < kẹt `150 s`. Khởi động lạnh GPU ~110 s ⟹ lần
  đầu có thể `AI.PROVIDER_TIMEOUT` ⟹ việc được **thử lại một lần** (§6.4.2).
- **Không** gửi: ID thật, tên người, email, số tiền, ngân sách, phòng. Ngoại lệ có nguồn: **lý do người xin gửi nguyên văn** (≤ 1000; `QĐ-115af` cho model đọc phần
  chữ tự do, `QĐ-102c` cho đưa phần người duyệt đã được xem) và **toàn bộ tệp PDF hóa đơn** (số tiền, tên bên bán, số hóa đơn; `QĐ-115ai` cho rút chữ ở dịch vụ AI,
  `QĐ-102b` model tự vận hành, `QĐ-102c` chỉ dữ liệu giả lập).

### 5.2. `POST /v2/analyses/access-request`

**Vào** (`context`):

| Trường            | Kiểu                                                                                                                                                         | Giới hạn            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------- |
| `requests[]`      | `{ ref: /^R\d{3}$/, softwareName ≤200, planName ≤200, termLabel ≤60 \| null, reason ≤1000, replyNote ≤1000 \| null }`                                        | 1–6, `ref` duy nhất |
| `facts[]`         | `{ id: /^F\d{2}$/, code: SAME_GROUP_HELD \| DEPT_HAS_EQUIVALENT \| EQUIVALENT_ASSESSED \| TERM, requestRef, label ≤500 }`                                    | 0–24                |
| `relationTasks[]` | `{ key: /^R\d{3}_F\d{2}$/, requestRef, factId }`                                                                                                             | 0–12                |
| `pairTasks[]`     | `{ ref: /^P\d{2}$/, a, b }`, `a ≠ b`                                                                                                                         | 0–6                 |
| `questionSlots[]` | `{ slot: /^Q\d{2}$/, findingCode: DUP_HELD \| DUP_HELD_UNUSED \| DUP_OPEN \| DEPT_HAS_EQUIVALENT \| REASON_NO_TASK \| REASON_CONTRADICTS_DATA, requestRef }` | 0–8                 |

Tham chiếu phải trỏ tới phần tử có trong thân (sai ⟹ 400). `label` do BE viết bằng câu mẫu (kể cả `EQUIVALENT_ASSESSED`: câu mẫu + tên gói tương đương
lấy từ catalog). **Độ dài:** `softwareName`/`planName` theo trần catalog 200 (`catalog/plan/plan.policy.ts:30`, `catalog/catalog-entry/application.policy.ts:13`);
`reason` theo `REASON_MAX_LENGTH = 1000` (`access-request/access-request.dto.ts:16`); `replyNote` = **ghi chú trả lời mới nhất** sau _Trả về_ (`QĐ-114q`, SPEC đợt 4
§7.9–7.13; lưu ở `request-intake/request-resubmission.service.ts:45-59`), `null` khi chưa có. BE dựng ngữ cảnh **cắt theo code point** (không cắt giữa cặp
surrogate) và thêm `…` khi vượt trần; zod đếm bằng `refine([...value].length ≤ n)` (khuôn `ai-service.types.ts:47-48`), pydantic `len(str)`.

**Ra** (`parsed`) — **record** khóa theo mẫu, đủ khóa đúng tập việc BE giao (dịch vụ ép bằng JSON Schema dựng theo lần gọi, thuộc tính có tên; BE kiểm lại H1):

| Trường      | Khóa (zod `z.record(z.string().regex(P), V)` · pydantic `dict[Annotated[str, StringConstraints(pattern=P)], V]`) | Giá trị `V`                                                                            |
| ----------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `readings`  | `^R\d{3}$`                                                                                                       | `{ purpose: STATES_TASK \| NO_TASK, quote: string 1..200 \| null }`                    |
| `relations` | `^R\d{3}_F\d{2}$`                                                                                                | `{ relation: CONTRADICTS \| CONSISTENT \| SILENT, quote: string 1..200 \| null }`      |
| `pairs`     | `^P\d{2}$`                                                                                                       | `{ relation: DISTINCT \| SAME \| ONE_MISSING, quoteA, quoteB: string 1..200 \| null }` |
| `questions` | `^Q\d{2}$`                                                                                                       | `string 1..200`                                                                        |

Schema ép model chỉ dùng `enum`, `const`, `maxLength`, `required`, `additionalProperties:false` (W4c §4). `schemaVersion = "ara-schema-v1"`, `promptVersion` do repo AI đặt.

### 5.3. `POST /v2/extractions/invoice`

**Vào:** `{ contractVersion, invocationId, locale, document: { mediaType: "application/pdf", contentBase64 } }`; tệp giải mã ≤ **5 MiB** (thân ≤ 7 MiB). BE **không
gửi** tệp > 5 MiB: trả `INVOICE_READING.FILE_TOO_LARGE` 422 trước khi gọi (tệp hệ thống nhận tới 10 MB). Dịch vụ rút chữ bằng `pypdf` (`QĐ-115ai`): ≤ **3 trang**, chữ
≤ **12 000** ký tự (cắt, `textTruncated=true`); không phải PDF / mã hóa / không lớp chữ / > 3 trang ⟹ 422 `DOCUMENT_UNREADABLE`, không gọi model.

**Ra** (`parsed`), `Span = { text: string 1..200 } | null`:

```json
{
  "sourceText": "…≤ 12000…",
  "textTruncated": false,
  "pageCount": 1,
  "header": {
    "vendorInvoiceNumber": { "text": "INV-0042" },
    "issuedOn": { "text": "03/04/2026" },
    "sellerName": { "text": "Canva Pty Ltd" },
    "currency": { "text": "USD" },
    "subtotal": { "text": "120.00" },
    "taxTotal": null,
    "total": { "text": "120.00" }
  },
  "lines": [
    {
      "description": { "text": "Canva Pro" },
      "quantity": { "text": "10" },
      "unitPrice": { "text": "12.00" },
      "period": { "text": "Apr 2026" },
      "amount": { "text": "120.00" }
    }
  ]
}
```

`lines` 0–10. Model chỉ trả span. **Ranh giới tin cậy:** `sourceText` là dữ liệu **không tin** (từ tệp người dùng + dịch vụ ngoài tiến trình): BE chỉ dùng để
kiểm span là chuỗi con, không hiển thị như HTML, không ghi ngoài `ai_invocation_contents`; giá trị số/ngày BE tự chuyển từ span đã kiểm. `schemaVersion =
"inv-schema-v1"`.

### 5.4. Giả lập (BE, `QĐ-102f`)

Cùng shape, `modelId = "simulated"`, `promptText = "[SIMULATED] Không gọi model."` (`ai-service-simulated.policy.ts:26`), không gọi mạng. Phân tích: lý do < ngưỡng
(§6.3.3) ⟹ `NO_TASK`, ngược lại `STATES_TASK` + `quote` = 60 ký tự đầu; `relations` = `SILENT`, trừ lý do chứa tên phần mềm đang giữ ⟹ `CONSISTENT` + quote là tên đó;
`pairs` = `SAME` nếu hai lý do bằng nhau sau chuẩn hóa, ngược lại `DISTINCT`; `questions` = câu hỏi mẫu. Đọc hóa đơn ⟹ mọi trường `null`, `lines=[]`, `sourceText=""`.

### 5.5. Ánh xạ trạng thái lần gọi (BE)

| Kết cục                                     | `ai_invocations.status`            | `errorCode`                | Thử lại việc (§6.4.2) |
| ------------------------------------------- | ---------------------------------- | -------------------------- | --------------------- |
| 200 + `OK` + qua H1                         | `COMPLETED`                        | —                          | —                     |
| 200 + không `OK` hoặc hỏng H1               | `NO_VALID_OUTPUT`                  | `AI.OUTPUT_INVALID`        | không                 |
| 400 / 413                                   | `FAILED`                           | `AI.INTERNAL_ERROR`        | không                 |
| 401 / 409                                   | `FAILED`                           | `AI.PROVIDER_UNAVAILABLE`  | không                 |
| 429 / 500 / 503 sau thử lại client, lỗi nối | `FAILED`                           | `AI.PROVIDER_UNAVAILABLE`  | **có**, một lần       |
| 422 `DOCUMENT_UNREADABLE`                   | `COMPLETED`                        | — (kết quả `NOT_READABLE`) | —                     |
| 504 / hết hạn / kẹt 150 s                   | `FAILED`                           | `AI.PROVIDER_TIMEOUT`      | **có**, một lần       |
| `PENDING` quá 15 phút (không vòng nào chạy) | (dòng `request_analyses`) `FAILED` | `AI.QUEUE_EXPIRED`         | **có**, một lần       |

### 5.6. File hai phía và bộ vàng

| Phía          | File                                                                                                                                                                                                                                                                                                                                                |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BE zod        | `src/modules/ai-assist/ai-service/ai-contract-v2.types.ts` (mới)                                                                                                                                                                                                                                                                                    |
| AI pydantic   | `AI:src/ai_service/contract_v2.py` (mới)                                                                                                                                                                                                                                                                                                            |
| Bộ vàng       | `docs/reviews/redesign-w5-ai-2026-11-29/contract-v2/` (BE): `analysis.request.json`, `analysis.response.ok.json`, `analysis.response.invalid-json.json`, `analysis.request.non-bmp.json` (lý do có emoji/ký tự ngoài BMP đúng trần theo code point), `invoice.request.json`, `invoice.response.ok.json`, `error.<CODE>.json` × 9, `MANIFEST.sha256` |
| Bản chép      | BE `test/fixtures/ai-contract-v2/` · AI `AI:tests/fixtures/contract_v2/` — chép nguyên byte                                                                                                                                                                                                                                                         |
| Kết thúc dòng | `.gitattributes` **cả hai repo**: `docs/reviews/redesign-w5-ai-2026-11-29/contract-v2/** -text`, `test/fixtures/ai-contract-v2/** -text` (BE); `tests/fixtures/contract_v2/** -text` (AI) — `core.autocrlf=true` đổi byte, sha256 lệch                                                                                                              |
| Định dạng     | `.prettierignore` (BE) thêm `docs/reviews/redesign-w5-ai-2026-11-29/contract-v2/` và `test/fixtures/ai-contract-v2/` — `prettier --write` sẽ đổi byte, `--check` sẽ đỏ; repo AI không chạy prettier (ruff không đụng `.json`). `.gitattributes` repo AI do **C0** tạo, AI-2 không sửa                                                               |

Test: (1) parse mọi file vàng ⟹ đúng loại; (2) sha256 = manifest; (3) BE client nhận byte `analysis.response.ok.json` qua `fetch` giả ⟹ object đúng (ca
**contract-shape**). `invoice.response.ok.json` chỉ kiểm **shape** (không khẳng định giá trị span đúng với PDF). Đổi contract ⟹ sửa bộ vàng ở BE, tăng
`schemaVersion`, chép sang repo AI cùng ngày.

---

## 6. Phần B — BE

### 6.1. Kiến trúc và vị trí code

**Phương án:** (A) thẻ ở `ai-assist`, luật đối chiếu câu ở `requests`/`policies` ✅ — `requests` (tầng 5) không đọc `ai-assist`, nên thứ route quyết định cần phải ở
`requests`/`policies`; (B) toàn bộ ở `requests` ✗ — cần `optimization` (tầng 7); (C) nhúng mức vào DTO hàng đợi của `requests` ✗.

| Phần                                                               | Chỗ                                                                                                                                    |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Đăng ký câu đối chiếu → khóa luật; khóa chữ câu                    | `policies/checklist/cross-check-items.policy.ts`; `policies/library/library-content.policy.ts` (W5A-5)                                 |
| Luật `SAME_GROUP_HELD`, chấm cặp, chế độ chấm                      | `requests/policy-cross-check/`                                                                                                         |
| Đọc theo lô cho luật                                               | method mới trong `catalog/public/catalog.api.ts`, `licensing/public/licensing.api.ts` (thư mục `public/` đã 25 file — không thêm file) |
| Facade căn cứ + bước mở có phân trang cho `ai-assist`              | `requests/public/requests-decision-facts.api.ts` (mới; thay `requests-ai-source.api.ts` bị gỡ ở T6)                                    |
| Thẻ: căn cứ, phát hiện, mức, câu mẫu, route                        | `ai-assist/decision-analysis/`                                                                                                         |
| Phần model                                                         | `ai-assist/decision-analysis-model/`                                                                                                   |
| Lần gọi: audit `AI_INVOCATION.*`, kẹt, chế độ nguồn, schema đọc v1 | `ai-assist/invocation/` (dời từ `queue-summary/` ở T4)                                                                                 |
| F5 · F4 · client v2                                                | `ai-assist/invoice-reconciliation/` · `ai-assist/invoice-reading/` · `ai-assist/ai-service/`                                           |
| Rate-limit theo tài khoản                                          | `src/infrastructure/security/account-rate-limit.ts`                                                                                    |

`ai-assist` chuyển lên tầng sau `optimization` để đọc căn cứ ghost seat (Tự chốt T10).

### 6.2. Đối chiếu chính sách và xác nhận lần hai (`QĐ-116a`, `QĐ-115aj`, `QĐ-117d`)

1. **Câu mới** `1.2-08`, `1.7-08` vào `pol-mf1.types.ts` (chữ đúng Bộ chính sách dòng 102, 128), `check: 'PERSON'`; `CROSS_CHECK_ITEMS = { '1.2-08':
'SAME_GROUP_HELD', '1.7-08': 'SAME_GROUP_HELD' }`. Chỉ chấm khi câu **có trong phiên bản đang áp** — tính năng nằm im tới đó (Tự chốt T24). **Thư viện
   (W5A-5):** mỗi khi mã câu đối chiếu **có mặt** trong phiên bản mới — kể cả lần đầu thêm, hoặc bỏ rồi thêm lại — chữ câu phải **đúng chữ chuẩn** của Bộ chính sách
   và `check: 'PERSON'`, khác ⟹ từ chối; bỏ câu vẫn được. Luật đặt cạnh kiểm `STEP_SET_FIXED`/`SYSTEM_ITEM_UNKNOWN` (`library-content.policy.ts:22-33`); hiện chữ câu
   sửa tự do ("Words are free" — `:13-18`).
2. **Luật `SAME_GROUP_HELD`** (Bộ chính sách dòng 143: "quyền hiệu lực với **ứng dụng** cùng `functional_group_id` với gói đang xin, nhóm đó không phải _Khác_"):
   người được xét — **người thụ hưởng** (`beneficiaryEmployeeIds[0]`; Request nhóm: người của dòng; `QĐ-116a`) — **đang giữ** một gói (khác gói đang xin) mà ứng dụng của nó cùng nhóm ⟹ `FAIL`; không ⟹ `PASS`; `planId = null` ⟹ `PASS` + `DATA_MISSING`.
   - **Đang giữ** (**W5A-8**, `QĐ-116p`, nguồn "Assignment hiệu lực"): quyền `PERSONAL` hiệu lực **và** phần mềm **gắn máy** trên máy công ty người đó đang giữ.
   - **Gói khác của cùng ứng dụng** có tính (**W5A-7**; `similar-seats` loại cùng ứng dụng — `plan.repo.ts:322`, luật này không loại).
   - Đọc **theo lô**, chỉ qua facade: `CatalogApi.similarPlanIdsOf(planIds, { includeSameApplication: true })` (một truy vấn, trần **500 mỗi gói** như
     `SIMILAR_PLANS_LIMIT` — `similar-seats.service.ts:16`; chạm trần ⟹ cặp **không chấm**, `DATA_MISSING`, không bao giờ `PASS` sai);
     `LicensingApi.personalHoldingsIn(pairs: { key; employeeId; planIds }[], day)` (một truy vấn, `kind: 'PERSONAL'` như `assignment.repo.ts:378-393`);
     `DevicesApi.devicesHeldBy(employeeIds, day)` (**mới** trên facade sẵn có `devices/public/devices.api.ts`, cạnh `holderRegistrationIds` `:105`) và
     `LicensingDeviceActivationApi.openPlansOfDevices(deviceIds)` (**mới**, bản lô của `openOfDevice` — `licensing/public/licensing-device-activation.api.ts:62`).
     Kết quả **khóa theo `key`** = `requestId` hoặc `requestId:lineEmployeeId` (Request nhóm). `requests` đọc `devices` cần cạnh cùng tầng `requests → devices` ở
     `SAME_TIER` (`scripts/arch/tiers.cjs:16-21`; hiện không có cạnh nào giữa hai module — `docs/generated/module-graph.md`) — **gói B2** tự thêm (cùng `docs/rules/module-structure.md`, ghi chú
     ADR-0019, `pnpm arch:graph`), để `arch:check` của B2 xanh trước Cổng 1. `DevicesApi.devicesHeldBy` dùng `RegistryRepo` đã tiêm sẵn (`devices.api.ts:34-43`), không thêm
     phụ thuộc.
   - Request nhóm đi qua luật theo từng người của dòng (**W5A-1**, §6.2.2).
3. **Chế độ chấm** — `NeedDecisionService.decide`, `SpendDecisionService.decide` (lẻ, phiếu, lô) nhận tham số **bắt buộc** `crossCheck: { mode: 'ENFORCE' |
'COLLECT' | 'SKIP'; confirmations }` (không mặc định — LUẬT 19):
   - `ENFORCE` (route lẻ): còn cặp lệch chưa xác nhận ⟹ `PolicyCrossCheckUnconfirmedError` ⟹ 422, tx rollback.
   - `COLLECT` (vòng mục của phiếu/lô): ném cùng lỗi; dịch vụ phiếu/lô bắt ⟹ mục `SKIPPED CROSS_CHECK_UNCONFIRMED` + `mismatches`. Ánh xạ lỗi **cùng gói**:
     `ticket-need-decision.service.ts:91-100`, `spend-item-outcome.policy.ts:46-60` (dùng ở `spend-batch-decision.service.ts:92-95` và phiếu chi).
   - `SKIP`: lô _Trả về_ cả lô; mọi quyết định không phải `APPROVE` (**W5A-2**). Route Request nhóm không gọi `decide` (`need-decision.service.ts:98`; lô gặp nhóm ⟹
     `SKIPPED GROUP_NEEDS_LINES` — `spend-batch-decision.service.ts:101-104`) ⟹ nhóm chấm ở route dòng (§6.2.2).
   - Chấm trong tx của **từng** Request, sau khóa Request, sau chấm checklist; chỉ đọc, không thêm tầng khóa.
4. **Kích hoạt:** cặp `systemResult = FAIL` ∧ câu trả lời `YES` ∧ quyết định `APPROVE` (**W5A-2 — sửa `QĐ-115aj`**: chỉ khi duyệt; _Trả về_ là hỏi lại theo `QĐ-116f`,
   _Từ chối_ không đưa tiền ra).
5. **Kết quả chấm và khóa xác nhận** mang `lineEmployeeId?`: `CrossCheckResult = { requestId, lineEmployeeId: string | null, questionCode, systemResult: 'PASS' |
'FAIL' | 'NOT_CHECKED', factCode, heldPlanName?, groupName? }`; khóa xác nhận `(requestId, lineEmployeeId ?? '', questionCode)` (khớp `subjects[].lineEmployeeId`
   — `group-need-decision.service.ts:143-148`).
6. **Thân (thêm, không bắt buộc)** — đúng tên SPEC đợt 4 §7.13: `confirmations?: [{ requestId: uuid, questionCode: string ≤30, note?: string 1..500 }]`, trần = số
   Request × số câu đối chiếu của bước (hiện 1): lẻ ≤ 1, phiếu ≤ 6 (`QĐ-116e`), lô ≤ `BATCH_MAX = 50` (`spend-submission.dto.ts:13`). Xác nhận cho cặp **không còn
   lệch** ⟹ bỏ qua (T3).
7. **Route lẻ:** 422 `POLICY.CROSS_CHECK_UNCONFIRMED`, `details: { mismatches: [{ requestId, questionCode, factCode: "SAME_GROUP_HELD", heldPlanName, groupName }] }`,
   không ghi gì. Thứ tự lỗi: Zod → quyền/bước → `POLICY.*` checklist hiện có → cặp lệch.
8. **Route nhiều mục** (phiếu need/spend, lô): mỗi phần tử `results[]` thêm `mismatches?: [{ questionCode, factCode, heldPlanName, groupName }]` (SPEC đợt 4 §7.13; 3
   mục `NESTED_ARRAYS`, T21); `reason` mới `CROSS_CHECK_UNCONFIRMED`, `CROSS_CHECK_PENDING`.
   - **Chỉ chấm mục đã qua guard** của chính route: thuộc phiếu/lô, người gọi xem được và giữ bước, không phải Request nhóm (thứ tự hiện có, lọc
     **trước** khi chấm theo từng nguồn: lô — `heldBy(batchId, actor)` `spend-batch-decision.service.ts:51`, thuộc lô `:54`, Request nhóm ⟹ `GROUP_NEEDS_LINES`
     `:101-104`, bước không mở ⟹ `STEP_NOT_PENDING`/`NO_OPEN_STEP` `:84-100`; phiếu — thuộc phiếu + xem được `ticket-need-decision.service.ts:56-62`, giữ bước `:71-82`). Mục bị guard chặn giữ **lý do cũ** (`NOT_IN_TICKET`, `NOT_THE_ASSIGNEE`,
     `GROUP_NEEDS_LINES`…) — ưu tiên hơn `CROSS_CHECK_PENDING` — và **không** có `mismatches` (không lộ `heldPlanName`/`groupName` cho mục người gọi không giữ).
   - Một lần gọi có mục lệch chưa xác nhận (Tự chốt T19, chữ `QĐ-115aj` "lần đầu BE không lưu"): chấm trước mọi mục đã qua guard (đọc, không khóa) ⟹ **không ghi mục
     nào**; mục lệch `SKIPPED CROSS_CHECK_UNCONFIRMED` + `mismatches`, mục đã qua guard khác `SKIPPED CROSS_CHECK_PENDING`. Không lệch ⟹ vòng mục như cũ với `COLLECT`
     (dữ liệu đổi giữa lần chấm trước và tx mục ⟹ chỉ mục đó `SKIPPED CROSS_CHECK_UNCONFIRMED`).
9. **Lưu và audit — chỉ khi quyết định ghi thành công với kết quả `DECIDED` + `APPROVED`** (tx commit; ca kiểm lại ngân sách trả về
   `RECHECKED_RETURNED_TO_*` — `spend-item-outcome.policy.ts:53-55` — **không** ghi audit, không cờ): `decision_checklists.answers[]` thêm `systemResult?`, `confirmedNote?` (codec `policies`, không
   migration; bản ghi cũ đọc được); Request có cặp lệch đã xác nhận ⟹ **một** audit `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN` `{ stepCode, questionCodes[], decision,
notes[], employeeIds?[], analysisId? }` cùng tx; lỗi/rollback ⟹ không audit, không cờ. Super Admin lọc Audit Trail (`QĐ-118b`).
10. **Mã bản phân tích:** thân **7 route** quyết thêm `analysisId?: uuid`, ghi vào audit quyết định của bước (W4c §9 dòng 369; T20); `requests` không kiểm tồn tại.
11. **Finance** (`QĐ-116aa`; T11) — `budget_commitments.flags text[]` (gói B5):
    - Cờ đi **trong bộ nhớ** `decide` → recorder (`spend-decision-recorder.service.ts:70`) → `effects.hold(…, flags?)` → `holdForRequest` (`spend-effects.service.ts:81`),
      vì cam kết giữ **trước** `checklists.record`. `flags` tùy chọn ở `effects.hold`; `group-line-decisions/group-spend-hold.service.ts:41` (nhóm) **mang** cờ khi có
      người được duyệt ở 1.7 đã xác nhận cặp lệch (ở 1.7 hoặc 1.2 trước đó).
    - Cờ của bước 1.2 trước đó: `PolicyChecklistApi.hasConfirmedCrossCheck(requestId, { lineEmployeeIds? })` đọc **lần 1.2 `APPROVE` mới nhất** của Request (nhóm: chỉ
      người được duyệt ở 1.7).
    - Cam kết đầu năm `holdYearStart` (`budgets/budget/commitment.repo.ts:234-253`) mang cờ qua `hasConfirmedCrossCheck` của Request.
    - Tiền năm nay = 0 ⟹ không có cam kết (`spend-effects.service.ts:63-75`) ⟹ cờ **chỉ** ở audit `CROSS_CHECK_OVERRIDDEN`, ghi rõ trong mô tả API.
    - `budgetCommitmentList` (`@RequireRoles('FINANCE', 'MANAGER')` — `budgets/commitment/budget-commitments.controller.ts:53`) trả `flags[]` **chỉ cho FINANCE**;
      MANAGER nhận `flags: []` (shape không đổi theo vai).
12. **Mobile** (`QĐ-116ab`): cùng route lẻ; BE không chặn theo kênh.

#### 6.2.2. Request nhóm (W5A-1)

- **Đơn vị:** cặp (Request, **người của dòng**, câu) — `subjects[].lineEmployeeId` sẵn có ở `decision_checklists` (`group-need-decision.service.ts:137-148`).
- **Chỗ chấm:** `GroupNeedDecisionService.answer` (`group-line-decisions/group-need-decision.service.ts:127-137`, bước `1.2`) và `GroupSpendChecklist.judge`
  (`group-line-decisions/group-spend-checklist.service.ts:37-52`, bước `1.7`): sau `checklists.judge`, với **mỗi dòng có `decision = APPROVE`** gọi
  `PolicyCrossCheckService.check` với `key = requestId:employeeId`; dòng `REJECT`/`RETURN` không chấm (W5A-2).
- **Một lần gọi là một tx** (cả nhóm): còn dòng lệch chưa xác nhận ⟹ 422 `POLICY.CROSS_CHECK_UNCONFIRMED`, `details.mismatches[{ requestId, employeeId,
questionCode, factCode, heldPlanName, groupName }]`, **không ghi gì** (như route lẻ — đúng chữ "lần đầu BE không lưu").
- **Thân** `lineNeedDecisionBodySchema`, `lineSpendDecisionBodySchema` (`group-request/group-decision.dto.ts:33-70`) thêm `confirmations?: [{ employeeId: uuid,
questionCode, note? }]` ≤ `GROUP_HEAD_MAX = 100` (`group-request/group-request.policy.ts:15`) và `analysisId?`. Xác nhận cho người không ở dòng `APPROVE` hoặc cặp
  không còn lệch ⟹ bỏ qua (T3).
- **Thẻ nhóm ở bước 1.7** chỉ gồm người **đã được xác nhận nhu cầu** (dòng chờ duyệt chi).
- **Lưu:** `answers[].systemResult/confirmedNote` theo từng `lineEmployeeId`; một audit `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN` cho Request, payload thêm
  `employeeIds[]`; cờ Finance (`flags`) qua `group-spend-hold.service.ts:41` khi có người được duyệt đã xác nhận (gói B5).
- **Route** `accessRequestLineNeedDecide` (POST `/access-requests/{id}/line-need-decisions`), `spendApprovalLineDecide` (POST
  `/access-requests/{id}/line-spend-decisions`) — trả lời 200 giữ nguyên shape (`group-lines.controller.ts:124-135`, `:185-194`).

#### 6.2.1. Tác động FE/mobile (7 route)

| Route                                                                   | Thân                                                                           | Lỗi / kết quả mới                                                                                 |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `accessRequestNeedDecide` (POST `/access-requests/{id}/need-decision`)  | `confirmations?` (≤ 1), `analysisId?`                                          | 422 `POLICY.CROSS_CHECK_UNCONFIRMED` `details.mismatches[]`                                       |
| `spendApprovalDecide` (POST `/access-requests/{id}/spend-approval`)     | như trên                                                                       | như trên                                                                                          |
| `requestTicketNeedDecide`                                               | `confirmations?` (≤ 6), `analysisId?`                                          | `results[].reason` thêm `CROSS_CHECK_UNCONFIRMED`, `CROSS_CHECK_PENDING`; `results[].mismatches?` |
| `requestTicketSpendDecide`                                              | như trên                                                                       | như trên                                                                                          |
| `spendBatchDecide` (POST `/spend-batches/{id}/decisions`)               | `confirmations?` (≤ 50), `analysisId?`                                         | như trên; `RETURN` không chấm                                                                     |
| `accessRequestLineNeedDecide`, `spendApprovalLineDecide` (Request nhóm) | `confirmations?: [{ employeeId, questionCode, note? }]` (≤ 100), `analysisId?` | 422 `POLICY.CROSS_CHECK_UNCONFIRMED` `details.mismatches[]` có `employeeId`                       |

FE: hiện cặp lệch kèm căn cứ, ô ghi chú tùy chọn, gửi lại cùng thân + `confirmations`. Mobile: danh sách chữ + nút xác nhận (route lẻ). Không có câu `1.2-08`/`1.7-08`
trong phiên bản đang áp ⟹ không lỗi mới nào xuất hiện.

### 6.3. Thẻ đánh giá bằng luật (`QĐ-115af`, `QĐ-115ag`)

#### 6.3.1. Căn cứ và vai được thấy (W4c §1.1)

Vai theo **bước mở người gọi giữ**: `NEED` (trưởng phòng), `SPEND`, `SPEND_ONE_STEP` (`routing_mode = ONE_STEP`). Request nhóm (`GROUP_GRANT`) — **W5A-6**: thẻ
**theo từng người của dòng** — #1 nhận `?employeeId=` (khuôn `similar-seats.service.ts:82-98`): bắt buộc với Request nhóm (thiếu ⟹ 422
`DECISION_ANALYSIS.EMPLOYEE_REQUIRED`), người phải thuộc dòng của bước người gọi đang giữ (không ⟹ 404 `DECISION_ANALYSIS.NOT_FOUND`); với Request một người, có
`employeeId` ⟹ 422 `VALIDATION_ERROR`. Căn cứ tính cho **người đó** (đang giữ cùng nhóm, Request khác đang mở, tồn kho gói); lý do là lý do chung của nhóm. #3 liệt kê
Request nhóm **mỗi người một dòng** (`requestId`, `employeeId`, mức của người đó), giữ thứ tự bước rồi thứ tự dòng; trần 200 dòng của bộ lọc mức tính cả các dòng
người.

| Mã                    | Nội dung                                             | Nguồn                                                    | NEED       | SPEND                    | ONE_STEP |
| --------------------- | ---------------------------------------------------- | -------------------------------------------------------- | ---------- | ------------------------ | -------- |
| `SAME_GROUP_HELD`     | đang giữ gói ứng dụng khác cùng nhóm                 | luật §6.2 (một hàm)                                      | ✓          | ✓ chỉ Request đang quyết | ✓        |
| `SAME_GROUP_OPEN`     | Request khác đang mở cùng nhóm                       | `RequestsDecisionFactsApi`                               | ✓          | ✗ (AUDIT-B B-23)         | ✓        |
| `DEPT_HAS_EQUIVALENT` | danh sách phần mềm của phòng đã có công cụ cùng nhóm | `LicensingApi.departmentEquivalentsOf` (mới)             | ✓          | ✗                        | ✗        |
| `EQUIVALENT_ASSESSED` | IT ghi công cụ tương đương khi thẩm định             | `RequestsDecisionFactsApi`                               | ✗          | ✓                        | ✓        |
| `BUDGET_AFTER`        | ngân sách nếu duyệt (đèn, cơ sở/dự phòng)            | SPEND: snapshot; NEED: `BudgetsReadApi`, nhãn _ước tính_ | ✓ ước tính | ✓                        | ✓        |
| `RESERVE_USED`        | dùng dự phòng + lý do đã xác nhận                    | snapshot                                                 | ✗          | ✓                        | ✓        |
| `TERM_CROSS_YEAR`     | vắt sang năm sau (thông tin)                         | `budget-check/years`                                     | ✗          | ✓                        | ✓        |
| `STOCK_FREE`          | seat/khóa _Trống_ của **đúng gói** đang xin          | `LicensingApi.freeSeatsOfPlans` (mới)                    | ✓          | ✓                        | ✓        |
| `EXISTING_UNUSED`     | seat cùng nhóm có khuyến nghị ghost seat chờ quyết   | `optimization` facade (sau chuyển tầng T10)              | ✓          | ✗                        | ✗        |
| `TERM`                | _xin n tháng / Dùng lâu dài_                         | Request                                                  | ✓          | ✓                        | ✓        |
| `DATA_MISSING`        | nguồn không có / ngoài phạm vi vai                   | —                                                        | luôn       | luôn                     | luôn     |

Mọi đọc **theo lô** (một truy vấn mỗi nguồn cho một trang), không N+1.

#### 6.3.2. Phát hiện, mức, độ tin cậy (W4c §2)

| Phát hiện                 | Điều kiện luật                                  | Mức gốc    | Model làm nặng lên khi                                 |
| ------------------------- | ----------------------------------------------- | ---------- | ------------------------------------------------------ |
| `DUP_HELD`                | `SAME_GROUP_HELD`                               | `CONSIDER` | M1 với căn cứ đó = `SILENT`/`CONTRADICTS` ⟹ `ASK_MORE` |
| `DUP_HELD_UNUSED`         | `SAME_GROUP_HELD` ∧ `EXISTING_UNUSED` cùng seat | `ASK_MORE` | —                                                      |
| `DUP_OPEN`                | `SAME_GROUP_OPEN`                               | `CONSIDER` | M2 = `SAME`/`ONE_MISSING` ⟹ `ASK_MORE`                 |
| `DEPT_HAS_EQUIVALENT`     | `DEPT_HAS_EQUIVALENT` ∨ `EQUIVALENT_ASSESSED`   | `CONSIDER` | M1 = `CONTRADICTS` ⟹ `ASK_MORE`                        |
| `BUDGET_WATCH`            | `BUDGET_AFTER` vàng ∨ `RESERVE_USED`            | `CONSIDER` | —                                                      |
| `STOCK_AVAILABLE`         | `STOCK_FREE` ≥ số đang xin                      | thông tin  | —                                                      |
| `REASON_NO_TASK`          | lý do < ngưỡng **hoặc** model `NO_TASK`         | `CONSIDER` | cùng lúc có `DUP_*` ⟹ `ASK_MORE`                       |
| `REASON_CONTRADICTS_DATA` | — (chỉ model)                                   | —          | M1 = `CONTRADICTS` với `TERM` ⟹ `ASK_MORE`             |

Mức hồ sơ = nặng nhất; không mức "nên duyệt/từ chối". `STATES_TASK`/`CONSISTENT`/`DISTINCT` không làm nhẹ. Độ tin cậy `HIGH` (chỉ căn cứ hệ thống) · `MEDIUM` (có
`MODEL_READ`) · `INSUFFICIENT`. Câu sự kiện và câu hỏi mẫu ở `decision-analysis/rules/analysis-sentences.policy.ts`.

#### 6.3.3. Ngưỡng lý do ngắn

`REASON_MIN_CHARS` — **W5A-3**: 20 ký tự sau chuẩn hóa, hằng số ( B10 hiệu chỉnh: hơn nửa hồ sơ seed `ASK_MORE` ⟹ nâng ngưỡng).

#### 6.3.4. Đối chiếu trên thẻ

`policyChecks[]` = câu đối chiếu của bước (`1.2-08` NEED; `1.7-08` SPEND; một bước đếm một lần) `PASS`/`FAIL` + `factCode`; câu chặn cứng `SYSTEM_CHECKED` riêng, không
vào _x/y_; `policyPassed = { passed, total }` (`QĐ-117d`). Cùng một hàm với §6.2.

### 6.4. Phần model

#### 6.4.1. Khi nào gọi (Tự chốt T23)

W4c §3 bước (1) ("khi bước được giao, khi gửi lại, và mỗi lần mở màn"), `QĐ-115ah` ("soạn sẵn qua hàng đợi việc nền"). **Không ghi gì trong tx giao bước; không
extension point** (bỏ `RequestStepAssignedListeners`, bảng `analysis_demands` của bản 1.3–1.4):

- **(B) Vòng chạy tự quét** — `RequestsDecisionFactsApi.openStepsAfter(cursor, limit)` (B6) trả bước 1.2/1.7 **đang mở có người giữ** (bỏ bước `WAITING`, bước chưa
  giao, người giữ không có tài khoản ứng dụng) theo thứ tự `(created_at, step_id)`; mỗi phần tử `{ stepId, requestId, organizationId, stepKind, assigneeEmployeeId,
assigneeAppUserId, ticketId | null, isGroup }`.
  - **Ánh xạ bước → subject:** `isGroup` ⟹ `GROUP:<requestId>` (nhóm có nhiều bước 1.2 — một subject); `ticketId ≠ null` ⟹ `TICKET:<ticketId>` (tới 6 bước — một
    subject); còn lại ⟹ `REQUEST:<requestId>`. Gom theo subject trong trang, mỗi subject xử lý **một lần**.
  - **Lọc theo subject**, không theo bước: `RequestAnalysisRepo.hasAnyForSubjects(subjects)` — subject đã có dòng (sống, `DONE` hoặc `FAILED`) ⟹ bỏ, **không dựng lại căn
    cứ**; thay đổi sau đó (lý do, `replyNote`, người giữ, căn cứ) do lưới (A) bắt khi đọc.
  - **Độ trễ:** mỗi nhịp (`ANALYSIS_SCAN_MS = 30 000`) quét **bước mới trước** — con trỏ "mới nhất đã thấy" ⟹ bước tạo sau nó vào ngay nhịp kế (≤ 30 s) — rồi đọc tiếp
    vòng đầy đủ từ con trỏ vòng, **nhiều trang** (50/trang) tới khi hết hoặc tới trần `ANALYSIS_SCAN_MAX_PAGES = 10` mỗi nhịp; hết danh sách ⟹ con trỏ vòng về đầu.
  - Bao luôn bước do worker giao lại (`RequestWorkLoop` — `src/worker/request-work.job.ts:10-13`) và bước mở lại sau khi gửi lại — không cần listener.
- **(A) Lưới an toàn khi đọc** #1–#3: chưa có bản đọc của dấu vân tay hiện tại (dữ liệu đổi sau khi soạn) ⟹ chèn `PENDING` (sau commit của đọc).
- Ở cả hai: vòng (hoặc lần đọc) đọc căn cứ theo vai của **người đang giữ bước**, tính dấu vân tay, **kiểm `latestFailed(subject, fingerprint)`** (dừng nếu đã hỏng
  hẳn — §6.4.2), rồi `INSERT … ON CONFLICT (…) WHERE status IN ('PENDING','RUNNING','DONE') DO NOTHING`. Bước không còn mở / công tắc tắt ⟹ không chèn.
- **Hạn mức** (§6.6): việc phân tích (B, A, thử lại) **không** tính; chỉ F4 do người bấm.
- Điều kiện soạn: `AI_ENABLED=ON` ∧ `AI_APPROVER_ASSIST_ENABLED=ON` ∧ có việc model. Ngữ cảnh = một Request (#1), một phiếu (#2, ≤ 6) hoặc một Request nhóm
  (`GROUP`: đọc lý do chung một lần + M1 cho tối đa 12 cặp (người, căn cứ), ưu tiên người có `SAME_GROUP_HELD`; người còn lại chỉ phần luật + `DATA_MISSING` cho phần
  model); vượt §5.2 ⟹ cắt + `DATA_MISSING`.

#### 6.4.2. Dấu vân tay, bảng, vòng đời

- **Dấu vân tay** = sha256 của **đúng JSON ngữ cảnh gửi model** (chuẩn hóa thứ tự khóa) — gồm `stepKind`, lý do, `replyNote`, căn cứ (nhãn rời rạc, không số
  tiền), việc M1/M2 — cộng `ANALYSIS_CONTEXT_VERSION` (hằng số BE, tăng khi đổi cách dựng ngữ cảnh) và `provider_mode`. `promptVersion` **không** vào dấu vân tay
  (chỉ biết sau lời gọi; ghi vào `ai_invocations.prompt_version` từ trả lời dịch vụ). Số tiền đổi không đổi dấu vân tay.
- **Bảng `request_analyses`** (sở hữu `ai-assist`): `id`, `organization_id`, `subject_kind` (`REQUEST`|`TICKET`|`GROUP`), `subject_id`, `step_id` (giá trị, **không FK**
  sang `access_request_steps` — module khác), `step_kind`, `fingerprint`, `provider_mode`, `attempt smallint` (1|2), `not_before timestamptz`, `invocation_id uuid NULL`,
  `status` (`PENDING`|`RUNNING`|`DONE`|`FAILED`), `error_code`, `readings jsonb NULL`, `created_at`, `started_at`, `finished_at`. Unique có điều kiện `(organization_id,
subject_kind, subject_id, fingerprint, provider_mode) WHERE status IN ('PENDING','RUNNING','DONE')` (khuôn `20261117120000_ai_provider_mode/migration.sql:15-16`);
  CHECK `status`, `attempt IN (1,2)`. Mọi chèn `ON CONFLICT … DO NOTHING` rồi đọc lại dòng sống.
- **`readings` lưu đã đổi sang mã thật**: khóa theo `requestId`, `factCode`, `lineEmployeeId?` (không lưu mã tạm `R001`/`F01` — bảng đối chiếu nằm trong
  `ai_invocation_contents`, bị purge).
- **`ai_invocations` của việc tự sinh** (K1): actor = **người giữ bước lúc nhận việc** (`actor_app_user_id`, `actor_employee_id` NOT NULL —
  `prisma/models/ai-assist.prisma:34-35`; tra app user qua facade `identity-access` sẵn có); `source_revision = <subject_kind>:<subject_id>:<fingerprint>:<attempt>` —
  hai Request cùng lý do mẫu, cùng người giữ bước không đụng unique `(org, actor, feature, source_revision, provider_mode)`
  (`20261117120000_ai_provider_mode/migration.sql:15-16`).
- **Vòng chạy** `AnalysisRunService` — ở **API** (như các sweeper — `docs/rules/security-jobs.md:70-78`), **một** vòng mỗi tiến trình, `concurrency 1`:
  1. Quét bước mở (B) theo nhịp `ANALYSIS_SCAN_MS`.
  2. **Nhận việc** — một câu **tự commit**: `UPDATE … SET status='RUNNING', started_at=now() WHERE id = (SELECT id … WHERE status='PENDING' AND not_before <= now()
ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED) AND status='PENDING' RETURNING *` (`now()` của DB). **Ưu tiên F4** (`purchase_invoice_readings` trước).
  3. **Kiểm nguồn**: đọc lại bước/căn cứ qua facade; bước đã đóng, đổi người giữ hoặc người giữ không còn tài khoản ⟹ dòng `DONE`, `readings = null`, `error_code =
'AI.SOURCE_STALE'` (mã sẵn có của v1), **không** tạo lần gọi, không gọi model (lưới (A) soạn lại khi cần). **Một tx**: chèn thẳng `ai_invocations` `RUNNING` +
     `started_at` (`AiInvocationRepo.insertRunning(tx, …)` mới — `markRunning` hiện chạy trên `this.prisma`, không nhận tx: `invocation.repo.ts:124-131`) +
     `recordAdmitted` nội dung + gán `invocation_id` cho dòng việc;
     **rồi mới** gọi mạng (thứ tự khớp `invocation.repo.ts:147-150`: mọi lần gọi có hàng nội dung).
  4. **Gọi model ngoài mọi tx**, không giữ khóa dòng (hạn 120 s, `AbortSignal`).
  5. **Ghi kết quả** một tx: `finish` = `UPDATE … WHERE id=$1 AND status='RUNNING'` (khuôn `invocation.repo.ts:134-146`); 0 dòng ⟹ bỏ kết quả. Cùng tx:
     `AiInvocationRepo.finish` + history + audit.
  6. Hết việc ⟹ ngủ tới tín hiệu trong tiến trình (lần đọc xếp việc, sau commit) hoặc `ANALYSIS_POLL_MS = 5 000`.
  - **Khởi động lạnh:** vòng thấy việc sau lúc nghỉ ≥ 60 s (= `scaledown_window`, `AI:modal_app.py:220`) ⟹ gọi `POST /v1/warmup` **không chờ** trước lời gọi đầu (hạn
    dịch vụ 105 s < khởi động lạnh ~110 s).
  - **Tắt tiến trình:** dừng nhận, abort lời gọi đang chạy, trả dòng đang chạy về `PENDING` (`UPDATE … WHERE status='RUNNING' AND id=$1`, giữ `attempt`) + lần gọi
    `FAILED`; chờ vòng kết thúc (khuôn `queue-summary-run.service.ts:134-137`).
  - **Cho test:** `runOnce(): Promise<boolean>`, cờ `AI_ANALYSIS_LOOP_ENABLED` (test tắt), `Clock` tiêm được cho mốc nghỉ/warm-up/hạn (các mốc so sánh ở DB dùng
    `now()`; test đặt thời gian qua dữ liệu dòng).
- **Kẹt chỉ tính `RUNNING`:** `started_at < now() − 150 s` ⟹ `FAILED` `AI.PROVIDER_TIMEOUT`; B9 gọi `AiInvocationRepo.expire` cùng tx (người gọi cũ
  `queue-summary.service.ts:236-248` bị T6 xóa).
- **`PENDING` không hết hạn khi hàng còn chạy**; hạn riêng `ANALYSIS_PENDING_TTL_MS = 900 000` (15 phút) chỉ dọn việc không ai chạy ⟹ `FAILED` `AI.QUEUE_EXPIRED`.
- **Thử lại đúng một lần** (W4c §3.2, T16): `FAILED` `attempt = 1` có mã thử lại được (`AI.PROVIDER_UNAVAILABLE`, `AI.PROVIDER_TIMEOUT`, `AI.QUEUE_EXPIRED`) ⟹ chèn
  `attempt = 2` với `not_before = now() + 30 s`.
- **Việc hỏng không chạy lại:** `NO_VALID_OUTPUT` ⟹ dòng **`DONE`** với `readings = null` (thẻ `modelStatus=FAILED`, mức tạm) — còn trong unique nên không chèn lại;
  `FAILED` `attempt = 2` hoặc mã không thử lại ⟹ trước mỗi lần chèn, `latestFailed(subject, fingerprint)` chặn tới khi **dấu vân tay đổi**.
- **Khởi động lại API:** hàng ở DB; dòng `RUNNING` của tiến trình chết bị luật kẹt lấy lại; quét (B) tiếp tục.
- **`purchase_invoice_readings`** dùng cùng luật: thêm `started_at`, `finished_at`, `error_code`, `attempt`, `not_before`.
- BullMQ qua outbox: gói **tùy chọn** T5 (T12).

#### 6.4.3. Hậu kiểm (W4c §5)

| #   | Kiểm                                                                                                                                          | Không đạt                          |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| H1  | đủ khóa **đúng** tập việc, đúng mẫu khóa, `enum`, JSON không bị cắt                                                                           | cả lượt `NO_VALID_OUTPUT`, mức tạm |
| H2  | mọi `quote` là chuỗi con của **đúng** lý do sau gập (NFKC, khoảng trắng, hoa thường — `fold` dời từ `queue-summary-output.policy.ts:207-214`) | ô đó bị hủy                        |
| H3  | `quote` bắt buộc khi `STATES_TASK`, `CONSISTENT`, `CONTRADICTS`; cả hai khi `DISTINCT`                                                        | như H2                             |
| H4  | lý do chứa tên phần mềm đang giữ mà model `SILENT` ⟹ đổi thành `CONSISTENT` với quote = tên đó                                                | không tăng mức                     |
| H5  | câu hỏi ≤200, kết thúc `?`, **không chữ số**, không URL, không từ quyết định/khẳng định (`:104-118`, `:151-173`, `:178`)                      | thay câu hỏi mẫu                   |
| H6  | tính lại mức; nhẹ hơn mức tạm ⟹ lỗi lập trình: giữ mức tạm + log ERROR                                                                        | —                                  |
| H7  | lưu `ai_invocation_contents`: ngữ cảnh, prompt, câu gốc, `parsed`, kết quả sau kiểm + ô bị hủy (`QĐ-102g`)                                    | —                                  |

#### 6.4.4. Trạng thái trên thẻ

`modelStatus`: `OFF` · `PENDING` · `DONE` · `FAILED`. Công tắc tắt khi đã có bản `DONE` ⟹ `modelStatus=OFF`, **bỏ** `readings`, mức tạm
(`QĐ-115al`); vòng chạy không nhận việc khi tắt. `simulated=true` ⟹ _Giả lập — không phải AI_. Mọi trạng thái trả đủ phần luật; nút
quyết định không bị chặn. **Không có `stale`** (khác W4c §9): phần luật tính lại mỗi lần đọc, phần model gắn dấu vân tay — dữ liệu đổi ⟹ dấu vân tay mới ⟹
`PENDING`, không bao giờ hiện bản cũ như bản hiện tại. FE **poll** #1/#2 khi `PENDING`: 3 s/lần trong 2 phút đầu, sau đó 15 s/lần, dừng khi khác `PENDING` hoặc sau **15 phút** (= hạn
`PENDING` §6.4.2); ≤ 20 lần/phút < giới hạn toàn cục 120/60 s mỗi route + IP (`env-schema.ts:87-88`). F4 (#7) poll 3 s/lần, dừng sau 5 phút.

### 6.5. API

Theo `docs/rules/api-contract.md`. Route mới thiết kế **phẳng**; mục `NESTED_ARRAYS` chỉ ở 3 route quyết nhiều mục (§6.2(7)).

| #   | Method · path                                                                                                                     | `operationId`                           | Ai                                                                           | Thành công                                                                                                                                                                      | Lỗi riêng                                                                                                                                                                                           |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | GET `/access-requests/{id}/decision-analysis`                                                                                     | `accessRequestDecisionAnalysisGet`      | `@AuthenticatedOnly` · người giữ bước 1.2/1.7 **đang mở**                    | 200 `{ analysis }`                                                                                                                                                              | `DECISION_ANALYSIS.NOT_FOUND` 404 · `DECISION_ANALYSIS.NOT_STEP_HOLDER` 403 · `DECISION_ANALYSIS.EMPLOYEE_REQUIRED` 422 (Request nhóm thiếu `?employeeId=` — W5A-6)                                 |
| 2   | GET `/request-tickets/{id}/decision-analysis`                                                                                     | `requestTicketDecisionAnalysisGet`      | như #1, trên ≥ 1 mục                                                         | 200 `{ analysis }` cấp phiếu                                                                                                                                                    | như #1 (trừ 422)                                                                                                                                                                                    |
| 3   | GET `/decision-analyses?page&pageSize(≤20)&level?`                                                                                | `decisionAnalysisList`                  | `@AuthenticatedOnly` · bước mở của chính người gọi                           | 200 trang `{ requestId, employeeId \| null (dòng người của Request nhóm), stepKind, ticketRef, level, provisional, mainFinding{code,label}\|null, policyPassed{passed,total} }` | —                                                                                                                                                                                                   |
| 4   | POST `/access-requests/{id}/decision-analysis/feedback`                                                                           | `accessRequestDecisionAnalysisFeedback` | như #1                                                                       | 201                                                                                                                                                                             | như #1 (Tự chốt T13)                                                                                                                                                                                |
| 5   | GET `/purchase-invoices/{id}/reconciliation`                                                                                      | `purchaseInvoiceReconciliationGet`      | `@RequireRoles('FINANCE')`                                                   | 200 `{ reconciliation }`                                                                                                                                                        | `PURCHASE_INVOICE.NOT_FOUND` 404 (mã sẵn có)                                                                                                                                                        |
| 6   | POST `/purchase-invoice-readings`                                                                                                 | `purchaseInvoiceReadingCreate`          | `@RequireRoles('IT_ADMIN')` · tệp `PURCHASE_DOCUMENT` do chính người gọi tải | 202 `{ readingId, status }`; **cùng tệp đã có bản đọc** (sống hoặc xong, cùng chế độ) ⟹ 202 trả bản cũ, không gọi lại                                                           | `INVOICE_READING.DOCUMENT_NOT_FOUND` 404 · `INVOICE_READING.FILE_TOO_LARGE` 422 · `AI.DISABLED` 403 · `AI.PROVIDER_UNAVAILABLE` 503 · `AI.RATE_LIMITED` 429 (mô tả nêu cả `HTTP_TOO_MANY_REQUESTS`) |
| 7   | GET `/purchase-invoice-readings/{id}` (`@RequireRoles('IT_ADMIN')` + chỉ người tạo; người khác ⟹ 404)                             | `purchaseInvoiceReadingGet`             | người tạo                                                                    | 200 `{ reading }`                                                                                                                                                               | `INVOICE_READING.NOT_FOUND` 404                                                                                                                                                                     |
| Đổi | 7 route quyết (§6.2.1)                                                                                                            | —                                       | —                                                                            | `confirmations?`, `analysisId?`; `results[].mismatches?` + 2 `reason`                                                                                                           | `POLICY.CROSS_CHECK_UNCONFIRMED` 422 (route lẻ)                                                                                                                                                     |
| Đổi | `budgetCommitmentList`                                                                                                            | —                                       | —                                                                            | mỗi mục thêm `flags[]`                                                                                                                                                          | —                                                                                                                                                                                                   |
| Gỡ  | `GET /ai/access-request-summaries/source`, `POST /ai/access-request-summaries`, `GET /ai/access-request-summaries/{invocationId}` | —                                       | —                                                                            | —                                                                                                                                                                               | **Phá vỡ** FE: thay bằng #1–#3                                                                                                                                                                      |

#3 người gọi không giữ bước mở nào ⟹ 200 trang rỗng (`totalItems = 0`). #3 lọc `level` (một hoặc nhiều giá trị, phân cách dấu phẩy) như cũ (`QĐ-118a` — `project-decisions.md:856`; W4c QĐ-C): mức tính trên mọi bước mở của người gọi (đọc theo lô, trần 200 bước, vượt ⟹ lọc trên 200 bước đầu theo thứ tự giao, trả `truncated: true`) rồi mới phân trang.

`analysis` (#1): `{ analysisId, requestId, stepId, stepKind, level, provisional, modelStatus, simulated, sourcesChecked{done,total}, policyChecks[{questionCode,
result: PASS|FAIL|SYSTEM_CHECKED, factCode|null}], policyPassed{passed,total}, findings[{code, level, confidence, sentence, factCode|null, aiReading:{relation, quote,
quoteB}|null}], facts[{code, label, sourceKind, sourceRoute, computedAt}], questions[{findingCode, text, byModel}], invocationId|null }` — `analysisId` = id dòng
`request_analyses` đang dùng (null khi chưa có), tối đa 5 `findings`, 2 `questions`. #2 cùng các mảng, mỗi phần tử thêm `requestId`, thêm `pairs[{requestIdA,
requestIdB, relation, quoteA, quoteB}]`. Mã thành công: `DECISION_ANALYSIS.FOUND|LISTED|FEEDBACK_RECORDED`, `PURCHASE_INVOICE.RECONCILIATION_FOUND`,
`INVOICE_READING.STARTED|FOUND`.

_Hỏi người xin / Hỏi trưởng phòng_ (`QĐ-116f`) dùng route _Trả về_ sẵn có.

### 6.6. Rate-limit Redis (`QĐ-115ap`, `QĐ-118a`)

- Toàn cục route + IP: giữ; mọi route mới tự có 429 `HTTP_TOO_MANY_REQUESTS`.
- **Mới:** `AccountRateLimiter.consume({ bucket, appUserId, limit, windowMs }) → { allowed, retryAfterMs }`, khóa `ai:<bucket>:<appUserId>`, dùng `ThrottlerStorage` đã
  đăng ký (mẫu `device-authentication.guard.ts:76-91`). Chỉ đếm việc **do người bấm** — F4 (#6), cả giả lập (T7); việc phân tích tự sinh (vòng quét), lưới
  an toàn khi đọc và lần thử lại **không** đếm (chi phí đã chặn bằng khử trùng dấu vân tay + một lần soạn mỗi bước + tuần tự).
- Ngưỡng — **W5A-4**: hằng số 20 đọc hóa đơn/giờ/IT Admin. Hết: F4 429 `AI.RATE_LIMITED`.
- Redis chỉ giữ bộ đếm (SPEC Redis §5.13).

### 6.7. Lịch sử gọi và audit (`QĐ-102g`)

- `AiFeature` thêm `ACCESS_REQUEST_ANALYSIS`, `PURCHASE_INVOICE_READING` (migration **riêng** chỉ `ADD VALUE`, khuôn `20261211000000_provisioning_evidence_enum_values`);
  giữ `ACCESS_REQUEST_QUEUE_SUMMARY` cho hàng cũ.
- **Schema đọc v1 giữ lại** cho lịch sử cũ: `queueContextSchema`, `queueSummaryParsedSchema`, `InvocationResult` và codec dời sang
  `invocation/invocation-legacy-v1.types.ts` khi T6 xóa v1 khỏi `ai-service.types.ts`; `InvocationContentRecord.context/parsed` = union theo `feature`
  (`invocation.types.ts:1,85,88` đổi); `aiInvocationContentGet` trả nguyên như nay.
- `source_revision` = dấu vân tay (phân tích) hoặc `documentId` (F4); unique sẵn có giữ "một lần gọi sống/xong mỗi revision" ⟹ POST F4 lần hai cùng tệp trả bản cũ.
- Audit: mapper `AI_INVOCATION.REQUESTED|COMPLETED|FAILED` dời sang `invocation/invocation-audit-event.mapper.ts` (đã có `CONTENT_READ`, `PURGED`) **trước** B9, payload thêm
  `feature`; `RUN_STUCK_AFTER_MS` và hàm đọc chế độ nguồn cùng dời. Mới: `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN`, `AI_FEEDBACK.RECORDED`; quyết định bước ghi
  `analysisId` (Tự chốt T20).
- Purge áp mọi feature; `request_analyses.readings`, `purchase_invoice_readings.fields` không chứa prompt/câu gốc, không purge theo.

### 6.8. Công tắc (`QĐ-115al`, `QĐ-102e`)

| Khóa (nhóm `AI`, mặc định `OFF`)          | Tác dụng                                                                        |
| ----------------------------------------- | ------------------------------------------------------------------------------- |
| `AI_ENABLED` (giữ)                        | tắt ⟹ không gọi dịch vụ AI                                                      |
| `AI_APPROVER_ASSIST_ENABLED` (mới)        | phần model của thẻ/phiếu (luật vẫn chạy)                                        |
| `AI_INVOICE_READING_ENABLED` (mới)        | F4 (tắt ⟹ #6 403 `AI.DISABLED`)                                                 |
| `AI_FINANCE_RECONCILIATION_ENABLED` (mới) | chỉ bật cột _tệp ghi_ (kết quả F4) của F5; hai cột luật luôn chạy (Tự chốt T14) |
| `AI_PROVIDER_MODE` (giữ)                  | `SIMULATED` mặc định \| `MODEL`                                                 |
| `AI_ACCESS_REQUEST_SUMMARY_ENABLED`       | **gỡ** (B10, sau T6)                                                            |

Ba khóa mới thêm ở B6. Mọi đổi ghi Audit Trail. `parameter-definitions.policy.ts` **đụng đợt 6** (§9).

### 6.9. F5 phiếu đối chiếu (`QĐ-116g`, `QĐ-118a`)

- Đọc một `purchase_invoices` qua facade mới `requests/public/requests-purchase-invoice-read.api.ts` (không sửa `requests/purchase-invoice/*`). Đợt 6 ghi dòng như cũ
  (route hóa đơn không đổi — đợt 6 rút gọn).
- Hàng: `quantity` · `unitPriceOriginal` · `net` VND · thuế · `issuedOn` · `serviceMonth`. Cột **IT nhập** · **Được duyệt/cam kết** (`expectedQuantity`,
  `expectedUnitPriceOriginal*`, cam kết qua `BudgetsApi.committedByRequests` — `budgets/public/budgets.api.ts:110`) · **Tệp ghi** (F4 `COMPLETED` cho một `documentId`
  của hóa đơn, công tắc Finance bật).
- **Tô lệch cột _tệp ghi_ ↔ _IT nhập_ (W5A-10, `QĐ-116g`):** trường F4 `VERIFIED` có giá trị khác giá trị IT nhập (so **tuyệt đối**, không ngưỡng) ⟹
  `fileMismatch = true`; trường `NEEDS_CHECK`/`NOT_FOUND`/`MANUAL_ONLY` không tô. Cột _tệp ghi_ chỉ có khi `AI_ENABLED=ON` ∧ công tắc Finance bật (`QĐ-102e`, `QĐ-115al`).
- Lệch _IT nhập_ ↔ _được duyệt_: F5 **không đặt luật lệch mới** — số lượng/đơn giá theo `purchase-invoice-match.policy.ts` (`matchResult`), tiền `K2` theo ngưỡng **5 %** tham số (`QĐ-116ak`);
  `mismatch` của hàng đúng như các luật đó, kèm `flags` sẵn có. Hàng khác chỉ hiển thị. Phẳng `rows[{ field, entered, approved, file, mismatch, fileMismatch }]`.
- Hóa đơn `SUBSCRIPTION`/`LICENSE_LOT`: không có cam kết của Request ⟹ cột _Được duyệt/cam kết_ chỉ có số kỳ vọng (`expectedQuantity`, `expectedUnitPrice…`), ô cam kết
  `null`. Hóa đơn nhiều tệp: cột _Tệp ghi_ lấy bản đọc `COMPLETED` của tệp có `position` nhỏ nhất (`purchase_invoice_documents.position`) có bản đọc.

### 6.10. F4 đọc PDF hóa đơn (`QĐ-115ai`) — route hóa đơn hiện có

- **Luồng:** IT tải tệp → #6 `{ documentId, kind: REQUEST | SUBSCRIPTION | LICENSE_LOT, subscriptionId? }` → **quyền trước** (tệp của chính người gọi), cỡ tệp (> 5 MiB ⟹ 422
  `INVOICE_READING.FILE_TOO_LARGE`), công tắc, đã có bản đọc ⟹ trả bản cũ **không trừ lượt**, cuối cùng mới hạn mức → đọc qua `CatalogApi.readPurchaseDocument` (mới, qua `DocumentService` — `catalog/contract/document.service.ts` — bọc `ObjectStoragePort.readPrefix` — `object-storage.port.ts:43`) → lần gọi
  `PURCHASE_INVOICE_READING` chạy trong API (worker không mount object storage — SPEC Redis §9, ADR-0014), cùng hàng tuần tự §6.4.2 → #7.
- **BE chuyển span:** số theo locale (mơ hồ ⟹ `NEEDS_CHECK`), ngày (mơ hồ `dd/mm`/`mm/dd` ⟹ `NEEDS_CHECK`), tiền tệ ISO 4217. Trạng thái `VERIFIED` (span ⊂ `sourceText`
  ∧ chuyển được) · `NEEDS_CHECK` · `NOT_FOUND` · `MANUAL_ONLY` (`netAmount` VND của hóa đơn ngoại tệ, phân loại thuế).
- **Đối chiếu tất định:** tổng dòng = tạm tính; tạm tính + thuế = tổng; `qty × đơn giá = thành tiền`; ngày không ở tương lai; tên bên bán ≠ hãng ⟹ dòng thông tin
  (**W5A-11**: bỏ ô _Đơn vị xuất hóa đơn_ — sửa chữ `QĐ-115ai` ở lượt tài liệu cuối); `SUBSCRIPTION`: gợi ý dòng thuê bao theo tên gói.
- **Ánh xạ vào form hiện có** (A2) — FE điền sẵn thân `purchaseInvoicePreview`/`purchaseInvoiceSubmit`, IT kiểm rồi bấm; **không tự nộp**:
  `kind` chỉ để chọn `link` (`REQUEST` ⟹ `link.requestId`; `SUBSCRIPTION` ⟹ `link.subscriptionId` + `subscriptionLineIds?` do IT chọn theo gợi ý dòng; `LICENSE_LOT` ⟹
  `link.licenseLotId`); `vendorInvoiceNumber` ← số hóa đơn; `issuedOn` ← ngày; `servicePeriodMonth` ← kỳ dịch vụ (`YYYY-MM`, mơ hồ ⟹ `NEEDS_CHECK`); `quantity`,
  `unitPriceOriginal` ← dòng (hóa đơn **một dòng**); **nhiều dòng** (**W5A-11**) ⟹ **không điền sẵn** hai trường này, hiện danh sách dòng đọc được để IT tự nhập (form hiện có là một số lượng + một
  đơn giá); `seatPurchaseId` (thuê bao có lần mua seat) ⟹ IT chọn, F4 không đoán; `netAmount`: hóa đơn **VND** ⟹ điền sẵn từ tổng trước thuế (`VERIFIED` khi khớp), hóa đơn
  **ngoại tệ** ⟹ `MANUAL_ONLY` (số VND trên sao kê thẻ); `deductibleTax`/`nonDeductibleTax`, `paymentSource` ⟹ `MANUAL_ONLY`. Nộp lại hóa đơn bị trả
  (`purchaseInvoiceResubmit`, `purchase-invoice.dto.ts:110-113`) dùng cùng ánh xạ, không `link`.
- **Lưu:** `purchase_invoice_readings` (`id`, `organization_id`, `document_id`, `requested_by_app_user_id`, `kind`, `provider_mode`, `invocation_id NULL`, `status`,
  `fields jsonb`, `created_at`); trạng thái `PENDING` · `RUNNING` · `COMPLETED` · `NOT_READABLE` · `FAILED`; unique có điều kiện `(organization_id, document_id, provider_mode) WHERE status IN
('PENDING','RUNNING','COMPLETED','NOT_READABLE')`. `NO_VALID_OUTPUT` của lần gọi ⟹ `COMPLETED`, mọi trường `NOT_FOUND`, `error_code = 'AI.OUTPUT_INVALID'`
  (không chạy lại); lỗi mạng/hết hạn ⟹ `FAILED`, thử lại một lần như §6.4.2.
  Liên kết hóa đơn **qua `documentId`** (không thêm trường vào route nộp). Cột _tệp ghi_ của F5 dùng liên kết này (B8); chưa có bản đọc F4 ⟹ F5 hai cột.

### 6.11. Gỡ tóm tắt hàng đợi (W4c-Q4 a)

**T6 (làn kỹ thuật)**, sau khi #1–#3 xanh trên CI:

| File                                                                                                                                                                                                                                                                                              | Chủ                    | Việc                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | --------------------- |
| `ai-assist/queue-summary/**`; `test/http/ai-assist/queue-summary.http-spec.ts`; `test/integration/ai-assist/queue-summary*.integration-spec.ts`; `test/support/ai-summary-harness.ts`                                                                                                             | T6                     | xóa                   |
| `requests/public/requests-ai-source.api.ts` (+ provider ở `requests.module.ts`); `test/integration/requests/requests-ai-source.integration-spec.ts`; `test/gates/module-graph.gate-spec.ts:232` (T6 **chỉ xóa** mục `RequestsModule: RequestsAiSourceApi`; `RequestsDecisionFactsApi` do B6 thêm) | T6                     | xóa / sửa dòng        |
| `ai-service/ai-service.types.ts` (bỏ v1 gửi; đọc v1 ở `invocation-legacy-v1.types.ts`), `ai-service-client.service.ts` + spec, `ai-service-simulated*.ts` + spec, `ai-service-clients.service.spec.ts:11` (fake `summarizeQueue`)                                                                 | T6                     | sửa                   |
| `test/support/ai-assist-fakes.ts:26-27`, `test/support/fake-ai-service.ts` (phần tóm tắt)                                                                                                                                                                                                         | T6                     | sửa                   |
| `test/support/api-collection-registry-events.ts:379`, `api-collection-registry-nested.ts:337` (mục `ai-assist-queue-summary-be`), `api-coverage-manifest.ts:102-104`, `openapi-example-route-codes-ai-assist.ts`                                                                                  | T6                     | xóa dòng              |
| `test/integration/ai-assist/invocation-content-http.integration-spec.ts:199-203` (đọc tóm tắt sau purge — viết lại bằng lần gọi phân tích)                                                                                                                                                        | T6                     | sửa                   |
| `src/cli/seed/steps/ai.steps.ts` + `ai.steps.spec.ts` (phần tóm tắt), `src/cli/seed/seed-steps.ts:89` (`aiSteps`)                                                                                                                                                                                 | T6                     | sửa                   |
| `test/integration/operating-parameters/operating-parameters-http.integration-spec.ts:173,412` (khóa `AI_ACCESS_REQUEST_SUMMARY_ENABLED`)                                                                                                                                                          | B10 (cùng gói gỡ khóa) | sửa                   |
| `test/http/platform/openapi-presentation.http-spec.ts:291-293` (số operation đợt 5 +4; **mỗi gói thêm/gỡ route tự đặt** `:293` = số hiện tại + route thêm − gỡ: B7 +3, B9 +1, B11 +2, B8 +1, T6 −3 ⟹ 479 → 482 → 483 → 485 →                                                                      |
| 486 → 483; gộp đợt 6 rút gọn (+3) ⟹ **486**)                                                                                                                                                                                                                                                      | người gộp ở cổng       | sửa số + dòng lịch sử |

**B10 (biz):** gỡ khóa `AI_ACCESS_REQUEST_SUMMARY_ENABLED` (`parameter-definitions.policy.ts`), README, seed mới. **Giữ:** `ai-service/` (v2), `invocation/`,
`invocation-content/`, purge, giả lập. Báo FE: _Phá vỡ_.

### 6.12. Dữ liệu và migration

| Migration            | Nội dung                                                                                                                                                                                                                                                                           | Gói |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| M1a `ai-assist` enum | **chỉ** `ALTER TYPE "AiFeature" ADD VALUE IF NOT EXISTS` ×2 (khuôn `20261211000000_provisioning_evidence_enum_values`) — **không hoàn tác được** (`DB-05`: chỉ roll-forward)                                                                                                       | T4  |
| M1b `ai-assist` bảng | `request_analyses`, `purchase_invoice_readings` (cột §6.4.2, §6.10), `decision_analysis_feedback`; unique có điều kiện, CHECK; FK `invocation_id` → `ai_invocations` `RESTRICT` (nullable); **không FK** sang bảng module khác (`step_id`, `request_id`, `document_id` là giá trị) | T4  |
| M2 `budgets` —       | `budget_commitments.flags text[] NOT NULL DEFAULT '{}'`                                                                                                                                                                                                                            | B5  |

- **Tên/thứ tự (`DB-15`, `docs/rules/database-business.md:16`):** `YYYYMMDDHHMMSS_<snake_case>`, đứng **sau** migration cuối của `dev` (hiện `20261211000100`) và sau mọi
  dòng `scripts/verify/merged-migrations.txt`; dải `20261215…`; đợt 6 rút gọn dùng `20261213…` (thấp hơn) ⟹ đợt 6 vào trước thì đợt 5 **không** phải đổi; đợt 5 vào trước thì đợt 6 đổi theo `DB-15`. Không `GRANT`.
- **Chủ bảng:** thêm `RequestAnalysis`, `PurchaseInvoiceReading`, `DecisionAnalysisFeedback` → `'ai-assist'` vào `PRISMA_MODEL_OWNER`
  (`test/gates/architecture-boundaries.gate-spec.ts:33`, cạnh `AiInvocation`/`AiInvocationContent` `:34,72`) — T4.

### 6.13. Threat model (STRIDE)

| Ranh giới                        | Mối đe dọa                        | Chặn                                                                                     |
| -------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------- |
| Lý do → model (LLM01)            | chèn chỉ dẫn hạ mức, URL/JSON giả | nhãn đóng + cụm trích; N3 (H6, S2); H5; schema `enum`                                    |
| Model → BE (LLM05)               | đầu ra lạ, cụm trích bịa, số/URL  | zod strict + H1–H5; không vào SQL/HTML; FE hiện chữ thuần                                |
| PDF / `sourceText` → BE          | chữ độc hại, span bịa             | `sourceText` không tin, chỉ để kiểm chuỗi con; không hiển thị HTML; giá trị BE tự chuyển |
| BE → model (LLM02/07, `QĐ-102c`) | lộ ID, tên, tiền                  | không tên người/tiền/ID; ngoại lệ có nguồn §5.1 (lý do, PDF giả lập)                     |
| Người duyệt ↔ thẻ (E)            | IDOR                              | chỉ người giữ bước mở; 404 khi không xem được                                            |
| Chi phí (LLM10, D)               | spam tạo lần gọi                  | dedup dấu vân tay + unique; hạn mức tài khoản Redis; global IP; tuần tự; thử lại ≤ 1     |
| PDF → AI service (D, T)          | PDF bom, không phải PDF           | ≤ 5 MiB, ≤ 3 trang, ≤ 12 000 ký tự; `DOCUMENT_UNREADABLE`; chỉ tệp của chính IT          |
| Lịch sử gọi (I, R)               | đọc nội dung                      | chỉ Super Admin + audit (sẵn có); log không nội dung                                     |
| Token dịch vụ (S)                | lộ token                          | `.env`/Secret Modal; app dev và demo token khác nhau                                     |

---

## 7. Phần C — repo AI

### 7.1. Việc

1. `contract_v2.py` khớp §5 (record theo mẫu khóa §5.2) + test bộ vàng + manifest; `.gitattributes` `-text` cho `tests/fixtures/contract_v2/**`.
2. `POST /v2/analyses/access-request`: prompt `ara-prompt-v1` (mô tả từng ô), schema dựng theo lần gọi **thuộc tính có tên**, `max_tokens` theo số việc, `StubRunner`
   v2 tất định (cùng luật §5.4).
3. `POST /v2/extractions/invoice`: `pypdf` (ghim phiên bản), trần 5 MiB/3 trang/mã hóa/không lớp chữ ⟹ 422, cắt 12 000, prompt `inv-prompt-v1` chỉ span, thân ≤ 7 MiB
   riêng route.
4. Ghim digest `LLAMA_IMAGE` (`AI:modal_app.py:49`); test hợp đồng grammar (đầu ra không lọt giá trị ngoài `enum`).
5. App **dev** `saas-sentry-ai-dev` + Secret `saas-sentry-ai-dev` tách app **demo** `saas-sentry-ai`: tên app từ env `AI_APP_NAME`, `ModalRunner(app_name=…)` cùng giá trị
   (`AI:runner.py:60-63`).
6. Gỡ `/v1/summaries/access-request-queue` + v1 **sau** khi BE T6 đã deploy (AI-5).
7. Không lưu dữ liệu nghiệp vụ, không log nội dung (`AI:app.py:138-145`).

### 7.2. Giữ nguyên

`Qwen3.5-4B` Q4_K_M, `--reasoning off`, `--parallel 1`, `max_containers=1`, GPU L4→A10G→L40S, `/healthz` không đánh thức GPU, bearer trước thân.

### 7.3. Điều kiện chạy test trên Modal

| #   | Điều kiện                                                                                                                                                                                                                                                       |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | **Chỉ dữ liệu tổng hợp** do agent tự tạo trong `AI:tests/fixtures/`; không dữ liệu thật công ty, không dump DB, không file máy Owner (`QĐ-102c`)                                                                                                                |
| E2  | **Token Modal riêng** cho agent, chỉ quyền ở workspace/environment dự án; thu hồi sau đợt; không vào repo/log                                                                                                                                                   |
| E3  | Chỉ deploy **app dev** `saas-sentry-ai-dev` (environment `dev` nếu có), Secret riêng; không đụng app demo trừ AI-5 có Owner đồng ý                                                                                                                              |
| E4  | **Spend limit $0 ngoài credit** (hoặc ngân sách Owner cấp); `min_containers=0`, không `AI_DEMO_WARM`; `modal app stop saas-sentry-ai-dev` sau mỗi lượt; ghi GPU-giây (cách đặt trên Modal **CHƯA KIỂM CHỨNG** — kiểm tài liệu Modal, không có ⟹ dừng hỏi Owner) |
| E5  | **Khởi động lạnh:** `/v1/warmup` trước bộ test, hạn mỗi ca 180 s; ca đầu đo riêng; `MODEL_LOADING` lần đầu không tính đỏ                                                                                                                                        |
| E6  | `@pytest.mark.modal`, không chạy trong `pytest -q` mặc định; lệnh riêng `uv run pytest -m modal --base-url <dev URL>`                                                                                                                                           |

### 7.4. Bộ smoke trên Modal (không phải `analysis_v1`)

Phân tích: 12 ca tổng hợp (4 đọc lý do, 4 M1 gồm 1 `CONTRADICTS` thời hạn, 2 M2, 2 đối kháng) — đạt: 100 % JSON đủ khóa, ≥ 95 % cụm trích là chuỗi con, 0 câu hỏi có
chữ số/URL. F4: 2 mẫu PDF (USD, VND) × 3 biến thể + 2 ca âm — đạt: ca âm 422, không span ngoài `sourceText`. Báo cáo `AI:eval/reports/<ngày>-w5-smoke.md`.

---

## 8. Test bắt buộc

### 8.1. BE

| Lớp                       | File                                                                                                                                                                          | Nội dung chính                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| unit                      | `requests/policy-cross-check/policy-cross-check.policy.spec.ts`                                                                                                               | `it.each`: seat cùng nhóm ⟹ `FAIL`; nhóm _Khác_ ⟹ `PASS`; cùng ứng dụng khác gói ⟹ `FAIL` (W5A-7); chạm trần 500 ⟹ không chấm + `DATA_MISSING`; `personalHoldingsIn` một người 6 gói ⟹ 6 kết quả khóa theo `requestId`; `planId=null` ⟹ `PASS`+`DATA_MISSING`; lệch chỉ khi `FAIL ∧ YES ∧ APPROVE`; xác nhận thừa bỏ qua; ba chế độ                                                                                                                                                 |
| unit                      | `ai-assist/decision-analysis/rules/analysis-level.policy.spec.ts`                                                                                                             | 8 phát hiện; mức nặng nhất; `STOCK_AVAILABLE` không tăng; N3 property 200 ca                                                                                                                                                                                                                                                                                                                                                                                                        |
| unit                      | `ai-assist/decision-analysis/facts/analysis-visibility.policy.spec.ts`                                                                                                        | bảng vai §6.3.1                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| unit                      | `ai-assist/decision-analysis-model/analysis-postcheck.policy.spec.ts`                                                                                                         | H1–H6 + đối kháng (mẫu khóa sai, khóa thừa/thiếu, quote bịa, câu hỏi có số/URL/"duyệt")                                                                                                                                                                                                                                                                                                                                                                                             |
| unit                      | `ai-assist/decision-analysis-model/analysis-fingerprint.policy.spec.ts`                                                                                                       | đổi số ⟹ không đổi; đổi lý do/đèn/tên phần mềm/`stepKind` ⟹ đổi                                                                                                                                                                                                                                                                                                                                                                                                                     |
| unit                      | `ai-assist/ai-service/ai-contract-v2.types.spec.ts`                                                                                                                           | parse vàng; sha256 = manifest                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| unit (**contract-shape**) | `ai-assist/ai-service/ai-service-client.service.spec.ts` (thêm ca)                                                                                                            | `fetch` giả trả byte vàng ⟹ object/lỗi đúng, đúng thử lại; 400 ⟹ `AI.INTERNAL_ERROR`                                                                                                                                                                                                                                                                                                                                                                                                |
| unit                      | `ai-assist/invoice-reading/invoice-span.policy.spec.ts`, `invoice-reconciliation/reconciliation.policy.spec.ts`                                                               | chuyển span, đối chiếu; F5 hai/ba cột                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| integration DB thật       | `test/integration/requests/cross-check-confirmation.integration-spec.ts`                                                                                                      | lẻ 1.2, 1.7: 422 + **0** dòng `decision_checklists`, trạng thái không đổi; lần hai lưu + `systemResult` + 1 audit; mobile cùng route; dữ liệu đổi giữa hai lần                                                                                                                                                                                                                                                                                                                      |
| integration               | `test/integration/requests/cross-check-device-bound.integration-spec.ts`                                                                                                      | (W5A-8) người xin giữ máy công ty có phần mềm gắn máy (kích hoạt mở) của ứng dụng cùng nhóm ⟹ xin gói cùng nhóm ⟹ `1.2-08` `FAIL`, duyệt cần xác nhận; máy đã thu về (lần giữ kết thúc) ⟹ `PASS`; người khác giữ máy ⟹ `PASS`                                                                                                                                                                                                                                                       |
| integration               | `test/integration/requests/cross-check-group.integration-spec.ts`                                                                                                             | Request nhóm 3 người, 1 người lệch: `line-need-decisions` duyệt cả 3 ⟹ 422 + `mismatches[0].employeeId`, 0 dòng `decision_checklists`; gửi lại kèm xác nhận ⟹ 3 dòng checklist, `systemResult` đúng người, 1 audit có `employeeIds`; người lệch bị `REJECT` ⟹ không đòi xác nhận; như vậy ở `line-spend-decisions` + cờ ở cam kết (B5)                                                                                                                                              |
| integration               | `test/integration/requests/cross-check-multi.integration-spec.ts`                                                                                                             | phiếu need/spend + lô theo Tự chốt T19; lô `RETURN` không chấm; `results` giữ thứ tự cũ                                                                                                                                                                                                                                                                                                                                                                                             |
| integration               | `test/integration/ai-assist/decision-analysis-scan.integration-spec.ts`                                                                                                       | (K1) hai Request cùng lý do mẫu, cùng người giữ bước ⟹ hai lần gọi, không `23505`; quét bắt bước mới và bước worker giao lại; `NO_VALID_OUTPUT` ⟹ `DONE` + `readings=null`, quét lại không chèn; `attempt=2` hỏng ⟹ dừng tới khi đổi lý do; `cold-queue-20` với mock trả 504 ở 105 s lần đầu ⟹ thử lại sau `not_before` 30 s; warm-up gọi một lần sau lúc nghỉ; công tắc tắt khi đã `DONE` ⟹ `OFF`, không `readings`; feedback #4 theo vai (người không giữ bước 403); #3 `total=0` |
| unit                      | `ai-assist/ai-service/ai-service-simulated-client.service.spec.ts` (thêm)                                                                                                     | đầu ra giả lập v2 qua **zod parse** của `ai-contract-v2.types.ts` (không lệch contract)                                                                                                                                                                                                                                                                                                                                                                                             |
| integration               | `test/integration/ai-assist/decision-analysis-group.integration-spec.ts`                                                                                                      | #1 nhóm thiếu `employeeId` 422 `DECISION_ANALYSIS.EMPLOYEE_REQUIRED`; người ngoài dòng 404; Request một người có `employeeId` 422 `VALIDATION_ERROR`; căn cứ của đúng người; #3 mỗi người một dòng, lọc mức theo người                                                                                                                                                                                                                                                              |
| integration               | `test/integration/ai-assist/decision-analysis-roles.integration-spec.ts`                                                                                                      | fixture QĐ-118 (SPEC đợt 4 §11.2): ba vai, không giữ bước 403, không xem được 404, bước giao lại, AI tắt ⟹ S1                                                                                                                                                                                                                                                                                                                                                                       |
| integration               | `test/integration/ai-assist/decision-analysis-model.integration-spec.ts`                                                                                                      | client **mock**: dedup; mức tạm → nặng hơn; ô bị hủy được lưu; giả lập; kẹt 150 s; `retry-once`; `restart` (dòng `PENDING` cũ ⟹ `FAILED` rồi thử lại); hai tiến trình nhận cùng dòng ⟹ một chạy                                                                                                                                                                                                                                                                                     |
| integration (Redis thật)  | `test/integration/ai-assist/ai-account-rate-limit.integration-spec.ts`                                                                                                        | S5 (khuôn `test/integration/platform/redis-rate-limit.integration-spec.ts`)                                                                                                                                                                                                                                                                                                                                                                                                         |
| integration               | `test/integration/ai-assist/invoice-reconciliation.integration-spec.ts`                                                                                                       | (B8) F4 `COMPLETED` cho tệp của hóa đơn + `AI_ENABLED` + công tắc Finance bật ⟹ ba cột, tô `fileMismatch` khi `VERIFIED` khác IT nhập (W5A-10), `NEEDS_CHECK` không tô; nhiều tệp ⟹ tệp `position` nhỏ nhất có bản đọc; `SUBSCRIPTION`/`LICENSE_LOT` ⟹ ô cam kết `null`; công tắc tắt ⟹ hai cột                                                                                                                                                                                     |
| integration               | `test/integration/ai-assist/invoice-reading.integration-spec.ts`                                                                                                              | tệp người khác 404; > 5 MiB 422; công tắc 403; 422 dịch vụ ⟹ `NOT_READABLE`; POST lần hai trả bản cũ                                                                                                                                                                                                                                                                                                                                                                                |
| integration               | `test/integration/budgets/commitment-flags.integration-spec.ts` —                                                                                                             | cờ ở `/budget-commitments` sau duyệt có xác nhận (1.7 và 1.2 trước đó)                                                                                                                                                                                                                                                                                                                                                                                                              |
| http-spec                 | `test/http/ai-assist/decision-analysis.http-spec.ts`, `invoice-reading.http-spec.ts`, `invoice-reconciliation.http-spec.ts`; sửa `test/http/requests/*decision*.http-spec.ts` | shape, mã + status, 422 `VALIDATION_ERROR`, 429 mô tả                                                                                                                                                                                                                                                                                                                                                                                                                               |
| http-spec                 | xóa `queue-summary.http-spec.ts` + ca 404 route đã gỡ                                                                                                                         | S9                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

Model **luôn mock**; ca contract-shape dùng byte thật của bộ vàng.

### 8.2. Repo AI

`AI:tests/test_contract_v2.py`, `test_analysis_app.py`, `test_invoice_app.py`, `test_schema_v2.py`, `test_grammar_contract.py` (`-m modal`), smoke §7.4 (`-m modal`).

### 8.3. LUẬT CỨNG

Chép nguyên **LUẬT CỨNG 1–22** của [CODE-PROMPT đợt 4](../redesign-w4-2026-11-25/CODE-PROMPT.md) (dòng 39–99) vào CODE-PROMPT đợt này (`W4`→`W5A`, thư mục việc →
`docs/reviews/redesign-w5-ai-2026-11-29/`); luật 12 đổi: _"Không AI tự quyết: model không viết câu sự kiện, không hạ mức, không gọi route ghi; xác nhận lần hai là
của người."_; thêm 23 _"Model mock ở mọi test BE; CI BE không gọi Modal."_, 24 _"Không sửa file đợt 6 (§9)."_

---

## 9. Điểm đụng đợt 6 và file gộp

Đợt 6 **rút gọn** (Owner 29/11 tối): `GET /audit-actions` (danh mục + gate), lý do khi đổi tham số vận hành, tải chính sách, `KPI-2`, gói thông điệp vi/en
theo `Accept-Language`, bỏ `K3` ở enum đầu vào. **Không** tách route (hóa đơn, thuê bao, cấp/thu hồi, ngoài quy trình…). Dòng dưới chỉ là file đợt 6 rút gọn và đợt 5
cùng chạm; tên file phía đợt 6 theo SPEC/PLAN đợt 6 khi chốt.

| File / vùng                                                                                                                                                                   | Đợt 6 rút gọn                                                                     | Đợt 5                                                                                                                                                                                                                 | Nguy cơ           | Cách                                                                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Danh mục audit (`audit/`, file danh mục mới) + gate `test/gates/audit-action-catalog.gate-spec.ts`                                                                            | danh mục + gate (đỏ khi action ghi mà chưa đăng ký, hoặc đăng ký mà không ai ghi) | thêm `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN`, `AI_FEEDBACK.RECORDED`; `AI_INVOCATION.*` vẫn được ghi sau T6                                                                                                           | **cao**           | bên vào sau thêm dòng; T6 kiểm gate không đỏ vì action tóm tắt                                                                                      |
| `operating-parameters/*` (`parameter-definitions.policy.ts`, dto/service lý do)                                                                                               | lý do bắt buộc khi đổi tham số                                                    | B6 thêm 2 khóa, B10 gỡ 1 khóa                                                                                                                                                                                         | trung bình        | chỉ phần tử mảng; gộp tay                                                                                                                           |
| `PUT /operating-parameters/{key}` bắt buộc `reason` + helper tham số của đợt 6 (`test/support/operating-parameter-http.ts`)                                                   | đợt 6                                                                             | mọi test/seed bật/tắt công tắc AI                                                                                                                                                                                     | **cao**           | đi qua **một** helper `setAiSwitch` (`test/support/ai-analysis-harness.ts`, B7) gọi helper đợt 6 nếu có; bên vào sau thêm/bỏ `reason` ở đúng chỗ đó |
| `src/cli/seed/steps/ai.steps.ts:21` (`PUT` công tắc)                                                                                                                          | thêm `reason`                                                                     | T6 bỏ phần tóm tắt                                                                                                                                                                                                    | **cao**           | người gộp sau giữ `reason`, bỏ phần tóm tắt                                                                                                         |
| `test/support/ai-summary-harness.ts:150,157`                                                                                                                                  | thêm `reason` vào `PUT`                                                           | T6 **xóa**                                                                                                                                                                                                            | **cao** (sửa/xóa) | file bị xóa: đợt 6 vào trước ⟹ T6 giữ xóa; T6 vào trước ⟹ đợt 6 bỏ phần sửa file này                                                                |
| `test/integration/operating-parameters/operating-parameters-http.integration-spec.ts`                                                                                         | ca lý do                                                                          | B10 gỡ dòng `:173,412`                                                                                                                                                                                                | trung bình        | người gộp giữ cả hai                                                                                                                                |
| `test/http/platform/openapi-presentation.http-spec.ts:291-293`                                                                                                                | đặt **482** = 479 + 3 route mới (SPEC đợt 6 rút gọn)                              | **+4** (7 route mới §6.5 #1–#7 − 3 route gỡ §6.11)                                                                                                                                                                    | chắc chắn         | mỗi gói tự đặt theo công thức (B7 +3, B9 +1, B11 +2, B8 +1, T6 −3); bên gộp sau cộng phần của bên kia ⟹ **486**                                     |
| `test/support/api-coverage-manifest.ts` (+ mảnh nếu đợt 6 tách)                                                                                                               | thêm route mới                                                                    | T6 xóa `:102-104`; gói thêm mảnh `*-w5a-<gói>.ts`                                                                                                                                                                     | trung bình        | xóa ở file đang chứa 3 dòng tóm tắt lúc gộp                                                                                                         |
| Khung **thông điệp vi/en theo `Accept-Language`** cho lỗi + thành công                                                                                                        | đặc tả khung                                                                      | mã mới đợt 5 (`POLICY.CROSS_CHECK_UNCONFIRMED`, `DECISION_ANALYSIS.*`, `INVOICE_READING.*`, `AI.RATE_LIMITED`, thông điệp thành công §6.5)                                                                            | trung bình        | **giả định:** đăng ký vi/en của mọi mã mới vào khung đợt 6 (đợt 6 vào trước) hoặc đợt 6 đưa danh sách mã đợt 5 vào khung (đợt 5 vào trước)          |
| Enum đầu vào bỏ `K3`                                                                                                                                                          | đợt 6 (DTO đầu vào có `provisioningType`)                                         | đợt 5 không thêm/đọc `K3` ở DTO mới                                                                                                                                                                                   | thấp              | —                                                                                                                                                   |
| `policies/**`                                                                                                                                                                 | tải chính sách (`reading/`)                                                       | `checklist/`, `initial/`, `library-content.policy.ts` (W5A-5)                                                                                                                                                         | thấp–trung bình   | capability khác; `library-content` chỉ thêm luật                                                                                                    |
| `openapi.json`, `docs/generated/*`, `test/support/api-*`                                                                                                                      | sinh lại                                                                          | sinh lại                                                                                                                                                                                                              | chắc chắn         | sinh lại ở cổng; file mảnh `*-w5a-<gói>.ts`                                                                                                         |
| `prisma/migrations/*`                                                                                                                                                         | migration lý do tham số (`20261213…`)                                             | `20261215…`                                                                                                                                                                                                           | thấp              | `DB-15`: dải đợt 6 `20261213…` < đợt 5 `20261215…`; chỉ bên vào sau mà thấp hơn migration cuối mới đổi                                              |
| `test/gates/module-graph.gate-spec.ts` `PUBLIC_CONTRACT_EXPORTS` (`:60`)                                                                                                      | có thể thêm facade                                                                | B7 thêm `RequestsDecisionFactsApi`; T6 xóa `RequestsAiSourceApi` (`:232`)                                                                                                                                             | trung bình        | file gộp, chỉ thêm/xóa dòng                                                                                                                         |
| `src/cli/seed/seed-steps.ts`                                                                                                                                                  | có thể thêm bước seed                                                             | T6 bỏ `aiSteps` `:89`, B10 thêm bước                                                                                                                                                                                  | trung bình        | file gộp                                                                                                                                            |
| Gate audit đợt 6 — bảng `AUDIT_ACTION_CALLEES` (dòng `event` trỏ `ai-assist/queue-summary/queue-summary-audit-event.mapper.ts:49`; đợt 6 phân giải lời gọi bằng type checker) | đợt 6 tạo                                                                         | T4 dời mapper sang `invocation/invocation-audit-event.mapper.ts` (`aiInvocationEvent`), B3 `requests/policy-cross-check/cross-check-audit-event.mapper.ts`, B9 mapper `AI_FEEDBACK.RECORDED`, T6 xóa `queue-summary/` | **cao**           | bên vào sau cập nhật `AUDIT_ACTION_CALLEES` theo nơi gọi mới; T6 _Test trước_ kiểm gate xanh                                                        |
| Gate `user-messages` (thông điệp vi/en) của đợt 6                                                                                                                             | đợt 6 tạo                                                                         | mã lỗi mới đợt 5 trên 7 route quyết (`POLICY.CROSS_CHECK_UNCONFIRMED`) và route mới (`DECISION_ANALYSIS.*`, `INVOICE_READING.*`, `AI.RATE_LIMITED`)                                                                   | trung bình        | bên vào sau thêm bản vi/en cho mọi mã mới                                                                                                           |
| Đợt 6 không đụng (đợt 5 sửa)                                                                                                                                                  | —                                                                                 | `requests/group-line-decisions/**`, `devices/public/devices.api.ts`, `licensing/public/licensing-device-activation.api.ts`, `catalog/plan/plan.repo.ts`                                                               | —                 | —                                                                                                                                                   |
| Không bên nào sửa                                                                                                                                                             | —                                                                                 | `requests/purchase-invoice/**` (F4 chỉ dựng thân cho route hiện có)                                                                                                                                                   | —                 | —                                                                                                                                                   |
| `test/support/api-collection-registry-exceptions.ts:54`                                                                                                                       | đợt 6 sửa                                                                         | đợt 5 thêm file mảnh `api-collection-registry-nested-w5a-<gói>.ts` (3 mục `results.mismatches`) cạnh file nested                                                                                                      | thấp              | file khác nhau; gộp spread                                                                                                                          |
| Helper `putOperatingParameter` (`test/support/operating-parameter-http.ts` — SPEC đợt 6 rút gọn), nhóm `audit/action-catalog/` (SPEC đợt 6 rút gọn)                           | đợt 6 tạo                                                                         | `setAiSwitch` gọi `putOperatingParameter`; action mới đăng ký vào `audit/action-catalog/`                                                                                                                             | trung bình        | tên đúng theo đợt 6                                                                                                                                 |
| Envelope thêm `messageText` (gói thông điệp vi/en)                                                                                                                            | đợt 6                                                                             | http-spec mới đợt 5                                                                                                                                                                                                   | trung bình        | http-spec đợt 5 khẳng định `code`, `status`, trường dữ liệu — **không** khẳng định nguyên khối envelope (`toEqual` cả envelope)                     |

## 10. Tự chốt theo nguồn

| #   | Chốt                                                                                                                                     | Căn cứ                                                                                                                         |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| T1  | Không xin số QĐ mới cho phần cắt                                                                                                         | `QĐ-118a` đã có                                                                                                                |
| T2  | `1.2-08`/`1.7-08` giữ `check: 'PERSON'` + registry mã câu                                                                                | thư viện không cho thêm câu `SYSTEM` (`library-content.policy.ts:14-18`)                                                       |
| T3  | Xác nhận cho cặp hết lệch bị bỏ qua                                                                                                      | `QĐ-115aj` chỉ đòi xác nhận cặp lệch                                                                                           |
| T4  | Route mới phẳng; `NESTED_ARRAYS` chỉ ở 3 route quyết nhiều mục                                                                           | SPEC đợt 4 §7.13 đã hứa `mismatches?` trong từng kết quả                                                                       |
| T5  | F4 liên kết hóa đơn qua `documentId` (route nộp hiện có không đổi)                                                                       | không sửa route nộp đợt 6                                                                                                      |
| T6  | Trần F4 5 MiB / 3 trang / 12 000 ký tự; 5–10 MiB ⟹ `INVOICE_READING.FILE_TOO_LARGE`                                                      | W4c §7; trần tệp hệ thống 10 MB                                                                                                |
| T7  | Hạn mức tài khoản đếm cả lần gọi giả lập                                                                                                 | demo giống thật                                                                                                                |
| T8  | Gỡ tóm tắt sau khi thẻ xanh (T6 rồi B10)                                                                                                 | tránh khoảng trống cho FE                                                                                                      |
| T9  | Ngữ cảnh một Request, một phiếu hoặc một Request nhóm                                                                                    | W4c §4 trần 6 = trần phiếu `QĐ-116e`                                                                                           |
| T10 | **Chuyển `ai-assist` lên tầng sau `optimization`** (cùng `dashboards`) — (cũ OQ-W5-1)                                                    | `QĐ-115ag` cho trưởng phòng căn cứ "khuyến nghị ghost seat của phòng"; không module nào import `ai-assist` (`README.md:12-13`) |
| T11 | **Làm cờ Finance ở `/budget-commitments`** — (cũ OQ-W5-7)                                                                                | `QĐ-116aa`; `QĐ-118b` chỉ hoãn Báo cáo ngoại lệ, không hoãn cột này                                                            |
| T12 | **Chạy trong API, BullMQ tùy chọn (T5)** — (cũ OQ-W5-3)                                                                                  | `QĐ-118a` "BullMQ qua outbox làm khi còn thời gian"                                                                            |
| T13 | **Làm phản hồi Hữu ích/Sai** — (cũ OQ-W5-12)                                                                                             | W4c §6.1, §9 (bản thiết kế `QĐ-115ae` chọn làm đầy đủ)                                                                         |
| T14 | **F5 luôn chạy luật; công tắc Finance chỉ bật cột F4** — (cũ OQ-W5-13)                                                                   | `QĐ-115al` "phần luật luôn chạy khi AI tắt"                                                                                    |
| T15 | **F5 làm trước đợt 6** — (cũ OQ-W5-15)                                                                                                   | `QĐ-118a` (F5 hai cột khi chưa có F4); đợt 6 ghi dòng như cũ                                                                   |
| T16 | Thử lại việc model đúng một lần, kẹt 150 s                                                                                               | W4c §3.2 ("thử lại một lần"); `RUN_STUCK_AFTER_MS` sẵn có                                                                      |
| T17 | Lý do gửi nguyên văn; PDF gửi nguyên tệp                                                                                                 | `QĐ-115af`, `QĐ-115ai`, `QĐ-102b`, `QĐ-102c` (§5.1)                                                                            |
| T18 | 400/413 từ dịch vụ ⟹ `AI.INTERNAL_ERROR`                                                                                                 | lỗi do BE dựng ngữ cảnh, không phải đầu ra model                                                                               |
| T19 | **Phiếu/lô có mục lệch ⟹ cả lần gọi không lưu** (mục lệch `CROSS_CHECK_UNCONFIRMED`, mục khác `CROSS_CHECK_PENDING`) — (cũ OQ-W5-2)      | `QĐ-115aj` "lần đầu BE không lưu" cho cả quyết lẻ, lô, phiếu                                                                   |
| T20 | **Ghi `analysisId` vào audit quyết định** — (cũ OQ-W5-9)                                                                                 | W4c §9 dòng 369; `QĐ-115ae` (bản đầy đủ W4c)                                                                                   |
| T21 | **3 mục `NESTED_ARRAYS`** `results.mismatches` — thủ tục Owner duyệt ở cổng 1 (cũ OQ-W5-7)                                               | SPEC đợt 4 §7.13 đã hứa; tiền lệ `W3M-REG`, `W3F-REG` (`DECISIONS.md:374,401`)                                                 |
| T22 | Rate-limit theo tài khoản ở `src/infrastructure/security/` (không `src/core`)                                                            | `docs/rules/module-structure.md:15` — module được import `infrastructure`                                                      |
| T23 | **Vòng chạy tự quét bước 1.2/1.7 đang mở + lưới an toàn khi đọc**; không ghi gì trong tx giao bước, không extension point — (cũ OQ-W5-1) | W4c §3 dòng 119; `QĐ-115ah`; review 1.4 (listener trong tx hủy tx gửi — `requests.extension-points.ts:31`)                     |
| T24 | **Câu 08 chỉ chấm khi có trong phiên bản đang áp; Super Admin xuất bản phiên bản mới** — (cũ OQ-W5-3)                                    | `QĐ-111ao` (Super Admin chỉ soạn và xuất bản phiên bản mới — migration chèn phiên bản trái QĐ); `QĐ-111ap`                     |

---

## 11. Tài liệu phải sửa (sau đợt)

`src/modules/ai-assist/README.md`, `src/modules/requests/README.md`, `docs/rules/module-structure.md` + `scripts/arch/tiers.cjs` + ghi chú ADR-0019 (T10),
`docs/rules/security-jobs.md` (bucket tài khoản), README repo AI; FE API docs `Docs/Figma UI-UX/API-Integration/` (`ai-integration-guide.md`,
`flows/paid-access-request.md`, `flows/purchase-invoice.md`); BRD §6.4 công tắc mới (lượt tài liệu cuối).

---

## 12. Chỗ không chắc / chưa kiểm chứng

1. Đợt 6 rút gọn SPEC 2.0 (SPEC đợt 6 rút gọn) chốt 482 operation, nhóm `audit/action-catalog/`, helper `putOperatingParameter`; khung thông điệp vi/en theo đợt 6 khi code.
2. `LicensingApi` chưa có method danh sách phần mềm phòng / seat Trống theo gói — B6 thêm vào facade sẵn có.
3. ~~Quyền gắn máy có tính _đang giữ_ không~~ — **đã trả lời W5A-8** (tính); còn chưa kiểm: hiệu năng `openPlansOfDevices` khi người giữ nhiều máy.
4. `operating-parameters` xử lý khóa đã gỡ còn dòng DB — B10 kiểm.
5. Spend limit và token có phạm vi trên Modal (E2, E4).
6. Qwen3.5-4B đạt ngưỡng smoke chưa — chưa chạy model.
7. Phiên bản chính sách đang áp trên DB demo chưa có `1.2-08`/`1.7-08` (Tự chốt T24).
8. `W4`, `W4b` chỉ đọc mục lục (W4c thay — W4c dòng 4); `O2` qua SPEC Redis §9.

---

## 13. Đã áp review 1.0

| Mã    | Nội dung review                                                                                                   | Đã áp ở                                                                      |
| ----- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| BL-1  | `request_analyses` unique có điều kiện, kẹt, thử lại một lần, khởi động lại API                                   | §6.4.2, §5.5, S10, §8.1; PLAN T4, B9                                         |
| BL-2  | chế độ chấm `ENFORCE/COLLECT/SKIP` + ánh xạ lỗi phiếu/lô cùng gói                                                 | §6.2(3); PLAN B3 (1.2: lẻ + phiếu), B4 (1.7: lẻ + phiếu + lô)                |
| BL-3  | `.gitattributes -text` bộ vàng hai repo                                                                           | §5.6, §3.2, §7.1(1); PLAN C0                                                 |
| R-1   | danh sách xóa đủ; dời mapper/`RUN_STUCK_AFTER_MS`/chế độ nguồn trước B9; giải trùng T1                            | §6.11 (gỡ sang **T6** làn kỹ thuật), §6.7; PLAN T4, T6, bảng 3.1             |
| R-2   | giữ schema đọc v1                                                                                                 | §6.7                                                                         |
| R-3   | record theo mẫu khóa; 5–10 MiB; ranh giới `sourceText`; ngoại lệ dữ liệu; vàng hóa đơn chỉ shape                  | §5.2, §5.3, §5.1, §5.6, §6.13, T17                                           |
| R-4   | `questionCode`, `mismatches?` trong từng kết quả; tác động FE/mobile; rollout                                     | §6.2(1)(5)(7), §6.2.1; OQ-W5-10 cũ đổi thành OQ-W5-7 (duyệt `NESTED_ARRAYS`) |
| R-5   | trần `confirmations` theo số Request (lô 50)                                                                      | §6.2(5)                                                                      |
| R-6   | đọc theo lô, method mới ở facade sẵn có (25 file)                                                                 | §6.2(2), §6.1, §3.1; PLAN B2                                                 |
| R-7   | luật khóa theo mã câu khi chữ sửa tự do                                                                           | §6.2(1); OQ-W5-10                                                            |
| R-8   | cờ Finance đi trong bộ nhớ qua recorder                                                                           | §6.2(10); PLAN B5                                                            |
| R-9   | route hóa đơn đợt 6 thật (đã thay ở 1.7: dùng route hiện có)                                                      | A2, §6.10, §9                                                                |
| R-10  | enum migration riêng; `invocation_id` nullable; POST F4 lần hai trả bản cũ; chạy tuần tự tự dựng, nhiều instance  | §6.12, §6.4.2, §6.5 #6, §6.10                                                |
| NIT-1 | 400 `CONTEXT_INVALID` không map `AI.OUTPUT_INVALID`                                                               | §5.1, §5.5, T18                                                              |
| NIT-2 | H4 dùng nhãn trong `enum`                                                                                         | §6.4.3 H4, §5.4                                                              |
| NIT-3 | dấu vân tay gồm `stepKind`                                                                                        | §6.4.2, §8.1                                                                 |
| NIT-4 | lý do bỏ `stale`                                                                                                  | §6.4.4                                                                       |
| NIT-5 | poll #1 và rate-limit IP                                                                                          | §6.4.4                                                                       |
| Q     | sắp lại câu hỏi: 6 câu thành Tự chốt; sửa khuyến nghị OQ cũ 11, 14, 4, 2; thêm câu khóa chữ câu, thẻ Request nhóm | §10 T10–T15; QUESTIONS                                                       |

## 14. Đã áp kiểm vòng 2

| #   | Nội dung                                                                                                                                                                                                                                                                                                                                       | Đã áp ở                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| 1   | Kẹt chỉ tính `RUNNING` từ `started_at`; `PENDING` không hết hạn khi hàng còn chạy (hạn riêng 15 phút); hàng ở DB (`SKIP LOCKED`); `23505` khi hai lượt cùng chèn ⟹ đọc lại dòng thắng                                                                                                                                                          | §6.4.2, §5.5, S10; PLAN B9, T4 |
| 2   | Bỏ "Request nhóm truyền `SKIP`" — route nhóm không gọi `decide` (`need-decision.service.ts:98`, `group-need-decision.service.ts:127-137`)                                                                                                                                                                                                      | §6.2(3); PLAN B3               |
| 3   | `.prettierignore` cho bộ vàng; `.gitattributes` repo AI chỉ C0 sở hữu                                                                                                                                                                                                                                                                          | §5.6; PLAN C0, AI-2            |
| 4   | Danh sách xóa/sửa đủ, giao chủ từng file (`requests-ai-source.integration-spec.ts`, `module-graph.gate-spec.ts:232`, `invocation-content-http.integration-spec.ts:199-203`, `ai-service-clients.service.spec.ts:11`, `operating-parameters-http.integration-spec.ts:173,412`, `seed-steps.ts:89`, `openapi-presentation.http-spec.ts:291-293`) | §6.11; PLAN T6, B10, cổng      |
| 5   | `personalHoldingsIn` khóa theo `key` (`requestId`); `similarPlanIdsOf` trần 500/gói, chạm trần ⟹ không chấm                                                                                                                                                                                                                                    | §6.2(2), §8.1; PLAN B2         |
| 6   | `effects.hold(…, flags?)` tùy chọn (`group-spend-hold.service.ts:41`)                                                                                                                                                                                                                                                                          | §6.2(10); PLAN B5              |
| 7   | T3 vào Cổng 1; làn biz lấy code T1/T2/T3/T4 qua `int/redesign-w5a` sau Cổng 1                                                                                                                                                                                                                                                                  | PLAN §1                        |
| 8   | #3 lọc theo mức (`level`)                                                                                                                                                                                                                                                                                                                      | §6.5                           |
| 9   | Đụng đợt 6: `ai-summary-harness.ts` sửa/xóa, `reason` bắt buộc ở `PUT` tham số, `operating-parameters-http`, `openapi-presentation`                                                                                                                                                                                                            | §9                             |
| 10  | "Cùng ứng dụng khác gói" theo chữ Bộ chính sách dòng 143 ⟹ OQ-W5-9 (khuyến nghị tính)                                                                                                                                                                                                                                                          | §6.2(2), §8.1; QUESTIONS       |
| 11  | Rate-limit ở `src/infrastructure` (SPEC và PLAN thống nhất)                                                                                                                                                                                                                                                                                    | T22; PLAN T2                   |
| Q   | OQ-1 khuyến nghị C (A + B, extension point lúc giao bước); OQ cũ 2, 7, 9 ⟹ Tự chốt T19, T21, T20; OQ-5 ghi rõ thu hẹp; OQ-10 viết lại lý lẽ; đánh số lại 1…9                                                                                                                                                                                   | §6.4.1, §10; QUESTIONS         |

## 15. Đã áp kiểm lần 3

| #   | Nội dung                                                                                                                                                                                                                                                                                                                                    | Đã áp ở                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| B-1 | Listener trong tx giao bước (`requests.extension-points.ts:31`) chỉ `INSERT … ON CONFLICT DO NOTHING` vào `analysis_demands` (khuôn `vendor-proposal.repo.ts:63`); căn cứ + dấu vân tay tính ở vòng chạy ngoài tx; việc tự sinh không tính hạn mức; không phát tín hiệu trong tx; giao lại bởi `RequestWorkLoop` (worker) do lưới (A) xử lý | §6.4.1, §6.4.2, §6.6, §6.12 |
| R-1 | Nhận việc là câu tự commit có `AND status='PENDING'`; `finish` có điều kiện `status='RUNNING'` (khuôn `invocation.repo.ts:134-146`); gọi model ngoài mọi tx                                                                                                                                                                                 | §6.4.2                      |
| R-2 | Kẹt: B9 gọi `AiInvocationRepo.expire` cùng tx (người gọi cũ bị T6 xóa)                                                                                                                                                                                                                                                                      | §6.4.2; PLAN B9             |
| R-3 | Tắt tiến trình (dừng nhận + abort), `runOnce`, cờ tắt vòng, đồng hồ tiêm được; vòng ở API (`security-jobs.md:70-78`)                                                                                                                                                                                                                        | §6.4.2; PLAN B9             |
| R-4 | `PUBLIC_CONTRACT_EXPORTS` (`module-graph.gate-spec.ts:60`) là file gộp: B7/B8/B9 thêm, T6 xóa                                                                                                                                                                                                                                               | §9; PLAN §3.2               |
| R-5 | Cổng 2 bỏ "+ T3"                                                                                                                                                                                                                                                                                                                            | PLAN §1                     |
| R-6 | Owner gộp `int` sau T6, làn biz merge trước B10; `seed-steps.ts`, `requests/README.md` là file gộp                                                                                                                                                                                                                                          | §9; PLAN §1, §3.2           |
| Q   | OQ-1 ⟹ T23, OQ-3 ⟹ T24; đánh số lại 1…7                                                                                                                                                                                                                                                                                                     | §10; QUESTIONS              |
| Nit | F4 ưu tiên trong vòng chạy; FE poll khớp hạn `PENDING` 15 phút                                                                                                                                                                                                                                                                              | §6.4.2, §6.4.4              |

## 16. Owner trả lời 29/11

| Mã    | Câu (QUESTIONS bản 1.3)                 | Trả lời                                                                 | Đã áp ở                                    |
| ----- | --------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------ |
| W5A-1 | OQ-W5-1 Request nhóm chấm câu đối chiếu | **B** — có, theo (Request, người của dòng, câu)                         | §6.2(2)(3), §6.2.1, §6.2.2, §8.1; PLAN B12 |
| W5A-2 | OQ-W5-2 áp cho quyết định nào           | **B** — chỉ `APPROVE`; **sửa `QĐ-115aj`** (ghi QĐ ở lượt tài liệu cuối) | §6.2(3)(4)                                 |
| W5A-3 | OQ-W5-3 ngưỡng lý do ngắn               | A — 20 ký tự, hằng số                                                   | §6.3.3                                     |
| W5A-4 | OQ-W5-4 hạn mức F4                      | A — 20 lần/giờ/IT Admin, hằng số                                        | §6.6                                       |
| W5A-5 | OQ-W5-5 chữ câu đối chiếu               | A — thư viện từ chối đổi chữ, vẫn cho bỏ câu                            | §6.2(1); PLAN B1                           |
| W5A-6 | OQ-W5-6 thẻ Request nhóm                | **B** — thẻ theo từng người (`?employeeId=`), #3 mỗi người một dòng     | §6.3.1, §6.5, §6.4.1; PLAN B13             |
| W5A-7 | OQ-W5-7 gói khác cùng ứng dụng          | A — tính `SAME_GROUP_HELD`                                              | §6.2(2); PLAN B2                           |

## 17. Đã áp review 1.4

| Mã    | Nội dung                                                                                                                                                                                                                                                                                                                                                                                                                       | Đã áp ở                                           |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| K1    | `source_revision = <subject_kind>:<subject_id>:<fingerprint>:<attempt>`, actor = người giữ bước lúc nhận việc; test hai Request cùng dấu vân tay                                                                                                                                                                                                                                                                               | §6.4.2, §8.1                                      |
| N1    | `replyNote` vào `requests[]` contract v2 và dấu vân tay, trước C0                                                                                                                                                                                                                                                                                                                                                              | §5.2, §6.4.2; PLAN C0                             |
| 1     | `NO_VALID_OUTPUT` ⟹ `DONE` + `readings=null`; `latestFailed` chặn tới khi dấu vân tay đổi                                                                                                                                                                                                                                                                                                                                      | §6.4.2                                            |
| 2     | `purchase_invoice_readings` thêm `started_at`, `finished_at`, `error_code`, `attempt`, `not_before`                                                                                                                                                                                                                                                                                                                            | §6.4.2, §6.12                                     |
| 3     | Sau nhận việc: một tx chèn `ai_invocations` + nội dung + gán `invocation_id`, rồi mới gọi mạng                                                                                                                                                                                                                                                                                                                                 | §6.4.2                                            |
| 4     | `readings` lưu theo `requestId`/`factCode`/`lineEmployeeId`                                                                                                                                                                                                                                                                                                                                                                    | §6.4.2                                            |
| 5     | Bỏ extension point + `analysis_demands`; vòng tự quét bước mở, bao cả worker                                                                                                                                                                                                                                                                                                                                                   | §6.4.1, T23; PLAN B9, bảng file                   |
| 6     | Chuỗi 200 theo catalog, `label ≤ 500`, cắt theo code point, zod `refine`, vàng ngoài BMP                                                                                                                                                                                                                                                                                                                                       | §5.2, §5.6                                        |
| 7     | Warm-up không chờ sau lúc nghỉ; `not_before` 30 s cho thử lại; mock 504 ở 105 s                                                                                                                                                                                                                                                                                                                                                | §6.4.2, §8.1                                      |
| 8     | `DB-15`, đổi timestamp khi đợt 6 vào trước; chủ bảng ở `architecture-boundaries.gate-spec.ts`; `ADD VALUE` không hoàn tác; không FK chéo                                                                                                                                                                                                                                                                                       | §6.12                                             |
| 9     | PLAN: bỏ `consume` ở B9; S5 ở B11; B5 mang cờ ở `group-spend-hold`                                                                                                                                                                                                                                                                                                                                                             | PLAN B5, B9, B11                                  |
| 10    | Lịch nhánh con `-ai`: bắt đầu B8, lấy B2/T3/T4 qua `int` sau Cổng 1                                                                                                                                                                                                                                                                                                                                                            | PLAN §1.1                                         |
| 11    | Đụng đợt 6: `ai.steps.ts:21`, `api-coverage-manifest.ts`, 499 operation (đã thay ở 1.7–1.8: 482 + 3), helper `operating-parameter-http.ts`                                                                                                                                                                                                                                                                                     | §9                                                |
| 12    | `lineEmployeeId?` trong kết quả chấm và khóa xác nhận                                                                                                                                                                                                                                                                                                                                                                          | §6.2(5); PLAN B1, B2                              |
| 13    | Phiếu/lô chỉ chấm mục đã qua guard; lý do cũ ưu tiên; không lộ tên gói cho mục không giữ                                                                                                                                                                                                                                                                                                                                       | §6.2(8)                                           |
| 14    | Thư viện: đúng chữ chuẩn + `PERSON` mỗi khi mã câu có mặt                                                                                                                                                                                                                                                                                                                                                                      | §6.2(1); PLAN B1                                  |
| 15    | `holdYearStart` mang cờ; tiền năm nay 0 ⟹ chỉ audit                                                                                                                                                                                                                                                                                                                                                                            | §6.2(11)                                          |
| 16    | `flags[]` chỉ cho FINANCE                                                                                                                                                                                                                                                                                                                                                                                                      | §6.2(11)                                          |
| Nhỏ   | 7 route quyết; thẻ nhóm 1.7 = người đã xác nhận nhu cầu; audit/cờ chỉ khi quyết thành công; `hasConfirmedCrossCheck` lần 1.2 APPROVE mới nhất; công tắc tắt ⟹ `OFF`; F5 luật lệch sẵn có, cột cam kết, nhiều tệp; F4 quyền trước hạn mức; dấu vân tay = JSON gửi model, `promptVersion` ngoài; tắt tiến trình trả dòng về `PENDING`, `now()` DB; `EQUIVALENT_ASSESSED` câu mẫu; test feedback theo vai, zod giả lập, `total=0` | §6.2, §6.2.2, §6.4, §6.5, §6.9, §6.10, §5.2, §8.1 |
| W5A-8 | Owner: "đang giữ" gồm cả phần mềm gắn máy (`QĐ-116p`) — facade `DevicesApi`, `LicensingDeviceActivationApi`; cạnh `requests → devices` ở `SAME_TIER`; test máy                                                                                                                                                                                                                                                                 | §6.2(2), §8.1, §9; PLAN B2, T3; QUESTIONS         |

## 18. Đã áp kiểm vòng 2 bản 1.5

| Mã   | Nội dung                                                                                                                                                                                                                                                                                                             | Đã áp ở                                  |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Chặn | Cạnh `SAME_TIER` `requests → devices` chuyển từ T3 sang **B2** (`tiers.cjs`, `module-structure.md`, ghi chú ADR-0019, `arch:graph`); `tiers.cjs` là file gộp; B2 sửa `requests.module.ts` (import `DevicesModule`) và tạo `cross-check-device-bound.integration-spec.ts`; `devicesHeldBy` dùng `RegistryRepo` sẵn có | §6.2(2); PLAN §1, §3.1, §3.2, B2, T3     |
| 1    | `AiInvocationRepo.insertRunning(tx, …)` thay `markRunning` không nhận tx (`invocation.repo.ts:124-131`)                                                                                                                                                                                                              | §6.4.2; PLAN T4                          |
| 2    | Ánh xạ bước → subject (`REQUEST`/`TICKET`/`GROUP`), lọc `hasAnyForSubjects`                                                                                                                                                                                                                                          | §6.4.1; PLAN T4, B6, B9                  |
| 3    | Bước mới trước, nhiều trang mỗi nhịp (trần 10)                                                                                                                                                                                                                                                                       | §6.4.1; PLAN B9                          |
| Nhỏ  | bỏ bước `WAITING`/không người giữ/không tài khoản; nhận việc khi bước đã đóng ⟹ `DONE` + `AI.SOURCE_STALE`; nguồn từng guard của lô/phiếu; Cổng 0 `W5A-1…8`; chữ ký `openStepsAfter`; số operation đợt 6 = 497 (đợt 5 +4 ⟹ 501) — đã thay ở 1.7–1.8 (482 + 3 = 485)                                                  | §6.4.1, §6.4.2, §6.2(8), §9; PLAN §1, B6 |

## 19. Owner W5A-9 (thu hồi) — F5 và cờ Finance làm trong đợt

Owner 29/11: ban đầu hoãn F5 và cờ Finance tới sau buổi báo cáo (bản 1.7–1.8); 29/11 đêm **thu hồi** — cả hai **làm trong đợt 5** (làm từ từ được). Bản 1.9 gỡ nhãn
hoãn, khôi phục B5 (cờ Finance: cột `flags`, M2, `flags?` ở `holdForRequest`/`effects.hold`, recorder, `hasConfirmedCrossCheck`, `holdYearStart`,
`group-spend-hold.service.ts:41`, `flags[]` chỉ FINANCE) và B8 (F5, route #5 `purchaseInvoiceReconciliationGet`, khóa `AI_FINANCE_RECONCILIATION_ENABLED`, cột _tệp ghi_
từ bản đọc F4). Audit `CROSS_CHECK_OVERRIDDEN` giữ ở B3/B4/B12. Số operation đợt 5 **+4** (7 mới − 3 gỡ).

## 20. Đợt 6 rút gọn

Owner 29/11 tối (kỹ thuật, không ghi QĐ): đợt 6 không tách route. Hệ quả cho đợt 5: F4 dùng `purchaseInvoicePreview`/`purchaseInvoiceSubmit` hiện có (A2, §6.10), không còn
chờ đợt 6 — PLAN xếp B11 ngay sau B9; §9 chỉ còn file của đợt 6 rút gọn; số operation đợt 6 = 482, đợt 5 **+4** ⟹ 486 (bản 1.9).

## 21. Đã áp kiểm cuối 1.7

| Mã   | Nội dung                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Đã áp ở                    |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Chặn | T4 dời thêm khỏi `queue-summary/`: `SUMMARY_ERROR_CODES` (`queue-summary.types.ts:14-27`, thêm `AI.QUEUE_EXPIRED`) ⟹ `invocation/invocation-error-codes.ts`; ánh xạ `AI.DISABLED`/`AI.PROVIDER_UNAVAILABLE` sang HTTP (`queue-summary.http-errors.ts:24-37`) ⟹ `invocation/invocation.http-errors.ts`; hàm gập NFKC (`queue-summary-output.policy.ts:207-233`) ⟹ `invocation/text-fold.policy.ts`. T6 thêm bước `git grep -n "queue-summary" src test` rỗng | PLAN T4, T6                |
| 1    | Bỏ khẳng định test của phần hoãn (cờ ở cam kết, F5 qua `documentId`)                                                                                                                                                                                                                                                                                                                                                                                        | §8.1; PLAN B12, B11        |
| 2    | Sót: `flags[]`, "3 khóa", "+4", "B11 ◄ đợt 6"                                                                                                                                                                                                                                                                                                                                                                                                               | PLAN                       |
| 3    | Số operation 482 + 3 = 485 (đã thay ở 1.9: 482 + 4 = 486)                                                                                                                                                                                                                                                                                                                                                                                                   | §9, §12                    |
| 4    | `PUBLIC_CONTRACT_EXPORTS`: B6 thêm `RequestsDecisionFactsApi`; T6 chỉ xóa `RequestsAiSourceApi`                                                                                                                                                                                                                                                                                                                                                             | §6.11; PLAN §3.1, §3.2     |
| 5    | `analysisId` vào audit quyết định 1.7 qua recorder (`spend-decision-recorder.service.ts:71-81`, `spend/spend-decision.policy.ts:66`) — B4; nhóm 1.2 qua `group-need-verdict-writer.service.ts` — B12                                                                                                                                                                                                                                                        | PLAN B4, B12               |
| 6    | PLAN §1.2 một người, một nhánh                                                                                                                                                                                                                                                                                                                                                                                                                              | PLAN §1.2                  |
| 7    | §9: `api-collection-registry-exceptions.ts:54`, `putOperatingParameter`, `audit/action-catalog/`, `messageText`                                                                                                                                                                                                                                                                                                                                             | §9                         |
| Nhỏ  | bản 1.8; `W5A-1…9`; bỏ B8 ở tự rà; W5A-8 đã trả lời; ghi chú lịch sử; tách dòng không đụng; `DocumentService`; F4: `seatPurchaseId`, `purchaseInvoiceResubmit`, #7 IT Admin + người tạo, `netAmount` VND                                                                                                                                                                                                                                                    | §6.5, §6.10, §9, §12; PLAN |

## 22. Đã áp soát cuối 1.9

| Mã     | Nội dung                                                                                                                                                                                                                                                              | Đã áp ở                            |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| W5A-10 | F5 tô lệch _tệp ghi_ ↔ _IT nhập_ khi trường F4 `VERIFIED` khác (tuyệt đối); `NEEDS_CHECK` không tô                                                                                                                                                                    | §6.9, §8.1; PLAN B8                |
| W5A-11 | F4 chỉ điền sẵn hóa đơn một dòng; nhiều dòng ⟹ hiện danh sách để IT nhập; bỏ ô _Đơn vị xuất hóa đơn_ (sửa chữ `QĐ-115ai` ở lượt tài liệu cuối)                                                                                                                        | §6.10; PLAN B11                    |
| 1      | operationId nhóm duyệt chi `spendApprovalLineDecide` (`group-lines.controller.ts:143`)                                                                                                                                                                                | §6.2.1, §6.2.2; PLAN B12           |
| 2      | Mỗi gói tự đặt số operation theo công thức (B7 +3, B9 +1, B11 +2, B8 +1, T6 −3); gộp đợt 6 ⟹ 486                                                                                                                                                                      | §9; PLAN; CODE-PROMPT              |
| 3      | Gate audit `AUDIT_ACTION_CALLEES`; gate `user-messages`                                                                                                                                                                                                               | §9; PLAN T6                        |
| 4      | B5 thêm `year-start-commitments-batch.service.ts:135`, `commitment.service.ts:317`; vào `-req`                                                                                                                                                                        | PLAN §1.1, §3.1                    |
| 5      | Ca F5 qua `documentId` sang B8 + ca ba cột/nhiều tệp/`null`                                                                                                                                                                                                           | §8.1; PLAN B8, B11                 |
| Nhỏ    | trạng thái; dải migration đợt 6 `20261213…`; bỏ số dòng `W6:`; CODE-PROMPT dẫn đúng mục; `hasConfirmedCrossCheck` ở B1; audit chỉ `DECIDED`+`APPROVED`; `FAILED`/`NO_VALID_OUTPUT` của F4; cột tệp cần `AI_ENABLED`; `assigneeAppUserId`; người xét = người thụ hưởng | §6.2, §6.9, §6.10, §6.12, §9; PLAN |
