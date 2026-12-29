# EGM bốn vai nhẹ: lát A, B, C, D (SPEC-D6 0.9, PLAN-D6 0.8), kèm FE-HANDOFF, PROMPT-D6-BAO, PROMPT-D6-NEON

**Người soát:** Opus, chỉ đọc. **Mã đối chiếu:** `f40d30661`. **Ngày:** 26/12/2026.

**Đã đọc:** brief hiện hành; định nghĩa năm persona; SPEC-D6; PLAN-D6; FE-HANDOFF; hai PROMPT; phần đầu, phần điều kiện và phần liên quan của SPEC/PLAN E, F, G, H, I, JKL, T; `egm/00-TONG-HOP.md`; phần đầu và các mục D-4 → D-6 của báo cáo 26; mã `licensing/provisioning`, `requests/purchase-invoice`, `catalog/subscription`, `licensing/subscription-renewal`, `policies`; workflow CI.

**Viết tắt:** `LP/` = `src/modules/licensing/provisioning/`, `PI/` = `src/modules/requests/purchase-invoice/`, `CS/` = `src/modules/catalog/subscription/`, `SR/` = `src/modules/licensing/subscription-renewal/`, `TI/` = `test/integration/`.

**Tổng:** 2 Critical, 17 Required, 13 Nit.

---

# Vai 1: Zoom-out (đơn giản, đúng gốc, không thừa không thiếu)

Bối cảnh và mục tiêu đủ rõ. Cách làm đúng gốc: chỉ tách lớp controller và DTO, giữ service, không thêm service cho từng route. Không thấy tính năng thừa.

### Z-1 (Required). Bảng mã lỗi lát A bỏ sót hai mã mà route cũ đang trả

- **Vị trí:** SPEC 4.2, dòng _Chung_, dòng `key-completion`, và dòng "`seat-revocation`, `internal-revocation`: không".
- **Kịch bản 1:** tác vụ thu hồi còn mở trên quyền đã có ngày kết thúc. IT bấm hoàn tất, server trả 409 `LICENSE_ASSIGNMENT.NOT_OPEN`. Sau lát G ca này vẫn còn: VD-G8f ghi "lỗi như nay".
- **Kịch bản 2:** IT hoàn tất cấp `K4` bằng khóa của lô đang giữ cho Request khác, server trả 409 `LICENSE_LOT.RESERVED_FOR_REQUEST`.
- **Hậu quả:** coder dựng OpenAPI theo bảng thì mất mã thứ nhất khỏi mô tả. Theo câu "route thật trả khác bảng ⟹ GAP" thì coder phải ghi GAP ở vùng hợp đồng API và dừng.
- **Bằng chứng:**
  - `LP/revocation-completion/revocation-tasks.controller.ts:40`: mô tả hiện nay có `LICENSE_ASSIGNMENT.NOT_OPEN`.
  - `src/modules/licensing/assignment/assignment-end.service.ts:64` ném lỗi này. `SPEC-D6-G.md:251` giữ hành vi.
  - `src/modules/licensing/shared-pool/shared-pool.service.ts:318` và `:340` ném `LicenseLotReservedForRequestError`. Hai nơi gọi nằm ở `finishGrant` và `assignKeyForGrant` của `LP/tasks/provisioning-grant-completion.service.ts`. Ánh xạ mã ở `LP/provisioning.http-errors.ts:235-236`.
- **Chữ thay:**
  > … bốn route thu hồi thêm 409 `NOT_REVOCATION`, `NOT_BEFORE`, `LICENSE_ASSIGNMENT.NOT_OPEN`.
  >
  > | `key-completion` | 404 `LICENSE_KEY.NOT_FOUND`; 409 `LICENSE_KEY.NOT_IN_STORE`, `WITHDRAWN`, `SUBSCRIPTION_MISMATCH`, `PLAN_BOUND_TO_DEVICE`, `LICENSE_LOT.RESERVED_FOR_REQUEST` (route cũ đã trả mà chưa khai) |

### Z-2 (Required). Lát B: `INVALID_LINE_SELECTION` cũng có ở `seat-purchase`; `NO_PLACE` không route nào trả

- **Vị trí:** SPEC mục 5, câu "Mã chỉ có ở một vài route".
- **Kịch bản:** IT gửi `seatPurchaseId` của thuê bao S2 kèm `subscriptionId` là S1, và mình phụ trách S1. Server trả 422 `PURCHASE_INVOICE.INVALID_LINE_SELECTION`. SPEC nói mã này chỉ có ở `subscription`, nên OpenAPI của `seat-purchase` sẽ thiếu một mã trả được.
- Ngược lại, `NO_PLACE` đang được khai ở cả nộp lẫn xem trước, nhưng chỉ luồng ký của Finance và phần đọc cho AI đi tới. SPEC không nói giữ hay bỏ.
- **Bằng chứng:**
  - `PI/subscription-link/purchase-invoice-subscription-link.service.ts:198-200`.
  - `NO_PLACE` ném ở `PI/purchase-invoice-plan.service.ts:297`. Nơi gọi tới đó chỉ có `PI/confirmation/purchase-invoice-confirmation.service.ts:118` và `src/modules/requests/public/requests-purchase-invoice-read.api.ts:214`. Hàm `poolSubscriptionOfRequest` không ai gọi.
- **Chữ thay:**
  > `INVALID_LINE_SELECTION` ở `subscription` và `seat-purchase` (lần mua không thuộc thuê bao đã nêu); `LINE_ALREADY_INVOICED` ở `subscription`; … `NO_PLACE` không route nào trong tám route trả được ⟹ bỏ khỏi OpenAPI của chúng, giữ ở route ký. Mã còn lại (`NOT_RESPONSIBLE`, `LINK_NOT_FOUND`, `NO_VENDOR`, ngày, tiền, tỷ giá) khai ở route trả được; `NUMBER_TAKEN`, `DOCUMENT_INVALID` chỉ ở route nộp.
- **Thêm một ý:** `NOT_RESPONSIBLE` không có ở route `request`. Request ngoài phạm vi trả `LINK_NOT_FOUND` (`PI/purchase-invoice-plan.service.ts:253`).

### Z-3 (Nit). Ngoại lệ `FLAT_RATE` của gói `K2` chỉ còn ở dữ liệu cũ

- **Vị trí:** SPEC C1, dòng "Không gửi số ghế"; FE-HANDOFF dòng _Khai thuê bao_ ("gói giá cố định thì không").
- `K2` luôn suy ra `PER_SEAT`; gửi giá trị khác bị từ chối (`src/modules/catalog/plan/plan.policy.ts:95-106`). Không VD nào khóa ngoại lệ, và FE sẽ dựng một nhánh không bao giờ gặp.
- **Chữ thay ở SPEC:** "Gói `K2` khai qua API luôn tính theo seat. `FLAT_RATE` chỉ còn ở dữ liệu cũ; giữ nhánh này theo `missingData`, không cần test riêng." Ở FE-HANDOFF bỏ cụm trong ngoặc.

### Z-4 (Nit). D2 làm được song song nhưng PLAN bắt cả lát D chờ B

- SPEC mục 9 tách D1 (chờ A, B, C) và D2 (làm song song). PLAN 1a dòng 8 và PROMPT Bảo dòng 8 bắt cả D chờ B. Nếu B chậm, Bảo đứng ở D dù D2, D3, D4 không chạm tệp nào của B.
- **Chữ thay PLAN 1a dòng 8:** "D: D2, D3, D4 làm được ngay sau C; D1, D5 khi B đã vào `int/d6`".

### Z-5 (Nit). Route ghi gia hạn vẫn còn một đường về 0 seat

- **Vị trí:** SPEC C3, dòng `POST /subscription-renewals`.
- Luật mới chặn `lines` toàn số 0. Thuê bao một dòng còn gửi được `choice: 'REDUCE'`, `proposedQuantity: 0`. Trước hạn thì `choiceProblem` chặn. Sau hạn theo năm và 0 seat ở hạn chót thì `assertHeaderCount` thoát sớm, không gọi `countsRefusal`.
- **Bằng chứng:** `SR/record/renewal-record.service.ts`, `assertHeaderCount`, dòng `if (annualLateLine && choice !== 'CANCEL') return;`.
- **Chữ thay:** thêm vào ô thân: "`proposedQuantity` bằng 0 ⟹ cũng 422 `VALIDATION_ERROR` như vậy".

---

# Vai 2: Inventive catalyst (mâu thuẫn, thỏa hiệp sai)

Kiến trúc lát A–D cân bằng, không thấy thỏa hiệp sai về hiệu năng hay khóa. Mâu thuẫn nằm ở quy trình: "không gì vào `dev` trước review" đi cùng nhiều điều kiện viết theo kiểu "đã vào `dev`/`main`", và luật "không sửa kỳ vọng" đi cùng thay đổi hợp đồng.

**Kết quả kiểm chờ vòng tròn giữa hai coder:** chuỗi Bảo F → Neon H → Neon B → Bảo D → Bảo E1, và Neon 5B → Bảo I3, **không** có vòng. Vòng duy nhất nằm ở lát T (V-2). Lát nào cũng có người làm trong PLAN 1a, nhưng SPEC mục 2 ghi người khác cho D (V-4).

### V-1 (Critical). Lát A: mã lỗi cũ buộc phải đổi ở nhiều test, nhưng PLAN cấm đổi

- **Vị trí:** PLAN 5b (lát A chỉ có một dòng cho một tệp unit, cộng dòng đếm operation); PLAN A8 "không sửa kỳ vọng kết quả"; câu mở đầu 5b "chỉ các dòng dưới được đổi kỳ vọng. Test khác đỏ ⟹ tìm nguyên nhân, không sửa test".
- **Mâu thuẫn:** SPEC 4.2 đổi thiếu ô bắt buộc thành `VALIDATION_ERROR` và sai kiểu thành `COMPLETION_ROUTE_MISMATCH`. Nhiều test integration đang đòi mã cũ của đúng các ca này.
- **Kịch bản:** Bảo chuyển xong đường dẫn theo A8, khoảng tám tệp đỏ. Làm đúng chữ thì không được sửa test, nên phải dừng lát A hoặc nới schema để mã cũ sống lại. Cách sau phá đúng mục tiêu của lát.
- **Bằng chứng (test đang đòi mã cũ):**

| Test | Ca | Mã cũ |
| --- | --- | --- |
| `TI/licensing/k4-key-pool-grant.integration-spec.ts:101-102` | `K4` thiếu khóa; `K2` kèm khóa | `KEY_REQUIRED`; `KEY_NOT_APPLICABLE` |
| `TI/licensing/k4-key-pool-return.integration-spec.ts:200` | `K2` kèm `keyDisposition` | `COMPLETION_NOT_ALLOWED` |
| `TI/licensing/provisioning-evidence-files-revocation.integration-spec.ts:137` | `K2` với `RENEWAL_CANCELLED` | `COMPLETION_NOT_ALLOWED` |
| `TI/licensing/provisioning-k1-grant-checklist.integration-spec.ts:111`, `:264`, `:276` | `K1` không checklist; kiểu khác kèm checklist | `K1_CHECKLIST_INCOMPLETE`; `K1_CHECKLIST_NOT_ALLOWED` |
| `TI/licensing/provisioning-k1-checklist.integration-spec.ts`, ca `K2` quanh `:315-324` | `K2` kèm checklist | `COMPLETION_NOT_ALLOWED` |
| `TI/licensing/provisioning-revocation-complete.integration-spec.ts:135`, `:144`, `:198`, `:251`, `:254`, `:258` | sai cách hoàn tất; thiếu ngày, trạng thái, checklist | `COMPLETION_NOT_ALLOWED`, `ACCESS_STATE_REQUIRED`, `PAID_THROUGH_REQUIRED`, `K1_CHECKLIST_INCOMPLETE` |
| `TI/licensing/renewal-window-extension.integration-spec.ts:218` | gia hạn kèm checklist | `K1_CHECKLIST_NOT_ALLOWED` |

- **Chữ thay (thêm vào PLAN 5b, lát A):**
  > | A | `k4-key-pool-grant…`, `k4-key-pool-return…`, `provisioning-evidence-files-revocation…`, `provisioning-k1-grant-checklist…`, `provisioning-k1-checklist…`, `provisioning-revocation-complete…`, `renewal-window-extension…`, `provisioning.http-spec.ts` | Ca **thiếu ô bắt buộc** hoặc **gửi ô của kiểu khác**: mã cũ ⟹ 422 `VALIDATION_ERROR`. Ca **hoàn tất theo cách của kiểu khác**: `COMPLETION_NOT_ALLOWED` ⟹ gọi route của kiểu khác, 422 `COMPLETION_ROUTE_MISMATCH`. Ca bước checklist thiếu, sai thứ tự, lạ, trùng: **giữ mã**. Phần "không ghi gì" của mọi ca giữ nguyên |
- **PLAN A8 sửa thành:** "không sửa kỳ vọng kết quả, trừ các dòng ở mục 5b".
- Lát C có thiếu sót cùng loại: xem S-1.

### V-2 (Critical). Lát T chờ `main`, `main` chờ review, review chờ lát T

- **Vị trí:** `SPEC-D6-T.md:5` "Bắt đầu khi cả bốn phần của Đợt 5 đã vào `main` của Tool-SEP"; PLAN-D6 1a dòng 5 (Neon); PROMPT-D6-NEON việc 5.
- **Vòng:** `D25-42` và `D26-2` để chat mới review sau khi hai coder làm xong hết. Đợt 5 chỉ vào `main` sau review. Lát T là việc phải xong trước review.
- PROMPT Neon đã gỡ bằng "tách từ commit cuối Phần 3 của Đợt 5". Nhưng chính PROMPT xếp **SPEC của lát đứng trên prompt**, nên làm đúng chữ thì Neon không bắt đầu được T.
- Câu quy đổi ở PLAN-D6 mục 1 ("đã vào `dev`" hiểu là "đã vào nhánh gộp") chỉ nói `dev`, không nói `main` của Tool.
- `PLAN-D6-T.md:4` còn ghi "PR vào `main`", trái với "không push, không gộp" của PROMPT.
- **Chữ thay:**
  - SPEC-T dòng 5: "**Bắt đầu khi** Neon làm xong Phần 3 của Đợt 5. Tách nhánh từ commit cuối của Phần 3; không chờ `main`."
  - PLAN-T dòng 4: "Một nhánh `feat/d6-tool-local-data`, để ở máy, không push. Điều phối mở PR vào `main` sau khi Đợt 5 đã vào `main`."
  - PLAN-D6 mục 1, đoạn cuối, thêm: "Với Tool-SEP, _đã vào `main`_ là _đã có ở commit cuối Phần 3 của Đợt 5_."

### V-3 (Required). Ba tài liệu nói ba điều kiện bắt đầu khác nhau cho lát C và A

- **Vị trí:** SPEC mục 9 (C chờ **F, G, H, I**; A chờ **G và I1**); PLAN 1a dòng 6, 7 (không ghi điều kiện); PROMPT Bảo (A chờ xong 2 và **4**; C chỉ chờ xong 6).
- **Kịch bản 1:** Bảo xong A trong khi Neon chưa xong H. Theo SPEC, là tài liệu ưu tiên cao nhất, C phải đứng chờ cả H lẫn I4, I6, I7 của Neon. Theo PROMPT thì làm ngay.
- **Kịch bản 2:** I3 chờ 5B. PROMPT bắt A và L chờ "xong 4", tức chờ cả I3. Neon chưa xong Phần 1 của Đợt 5 thì các việc 5 → 9 của Bảo đứng hết, dù SPEC chỉ cần I1.
- **Kiểm trên mã:** C sửa `CS/`, `SR/`. I4, I6, I7 ở `usage`. H1, H3, H4, H5 ở `purchase-invoice`, `invoice-discrepancy`, danh mục. Tôi không thấy tệp chung nào buộc C chờ hai nhóm này.
- **Chữ thay:**
  - SPEC mục 9 dòng C: "Lát A đã xong; nhánh gộp đã có F, G, I1 và I2".
  - PROMPT Bảo dòng 5 (L): "I1, I2 đã gộp; I3 còn chờ 5B thì làm L trước rồi quay lại".
  - PROMPT Bảo dòng 6 (A): "xong 2 và I1".
  - PROMPT Bảo dòng 4: "I1, I2 gộp trước nếu 5B chưa có; I3 tách nhánh `feat/d6-i3-import-workspace` khi có 5B". Hiện I1 → I3 chung một nhánh nên chờ I3 là giữ luôn I1.

### V-4 (Required). SPEC mục 2 còn giao lát D cho Neon

- **Vị trí:** SPEC mục 2, dòng `D23-2`: "Bảo code lát A rồi C; Neon code lát B và **D**". PLAN 1a và PROMPT giao D cho Bảo. `D24-49` đã thay `D23-2` (`DECISIONS.md:566`). Dòng `D23-3` có ghi chú "đã thay", dòng này thì không.
- **Kịch bản:** SPEC đứng trên PLAN, nên Bảo thấy D là của Neon ("không lấy việc của Neon"). PROMPT Neon không có D. Lát D không ai làm.
- **Chữ thay:** "| `D23-2` | _(đã thay bằng `D24-49`, `D26-2`)_ Người làm: PLAN-D6 mục 1a. |"

### V-5 (Required). I4 nằm trong `int/d6-dev` thì không giữ riêng lại được

- **Vị trí:** PLAN-D6 mục 1a, gạch cuối: "I4 … chỉ lên `dev` sau khi bản Tool … đã phát hành (điều phối giữ)"; mục 1: `int/d6-dev` "vào `dev` trước"; mục 7 bước 2.
- **Kịch bản:** hai coder xong, điều phối muốn đưa F, G, H lên `dev`. I4 đã gộp ở giữa, có migration thêm giá trị enum, nên muốn giữ thì phải revert hoặc giữ cả nhánh. Đưa lên luôn thì Tool cũ dừng cả lượt gửi khi gặp mã lạ (`SPEC-D6-I.md`, mục I4, "Thứ tự phát hành").
- **Chữ thay (chọn một, khuyến nghị cách 1):**
  1. "Bản Tool Đợt 5 phát hành **trước** khi PR `int/d6-dev` vào `dev`; điều phối ghi số phiên bản Tool vào mô tả PR. Tool chưa phát hành ⟹ chưa mở PR này."
  2. "I4 để ở nhánh `feat/d6-i4-tool-limits`, CI xanh, **không** gộp vào `int/d6-dev`; vào `dev` bằng PR riêng sau khi Tool phát hành."

### V-6 (Required). Máy chủ 5B có hai đường vào `dev`

- **Vị trí:** PLAN-D6 mục 1: `int/d6-dev` "chứa … máy chủ 5B của Đợt 5". `PLAN-DOT-5.md:379`: Phần 1 merge bằng PR riêng của nó ("điều phối ghi mã `QĐ` và commit vào mô tả PR").
- **Kịch bản:** `int/d6-dev` đã có migration của G2, F2, F3 trước khi gộp 5B. Theo luật 5, Bảo đổi mốc migration của 5B cho lớn hơn. Sau đó 5B vào `dev` bằng PR riêng với tên gốc, nên `int/d6-dev` có hai thư mục migration cùng nội dung. Nếu tên gốc được ghi vào `merged-migrations.txt` thì các migration G, F nhỏ hơn nó làm gate đỏ.
- **Bằng chứng:** `test/gates/migration-order.gate-spec.ts`: migration mới phải đứng sau migration cuối trong danh sách đã merge; migration đã merge không được đổi tên.
- **Chữ thay (thêm vào đoạn _Máy chủ 5B_):**
  > 5B vào `dev` **trước**, bằng PR riêng của Đợt 5, giữ nguyên tên migration. Khi gộp 5B vào `int/d6-dev`, **không** đổi tên migration của 5B; đổi mốc các migration của Đợt 6 đang nhỏ hơn nó. Đây là ngoại lệ của luật 5.

  Nếu muốn 5B chỉ đi qua `int/d6-dev` thì phải nói rõ và sửa PLAN-DOT-5.

### V-7 (Required). Hai nhánh gộp nối nhau, nhưng repo đang gộp PR kiểu squash

- **Vị trí:** PLAN mục 7 bước 2 và 5; mục 1 luật 4.
- **Kịch bản:** `int/d6` tách từ `int/d6-dev`. Squash `int/d6-dev` vào `dev` xong, `int/d6` vẫn mang các commit gốc. PR sau đó hiện lại toàn bộ F, G, H và xung đột với chính bản đã merge.
- Thêm nữa, mục 7 bước 2 cho sửa lỗi review trên `int/d6-dev` khi hai coder đã nghỉ. Luật 4 giao việc gộp sang `int/d6` cho "người đang làm", nên lúc đó không còn ai làm.
- **Bằng chứng:** `git log --merges` trên `dev`: merge commit gần nhất là #71. #318 → #327 đều là một commit thẳng.
- **Chữ thay (mục 7 bước 2):**
  > PR `int/d6-dev` vào `dev` bằng **merge commit, không squash**, để `int/d6` nhận ra phần đã có. Sửa xong sau review và trước khi mở PR `int/d6`: điều phối gộp `dev` mới vào `int/d6`, chạy lại CI và nightly.

### V-8 (Required). Migration của E2 cũ hơn migration của H2 nhưng phát hành sau

- **Vị trí:** PLAN mục 1 (E2 "không gộp vào đâu"), luật 5; 1a: E2 dòng 9 của Bảo, H2 dòng 6 của Neon, làm khi Gói 4 đã vào `dev`.
- **Kịch bản:** Bảo viết E2 trước. H2 có migration (cột `seller_name`) ghi sau, vào `dev` cùng `int/d6`. E2 phát hành sau, mốc nhỏ hơn mốc đã merge nên gate `migration-order` đỏ. Luật 5 chỉ nói "nhánh gộp sau", mà E2 không gộp nên không ai đổi mốc.
- E2 còn chép định nghĩa hàm, CHECK "từ bản mới nhất". Bản đó lấy trước H2 và trước các sửa sau review.
- **Chữ thay (thêm vào đoạn E2 ở mục 1):**
  > Ngay trước khi phát hành E2: gộp `dev` mới nhất vào nhánh này, đổi mốc migration cho lớn hơn mọi migration đã có ở `dev`, đối chiếu lại bảng đối tượng (PLAN-D6-E mục 6) với DB đã chạy hết `dev`, chạy lại CI. Điều phối giao việc này khi đến lúc.

### V-9 (Required). E1, E2 cần hai việc của điều phối làm "trước khi giao", nhưng PROMPT giao luôn một lượt

- **Vị trí:** `SPEC-D6-E.md:3`: điều phối chạy lại máy quét "sau khi F → J vào, **trước khi giao**". `PLAN-D6-E.md:11`: "Trước khi **giao** E2, điều phối chạy câu đếm `K3` trong `ghost_seat_recommendations` và ghi kết quả vào prompt". PROMPT-D6-BAO việc 9 giao cả hai ngay, không có số đếm, không nói máy quét đã chạy lại hay chưa.
- **Kịch bản:** Bảo tới việc 9 và không biết số `K3` là 0 hay khác 0, là điều quyết định có giữ `K3` ở bộ đọc JSON hay không. Hoặc Bảo dừng, hoặc xóa rồi bản ghi cũ không mở được. Trong lúc đó chat điều phối đang chờ hai coder xong.
- **Chữ thay PROMPT Bảo việc 9:**
  > E1: máy quét do bạn viết ở E1-1 thay cho lượt quét của điều phối. E2: điều phối đã đếm `K3` trong `ghost_seat_recommendations` trên VPS ngày …: **… dòng**. Chưa có số ở đây ⟹ làm E1, rồi báo Owner xin số trước khi viết E2-1.

  Sửa SPEC-E dòng 3 và PLAN-E mục 0 cho khớp.

---

# Vai 3: Comprehension (người đọc mới)

**What this proposes.** Đợt 6, lát A–D, thay các API nhận nhiều việc bằng các API mỗi cái một việc. A: chín route hoàn tất cấp và thu hồi theo kiểu cấp. B: bốn cặp route nộp và xem trước hóa đơn theo đối tượng liên kết. C: khai thuê bao chỉ bằng danh sách dòng, tách chuyển workspace và tách hủy gia hạn, xóa route ghi kết quả hồ sơ cũ. D: nhóm Swagger và dọn vặt. Route cũ bị xóa ngay, nên A–D nằm ở `int/d6` chờ FE.

**How the existing system works, per this document.** Service bên trong đã tách theo kiểu; chỉ controller và DTO còn gộp. Thuê bao có hai đường khai (một gói, nhiều dòng) lưu dữ liệu khác nhau ở vài chỗ. Gia hạn được ghi và quyết trong một giao dịch, nên trạng thái `DECIDED` không còn lại sau commit.

### H-1 (Required). PROMPT Bảo mô tả F14 ngược với SPEC-F

- **Vị trí:** PROMPT-D6-BAO, _Chỗ dễ sai nhất_ mục 2: "số tháng giữ cho năm sau là số **tính ra** …, **không lưu thêm**".
- **Trái với:** `SPEC-D6-F.md:187`, `:191` và `PLAN-D6-F.md:13`, `:92`: lượt 01/01 **phải ghi** bảng `year_start_seat_holds`, có migration riêng. Mọi lần trả bù sau đó đọc bảng này. Câu trong PROMPT là thiết kế của bản 0.6, đã bỏ từ 0.8.
- **Kịch bản:** Bảo đọc "phần khó nhất" trước, bỏ bảng. VD-F14o, F14r, F14t không làm được, hoặc trả nhầm tháng của người khác. Đây là vùng tiền.
- **Chữ thay:**
  > 2. **F14, phần khó nhất của Đợt 6:** trước 01/01, số tháng năm sau là số **tính ra** từ ngày cấp thật và ngày cuối đã ghi. Lượt 01/01 tạo cam kết thì **cùng giao dịch** ghi phần của từng người vào `year_start_seat_holds`; từ đó mọi lần trả đọc bảng này, không tính lại. Seat chưa cấp giữ đủ số tháng đã duyệt. Lượt chạy lại sau lỗi giữa chừng: phần trả bù vẫn đúng một lần.

### H-2 (Required). Khai nhiều dòng: chưa nói tổng số ghế khi có dòng được phép thiếu, và phải xét gói của từng dòng

- **Vị trí:** SPEC C1, đoạn "Có từ hai dòng trở lên", câu "Mã hiện nay cộng dòng thiếu số ghế là 0 nên phải sửa (`buildPeriodInsertState`)".
- **Hai cách hiểu:** (a) dòng `FLAT_RATE` thiếu số ghế thì tổng để trống; (b) chỉ cộng các dòng có số. MUT-6e "Cộng dòng thiếu số ghế là 0" nghiêng về (a), còn ngoại lệ `FLAT_RATE` cho phép (b).
- Hàm được nêu chỉ nhận `firstPlan`. Coder kiểm theo `firstPlan` thì dòng hai có gói khác kiểu giá bị xét sai.
- **Bằng chứng:** `CS/lines/subscription-lines.service.ts`, `buildPeriodInsertState`: `totalQuantity`, và `missingDataOf(firstPlan, …)`.
- **Chữ thay:**
  > Kiểm thiếu số ghế theo **gói của chính dòng đó** (`lockedById`), không theo gói của dòng đầu, và **trước** khi tính tổng. Qua được phép kiểm thì tổng là tổng các dòng có số ghế (dòng `FLAT_RATE` không có số thì không cộng); không dòng nào có số ⟹ để trống. `details.missing` gồm cả các mục thiếu khác của thuê bao (`START_DATE`, `BILLING_CYCLE`) như nay.

### H-3 (Required). VD-9 và VD-9b ghi mức `http`, mà mức này không có DB

- **Vị trí:** SPEC mục 8, VD-9, VD-9b.
- **Kịch bản:** hai VD kiểm thứ tự "loại tác vụ trước, kiểu cấp sau" trong `ProvisioningTaskFrame.work`. Ở `http`, app không có DB nên tác vụ không tồn tại. Coder phải giả service ném sẵn `IS_REVOCATION`. Test đó xanh dù thứ tự sai.
- **Bằng chứng:** `test/README.md:13` (`http`: "không DB"); `test/http/licensing/provisioning.http-spec.ts`: "No database stands behind this app". Ca tương tự hiện ở integration: `TI/licensing/provisioning-revocation-complete.integration-spec.ts:53`, `:426-435`.
- **Chữ thay:** cột Test của VD-9, VD-9b: `integration`.

### H-4 (Nit). "Hai ô đó" sau khi vừa kể bốn ô

- **Vị trí:** SPEC C2, gạch đầu: "Bỏ `purchasedQuantity`, `quantityChangeReason`, `isPrimaryForPlan` … và `workspaceId`. Các nhánh chỉ chạy khi có **hai ô đó**…". Đọc sát chữ có thể hiểu gồm `workspaceId`, mà nhánh của `workspaceId` phải giữ cho route mới. `isPrimaryForPlan: false` hôm nay cũng không bị từ chối (`CS/subscription.policy.ts:342-348`).
- **Chữ thay:** "Các nhánh chỉ chạy khi có `purchasedQuantity` hoặc `isPrimaryForPlan = true` đã không tới được từ trước; nhánh của `workspaceId` **giữ** cho `workspace-change`."

### H-5 (Nit). BL-#130: danh sách trong ngoặc không nói đó là chữ cũ hay chữ mới

- **Vị trí:** SPEC D2, dòng BL-#130: "(`GH-2`, _Dùng lâu dài_, `K1` 1–9 tháng, … ân hạn thu hồi 7 ngày, case B)".
- Đây là chữ **cũ** trong mã (`pol-mf1.types.ts:71` "1–9 tháng", `pol-mf5.types.ts:32` "ân hạn 7 ngày"). Bản Docs ghi tối đa 12 tháng và ân hạn mặc định 0 ngày. Người đọc mới dễ hiểu đó là nội dung cần chép vào.
- **Chữ thay:** "… lệch ở bảy tệp; **chữ cũ còn sót trong mã, phải biến mất:** …".

### H-6 (Nit). Mã lỗi trong bảng 4.2 viết tắt, ba tiền tố khác nhau

- `NOT_IN_CHARGE` thuộc `PROVISIONING.`; `NOT_MANUAL`, `NOT_IN_PROGRESS`, `IS_REVOCATION`, `NOT_BEFORE`, `EVIDENCE_FILE_INVALID` thuộc `PROVISIONING_TASK.`; `EVIDENCE_FILE_REQUIRED` không có tiền tố; checklist của cấp thuộc `PROVISIONING.`, của thu hồi thuộc `REVOCATION.`. Bằng chứng: `test/support/openapi-example-route-codes-provisioning-evidence.ts:5-45`.
- **Chữ thay (thêm một câu trước bảng):** "Mã viết tắt; tên đầy đủ giữ đúng như `openapi-example-route-codes-provisioning-evidence.ts`. Mã mới: `PROVISIONING.COMPLETION_ROUTE_MISMATCH`."

### H-7 (Nit). Task "C2b" là việc của C4

- **Vị trí:** PLAN mục 4. C2b chuyển các suite đang gọi route `outcome`, là phần của C4, nhưng tên và chỗ đứng khiến nó trông như phần của C2. Cũng không nói phải làm trước C4.
- **Chữ thay:** đổi tên thành **C4a**, đặt ngay trên C4: "làm trước khi xóa route".

---

# Vai 4: Structural và Style

## 4A. Cấu trúc

Thứ bậc tiêu đề đúng, bảng không vỡ. Mọi liên kết tương đối trong năm tệp mở được. Bảng D1 đủ và không trùng: 99 tag trong `openapi.json`, 99 trong bảng, hai tập bằng nhau. Năm operation của D5 có thật, đúng tag. Số cộng operation ở 5b đúng: A 9 − 2 = 7; B 8 − 2 = 6; C 2 − 1 = 1. Năm nơi đóng Redis ở D2a khớp mã.

### S-1 (Required). PLAN 5b còn thiếu dòng cho C2, C3, C4

- **Kịch bản:** như V-1, "chỉ các dòng dưới được đổi kỳ vọng".
- **Thiếu, đã thấy trên mã:**
  - C2: `test/http/catalog/subscriptions.http-spec.ts:163-172` (`PRIMARY_RETIRED`); `test/http/catalog/subscription-purchase.http-spec.ts:243-264` (`VERSION_REQUIRED`, `QUANTITY_REASON_REQUIRED`).
  - C3: `test/http/licensing/subscription-renewals.http-spec.ts` và các suite gửi `choice: 'CANCEL'` vào route cũ: `subscription-renewal-cancelled…`, `subscription-renewal-outcome…`, `subscription-renewal-reads…`, `subscription-renewal-record…`.
  - C4: các tệp ở task C2b, và `subscription-renewals.http-spec.ts` (các ca `…/outcome`).
- **Chữ thay (thêm):**
  > | C2 | `subscriptions.http-spec.ts`, `subscription-purchase.http-spec.ts` | `PRIMARY_RETIRED`, `VERSION_REQUIRED`, `QUANTITY_REASON_REQUIRED` ⟹ `VALIDATION_ERROR` |
  > | C3 | `subscription-renewals.http-spec.ts`, `subscription-renewal-cancelled…`, `-outcome…`, `-reads…`, `-record…` | Lệnh hủy chuyển sang `cancellations`; **giữ** mã và kết quả |
  > | C4 | Các tệp ở task C4a; các ca `/outcome` ở `subscription-renewals.http-spec.ts` | Chuyển sang `POST /subscription-renewals`, hoặc xóa ca chỉ kiểm route cũ |

### S-2 (Required). Điều kiện của E1 ở PLAN 1a thiếu I

- **Vị trí:** PLAN 1a dòng 9: "khi H (trừ H2) và J đã xong". `PLAN-D6-E.md:10` cần F, G, H, **I**, J và A → D. PROMPT Bảo ghi đúng ("H, I4 → I7, J").
- **Kịch bản:** Bảo đọc PLAN 1a, là tài liệu đứng trên PLAN của lát, và bắt đầu E1 khi I4, I6, I7 chưa vào. E1 xóa nhầm hàm mà I6 định dùng.
- **Chữ thay:** "E1, rồi E2: khi H (trừ H2), I4, I6, I7, J đã ở `int/d6-dev` và đã gộp sang `int/d6`; A → D đã ở `int/d6`".

### S-3 (Required). FE-HANDOFF thiếu ca giá trống khi khai nhiều gói

- **Vị trí:** FE-HANDOFF, bảng _Lỗi mới hoặc đổi_, dòng `STILL_DRAFT`: chỉ nêu `QUANTITY`.
- SPEC C1 và VD-14d: từ hai gói mà thiếu giá thì cũng là 422 `STILL_DRAFT` với `UNIT_PRICE`, trước đây là `VALIDATION_ERROR`. Dòng _Khai thuê bao_ chỉ nói để trống giá "khi khai một gói" nên FE không biết ca nhiều gói bị từ chối.
- **Chữ thay:**
  > | 422 `SUBSCRIPTION.STILL_DRAFT`, `details.missing` | Thiếu số ghế (`QUANTITY`), dù một hay nhiều gói; hoặc khai từ hai gói mà có gói thiếu giá (`UNIT_PRICE`) | Báo ở ô tương ứng. Một gói thiếu giá thì vẫn nhận, ra bản nháp |

### S-4 (Nit). VD-22 thiếu ô `monthlyUnitPrice`

- SPEC C1 bỏ sáu ô ở cấp ngoài; VD-22 chỉ liệt kê năm, sót `monthlyUnitPrice`. Đây là ô dễ bị để lại nhất vì trùng tên với ô trong dòng.
- **Chữ thay:** "… `unitPrice`, **`monthlyUnitPrice`**, `vendorMinimumSeats` ở cấp ngoài …".

### S-5 (Nit). Số bản và câu cũ

- SPEC 7b: "SPEC và PLAN **bản 0.1**: G …; F …; H, I, J K L chung một PLAN". Nay là 0.7 → 0.11, I và KL đã có PLAN riêng. Chữ thay: "Số bản hiện hành: bảng _Việc_ trong hai PROMPT."
- `PLAN-D6-HIJKL.md:3` ghi theo SPEC-H **0.8**; SPEC-H là **0.9** và PROMPT Neon dùng 0.9. Sửa thành 0.9.
- `PLAN-D6-HIJKL.md`, bảng nhánh, dòng L "Sau cùng", và PLAN-D6-KL mục 2 "còn lại sau cùng", trái với PLAN-D6 1a (L đứng trước A). Chữ thay: "theo PLAN-D6 mục 1a".
- SPEC dòng 5 và bảng mục 2 thiếu các quyết định SPEC đang dựa vào: `D24-48`, `D24-49`, `D25-2`, `D25-42`, `D26-1` → `D26-3`. Thêm vào bảng.
- PLAN mục 0 tên "lúc bắt đầu **lát A** (coder)" nhưng lệnh dùng cho cả B và C, và Neon bắt đầu B. Chữ thay: "Soát lại lúc bắt đầu **mỗi** lát A, B, C".

## 4B. Style (chạy toàn bộ checklist)

| Mục | Kết quả |
| --- | --- |
| Cường điệu, quảng cáo | Không có |
| Từ sáo, thuật ngữ mơ hồ | Không có |
| Chữ thừa | Không đáng kể |
| Đánh giá chủ quan | Không có |
| Lặp nghĩa | Không có |
| Rào đón, khẳng định quá bằng chứng | S-6, S-7 |

### S-6 (Nit). Khẳng định rộng hơn thực tế, hành động `CALIBRATE`

- **Vị trí:** SPEC mục 1: "**Luật nghiệp vụ, dữ liệu lưu, audit, thông báo không đổi.**"
- Sai ở lát C: thiếu số ghế nay bị từ chối (`D26-1`), hủy nhiều gói nay làm được (`D24-1`), `K4` theo kỳ bị đóng, nháp trùng bị 409.
- **Chữ thay:** "Luật nghiệp vụ, dữ liệu lưu, audit, thông báo không đổi, **trừ** các chỗ SPEC ghi rõ ở C1 và C3."

### S-7 (Nit). "Lỗi của route hủy … chứng từ, tiền", hành động `CALIBRATE`

- **Vị trí:** SPEC C3, gạch _Lỗi của route hủy_. Hai chữ cuối là loại lỗi, không phải mã, trong khi câu này là hợp đồng để dựng OpenAPI.
- **Chữ thay:** dùng đúng tập đang khai ở `PROPOSE_UNPROCESSABLE` của `SR/subscription-renewals.controller.ts`: `FILE_REQUIRED`, `FILE_INVALID`, `MONEY_SCALE_EXCEEDED`, `MONEY_OUT_OF_RANGE` (tên hằng ví dụ).

---

# Trả lời các điểm brief hỏi riêng

**Route mới so với route cũ:**

| Lát | Quyền | Thứ tự kiểm | Mã lỗi | Audit |
| --- | --- | --- | --- | --- |
| A | Đúng: `IT_ADMIN`, phụ trách kiểm trong `ProvisioningTaskFrame.work` | Đúng: phép kiểm mới sau `check`, trước `attach`; khớp mã | Thiếu hai mã (Z-1) | Không đổi: `COMPLETED`, `REVOCATION_COMPLETED` do service ghi |
| B | Đúng cả bốn nhóm người, khớp `requireSubmissionCapacity`, `refuseLotOfOthers`, `requestFacts` | Không đổi | Sai một mã, thiếu một (Z-2) | Không đổi: `PURCHASE_INVOICE.SUBMITTED` |
| C1 | Đúng | Đúng theo nhánh dòng | Đúng | Không đổi: `SUBSCRIPTION.CREATED` |
| C2 `workspace-change` | Đúng | Đúng: hai chỗ kiểm trùng gói có thật | Đủ | `SUBSCRIPTION.UPDATED`, không ghi khi không đổi |
| C3 `cancellations` | Đúng | Bốn bước đúng với mã | Đủ, trừ chữ mơ hồ (S-7) | Không đổi |

**C1, các chỗ lệch giữa hai nhánh khai:** tôi so từng bước `declareIn` của hai service (giá, khóa, trùng gói, tạo dòng, trạng thái, người phụ trách, cam kết mặc định, cờ chính, audit). **Không thấy chỗ lệch nào ngoài chín dòng của bảng.** Tiền không phải VND bị từ chối ở cả hai nhánh (`SubscriptionPricingService.read`).

**Hai PROMPT:** tên nhánh, số bản và nơi gộp khớp PLAN và SPEC từng lát, trừ các điểm V-2, V-3, V-9, H-1, S-5.

---

# Kết luận

**Chưa sẵn sàng giao code.** Hai điểm Critical phải sửa trước: V-1 (lát A bị luật test chặn) và V-2 (lát T chờ vòng tròn). Trong các điểm Required, ưu tiên H-1 vì sai thiết kế ở vùng tiền; rồi V-3, V-4, V-9 vì làm coder đứng hoặc bỏ việc; rồi V-5 → V-8 vì hỏng lúc đưa lên `dev`. Phần thiết kế API của A, B, C, D đứng vững: các điểm còn lại là bổ sung bảng và câu chữ, không phải viết lại.

Cần Owner hoặc điều phối chọn ở hai điểm: V-5 (giữ cả nhánh chờ Tool, hay tách I4) và V-6 (5B đi PR riêng, hay chỉ qua `int/d6-dev`).

**Phần chưa kiểm:**

- Không chạy test, CI, Postgres hay đột biến nào. Mọi kết luận là đọc tĩnh.
- Danh sách test ở V-1 và S-1 lấy bằng tìm chuỗi mã lỗi. Test so bằng hằng, qua helper hoặc trong `test/flows` có thể còn sót.
- Chưa đọc trọn SPEC và PLAN của F, G, H, I, JKL, T, E; chỉ đọc phần đầu, điều kiện, nhánh, và đoạn liên quan A–D. Kết luận "C không chung tệp với H, I4, I6, I7" ở V-3 dựa trên phạm vi thư mục nêu trong tài liệu, chưa so danh sách tệp từng task.
- Chưa kiểm số đếm nhỏ của D2 và D4 (bảy tệp lệch, mười sáu câu còn mười bốn), chưa so toàn văn chính sách với Docs.
- Chưa kiểm đường dẫn FE trong FE-HANDOFF với repo `FE-web`, và phần FE-HANDOFF của lát F–K.
- Mã đối chiếu là `f40d30661`. Khi A–D bắt đầu thì F, G, H, I, J và 5B đã đổi các tệp này; số dòng và trần gate phải đo lại.

