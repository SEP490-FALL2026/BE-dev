# OVERNIGHT-DECISIONS — làn SEED, đợt 8

Quy ước: mỗi mục `D-n` có câu hỏi, phương án, phương án đã chọn và lý do, file:line, cách hoàn tác. Mục đánh dấu **CHỜ OWNER DUYỆT**.

## D-1 — Email của NV-DES4 (CHỜ OWNER DUYỆT)

- **Câu hỏi:** SEED-TABLE §1 ghi NV-DES4 `(chưa kích hoạt)` không email; §7 ghi "giữ email v4 cho người còn tồn tại". Email nào dùng?
- **Phương án:** (a) `khoi.nguyen@` theo v4 (cùng người, cùng mã); (b) email mới `quoc.dang@` theo bản đầu của tôi (người khác).
- **Đã chọn:** (a). Lý do: SEED-TABLE §7 là quy tắc ghi thẩm quyền; SEED-TABLE §7 dòng NV-DES4 ghi "cùng mã, người khác" nhưng §1 mô tả NV-DES4 là người điều chuyển DES→FIN, không khớp người mới; giữ email v4 an toàn cho harness cũ.
- **Vị trí:** `src/cli/seed/fixture/shared-demo-v5/organization.ts` (dòng NV-DES4), `V4-V5-MAPPING.md`.
- **Hoàn tác:** đổi email một dòng trong `organization.ts` và mapping.

## D-2 — NV-CEO thuộc phòng FIN (CHỜ OWNER DUYỆT)

- **Câu hỏi:** v4 đặt NV-CEO ở BOD; SEED-TABLE §1 không có phòng BOD, phòng Người duyệt chi không nêu rõ.
- **Phương án:** (a) FIN (nơi SEED-TABLE §1 đặt "Người duyệt chi" trong bảng vai); (b) phòng ADMIN.
- **Đã chọn:** (a). Lý do: SEED-TABLE §1 chỉ có 4 phòng (ENG, DES, FIN, ITO); ADMIN chỉ là phòng của Super Admin.
- **Vị trí:** `organization.ts` dòng NV-CEO.
- **Hoàn tác:** đổi `department` của NV-CEO.

## D-3 — Lệch số người: fixture 18 người, SEED-TABLE 19 (CHỜ OWNER DUYỆT)

- **Câu hỏi:** SEED-TABLE §1 đếm 19 người gồm Super Admin; fixture không tự tạo Super Admin.
- **Đã chọn:** fixture 18 người + NV-SA do installation (đúng cách v4). Đếm 19 được kiểm ở S5.
- **Hoàn tác:** không cần.

## D-5 — Chưa đăng ký shared-demo-v5 vào DEMO_FIXTURES (tự chốt)

- **Câu hỏi:** S0a có nên đăng ký v5 vào registry `DEMO_FIXTURES` ngay?
- **Phương án:** (a) đăng ký ngay (fixture chưa đủ mọi trường `DemoFixture`, lệnh `--fixture shared-demo-v5` sẽ ghi dở dang); (b) chỉ đăng ký ở S5, khi đủ dữ liệu.
- **Đã chọn:** (b). Lý do: `DemoFixture` ~40 trường bắt buộc; đăng ký sớm có thể ghi dở dang lên DB người dùng. Spec `shared-demo-v5-registry.spec.ts` kiểm v4 còn và v5 chưa đăng ký.
- **Hoàn tác:** thêm một dòng `[SHARED_DEMO_V5.id]` vào `DEMO_FIXTURES` ở S5.

## D-6 — Khuôn fixture v5 lấy từ v4, không viết lại (tự chốt, 02/12)

- **Phát hiện:** `src/cli/seed/fixture/shared-demo-v4/` đã có 13 module (catalog, devices, requests, requests-extra, usage, usage-extra, finance,
  renewals, software-list, organization…) ghép trong `index.ts`. Phần lớn `steps/*.ts` nhận `fixture` làm tham số (generic); v4 chỉ hard-code trong spec
  (`import { SHARED_DEMO_V4 as fixture }`).
- **Phương án:** (a) viết v5 từ con số trống; (b) lấy cấu trúc v4 làm khuôn, đổi dữ liệu theo SEED-TABLE, giữ tên module và cách ghép.
- **Đã chọn:** (b). Giữ v4 nguyên; v5 là thư mục song song `shared-demo-v5/`.
- **Hoàn tác:** xóa `shared-demo-v5/` và các spec `shared-demo-v5-*.spec.ts`.

## D-7 — Giao song song A/B/C/D cho subagent: chưa làm trong phiên này (tự chốt)

- **Lý do:** brief yêu cầu mỗi agent viết dữ liệu có ràng buộc chéo (người, gói, ghế, Request) theo SEED-TABLE, rồi dựng
  bộ kiểm trên máy (không seed thật, không CI trước khi push). Ghép 4 phần chưa chạy được vào `DemoFixture` (~40 trường) có nguy cơ sai số đếm §6 mà không ai thấy
  đến khi CI mốc 1. Làm tuần tự từng gói, mỗi gói kiểm bằng spec, an toàn hơn.
- **Hoàn tác:** không áp dụng; làm lại theo cụm A/B/C/D khi có phiên kế tiếp.

## D-8 — Nhóm chức năng của v5 truyền thẳng, không qua `groupOf` của v4 (tự chốt, 02/12)

- **Câu hỏi:** `groupOf` (catalog-kit v4) tra bảng cố định; ứng dụng v5 (Google Workspace, Adobe, Zoom…) không có trong bảng đó ⟹ ném lỗi.
- **Phương án:** (a) thêm ứng dụng v5 vào bảng v4 (sửa fixture cũ, vi phạm "v4 giữ nguyên"); (b) truyền tên nhóm chuẩn trực tiếp trong `catalog.ts` v5.
- **Đã chọn:** (b). Tên nhóm lấy từ `functional-group-standard.policy.ts` (7 nhóm chuẩn), không đổi installation.
- **Vị trí:** `src/cli/seed/fixture/shared-demo-v5/catalog.ts` (hàm `app`).
- **Hoàn tác:** không cần; v4 không đổi.

## D-9 — Giá và nhóm theo SEED-TABLE §2 (tự chốt)

- **Câu hỏi:** SEED-TABLE §2 có "Giữ sau seed" và "Mua" nhưng `DemoSubscription` không có `purchased`; số ghế nền do S1b.
- **Đã chọn:** S1a chỉ ghi giá (VND/tháng), `freeAfterBaseline` theo cột "Giữ" làm mức tham chiếu; ghế nền thật do `DemoSeat` của S1b. Nếu cột "Giữ" khác "Mua − Trống", chốt ở S1b.
- **Hoàn tác:** đổi số trong `catalog.ts`.

## D-10 — Đèn "RED" của FIN không đặt cố định (tự chốt, S1b)

- **Câu hỏi:** SEED-TABLE §3.9 ghi FIN `RED`, nhưng `DemoBudget.light` chỉ có `UNDER | GREEN | YELLOW`.
- **Đã chọn:** không đặt `light` cho FIN; đèn RED là kết quả tính từ số liệu (base 14tr nhỏ so với chi). Spec `shared-demo-v5-finance` kiểm đúng điều này.
- **Vị trí:** `shared-demo-v5/finance.ts` (budgets), `shared-demo-v5-finance.spec.ts`.
- **Hoàn tác:** thêm `light` cho FIN nếu đèn tính không ra RED ở S5.

## D-11 — Số tiền kỳ Y+1 để 0 (tự chốt, S1b)

- **Câu hỏi:** SEED-TABLE §3.9 không nêu số tiền của các đề xuất Y+1 (chỉ trạng thái).
- **Đã chọn:** `base: '0'` cho cả 4 đề xuất Y+1; số thật do Finance nhập khi chạy seed (không ảnh hưởng số đếm §6).
- **Hoàn tác:** đặt số trong `nextYear` ở `finance.ts`.

## D-12 — Dừng S2a ở spec đỏ, chưa viết `requests.ts` (tự chốt, 02/12)

- **Trạng thái:** `shared-demo-v5-requests.spec.ts` đã viết và đỏ đúng lý do (thiếu `shared-demo-v5/requests.ts`).
- **Lý do chưa viết dữ liệu:** 50 Request đơn lẻ + 3 nhóm + 3 phiếu + 2 nháp phụ thuộc ngữ nghĩa API (chuỗi trạng thái, quyền từng người,
  giới hạn tuần 10, kiểm ngân sách), không kiểm được bằng spec tĩnh. Viết tuyến tính mà không chạy được seed thật sẽ đoán trạng thái và
  dễ sai §3.1 (ví dụ `AWAITING_IT_CLOSE`, `CANCELLED` phụ thuộc job).
- **Phương án đã cân nhắc:** (a) viết hết 50 Request ngay (rủi ro cao); (b) viết trước các ca ít phụ thuộc (đối chiếu, nhóm) rồi kiểm (chọn cho phiên kế tiếp).
- **Đã chọn:** dừng ở spec đỏ; ghi rõ cho phiên sau. Không commit spec đỏ (CI không được thấy code đỏ).
- **Hoàn tác:** không áp dụng.

## D-4 — S4 dừng chờ A3S

- **Câu hỏi:** prompt yêu cầu S4 sau khi merge `origin/int/redesign-w8` có A3S; int chưa có.
- **Đã chọn:** dừng S4, làm các gói khác trước. Không merge `feat/w8-ai`.
- **Hoàn tác:** không áp dụng.

## D-13 — Đăng ký `shared-demo-v5` ngay, phần chưa viết là mảng rỗng (Owner duyệt vòng seed thật 02/12; đảo D-5)

- **Câu hỏi:** đăng ký v5 vào `DEMO_FIXTURES` ở S5 (D-5) hay ngay bây giờ để chạy seed thật sau mỗi gói?
- **Đã chọn:** đăng ký ngay; `seed-steps.ts` bỏ các bước chỉ chạy được với dữ liệu v4 (`V4_ONLY_STEPS`) cho v5, mỗi gói lấy tên bước của mình ra khỏi tập này.
  `seed-rerun.integration-spec.ts` vẫn khóa v4 tới S5. `marker: 'W8'` ⟹ thẻ Request `[W8-Rnn]`.
- **Hoàn tác:** bỏ dòng v5 khỏi `DEMO_FIXTURES`.

## D-14 — Ngân sách ITO (không trưởng phòng) dựng từ baseline qua API, nguồn `BASELINE_NO_PROPOSAL` (tự chốt)

- **Câu hỏi:** SEED-TABLE §3.9 cần phiên bản `BASELINE_NO_HEAD` cho ITO; chỉ job hạn nộp (`cycle-deadline.service.ts`) ghi giá trị đó.
- **Phương án:** (a) chờ job (không có hôm nay); (b) `POST /budget-versions { source: 'BASELINE' }` sau khi khóa kỳ — sinh `BASELINE_NO_PROPOSAL`, cùng luồng và cùng cờ `noProposalSubmitted`.
- **Đã chọn:** (b), cho cả năm `Y` (APPROVED) và `Y+1` (SENT). **Cần Owner biết:** tên nguồn khác SEED-TABLE nhưng nghĩa nghiệp vụ như nhau.
- **Vị trí:** `steps/budget.steps.ts` (`baselineTurn`, `headlessResult`). **Hoàn tác:** bỏ ITO khỏi `budgets` và `nextYear`.

## D-15 — Đề xuất ngân sách `RETURNED` là bước riêng của Finance (tự chốt)

- SEED-TABLE §3.9 "Đề xuất RETURNED (Finance trả kèm lý do)" khác `VERSION_RETURNED` (Người duyệt chi trả phiên bản). Thêm stage `PROPOSAL_RETURNED`
  (`POST /budget-proposals/:id/return`); DES năm `Y+1`. Hoàn tác: đổi stage DES về `VERSION_RETURNED`.

## D-16 — Ghế nền tính từ cột Mua/Giữ/Trống (tự chốt, S1b ghế nền; sửa D-9)

- `freeAfterBaseline` = Mua − số dòng ghế nền; Giữ = ghế nền + Request cấp xong − hoàn trả hoàn tất (FIN2·Slack). Spec `shared-demo-v5-seats.spec.ts` kiểm bảng.
  Người giữ ghế nền chọn tránh trùng gói với Request cùng người (SEED-TABLE §3.1). Hoàn tác: sửa `seats.ts` và `catalog.ts`.

## D-17 — Cờ `--fixture` cho `seed-local.mjs` (tự chốt, thuộc S6a)

- Wrapper không nhận `--fixture`; thêm cờ chuyển nguyên id (chỉ `[a-z0-9-]`) cho `apply`, `check` bỏ qua. Test `seed-local.test.mjs` có ca mới.
