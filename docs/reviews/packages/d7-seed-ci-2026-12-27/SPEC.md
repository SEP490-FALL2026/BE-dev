# SPEC Đợt 7 — seed dùng được mọi năm, CI nhanh hơn

- **Bản:** 0.6 (30/12/2026), bản nháp: thêm dữ liệu hai năm trước (`D30-8`, mục A3), ghi câu trả lời Q4 → Q6. Bản 0.5 cùng ngày đối chiếu lại với `TONG-HOP-VIEC.md`, sổ nợ và mã `origin/int/d6` `8a47609b4`: bỏ việc Đợt 6 đã làm (#83, nguyên nhân G1, G2), thêm việc còn sót (mục 2a). Phần A (seed) làm trước buổi bảo vệ theo [PLAN-SEED.md](PLAN-SEED.md); phần B (CI) làm sau. Chưa EGM, chưa giao code. Bản 0.4 (28/12/2026) bỏ #92, #102, #107 (`D27-26`).
- **Quyết định:** `D27-9`, `D27-12`, `D27-13`, `D27-16`, `D27-17`, `D27-26`, `D30-5` → `D30-9` (`D30-8` thay `D27-16`). Nợ: #97, NEW-06, NEW-07, NEW-10, FB-14 (phần dữ liệu), FB-28 → FB-30, GAP-L-01, GAP-L-02, `D28-5` (tệp mô tả seed). #83 đã code ở Đợt 6, #84 chỉ theo dõi.
- **Mã đối chiếu của mục 1 và phần B:** `origin/int/d6-dev` `fa267af21` (có #141 bản đầu, G1, G2, #98; chưa có F, I, L). Số đo CI: lượt `52038610638` trên chính SHA này và `52058824938` trên `dev` `ca56ee0dc`; lượt thử tốc độ `52069171913`, chạy hai lần. Đo seed: nạp thật qua API và PostgreSQL 17, đồng hồ ứng dụng giả.

## 1. Vì sao làm

> **Đo lại 30/12, thắng các bảng dưới.** `dev`, `main` và máy chủ vẫn hỏng như bảng. Trên `int/d6-dev`, `int/d6`, lát L của Đợt 6 đã sửa G1 (`baseForFixedBudget`) và G2 (`monthlyDates` không còn kẹp về 01/01):
>
> - Nạp thật ở đồng hồ 02/01/2027, đổi giờ cả máy lẫn DB: mã 0, nạp lại mã 2 (CI `52258229773`). Còn bốn phép đo của `seed-rerun` đỏ, xem A8.
> - Tính trên mã seed cho mọi ngày của 2027 và 2028: không phòng nào có Request ra khác kết quả muốn. Đối chứng: đặt lại 90 triệu cho phòng Kỹ thuật thì ra đúng `R21`, `R44`, `R56`, `R57` của bảng dưới.
> - **Chưa đo:** nạp thật ở tháng 2 tới tháng 12.
> - G3 còn nguyên: ITO 88 triệu ở tháng 1, 789 triệu ở 15/02, 391 triệu ở 15/03, 25 triệu ở tháng 12.
>
> **Vì sao phải xong trước buổi bảo vệ:** dữ liệu nạp năm 2026 chỉ có ngân sách 2027 ở trạng thái chờ duyệt, nháp hoặc bị trả về. Sang 01/01, phòng chưa có ngân sách đã ban hành thì Request trả phí bị chặn, nên không diễn được `MF-1` nếu không nạp lại.

**Seed hỏng khi nạp ở mọi ngày đã thử của năm 2027, không chỉ tháng 1.** Nạp thật, 124 bước:

| Ngày nạp   | Xung đột | Bị chặn | Request không tới được trạng thái demo |
| ---------- | -------- | ------- | -------------------------------------- |
| 27/12/2026 | 0        | 0       | không                                  |
| 02/01/2027 | 6        | 4       | `R21`, `R44`, `R56`, `R57`             |
| 15/03/2027 | 2        | 4       | `R21`, `R57`                           |
| 30/06/2027 | 1        | 4       | `R21`                                  |

Bốn bước bị chặn là điều chỉnh gia hạn, thẻ phân tích AI, điều chỉnh ngân sách và đề nghị điều chỉnh, đều dùng để demo. Bước `demo.invoice-period-tasks` ra `partial` ở **cả bốn** ngày, kể cả 27/12/2026 (#102, Đợt 6 sửa; PLAN đo lại sau khi Đợt 6 vào `dev`).

| #   | Nguyên nhân                                                                                                            | Bằng chứng                                                                                                                                                                                                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1  | Ngân sách phòng Kỹ thuật viết cứng 90 triệu, dự phòng 7 %, tức 96,3 triệu (`finance.ts`)                               | Nhu cầu tính trên bộ dữ liệu: 27/12/2026 36,1 triệu; 01 đến 31/01 167,2; 15/03 147,2; 15/06 113,0; 15/09 76,5. Thử nới lên 250 triệu: ở hai ngày đã xem khi đang chạy, 02/01 (kèm sửa G2) và 30/06, seed qua hết các bước Request và vào bước thẻ phân tích AI, bước này đòi **mọi** Request đã xong. Chưa chạy trọn seed nên chưa biết các bước sau |
| G2  | Thuê bao trả tháng không được bắt đầu trước 01/01 của năm seed (`monthlyDates` ở `catalog.steps.ts`)                   | Đầu năm thiếu kỳ hóa đơn của cả GitHub và Jira, `demo.budget-lite-stock` cần 5 thuê bao có seat trống mà ra 0, `ghost.decisions` xung đột. Suy từ mã; **chưa kiểm được** bằng lượt chạy, PLAN phải thử                                                                                                                                               |
| G3  | Hệ số an toàn của ngân sách phòng có đèn xanh là `max(1,2; 12 / (1,1 × số tháng đã khép) + 0,1)` (`budget-targets.ts`) | Mới khép một tháng thì hệ số khoảng 11: ITO 623 triệu ở 15/02, 307 triệu ở 15/03, trong khi tháng 1 là 69 triệu. Seed không hỏng, nhưng số trông vô lý khi demo                                                                                                                                                                                      |

Đã hết: thực chi của phòng luôn bằng 0. Sau #98, seed ngày 27/12/2026 ra FIN 9.588.000 đ, DES 5.628.000 đ, ITO 10.568.333 đ.

**CI chậm.** Trên `int/d6-dev`, ba nhóm tích hợp mất 37, 44 và 31 phút; trên `dev` 32, 34 và 28 phút. Việc dài kế tiếp là `quality`, 12 đến 17 phút.

| Khoản (770 tệp tích hợp, 12.826 giây chạy trên `int/d6-dev`) | Giây  | Ghi chú                                     |
| ------------------------------------------------------------ | ----- | ------------------------------------------- |
| Năm suite nạp seed                                           | 1.916 | mỗi suite nạp trong hoàn cảnh riêng, xem B3 |
| 52 suite migration và nâng cấp cũ                            | 642   | khoảng 1 đến 2 phút cho mỗi nhóm            |
| 133 tệp chỉ có một, hai test (trừ seed)                      | 1.725 | trong đó 1.076 giây là khởi động            |

Ba điều tìm thấy khi đo: máy CI có **4 nhân** mà test chỉ dùng 2 luồng; nhóm chia theo tên tệp nên lệch 12 phút; CI không lưu bộ nhớ đệm biên dịch, nhưng khoản này chỉ khoảng 13 đến 17 giây mỗi luồng.

## 2. Phần A — seed

**A1. Nạp được mọi ngày, mọi năm.** Lượt đầu mã 0, lượt hai mã 2, không bước nào `partial`. Ngày viết cứng trong bộ dữ liệu chỉ còn là số ngày so với ngày seed.

**A2. Ngân sách phòng đèn xanh không nhảy vọt (G3).** Mức muốn của đèn `GREEN` là số lớn hơn trong hai số: dự báo cả năm × 1,2; tiền đã chi × 12 ÷ (1,1 × số tháng đã khép) × 1,1. Công thức cũ nhân cả dự báo với hệ số của nhịp chi, trong khi nhịp chi chỉ xét tiền **đã chi**. Tháng chưa khép tháng nào thì chỉ dùng số thứ nhất. Số thử: tháng 1 88 triệu, các tháng sau cao nhất 86 triệu, đèn xanh cả 365 ngày kể cả khi dự báo và tiền chi cùng lệch 10 %. ENG, HCN, DES, FIN giữ cách tính hiện có.

**A3. Có dữ liệu đủ hai năm trước (`D30-8`).** Nạp ngày 08/01/2027 thì năm 2025 và 2026 đều có ngân sách, thực chi từng tháng và hóa đơn. Mọi mốc tính theo năm của ngày nạp, gọi là Y.

| Phần                  | Luật                                                                                                                                                                                                                                                                                          |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ngày bắt đầu thuê bao | Microsoft 365, Google Workspace 01/01/(Y−2); GitHub, Jira 01/03/(Y−2); Figma 01/06/(Y−2); Canva 01/09/(Y−2); ChatGPT 01/02/(Y−1); Claude 01/05/(Y−1). Gói Canva năm giữ như nay                                                                                                               |
| Ngày giữ ghế          | Ngày muộn nhất trong ba ngày: vào làm, thuê bao bắt đầu, và số ngày ghi riêng cho ghế nếu có. Bỏ mặc định 130 ngày                                                                                                                                                                            |
| Số ghế đã mua         | **Tăng dần theo số người giữ**, đầu năm Y mới tới số hiện nay. Để nguyên số hiện nay từ đầu thì 63 % tiền năm 2025 và 59 % năm 2026 là ghế trống, không giải thích được; tăng dần thì còn 1 % và 4 %                                                                                          |
| Thực chi              | Tính bằng lượt tính seat-tháng thật cho mọi tháng đã khép của hai năm                                                                                                                                                                                                                         |
| Hóa đơn               | Mỗi thuê bao mỗi tháng một hóa đơn đã ký, đúng số ghế của tháng đó, đề ngày trong tháng; không mở phiếu lệch nào. Khoảng 146 hóa đơn                                                                                                                                                          |
| Ngân sách             | Mỗi phòng có thực chi trong năm có đúng một phiên bản đã đóng theo năm: số cơ sở bằng thực chi × 1,15 làm tròn lên triệu, dự phòng 10 %. Dự phòng kho bằng tiền ghế trống × 1,2 làm tròn lên triệu, ít nhất 1 triệu. Trần năm bằng tổng phân bổ cộng Dự phòng kho, × 1,15, làm tròn lên triệu |

- API từ chối ghi ngân sách cho năm đã kết thúc và ghi số ghế vào tháng đã khép; **giữ nguyên hai luật này**. Hai phần đó ghi bằng lớp chỉ nạp trong lệnh seed, như các lớp `LocalDemo…Api` đang có, có ghi audit `DEMO_DATASET.…`.
- **Không có** Request, hồ sơ nghỉ việc, điều chuyển hay khuyến nghị thu hồi của năm cũ. Hội đồng hỏi thì trả lời: công ty đưa số liệu cũ vào khi bắt đầu dùng hệ thống.
- Thêm lịch sử làm DES không tìm được ngân sách trong **cả tháng 12**: thêm các mức dự phòng 1,75, 1,5, 1,25, 1, 0,75, 0,5 % vào danh sách thử thì đủ 31 ngày. Tháng 1 tới 11 không đổi kết quả nào.
- Phần này tách nhánh riêng, làm sau các việc còn lại của phần A. Tới 05/01/2027 chưa đạt thì hỏi Owner có nạp bản chưa có lịch sử cho buổi bảo vệ không.

**A4. Ca mẫu.** #83 đã đủ năm ý và có test (`seed.integration-spec.ts`, hai ca `L #83`): không làm lại. Ca của luật Đợt 5, 6 đã có: ghế còn dùng bằng tài khoản cá nhân (`B14`). Chưa có: hai workspace cùng gói và cấp trễ qua năm; hai ca này **không dựng**, vì không nằm trong năm luồng demo và đã có test riêng ở Đợt 6.

**A5. Một bảng dữ liệu demo duy nhất.** `DEMO-DATA-MAP.md` là nguồn: ca demo, người đăng nhập, bản ghi, trạng thái. Test đọc bảng này để kiểm: mỗi dòng Request ghi `(người · gói)` và trạng thái, test so cả người, gói và trạng thái với DB. Hôm nay test chỉ so trạng thái nên bảng ghi sai gói mà vẫn xanh. Sửa các chỗ sai đã thấy: `R21` là Claude Team (Premium), không phải ChatGPT Business; `R25` là Google AI Pro, không phải ChatGPT Plus; năm Y có 5 phiên bản đã duyệt, không phải 4; bảng ngân sách trong README thay số cứng bằng cách tính.

**A6. Hộp thư thật.** Đặt `SEED_DEMO_*_EMAIL` không làm seed hỏng (#97). Mã đã sửa ở Đợt 5 (`reportEmailOf`) nhưng mới có unit: thêm lượt nạp thật với bốn hộp thư.

**A7. Số khớp giữa các màn** (FB-19, FB-20, FB-30). Sau seed, một test đọc cùng một con số ở mọi màn hiện nó rồi so.

### 2a. Việc bản 0.4 bỏ sót

**A8. Bốn phép đo của `seed-rerun` đỏ ở đầu năm.**

| Phép đo                                                                | Vì sao đỏ ngày 02/01                                                                                 | Luật                                                                                            |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Số quyền hết hạn quá sớm, hai lượt (GAP-L-01)                          | `R39`, `R51`, `R54` mua ChatGPT Plus ba tháng, hết 01/04, sớm hơn 30/12. Seed đúng, phép đo đếm nhầm | Phép đo bỏ quyền `K1` cấp từ Request; dữ liệu nền vẫn phải kéo tới 30/12 hoặc D0 + 45 (`D30-6`) |
| Chênh thực chi không quá 5 %; dùng 85 tới 95 % Dự phòng kho (GAP-L-02) | Tháng 1 chưa khép tháng nào nên thực chi bằng 0                                                      | Từ tháng 2 giữ ngưỡng. Tháng 1: cả hai số **phải đúng bằng 0**, theo `D30-5`                    |

**A9. Màn số liệu dùng Claude không báo _Dữ liệu chưa đầy đủ_ (FB-14).** Trạng thái chỉ đủ khi **mọi** ngày trong khoảng có số liệu. Máy của `NV-ENG2` có số liệu từ D0 − 30 tới D0, nên khoảng mặc định 30 ngày xem **đúng ngày nạp** là đủ; xem ngày hôm sau thì thiếu một ngày. Seed có test khóa điều này; kịch bản demo ghi: nạp trong ngày demo, hoặc chọn khoảng kết thúc ở ngày nạp.

**A10. Người và tính năng để demo (FB-30).** Hội đồng đã chê hai lần vì chọn `Trần Quang Huy`, người không có phần mềm nào.

- `DEMO-DATA-MAP.md` có mục _Người để thao tác trực tiếp_: `MF-2` dùng `NV-DES1`, `MF-3` dùng `NV-ENG2`. Mỗi người giữ ít nhất hai phần mềm, còn một yêu cầu đang xử lý, không có hồ sơ nghỉ hay điều chuyển (`D30-7`). `NV-ITO2` ghi rõ là ca _không có quyền_, không dùng để diễn.
- Có dòng cho ba tính năng AI: thẻ phân tích của trưởng phòng, thẻ của Người duyệt chi, đọc hóa đơn của IT Admin. Mỗi dòng có người đăng nhập và bản ghi mở được ngay.
- _Không nhảy năm ở F1:_ kịch bản chỉ dùng kỳ năm hiện hành và kỳ năm kế, đúng hai kỳ seed dựng.

**#84, nightly bị hủy:** không có việc code. 20 lượt gần nhất tới 30/12 có 16 xanh, 2 đỏ, 1 hủy. Đóng khi `dev` có ba đêm liền xanh.

## 3. Phần B — CI, làm sau buổi bảo vệ

**B1. Giữ cái gì.** Không bỏ test duy nhất bắt một luật tiền, quyền, thu hồi, khóa DB, hợp đồng API, hay một ca trong bảng VD của mọi SPEC. Năm luồng chính và mọi ngoại lệ quan trọng phải còn test đi từ API tới DB.

**B2. Bỏ hoặc gộp một test chỉ khi** có bảng ghi test nào còn lại bắt cùng hành vi, và đột biến của hành vi đó vẫn đỏ ở test còn lại. Không có bằng chứng thì giữ.

**B3. Việc làm, theo thứ tự.** Hai việc đầu là đủ đạt mục tiêu và **không bỏ, không gộp test nào**.

| #   | Việc                                                                | Cách                                                                                                                | Số đo                                                                                                                                                                                        |
| --- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Chia nhóm theo thời gian                                            | Bộ xếp test của Jest đọc tệp thời gian đã lưu, xếp tệp dài trước vào nhóm nhẹ nhất. Tệp chưa có số thì lấy trung vị | Mẫu thử: 770 tệp, không sót, không trùng. Lập theo lượt này, chấm bằng lượt khác: năm nhóm ra 17,4 đến 18,2 phút                                                                             |
| 2   | 4 luồng thay vì 2                                                   | `--maxWorkers=4` ở `integration` và `http-contract`                                                                 | Cùng nhóm 154 tệp, 1.448 test, hai lượt đều xanh. CPU EPYC 7763: 2 luồng 17,8 phút, 3 luồng 14,3, 4 luồng 12,2. EPYC 9V74: 3 luồng 10,8, 4 luồng 9,6. HTTP: 6,5 và 8,6 phút xuống 4,4 và 4,6 |
| 3   | Gộp `seed-emergency-seat` vào một suite đang nạp seed cùng cấu hình | Giữ nguyên mọi phép kiểm của VD-26                                                                                  | bớt một lần nạp, 246 đến 303 giây                                                                                                                                                            |
| 4   | Lưu bộ nhớ đệm biên dịch của Jest                                   | `actions/cache`, khoảng 83 MB                                                                                       | 13 đến 17 giây mỗi luồng. Làm sau cùng; không thấy lợi thì bỏ                                                                                                                                |

**Ước tính sau việc 1 và 2:** bốn nhóm, mỗi nhóm 12 đến 15 phút test, cộng khoảng 2 phút cài đặt. Đây là **suy từ một phần năm bộ test**, PLAN phải đo trọn bộ.

**Không làm** (sửa bản 0.2): _nạp seed một lần dùng chung, bớt 1.000 giây_ là sai. Bốn suite còn lại cố ý nạp trên đường truyền chậm, ngày tháng 12, bị đứt giữa chừng, hoặc từ DB trống. _Gộp tệp nhỏ_ bớt nhiều nhất 1.076 giây chia cho 16 luồng, khoảng một phút, không đáng rủi ro.

**B4. Mục tiêu:** mỗi PR vào `dev` **luôn chạy trọn bộ** (`D27-17`), nên bỏ bước chọn module bị ảnh hưởng. Lượt đầy đủ dưới **25 phút**, tổng phút máy không tăng.

**B5. Điều kiện nhận.** Trọn bộ chạy **ba lượt liền** ở 4 luồng, không test nào chập chờn; test nào đỏ vì tranh tài nguyên thì tìm nguyên nhân, không tăng giờ chờ cho qua. Tổng số suite và số test trước, sau bằng nhau. Suite `_serial` và `*.timing-spec.ts` vẫn chạy một luồng. Giữ nguyên `permissions` và các cổng của `ci.yml`; `nightly.yml` dùng cùng cách chia. Tệp thời gian cập nhật bằng lệnh, từ báo cáo CI, không sửa tay.

**B6. Đồng hồ (làm cùng phần A).** Sau A1, năm suite seed và job `flows` về lại đồng hồ thật; mười suite nâng cấp ở lại job đồng hồ 2026 (`D27-8`). Nightly thêm một job nạp seed ở năm ngày của VD-7A1, đổi giờ cả máy lẫn DB bằng `.github/actions/test-clock`.

- **Bẫy đã gặp:** giả `Date` của ứng dụng mà để DB chạy giờ thật thì thẻ phân tích AI luôn bị coi là cũ (`isStale` so `assignedAt` của ứng dụng với `createdAt` của DB) và chạy lại không dứt, bước `ai.analysis-levels` không bao giờ xong. Vòng chờ 180 giây của bước này cũng đọc `Date`, nên đồng hồ giả **đứng yên** thì chờ mãi. Test seed ở ngày khác hôm nay phải đổi giờ của cả ứng dụng lẫn DB, và giờ phải **chạy**, không đứng. Không vô hiệu phép kiểm này trong test.

## 4. Phần C — kiểm thử cuối và Test Report

Không phải code sản phẩm, làm sau A và B:

- NEW-07: CI đầy đủ trên `main`, nạp lại VPS, chạy kịch bản demo theo từng tài khoản.
- FB-28, FB-29: đổi tên sheet theo tính năng, chạy thật ba vòng, có ngày và minh chứng.
- FB-30: kịch bản demo từng luồng, thử ít nhất hai lần.

## 5. Ví dụ

| Mã      | Cho                                                                                          | Khi                                                                                                                                                | Thì                                                                                                                                                                                                                       | Test                     |
| ------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| VD-7A1  | DB trống, ngày seed lần lượt 02/01, 31/01, 28/02, 30/06, 31/12                               | Nạp seed; nạp lại                                                                                                                                  | Mã 0 rồi mã 2; không `partial`, không xung đột                                                                                                                                                                            | integration, đồng hồ giả |
| VD-7A2  | Mọi ngày của năm 2027 và năm 2028 (năm nhuận)                                                | Tính ngân sách từng phòng                                                                                                                          | Request của phòng nào ra đúng kết quả bảng demo muốn: qua, dùng dự phòng, hay bị chặn                                                                                                                                     | unit                     |
| VD-7A2b | ITO, mọi ngày của 2027 và 2028; dự báo và tiền chi cùng nhân 0,9, 1, 1,1                     | Tính ngân sách                                                                                                                                     | Luôn `GREEN`; không ngày nào từ tháng 2 cao hơn ngân sách ngày 01/01. Mốc 2027: 02/01 88 triệu, 15/02 86, 15/03 85, 30/06 68, 31/12 25; khi đã có dữ liệu hai năm trước (A3) thì 30/06 80, 31/12 70, ba mốc đầu không đổi | unit                     |
| VD-7A2c | ITO không có Request, chỉ còn ba ghế của `NV-ITOH` (1.233.000 đ một tháng), hết hạn ở D0 + 1 | Tính ngân sách ngày 15/02 và 15/03/2027                                                                                                            | 15.000.000 đ, `GREEN` ở cả hai ngày                                                                                                                                                                                       | unit                     |
| VD-7A3  | Seed ngày 28/02/2027; seed ngày 02/01/2027                                                   | Đọc thực chi năm nay                                                                                                                               | 28/02: ít nhất hai phòng khác 0 ở tháng 1, tổng bằng tiền seat tính từ số ngày giữ. 02/01: bằng 0                                                                                                                         | integration, nightly     |
| VD-7H1  | Seed ngày 08/01/2027                                                                         | Cộng seat-tháng từng phòng theo năm                                                                                                                | 2025: ITO 26.959.081, FIN 13.132.000, ENG 13.368.047, DES 8.332.233, HCN 386.033. 2026: ITO 55.864.785, FIN 23.195.000, ENG 25.003.355, DES 22.151.000, HCN 9.643.097                                                     | unit, integration        |
| VD-7H2  | Như trên                                                                                     | Đọc tổng quan ngân sách năm 2025, 2026                                                                                                             | Mỗi năm đủ năm phòng có ngân sách, còn lại không âm; không dòng nào _chưa có ngân sách_; tiền ghế trống không quá 10 % tổng thực chi và không vượt Dự phòng kho                                                           | integration              |
| VD-7H3  | Như trên                                                                                     | Đếm hóa đơn và phiếu lệch của hai năm                                                                                                              | Mỗi thuê bao mỗi tháng từ ngày bắt đầu đúng một hóa đơn đã ký, trừ các kỳ cố ý để trống cho việc nộp hóa đơn; phiếu lệch mở của hai năm bằng 0; danh sách phiếu lệch của năm nay như trước                                | integration              |
| VD-7H4  | Như trên                                                                                     | Gọi API tạo kỳ ngân sách năm 2026; ghi thêm ghế vào tháng 11/2026                                                                                  | Vẫn bị từ chối như nay                                                                                                                                                                                                    | integration              |
| VD-7H5  | Seed xong, chạy lượt đóng năm và lượt tính seat-tháng của API                                | So số liệu trước, sau                                                                                                                              | Không đổi dòng nào của hai năm cũ                                                                                                                                                                                         | integration              |
| VD-7H6  | DES, mọi ngày của tháng 12/2027 và 12/2028, có lịch sử                                       | Tính ngân sách                                                                                                                                     | Ngày nào cũng có ngân sách và mọi Request ra đúng kết quả muốn                                                                                                                                                            | unit                     |
| VD-7H7  | Seed ngày 08/01/2027                                                                         | Số ghế theo sổ của Microsoft 365 ở 31/01/2025 và hôm nay                                                                                           | Bằng số người giữ lúc đó; 12                                                                                                                                                                                              | integration              |
| VD-7A4  | `NV-FIN1` dùng hộp thư thật                                                                  | Nạp seed                                                                                                                                           | Mã 0; không thêm hồ sơ `UNMATCHED_IDENTITY` nào                                                                                                                                                                           | integration              |
| VD-7A5  | Seed xong                                                                                    | Đọc bảng dữ liệu demo                                                                                                                              | Mọi dòng Request có đúng người, gói và trạng thái                                                                                                                                                                         | integration              |
| VD-7A5b | Đổi gói ghi ở dòng `R21` của bảng thành ChatGPT Business                                     | So bảng với DB                                                                                                                                     | Báo lệch, nêu `R21`                                                                                                                                                                                                       | unit của hàm đọc bảng    |
| VD-7A6  | Seed xong, xem trước điều chuyển `NV-ENG2` hiệu lực D0                                       | Đếm Request trả phí đang chờ cấp hoặc đang cấp ở xem trước (`waitingGrant` + `granting`), ở hàng việc cấp quyền của IT và ở hồ sơ thành viên phòng | Xem trước và hàng việc IT cùng số; tổng Request mở ở xem trước bằng `openRequestCount` của hồ sơ thành viên (FB-19)                                                                                                       | integration              |
| VD-7A6b | Như trên, rồi ghi điều chuyển thật và chạy lượt có hiệu lực                                  | So `moneyBack` của xem trước với của chi tiết điều chuyển                                                                                          | Ba dòng (Request bị hủy, tháng chưa dùng, tổng) bằng nhau từng đồng, tổng lớn hơn 0 (FB-20)                                                                                                                               | integration              |
| VD-7A8  | Nạp ngày 02/01/2027                                                                          | Chạy trọn `seed-rerun`                                                                                                                             | Xanh; thực chi công ty và Dự phòng kho đã dùng của năm nay bằng 0                                                                                                                                                         | integration, nightly     |
| VD-7A9  | `NV-ENG2`, Claude Code, khoảng D0 − 29 → D0; rồi D0 − 29 → D0 + 1 xem vào D0 + 1             | Đọc số liệu dùng của một người                                                                                                                     | `HAS_DATA`; `PARTIAL`                                                                                                                                                                                                     | integration              |
| VD-7A10 | Seed xong                                                                                    | Đọc quyền, hồ sơ nghỉ, điều chuyển của `NV-DES1`, `NV-ENG2`                                                                                        | Mỗi người ít nhất hai quyền đang dùng ở hai ứng dụng, không hồ sơ nào đang mở                                                                                                                                             | integration              |
| VD-7A11 | Seed xong                                                                                    | Trưởng phòng ENG mở thẻ của `R06`; Người duyệt chi mở thẻ của `R22`; IT Admin mở lượt đọc hóa đơn trong bảng demo                                  | Cả ba có kết quả, không thẻ nào còn tạm thời                                                                                                                                                                              | integration              |
| VD-7B1  | Danh sách test trước và sau                                                                  | So                                                                                                                                                 | Mỗi test bị bỏ có dòng chỉ test thay thế; mọi đột biến đã có vẫn đỏ                                                                                                                                                       | script                   |
| VD-7B2  | Ba lượt CI đầy đủ liền nhau                                                                  | Đo                                                                                                                                                 | Mỗi lượt dưới 25 phút, xanh; số suite chạy bằng số suite có trong repo                                                                                                                                                    | CI                       |
| VD-7B3  | Thêm một tệp test mới chưa có số đo; xóa một tệp có số đo                                    | Chia nhóm                                                                                                                                          | Tệp mới chạy đúng một lần; không nhóm nào lỗi vì tệp đã xóa                                                                                                                                                               | unit                     |

### Đột biến phải bị bắt

| Mã      | Sửa mã seed                                        | Test đỏ                                                           |
| ------- | -------------------------------------------------- | ----------------------------------------------------------------- |
| MUT-7A1 | A2: nhân dự báo với hệ số nhịp chi như cũ          | VD-7A2b                                                           |
| MUT-7A2 | A2: bỏ số thứ hai (tiền đã chi)                    | VD-7A2c: ra 2.959.200 đ, `YELLOW`. VD-7A2b không bắt được, đã thử |
| MUT-7A3 | `baseForFixedBudget` trả về số trong bộ dữ liệu    | VD-7A2                                                            |
| MUT-7A4 | `monthlyDates` kẹp ngày bắt đầu về 01/01           | VD-7A1 ngày 02/01                                                 |
| MUT-7A5 | `reportEmailOf` luôn trả email của bộ dữ liệu      | VD-7A4 hoặc unit `Debt 97`                                        |
| MUT-7H1 | Số ghế đầu kỳ lấy số hiện nay                      | VD-7H7, VD-7H2                                                    |
| MUT-7H2 | Bỏ ngân sách của một phòng năm cũ                  | VD-7H2                                                            |
| MUT-7H3 | Bỏ sáu mức dự phòng nhỏ                            | VD-7H6                                                            |
| MUT-7A6 | Bớt một ngày ở lượt số liệu cuối của máy `NV-ENG2` | VD-7A9                                                            |

## 6. Câu mở cho Owner

| #                       | Câu hỏi                                                                                       | Phương án                                                                                                                | Đề xuất                                                                                                           |
| ----------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Q3                      | Suite kiểm migration cũ                                                                       | (a) Giữ ở mỗi PR. (b) Chỉ chạy khi `prisma/` đổi, vào `main`, hằng tuần. (c) Bỏ hẳn các suite của migration đã phát hành | **(a)**, khớp `D27-17`: chỉ tốn 1 đến 2 phút mỗi nhóm, nay không còn lý do bỏ                                     |
| Q4, đã chốt (a) `D30-6` | GAP-L-01: ba quyền ChatGPT Plus mua ba tháng hết hạn 01/04                                    | (a) Phép đo bỏ quyền `K1` cấp từ Request, giữ dữ liệu. (b) Kéo ba quyền tới cuối năm                                     | **(a)**: mua ba tháng là ca thật cần có để diễn hết hạn                                                           |
| Q5, đã chốt (a) `D30-5` | GAP-L-02: nạp trong tháng 1 thì thực chi và kho đã dùng bằng 0, không diễn được _kho sắp hết_ | (a) Chấp nhận, kịch bản tháng 1 bỏ đoạn đó. (b) Dựng thêm khoản chi để có số                                             | **(a)**: đúng luật và khớp `D27-16`; (b) tạo số không có nguồn gốc, đúng điều hội đồng đã hỏi                     |
| Q6, đã chốt (a) `D30-7` | Ai để diễn nghỉ việc và điều chuyển                                                           | (a) `NV-DES1` và `NV-ENG2`, không thêm dữ liệu. (b) Thêm hai người mới, mỗi người ba phần mềm                            | **(a)**: đã đủ hai phần mềm và một yêu cầu đang xử lý; (b) làm đổi ngân sách và mọi số đếm ngay trước buổi bảo vệ |

## 7. Ngoài phạm vi

Đổi luật nghiệp vụ; sửa API sản phẩm; test của FE và Mobile; nâng cấp công cụ test.
