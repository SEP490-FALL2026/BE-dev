# Readiness lượt 2 — SPEC-5B 0.11, PLAN B 3.3, PLAN T 1.3 (Opus 5.6, thay Codex)

**Kết quả: 0 Critical, 4 Required (3 ở làn B, 1 ở làn T).**
- **Làn B:** giao được sau khi sửa ba dòng trong PLAN. RY-1 cần Owner đồng ý trước, vì gate của repo đòi bằng chứng quyết định Owner.
- **Làn T:** còn một điểm phải chốt chữ (RY-4), giả sử T3 và làn B đã xong.

Đối chiếu bằng cách đọc mã: BE `origin/dev` `f40d30661`. Từ `369d98dcb` tới đó không có thay đổi nào ở `src`, `prisma`, `test`; năm tệp gói 5B trên `origin/dev` giống hệt worktree. Tool ở `98e45fe`.

Viết tắt: **S** = SPEC-5B.md, **PB** = PLAN-5B.md, **PT** = PLAN-5B-T.md.

## 1. Các điểm mới

| Mã | Mức | Làn | Vị trí | Ví dụ dẫn tới kết quả sai | Bằng chứng tệp:dòng | Cách sửa ngắn nhất |
|---|---|---|---|---|---|---|
| RY-1 | Required | B | T8, mảng `accounts` trong hai GET | Neon thêm `accounts[]` vào `deviceUsageList` và `myDeviceUsageList`, sinh lại `openapi.json`, rồi `pnpm test:gates` đỏ. Mọi mảng lồng trong GET phải có một mục trong registry: hoặc `bounded` có trần chứng minh được, hoặc `unbounded` kèm quyết định Owner. SPEC nói GET trả đủ, kể cả 40 tài khoản, nên không khai `bounded` được. Neon phải tự bịa quyết định Owner, tự đặt trần (cắt mất tài khoản IT cần thấy), hoặc dừng ở vùng hợp đồng API. PLAN không nhắc gate này. | `S:124`; `PB:193–202`; `test/gates/api-collection-contract.gate-spec.ts:30,389–390`; `docs/rules/api-contract.md` "Mảng lồng" (_không tự ghi danh_). Mẫu có sẵn: `test/support/api-collection-registry-nested-d2b.ts` | Hỏi Owner một câu: giữ danh sách đầy đủ, không trần. Khuyến nghị đồng ý, vì SPEC §3 đã chốt trả đủ. Rồi thêm vào T8: tệp registry và event theo mẫu `d2b`, hai khóa `deviceUsageList#accounts` và `myDeviceUsageList#accounts`, `unbounded`, mã `LD` mới (số lớn nhất tìm thấy là `LD-83`), `item` là một thư mục có thật trong `docs/workspace/items`, câu `ownerDecision` ghi sẵn. |
| RY-2 | Required | B | T7, `emailsOf` | Email công việc của Minh trên hồ sơ là `minh+hr@congty.vn`; cột DB đã chuẩn hóa là `minh@congty.vn`, vì chuẩn hóa hồ sơ bỏ `+tag`. Máy Lan dùng `minh@congty.vn`, email này không có trên quyền hay ánh xạ nào. `factsOf` tra theo cột DB nên ra `COLLEAGUE`, tính cho Minh; GET và sự kiện nói Minh có dùng, Lan không. `emailsOf(Minh)` chỉ có `EmployeeRecord.workEmail` thô; chuẩn hóa bằng `normalizeAccountIdentifier` ra `minh+hr@…`, nên bằng chứng không thấy ngày đó. Không ai được tính, và seat của Minh có thể bị đề nghị thu hồi oan, trái `D25-11`. | `PB:188`; `src/core/email.ts:17–29` (bỏ `+tag`); `employee.repo.ts:68,133,470`; `organization.types.ts:66–80` (`EmployeeRecord` không có `normalizedWorkEmail`); `account-identifier.policy.ts` `normalizeAccountIdentifier` (không bỏ `+tag`) | T7: email công việc trong `emailsOf` chuẩn hóa bằng `normalizeEmail` của `src/core/email.ts`, đúng hàm sinh cột DB. Email tài khoản vẫn dùng `normalizeAccountIdentifier`. Thêm hồ sơ có `+tag` vào ca VD-5h ở `usage-account-ownership`. |
| RY-3 | Required | B | T8, câu "dời giao dịch `RepeatableRead` ra service" | `TransactionRunner.run` chỉ chạy Read Committed và không nhận mức cô lập. Gate cấm `PrismaService` ngoài tệp `.repo.ts`. Làm đúng chữ thì hoặc gate đỏ, hoặc dùng `runner.run` và mất ảnh chụp chung. Khi đó một lô ghi xen giữa có thể làm dòng ngày, tổng số trang và danh sách tài khoản lệch nhau. Không VD nào bắt lỗi này. | `PB:200`; `transaction-runner.ts:110,119`; `architecture-boundaries.gate-spec.ts:753`; `ai-usage.repo.ts:133`; `docs/rules/api-contract.md` mục 4 (đếm và trang cùng ảnh chụp) | Đổi câu thành: `AiUsageRepo` thêm hàm mở giao dịch `RepeatableRead` và nhận hàm `work(tx)`; service gọi `page`, dòng tài khoản, `registrationHolders`, `factsOf` bên trong với `tx` đó. |
| RY-4 | Required | T | U3, U4: "email không đạt dạng ở SPEC §3 thì gửi `null`" | SPEC chỉ ghi _đúng dạng email_, mà Tool và máy chủ có khuôn khác nhau. `rd/lan@congty.vn`, `lan&minh@gmail.com`, `a..b@gmail.com` qua được khuôn của sổ Claude và khuôn Codex đang có, nhưng `z.email()` của BE từ chối. Tool gửi email đó thì cả request bị 422, lượt dừng, lần nào cũng vậy; người đó mất số liệu của mọi công cụ. VD-32c(b) chỉ thử email 255 ký tự nên vẫn xanh. | `S:125,214`; `PT:91`; Tool `claude_usage.py:21–23`, `codex_account_snapshots.py:23`. Tôi chạy thử `z.email()` (zod của BE) với ba email trên: đều `false`, còn hai khuôn Tool đều `true` | SPEC §3 ghi rõ dạng email là `pattern` và `maxLength` của trường `accounts[].email` trong `openapi.json` cuối làn B. U3 dùng đúng mẫu đó (`fullmatch`), không khớp thì `null`. Thêm `a..b@gmail.com` vào VD-32c(b). |

## 2. RX-1 → RX-25: cách sửa có đúng không

| Mã | Kết quả |
|---|---|
| RX-1 | Đúng. Hàm ghi bọc `guarded_write` với vé của lượt; `check_cached` thêm phép so cờ. Mã hiện tại chỉ so `epoch` và ghi danh (`collection_policy.py`, `check_cached`), nên phần thêm là cần. |
| RX-2 | Đúng. Khoảng phân biệt theo cả hai mã; VD-33k tính ra đúng. |
| RX-3 | Đúng, xem mục 4. |
| RX-4 | Hết: `origin/dev` đã có 0.11 / 3.3 / 1.3. |
| RX-5 | Đúng: `D25-14` ở §9 khớp §3 và VD-37. |
| RX-6 | Chấp nhận được: cột không tham gia quyết thu hồi. |
| RX-7 | Đúng: `GhostSeatService.reassess` đang khóa kiểu tham số bằng `Required<Pick<…>>`; T10 đã có tệp này và ca `MONITOR → REVIEW`. |
| RX-8 | Đúng: `IdentityRepo` cắt lô 10.000. |
| RX-9, RX-10, RX-11, RX-12, RX-21 | Đúng: VD-5l, 5f, 6f, 12b, 7b tính tay khớp luật. |
| RX-13 | Đồng ý không thêm ca (`D25-21`). |
| RX-14 | Đúng: chỉ thấy một nơi ghi `TERMINATED`, và nó ghi `EMPLOYEE_LEFT` cùng giao dịch, `effectiveOn` là ngày làm việc cuối (`organization-history.api.ts:259–261`, `offboarding-left.service.ts`). |
| RX-15 | Đúng: tên miền `.example` không trùng hộp thư thật. |
| RX-16, RX-17, RX-18 | Đúng: VD-33j, 36c tính tay khớp. |
| RX-19, RX-20, RX-22, RX-23 | Đúng: từng vế MUT và VD đã có task nhận. |
| RX-24, RX-25 | Đúng: VD-40, 41 ghi _chờ Owner_; mã làn B chỉ merge khi `QĐ` mới đã ở `Docs`. |

Không thấy mâu thuẫn mới do các cách sửa này tạo ra.

## 3. Tính tay các VD

| VD | Tính theo chữ SPEC | Khớp |
|---|---|---|
| 5l | Dòng 2 đứng trước dòng 5: Lan là chủ ⟹ `OWN`, chỉ Lan | Có |
| 6f | Quyền cấp mới, chờ cấp: bắt đầu = `validFrom` 10/12 ≤ 11/12 ⟹ Minh là chủ, dòng 3. Xong 13/12 thì `usableOn` 13/12 ⟹ 11/12 không giữ seat | Có |
| 7b | Hai email khác nhau, cả hai thứ tự ⟹ `email_conflicted`, email `NULL`, `UNKNOWN`, tính cho E. S khác khóa chính nên không đổi | Có |
| 12b | Phạm vi IT lấy phòng hiện tại của người giữ (`usage-overview-scope.service.ts`, `getLastPlacement`) ⟹ IT Y thấy cả ngày cũ, IT X trang rỗng | Có |
| 19b | Chưa `TERMINATED` ⟹ bộ lọc loại, dù có dòng `EMPLOYEE_LEFT` 01/11 | Có |
| 19c | 20/11 + 30 = 20/12, mốc của ngày 20/12 là 20/11 ⟹ xóa. Không cần phòng ban ở bước nào | Có |
| 30b | Cờ lưu ở lần 5, `appliedSeq` thành 6 ⟹ cờ không hiệu lực. Vé cũ mang `true` bị từ chối `verification_stale`, vẫn `ACTIVE` ⟹ nhánh dựng lại chung, một lần | Có |
| 32c | (a) Bỏ R ⟹ chưa gắn 5 > 0 đã gửi ⟹ gửi lại; BE có 5 chưa gắn ⟹ `UNKNOWN`. (b) 255 ký tự ⟹ `null` ⟹ nhận | Có (xem RY-4) |
| 33 | Khoảng B bắt đầu 10:05 > 09:00, khoảng trước là A đọc cuối 10:00 ⟹ mốc 10:00. 09:30, 10:00 của A; 10:03, 10:10 chưa gắn | Có |
| 33b | Không có khoảng trước ⟹ mốc 09:00 ⟹ cả bốn lượt chưa gắn | Có |
| 33i | Cùng người, khác workspace là _khác_ ⟹ mốc 10:00. 09:30 gắn, 10:03 chưa gắn | Có |
| 33j | Mất lịch sử = 09:30. Phiên 09:15 < 09:30 ⟹ bỏ cả phiên; 09:30 và 09:45 không có khoảng khác A ⟹ của A | Có |
| 33k | Bỏ qua khoảng B thiếu workspace; C là khoảng khác đầu tiên, không còn khoảng trước ⟹ mốc 10:04 ⟹ 10:05 và 10:07 chưa gắn | Có |
| 36c | (a) `REJECTED` ⟹ `ref` vẫn chờ. (b) Thiếu số ⟹ coi như toàn bộ là chưa gắn, không thể lớn hơn ⟹ không gửi. (c) Y 6 vào nhóm 20, X ra; chưa gắn vẫn 5 ⟹ không gửi | Có |

## 4. Luật "một `ref` có hai email thì không gửi `ref` đó"

**Khớp, không cần sửa.** Kiểm theo ba phần:

- **Với phép gộp §4:** BE giữ dòng R cũ (ví dụ Gmail, 5 lượt) nhưng số chưa gắn lưu mức lớn nhất, nên ngày đó có phần `UNKNOWN` dương và Lan được giữ seat.
- **Với luật gửi lại:** nếu số chưa gắn đã gửi là 0 thì bỏ R luôn làm nó tăng, ngày được gửi lại. Nếu số đã gửi lớn hơn 0 mà lần này không tăng, ngày không gửi lại, nhưng BE đã có phần chưa gắn dương từ trước nên kết luận cho Lan vẫn đúng.
- **Với `pendingRefs`:** R không có trong `accounts` vừa dựng nên không kích hoạt gửi lại và không bị xóa khỏi danh sách chờ. Sau khi lần gửi lại được nhận, `sentUnattributed` bằng số mới nên không lặp. Ngày bị `REJECTED` thì chưa ghi, lượt sau thử lại; không vượt quá 14 ngày.

Một hệ quả để biết, **không nêu thành Required** vì cùng hướng với `D25-8`: luật xét trên cả lần dựng, không xét từng ngày. Người đổi email của cùng một tài khoản Claude thì mọi ngày của tài khoản đó trong cửa sổ 14 ngày thành không rõ và giữ seat, kể cả khi hai email đều là Gmail riêng. Đề nghị đang mở vì thế có thể bị đóng. BE đã lưu email theo từng ngày, nên nếu sau này muốn chặt hơn thì xét theo từng (công cụ, ngày).

## 5. Đi lần lượt T1 → T15 (làn B)

| Task | Kết quả |
|---|---|
| T1 | Làm được. Migration mới nhất là `20261231010900`. Khóa duy nhất ba cột của `ai_usage_days` đã có để làm đích khóa ngoại. Trigger bằng chứng chỉ canh cột `evidence`, không chặn cột mới. Bảng con dùng quyền DML mặc định, không cần thêm ngoại lệ. |
| T2 | Làm được. Tên hàm, tệp, lỗi và chỗ ghi audit khớp mã. |
| T3 | Làm được. `INTAKE_SQL` đúng là dùng chung cho hai đường; đường nhận lô đã đọc cờ sau khóa. |
| T4 | Làm được. `gateErrorOf` có nhánh mặc định đúng như PLAN cảnh báo; `aiUsageBatchCreate` nằm đúng ở `openapi-example-route-codes-devices.ts`. |
| T5 | Làm được. Công thức luôn cho kết quả từ 0 tới `responses`; tính lại VD-8b, 8c, 8e, 8g, 8h đều đúng. Constructor hiện có 7 tham số. |
| T6 | Làm được. Ràng buộc chống trùng dùng đúng định nghĩa _bắt đầu_ của §1 khoản 3. |
| T7 | Làm được, trừ RY-2. Theo danh sách import hiện có, hướng phụ thuộc không tạo vòng. |
| T8 | Vướng RY-1 và RY-3. |
| T9, T10, T11 | Làm được. `labels` là danh sách chữ tự do; `headEvidenceOf` không trả `labels` nên trưởng phòng chỉ thấy số ngày. |
| T12 | Làm được. `lockUsageEvidence` đã nhận danh sách cặp và tự xếp; khóa ngoài savepoint giữ nguyên. Ba cặp của mỗi lô ở VD-14c tính ra đúng. |
| T13 | Làm được. `purge()` đúng là `return` giữa vòng lặp như PLAN nói. |
| T14 | Làm được về cấu trúc bước. Con số 75 ngày chưa chạy; PLAN đã có đường ghi GAP. |
| T15 | Không thấy vướng. |

Ngoài RY-1 (hợp đồng API) và RY-2 (thu hồi seat), không thấy chỗ nào khác buộc coder tự chọn luật ở quyền xem email, thu hồi seat, migration, thứ tự khóa hay mã lỗi.

## 6. Kết luận

- **Làn máy chủ: giao được ngay sau khi sửa RY-1, RY-2, RY-3 trong PLAN B.** Cả ba là sửa chữ, không đổi luật nghiệp vụ và không đổi thứ tự task. T1 → T6 không phụ thuộc ba điểm này, nên Neon bắt đầu được trong lúc chờ Owner trả lời RY-1.
- **Làn Tool (giả sử T3 và làn B đã xong): giao được sau khi sửa RY-4** và sau khi điều phối so lại PLAN T với commit cuối của T3 (S §11 khoản 2). Thuật toán mốc đổi tài khoản, cổng cờ và gửi bổ sung không còn lỗi nào tôi tìm thấy.

## 7. Chưa kiểm

- Chưa chạy gì trên Postgres, Jest, HTTP, CI, seed hay Tool. Mọi nhận định test xanh hoặc đỏ là từ đọc mã. Thứ duy nhất đã chạy là một lệnh `node` thử `z.email()` với vài địa chỉ giả, dùng `node_modules` có sẵn trong thư mục BE chính.
- Làn T chỉ đọc phần chính của `be_uploader.py`, `collection_policy.py` và một phần `codex_account_snapshots.py`; `claude_usage.py` và `agy_invocation.py` chỉ xem qua tìm chuỗi. Chưa đọc `desktop_worker.py`, `report_html.py`, `be_batch.py`, luồng gỡ ghi danh.
- Chưa đối chiếu commit cuối T3 của 5A.
- Chưa tự kiểm câu trong VD-19c rằng luồng đổi người giữ nhận người chưa có phòng.
- Cảnh demo: chưa tính lại 75 ngày qua luật `CHATGPT_LEADERBOARD`, chưa kiểm `seed-rerun`.
- Chưa kiểm FE, `Docs`, `QĐ` mới, bản EXE, VD-40, VD-41.
