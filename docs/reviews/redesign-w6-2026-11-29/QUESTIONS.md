# Câu hỏi Owner — Đợt 6 rút gọn (29/11/2026, bản 2.2)

> **Bản 2.2 (29/11 đêm, soát cuối 2.1):** thêm hai trả lời Owner `W6A-24` (gate audit dùng type checker) và `W6A-25` (FE web + mobile gửi `Accept-Language` cho mọi request); `OQ-W6-20` đóng (shape A, thiếu header ⟹ `vi`); **không còn câu mở**.
>
> **Bản 2.1 (29/11 đêm, kiểm cuối 2.0):** `OQ-W6-20` thêm câu con về ngôn ngữ mặc định khi thiếu `Accept-Language` (tác động của bảng tra theo `code`); `W6A-18` ghi rõ phần `KIND_MISMATCH` không áp; "Câu còn mở" trỏ §7.6. Không có trả lời Owner mới.
>
> **Bản 2.0 (29/11 tối):** Owner đổi hướng — **đợt 6 rút gọn**, không tách route nào (SPEC 2.0, PLAN 2.0). Bảng _Đợt 6 rút gọn_ dưới đây ghi từng trả lời/câu cũ **còn áp** hay **không áp**; phần sau (bản 1.1–1.3) giữ nguyên làm lịch sử,
> mỗi dòng đọc kèm cột trạng thái. Không còn câu mở: **OQ-W6-20** Owner trả lời 29/11 đêm — thiếu `Accept-Language` ⟹ **tiếng Việt** (mặc định A).

## Đợt 6 rút gọn — trạng thái từng trả lời (Owner 29/11 tối)

| Mã                                         | Nội dung                                                                                                                                                                                                                                                                                   | Trạng thái                                                                                                                    | Chỗ           |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | ------------- |
| W6A-1, W6A-2                               | route hóa đơn theo Request / hóa đơn thuê bao                                                                                                                                                                                                                                              | **không áp — đợt 6 rút gọn**                                                                                                  | —             |
| W6A-3                                      | không đổi `subscriptionCreate`                                                                                                                                                                                                                                                             | nhất quán (không đổi)                                                                                                         | SPEC §2.2     |
| W6A-4, W6A-5                               | sửa thuê bao bỏ 3 field; `expectedUpdatedAt`                                                                                                                                                                                                                                               | **không áp — đợt 6 rút gọn**                                                                                                  | —             |
| W6A-6, W6A-7, W6A-8                        | `KIND_MISMATCH`; gia hạn; vai ca ngoài quy trình                                                                                                                                                                                                                                           | **không áp — đợt 6 rút gọn**                                                                                                  | —             |
| W6A-9, W6A-21                              | bỏ `licenseKeyImport`, `planWorkspaceProfileSet`; thứ tự ghi workspace                                                                                                                                                                                                                     | **không áp — đợt 6 rút gọn**                                                                                                  | —             |
| W6A-10                                     | dọn tạo gói (`k4`, bỏ `pricingModel`)                                                                                                                                                                                                                                                      | **không áp — đợt 6 rút gọn** (chỉ còn bỏ `K3` ở đầu vào, xem W6A-18/W6A-20)                                                   | —             |
| W6A-12                                     | `KPI-2` Super Admin đọc, cửa sổ theo ngày cấp xong, một mẫu mỗi Request                                                                                                                                                                                                                    | **áp**                                                                                                                        | SPEC §7.4     |
| W6A-15                                     | chữ QĐ                                                                                                                                                                                                                                                                                     | **không áp — đợt 6 rút gọn**                                                                                                  | —             |
| W6A-16                                     | seed                                                                                                                                                                                                                                                                                       | áp một phần: chỉ `ai.steps.ts:21` (thêm `reason`)                                                                             | SPEC §10.3    |
| W6A-17                                     | action audit dựng động / ghi từ `src/cli`                                                                                                                                                                                                                                                  | **áp**                                                                                                                        | SPEC §7.1     |
| W6A-18                                     | bỏ `K3` ở mức API                                                                                                                                                                                                                                                                          | **áp** (làm rõ bởi W6A-20); phần `KIND_MISMATCH` (task/gói `K3` cũ ⟹ 409 trên route hoàn tất) **không áp** — không tách route | SPEC §7.5     |
| W6A-MSG                                    | thông điệp vi/en                                                                                                                                                                                                                                                                           | **áp** (kèm mã chung `VALIDATION_ERROR`, `AUTHORIZATION.FORBIDDEN`, 401, 503, 400/413/415)                                    | SPEC §7.6     |
| W6A-20                                     | `K3` chỉ bỏ ở enum đầu vào, response giữ                                                                                                                                                                                                                                                   | **áp**                                                                                                                        | SPEC §7.5     |
| W6A-22                                     | `KPI-2` Request tiếp tục theo lần duyệt cuối                                                                                                                                                                                                                                               | **áp**                                                                                                                        | SPEC §7.4     |
| W6A-23                                     | `KPI-2` ca `STEP_NOT_REQUIRED` đếm riêng                                                                                                                                                                                                                                                   | **áp**                                                                                                                        | SPEC §7.4     |
| W6A-24                                     | gate danh mục audit dùng type checker (`ts.createProgram`, `getResolvedSignature().declaration`), union literal, tham số chuyển tiếp, `AUDIT_ACTION_NON_WRITERS`, đủ 5 họ động, `COST_CENTER_ACTION` miễn luật (2), ~339 action, `resourceTypes` do người nhập; C-AUD có thể M+            | **áp**                                                                                                                        | SPEC §7.1     |
| W6A-25                                     | FE web + mobile gửi `Accept-Language` cho mọi request (interceptor lấy ngôn ngữ i18n); API description/changelog đợt 6 ghi việc FE (sinh lại type Orval: `messageText` bắt buộc, mock FE có thể lỗi kiểu); `use-api-write.ts:39` theo `code`, `department-form.tsx:196` in `error.message` | **áp**                                                                                                                        | SPEC §7.6, §9 |
| OQ-W6-1 … OQ-W6-10, OQ-W6-15, OQ-W6-19     | câu tách route / chữ QĐ / thay `planWorkspaceProfileSet`                                                                                                                                                                                                                                   | **không áp — đợt 6 rút gọn**                                                                                                  | —             |
| OQ-W6-11, 13, 14 (tự chốt T-W6-17, 18, 19) | danh mục kèm nhãn; HTML không thư viện; PR hóa đơn sớm                                                                                                                                                                                                                                     | T-W6-17, T-W6-18 **áp**; T-W6-19 không áp (không có PR hóa đơn sớm)                                                           | SPEC §14      |
| OQ-W6-12, 16, 17, 18                       | `KPI-2`; seed; action động; `K3`                                                                                                                                                                                                                                                           | **áp** theo các dòng W6A-12/16/17/18 ở trên                                                                                   | —             |
| OQ-W6-20                                   | shape thông điệp vi/en                                                                                                                                                                                                                                                                     | **Owner 29/11: A — thiếu header ⟹ `vi`**                                                                                      | SPEC §7.6     |

## Owner trả lời 29/11 (bản 1.2–1.3, lịch sử — xem cột trạng thái ở bảng trên)

| Mã      | Câu                                                                                                                               | Owner chọn                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Áp vào                               |
| ------- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| W6A-1   | OQ-W6-1 route hóa đơn theo Request                                                                                                | **A** — 3 route, route Request tên `request`, nhận như nay                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | SPEC §7.2                            |
| W6A-2   | OQ-W6-2 hóa đơn thuê bao                                                                                                          | **A** — giữ `subscriptionLineIds`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | SPEC §7.2                            |
| W6A-3   | OQ-W6-3 khai thuê bao                                                                                                             | **C** — không đổi `subscriptionCreate` ở đợt 6 (demo gần, FE nối được); C-SUBC không chạy, ghi backlog                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | SPEC §2.2, §7.5                      |
| W6A-4   | OQ-W6-4 sửa thuê bao                                                                                                              | **A** — bỏ 3 field; giá/min giữ (vì W6A-3 = C)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | SPEC §7.6                            |
| W6A-5   | OQ-W6-5 `expectedUpdatedAt`                                                                                                       | **A** — chỉ route sửa trường                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | SPEC §7.6; chữ QĐ                    |
| W6A-6   | OQ-W6-6 mã gọi nhầm kiểu                                                                                                          | **A** — 409 `…KIND_MISMATCH`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | SPEC §6, §7.1, §7.4, §7.9            |
| W6A-7   | OQ-W6-7 gia hạn                                                                                                                   | **A** — tiếp tục bắt buộc `lines[]`, hủy route riêng, kỳ 0 dòng chỉ hủy; spec đặc tả xanh trước                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | SPEC §7.7                            |
| W6A-8   | OQ-W6-8 vai ca ngoài quy trình                                                                                                    | **A** — guard                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | SPEC §7.3                            |
| W6A-9   | OQ-W6-9 route cũ đợt trước                                                                                                        | **A** — **bỏ** `licenseKeyImport`, `planWorkspaceProfileSet` ở đợt 6 (gói S, mọi caller FE/seed/test/manifest)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | SPEC §7.14 (W6-14); câu con OQ-W6-19 |
| W6A-10  | OQ-W6-10 dọn tạo gói                                                                                                              | **A** — **làm** ở đợt 6 (một route, field `K4` vào object con)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | SPEC §7.15 (W6-15)                   |
| W6A-12  | OQ-W6-12 `KPI-2`                                                                                                                  | **A**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | SPEC §7.11                           |
| W6A-15  | OQ-W6-15 chữ QĐ                                                                                                                   | viết lại theo các trả lời (mục OQ-W6-15 dưới)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | —                                    |
| W6A-16  | OQ-W6-16 seed                                                                                                                     | **A**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | SPEC §10.3                           |
| W6A-17  | OQ-W6-17 action audit dựng động                                                                                                   | **A**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | SPEC §7.8                            |
| W6A-18  | OQ-W6-18 `K3`                                                                                                                     | **bỏ `K3` ở mức API**, giữ enum DB: không tạo/chọn được `K3`; task/gói `K3` cũ ⟹ 409 `KIND_MISMATCH` `actual: 'K3'`; không migration; làm chung gói dọn tạo gói                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | SPEC §7.15                           |
| W6A-MSG | (gói mới)                                                                                                                         | thông điệp vi/en theo `Accept-Language` cho lỗi + thành công, viết lại câu cho route đợt 6 + luồng Request/phiếu/quyết nhu cầu/duyệt chi; còn lại nợ đợt 8; cỡ M, sau khi gộp hoặc tách file rõ                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | SPEC §7.16 (W6-16); câu con OQ-W6-20 |
| W6A-20  | `K3` (làm rõ `W6A-18`)                                                                                                            | **chỉ bỏ ở enum ĐẦU VÀO** (thân, query). **GIỮ** ở response, kèm mô tả "giá trị cũ" (`provisioning.dto.ts:236`, `offboarding.dto.ts:238`, `expiry.dto.ts`, `my-software.dto.ts`, và bản đầu ra của `plan.dto.ts:14` — tách const đầu vào/đầu ra). Ca F §7.15 chỉ đếm enum đầu vào. `offboarding-departure.integration-spec.ts:286-290` giữ xanh                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | SPEC §7.15; PLAN C-PLAN              |
| W6A-21  | OQ-W6-19 thay `planWorkspaceProfileSet`                                                                                           | **A** + ghi rõ thứ tự cho FE: tăng giới hạn ⟹ `PATCH` trước; giảm ⟹ `PUT admins` trước; nêu ca hiếm không làm được trực tiếp (FE đi qua trạng thái trung gian); **không thêm route**; test thêm ca "giảm" (`workspace.service.ts:190-193`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | SPEC §7.14 ca D; PLAN C-LEGACY       |
| W6A-22  | `KPI-2` — Request gia hạn                                                                                                         | mốc = **lần duyệt cuối** (bước nhu cầu/chi) vì Request tiếp tục không ghi `grant_completed_at` (`renewal-apply.service.ts:83` chỉ `setState`); lọc cửa sổ theo ngày đó; hiện riêng (`QĐ-94m`(9))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | SPEC §7.11; PLAN C-KPI2              |
| W6A-23  | `KPI-2` — bước chờ kết thúc bằng `STEP_NOT_REQUIRED` (người xin lên trưởng phòng — `requester-head-conversion.service.ts:62-100`) | chấp nhận **không trừ**; **đếm riêng** số ca trong response                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | SPEC §7.11; PLAN C-KPI2              |
| W6A-24  | gate danh mục audit                                                                                                               | **Owner:** dùng **type checker** (`ts.createProgram`, `getResolvedSignature().declaration` để biết đúng hàm được gọi — so tệp + tên với bảng); đối số kiểu union literal ⟹ lấy các giá trị; chấp nhận đối số là tham số `action` chuyển tiếp của một hàm có trong bảng; danh sách miễn `AUDIT_ACTION_NON_WRITERS` (`firstAfterField` `audit.repo.ts:40`/`audit.api.ts:37`, `ruleFor`/`needsOf` `request-status-rules.policy.ts:39,44`, `act` `cli/seed/steps/budget.steps.ts:47`…); khai đủ họ động gồm `BUDGET_ADJUSTMENT.${…}`, `BUDGET_VERSION.${…}`, `PROVISIONING_TASK.${…}` + 2 họ đã có; `COST_CENTER_ACTION` miễn luật "không ai ghi"; xử lý `transition`/`note`/`changed`/`systemChanged` gọi từ tệp khác (19 lời gọi) và `record` trùng `this.audit.record` qua phân giải khai báo; ~339 action; `resourceTypes` do người nhập; C-AUD có thể M+ | SPEC §7.1; PLAN C-AUD                |
| W6A-25  | FE và `Accept-Language`                                                                                                           | **Owner:** FE web + mobile gửi `Accept-Language` cho **mọi** request (interceptor lấy ngôn ngữ i18n); ghi vào API description/changelog đợt 6 là việc của FE cùng lúc sinh lại type (Orval: `messageText` bắt buộc, mock FE có thể lỗi kiểu); FE `use-api-write.ts:39` xử lý theo `code`, `department-form.tsx:196` in `error.message`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | SPEC §7.6, §9; PLAN M-MSG            |

Kiểm code cho W6A-9 (`licenseKeyImport` nhận `subscriptionId`): route cũ gọi đúng `LicenseLotKeyImportService.import` với id lô = `subscriptionId`, chỉ
nhận lô cũ (`license-key.service.ts:78-87`, `license-lot-key-import.service.ts:125-133`); lô cũ có **cùng id** với thuê bao `PERPETUAL`
(`20261203000200_w3_license_lots/migration.sql:128-130`); thuê bao `K4` mới không tạo được ⟹ **không mất đường nhập khóa nào**, không cần câu.
`planWorkspaceProfileSet` có hai chỗ khác route thay ⟹ OQ-W6-19 (đã đóng bằng `W6A-21`).

## Câu còn mở

Không còn. `OQ-W6-20` đã đóng (Owner: shape A — thêm `messageText`, `error.message` theo ngôn ngữ, `code` giữ; thiếu `Accept-Language` ⟹ `vi`; FE gửi header cho mọi request — W6A-25).

## OQ-W6-19 — Thay `planWorkspaceProfileSet` bằng `/workspaces` (KHÔNG ÁP — đợt 6 rút gọn; từng đóng bằng `W6A-21`)

Route cũ (`catalog/plan/plan-workspace.service.ts:93-210`) ghi admin + hồ sơ workspace trong **một** tx, kiểm giới hạn một lần theo giới hạn **mới**, và
**tự tạo** workspace mang tên hãng khi hãng chưa có (`workspace/workspace-for-subscription.service.ts:83-110`). Route thay: `POST /workspaces`,
`PATCH /workspaces/{id}`, `PUT /workspaces/{id}/admins` — ba lời gọi, mỗi lời một tx; luật ≥ 2 IT Admin có ở `PUT admins` (`WORKSPACE.ADMINS_TOO_FEW`).

- **A (Owner chọn):** chấp nhận: FE tạo workspace nếu chưa có → `PATCH` (giới hạn, hồ sơ) → `PUT admins`. Lỗi giữa chừng để lại bước đã ghi (người dùng gửi
  lại bước sau). Không luật mới, **không thêm route**. Thứ tự ghi vào mô tả OpenAPI của ba route và API description, theo cách hai route kiểm giới hạn:
  `PATCH` kiểm **admin hiện có** với giới hạn **mới** (`workspace.service.ts:190-193`); `PUT admins` kiểm **admin mới** với giới hạn **hiện có**
  (`workspace.policy.ts:43`). Vì vậy: **tăng** giới hạn (kèm thêm admin vượt giới hạn cũ) ⟹ `PATCH` trước, `PUT admins` sau; **giảm** giới hạn (kèm bớt admin) ⟹
  `PUT admins` trước, `PATCH` sau. **Ca hiếm không làm được trực tiếp:** vừa tăng giới hạn này vừa giảm giới hạn kia và đổi vai giữa chủ sở hữu/quản trị (ví dụ
  giới hạn chủ sở hữu 3 ⟹ 1 và quản trị 1 ⟹ 3, đổi hai người từ chủ sở hữu sang quản trị): `PATCH` trước vi phạm giới hạn mới, `PUT admins` trước vi phạm giới hạn
  cũ ⟹ FE đi qua một trạng thái trung gian (`PATCH` chỉ phần tăng, `PUT admins`, rồi `PATCH` phần giảm); API description nói rõ.
- B: thêm một route gộp trên workspace (`PUT /workspaces/{id}/profile` một tx) — thêm operation, luật ghép mới. _Không chọn._
- C: giữ `planWorkspaceProfileSet` (trái W6A-9). _Không chọn._

## OQ-W6-20 — Shape thông điệp vi/en (ĐÃ ĐÓNG — Owner chọn A; thiếu header ⟹ `vi`)

- **A (khuyến nghị):** chỉ thêm — lỗi: `error.message` theo `Accept-Language` (`vi` mặc định), `code` giữ; thành công: `message` vẫn là khóa, **thêm**
  `messageText`; header `Content-Language`. FE đang đọc `message` khóa không gãy.
- B: thành công đổi `message` thành câu, thêm `messageCode` — phá vỡ mọi màn đọc khóa.
- C: chỉ lỗi, không thành công (trái yêu cầu Owner "cả lỗi và thành công").

**Câu con (bản 2.1) — ngôn ngữ khi thiếu `Accept-Language`.** Bảng thông điệp tra theo `code` nên mã chung (`VALIDATION_ERROR`, `AUTHORIZATION.FORBIDDEN`, 401, 503, 400/413/415/429) ra tiếng Việt trên **mọi** route khi không gửi header, vì mặc định `vi` (`request-locale.decorator.ts:6`, chữ Owner "mặc định tiếng Việt" — W6A-MSG).
Hệ quả: mọi test/FE đang đọc `error.message` tiếng Anh của mã chung đổi (danh sách ở SPEC §10.1: `data-import`, `identity-access`, `device-activation`, `src/infrastructure/http/*`, `demo-api-client.spec.ts`…).

- **V (Owner chọn):** thiếu header ⟹ `vi` (đúng W6A-MSG); test cũ gửi `Accept-Language: en` hoặc đổi kỳ vọng.
- E (_không chọn_): thiếu header ⟹ giữ tiếng Anh như nay; chỉ `Accept-Language: vi` ra tiếng Việt — ít test đổi nhất nhưng FE phải gửi header để thấy tiếng Việt, trái chữ "mặc định tiếng Việt". Chọn E ⟹ sửa `DEFAULT_LOCALE` của bộ chọn cho riêng envelope (không đổi thông báo trong hộp thư đang dùng `vi`).

---

## Lịch sử các câu đã trả (bản 1.1, giữ để tra lý do)

### Tóm tắt bản 1.1

| Mã       | Câu                                                                                           | Khuyến nghị                                            | Mặc định khi chưa trả    | SPEC                 |
| -------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------ | -------------------- |
| OQ-W6-1  | Route hóa đơn theo Request tên `request` (mọi Request như hôm nay) hay `personal` (chỉ `K1`)? | **A** `request`                                        | A                        | §7.2                 |
| OQ-W6-2  | Hóa đơn thuê bao giữ `subscriptionLineIds[]` + một số lượng/giá (`QĐ-118d`)?                  | **A** giữ                                              | A                        | §7.2                 |
| OQ-W6-3  | Khai thuê bao: bỏ đường một gói / chỉ bỏ `kind` / không đổi?                                  | **C** không đổi đợt này                                | **C**                    | §7.5                 |
| OQ-W6-4  | Sửa thuê bao: bỏ 3 field đã bị từ chối (giá/min chỉ bỏ khi OQ-W6-3 = A)?                      | **A**                                                  | A                        | §7.6                 |
| OQ-W6-5  | `expectedUpdatedAt` bắt buộc chỉ ở route sửa trường (`PATCH /subscriptions/{id}`)?            | **A** (sửa chữ `QĐ-115ar`)                             | A                        | §7.6                 |
| OQ-W6-6  | Gọi route của kiểu khác: mã mới 409 `…KIND_MISMATCH`?                                         | **A**                                                  | A                        | §6, §7.1, §7.4, §7.9 |
| OQ-W6-7  | Gia hạn: route tiếp tục chỉ `lines[]`, hủy tách route; kỳ 0 dòng chỉ còn hủy?                 | **A** (có spec đặc tả trước)                           | A                        | §7.7                 |
| OQ-W6-8  | Ca ngoài quy trình: vai ở guard (403 chung) thay `FINANCE_ONLY`/`IT_ADMIN_ONLY`?              | **A**                                                  | A                        | §7.3                 |
| OQ-W6-9  | Giữ `licenseKeyImport`, `planWorkspaceProfileSet` tới backlog Prompt 4+6?                     | **B** giữ (ghi vào chữ QĐ)                             | B                        | §2.2                 |
| OQ-W6-10 | Hoãn dọn field `planCreate`/`planUpdate` (vế đã chốt của `QĐ-115am`)?                         | **B** hoãn (ghi vào chữ QĐ)                            | B                        | §2.2                 |
| OQ-W6-12 | `KPI-2`: Super Admin đọc; cửa sổ theo ngày cấp xong; một mẫu mỗi Request?                     | **A**                                                  | A                        | §7.11                |
| OQ-W6-15 | Duyệt chữ QĐ đợt 6 (sửa `QĐ-118b`(4), `QĐ-115am`, `QĐ-115ar`)                                 | **A**                                                  | — (chỉ ghi sổ khi duyệt) | —                    |
| OQ-W6-16 | Seed: mỗi gói sửa tối thiểu lời gọi seed của route mình?                                      | **A**                                                  | A                        | §10.3                |
| OQ-W6-17 | Action audit dựng động và action ghi ngoài `src/modules`: đăng ký thế nào?                    | **A** liệt kê giá trị cụ thể + họ động khai nguồn enum | A                        | §7.8                 |
| OQ-W6-18 | Task `K3` cũ trên route hoàn tất mới?                                                         | **A** `KIND_MISMATCH` ở mọi route                      | A                        | §7.1                 |

Đã chuyển thành _Tự chốt_: OQ-W6-11 ⟹ T-W6-17 (`QĐ-118b` đòi danh mục **kèm nhãn**), OQ-W6-13 ⟹ T-W6-18 (luật cấm dependency mới), OQ-W6-14 ⟹ T-W6-19
(handoff `coordinator-2026-11-28` §2 _PR / merge_).

---

## OQ-W6-1 — Route hóa đơn theo Request

**Hiện trạng.** `link.requestId` không chỉ là `K1`: `purchase-invoice-plan.service.ts:137-166` nhận Request mọi kiểu — `K1`; `K2` khi Request chưa có
lần mua seat (`ensureNoK2SeatPurchase` `:177-186`, có lần mua ⟹ 409 `SEAT_PURCHASE_REQUIRED`); `K4` qua lô của Request (`loadUninvoicedRequestLot`
`:168-175`). V5/W5-scope gọi route này _cá nhân_ vì giả định Request = `K1`.

| Phương án                                                                                                                       | Hệ quả                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| **A** `POST /purchase-invoices/request` (+ `/preview`): `requestId`, `provisioningTaskId?` + đầu hóa đơn; nhận đúng tập hôm nay | Không luật mới; tên nói đúng thứ route nhận                                                              |
| B `/personal` chỉ `K1`; Request `K4` ⟹ `license-lot`, Request `K2` ⟹ `subscription`                                             | **Luật mới** (từ chối kiểu khác, mã mới); chưa chứng minh đường lô cho lô `REQUEST` ra cùng nhãn/cờ/tiền |
| C path `/personal` nhưng nhận như A                                                                                             | Tên sai với `K2`/`K4`                                                                                    |

**Khuyến nghị A.** Owner muốn giữ chữ _cá nhân_ ⟹ C.

## OQ-W6-2 — Hóa đơn thuê bao: dòng

`QĐ-118d` (PR hóa đơn đợt 3) **đã thay** chữ W5-scope "`subscription` (`lines[]`)": hiện là `link.subscriptionLineIds[]` (1…20, không trùng) + **một**
`quantity`, **một** `unitPriceOriginal` (`purchase-invoice.dto.ts:28-70`, `:72-97`).

- **A (khuyến nghị):** giữ như hiện có; route `subscription` chỉ đưa field liên kết lên gốc thân. Không luật mới.
- B: số/giá từng dòng (V5 §5 D) — luật đối chiếu theo dòng mới (ngưỡng 5 % `QĐ-120b` theo dòng hay tổng?), cần QĐ, cỡ M thêm.

## OQ-W6-3 — Khai thuê bao `POST /subscriptions`

**Hiện trạng.** Thân nhận **hoặc** `planId` (đường một gói) **hoặc** `lines[]` (XOR — `subscription.service.ts:164-176`); `kind` luôn gửi. Đường một gói
lưu được **nháp thiếu giá / thiếu số lượng** (`subscription.policy.ts:276-282`) và seed dựa vào nó (`src/cli/seed/steps/catalog.steps.ts:372-401`,
`:440`, `:448-451`). Đường `lines` chỉ nhận `K2` (`SUBSCRIPTION_LINE.PLAN_NOT_K2`); đường một gói trả mã riêng cho `K1`/`K4`/`K5`/`PERPETUAL` (SPEC §7.5).

| Phương án                                                | Hệ quả                                                                                           |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| A `lines[]` bắt buộc; bỏ `planId`, `kind`, field một gói | Mất nháp thiếu giá/số lượng; mã `K1`/`K4`/`K5` đổi thành `PLAN_NOT_K2`; seed + ~46 file test đổi |
| B bỏ `kind` (route đặt `TERM`), giữ XOR                  | Nháp giữ; chỉ `PERPETUAL_IS_LICENSE_LOT` hết đường vào; seed/test gửi `kind` đổi                 |
| **C** không đổi `subscriptionCreate` ở đợt 6             | Không phá; ISP còn ở route này (V5 §3.2) — ghi backlog                                           |

**Khuyến nghị C** cho đợt 6 (phần "theo hành động" của `QĐ-115am` — số seat, dòng, giá dòng — đã xong ở đợt 3; còn lại là dọn thân và đụng nháp mà seed
dùng). **Mặc định khi chưa trả: C** — gói C-SUBC không chạy; **cấm** đổi test/seed sang "thân đủ giá" trước khi Owner trả. Chọn A/B ⟹ C-SUBC chạy theo
cột tương ứng ở SPEC §7.5.

## OQ-W6-4 — Sửa thuê bao `PATCH /subscriptions/{id}`

**Hiện trạng** (`subscription.dto.ts:82-121`): `purchasedQuantity` (gửi ⟹ 409 `SEAT_COUNT_VIA_LEDGER`), `isPrimaryForPlan` (`true` ⟹
`PRIMARY_RETIRED`), `quantityChangeReason` (không còn nghĩa); `unitPrice`/`monthlyUnitPrice` (kỳ có dòng ⟹ 409 `PRICE_ON_LINES`), `vendorMinimumSeats`
— hai field sau vẫn cần cho thuê bao một gói/nháp (seed `catalog.steps.ts:448-451`).

- **A (khuyến nghị, mặc định):** bỏ 3 field đầu (gửi ⟹ 422 `VALIDATION_ERROR`); bỏ thêm giá/min **chỉ khi** OQ-W6-3 = A.
- B: giữ mọi field và mã riêng.

## OQ-W6-5 — Phạm vi `expectedUpdatedAt`

`QĐ-115ar`: "`expectedUpdatedAt` **bắt buộc ở route mới**"; `QĐ-118b` giữ vế này. Route mới của đợt 6 phần lớn là **hành động trên máy trạng thái**
(task, ca, thông báo, phiếu báo lỗi, gia hạn) đã khóa dòng + kiểm trạng thái.

- **A (khuyến nghị, mặc định):** bắt buộc ở route **sửa trường** = `PATCH /subscriptions/{id}` (thiếu ⟹ 422; lệch ⟹ 409 `SUBSCRIPTION.STALE`). Route
  hành động không thêm. **Trái chữ `QĐ-115ar`** ⟹ ghi vào chữ QĐ ở OQ-W6-15.
- B: mọi route ghi mới nhận `expectedUpdatedAt` ⟹ 5 mã `…STALE` mới, sửa 5 service — cỡ M.

## OQ-W6-6 — Gọi route của kiểu khác

Ví dụ `seat-completion` trên task `K4`; `departure-recording` trên thông báo chuyển phòng.

- **A (khuyến nghị, mặc định):** 409 `PROVISIONING_TASK.KIND_MISMATCH` (khuôn `PROVISIONING_TASK.<problem>` 409 — `provisioning.http-errors.ts:152`) và
  409 `PERSONNEL_NOTICE.KIND_MISMATCH`, `details: { expected, actual }`; kiểm ở đầu `write` (SPEC §6) — `EVIDENCE_REQUIRED` vẫn thắng vì chạy trước.
- B: để mã sẵn tự rơi ra (`KEY_REQUIRED`, `COMPLETION_NOT_ALLOWED`, `EVENT_INVALID`) — FE khó hiểu.

## OQ-W6-7 — Gia hạn: tiếp tục ↔ hủy

**Hiện trạng** (`subscription-renewal.dto.ts:96-158`): `choice?` + `proposedQuantity?` (đường cũ cho kỳ 0/1 dòng — `record/renewal-record.service.ts:210-…`)
**hoặc** `lines[]`; hủy = `choice CANCEL` hoặc mọi dòng 0. Kỳ 0 dòng có thật (migration `20261203000100:17`, `:29` chỉ tạo dòng cho `K2` `TERM`).

| Phương án                                                                                                                                                       | Hệ quả                                                                                                                                         |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **A** route tiếp tục `lines[]` bắt buộc; mọi dòng 0 ⟹ 422 `SUBSCRIPTION_RENEWAL.QUANTITY_INVALID`; route `cancellations` dựng input cũ theo số dòng (SPEC §7.7) | Kỳ 1 dòng đổi đường code — spec đặc tả phải xanh trước; **kỳ 0 dòng không tiếp tục được** (422 `SUBSCRIPTION_RENEWAL.LINES_REQUIRED`), chỉ hủy |
| B giữ `choice`/`proposedQuantity` ở route tiếp tục                                                                                                              | Không đổi đường code; ISP còn                                                                                                                  |

**Khuyến nghị A**; spec đặc tả lệch ⟹ dừng, quay về B.

## OQ-W6-8 — Ca ngoài quy trình: kiểm vai

Hiện route khai `FINANCE, IT_ADMIN`; service tự từ chối (`out-of-process-case-closure.service.ts:62-67`, 403 `…FINANCE_ONLY`, `…IT_ADMIN_ONLY`).

- **A (khuyến nghị, mặc định):** `spend-recording` `@RequireRoles('FINANCE')`, `revocation` `@RequireRoles('IT_ADMIN')` ⟹ 403
  `AUTHORIZATION.FORBIDDEN`; kiểm trong service giữ; mã riêng ra khỏi ví dụ (cùng status 403).
- B: cả hai route khai hai vai, service trả mã riêng.

## OQ-W6-9 — Route cũ của đợt trước

`licenseKeyImport` (thay bởi `POST /license-lots/{id}/keys`), `planWorkspaceProfileSet` (thay bởi `/workspaces`); FE còn gọi
(`catalog-license-keys.tsx`, `catalog-workspace-setup.tsx`). `QĐ-115am` có vế "route cũ … chỉ xóa ở đợt riêng có quyết định Owner".

- A: bỏ ở đợt 6 (thêm gói S).
- **B (khuyến nghị, mặc định):** giữ tới backlog Prompt 4+6. Chữ QĐ (OQ-W6-15) ghi rõ hai route này **giữ**, để việc bỏ vế cũ của `QĐ-115am` không
  làm chúng mất luật.

## OQ-W6-10 — Dọn field tạo gói

Vế "tạo gói một route, field riêng của `K4` gom thành object con" **đã chốt** (`QĐ-115am`, V5-Q3 = a); code còn `K3`, `pricingModel`, `keyBinding`
phẳng (`catalog/plan/plan.dto.ts:14-15`, `:37-38`).

- A: làm ở đợt 6 (gói M, phá form gói FE).
- **B (khuyến nghị, mặc định):** hoãn sang backlog — là **sửa QĐ** (hoãn vế đã chốt) ⟹ ghi vào chữ QĐ ở OQ-W6-15.

## OQ-W6-12 — `KPI-2` trung vị

Cách trừ thời gian chờ đã chốt theo dữ liệu (SPEC T-W6-21). Còn:

1. Ai đọc: **`SUPER_ADMIN`** (khuyến nghị — bảng theo dõi nghẽn) · thêm `SPENDING_APPROVER` · thêm `FINANCE`.
2. Cửa sổ: **theo ngày tác vụ cấp hoàn tất**, ≤ 366 ngày, `departmentId?` (khuyến nghị) · theo ngày gửi.
3. Request nhóm: **một mẫu mỗi Request** (khuyến nghị, như route từng Request) · mỗi người một mẫu. Request tiếp tục: hiện riêng (`QĐ-94m`(9)).

Owner 29/11 thêm hai điểm (theo hai lần soát):

- **`W6A-22` — Request tiếp tục:** không ghi `grant_completed_at` (`requests/renewal-apply/renewal-apply.service.ts:83` chỉ `setState(…, 'COMPLETED')`, khác
  `setGrantOutcome` `access-request.repo.ts:279-283`) ⟹ cửa sổ của nhóm `renewals` lọc theo **ngày duyệt cuối** (bước nhu cầu/chi duyệt sau cùng), không theo ngày cấp xong; hiện
  riêng, không vào `counted`.
- **`W6A-23` — bước chờ kết thúc bằng `STEP_NOT_REQUIRED`:** người xin lên trưởng phòng làm bước nhu cầu không còn cần
  (`step-routing/requester-head-conversion.service.ts:62-100`) ⟹ khoảng chờ không đóng bằng `STEP_ASSIGNED_FROM_WAIT`. Chấp nhận **không trừ**; response đếm riêng số bước
  này (SPEC §7.11).

## OQ-W6-15 — Chữ QĐ (viết lại theo Owner 29/11) — KHÔNG ÁP — đợt 6 rút gọn

Đề xuất ghi (mã do điều phối cấp; nếu gom cuối dự án thì giữ ở `DECISIONS.md` _Phạm vi đợt 6_):

> **Đợt 6 — tách API.** Làm các operation phải tách còn lại (`QĐ-115am`) **và** bốn operation _nên tách_ (`subscriptionRenewalPropose`,
> `outOfProcessCaseClose`, `personnelNoticeRecord`, `saasIssueTransition`); route cũ được thay **bỏ ngay** trong cùng đợt, không gắn `deprecated`, API
> description của đợt ghi rõ route bỏ và route thay. Bỏ luôn hai route cũ đã có route thay từ đợt 3: `licenseKeyImport` (thay bởi nhập khóa vào lô) và
> `planWorkspaceProfileSet` (thay bởi `/workspaces`). Tạo/sửa gói một route mỗi việc, field riêng của `K4` gom thành object con, bỏ `pricingModel` khỏi thân;
> **`K3` bỏ khỏi API ở phía đầu vào** (thân, query: không tạo/chọn được; giữ trong dữ liệu và ở response với mô tả "giá trị cũ"; task/gói `K3` cũ bị từ chối
> khi hoàn tất). **Hoãn** dọn thân khai thuê bao (`subscriptionCreate`) sang backlog. `expectedUpdatedAt` bắt buộc ở route **sửa trường** mới là
> `PATCH /subscriptions/{id}`; route hành động trên máy trạng thái dựa vào khóa và kiểm trạng thái. Thông điệp cho người dùng **tiếng Việt / tiếng Anh** theo
> ngôn ngữ của yêu cầu (mặc định tiếng Việt) cho cả lỗi và thành công, mã lỗi không đổi — bắt buộc cho route đợt 6 và luồng Request, phiếu, quyết nhu cầu,
> duyệt chi; phần còn lại ở đợt 8. Giữ `GET /audit-actions` + lọc tiền tố/nhiều hành động, lý do khi đổi tham số, tải chính sách, `KPI-2` trung vị. _Sửa
> `QĐ-118b`(4); sửa `QĐ-115am` (vế route cũ chỉ xóa ở đợt riêng; vế khai thuê bao — hoãn; vế hóa đơn: route theo Request tên `request`, không `personal`, vì nhận mọi
> Request như hôm nay — `W6A-1`; thân hóa đơn thuê bao mang `subscriptionLineIds[]`, không `lines[]` — `W6A-2`, `QĐ-118d`); sửa `QĐ-115ar` (phạm vi
> `expectedUpdatedAt`)._ (W6-SCOPE-1, W6-SCOPE-2, Owner 27/11 và 29/11/2026.)

**A:** duyệt chữ trên · B: sửa chữ.

## OQ-W6-16 — Seed

Seed gọi HTTP các route bỏ/đổi (10 file — SPEC §10.3).

- **A (khuyến nghị, mặc định):** mỗi gói sửa **tối thiểu** lời gọi seed + spec seed của route mình (chỉ path/thân, không đổi dữ liệu demo); seed hoàn
  thiện vẫn ở đợt 8. Bài học "đổi DTO ⟹ grep seed cùng lượt".
- B: để seed hỏng tới đợt 8 (demo không chạy được từ bản deploy đợt 6).

## OQ-W6-17 — Action audit dựng động / ngoài vùng quét

Có action dựng bằng template (`APP_USER.${event}` — `identity-access/auth/credential-change.service.ts:68`; `PURCHASE_INVOICE.${decision}` —
`requests/purchase-invoice/confirmation/purchase-invoice-confirmation.service.ts:216`) và action ghi từ lệnh vận hành (`AI_INVOCATION.PURGED`,
mapper ở `ai-assist/invocation/invocation-audit-event.mapper.ts:43`, gọi từ `src/cli/ai-purge`).

- **A (khuyến nghị, mặc định):** danh mục liệt kê **từng giá trị cụ thể** (mở rộng từ enum nguồn); gate quét `src/modules` **và** `src/cli`, gặp
  template thì so tiền tố với danh sách _họ động_ khai trong file danh mục kèm enum nguồn — template không khai ⟹ đỏ.
- B: bỏ qua template, chỉ quét literal (danh mục có thể thiếu).

## OQ-W6-18 — Task `K3` cũ

`K3` không cấp được (`provisioning.policy.ts:109-111`) và thu hồi bị từ chối lúc mở (`revocation.policy.ts:48`); task `K3` chỉ còn ở dữ liệu cũ.

- **A (khuyến nghị, mặc định):** mọi route hoàn tất trả 409 `PROVISIONING_TASK.KIND_MISMATCH` `actual: 'K3'`; không route riêng.
- B: giữ một route chung cho `K3` — thêm operation cho dữ liệu không còn sinh.

Owner `W6A-18` (bỏ `K3` ở mức API) được làm rõ bằng **`W6A-20`**: chỉ bỏ ở enum đầu vào; response giữ `K3` kèm mô tả "giá trị cũ", nên đọc gói/task `K3` cũ không trượt kiểm response
và ba ví dụ lỗi `TYPE_NOT_SUPPORTED` còn khớp hành vi.
