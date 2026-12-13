# DOCS-CHANGES — budget-review-v2 (viết theo code đã ghép, 04/12/2026)

Danh sách tài liệu phải đồng bộ **sau khi merge vào `dev`**. Không thuộc lane code. Số QĐ chốt ở lượt đồng bộ.

## 1. Quyết định (đề xuất `QĐ-122a…e`)

- (a) Chỉ rà soát quý (tháng 3/6/9); thay phần chốt tháng của `QĐ-111ae`; làm rõ `QĐ-116bc`; đóng quý tính lại seat-tháng ba tháng.
- (b) Điều chỉnh chỉ _Chuyển_, Finance thực hiện bằng mã email, Người duyệt chi chỉ xem và được báo; thay `QĐ-111ag`; sửa `QĐ-114a`, `QĐ-97a` (bỏ _Giảm Trần năm_).
- (c) Đề nghị _Chuyển_ hai chiều của trưởng phòng (`GIVE`/`ASK`).
- (d) Mã email của Finance cho ký quý, chuyển, ban hành.
- (e) MF-4: Duyệt ⟹ chờ ban hành ⟹ Finance ban hành; sửa `QĐ-111ad`, `QĐ-97c`; `SoD-8` chỉ còn cho phiên bản.

## 2. BRD, sơ đồ, US/UC, ERD

- BRD `FR-5.15` (thêm bước ban hành), `FR-5.17` (chỉ quý, đèn xem lúc nào cũng được), `FR-5.18` (chỉ _Chuyển_, mã email, đề nghị).
- `MF-4-annual-department-budget-setting` (B6 Finance ký ban hành; bỏ "duyệt điều chỉnh" ở làn Người duyệt chi); `SBF-11-period-cost-attribution` (C1/C3 theo quý; C5 Finance thực hiện _Chuyển_; nhánh đề nghị).
- SM phiên bản thêm `APPROVED_AWAITING_ISSUE`; SM điều chỉnh; ERD thêm `confirmation_challenges`, `budget_adjustment_requests`.
- US/UC EP-06, EP-12 (ký, điều chỉnh, ban hành).

## 3. Ca ma trận (`docs/reviews/audits/case-matrix-2026-12-03/CASE-MATRIX-A.md`)

Theo SPEC §10: SBF-11 C1/C3/C4/C5 theo quý + mã email; bỏ ca Người duyệt chi quyết điều chỉnh (thay bằng `DECISION_RETIRED` và Finance từ chối đề nghị); `NOT_A_QUARTER_MONTH`; `KIND_RETIRED`; ca đề nghị `GIVE`/`ASK`; MF-4 B5/B6 và `MF4-E-022`; `MF4-E-009` bỏ _Giảm Trần năm_.

## 4. Mô tả API cho FE (`Docs/Figma UI-UX/API-Integration/flows/in-year-budget-review.md`, `annual-budget.md`)

| Route                                                                                                  | Điều FE phải biết                                                                                                                             |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /v1/budget-review-periods`                                                                       | `month` chỉ 3/6/9; khác ⟹ 422 `BUDGET_REVIEW.NOT_A_QUARTER_MONTH`                                                                             |
| `POST /v1/budget-review-periods/{id}/confirmation-challenges` (mới)                                    | gửi mã ký quý                                                                                                                                 |
| `POST /v1/budget-review-periods/{id}/signature`                                                        | body bắt buộc thêm `challengeId, code, statementVersion, statementAccepted`                                                                   |
| `GET /v1/budget-review-figures` (mới)                                                                  | đèn giữa hai quý; `asOfMonth`, `asOf`; Manager chỉ phòng mình                                                                                 |
| `POST /v1/budget-adjustments/confirmation-challenges` (mới)                                            | body chuyển không trường mã                                                                                                                   |
| `POST /v1/budget-adjustments`                                                                          | chỉ `TRANSFER`; thêm `adjustmentRequestId?` + 4 trường mã; trả `APPROVED` ngay; đổi nội dung sau khi xin mã ⟹ `CONFIRMATION.SUBJECT_MISMATCH` |
| `POST /v1/budget-adjustments/{id}/decision`                                                            | deprecated, luôn 409 `BUDGET_ADJUSTMENT.DECISION_RETIRED`                                                                                     |
| `POST/GET /v1/budget-adjustment-requests`, `POST …/{id}/decline` (mới)                                 | đề nghị của trưởng phòng; mã lỗi `BUDGET_ADJUSTMENT_REQUEST.*`                                                                                |
| `POST /v1/budget-versions/{id}/decision`                                                               | `APPROVE` ⟹ `APPROVED_AWAITING_ISSUE`; mọi bộ lọc/enum trạng thái phiên bản thêm giá trị này                                                  |
| `POST /v1/budget-version-issuances/confirmation-challenges`, `POST /v1/budget-version-issuances` (mới) | một mã cho nhiều phiên bản; tất cả hoặc không; 409 `BUDGET_VERSION.NOT_AWAITING_ISSUE`                                                        |

Mã lỗi chung của mã email: `CONFIRMATION.STATEMENT_NOT_ACCEPTED|STATEMENT_OUTDATED|CODE_INVALID|CODE_EXPIRED|CODE_LOCKED|SUBJECT_MISMATCH` (422), `RATE_LIMITED` (429), `NO_LOGIN_EMAIL` (409). Mỗi người và mục đích chỉ một mã còn hiệu lực: xin mã mới đóng mã cũ.

Thông báo mới: `BUDGET_QUARTER_REVIEW_HEAD`, `BUDGET_ADJUSTMENT_TRANSFERRED`, `BUDGET_ADJUSTMENT_REQUEST_SUBMITTED`, `BUDGET_ADJUSTMENT_REQUEST_ANSWERED`, `BUDGET_VERSION_ISSUED`.

## 5. Sau merge

Deploy rồi `seed:reset` (Q-3: dữ liệu cũ; D-L4-5: chữ `POL-MF4`).
