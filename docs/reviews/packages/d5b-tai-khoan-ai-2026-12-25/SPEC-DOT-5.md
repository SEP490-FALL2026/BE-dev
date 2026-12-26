# SPEC phần còn lại của Đợt 5 — máy chủ 5B, lịch tự gửi, Tool 5B — bản 1.5 — 25/12/2026

| Mục | Nội dung |
| --- | --- |
| Trạng thái | **1.5 — sửa §12 sau lượt soát bản 1.4 ([egm/14](egm/14-readiness-1.4-codex-sol-2026-12-25.md)): tập của lượt chỉ thu hẹp, tạm dừng không mất khi gắn lại lỗi giữa chừng, app do lịch mở không hiện bảng.** Trước đó: **1.4 — sửa §12 sau lượt soát bản 1.3 ([egm/13](egm/13-readiness-1.3-opus-2026-12-25.md): 0 Critical, 12 Required).** Trước đó: **1.3 — sửa §12 sau lượt soát bản 1.2 ([egm/12](egm/12-readiness-prompt-dot-5-1.2-opus-2026-12-25.md): 1 Critical, 18 Required), thêm `D25-33`, `D25-34`; §6 thêm một câu và VD-33l.** Trước đó: **1.2 — sửa §12 sau lượt soát bản 1.1 ([egm/11](egm/11-readiness-lich-tu-gui-1.1-opus-2026-12-25.md): 2 Critical, 10 Required), thêm `D25-28`, `D25-29`. §0 → §11 không đổi luật, chỉ thêm một câu ở §6.** Trước đó: **1.1 — gộp thành một SPEC cho mọi việc còn lại của Đợt 5 (`D25-26`).** §0 → §11 là `SPEC-5B` 0.12, đã qua bảy vòng EGM và hai lượt readiness. §12 là phần lịch, tự gửi, hiển thị, lấy từ gói T3 của `SPEC-5A` §3.5, viết lại cho khớp phần 5B; phần này đã qua một lượt soát độc lập ở bản 1.0 (2 Critical, 8 Required, đã sửa ở 1.1). Lịch sử phản biện: [egm/00-TONG-HOP.md](egm/00-TONG-HOP.md) |
| Mục đích | Ngày dùng AI bằng tài khoản **không** do công ty cấp thì không giữ seat công ty nữa; không rõ tài khoản thì vẫn giữ (`D25-8`). Hôm nay Lan dùng Codex bằng Gmail riêng thì seat ChatGPT công ty cấp cho Lan vẫn bị coi là đang dùng |
| Căn cứ | Owner 25/12 (`D25-6` → `D25-11`, `D25-14` → `D25-26`, §9); `QĐ-74d`, `QĐ-62q`, `QĐ-54c`, `QĐ-101i`, `QĐ-148a`. `QĐ-101c` đang cấm gửi tài khoản ⟹ phải có `QĐ` mới trước khi merge (§10) |
| Mã đối chiếu | BE `origin/dev` `f40d30661`; Tool `feat/5a-t2-delivery` `98e45fe` |
| Ba phần, làm liền một mạch | **Phần 1** máy chủ 5B, SPEC gọi là _làn B_: §2 → §5, §8.1. **Phần 2** lịch và tự gửi của Tool: §12. **Phần 3** tài khoản AI ở Tool, SPEC gọi là _làn T_: §6, §8.2. Neon làm cả ba, không dừng chờ review giữa các phần (`D25-20`, `D25-26`). Thứ tự làm: R10 của 5A → Phần 2 → Phần 1 → Phần 3 (`D25-32`) |
| Vùng nhạy cảm | Dữ liệu cá nhân, quyền xem, kết luận thu hồi seat, migration, thứ tự khóa, hợp đồng API |

## 0. Thuật ngữ

| Từ | Nghĩa |
| --- | --- |
| công cụ (`tool`) và ứng dụng (`application`) | Tool báo theo công cụ (`CODEX`, `CLAUDE_CODE`, `ANTIGRAVITY_CLI`). Danh sách cho phép của công ty nối mỗi công cụ với một ứng dụng trong danh mục: Codex thuộc ứng dụng ChatGPT. Seat và quyền tính theo ứng dụng |
| `G3`, `G4` | đề nghị thu hồi của MF-5: seat **chưa từng** dùng; seat **ngừng** dùng quá ngưỡng (mặc định 30, 60, 90 ngày) |
| `usableOn` | ngày đầu tiên seat dùng được; ngày trước đó không tính cho seat này |
| `ref` | mã băm Tool tự tính cho một tài khoản AI, ổn định qua các lần gửi |
| chưa gắn tài khoản | lượt dùng Tool đếm được nhưng không biết thuộc tài khoản nào |
| vé, mốc, `epoch`, cổng quyền thu, `missing`, checkpoint | như [SPEC-5A](../d5-tool-2026-12-21/SPEC-5A.md) §2, §3.1, §3.4 |

### 0.1. Thế nào là xong

1. Cảnh demo §10 chạy được: người dùng Codex bằng Gmail riêng **vẫn** bị đề nghị thu hồi seat, trưởng phòng thấy số ngày dùng tài khoản ngoài.
2. Người không có dữ liệu tài khoản có kết quả y như trước 5B: bộ test `G3`/`G4` cũ xanh mà không sửa kỳ vọng.
3. Không ngày dùng nào bị mất chỉ vì không rõ tài khoản (`D25-8`). Ngưỡng 30, 60, 90 ngày của MF-5 giữ nguyên.
4. Email chỉ đọc được qua hai GET ở §3, đúng người ở bảng quyền xem.
5. Người đã nghỉ quá 30 ngày: các đăng ký máy họ từng giữ không còn dòng số liệu collector nào (§4.1).
6. Mọi VD có test, mọi MUT có test đỏ.

**Giả định:** Tool là nguồn duy nhất gửi `accounts`; một máy công ty chỉ một người dùng tại một thời điểm; công ty không cấp quyền trả phí trên email ngoài tên miền công ty (`QĐ-54c`). Tài khoản công ty trả tiền mà đứng tên Gmail thì chỉ được nhận ra khi Gmail đó có trong báo cáo hãng và đã được ánh xạ.

**Ngoài phạm vi:** tách số liệu theo tài khoản ở màn tổng quan (`D25-15`); sửa hồi tố tài khoản đã cấp; mã workspace; số token cả tài khoản do hãng báo; tài khoản dùng trên máy cá nhân; xóa email của người đã nghỉ trên dòng số liệu của **máy người khác** (hết 6 tháng thì mất).

## 1. Luật nghiệp vụ

1. Tool gửi thêm, cho mỗi ngày và mỗi công cụ: từng tài khoản AI với email, số lượt, số token. **Không** gửi nội dung chat, câu lệnh, mã nguồn, tên máy, mã workspace, tên gói.
2. Máy chủ xếp nhóm cho mỗi dòng tài khoản trên máy đang do nhân viên `E` giữ, ở ứng dụng `A`, ngày `D`. **Chủ** của một email là những người có quyền ở `A` ghi đúng email đó và quyền có hiệu lực trong ngày `D` (khoản 3). Xét theo thứ tự, dừng ở dòng đúng đầu tiên:

| Thứ tự | Khi nào | Nhóm | Tính "có dùng" cho ai |
| --- | --- | --- | --- |
| 1 | dòng không có email, hoặc email mâu thuẫn (§4) | `UNKNOWN` | `E` |
| 2 | `E` là chủ | `OWN` | `E` |
| 3 | có chủ, nhưng không phải `E` | `COLLEAGUE` | **mọi** chủ, không tính cho `E` |
| 4 | không có chủ, email thuộc một quyền **tài khoản máy** có hiệu lực | `COLLEAGUE` | không ai |
| 5 | email có ánh xạ **đang hiệu lực** tới nhân viên `M` ở ứng dụng `A`, dù hệ thống tự khớp hay IT làm tay | `M` là `E` thì `OWN`, không thì `COLLEAGUE` | `M` |
| 6 | email là email công việc của nhân viên `M`, và IT **chưa từng gỡ** ánh xạ nào của email này ở ứng dụng `A` | `M` là `E` thì `OWN`, không thì `COLLEAGUE` | `M` |
| 7 | email thuộc tên miền công ty | `UNKNOWN`, vẫn trả email cho IT | `E` |
| 8 | còn lại | `OTHER` | không ai |

   Phần lượt chưa gắn tài khoản (`unattributedResponses`, §4) cũng là `UNKNOWN`. `E` là một trong nhiều chủ thì dòng 2 áp dụng: chỉ tính cho `E`.

   **Người được tính** là danh sách ở cột cuối. Mọi nơi khác trong SPEC (bằng chứng, sự kiện) dùng danh sách này, không dùng riêng _chủ_: ở dòng 5 và 6, `M` được tính dù không phải chủ. Dòng tài khoản có 0 lượt không tính ngày dùng, không tính ngày ngoài công ty, không phát cặp.

   Dòng 5 và 6 dùng lại dữ kiện khớp người của báo cáo hãng (`UsageIdentityMapping`, email công việc). Ánh xạ chỉ sinh ra từ báo cáo của hãng, tức email đó là thành viên trong tài khoản công ty mua, nên ánh xạ tự khớp cũng được dùng. IT gỡ ánh xạ là nói hệ thống đã khớp sai, nên dòng 6 không khớp lại (như `FR-4.6`); email rơi xuống dòng 7 hoặc 8. Hai nơi **cố ý khác** ở ba điểm: quyền ghi đúng email đi trước ánh xạ; hai người cùng ghi một email thì tính cho cả hai; tài khoản máy không tính cho ai. 

   Dòng 7 dùng `getCompanyEmailDomains` và `isCompanyAccount` có sẵn; hàm này đã loại Gmail và các tên miền thư miễn phí, kể cả khi có nhân viên dùng Gmail làm email công việc. Dòng 7 có vì IT có thể ghi thiếu hoặc ghi sai tài khoản trên quyền: đó là tài khoản công ty chưa rõ của ai, theo `D25-8` thì vẫn giữ seat.

   Nhóm và danh sách người được tính là **một hàm thuần duy nhất**, trả cả hai; GET, MF-5 và phần báo cho luật thu hồi đều gọi hàm này.
3. **Quyền có hiệu lực trong ngày `D`:** `bắt đầu ≤ D < validUntil` (hoặc chưa có `validUntil`), chưa lỗi, chưa hủy. _Bắt đầu_ là `validFrom`; riêng quyền sinh từ **chuyển gói tại chỗ** (`switch_source_assignment_id` khác rỗng) là `grantedOn`, chưa có `grantedOn` thì chưa tính. Đây là đúng khoảng mà ràng buộc chống trùng trong DB đang dùng. Quyền cấp mới mà tác vụ cấp chưa xong **vẫn tính** từ `validFrom`; ngày trước `usableOn` không giữ được seat đó. Hệ quả: email vừa cấp cho Minh mà Lan còn dùng thì ngày đó là của Minh, không của Lan (`D25-11`). Quyền của **tài khoản máy** (`isMachineAccount`) không làm ai thành chủ. Có thêm quyền cá nhân cùng email thì xét theo quyền cá nhân (dòng 2, 3). 5B không tự chạy luật bí danh (`+tag`, tên miền cũ): email như vậy mà chưa có ánh xạ thì rơi vào dòng 7, vẫn giữ seat.
4. **Máy thuộc ai trong ngày `D`:** theo đăng ký của dòng số liệu, giữ nguyên phép so của `UsageEvidenceService` hôm nay (tính cả ngày đầu và ngày cuối của đăng ký). Ngày bàn giao có hai đăng ký thì mỗi dòng thuộc người giữ của đăng ký đó. GET, MF-5 và phần báo cho luật thu hồi dùng chung phép so này.
5. Email công việc, ánh xạ và tên miền công ty lấy theo dữ liệu **hiện tại**, không theo ngày `D`. Tên miền công ty suy từ email công việc đang có trong DB: công ty bỏ hẳn một tên miền thì email cũ không có trên quyền hay ánh xạ nào thành ngoài công ty.
6. Nhóm **tính lúc đọc**, không lưu. Quyền mới, quyền kết thúc hay đổi email công việc làm kết luận đổi ở lần đọc sau, Tool không phải gửi lại. Tài khoản ghi trên quyền **đã cấp** không sửa được (trigger của `licensing`); ghi sai thì cấp lại; các ngày trước quyền mới xét theo quyền cũ. Ánh xạ, email công việc và tên miền thì có thể làm ngày cũ đổi nhóm.
7. `E` **có dùng** trong ngày `D` khi `OWN` + `UNKNOWN` có ít nhất 1 lượt. Ngày không có dữ liệu tài khoản ⟹ toàn bộ là `UNKNOWN` ⟹ kết quả **y như trước 5B**.
8. Bằng chứng từ Tool vẫn chỉ là bằng chứng **dương** (`FR-4.14a`). 5B chỉ bớt ngày dương sai; muốn có đề nghị `G3`/`G4` vẫn cần báo cáo của hãng kết luận được "không dùng".
9. **Khi kết luận đổi:**
   - thêm ngày dùng ⟹ đề nghị đang mở được xét lại ngay trong lượt nhận dữ liệu, như 5A. Luật lỗi thì số liệu vẫn được lưu, lượt quét tuần bù;
   - IT ánh xạ một email làm xuất hiện thêm ngày dùng ⟹ lượt quét tuần kế tiếp đóng đề nghị đang mở, như báo cáo hãng hôm nay (`D25-21`). Ánh xạ đổi đúng lúc một lô đang ghi cũng do lượt tuần bù;
   - bớt ngày dùng (hôm sau mới biết email là Gmail riêng), hoặc đổi quyền, đổi ánh xạ, đổi email công việc ⟹ **không** mở lại đề nghị đã đóng; lượt quét tuần kế tiếp tự tạo đề nghị mới nếu đủ điều kiện.
10. Email so sau khi chuẩn hóa bằng `normalizeAccountIdentifier` có sẵn.

**Ai xem gì**

| Người xem | Thấy |
| --- | --- |
| IT trong phạm vi đang có của `/devices/{id}/usage` | từng tài khoản: nhóm, email, lượt, token; và số lượt chưa gắn tài khoản |
| Chính nhân viên (`/me/devices/{id}/usage`, chỉ các đăng ký mình từng giữ) | như trên |
| Trưởng phòng | trên đề nghị thu hồi: `otherAccountDays` (§5). Không email, `ref`, lượt, token |
| Vai khác, kể cả Minh khi tài khoản của Minh được dùng trên máy Lan | không thấy |

Email của Minh dùng trên máy Lan thì Lan và IT phụ trách Lan thấy, kể cả khi Minh ở phòng khác (`D25-10`). Lan chuyển phòng thì IT phòng mới đọc được cả số liệu cũ, như phạm vi hiện nay. Bản thông báo có cờ phải nói rõ điều đầu.

**Màn tổng quan theo phòng và màn theo nhân viên (`D25-15`):** giữ nguyên số đo trên máy. Mô tả OpenAPI của `/usage-overview`, `/employees/{id}/usage-software`, `/employees/{id}/usage-software/{applicationId}` ghi rõ _số đo trên máy công ty, không tách theo tài khoản_; FE thêm nhãn. Không đổi phép tính.

## 2. Thông báo minh bạch và xác nhận

- Phiên bản thông báo thêm cờ `includesAccountIdentity` (mặc định `false` cho bản cũ). Khi phát hành, thân request vắng cờ này ⟹ coi là `false`, để màn phát hành hiện có của FE không hỏng; hướng này chỉ làm **ngừng** thu email.
- Chuyển phiên bản. `requiresReacknowledgement` luôn phải có mặt như hiện nay (thiếu ⟹ 422); bảng nói **giá trị** nào được nhận:

| Bản hiện hành → bản mới | `requiresReacknowledgement` | Sau khi phát hành |
| --- | --- | --- |
| chưa có → bất kỳ | `true` hoặc `false` | chưa máy nào từng xác nhận |
| tắt → bật (kể cả từng bật rồi tắt) | **bắt buộc `true`**; gửi `false` ⟹ lỗi hiện có của `includesToolStatus` | mọi đăng ký đang mở chờ xác nhận lại |
| tắt → tắt | `true` hoặc `false` | `true`: chờ xác nhận lại. Phiên trả `false` |
| bật → bật | `true` hoặc `false` | `true`: chờ xác nhận lại. `false`: xác nhận cũ còn hiệu lực, phiên vẫn trả `true` |
| bật → tắt | `true` hoặc `false` | phiên trả `false`; `true` thì máy còn phải xác nhận lại |

  Luật tắt → bật áp cho **từng** cờ: chỉ cần một trong hai cờ (`includesToolStatus`, `includesAccountIdentity`) chuyển tắt → bật là bắt buộc `true`. Máy đã dừng thu vẫn là dừng thu ở mọi dòng.
- `GET /device-session` thêm `accountIdentityAcknowledged: boolean`: máy `ACTIVE` **và** thông báo hiện hành có cờ. Trạng thái máy và cờ đọc trong **một câu SQL**, để không ghép trạng thái cũ với cờ mới. `getIntakeContext` trả cùng trường, đọc **sau** khi đã khóa đăng ký. Lô đã đọc cờ `true` trước khi bản tắt cờ được COMMIT thì vẫn được nhận.
- Nội dung thông báo và hướng dẫn hiện cam kết _email không gửi lên hệ thống_. Bản bật cờ phải sửa câu này; bật cờ mà giữ câu cũ là sai sự thật (`QĐ-131i`).

## 3. Hợp đồng API

**`POST /ai-usage-batches`** — mỗi mục `tools[]` thêm trường **tùy chọn**:

```json
{
  "tool": "CODEX", "coverage": "PARTIAL", "responses": 13, "totalTokens": 9000,
  "accounts": [
    { "ref": "0000000000000000000000000000000000000000000000000000000000000001", "email": "lan.ai@congty.vn", "responses": 2, "totalTokens": 3000 },
    { "ref": "0000000000000000000000000000000000000000000000000000000000000002", "email": null, "responses": 1, "totalTokens": 500 }
  ]
}
```

| Dạng | Nghĩa |
| --- | --- |
| không có trường | lượt gửi này không biết gì về tài khoản: mọi lượt là chưa gắn tài khoản |
| `[]` | Tool có tìm nhưng không gắn được lượt nào: như trên |
| `null` | sai, 422 |

- Tối đa **20** mục cho mỗi cặp (ngày, công cụ), `ref` không trùng trong cặp đó. Hơn 20 tài khoản ở một cặp: Tool gửi 20 tài khoản nhiều lượt nhất của cặp đó, phần còn lại thành chưa gắn tài khoản, vẫn giữ seat (`D25-14`).
- Trần này kiểm trên từng request, không kiểm trên dữ liệu đã lưu. Hai lần gửi có 20 tài khoản khác nhau thì lưu đủ cả 40, GET trả đủ.
- `ref`: đúng 64 ký tự `0-9a-f`. `email`: có mặt bắt buộc, `null` hoặc đúng dạng email của `z.email()`, tối đa 254 ký tự (chính là `pattern` và `maxLength` của trường này trong `openapi.json`), không có khoảng trắng hay ký tự ẩn. `responses`, `totalTokens`: số nguyên không âm, cùng trần với số của công cụ. Trường lạ bị từ chối.
- Tổng `responses` và tổng `totalTokens` của `accounts` không vượt số của công cụ. `NOT_OBSERVABLE` thì `accounts` rỗng hoặc vắng. Sai bất kỳ điều nào ⟹ 422 cho cả request, không ghi số liệu nào.
- Thứ tự kiểm trong giao dịch: trạng thái máy (403 như hiện nay) → mốc `acceptFromAt` (409) → có trường `accounts` ở bất kỳ mục nào mà chưa xác nhận cờ mới ⟹ 403 `DEVICE.ACCOUNT_IDENTITY_NOT_ACKNOWLEDGED`, rollback, **không ghi gì**, kể cả `intake_rejections` (như 409, để khỏi thêm giá trị enum).

**`GET /devices/{id}/usage` và `GET /me/devices/{id}/usage`** — mỗi dòng ngày giữ các trường đang có và thêm:

- `unattributedResponses: number`;
- `accounts: [{ group: "OWN" | "COLLEAGUE" | "OTHER" | "UNKNOWN", email: string | null, responses, totalTokens }]`, xếp theo số lượt giảm dần, rồi email (`null` cuối), rồi `ref`. Không trả `ref`. Ngày cũ không có dữ liệu tài khoản: `accounts: []`, `unattributedResponses` bằng `responses`.

**Các số này không cam kết cộng lại bằng `responses`.** Mỗi số là mức cao nhất từng nhận của riêng nó, qua nhiều lần gửi trong ngày, nên tổng có thể vượt. Mô tả OpenAPI ghi rõ điều này; FE không vẽ thành phần trăm.

Nhóm tính theo người giữ máy trong ngày đó. Phân trang vẫn theo dòng ngày. `active` giữ nghĩa cũ (máy có dùng công cụ).

**Đề nghị thu hồi** — `evidence` của `G3`/`G4` ở chi tiết và hàng đợi thêm `otherAccountDays: number | null` (`null` với bản ghi cũ).

Chọn mở rộng API đang có thay vì API riêng: cùng máy, cùng ngày, cùng cổng, ghi trong một giao dịch.

## 4. Lưu trữ và phép gộp

**Cột mới** `ai_usage_days.attributed_responses` (`INTEGER NOT NULL DEFAULT 0`, CHECK từ 0 tới `responses`): số lượt đã gắn được tài khoản. Số lượt **chưa gắn** không lưu mà tính: `responses − attributed_responses`. Dòng cũ có 0, tức mọi lượt chưa gắn, không phải điền lại.

Lưu phần **đã gắn** chứ không lưu phần chưa gắn, vì khi deploy hỏng `deploy-release.sh` chạy lại BE bản cũ trên schema mới. Bản cũ không biết cột này: nó thêm dòng thì cột là 0, nó tăng `responses` thì phần tăng tự thành chưa gắn. Cả hai đều nghiêng về giữ seat.

**Bảng mới** `ai_usage_account_days`: `registration_id`, `tool`, `usage_date`, `account_ref`, `email`, `email_conflicted`, `responses`, `total_tokens`, `received_at`. `email` lưu và trả ra ở dạng **đã chuẩn hóa**. `received_at` chỉ đổi khi dòng đổi.

- Khóa chính `(registration_id, tool, usage_date, account_ref)`; khóa ngoại `(registration_id, tool, usage_date)` → `ai_usage_days`, `ON DELETE CASCADE`. Tổ chức và ứng dụng lấy từ dòng cha, không chép sang.
- CHECK: số không âm; `account_ref` đúng 64 ký tự hex thường; đã `email_conflicted` thì `email` là `NULL`.
- Chỉ mục `(email, usage_date)`.

**Phép gộp** — kết quả không phụ thuộc thứ tự nhận:

| Giá trị | Mỗi lần gửi | Lưu |
| --- | --- | --- |
| số lượt chưa gắn | `responses` của công cụ − tổng `responses` của `accounts` (vắng hoặc rỗng ⟹ bằng `responses`) | mức lớn nhất. Ghi ngược vào cột: `attributed_responses` = `responses` sau gộp − số chưa gắn sau gộp |
| `responses`, `total_tokens` của từng `ref` | số gửi | mức lớn nhất, từng trường riêng |
| `email` của từng `ref` | `null` hoặc một email | có email thì thay `NULL`; `NULL` không xóa email đã có; hai email **khác nhau** sau chuẩn hóa ⟹ `email_conflicted = true`, bỏ email, không nhận email nào nữa cho dòng đó |

Vì sao phải lưu phần chưa gắn tài khoản theo từng lần gửi: lần 1 gửi 10 lượt gồm 5 của A, 5 chưa gắn; lần 2 gửi 10 lượt gồm 5 của B, 5 chưa gắn. Lấy tổng trừ các mức lớn nhất thì phần không rõ thành 0, và Lan bị đề nghị thu hồi oan, trái `D25-8`.

Hệ quả chấp nhận: ngày đã có một lần gửi mà có lượt chưa gắn (Tool cũ, ngày xác nhận lại, sổ Claude tắt) thì ngày đó vẫn tính là có dùng, dù sau này biết thêm. Lượt **đã có `ref`** nhưng chưa có email thì khác: biết email sau là xếp nhóm lại được.

**Cách ghi**, trong giao dịch nhận lô hiện có:

1. Câu gộp `ai_usage_days` hiện có giữ nguyên điều kiện chạy và phép tính `coverage`. Thêm cột vào `INSERT`, và trong `DO UPDATE SET`: `attributed_responses = GREATEST(cũ.responses, mới.responses) − GREATEST(cũ.responses − cũ.attributed_responses, mới.responses − mới.attributed_responses)`. Câu này không chạy khi số gửi thấp hơn, nên cần thêm **một câu `UPDATE` riêng** ngay sau: dòng nào có số chưa gắn nhỏ hơn số chưa gắn vừa gửi thì đặt `attributed_responses = responses − số chưa gắn vừa gửi`. Không gộp điều kiện đó vào câu đầu: nhánh cuối của `coverage` sẽ nâng nhầm mức bao phủ khi số gửi thấp hơn.
2. Ghi dòng tài khoản sau **toàn bộ** dòng ngày, xếp theo công cụ, ngày, `account_ref`. Chỉ ghi cho các dòng đã được nhận (`verdict.rows`): công cụ ngoài danh sách cho phép hoặc ngày bị từ chối thì không ghi tài khoản.
3. Ngày là `ACCEPTED` khi dòng ngày, số lượt chưa gắn hoặc phần tài khoản có đổi; không thì `UNCHANGED`. Người bị ảnh hưởng xét trên dữ liệu **sau khi gộp**. Lỗi khi ghi dòng tài khoản ⟹ rollback cả lô. Chỉ `generatedAt` mới hơn ⟹ `UNCHANGED`. `content_hash` giữ công thức cũ.
4. Thứ tự khóa (các ghi `intake_rejections` và rà soát công cụ ngoài danh sách giữ chỗ cũ, trước dòng ngày): đăng ký `FOR SHARE` → dòng ngày → dòng tài khoản → credential → khóa `usage-evidence` (xếp tăng dần, ngoài savepoint) → khuyến nghị (`lockMany`). Khóa `usage-evidence` giữ tới hết giao dịch, kể cả khi phần luật bị hoàn tác. Ghi vào `docs/rules/database-business.md`.

**Báo cho luật thu hồi:** `CollectorUsageAcceptedEvent` đổi thành danh sách cặp `{ applicationId, employeeId }`, phát **một** lần mỗi lô. Xét từng **(công cụ, ngày)** có đổi sau gộp và có lượt dương; công cụ khác cùng ngày mà không đổi thì không phát. Cặp gồm người giữ máy và mọi **người được tính** (§1 khoản 2) của các dòng tài khoản có lượt dương. Listener khóa đúng các cặp này. `negateForPeople` cũng nhận danh sách cặp: khóa khuyến nghị một lần cho đúng các cặp, không nhân chéo ứng dụng với người.

### 4.1. Xóa khi nghỉ việc (`D25-19`)

- Nhân viên có trạng thái `TERMINATED` và hôm nay ≥ ngày làm việc cuối + 30 ⟹ xóa **mọi** dòng `ai_usage_days` (dòng tài khoản mất theo), `tool_status_snapshots`, `intake_rejections` của **các đăng ký người đó từng giữ**. Số liệu của người khác trên cùng máy không đụng tới.
- Ngày làm việc cuối lấy ở dòng `EMPLOYEE_LEFT` của `organization_change_announcements` (`effective_on`), hệ thống ghi một lần khi đánh dấu người đó đã nghỉ, kể cả người chưa từng được xếp phòng. Chưa `TERMINATED` thì không xóa.
- Chạy trong job xóa 6 tháng đang có, sau nhánh 6 tháng, cùng cỡ lô, cùng loại nhật ký `COLLECTOR_DATA.PURGED`; phần `after` thêm lý do `HOLDER_LEFT`, không ghi tên, mã hay số người. Lô không xóa gì thì không ghi nhật ký. Dòng đang bị giao dịch khác khóa thì lượt đêm sau xóa.
- Dòng `intake_rejections` không gắn đăng ký nào thì không gắn được với người, để nhánh 6 tháng xóa.
- Đồng nghiệp từng dùng tài khoản của mình trên máy người đã nghỉ thì mất các ngày đó (`D25-22`).
- Bản xác nhận thông báo và bản ký `BM-06` **giữ lại** làm bằng chứng đã đồng ý, DB vẫn cấm xóa (`D25-23`).
- Bằng chứng đã chốt trong đề nghị thu hồi giữ theo đề nghị, như hiện nay.

## 5. Dùng cho MF-5

- **`licensing`** thêm vào `LicensingUsageApi` một hàm đọc: chủ tài khoản theo ứng dụng và khoảng ngày, lọc theo email **hoặc** theo nhân viên, trả `{ normalizedIdentifier, employeeId, from, until, isMachineAccount }`, `from` theo định nghĩa _bắt đầu_ ở §1 khoản 3. `usage` không đọc bảng của `licensing`. Không dùng `findHoldersByAccountIdentifiers` vì hàm đó gồm cả người từng giữ mà không có khoảng ngày.
- **`UsageEvidenceService`**, khi hỏi về nhân viên `P`, đọc hai nguồn rồi gộp ngày, không trùng:
  1. máy `P` giữ trong ngày đó: ngày có `OWN` hoặc `UNKNOWN`;
  2. mọi máy khác trong tổ chức có dòng mang một email **ứng viên** của `P` (email trên quyền, trong ánh xạ đang hiệu lực, email công việc), và hàm ở §1 khoản 2 trả `P` trong danh sách người được tính. Hiện hàm này lọc theo người giữ máy trước nên không thấy nguồn 2.

  Giữ điều kiện `COVERED`/`PARTIAL`, `asOf`, lượt dương. Vùng phủ của nguồn collector không đổi. Hỏi riêng một người và hỏi cả nhóm phải cho cùng kết quả.
- **`EmployeeEvidence`** thêm `otherAccountDates`: ngày mà `P` có ít nhất một lượt `OTHER` trên máy mình giữ và **không** có dùng ở bất kỳ máy nào trong ngày đó, không trùng, không sau `asOf`. Ngày có cả `OTHER` lẫn `COLLEAGUE` vẫn tính; ngày chỉ có `COLLEAGUE` thì không, vì đó là tài khoản công ty. Dòng nhân viên được giữ lại khi `appeared` **hoặc** `otherAccountDates` không rỗng; `appeared` vẫn chỉ nói về ngày có dùng, nên cách tính `NEVER_ACTIVE`, cổng danh tính và công thức độ tin cậy giữ nguyên (kết quả có thể đổi vì bớt ngày dương sai).
- **Đề nghị `G3`/`G4`** thêm cột `ghost_seat_recommendations.other_account_days` (`INTEGER`, cho phép `NULL`, CHECK không âm và chỉ có ở `G3`/`G4`), cạnh `inactive_days`: số ngày trong `otherAccountDates` từ `usableOn`, trừ ngày đã có nguồn khác nói là có dùng. Đề nghị mới luôn ghi, kể cả 0; đề nghị cũ là `NULL`. Lớn hơn 0 thì thêm nhãn `OTHER_ACCOUNT` vào `labels` (danh sách chữ tự do, bản cũ đọc được). **Không** thêm khóa vào JSON `evidence`: bộ đọc của BE cũ từ chối khóa lạ, quay lui sẽ hỏng cả bảng đề nghị. Không email. `MONITOR` nâng bậc thì ghi lại cột này cùng `inactive_days`. API vẫn trả `otherAccountDays` **bên trong** `evidence` của chi tiết và hàng đợi, lấy từ cột, cho cả IT và trưởng phòng.
- Câu cho trưởng phòng: _Có N ngày chỉ dùng phần mềm này trên máy công ty bằng tài khoản ngoài công ty._ Ngày mà hãng hoặc máy khác xác nhận có dùng tài khoản công ty thì không đếm.

## 6. Làn T — Tool

| Công cụ | Lấy tài khoản từ đâu | Email |
| --- | --- | --- |
| Codex | đầu mỗi phiên có mã người tạo **và** mã tài khoản (`reader.py`). Thiếu một trong hai ⟹ lượt chưa gắn tài khoản | log **không** có email. Tool nhớ cặp (mã người dùng, mã workspace) ⟷ email mỗi lần đọc tài khoản đang đăng nhập (`codex_account_snapshots.py`). Chưa từng thấy ⟹ `email = null` |
| Claude | log **không** có tài khoản. Ghép theo mã yêu cầu với sổ theo dõi Claude trong Tool, chỉ có khi nhân viên bật | có trong sổ. Không ghép được, sổ tắt, dòng bị cách ly ⟹ chưa gắn tài khoản |
| Antigravity | sổ từng lần gọi (`agy_invocation.py`): email trước và sau trùng nhau, chỉ nguồn `agy-cli`. Không dùng số tổng hợp của sổ cũ | có. Lệch, thiếu một phía, chồng nhau ⟹ chưa gắn tài khoản. Làm cuối, nhãn thử nghiệm |

- **`ref`** = `digest("ai-account/v1", công cụ, a, b)`, công cụ viết bằng mã gửi máy chủ (`CODEX`, `CLAUDE_CODE`, `ANTIGRAVITY_CLI`):

| Công cụ | `a` | `b` | Thiếu |
| --- | --- | --- | --- |
| Codex | `creator_user_id` (log) = `userId` (tài khoản đang đăng nhập) | `creator_account_id` (log) = `workspaceRouting.chatgptAccountId` | thiếu một trong hai ở log ⟹ chưa gắn; thiếu ở lần đọc tài khoản ⟹ không nhớ cặp đó |
| Claude | `user.account_uuid` | `organization.id` | dòng sổ đã bị từ chối sẵn |
| Antigravity | email đã chuẩn hóa | chuỗi rỗng | chưa gắn |

- Cùng một cặp mã mà đọc được email mới ⟹ Tool nhớ email mới nhất, dùng cho các lần dựng sau; không gửi lại ngày đã xong chỉ vì đổi email.
- Trong một lần dựng, một `ref` mà các lượt mang hai email khác nhau ⟹ **không gửi `ref` đó**, mọi lượt của nó thành chưa gắn. Không gửi `null`, vì máy chủ hiểu `null` là _chưa biết_ và giữ email đã lưu. Ngày đã xong thì phần chưa gắn tăng nên tự được gửi lại. Email không khớp đúng mẫu ở §3 (vd. `a..b@gmail.com`, quá 254 ký tự, có ký tự ẩn; khuôn email sẵn có của Tool rộng hơn máy chủ) ⟹ gửi `email = null`, không để cả lô bị 422.
- Hơn 20 tài khoản ở một cặp (ngày, công cụ): xếp theo số lượt giảm dần, bằng nhau thì theo `ref` tăng dần.
- **Claude:** hai nơi đang băm mã yêu cầu khác nhau (`adapters.py`, `claude_usage.py`) nên không ghép được. Sổ thêm hai cột tính ngay lúc nhận, khi còn đủ mã gốc: khóa ghép, băm **giống hệt** phía log; và `ref`; dòng cũ và dòng thiếu mã yêu cầu để trống, không ghép. Hai dòng sổ cùng khóa ghép ⟹ không ghép dòng nào. Không đổi cách băm phía log. Số lượt và token lấy từ các lượt **đã đếm trong log**, sổ chỉ cho biết tài khoản; lượt workflow bị loại như phần tổng.
- **Codex, đổi tài khoản giữa phiên:** mỗi lời gọi `account/read` trả được mã người dùng là **một lần đọc**, có giờ riêng, ở các đường đọc sẵn có (không thêm lịch đọc mới). Có ba đường: thăm dò hạn mức (`desktop_codex_status.py`), ảnh chụp tài khoản (`codex_account_snapshots.py`) và đọc trạng thái (`provider_status.py`). Mã người dùng lấy từ kết quả gốc, trước khi bộ đọc loại kết quả vì email thiếu hoặc sai dạng. Hai lần đọc trước và sau trong cùng một lượt thăm dò đều tính, **kể cả khi hai lần khác nhau và lượt thăm dò bị bỏ**. Tool lưu thành các khoảng `(mã người dùng đã băm, ref hoặc rỗng, giờ đọc đầu, giờ đọc cuối)`: trùng **cả hai** mã với khoảng cuối thì dời giờ đọc cuối, khác thì mở khoảng mới. Hai lần đọc cùng giờ thì theo thứ tự ghi. Lần đọc có mã người dùng khác `A` là _khác `A`_, **kể cả khi thiếu workspace** nên không tạo được `ref`; khoảng của chính người đó mà thiếu workspace thì bỏ qua khi xét phiên của họ. Đủ hai mã thì so cả cặp: cùng người mà đổi workspace là _khác_. Với một phiên do `A` mở lúc `t`: lấy khoảng **đầu tiên** khác `A` có giờ đọc cuối > `t`. Khoảng đó bắt đầu trước hoặc đúng `t` ⟹ mốc là `t`. Không thì mốc là giờ đọc cuối của khoảng ngay trước nó, nhưng không sớm hơn `t`; không có khoảng nào trước nó thì mốc là `t`. Lượt có giờ **muộn hơn** mốc ⟹ chưa gắn; đúng mốc trở về trước ⟹ của `A`. Không có lần đọc nào khác `A` ⟹ cả phiên của `A`. Dữ liệu nằm trong `.runtime`, giữ tới khi gỡ ghi danh, không xóa theo ngày: mỗi lần đổi tài khoản chỉ thêm một dòng. Quá 1000 khoảng thì bỏ khoảng cũ nhất. Sổ ghi giờ **mất lịch sử**: giờ **đọc cuối** của khoảng vừa bị bỏ, hoặc giờ dựng lại khi tệp sổ bị hỏng. Phiên mở **trước** giờ đó ⟹ cả phiên chưa gắn; mở đúng giờ đó trở đi thì xét bình thường. Sổ mới tinh của lần ghi danh thì chưa mất gì, áp luật bình thường. **Gắn lại bản cài trong cùng lần ghi danh** xóa `.runtime` nên cũng mất sổ: sổ mới phải có giờ mất lịch sử bằng giờ gắn lại, kể cả khi trước đó chưa có sổ. Ghi giờ này không cần cờ xác nhận, vì trong đó không có dữ liệu tài khoản nào.
- **Antigravity:** ghép theo `(store, event_id)` của `invocation_events` với các lượt **đã đếm vào tổng**; số lượt và token lấy từ tập đã đếm. Email lấy từ nhãn **sau đối soát** của lượt trong sổ (`events.email`), không lấy từ lần gọi: nhãn đã bị xóa vì xung đột thì lượt chưa gắn. Lượt chỉ có trong sổ thì bỏ. Bộ gắn tài khoản tự loại nguồn khác `agy-cli`, không dựa vào bước lọc phía sau.
- **Không đọc sớm:** phiên không có trường, sai kiểu hoặc `false` ⟹ coi là chưa xác nhận: không đọc tài khoản **để gửi**, không ghi bảng cặp mã ⟷ email, không gửi `accounts`. Cờ nằm trong trạng thái đã lưu và trong vé; cờ đổi ⟹ `epoch` mới, vé cũ hết hiệu lực. Cờ lưu kèm số thứ tự của lần hỏi phiên đã trả nó; số này khác `appliedSeq` ⟹ coi là `false`. Nhờ vậy bản Tool 5A dùng chung thư mục trạng thái không làm cờ cũ sống lại. Cổng kiểm vé cũng so lại cờ: vé mang cờ `true` mà trạng thái hiện tại không còn cờ hiệu lực ⟹ vé hết hiệu lực, không gửi thân đã dựng, đi nhánh dựng lại chung. Mỗi lần ghi sổ hay tra email cũng qua cổng này với vé của lượt, vì một lượt đọc có thể kéo dài qua lúc cờ đổi. Vé phải có cờ **trước** khi mở sổ, ghi sổ hay tra email, không phải đọc rồi mới bỏ trường. Các chỗ đọc tài khoản đang có để hiện hạn mức tại máy giữ nguyên. Cổng được hỏi lại trước mỗi lô như 5A. Kết quả hỏi máy chủ tin được tối đa 15 phút (`SPEC-5A` P18): cờ vừa tắt mà Tool chưa biết thì lô có thể mang email, nhưng máy chủ từ chối và không lưu gì.
- **403 `DEVICE.ACCOUNT_IDENTITY_NOT_ACKNOWLEDGED`** ⟹ xử như 409 của 5A: bỏ ảnh chụp, `verify_now()`; phiên mới `ACTIVE`, cùng ghi danh, tập công cụ không rộng hơn thì dựng lại theo cờ mới và gửi, tính chung **một** lần dựng lại của lượt, dùng vé mới nhất (`SPEC-5A` §10.10 khoản 1), không hỏi lại đồng ý. Cổng tại máy từ chối trước khi gửi **chỉ vì cờ đổi** ⟹ xử y như vậy. Phiên không `ACTIVE` ⟹ dừng lượt, **không** gửi bản bỏ email. Lô đã nhận trước đó trong lượt vẫn liệt kê trong `days`. Các 403, 422 khác, kể cả 422 của BE bản cũ: dừng như 5A, không tự bỏ email rồi gửi lại.
- **Gửi bổ sung email:** checkpoint thêm danh sách `ref` còn thiếu email theo (công cụ, ngày), chỉ chứa `ref`. Một cặp thành cần gửi lại khi danh sách `accounts` **vừa dựng, sau khi cắt còn 20 mục**, có một `ref` đang chờ kèm email. `ref` bị cắt khỏi danh sách hay đã mất log thì chờ, không làm gửi lặp. Checkpoint cũng nhớ số lượt chưa gắn đã gửi của từng cặp: số vừa dựng **lớn hơn** (vd. chiều nay mới thấy tài khoản đã đổi từ hôm qua) thì cặp đó cũng thành cần gửi lại, kể cả đã xong. Cả hai chỉ áp trong cửa sổ 14 ngày và sau mốc xác nhận. `ref` chỉ ra khỏi danh sách khi một request **có đúng `ref` đó kèm email** được nhận ở ngày đó; lần gửi bị bỏ `accounts` hoặc không có `ref` đó, hay ngày bị `REJECTED`, thì chưa tính. Lần gửi không có `accounts` ghi số chưa gắn bằng toàn bộ lượt; cặp đã xong mà checkpoint cũ không có số này cũng hiểu như vậy, nên không bị gửi lại vô cớ. Log đã mất nên không dựng lại được thì chờ tới khi hết 14 ngày.
- Bảng cặp mã ⟷ email nằm trong `.runtime`, gắn với lần ghi danh; gỡ ghi danh, ghi danh lại, đổi người giữ đều xóa.
- **Hiển thị:** báo cáo HTML của lượt gửi hiện bảng tài khoản (email, lượt, token) và phần chưa gắn của **các ngày đã được nhận trong lượt**, theo đúng nội dung lần gửi được nhận: đường gửi báo cho phần dựng HTML từng lô đã nhận, chỉ giữ trong bộ nhớ của lượt; không dựng từ ảnh chụp cuối, vì lượt dựng lại sau 403 không còn email của lô đầu. Biên nhận chỉ ở mức ngày, nên tiêu đề bảng ghi _đã gửi trong yêu cầu_, không ghi máy chủ đã lưu từng công cụ (như `SPEC-5A` §3.4):

| Lượt | Bảng tài khoản trong HTML |
| --- | --- |
| không gửi gì, hoặc chưa ngày nào được nhận | không có bảng |
| gửi đủ, có ngày bị từ chối (mã 7), hoặc dừng vì lỗi tạm thời (mã 6) | các ngày `ACCEPTED`, `UNCHANGED`. Riêng mã 6 khi mốc hoặc cờ đổi (409, 403 cờ email) mà **chưa dựng lại xong** thì không có HTML mới: số đã thu không còn hiệu lực (`SPEC-5A` §10.11 khoản 3) |
| dừng vì 401, 403, 422, đổi ghi danh | **không có HTML mới**, như 5A; `days` vẫn liệt kê ngày đã nhận |
| gửi lại bản không có `accounts` | ghi _không gửi thông tin tài khoản_ cho các ngày của lần gửi lại |

  Ba câu cam kết không gửi email ở màn ghi danh, `USER_GUIDE_VI.md`, HTML đổi theo cờ. `be-upload --dry-run` thay email bằng `***`; log, thông báo lỗi, `scheduled-upload-status.json`, checkpoint **không** có email. Phía máy chủ: log, nhật ký kiểm toán và bằng chứng đề nghị cũng không.

**Bước 0: đã chạy 25/12 trên máy Owner, đạt.** 96 phiên Codex trong 30 ngày đều có đủ hai mã, 5 cặp khác nhau. Mã người dùng, mã workspace và cả cặp khi đọc tài khoản đang đăng nhập đều **trùng** với log; phiên mới nhất đúng cặp đó. Chỉ so trùng hay khác, không ghi mã nào. Chưa thử: hai người chung một workspace (VD-31b dùng dữ liệu giả).

## 7. Tương thích

| Tình huống | Kết quả |
| --- | --- |
| Tool 5A → BE 5B | nhận như cũ; ngày là `UNKNOWN` |
| Tool 5A gửi lại ngày mà Tool 5B đã gửi | dòng tài khoản giữ nguyên, phần chưa gắn tăng ⟹ ngày giữ seat |
| Tool 5B → BE 5A | phiên không có cờ ⟹ không gửi `accounts` |
| phiên từ BE 5B, rồi POST rơi vào BE 5A (đang quay lui) | 422, dừng lượt, lượt sau hỏi lại phiên |
| BE 5A chạy lại trên schema 5B | ghi được; phần BE 5A thêm vào là chưa gắn tài khoản, ngày đó giữ seat, kể cả sau khi BE 5B chạy lại |
| Quay BE về bản trước 5B sau khi đã có đề nghị có `other_account_days` | đọc được bình thường, chỉ không hiện số ngày. BE cũ nâng bậc một đề nghị `MONITOR` thì cột giữ số cũ: số này chỉ để đọc, không quyết thu hồi |

Thứ tự: BE deploy → phát hành thông báo có cờ → nhân viên xác nhận → cài Tool mới.

## 8. Ví dụ nghiệp vụ

Mức: `U` hàm thuần hoặc bộ đọc; `C` cả lượt Tool qua `desktop_worker.upload_main` với máy chủ giả; `I` Postgres thật; `H` gọi HTTP thật vào BE; `E` máy thật.

Bối cảnh chung, trừ khi ca ghi khác: không có danh tính nào còn `OPEN`, seat không bị cổng nào khác của MF-5 chặn, không có ngày dùng nào ngoài các ngày ca đó nêu; hôm nay 22/12/2026, giờ Việt Nam, ngưỡng 30, 60, 90 ngày. Lan giữ máy L, email công việc `lan@congty.vn`, được cấp seat ChatGPT `K2` với tài khoản `lan.ai@congty.vn` từ 01/08, `usableOn` 01/08. Minh được cấp `minh@congty.vn` cùng ngày. `x@gmail.com` là Gmail riêng. "Nguồn âm" = báo cáo của hãng bao phủ liên tục 24/08 → 21/12, còn mới, kết luận được "không dùng".

### 8.1. Làn B

| VD | Mức | Cho | Thì |
| --- | --- | --- | --- |
| VD-1 | I | ngày 20/12: 13 lượt; `lan.ai@` 2, `x@gmail.com` 8, một `ref` không email 2 | `OWN` 2, `OTHER` 8, `UNKNOWN` 3 (2 của `ref`, 1 chưa gắn); Lan có dùng |
| VD-2a | I | nguồn âm, Lan không có trong đó; máy L có `x@gmail.com` ở 5 ngày 15–19/12, mỗi ngày 10 lượt, gắn đủ | sau lượt quét: `G3` bậc `ACTION`, `NEVER_ACTIVE`, `otherAccountDays` = 5, nhãn `OTHER_ACCOUNT` |
| VD-2b | I | như VD-2a, báo cáo hãng có Lan hoạt động lần cuối 07/10; `x@gmail.com` có thêm ngày 30/07 | `G4` bậc `REVIEW`, `lastActiveDate` 07/10, `inactiveDays` 75; `otherAccountDays` = 5, không đếm 30/07 |
| VD-2c | I | chỉ có collector với `x@gmail.com`, không nguồn âm | không tạo đề nghị |
| VD-2d | I | như VD-2a, nhưng báo cáo hãng đã quá hạn độ mới | không tạo đề nghị |
| VD-3 | I | như VD-2a, thêm ngày 20/12 có 11 lượt: `x@gmail.com` 10, 1 chưa gắn | `activeDates` = {20/12}; không tạo `G3` |
| VD-4 | I | nguồn âm như VD-2a; 18/12 có 4 lượt, 19/12 có 0 lượt, đều không có `accounts` | `G3`/`G4`, `activeDates`, số và mức bao phủ bằng đúng kết quả của mã trước 5B: `activeDates` = {18/12}, không tạo đề nghị |
| VD-5 | I | máy L chỉ có `minh@congty.vn` | Minh có dùng; Lan không; nhóm `COLLEAGUE`; `otherAccountDays` của Lan = 0 |
| VD-5b | I | tài khoản cấp cho Minh trùng email công việc của Lan; dùng trên máy L | tính cho Minh, không tính cho Lan |
| VD-5c | I | hai thuê bao cùng ứng dụng cấp cùng email cho Minh và Hà; dùng trên máy L | tính cho cả Minh và Hà |
| VD-5d | I | `lan@congty.vn` (email công việc của Lan) thuộc quyền tài khoản máy, Hà phụ trách; dùng trên máy L | `COLLEAGUE`; Hà và Lan đều không có ngày dùng. Thêm quyền cá nhân cùng email cho Minh ở **thuê bao khác** của cùng ứng dụng: tính cho Minh |
| VD-5e | I | hai thuê bao cùng ứng dụng cấp cùng email cho Lan và Hà; dùng trên máy L | `OWN`; tính cho Lan, không tính cho Hà |
| VD-5f | I | như VD-2a, nhưng thay `x@gmail.com` bằng `lan.nguyen@congty.vn`, không có trên quyền, ánh xạ hay hồ sơ nào | `UNKNOWN`; Lan có dùng 5 ngày; không tạo đề nghị; IT thấy email đó |
| VD-5g | I | IT ánh xạ `minh.old@doitac.vn` cho Minh ở ứng dụng ChatGPT; dùng trên máy L. Rồi IT kết thúc ánh xạ | `COLLEAGUE`, tính cho Minh. Sau khi kết thúc: `OTHER`, không tính cho ai. Cùng ánh xạ nhưng ở ứng dụng khác: `OTHER` |
| VD-5h | I | thay quyền ở bối cảnh chung: Minh **chỉ** có quyền với `minh.ai@congty.vn`, email công việc `minh@congty.vn`, email này chưa từng có ánh xạ; máy L dùng `minh@congty.vn` | `COLLEAGUE`, tính cho Minh, không tính cho Lan |
| VD-5i | I | một nhân viên khác có email công việc `an@gmail.com`; máy L dùng `x@gmail.com` | `OTHER`: Gmail không thành tên miền công ty |
| VD-5j | I | hệ thống đã tự khớp `lan@congty.vn` (email công việc của Lan, không có trên quyền nào) cho Lan; IT gỡ ánh xạ đó; máy của **Minh** dùng `lan@congty.vn` | trước khi gỡ: `COLLEAGUE`, tính cho Lan. Sau khi gỡ: `UNKNOWN`, tính cho Minh, không tính cho Lan |
| VD-5k | I | nguồn âm như VD-2a; ngày 18/12 trên máy L **tổng 10 lượt**: `x@gmail.com` 10, `minh@congty.vn` 0 lượt 5 token | Minh không có ngày dùng, sự kiện không có cặp của Minh; chưa gắn 0; Lan không có ngày dùng, `otherAccountDays` = 1 |
| VD-5l | I | Lan có quyền ghi `lan.ai@congty.vn`; cùng email đó có ánh xạ đang hiệu lực tới Minh; dùng trên máy L | `OWN`, tính cho Lan, không tính cho Minh: quyền đi trước ánh xạ |
| VD-6 | I | thay quyền ở bối cảnh chung: quyền `lan.ai@` có `validFrom` 10/12, `validUntil` 20/12, dùng ngày 09, 10, 19, 20/12 | `OWN` ở 10 và 19; `UNKNOWN` ở 09 và 20 (tài khoản công ty, ngày đó không ghi của ai) |
| VD-6b | I | thay quyền ở bối cảnh chung: quyền `lan.ai@` của Lan có `validUntil` 15/12, từ 15/12 tài khoản đó cấp cho Minh; dùng trên máy L ngày 14 và 15 | 14/12: Lan có, Minh không; 15/12: Minh có, Lan không |
| VD-6c | I | thay quyền ở bối cảnh chung: quyền **cấp mới** (không phải chuyển gói) của Lan cho `lan.ai@congty.vn` có `validFrom` 10/12, tác vụ cấp xong 13/12 nên `usableOn` 13/12; dùng ngày 11/12 | `OWN`; ngày 11/12 không tính cho seat vì trước `usableOn` |
| VD-6d | I | quyền sinh từ chuyển gói tại chỗ: `validFrom` 10/12, `grantedOn` 13/12, tài khoản mới `lan2@congty.vn`; dùng `lan2@` ngày 11 và 13/12; đọc lúc chưa hoàn tất và sau khi hoàn tất | chưa hoàn tất: cả hai ngày `UNKNOWN`. Sau: 11/12 `UNKNOWN`, 13/12 `OWN`. Hỏi hàm của `licensing` theo email và theo nhân viên ra cùng khoảng |
| VD-6e | I | máy L bàn giao từ Lan sang Minh ngày 20/12, hai đăng ký, mỗi đăng ký 1 lượt chưa gắn trong ngày đó | Lan và Minh đều có ngày 20/12, như trước 5B |
| VD-6f | I | quyền cấp mới của **Minh** cho `chung@congty.vn` có `validFrom` 10/12, tác vụ cấp **còn mở**; máy L dùng email đó ngày 11/12 | `COLLEAGUE`, tính cho Minh, không tính cho Lan; tác vụ xong ngày 13/12 thì ngày 11/12 không giữ seat của Minh vì trước `usableOn` |
| VD-7 | I | `ref` R gửi `email = null`; gửi lại cùng số có email | một dòng, có email, `ACCEPTED`; gửi tiếp `null`: `UNCHANGED`, email còn |
| VD-7c | I | R gửi `LAN.AI@congty.vn` rồi `lan.ai@congty.vn`; và đảo thứ tự | lưu và trả `lan.ai@congty.vn`; không mâu thuẫn; lần hai `UNCHANGED` |
| VD-7b | I | R gửi email A rồi email B; và chiều ngược lại; cùng ngày có `ref` S với email C | cả hai chiều: R `email_conflicted`, không email, tính là `UNKNOWN`; S giữ nguyên email và nhóm |
| VD-8 | I | R `(10, 500)` rồi `(6, 700)`; và đảo thứ tự | `(10, 700)` ở cả hai |
| VD-8b | I | lần 1: 10 lượt, `x@gmail.com` 5, còn 5 chưa gắn; lần 2: 10 lượt, `y@gmail.com` 5, còn 5 chưa gắn; và đảo thứ tự | chưa gắn 5 ở cả hai; Lan có dùng; GET trả 10, hai tài khoản 5 và 5, chưa gắn 5 |
| VD-8f | I | một lần gửi: 10 lượt, `x@gmail.com` 5, một `ref` có `email = null` 5 | chưa gắn 0; Lan có dùng nhờ `ref` không email |
| VD-8g | I | dòng ngày có trước migration, 8 lượt; gửi 12 lượt, `x@gmail.com` 12. Ca hai: ngày mới, gửi 12 lượt như trên rồi gửi 8 lượt không có `accounts` | chưa gắn 8, tổng 12 ở cả hai; GET của dòng cũ trước khi gửi trả chưa gắn 8 |
| VD-8h | I | BE 5B nhận 8 lượt, `x@gmail.com` 8; chạy đúng câu ghi của BE 5A với 12 lượt; BE 5B nhận lại 8 lượt như đầu | tổng 12, chưa gắn 4; Lan có dùng |
| VD-8c | I | sáng gửi 8 lượt không có `accounts`; chiều gửi 8 lượt, `x@gmail.com` 8 | chưa gắn 8; Lan có dùng |
| VD-8d | I | gửi lại y hệt, chỉ `generatedAt` mới hơn | `UNCHANGED`, không phát sự kiện |
| VD-8e | I | đang có `(10, 500)` `PARTIAL`, chưa gắn 0; gửi `(6, 300)` `COVERED` không `accounts` | số và mức bao phủ giữ nguyên, chưa gắn 6, `ACCEPTED` |
| VD-9 | U + H | 21 mục; `ref` 63, 65 ký tự, chữ hoa, trùng; email sai dạng, có ký tự ẩn, 255 ký tự; tổng lượt vượt; tổng token vượt; `NOT_OBSERVABLE` có tài khoản; `accounts: null`; thiếu `email`; trường lạ; request hai ngày, một ngày đúng một ngày sai | 422; không dòng ngày, dòng tài khoản, `intake_rejections` nào mới, `last_accepted_at` không đổi (dấu vết xác thực của credential giữ như hiện nay), không phát sự kiện. 20 mục hợp lệ thì nhận; hai ngày, mỗi ngày 20 mục cũng nhận |
| VD-10 | I | máy `ACTIVE`, thông báo chưa có cờ, thân có `accounts` (cả `[]`) | 403 mã mới; không dòng ngày, dòng tài khoản, `intake_rejections` nào mới; `last_accepted_at` không đổi |
| VD-11 | I + H | bản hiện hành tắt cờ; phát hành bản bật cờ, `requiresReacknowledgement` (a) vắng, (b) `false`, (c) `true` | (a) 422; (b) `MONITORING_NOTICE.REACKNOWLEDGEMENT_REQUIRED`; (c) máy chờ xác nhận, xác nhận xong phiên trả `true` |
| VD-11f | H | bản hiện hành bật cờ tài khoản, tắt cờ trạng thái công cụ; phát hành (a) vắng `includesAccountIdentity`, `requiresReacknowledgement = false`; (b) từ **cùng bản hiện hành ban đầu**: tài khoản bật, trạng thái công cụ bật, `requiresReacknowledgement = false` | (a) nhận, phiên trả `false`; (b) `MONITORING_NOTICE.REACKNOWLEDGEMENT_REQUIRED` |
| VD-11b | I | GET phiên đang chạy; giao dịch phát hành bản bật cờ COMMIT **trong lúc** đó: điểm dừng đặt ngay sau câu SQL đọc trạng thái, trước mọi câu đọc tiếp theo của phiên | phiên trả hoặc (`ACTIVE`, `false`) hoặc (chờ xác nhận, `false`); không bao giờ (`ACTIVE`, `true`) |
| VD-11d | I | bật → bật, rồi bật → tắt, cả hai lần gửi `requiresReacknowledgement = false` | phiên `true`, rồi `false`; máy vẫn `ACTIVE` |
| VD-11c | I | thông báo đang bật, máy đã xác nhận; lô có `accounts` giữ khóa đăng ký; phát hành bản mới **yêu cầu xác nhận lại** tới. Rồi chiều ngược: phát hành giữ khóa trước, lô chờ | chiều một: phát hành chờ, lô được nhận, lô sau 403 `DEVICE.NOT_ACKNOWLEDGED`. Chiều hai: lô chờ rồi nhận 403 đó. Lô nào bị 403 thì không thêm dòng ngày, dòng tài khoản nào; dòng từ chối vẫn ghi như 5A |
| VD-11e | I | thông báo đang bật; giao dịch khác giữ khóa đăng ký nên lô có `accounts` đang chờ; bản **tắt cờ, không yêu cầu xác nhận lại** COMMIT; rồi nhả khóa | lô nhận 403 `DEVICE.ACCOUNT_IDENTITY_NOT_ACKNOWLEDGED`, máy vẫn `ACTIVE` |
| VD-12 | H | IT phụ trách, chính Lan, IT ngoài phạm vi, trưởng phòng, Minh, người giữ máy trước đọc số liệu máy L | IT phụ trách qua `/devices/{id}/usage` và Lan qua `/me/…`: thấy email. IT ngoài phạm vi: trang rỗng. Người giữ trước qua `/me/…`: chỉ ngày của mình. Trưởng phòng gọi `/devices/…`: 403. Minh gọi `/me/…`: 404. Khóa JSON của mỗi GET đúng bằng khóa trước 5B cộng hai trường ở §3 |
| VD-12b | H | Lan chuyển từ phòng X sang phòng Y; IT của X, IT của Y đọc số liệu máy L | IT của Y thấy cả ngày trước khi chuyển; IT của X: trang rỗng |
| VD-13 | H | trưởng phòng mở chi tiết và hàng đợi của VD-2a | đúng số ngày. Khóa của `evidence`, kể cả từng phần tử `sources[]`, đúng bằng khóa `headEvidenceOf` trả trước 5B cộng `otherAccountDays` |
| VD-14 | I | `G3` của Minh đang mở; ngày dùng 18/12, sau `usableOn` của Minh; máy L đã gửi 6 lượt đều thuộc một `ref` có `email = null` (Lan đang được tính ngày này); nay gửi lại cùng số, `ref` đó có `minh@congty.vn` | ngày `ACCEPTED`; ngay sau commit đề nghị của Minh `NEGATED`; Lan không còn ngày đó. Gửi lại: `UNCHANGED` |
| VD-14e | I | như VD-14, nhưng lần đầu gửi 6 lượt **không** có `accounts` | Minh như VD-14; Lan **vẫn** có ngày đó vì phần chưa gắn giữ mức lớn nhất |
| VD-14f | I | như VD-14, nhưng Minh được nhận ra (a) chỉ nhờ ánh xạ, (b) chỉ nhờ email công việc (chưa từng có ánh xạ). Ở cả hai, quyền và seat của Minh ghi `minh.ai@congty.vn`, không phải email đang dùng | cả hai: đề nghị của Minh `NEGATED` ngay sau commit |
| VD-14g | I | một lô có Codex 5 lượt và Claude 5 lượt cùng ngày; gửi lại, Codex thành 8 lượt, Claude y nguyên | sự kiện chỉ có cặp của ứng dụng ChatGPT |
| VD-14h | I | `G3` của Lan đang mở, máy L có `lan.cu@doitac.vn` ngày 18/12 (`OTHER`), email này là thành viên chưa khớp ai, không có hoạt động, trong báo cáo hãng vừa nhập; IT ánh xạ nó cho Lan; rồi chạy lượt quét tuần | sau khi ánh xạ: GET trả `OWN`, đề nghị **vẫn mở**. Sau lượt quét: `NEGATED` |
| VD-14b | I | như VD-14, đề nghị của Minh ở `RECLAIM_DECIDED` quyết ngày 10/12; ngày dùng (a) 15/12, (b) 09/12 | (a) vẫn mở, gắn cờ 15/12; (b) không đổi |
| VD-14c | I | ứng dụng A (Codex) và B (Claude), Lan và Minh đều có seat và `G3` đang mở ở cả hai. Ngày 18/12, máy Lan: A dùng tài khoản của Minh, B dùng tài khoản của Lan; máy Minh: A dùng tài khoản của Lan, B dùng tài khoản của Minh. Hai lô gửi song song, thử cả hai thứ tự | không `40P01`. Mỗi lô phát đúng **một** sự kiện. Cặp của lô máy Lan: (A, Lan), (A, Minh), (B, Lan). Cặp của lô máy Minh: (A, Lan), (A, Minh), (B, Minh). Khóa `usage-evidence` của mỗi lô đúng ba cặp đó, lấy xong trước `lockMany`. Cuối cùng cả bốn đề nghị `NEGATED` |
| VD-14d | I | luật ném lỗi trong savepoint; giao dịch dừng **sau** khi hoàn tác savepoint, trước COMMIT; lượt quét tuần của Minh chạy song song | lượt tuần phải chờ khóa `usage-evidence`; số liệu vẫn commit; đề nghị do lượt tuần xử theo số mới |
| VD-15 | I | xóa dữ liệu quá 6 tháng, có ngày đúng mốc cắt | ngày trước mốc mất cùng dòng tài khoản; ngày đúng mốc còn; số đếm trong nhật ký vẫn theo dòng ngày |
| VD-19 | I | Lan làm việc tới 20/11, đã `TERMINATED`; từng giữ máy K tới 01/11 và máy L tới 20/11; Minh giữ máy L từ 21/11. Chạy job ngày 19/12 rồi 20/12 | 19/12: chưa xóa gì. 20/12: mất hết dòng của Lan ở cả K và L, gồm dòng tài khoản, ảnh chụp trạng thái và dòng từ chối của các đăng ký đó, kể cả ngày Minh dùng tài khoản của mình trên máy L khi Lan còn giữ; dòng của đăng ký Minh còn nguyên; bản xác nhận còn; nhật ký có số đếm, không có tên. Chạy lại: không xóa, không ghi nhật ký. Mọi dữ liệu trong ca này mới hơn 6 tháng |
| VD-19b | I | dựng thẳng trong DB: có dòng `EMPLOYEE_LEFT` ngày 01/11, nhưng Lan **chưa** `TERMINATED` | không xóa |
| VD-19c | I | người **chưa từng được xếp phòng** từng giữ máy K (nhận máy bằng luồng đổi người giữ, vì luồng khai ban đầu từ chối người chưa có phòng), làm việc tới 20/11, đã được đánh dấu nghỉ qua hồ sơ nghỉ việc. Chạy job ngày 20/12 | xóa như VD-19 |
| VD-16 | I | cùng một ngày: máy 1 `OTHER`, máy 2 `OWN` của Lan; và cả hai máy `OWN` | một ngày dùng ở cả hai ca; `otherAccountDays` = 0 |
| VD-16c | I | 19/12 cả hai máy của Lan đều chỉ có `x@gmail.com`; 18/12 máy L có `x@gmail.com` và `minh@` | `otherAccountDays` = 2 |
| VD-16d | I | máy L có `x@gmail.com` ở 5 ngày 15–19/12, gắn đủ; báo cáo hãng ghi Lan hoạt động ở 2 trong 5 ngày đó | `otherAccountDays` = 3 |
| VD-16b | I | Minh dùng trên máy mình và trên máy Lan cùng ngày | Minh có một ngày dùng |
| VD-17 | I | công cụ ngoài danh sách cho phép của ngày, có `accounts`; dòng ngày cũ đã có sẵn | không ghi dòng tài khoản |
| VD-17b | I | lỗi khi ghi dòng tài khoản | cả lô rollback, dòng ngày cũng không đổi |
| VD-18 | U + I | (a) khuôn JSON `evidence` do 5B ghi, đọc bằng **đúng** `schema` của BE trước 5B (chép vào test); (b) đề nghị cũ có cột `NULL`; đề nghị mới có 0 | (a) đọc được, không có khóa mới; (b) phân biệt `null` và 0 |
| VD-18b | H | trưởng phòng mở hai đề nghị đó | `null` và `0` |

### 8.2. Làn T

| VD | Mức | Cho | Thì |
| --- | --- | --- | --- |
| VD-30 | C | phiên trả `false`; thiếu trường; trả chuỗi `"true"` | không `accounts`; không mở, không ghi sổ tài khoản, không tra email ở sổ nào (kiểm bằng hàm theo dõi trên **từng** đường đọc) |
| VD-30b | U + C | trạng thái đã lưu cờ `true` ở lần hỏi số 5; bản Tool 5A dùng chung thư mục hỏi lại lần 6, giữ khóa lạ và chỉ dời `appliedSeq`, `verifiedAt` | vé mới của bản 5B: `false`, tới khi chính bản 5B hỏi lại phiên. Vé đã cấp ở lần 5 và lô đã dựng kèm email: không POST thân đó; hỏi lại phiên rồi dựng lại một lần |
| VD-31 | C | kho Codex hai phiên của hai tài khoản, một chưa biết email | hai mục, một `email = null`; tổng khớp |
| VD-31b | U | ba cặp (người, workspace): (u1, w1), (u2, w1), (u1, w2) | ba `ref` khác nhau, không lẫn email; đọc lại (u1, w1) ra đúng `ref` cũ |
| VD-32 | U | Claude: cùng mã yêu cầu đi qua **hai bộ đọc thật**, 5 lượt trong log mỗi lượt 100 token, năm mã yêu cầu khác nhau; sổ có 3 mã trong số đó, cùng một tài khoản và tổ chức, sổ ghi mỗi lượt 300 token | một mục 3 lượt, 300 token; 2 lượt chưa gắn; `ref` bằng băm của đúng hai mã trong sổ |
| VD-32b | U | Claude: sổ tắt; thiếu mã yêu cầu; dòng cách ly; hai dòng sổ cùng khóa ghép (dựng thẳng trong SQLite, hai `request_key` khác nhau); lượt workflow | không gắn; workflow không có ở cả tổng lẫn phần chia |
| VD-32c | U + C | (a) hôm qua đã gửi xong, `ref` Claude R có email A, 5 lượt; hôm nay sổ có thêm dòng của ngày đó, R mang cả email A và B; (b) hai tài khoản Codex, một có email 255 ký tự, một là `a..b@gmail.com` | (a) ngày hôm qua được gửi lại, không có R, 5 lượt chưa gắn; (b) `email = null`, lô được nhận |
| VD-33 | U | phiên do A mở 09:00; Tool đọc tài khoản lúc 10:00 (A) và 10:05 (B); lượt lúc 09:30, 10:00, 10:03, 10:10. Chạy lại sau khi khởi động lại | 09:30 và 10:00 của A; 10:03 và 10:10 chưa gắn; cả hai lần giống nhau |
| VD-33b | U | như trên, không có lần đọc 10:00, sổ không có khoảng nào trước đó | cả bốn lượt chưa gắn |
| VD-33c | U | như VD-33, nhưng 10:00 (A) và 10:05 (B) là hai lần đọc của **cùng một** lượt thăm dò bị bỏ | như VD-33 |
| VD-33e | U | như VD-33, nhưng lần đọc 10:05 thấy mã người dùng của B mà thiếu workspace | như VD-33 |
| VD-33g | U | như VD-33, rồi tệp sổ hỏng và được dựng lại lúc 11:00; thêm một phiên do A mở 11:30 | mọi lượt của phiên 09:00 chưa gắn; phiên 11:30 của A |
| VD-33h | U | như VD-33, nhưng lần đọc 10:05 có mã người dùng và workspace của B mà không có email; chạy qua **từng** đường đọc thật trong ba đường ở §6 | như VD-33 |
| VD-33i | U | phiên (u, w1) mở 09:00; đọc (u, w1) lúc 10:00 rồi (u, w2) lúc 10:05; lượt 09:30 và 10:03 | 09:30 của (u, w1); 10:03 chưa gắn |
| VD-33j | U | sổ vượt 1000 khoảng, khoảng bị bỏ là 09:00–09:30, các khoảng còn lại đều của A; ba phiên do A mở 09:15, 09:30, 09:45, mỗi phiên một lượt lúc 09:50; xét cả sau khi tải lại sổ | lượt của phiên 09:15 chưa gắn; của phiên 09:30 và 09:45 thuộc A |
| VD-33k | U | phiên do B mở 10:04; đọc B thiếu workspace lúc 10:05, C thiếu workspace lúc 10:06; lượt lúc 10:05 và 10:07 | cả hai chưa gắn: bỏ qua khoảng của B thiếu workspace, C là khoảng khác đầu tiên, không có khoảng nào trước nó nên mốc là 10:04 |
| VD-33f | C | ngày 20/12 gửi lần đầu sáng 21/12, 5 lượt của A, email của A đã biết, không có `ref` chờ, đã xong; lần đọc gần nhất trước đó là 09:00 ngày 20/12; chiều 21/12 đọc thấy B; 2 trong 5 lượt có giờ sau 09:00 | lượt gửi chiều 21/12 gửi lại (Codex, 20/12) với 3 lượt của A, 2 chưa gắn; lượt sau nữa không gửi lại |
| VD-33d | U | phiên do A mở 01/12, thấy B ngày 03/12, có lượt ngày 14/12; quét ngày 14/12 và ngày 20/12 | lượt 14/12 chưa gắn ở cả hai lần quét |
| VD-33l | U | như VD-33, rồi gắn lại bản cài lúc 11:00 trong cùng lần ghi danh; sau đó chỉ đọc thấy A; thêm một phiên do A mở 11:30 | mọi lượt của phiên 09:00 chưa gắn; phiên 11:30 của A |
| VD-34 | U | Antigravity: trước và sau trùng; lệch; thiếu một phía; chồng nhau; nguồn `agy-app` đưa thẳng vào bộ gắn tài khoản; lượt chỉ có trong sổ, không có trong log; lượt có liên kết nhưng nhãn đã bị xóa vì xung đột; chỉ có số của sổ cũ | chỉ ca đầu được gắn |
| VD-35 | C | 403 mã mới, phiên mới (a) `ACTIVE` với cờ `false`, (b) chờ xác nhận, (c) dừng thu | (a) gửi lại một lần, không `accounts`; (b), (c) không POST thêm, không HTML mới, `days` vẫn có ngày của lô đã nhận trước đó |
| VD-35b | C | hai lô, lô 1 có email đã được nhận; giữa hai lô phát hành bản tắt cờ, **không** bắt xác nhận lại nên phiên vẫn `ACTIVE`, và (a) lượt xác minh nền đã biết, (b) Tool chưa biết | (a) lô 2 được gửi và nhận, không có trường `accounts`; (b) lô 2 bị 403, rồi như VD-35(a). Cả hai: `days` có đủ ngày của lô 1; HTML hiện email ở các ngày của lô 1, và _không gửi thông tin tài khoản_ ở các ngày của lô 2 |
| VD-36 | C | ngày 20/12 đã xong, một `ref` chưa có email; hôm sau Tool biết email | gửi lại đúng cặp (Codex, 20/12); lượt sau nữa không gửi lại |
| VD-36b | C | như VD-36, nhưng lần gửi lại (a) bị 403 rồi gửi bản không `accounts`, (b) log Codex 20/12 đã mất, Claude của ngày đó vẫn gửi được | `ref` vẫn trong danh sách chờ |
| VD-36c | C | (a) như VD-36, nhưng ngày gửi lại bị `REJECTED` với lý do `OUTSIDE_WINDOW`; (b) ngày **hôm qua** đã xong, không có `ref` chờ, checkpoint cũ không có số chưa gắn; (c) hôm qua 21 tài khoản: X và Y cùng 5 lượt, X trong nhóm 20 nhờ `ref` nhỏ hơn và thiếu email, Y là phần dư. Nay X có email, nhưng Y thành 6 lượt nên X đứng thứ 21; phần chưa gắn vẫn 5 | (a) `ref` vẫn trong danh sách chờ; (b), (c) không gửi lại ngày đó |
| VD-37 | C | 21 tài khoản trong ngày | 20 mục nhiều lượt nhất, bằng nhau ở vị trí 20 thì lấy `ref` nhỏ hơn; phần dư chưa gắn; tổng của công cụ không đổi. Ca hai: cùng ngày 11 tài khoản Codex, 10 Claude ⟹ gửi đủ 21 |
| VD-38 | U | (a) gỡ ghi danh; (b) ghi danh lại; (c) đổi người giữ; (d) gỡ bị gián đoạn rồi gỡ lại | bảng cặp mã ⟷ email và báo cáo HTML cũ không còn ở cả bốn |
| VD-39 | U | `--dry-run`, log, thông báo lỗi khi máy chủ trả 422 có nhắc lại email, tệp trạng thái, checkpoint sau một lượt có email | không chỗ nào trong các đầu ra vừa nêu chứa email. HTML và bảng cặp mã thì được phép |
| VD-40 | E | máy thật, đăng ký mới, **lần gửi đầu tiên** của ngày, Codex có trong danh sách cho phép của ngày đó, hai tài khoản Codex | với từng (ngày, công cụ): email sau chuẩn hóa, lượt, token và phần chưa gắn ở `GET /devices/{id}/usage` bằng bảng trong HTML; kiểm màn IT là bước riêng |
| VD-41 | E | nối tiếp VD-40 trên máy chủ demo hoặc máy chủ thử: một người có seat ChatGPT, tuần này chỉ dùng Codex bằng Gmail riêng trên bản EXE; nhập báo cáo hãng nói người đó không dùng; chạy lượt quét MF-5 | trưởng phòng mở **đúng** đề nghị đó ở hàng đợi và chi tiết, thấy số ngày dùng tài khoản ngoài, không thấy email. Màn FE chưa có thì kiểm bằng API |

### 8.3. Đột biến

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-1 | `OTHER` tính là có dùng | VD-2a |
| MUT-2 | dòng không email không tính / phần chưa gắn không tính | VD-8f / VD-3, VD-4 |
| MUT-3 | `COLLEAGUE` tính cho người giữ máy / không tính cho chủ / chỉ tính cho một chủ / tính cho mọi chủ cả khi người giữ máy là chủ | VD-5 / VD-5 / VD-5c / VD-5e |
| MUT-4 | bỏ kiểm hiệu lực / `validUntil` tính cả ngày cuối / xét email công việc trước chủ / quyền chuyển gói tính từ `validFrom` / xét ánh xạ trước chủ / bỏ quyền còn chờ cấp | VD-6, VD-6b / VD-6, VD-6b / VD-5b / VD-6d / VD-5l / VD-6f |
| MUT-5 | `NULL` ghi đè email / số nhỏ ghi đè số lớn / giữ email đến trước khi mâu thuẫn | VD-7 / VD-8 / VD-7b |
| MUT-6 | tính phần chưa gắn bằng tổng trừ các mức lớn nhất / vắng `accounts` tính chưa gắn là 0 / đưa điều kiện chưa gắn vào câu gộp ngày / dòng cũ coi là đã gắn hết / lưu phần chưa gắn thay cho phần đã gắn | VD-8b / VD-8c / VD-8e / VD-8g / VD-8h |
| MUT-7 | bỏ kiểm cờ xác nhận / kiểm cờ ngoài khóa đăng ký / đọc trạng thái và cờ bằng hai câu | VD-10 / VD-11e / VD-11b |
| MUT-8 | trưởng phòng nhận nguyên bằng chứng / GET trả `ref` / bỏ lọc đăng ký / ghi số ngày vào JSON `evidence` | VD-13 / VD-12 / VD-12 / VD-18 |
| MUT-9 | chỉ báo người giữ máy / `ACCEPTED` chỉ xét dòng ngày / đọc bằng chứng lọc theo người giữ máy / chỉ báo chủ, bỏ người từ ánh xạ hay email công việc / phát cả công cụ không đổi | VD-14 / VD-14 / VD-14 / VD-14f / VD-14g |
| MUT-10 | phát từng người, không gom / khóa trong savepoint | VD-14c / VD-14d |
| MUT-11 | không khử trùng ngày dùng / đếm `otherAccountDays` theo máy / gồm ngày chỉ có `COLLEAGUE` / không trừ ngày hãng xác nhận / tính dòng 0 lượt | VD-16b / VD-16c / VD-5 / VD-16d / VD-5k |
| MUT-12 | tính cho người phụ trách tài khoản máy / xét email công việc trước tài khoản máy | VD-5d / VD-5d |
| MUT-13 | ghi tài khoản từ thân request thay vì dòng được nhận | VD-17 |
| MUT-14 | bỏ dòng tên miền công ty / coi Gmail là tên miền công ty khi có nhân viên dùng / bỏ ánh xạ / ánh xạ đã kết thúc vẫn tính / ánh xạ không xét ứng dụng / khớp lại email công việc sau khi IT gỡ / bỏ dòng 6 | VD-5f / VD-5i / VD-5g / VD-5g / VD-5g / VD-5j / VD-5h |
| MUT-15 | xóa theo máy thay vì theo đăng ký / bỏ điều kiện đã nghỉ / xóa sớm một ngày / bỏ ca chưa xếp phòng | VD-19 / VD-19b / VD-19 / VD-19c |
| MUT-20 | gửi `accounts` khi cờ `false` / vẫn đọc và ghi sổ rồi mới bỏ trường / tin cờ cũ khi lần hỏi đã khác / cổng không so cờ của vé đang giữ | VD-30 / VD-30 / VD-30b / VD-30b |
| MUT-21 | `ref` bỏ mã người dùng / hai cách băm Claude khác nhau / lấy token từ sổ | VD-31b / VD-32 / VD-32 |
| MUT-22 | tầng ghi nhãn bỏ kiểm email sau lần gọi Antigravity (đi qua chuỗi gọi thật) / bộ gắn nhận `agy-app` | VD-34 / VD-34 |
| MUT-23 | 403 rồi gửi bản bỏ email dù phiên không `ACTIVE` / dựng HTML từ ảnh chụp cuối | VD-35 / VD-35b |
| MUT-25 | bỏ hai lần đọc của lượt thăm dò hỏng / xóa lịch đọc sau 14 ngày / lấy email từ lần gọi thay cho nhãn đã đối soát / bỏ lần đọc thiếu workspace / không gửi lại khi phần chưa gắn tăng / sổ hỏng coi như chưa từng đổi tài khoản / bỏ lần đọc thiếu email / so theo người, bỏ workspace / gộp khoảng chỉ theo `ref` / gắn lại bản cài mà không ghi giờ mất lịch sử | VD-33c / VD-33d / VD-34 / VD-33e / VD-33f / VD-33g / VD-33h / VD-33i / VD-33k / VD-33l |
| MUT-24 | bỏ danh sách `ref` thiếu email / xóa `ref` khi ngày được nhận nhờ công cụ khác / xóa `ref` khi ngày bị từ chối / chọn ngày gửi lại trước khi cắt 20 | VD-36 / VD-36b / VD-36c / VD-36c |

Ô có dấu `/`: đột biến thứ mấy thì VD thứ mấy.

## 9. Owner đã chốt (25/12/2026)

| Mã | Nội dung |
| --- | --- |
| D25-6 | Làm cả 5A và 5B trước demo; việc khác lùi (thay phần 5B của `D21-16`) |
| D25-7 | Tool gửi hết theo từng tài khoản kèm email; máy chủ chia nhóm |
| D25-8 | Seat tính có dùng khi dùng tài khoản công ty **hoặc** không rõ tài khoản |
| D25-9 | Chưa xác nhận thông báo mới thì dừng thu |
| D25-10 | Làm cả ba công cụ, Antigravity cuối. IT phụ trách và chính nhân viên xem được email; trưởng phòng chỉ thấy có dùng tài khoản ngoài |
| D25-11 | Dùng tài khoản công ty của người khác: tính cho chủ tài khoản, không tính cho người giữ máy |
| D25-14 | Một công cụ trong một ngày trên một máy có hơn 20 tài khoản: gửi 20 tài khoản nhiều lượt nhất, còn lại là không rõ |
| D25-15 | Màn tổng quan theo phòng và theo nhân viên giữ số đo theo máy, ghi rõ nhãn |
| D25-16 | Phát hành thông báo mà vắng cờ `includesAccountIdentity`: coi là `false` |
| D25-17 | Deploy hỏng, BE cũ chạy lại: không chặn BE cũ nhận số liệu |
| D25-18 | Email thuộc tên miền công ty mà chưa ghi trên quyền nào: là không rõ, giữ seat. Chỉ email ngoài tên miền công ty mới không giữ seat |
| D25-19 | Làm luôn việc xóa dữ liệu collector khi nhân viên nghỉ việc (thay phần _sau demo_ của `QĐ-131g`) |
| D25-20 | Neon làm cả hai làn. Thứ tự ghi ở đây **đã thay bằng `D25-32`** |
| D25-21 | IT ánh xạ email làm xuất hiện ngày dùng mới: đề nghị đang mở chờ lượt quét tuần, như báo cáo hãng |
| D25-22 | Xóa số liệu máy người đã nghỉ thì xóa hết, kể cả ngày đồng nghiệp dùng tài khoản của họ trên máy đó |
| D25-23 | Nhân viên nghỉ việc: chỉ xóa số liệu collector, giữ bản xác nhận và bản ký `BM-06` |
| D25-25 | Hai GET số liệu máy trả đủ mọi tài khoản của ngày, không đặt trần |
| D25-26 | Gom mọi việc còn lại của Đợt 5 vào một SPEC, một PLAN, làm liền một mạch |
| D25-28 | Ô _Từ nay tự gửi hằng ngày_ chỉ hiện ở lượt **gửi**, không hiện ở lượt chỉ cập nhật báo cáo tại máy |
| D25-29 | Gỡ ghi danh thì xóa luôn lịch 17:00; ghi danh lại thì hỏi lại |
| D25-27 | Bấm _Tạm dừng lịch_ thì lịch 17:00 cũng không tự gửi; bấm _Tiếp tục_ là tự gửi lại |
| D25-32 | Thứ tự: R10 → lịch tự gửi (Phần 2) → máy chủ 5B (Phần 1) → Tool 5B (Phần 3), một prompt, làm liền |
| D25-33 | Bật tự gửi nhiều công cụ mà một công cụ bị đăng xuất: vẫn gửi công cụ còn lại, báo công cụ chưa gửi và lý do |
| D25-34 | Đang _Tạm dừng lịch_ thì lịch 17:00 không làm gì, kể cả khi chưa từng bật tự gửi: không hỏi |

## 10. Việc kèm theo

- **Docs** (điều phối giao Codex viết rồi kiểm; Owner push **trước** khi merge mã làn B): một `QĐ` mới sửa `QĐ-101c`, `QĐ-101i`, `QĐ-74f`, `QĐ-131g`, `QĐ-131i`; làm rõ `QĐ-130a` (hệ thống vẫn không đi tìm hay xử lý tài khoản cá nhân, chỉ dùng để không tính nhầm ngày dùng seat); BRD `FR-4.14a` và nhãn `P-05`, `FR-4.16`, `FR-10.6`, §7.5 (gồm câu xóa bản xác nhận, `D25-23`), Phụ lục D mục 2, 3, 5; ERD; User Story.
- **Cảnh demo (làn B, dữ liệu mẫu):** `NV-FIN1`, máy `SV-LT-009`, seat ChatGPT `K2`. Báo cáo ChatGPT mẫu cho người này dùng ở cửa sổ 120–76 ngày trước, rồi 0 ở ba cửa sổ sau ⟹ `G4` bậc `REVIEW`, 75 ngày không dùng. Codex của máy này trong seed đang bị ép `NOT_OBSERVABLE`: đổi thành có lượt, toàn bộ của một email cá nhân mẫu, (tên miền dành riêng `.example`, không phải tên miền công ty mẫu, nên không bao giờ trùng hộp thư thật đặt qua biến môi trường) ở 5 ngày thứ Hai–thứ Sáu gần nhất **trước** ngày seed, tính một lần từ ngày seed cho mọi lô ⟹ đề nghị **vẫn còn**, có `otherAccountDays` = 5. Năm ngày này phải được nạp **trước** bước `rules.first-run`, vì bằng chứng chỉ chụp một lần lúc tạo đề nghị; bước nạp lịch sử collector hiện chạy sau. Chỉ áp cho DB dựng mới; DB demo cũ thì dựng lại (`seed:reset`). Trước 5B, đúng dữ liệu này làm đề nghị biến mất: đó là điểm để trình bày.
- **Email thật trong demo (nợ số 97):** đặt `SEED_DEMO_*_EMAIL` thì email công việc của người đó thành hộp thư thật, và seat mẫu cũng ghi hộp thư đó. Gmail bị luật cấp seat từ chối nên seed dừng; hộp thư khác thì không khớp báo cáo hãng mẫu nên cổng danh tính chặn đề nghị. Sửa: tài khoản ghi trên **seat mẫu** luôn là email công ty của fixture; hộp thư thật chỉ để đăng nhập và nhận thư. Báo cáo hãng mẫu dùng email của fixture cho người có seat ở ứng dụng đó, email công việc đang dùng cho người không có seat. Cảnh demo phải giống nhau khi có và không có từng biến, kể cả đặt Gmail.
- **Dữ liệu mẫu khác:** thông báo có cờ và câu mới, gồm cả DB demo đã có sẵn thông báo cũ (seed hiện báo xung đột khi khác fixture ⟹ phát hành phiên bản mới, không sửa bản lịch sử). Giữ các số đếm của `seed-rerun`.
- **OpenAPI:** tạo và đọc thông báo, phiên, nhận lô, hai GET số liệu, chi tiết đề nghị, hàng đợi, và mô tả của ba đường tổng quan ở §1; ví dụ mã 403 mới; sinh lại `openapi.json`.
- **FE:** ô _có gửi email tài khoản AI_ ở màn phát hành thông báo (chưa có thì chỉ bật cờ được bằng API hoặc dữ liệu mẫu); cột tài khoản ở màn số liệu máy, câu mới ở màn đề nghị thu hồi, nhãn ở màn tổng quan. Team FE làm; BE không chờ.

## 11. Còn phải kiểm khi làm

1. Làn B: chạy cảnh demo ở §10 trên DB là một phần của task B14. Kết quả `G4` 75 ngày đang suy từ mã và số liệu mẫu, **chưa chạy**.
2. Làn T: PLAN viết theo `98e45fe`, trước Phần 2. Neon đối chiếu với commit cuối của Phần 2 khi bắt đầu Phần 3; tên lệch thì ghi GAP loại (d), áp đúng hành vi.
3. VD-40 và VD-41 do Owner chạy trên máy thật, có điều phối hướng dẫn.
4. DB demo đã có dữ liệu cũ chỉ được nâng phiên bản thông báo; cảnh demo cần DB dựng mới (`seed:reset`).

## 12. Phần 2 — lịch, tự gửi, hiển thị

Hiện nay lịch 17:00 chỉ xếp một yêu cầu vào app khay, và lần nào nhân viên cũng phải bấm xác nhận. Phần này cho chọn một lần _từ nay tự gửi_, để Tool chạy hằng ngày.

### 12.1. Luật

**Hai loại lượt.** _Lượt hỏi_: người dùng bấm đồng ý ở hộp. _Lượt tự gửi_: từ lịch, dựa vào `autoSend`, không hộp, không tick. **Tập công cụ của lượt** = đang được phép ∩ công cụ người dùng đã chọn ở app; lượt tự gửi thì ∩ thêm `autoSend.tools`, và bỏ công cụ đã bị loại ở lượt này vì chưa sẵn sàng (khoản 3); lượt hỏi có **phạm vi hỏi** (`scope`) thì ∩ thêm `scope`, ở mọi lần tính, kể cả khi dựng lại. Chỉ lượt hỏi riêng cho công cụ mới (khoản 3) có `scope`. **Tập đã đồng ý** là tập của lượt lúc người dùng bấm đồng ý; với lượt tự gửi là tập của lượt lúc xếp hàng, bớt dần các công cụ bị loại vì chưa sẵn sàng. **Tập của một lượt đang chạy chỉ thu hẹp, không bao giờ rộng ra:** mỗi lần tính lại, kể cả khi cấp lại quyền chạy, lấy giao của _tập đã đồng ý_ với quyền thu, công cụ đang chọn và (lượt tự gửi) `autoSend.tools` **đang lưu**. Riêng lượt hỏi, thấy công cụ mới ngoài tập đã đồng ý thì theo khoản 6.

Một yêu cầu mang hai dấu khác nhau: `from_schedule` (đến từ `scheduled-run`, dùng cho tệp trạng thái) và `auto` (là lượt tự gửi). `auto` quyết **một lần** lúc app nhận yêu cầu: `from_schedule` và đang có `autoSend`. Lịch chạy khi chưa có `autoSend` ⟹ lượt hỏi. Bật tự gửi sau đó không đổi loại của yêu cầu đang chờ.

1. **Trước khi lượt bắt đầu.** Hộp xác nhận hiện trước mọi thao tác đọc của lượt đó. Lời đồng ý gắn với (`enrollmentId`, `epoch`, tập công cụ của lượt) và được kiểm lại ở **ba** nơi: lúc bấm, lúc tới lượt trong hàng đợi, lúc worker nhận quyền chạy. Sai một điều ⟹ hủy, không đọc, không gửi.
   - Lượt hỏi: `enrollmentId`, `epoch` như cũ, và tập công cụ của lượt tính lại **bằng** tập lúc hỏi.
   - Lượt tự gửi: `enrollmentId`, `epoch` như cũ, `autoSend` **còn đó**, không đang tạm dừng, và tập tính lại bằng tập đã đồng ý. Loại một công cụ vì chưa sẵn sàng chỉ thu hẹp tập này; `enrollmentId`, `epoch` và loại lượt giữ nguyên, nên `epoch` đã đổi thì vẫn bị phát hiện. Không so với toàn bộ công cụ đang được phép: phiên cho cả Codex và Claude mà `autoSend` chỉ có Codex thì lượt {Codex} vẫn hợp lệ.
   - **Sau khi hủy:** lượt hỏi ⟹ hỏi lại. Lượt tự gửi mà `autoSend` còn, không tạm dừng **và `enrollmentId` như cũ** (vd. chỉ `epoch` đổi) ⟹ xếp lại **một** lần với giá trị mới, không hỏi. `enrollmentId` khác ⟹ lượt tự gửi kết thúc với `binding_mismatch`, mã 2, không xếp lại, không hỏi, dù lần ghi danh mới cũng có `autoSend`. Lượt tự gửi mà người dùng vừa bỏ hoặc tạm dừng ⟹ không hỏi, chờ lịch kế.
   - **Quyền chạy cấp lại sau `rebind_required`** là phần tiếp của lượt đang chạy: mang dấu `resumed`, và khi worker nhận quyền thì xét như gạch dưới, không so `epoch`, công cụ ít hơn vẫn đi tiếp. `enrollmentId` khác ⟹ vẫn hủy.
   - **Lượt chỉ cập nhật tại máy (`refresh`)** cũng gắn với tập đã đồng ý: chỉ đọc công cụ trong tập đó. Công cụ vừa được phép thêm thì bỏ qua, không dừng lượt, không hỏi.
   - **Từ lúc worker nhận quyền chạy**, kể cả lần hỏi phiên đầu tiên của worker, `epoch` đổi **không** hủy lời đồng ý; áp khoản 6. Trước mỗi lần thu và mỗi lô chỉ kiểm: `enrollmentId` như cũ; công cụ sắp đọc hoặc gửi nằm trong tập đã đồng ý; với lượt tự gửi: `autoSend` còn, không tạm dừng.
   - Trạng thái _tạm dừng_ đọc từ `desktop-state.json` trên đĩa: tệp có mà không đọc được ⟹ coi là đang dừng; không có tệp ⟹ không dừng. Bấm tạm dừng mà ghi lỗi ⟹ báo trên màn, thử lại ở nhịp kế; trong bộ nhớ app coi là đang dừng ngay, và đóng tiến trình đang chạy của lượt tự gửi. Đóng như vậy thì kết quả là `paused`, `days` có thể trống vì tiến trình chưa kịp in; ngày đã được nhận vẫn nằm trong checkpoint nên không mất và không gửi lặp. Gắn lại bản cài xóa `.runtime`: hàm gắn lại (`rebind_if_needed`, dùng chung cho mọi đường, kể cả lúc mở app) đọc trạng thái dừng **trước**. Đang dừng, hoặc tệp có mà không đọc được ⟹ thay tệp bằng bản chỉ còn dấu _đang dừng_ rồi mới xóa, và lần xóa này **chừa** tệp đó. Không ghi được bản thay ⟹ không gắn lại, báo `state_busy` trên màn, lần mở sau thử lại; lịch chạy lúc đó vẫn ra `paused`, không ra `state_busy`. Nhờ vậy lỗi hay tắt máy giữa chừng không bao giờ biến _đang dừng_ thành _không dừng_. App cũng nạp theo đúng luật này: tệp hỏng thì app coi là đang dừng, màn hiện _Đã tạm dừng lịch_, không bao giờ tự ghi đè thành không dừng.
2. **Ô _Từ nay tự gửi hằng ngày_** chỉ có ở lượt **gửi** (`D25-28`); lượt cập nhật tại máy được nâng thành lượt gửi thì ô trở về không chọn. App lấy vé bằng cổng ngay trước khi lưu; cổng từ chối ⟹ lượt vẫn chạy, `autoSend` không đổi, màn báo chưa bật được. Không chọn ⟹ chỉ đồng ý lượt này, `autoSend` không đổi. Chọn ⟹ lưu `autoSend = {agreedAt, tools}` vào `collection-state.json`; `tools` là **hợp** của `tools` cũ (nếu có) và công cụ của lượt này.
3. **Lịch chạy khi đã có `autoSend`** và không tạm dừng: tự gửi tập công cụ của lượt.
   - Không đòi ba ô người dùng tự tick (hôm nay lượt nào cũng đòi, nên lịch luôn đứng chờ). Các bước máy tự kiểm vẫn chạy như lần kiểm thường của app, nhưng kết quả **chỉ xét công cụ của lượt**; công cụ ngoài tập không ảnh hưởng. Người dùng vừa đổi lựa chọn công cụ mà chưa bấm _Kiểm tra_ thì lượt tự gửi vẫn kiểm và chạy như thường.
   - **Sẵn sàng xét từng công cụ** (`D25-33`), chỉ ở bản có app; bản nguồn không kiểm tài khoản, như hiện nay: CLI của nó đã cài xong và tài khoản của nó đạt đúng điều kiện đang dùng ở `accounts_ready`. Lượt tự gửi chỉ chạy với công cụ sẵn sàng. Công cụ chưa sẵn sàng bị loại khỏi **lượt này**: không đọc, không gửi, không quay lại dù lượt có dựng lại; ghi vào `skippedTools` kèm mã lý do, và màn điều khiển hiện tên công cụ với lý do. Ngày của nó chưa xong, nên lượt sau tự gửi bù trong cửa sổ 14 ngày.
   - **Kiểm lại đúng một lần cho mỗi lần lịch chạy**, chỉ kiểm, không cài CLI; dùng khi ảnh chụp lúc xếp hàng ghi có công cụ chưa sẵn sàng, hoặc khi worker trả lỗi tài khoản (kể cả `account_readiness_changed_recheck_required`). Kiểm lại xong:
     - còn công cụ sẵn sàng ⟹ chạy (hoặc chạy lại) với đúng các công cụ đó;
     - không còn công cụ nào ⟹ kết thúc ngay với mã lỗi tài khoản, **không** chạy worker nữa;
     - đã dùng lần kiểm lại mà worker vẫn trả lỗi tài khoản ⟹ kết thúc với mã lỗi đó.

     Lượt tự gửi không bao giờ chờ người đăng nhập. Lượt chạy lại giữ nguyên lời đồng ý, dấu và danh sách người gọi của yêu cầu cũ; yêu cầu chưa được đóng ở giữa. Nhiều công cụ lỗi thì `error` lấy theo thứ tự Codex, Claude, Antigravity.
   - **Chờ có hạn:** lượt tự gửi chưa chạy được vì app đang đăng nhập công cụ, đang cài CLI hoặc đang kiểm lại thì chờ tối đa **10 phút** kể từ lúc xếp hàng, không tính thời gian chờ một lượt khác đang chạy. Đếm bằng đồng hồ đơn điệu của app; lịch gọi thêm lần nữa hay xếp lại sau khi `epoch` đổi **không** đặt lại số đã đếm. Lệnh `scheduled-run` chờ tối đa 20 phút như hiện nay rồi tách ra với mã 3; app vẫn ghi kết quả cuối vào tệp trạng thái. Quá hạn ⟹ kết thúc với `collector_busy`, chờ lịch kế.
   - Lượt tự gửi **không gộp** với yêu cầu đang chờ hỏi (app vừa mở là có sẵn một yêu cầu cập nhật chờ tick) và được chạy trước; yêu cầu đang chờ hỏi giữ nguyên. App giữ **ba chỗ**: một lượt tự gửi, một yêu cầu hỏi đang hiện, một lượt hỏi có `scope` chờ tới lượt. Lượt hỏi có `scope` hiện sau khi yêu cầu đang hiện được đồng ý hoặc bỏ qua; đã có rồi thì không tạo thêm. Lịch gọi lần nữa khi lượt tự gửi còn chờ ⟹ ghép vào lượt đó. Lượt có `scope` chỉ đòi ô tick và sẵn sàng của công cụ trong `scope`; CLI hay tài khoản của công cụ khác chưa xong không chặn nó. **Không yêu cầu nào gộp vào lượt có `scope`:** yêu cầu hỏi khác đến lúc nó đang hiện thì yêu cầu mới lên chỗ hiện, lượt có `scope` về chỗ chờ, ô đã tick mà chưa bấm đồng ý thì bỏ. Nút _bỏ qua_ chỉ bỏ yêu cầu đang hiện. Gỡ ghi danh, ghi danh lại và tắt app xử cả ba chỗ.
   - Công cụ được phép mà chưa có trong `autoSend.tools` ⟹ sau lượt tự gửi, app tạo một lượt hỏi **riêng** cho công cụ đó, chưa mở lịch sử của nó trước khi đồng ý. Đồng ý một lượt thì lần sau vẫn hỏi.
   - Công cụ bị rút phép ⟹ không gửi, vẫn giữ trong `tools`. Tập của lượt rỗng ⟹ không đọc, không gửi.
   - **App do lịch mở lên** (lúc trước đang đóng): không tự tạo yêu cầu cập nhật, không hiện bảng điều khiển. Bảng chỉ hiện khi có lượt cần hỏi. Người dùng tự mở app thì như hiện nay.
4. **Bản nguồn, không có giao diện:** thứ tự kiểm là `state_mismatch` → cổng quyền thu (đã đóng, đang gỡ, dừng thu, … trả lý do của cổng) → tạm dừng → `autoSend`. _Cổng_ ở bước này là `check_cached` không vé, đọc kết quả như sau: `verification_stale` ⟹ coi như qua, vì `upload_main` sẽ tự hỏi phiên; `collection_stopped`, `not_acknowledged`, `credential_invalid` ⟹ hỏi phiên một lần (`verify_now`) rồi theo kết quả đó; lý do khác ⟹ trả ngay. Bản EXE theo cùng thứ tự: máy không `ACTIVE` → tạm dừng → `autoSend`. Chưa có `autoSend` ⟹ không đọc, không gửi, ghi `awaiting_consent` vào `scheduled-upload-status.json`. `auto-send on` lưu tập đang được phép ∩ đang chọn. `on` **thay** tập cũ, khác với ô ở hộp là cộng thêm. `on` hỏi phiên trước rồi mới lưu; bị từ chối thì in lý do và trả mã của cổng. Bản EXE nhận `off`, từ chối `on` vì phải bật ở hộp. Công cụ mới được phép sau đó ⟹ bỏ qua, ghi tên vào `awaitingTools` của tệp trạng thái, tới khi chạy lại `on`.
   **Kết quả ghi vào `scheduled-upload-status.json`:**

| Ca | `result` | `reportExit` / `uploadExit` | Mã thoát |
| --- | --- | --- | --- |
| chưa có `autoSend`, bản nguồn | `awaiting_consent` | 0 / null | 3 |
| lịch chạy lúc đang tạm dừng, có hay chưa có `autoSend` | `paused` | 0 / null | 3 |
| tập của lượt rỗng **trước** khi lượt bắt đầu, máy đang `ACTIVE` | `tool_not_allowed` | 0 / null | 2 |
| máy không `ACTIVE` khi lịch chạy | `error` là lý do của cổng: `collection_stopped`, `not_acknowledged`, `credential_revoked`, `credential_invalid` | 0 / mã của cổng | 4, 5, 3, 2 theo thứ tự đó |
| không còn công cụ nào sẵn sàng, hoặc lỗi tài khoản lần hai | `error` là mã lỗi tài khoản, thêm `skippedTools` | 2 / null | 2 |
| `enrollmentId` đổi trước hoặc giữa lượt | `error` là `binding_mismatch`, kèm `days` đã nhận nếu có. Chỉ trả cho người gọi lệnh; **không** ghi vào tệp trạng thái, vì tệp nay thuộc lần ghi danh mới (`may_record` giữ nguyên) | 0 / 2 | 2, không HTML mới |
| app từ chối trước khi xếp hàng (chưa ghi danh, sai thư mục trạng thái, hàng đợi đầy, app của bản cài khác đang chạy, …) | `error` là đúng mã của app, thay cho `control_ui_unavailable_or_request_rejected` | 2 / null | 2 |
| chờ quá 10 phút | `error` là `collector_busy` | 2 / null | 2 |
| bỏ tự gửi hoặc tạm dừng khi lượt còn ở hàng đợi hay chưa dùng quyền chạy | `auto_send_off` hoặc `paused`, không có `days` | 0 / null | 3 |
| bỏ tự gửi hoặc tạm dừng giữa lượt | `auto_send_off` hoặc `paused`, kèm `days` đã nhận | 0 / 2 | 2, không HTML mới |
| có công cụ mới bị bỏ qua | như lượt thường, thêm `awaitingTools` | như lượt thường | như lượt thường |
| có công cụ bị loại vì chưa sẵn sàng | như lượt thường, thêm `skippedTools` | như lượt thường | như lượt thường |

   `awaitingTools` là danh sách tên công cụ. `skippedTools` là danh sách `{tool, reason}`, chỉ có tên công cụ và mã lý do. Máy không `ACTIVE`: app hỏi lại phiên một lần bằng đường xác minh nền trước khi kết luận; vẫn không `ACTIVE` thì ghi kết quả, không tạo hộp hỏi. Tập công cụ thành rỗng **giữa** lượt thì theo `SPEC-5A` §10.11 khoản 3.

   Mã 3 theo `user_skipped` đang có. `auto_send_off`, `paused` có câu tiếng Việt riêng và **không** làm app tạo lượt hỏi.
5. **Bỏ tự gửi** ở màn điều khiển, hoặc `auto-send off --state DIR`. Bỏ **luôn làm được**, kể cả khi mất mạng, đang dừng thu hay chờ xác nhận; chỉ **bật** mới cần cổng quyền thu cho qua. Khóa đang bận hoặc tệp trạng thái đang bị giữ ⟹ màn báo _Chưa bỏ được, thử lại_, không đổi nút. Bỏ khi lượt tự gửi còn trong hàng đợi hoặc chưa dùng quyền chạy ⟹ lượt đó bị hủy. Bỏ khi đang gửi ⟹ dừng trước lô kế, ngày đã nhận vẫn liệt kê.
   - **Tạm dừng lịch** (`D25-27`, `D25-34`): lịch chạy ⟹ không đọc, không gửi, không hỏi, ghi `paused`, kể cả khi chưa có `autoSend`; `autoSend` còn nguyên. App mở lên lúc đang tạm dừng thì cũng không tự tạo yêu cầu cập nhật; người dùng tự bấm _Cập nhật ngay_ thì vẫn hỏi như thường. Bấm khi đang gửi thì cũng dừng trước lô kế.
   - Ghi danh mới ⟹ mất `autoSend`. Hỏi lại phiên hay đổi `epoch` thì **không** mất: thông báo mới có cờ email đã được nhân viên xác nhận riêng trên web trước khi máy `ACTIVE` lại.
6. **Phiên đổi khi lượt đang chạy** (lần hỏi đầu của worker, sau 409, sau khi cờ đổi, khi lượt xác minh nền 5 phút của app nhận danh sách công cụ mới), hay chạy lại sau khi gắn lại bản cài (`rebind_required`) ⟹ giữ nguyên loại lượt, lời đồng ý và `scope`, tính lại tập công cụ của lượt rồi so với **tập đã đồng ý**, không so với tập của lần hỏi phiên đầu:
   - ít hơn ⟹ bỏ công cụ bị rút, gửi tiếp;
   - bằng ⟹ gửi tiếp, không hỏi;
   - **nhiều hơn** ⟹ dừng với `consent_missing`, không gửi, app tạo lượt hỏi mới. Chỉ xảy ra ở lượt hỏi: người dùng đã chọn cả Codex và Claude nhưng lúc đồng ý phiên mới cho Codex. Lượt tự gửi thì không dừng, không hỏi: công cụ mới có thêm **không** vào lượt đang chạy, kể cả khi có trong `autoSend.tools`; lịch kế gửi bù đủ các ngày trong cửa sổ.
7. **Tạo lịch** là nhóm đồng ý `SCHEDULE` ở mục _Quyền thay đổi máy_: _Có_ ⟹ tạo lịch 17:00 bằng `install_schedule.ps1`; _Không_ ⟹ xóa lịch; chưa ghi danh thì dòng này mờ kèm lý do. Đây chỉ là lịch nhắc, **không** phải đồng ý gửi. Gỡ cài đặt đang xóa lịch sẵn, giữ nguyên. **Gỡ ghi danh cũng xóa lịch** của bản cài này (`D25-29`); xóa không được thì vẫn gỡ, màn báo và dòng này bấm _Không_ được.
   - Lịch chạy đúng thư mục trạng thái đang ghi danh, không dùng thư mục mặc định.
   - Tạo hoặc xóa chạy ở luồng nền, tối đa 25 giây; trong lúc đó dòng hiện _Đang xử lý_ và khóa hai nút. Riêng lần xóa trong thao tác _Gỡ ghi danh_ chạy cùng thao tác đó, cũng tối đa 25 giây. Lỗi hoặc quá giờ ⟹ báo trên màn, không lưu câu trả lời. Lịch cùng tên không thuộc bản cài này ⟹ không đè, báo lý do.
   - Dòng này chỉ mờ khi **chưa ghi danh**. Đang dừng thu hay chờ xác nhận thì vẫn trả lời được.
   - Lệnh `consent set SCHEDULE yes|no` gọi đúng hàm tạo, xóa lịch của màn điều khiển; không chỉ ghi câu trả lời.
   - **Chuyển thư mục cài:** tạo lịch xong thì ghi `schedule_root` (thư mục cài) vào `desktop-preferences.json`, xóa lịch thì bỏ khóa này. Mở app thấy `schedule_root` khác thư mục hiện tại ⟹ kiểm lịch bằng phép kiểm chủ sở hữu với `schedule_root` **cũ**. Đúng là lịch của mình ⟹ tạo lại cho thư mục mới, ghi lại câu _Có_ (gắn lại bản cài đã xóa tệp câu trả lời) và `schedule_root` mới. Không đúng hoặc không còn lịch nào ⟹ không đụng, không tạo, dòng `SCHEDULE` thành chưa trả lời, bỏ `schedule_root` cũ. Kiểm hay tạo bị lỗi ⟹ báo trên màn, giữ `schedule_root` cũ để lần mở sau thử lại.
8. **Câu trong báo cáo HTML** dựng từ biên nhận, ghi sau khi lượt gửi kết thúc. Câu nói về email theo cờ của vé đã gửi, cùng nguồn dữ liệu với bảng tài khoản ở §6:

| Biên nhận trong lượt | Câu |
| --- | --- |
| mọi ngày được nhận | _Đã gửi lên máy chủ công ty: số phản hồi, tổng token và mức bao phủ theo ngày của ‹công cụ›, từ ‹ngày› đến ‹ngày›._ |
| có ngày được nhận, phần còn lại bị từ chối hoặc lỗi | _Đã gửi một phần_, liệt kê ngày đã nhận và ngày chưa. Công cụ ghi là _đã gửi trong yêu cầu_ |
| chưa ngày nào được nhận, hoặc báo cáo chỉ cập nhật tại máy | _Báo cáo này chưa được gửi đi_ |
| nối thêm khi có ngày được nhận | cờ tắt: _Không gửi nội dung hội thoại, email hay hạn mức._ Cờ bật: _Có gửi email tài khoản AI. Không gửi nội dung hội thoại hay hạn mức._ |

   Lượt gửi kết thúc bằng đường _cập nhật tại máy_ (mốc mới đóng cửa sổ sau khi đã có ngày được nhận) vẫn là lượt gửi: dùng cùng biên nhận, cùng bảng câu này.

   _Ngày chưa_ = (danh sách định gửi ở **lần dựng cuối** cộng mọi ngày bị từ chối trong lượt) trừ ngày được nhận; ngày đã gửi xong từ lượt trước không tính. Lần dựng cuối không còn gì để gửi ⟹ danh sách định gửi của lần đó là rỗng. Lượt dừng vì lỗi tạm thời (mã 6) vẫn có HTML mới, trừ khi mốc hoặc cờ đổi trong lượt mà chưa dựng lại xong (`SPEC-5A` §10.11 khoản 3), và nút _Xem báo cáo_ phải mở đúng bản này, không mở bản cũ đang ghi _Đã gửi_.

   Các câu cũ nói mọi số liệu chỉ ở máy, không tải lên (đầu trang, chân trang) phải bỏ hoặc đổi theo bảng này.
9. **Thông báo cho nhân viên** ở màn ghi danh, `USER_GUIDE_VI.md`, `WINDOWS-APP-VI.md`, `QUICKSTART-TEST.md`: Tool đọc những kho lịch sử nào và ứng dụng nào ghi vào đó; trường nào được gửi, trường nào không; email tài khoản AI **được đọc và lưu tại máy** trong mọi trường hợp, và chỉ được gửi khi nhân viên đã xác nhận thông báo có nói điều đó; Tool đổi cấu hình Claude, Antigravity thế nào; dừng thu, gỡ ghi danh, gỡ cài đặt làm gì.
10. **Runbook IT** `docs/RUNBOOK-IT.md` (mới): đổi người giữ máy, gồm ca đổi cả tài khoản Windows (gỡ bản cũ bằng tài khoản cũ; không vào được thì xóa thư mục cài, xóa `%LOCALAPPDATA%\ai-collector-test` của hồ sơ cũ và thu hồi credential trên hệ thống); nhân viên bị khóa tạm rồi mở lại thì cấp mã ghi danh mới, số liệu trong lúc khóa vẫn được gửi bù tối đa 14 ngày, không muốn thu khoảng đó thì dừng thu rồi cho xác nhận lại; dừng thu; gỡ; thứ tự bật gửi email ở §7.

### 12.2. Ví dụ nghiệp vụ

| VD | Mức | Cho | Khi | Thì |
| --- | --- | --- | --- | --- |
| VD-50 | C | đã bật tự gửi, `ACTIVE` xác minh 2 phút trước, máy chủ không gọi được | lịch chạy, đi qua `scheduled-run` | không thu, không HTML mới, mã 6 ra tới `scheduled-upload-status.json`; trong `collection-state.json` mọi trường trừ `askSeq` không đổi, `autoSend` còn nguyên |
| VD-51 | C | mốc đổi A → B ngay sau khi thu xong, lô bị 409. (a) đồng ý một lượt; (b) lượt hỏi, người dùng đã **chọn** Codex và Claude ở app, lúc đồng ý phiên chỉ cho Codex, phiên mới cho thêm Claude; (c) lượt tự gửi, `autoSend` chỉ có Codex, phiên mới cho thêm Claude | gửi | (a) dựng lại, gửi, không hỏi lại; (b) dừng với `consent_missing`, không gửi, app hiện lượt hỏi mới; (c) gửi tiếp Codex, không hỏi, không gửi Claude |
| VD-51b | C | đồng ý {Codex}; ngay sau khi worker nhận quyền chạy, phiên cho thêm Claude và `epoch` đổi. (a) lượt hỏi, người dùng đã chọn cả hai; (b) lượt tự gửi {Codex}; (c) lượt `refresh` | gửi, hoặc cập nhật tại máy | cả ba: không mở lịch sử Claude, không gửi Claude. (a) `consent_missing`, hỏi lại; (b) gửi Codex, không hỏi; (c) có báo cáo Codex, không dừng, không hỏi |
| VD-51c | C | `autoSend` {Codex, Claude}; lúc xếp hàng phiên chỉ cho Codex; phiên cho cả hai sau 409, hai ca: ở lô 1, ở lô 2; hai kho đều có lượt | gửi; lịch kế | lượt này gửi tiếp Codex, không hỏi, không mở lịch sử Claude; lịch kế gửi đủ mọi ngày của Claude trong cửa sổ, đúng số trong kho |
| VD-51d | C | lượt tự gửi {Codex, Claude}; giữa hai lô, lượt xác minh nền của app nhận phiên chỉ còn cho Codex, `acceptFromAt` không đổi | gửi tiếp | lô 2 dựng lại và gửi chỉ có Codex, mã 0, không hỏi |
| VD-52 | C | chưa bật tự gửi, không tạm dừng | lịch 17:00 chạy; người dùng chọn _Không_ | có hỏi; không đọc, không gửi. Bản nguồn: `awaiting_consent` |
| VD-52b | C | đã bật tự gửi với Codex; (a) mất mạng quá 15 phút, (b) máy đang `STOPPED` | bấm bỏ tự gửi; rồi máy có mạng, `ACTIVE` lại; lịch chạy | cả hai: `autoSend` mất ngay lúc bấm; lịch phải hỏi, không tự gửi |
| VD-53 | C | đã bật tự gửi với Codex, không ai tick ô nào, app **đang có sẵn** một yêu cầu cập nhật chờ tick; phiên vừa cho thêm Claude, Claude **chưa đăng nhập** | lịch kế; rồi đăng nhập Claude, người dùng đồng ý Claude (a) một lượt, (b) có chọn ô tự gửi; lịch kế nữa | lịch kế: gửi Codex không hỏi, kết quả Codex có trong tệp trạng thái, yêu cầu cập nhật cũ vẫn chờ; có lượt hỏi riêng cho Claude, chưa mở lịch sử Claude. Lịch kế nữa: (a) **vẫn hỏi** Claude; (b) gửi cả Codex và Claude, không hỏi |
| VD-53f | C | như VD-53, hôm sau lịch chạy lần nữa khi câu hỏi Claude hôm trước chưa ai trả lời; người dùng bấm _bỏ qua_ yêu cầu cập nhật cũ | — | Codex được gửi cả hai ngày; chỉ có **một** câu hỏi Claude, hiện sau khi bỏ qua; đồng ý thì gửi đúng {Claude}, không tự hủy |
| VD-53g | C | bật tự gửi {Codex}. Tài khoản Codex đã bị đăng xuất. (a) ảnh chụp trong app còn ghi sẵn sàng, kiểm lại ra chưa đăng nhập; (b) ảnh chụp và lần kiểm lại đều ghi sẵn sàng mà worker vẫn trả lỗi tài khoản; (c) ảnh chụp đã ghi chưa sẵn sàng, kiểm lại vẫn vậy; (d) tài khoản tốt nhưng cửa sổ đăng nhập của một công cụ khác mở suốt hơn 10 phút, trước đó có một lượt khác chạy 15 phút | lịch chạy hai ngày liền | mỗi ngày: (a) worker chạy đúng **một** lần, (b) đúng **hai** lần, (c), (d) **không** lần nào. Tệp trạng thái có mã lỗi tài khoản, riêng (d) là `collector_busy`, sau đúng 10 phút tính từ lúc lượt kia xong; cả bốn: lần kiểm lại chạy với `check_only`, mã thoát 2, chỗ của lượt tự gửi trống sau mỗi ngày |
| VD-53i | C | bật tự gửi {Codex, Claude}, cả hai có lượt, Claude đã bị đăng xuất: (a) ảnh chụp ghi đúng như vậy; (b) ảnh chụp còn ghi sẵn sàng. Hai ngày sau đăng nhập lại Claude | lịch chạy hôm nay; lịch chạy sau khi đăng nhập lại | hôm nay: Codex được gửi, không mở lịch sử Claude, mã 0, `skippedTools` có Claude kèm `claude_login_required` hoặc `claude_login_unverified`, màn nêu Claude chưa gửi; (a) worker chạy một lần, (b) hai lần. Sau đó: gửi đủ các ngày còn thiếu của Claude, không hỏi |
| VD-53j | C | đã bật tự gửi, đang _Tạm dừng lịch_, thoát app, chuyển thư mục cài, mở lại app; ca hai: `desktop-state.json` hỏng trước khi mở lại; ca ba: tệp hỏng, **không** chuyển thư mục, mở app, thoát, mở lại; ca bốn: gắn lại bị lỗi ngay sau khi xóa `.runtime`, mở app lần nữa; ca năm: không ghi được bản thay | lịch chạy | cả năm: không đọc, không gửi, `paused`; ca năm: màn báo `state_busy`, `.runtime` còn nguyên, lịch vẫn `paused` |
| VD-53k | C | câu hỏi riêng cho Claude (`scope`) đang hiện, Codex chưa đăng nhập nên `setup.ready = False`, Claude đã sẵn sàng. (a) người dùng tick ô Claude rồi đồng ý; (b) trước khi đồng ý, có yêu cầu gửi từ `desktop-upload` | — | (a) duyệt được, gửi đúng {Claude}; (b) yêu cầu mới lên chỗ hiện với đủ công cụ, không gộp; xử lý xong thì câu hỏi Claude hiện lại, chưa tick |
| VD-53h | C | qua `scheduled-run`: (a) bản EXE và bản nguồn, đang tạm dừng **từ trước**, hai ca: có `autoSend`, chưa có `autoSend`; (b) đã bật tự gửi {Codex}, công ty rút quyền thu Codex, phiên chỉ còn Claude; (c) bản nguồn, `autoSend` {Codex}, phiên cho thêm Claude; (d) bản EXE chạy `auto-send on`; (e) máy đang `STOPPED`, hỏi lại phiên vẫn dừng | lịch chạy hoặc chạy lệnh | (a) `paused`, 0 / null, mã 3, không hộp hỏi, kể cả khi app đang đóng và lịch phải mở app lên: không yêu cầu nào chờ hỏi, bảng điều khiển không hiện, `autoSend` không đổi; (b) `tool_not_allowed`, mã 2, không đọc Codex; (c) gửi Codex, `awaitingTools` có Claude; (d) từ chối, không lưu; (e) `error` là `collection_stopped`, mã 4, không hộp hỏi |
| VD-53b | U | lời đồng ý đang chờ (hộp đang mở, yêu cầu ở hàng đợi, và quyền chạy đã cấp chưa dùng); ba ca riêng: chỉ `enrollmentId`, chỉ `epoch`, chỉ tập công cụ khác | dùng lời đồng ý | cả ba: không đọc, không gửi, hỏi lại |
| VD-53c | C | đã bật tự gửi với Codex, cờ email tắt; công ty phát hành thông báo có cờ email, nhân viên xác nhận | lịch kế | tự gửi, `autoSend` còn nguyên, `epoch` mới. Ở Phần 3: có `accounts` |
| VD-53d | C | lượt tự gửi (a) đang ở hàng đợi, (b) đã cấp quyền chạy, worker chưa nhận, (c) đã gửi xong lô 1 trong hai lô. Ở mỗi ca: người dùng bấm bỏ tự gửi; chạy lại với _Tạm dừng lịch_ | tiếp tục | (a), (b) không đọc, không gửi, worker **không gửi request nào**, kể cả GET phiên; mã 3, không `days`; (c) lô 2 không được gửi, `days` có ngày của lô 1; ca ba của (c): bấm tạm dừng mà không ghi được `desktop-state.json` ⟹ lô 2 không được gửi, `result` là `paused`, `days` có thể trống, màn báo chưa lưu được; lịch kế không gửi lại ngày của lô 1. `result` là `auto_send_off` hoặc `paused`, app **không** hiện hộp hỏi ngay. Sau khi bấm _Tiếp tục_: lịch kế tự gửi; sau khi bỏ: lịch kế hỏi |
| VD-53e | U + C | lượt tự gửi {Codex} gặp `rebind_required`; app đang chọn cả Codex và Claude. Ba ca: (a) không gì đổi; (b) `epoch` đổi trong lúc gắn lại; (c) `enrollmentId` đổi | chạy lại, đi qua bước worker nhận quyền chạy | (a), (b) quyền chạy mới vẫn là {Codex}, vẫn là lượt tự gửi, gửi xong; (c) lệnh trả `binding_mismatch`, không gửi, không xếp lại, kể cả khi lần ghi danh mới cũng có `autoSend`; tệp trạng thái của lần ghi danh mới không bị ghi đè |
| VD-54 | C | 14 ngày cần gửi. (a) mọi ngày được nhận; (b) lô 1 nhận 7 ngày, lô 2 lỗi 503; (c) lỗi 503 ngay lô 1; (d) lô 1 nhận, có một ngày bị từ chối; (e) như (d), lô 2 gặp 409 rồi dựng lại gửi xong; (f) như VD-118 của `SPEC-5A`: lô 1 nhận 7 ngày, lô 2 gặp 409, mốc mới muộn hơn giờ chạy | mở HTML qua nút _Xem báo cáo_ | đúng câu ở bảng §12.1; (b), (d), (e) là _Đã gửi một phần_, liệt kê đúng ngày đã nhận và ngày chưa; (f) là _Đã gửi lên máy chủ công ty_ với đúng 7 ngày của lô 1; (b), (c) mở bản mới, không mở bản của lượt trước |
| VD-55 | U + W | nhóm `SCHEDULE`: _Có_; _Không_; _Không_ rồi _Có_; chưa ghi danh | trả lời ở màn điều khiển | có lịch, trỏ đúng thư mục trạng thái đang ghi danh; không còn lịch; có lịch; dòng mờ kèm lý do. Lệnh tạo lịch lỗi ⟹ không lưu _Có_. Gỡ ghi danh ⟹ không còn lịch. Trả lời _Có_ **không** làm `autoSend` đổi |
| VD-55b | U | đã trả lời _Có_, rồi chuyển thư mục cài. (a) lịch đang có đúng của bản cài cũ; (b) lịch cùng tên trỏ tới một bản cài khác | mở app ở thư mục mới, nạp lại `desktop-preferences.json` từ đĩa | (a) lịch trỏ thư mục mới, câu trả lời vẫn là _Có_; (b) lịch không bị đụng, dòng `SCHEDULE` thành chưa trả lời |
| VD-56 | E | máy thử, dữ liệu biết trước; `E` và `F` có đề nghị `G4` từ dữ liệu hãng đủ bao phủ | ghi danh → xác nhận → gửi → gửi lại → dừng → bật lại → đổi người giữ (lịch sử gốc của người cũ còn trên máy) → người mới cập nhật → gỡ | số ở máy chủ khớp Tool từng ngày; đề nghị của `E` đổi ngay khi gửi, của `F` còn nguyên; gửi lại không tăng; dừng thu có hiệu lực trong 5 phút khi app mở và có mạng, chậm nhất 15 phút khi không; người mới không có ngày nào trước mốc ghi danh của họ; gỡ không để lại credential |

### 12.3. Đột biến

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-30 | hỏi lại sau mọi 409 / không kiểm tập công cụ sau 409 / so tập công cụ của phiên thay cho của lượt / so `epoch` trước mỗi lô / so với tập của lần hỏi phiên đầu | VD-51(a) / VD-51(b) / VD-51(c) / VD-51(a) / VD-51b |
| MUT-31 | đồng ý một lượt cũng thêm công cụ vào `autoSend` / tự gửi cả công cụ ngoài `tools` / trả lời _Có_ cho lịch cũng bật tự gửi / chọn ô tự gửi thì ghi đè `tools` cũ | VD-53(a) / VD-53 / VD-55 / VD-53(b) |
| MUT-32 | bỏ so `enrollmentId` / `epoch` / tập công cụ của lời đồng ý đang chờ | VD-53b / VD-53b / VD-53b |
| MUT-35 | bỏ tự gửi đòi qua cổng quyền thu / worker nhận quyền không xem `autoSend` còn hay mất / không kiểm lại trước lô kế / tạm dừng không chặn lịch / tạm dừng chỉ chặn khi có `autoSend` | VD-52b / VD-53d(b) / VD-53d(c) / VD-53h(a) / VD-53h(a) |
| MUT-36 | gộp lượt tự gửi vào yêu cầu đang chờ / đòi mọi công cụ được phép sẵn sàng / chạy lại sau gắn bản cài lấy toàn bộ công cụ đang chọn / bỏ `scope` / chạy lại không giới hạn sau lỗi tài khoản | VD-53 / VD-53 / VD-53e / VD-53f / VD-53g(b) |
| MUT-37 | một công cụ chưa sẵn sàng thì bỏ cả lượt / kiểm lại thấy chưa sẵn sàng vẫn chờ người đăng nhập / gắn lại bản cài làm mất _tạm dừng_ / yêu cầu khác gộp vào lượt có `scope` / nhận quyền chạy lại vẫn so `epoch` | VD-53i / VD-53g(a) / VD-53j / VD-53k(b) / VD-53e(b) |
| MUT-38 | lượt `refresh` đọc theo công cụ đang chọn thay cho tập đã đồng ý / giữ cấu hình tạm của vé cũ khi tập đổi / xác minh nền đổi `epoch` thì dừng lượt / mở app không đọc `schedule_root` / mốc mới đóng cửa sổ thì ghi _chưa được gửi đi_ / chờ không có hạn / app nạp tệp hỏng thành không dừng | VD-51b(c) / VD-51d / VD-51d / VD-55b(a) / VD-54(f) / VD-53g(d) / VD-53j ca ba |
| MUT-39 | công cụ mới được phép giữa lượt được thêm vào lượt tự gửi / xóa `desktop-state.json` rồi mới ghi lại khi gắn bản cài / app do lịch mở lên vẫn hiện bảng / ghi `binding_mismatch` vào tệp của lần ghi danh mới / kiểm lại cho lịch được phép cài CLI | VD-51c / VD-53j ca bốn / VD-53h(a) / VD-53e(c) / VD-53g(c) |
| MUT-33 | bản nguồn chưa có `autoSend` vẫn gửi / đổi `epoch` thì xóa `autoSend` | VD-52 / VD-53c |
| MUT-34 | ghi _đã gửi_ khi chưa ngày nào được nhận / bỏ ngày bị từ chối khỏi câu _một phần_ / chỉ lấy danh sách định gửi lần cuối | VD-54(c) / VD-54(d) / VD-54(e) |

VD-50 → VD-54, VD-56 lấy từ VD-6, 12f(c)(d)(e), 17, 18, 18b, 19, 25 của `SPEC-5A`; MUT-30 → MUT-32 từ MUT-10i ba vế cuối, 18, 18b. VD-52b, 53c, 53d, 53e, 54(d), 55, MUT-33 → MUT-36 là phần thêm khi gộp và sau lượt soát ([egm/10](egm/10-review-lich-tu-gui-1.0-opus-2026-12-25.md)). VD-51b, 51c, 53f, 53g, 54(e) thêm ở bản 1.2 ([egm/11](egm/11-readiness-lich-tu-gui-1.1-opus-2026-12-25.md)). VD-33l, 51d, 53h → 53k, 54(f), 55b, MUT-37, 38 thêm ở bản 1.3, sửa tiếp ở 1.4 ([egm/12](egm/12-readiness-prompt-dot-5-1.2-opus-2026-12-25.md)).
