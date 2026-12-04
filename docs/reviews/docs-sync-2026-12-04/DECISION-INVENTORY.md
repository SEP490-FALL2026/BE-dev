# Kiểm kê quyết định sau `QĐ-120` (25/11 → 04/12/2026) — đầu vào lượt đồng bộ tài liệu QĐ-121+

> **Skill đã đọc và dùng:** `docs-sync-check` (Docs `.claude/skills/docs-sync-check/SKILL.md`, quy trình cho tài liệu, theo bảng chọn skill của
> `D:/FPT/FALL2026/CLAUDE.md`) để biết chuỗi QĐ → BRD → … → ERD. `agent-skills:documentation-and-adrs` dùng để giữ quy ước mã đang có của sổ QĐ
> (không mở hệ mã thứ hai). `superpowers:verification-before-completion` dùng để chỉ ghi trạng thái code đã kiểm bằng `git grep`/`git log` trên
> `origin/dev` = `a5f4da87f` (04/12 19:30). Agent `docs-auditor` **không** chạy; một agent Explore chỉ đọc kiểm kê Docs/Prisma (kết quả ở
> `DOCS-SYNC-PLAN.md`).
>
> **Phạm vi:** chỉ đọc. Lượt này không sửa repo Docs và không commit/push. Mọi quyết định dưới đây là quyết định của **Owner**. Không có xác nhận
> GVHD/hội đồng.
>
> **Viết tắt nguồn:**
> - `R/` = BE `docs/reviews/`
> - `DX` = Docs `Research-AI/redesign-2026-11-21/DECISIONS.md`
> - `C25`…`C04b` = `R/coordinator-2026-11-25` … `R/coordinator-2026-12-04b`, kèm tên file: `H` = `HANDOFF-CHAT.md`, `D` = `DECISIONS.md`
> - `S` = sổ `Docs/Decisions/project-decisions.md`. Số dòng của `S` là số dòng của mã cũ trong sổ hiện tại.
>
> **Trạng thái code:**
> - **Đã code** kèm số PR đã squash vào `dev`.
> - **Lane** = đang code trên nhánh `feat/invoice-period-*` hoặc gói tool-vendor TV-A…TV-S, chưa merge.
> - **Sau demo** = Owner đã chốt nhưng để sau 07/12.
> - **Bỏ** = Owner bỏ khỏi phạm vi. Code cũ, nếu có, gỡ ở Prompt 4+6.
> - **Không code** = luật chỉ ghi tài liệu, hoặc hành vi đã có sẵn.

## 0. Cách tôi gom và luật thắng

- **Nguồn đã đọc đủ:**
  - HANDOFF và DECISIONS của `C25`, `C27`, `C28`, `C29`, `C30`, `C01`, `C02`, `C03`, `C03b`, `C03c`, `C03d`, `C04`, `C04b`.
  - `C04b/SBF-REMAINING-v2.md`.
  - `DX` các mục từ dòng 348 tới hết.
  - `DOCS-CHANGES.md` của `budget-lite`, `budget-review-v2`, `plan-switch`.
  - Các tệp `OPEN-QUESTIONS`/`OWNER-ANSWERS`/`QUESTIONS` của đợt 4, Redis, đợt 5 AI, đợt 6, đợt 8, `invoice-one-touch`, `it-evidence-file`, `f1-boundary-month`.
  - `DELTA-W3-FINAL.md` §2.
  - Các mục về câu Owner trong `budget-audit/SPEC.md`.
  - `invoice-period/SPEC.md` §8–§10.
  - `tool-vendor/v2/SPEC-2.2.md` §1, §14.2, §15 và `ERRATA-2.3.md` E-0…E-6.
  - `no-tax-zero/CHANGES.md`.
  - `grant-sla-followup/OVERNIGHT-DECISIONS.md`.
  - `pre-demo-*`.
  - Docs `Requiments/REVIEW 2/review 2.txt`.
- **Nguồn chỉ đọc lướt** (lấy phần Owner chốt; khuyến nghị chưa chốt thì bỏ): Research-AI `device-transfer-2026-12-03/`, `budget-owner-model-2026-12-03/`,
  `budget-stock-contingency-2026-12-03/`, `vendors/k1-goi-ca-nhan-nam-2026-12-04.md`. Phần Owner chốt của các thư mục này đều đã chép vào `C03b/D`, `C03c/D`, `C04b/D`.
- **Luật thắng:** trong một tệp, mục sau thắng mục trước; tệp ngày sau thắng tệp ngày trước. Cột "Thay bản" ghi rõ bản bị thay.
- **Không ghi thành QĐ:**
  - Chi tiết thuần kỹ thuật không đổi nghiệp vụ: mã lỗi, migration, gate kiến trúc, worktree, CI, `NESTED_ARRAYS`, tên class, thứ tự khóa.
  - Dữ liệu seed demo: người nào, ngày nào.
  - Chi phí Modal.
  - Mục ở §1.17 ghi để biết, không phải luật.
- **Quy ước số của sổ** (`S`:5, `S`:8 và mục 5–7):
  - Mỗi lượt quyết định của Owner có **một số**. Mã con `a, b, c…` mỗi mã 1–4 câu.
  - Ngoặc cuối dòng ghi `(mã, ngày, Owner, chưa GVHD/mentor xác nhận; sửa/thay …)`.
  - Mã bị thay **toàn bộ** chuyển xuống mục 5. Mã bị sửa **một phần** thì sửa tại chỗ ở mục 3 và thêm mã mới vào ngoặc.
  - Mỗi số có một dòng ở bảng tra nhanh mục 2, với cột chủ đề T01…T16, và một "Ghi chú `QĐ-n`" ở mục 6. Mục 7 giữ **5 lượt gần nhất**.
  - Sổ lưu **CRLF** (`C25/H`:63).

## 1. Đề xuất đánh số chính thức

**15 số mới, `QĐ-121` → `QĐ-135`, tổng 147 mã con.** Mỗi số là một chủ đề.

Thứ tự số không theo ngày, vì hai số đã bị trích trong tài liệu BE và nên giữ nguyên để không gãy tham chiếu:
- `QĐ-121` = flow phụ / thu máy PC (`C04b/SBF-REMAINING-v2.md`:18, 39; `C03b/D`:45, 51).
- `QĐ-122a…e` = rà soát ngân sách v2 (`R/budget-review-v2-2026-12-03/DOCS-CHANGES.md`:5-11).

Ba bộ mã tạm khác **không** giữ (xem điểm mở M-1):
- `QĐ-121a…j` của bản nháp tool-vendor (`R/tool-vendor-2026-12-02/DECISIONS-VERIFIED.md`:280-293). Phần lớn đã bị thay khi bỏ Shadow IT và dời Tool sang sau demo.
- `QĐ-121a…g` của gói hóa đơn kỳ (`R/invoice-period-2026-12-04/SPEC.md`:346).
- "QĐ-121 đã có người dùng" (`R/plan-switch-2026-12-03/DOCS-CHANGES.md`:3).

| Số | Chủ đề (mã T) | Ngày | Số mã con |
| --- | --- | --- | --- |
| `QĐ-121` | Flow phụ giữ/bỏ, thu máy `PC` khi điều chuyển (T06/T07) | 03–04/12 | 10 |
| `QĐ-122` | Rà soát ngân sách v2: quý, *Chuyển*, đề nghị, OTP, ban hành (T08) | 03–04/12 | 9 |
| `QĐ-123` | Ngân sách gọn: dự phòng nhập số, trần 20 %, rà soát kho (T08) | 03/12 | 6 |
| `QĐ-124` | Luật tiền năm sau, tháng ranh giới, audit ngân sách (T08) | 25/11–03/12 | 11 |
| `QĐ-125` | Kho, thuê bao, lô sau đợt 3 (T04) | 25–28/11 | 15 |
| `QĐ-126` | Phiếu nhiều mục đợt 4, làm thay tạm, người giữ máy (T05) | 25/11–03/12 | 10 |
| `QĐ-127` | Đổi gói trong một ứng dụng (GH-4) (T05) | 03–04/12 | 9 |
| `QĐ-128` | Hóa đơn một chạm, Finance ký OTP, tỷ giá, thuế (T10) | 02–03/12 | 12 |
| `QĐ-129` | Tác vụ nộp hóa đơn từng kỳ, `K1` chỉ gói tháng, tiền K2/K1/K4 (T10) | 04/12 | 12 |
| `QĐ-130` | Bỏ Shadow IT, giữ kiểm soát tài khoản trong workspace công ty (T11) | 04/12 | 8 |
| `QĐ-131` | Usage `MF-5`, collector và văn bản minh bạch (T09/T14) | 02–04/12 | 11 |
| `QĐ-132` | Bằng chứng IT Admin bắt buộc tệp (T05/T06) | 28/11–03/12 | 6 |
| `QĐ-133` | AI phân tích Request và đọc hóa đơn (T13) | 29/11–04/12 | 14 |
| `QĐ-134` | Mở rộng mobile (T01) | 04/12 | 4 |
| `QĐ-135` | Thông báo, ngôn ngữ, `KPI-2`, lưu giữ kỹ thuật, tải chính sách (T12/T15) | 27/11–04/12 | 10 |

Mỗi bảng dưới có các cột:
- **Mã đề xuất.**
- **Luật:** một câu.
- **Ngày.**
- **Nguồn:** `file:dòng`.
- **Sửa/thay trong sổ:** mã cũ, kèm dòng sổ.
- **Code:** trạng thái code.

### 1.1 `QĐ-121` — Flow phụ chốt giữ/bỏ và thu máy `PC` khi điều chuyển

| Mã | Luật | Ngày | Nguồn | Sửa/thay trong sổ | Code |
| --- | --- | --- | --- | --- | --- |
| 121a | Điều chuyển phòng chỉ sinh **việc thu máy cho máy `PC`**; `LAP`/`OTH` đi theo người và chỉ được liệt kê trong thông báo. Việc thu sinh vào ngày điều chuyển có hiệu lực (hủy hoặc đổi ngày trước hiệu lực ⟹ không sinh, hoặc đổi hạn), giao **IT phụ trách phòng cũ**, hạn 1 ngày làm việc, quá hạn cảnh báo. Quyền gắn máy ở lại trên máy và về kho cùng máy. Kết quả *Đã nhận* / *Không thu được*, không chặn đóng điều chuyển. | 03/12, giữ 04/12 | `C03b/D`:44-51; `C04b/SBF-REMAINING-v2.md`:18; `C04b/D`:277 | **Sửa** `QĐ-115x` (`S`:569); ngoại lệ của `QĐ-118i` (`S`:226) | Sau demo (`device_return_tasks.offboarding_case_id` còn NOT NULL) |
| 121b | **Bỏ quyền theo vai cấp thẳng không qua Request** (`ROLE_RIGHT`): người giữ vai Super Admin / Người duyệt chi xin phần mềm qua Request như mọi người. | 04/12 | `C04b/SBF-REMAINING-v2.md`:15, 38; `C04b/D`:273 | **Thay toàn bộ** `QĐ-104g` (`S`:214), `QĐ-106f` (`S`:216), `QĐ-117a` (`S`:393). Xem lại `QĐ-108c` (`S`:217), `QĐ-127i` | Bỏ: luồng cấp chưa có; mã chặn `ROLE_RIGHT` ở đổi gói xem lại ở Prompt 4+6 |
| 121c | `SBF-10` **thu gọn**: nhân viên tải ngay tệp dữ liệu của mình (đồng bộ); yêu cầu sửa là phiếu cho Super Admin xử lý tay. Bỏ link có kiểm soát, bỏ định tuyến 4 điểm, bỏ việc đổi email giao IT. | 04/12 | `C04b/SBF-REMAINING-v2.md`:16; `C04b/D`:276 | **Sửa** `QĐ-116r` (`S`:889) và phần liên quan của `QĐ-114c` (`S`:219) | Sau demo (0 route) |
| 121d | **Bỏ** báo lỗi riêng cho phần mềm gắn máy; dùng phiếu báo lỗi SaaS hiện có và ghi mã máy trong mô tả. | 04/12 | `C04b/SBF-REMAINING-v2.md`:17 | **Sửa** `QĐ-116p` (`S`:383), phần `SBF-09` | Bỏ (không có code) |
| 121e | Hạn thu hồi thường 5 ngày làm việc kèm nhắc quá hạn **giữ** cho nguồn hết hạn / hoàn trả / điều chuyển. **Bỏ** trần giữ quyền 10 ngày làm việc khi Request tiếp tục đang chờ. | 04/12 | `C04b/SBF-REMAINING-v2.md`:19; `C04b/D`:274, 277 | **Sửa** `QĐ-116q` (`S`:703). Nguồn `MF-5` ở `QĐ-131f` | Sau demo (3 nguồn) |
| 121f | **Giữ** nhắc lời mời chưa nhận (nhắc sau 3 ngày; thu lại và đóng thất bại sau 14 ngày). | 04/12 | `C04b/SBF-REMAINING-v2.md`:20; `C04b/D`:277 | **Thay bản** `C03b/D`:17-18 (03/12 "bỏ nhắc/thu lời mời"). Giữ luật lời mời của `QĐ-94j` (`S`:807) | Sau demo (tham số có, chưa có job) |
| 121g | **Bỏ** cảnh báo SLA cấp 2 ngày làm việc; thời gian cấp vẫn đo bằng `KPI-2`. | 04/12 | `C04b/SBF-REMAINING-v2.md`:20; `C04b/D`:275 | **Sửa** `QĐ-94j` (`S`:807) | **Mâu thuẫn với code:** `GRANT_SLA_REMINDER` + `due_on` đã merge (#134, #137). Xem M-2 |
| 121h | **Bỏ** khoản chi phí phần mềm nội bộ do Finance ghi. Phần mềm nội bộ chỉ quản lý danh mục và quyền; thực chi chỉ gồm mua ngoài. | 03/12, giữ 04/12 | `C03b/D`:41-43; `C04b/SBF-REMAINING-v2.md`:21 | **Thay toàn bộ** `QĐ-49g` (`S`:721). Giữ `QĐ-49a` (`S`:147) | Bỏ (không có code) |
| 121i | **Bỏ** cột cờ *tài khoản máy* trong tệp nhập hiện trạng ghế. **Giữ** cờ tài khoản máy (`QĐ-110m`): IT bật tay từng ghế sau khi nhập, mỗi lần bật báo Super Admin. | 04/12 | `C04b/SBF-REMAINING-v2.md`:22; `C04b/D`:183-184 | **Thay toàn bộ** `QĐ-116z` (`S`:385). Bổ sung `QĐ-110m` (`S`:159) | Phần báo Super Admin: Lane TV-B |
| 121j | **Bỏ** bản tóm tắt hằng tháng gửi Người duyệt chi; Người duyệt chi xem dashboard, đèn ngân sách, biên bản quý. | 03/12, giữ 04/12 | `C03b/D`:40; `C04b/SBF-REMAINING-v2.md`:23 | **Sửa** `QĐ-99h` (`S`:808), BRD `FR-5.14` phần tóm tắt | Bỏ (chưa từng code) |

### 1.2 `QĐ-122` — Rà soát ngân sách v2

Bản đề xuất `QĐ-122a…e` lấy từ `R/budget-review-v2-2026-12-03/DOCS-CHANGES.md`:7-11. Tôi thêm f–i.

| Mã | Luật | Ngày | Nguồn | Sửa/thay | Code |
| --- | --- | --- | --- | --- | --- |
| 122a | Chỉ còn **rà soát quý** (tháng 3/6/9; tháng 12 thay bằng đóng năm 01/01). Bỏ chốt số tháng. Seat-tháng, đèn và ngưỡng 80/100 % vẫn tính liên tục. Đóng quý tính lại seat-tháng **cả 3 tháng**. Thông báo rà soát gửi Finance và trưởng phòng **theo quý**. | 03/12 | `C03c/D`:51-52; `C03d/D`:18 | **Sửa** `QĐ-111ae` (`S`:635), làm rõ `QĐ-116bc` (`S`:657). **Thay bản** `C03c/D`:14-15 ("hằng tháng báo Manager + Finance") | Đã code #158 |
| 122b | Điều chỉnh ngân sách trong năm **chỉ còn *Chuyển***, kể cả chuyển do đổi Cost Center. Bỏ *Bổ sung*, *Trả lại*, *Giảm Trần năm*. Tổng ngân sách không đổi. Finance thực hiện bằng mã email. **Người duyệt chi bỏ quyền duyệt điều chỉnh**, chỉ xem và nhận thông báo. | 03/12 | `C03c/D`:55-56; `DOCS-CHANGES`:8 | **Sửa** `QĐ-111ag` (`S`:637), `QĐ-114a` (`S`:646), `QĐ-97a` (`S`:608, bỏ *Giảm Trần năm*) | Đã code #158 |
| 122c | Trưởng phòng gửi **đề nghị *Chuyển*** (số + lý do) theo hai chiều: cho đi phần dư (`GIVE`) hoặc xin nhận (`ASK`, Finance chọn phòng nguồn). Đề nghị chỉ là đề nghị, Finance quyết. Phòng **chưa có** ngân sách hiện hành vẫn được gửi `ASK`. Bị chặn khi phiên bản đang làm. | 03/12 | `C03c/D`:53-54; `C03d/D`:21 | Mới | Đã code #158 |
| 122d | Finance ký bằng **mã một lần gửi qua email** khi ký biên bản quý, mỗi lần thực hiện *Chuyển* và khi ban hành phiên bản. Mỗi người, mỗi mục đích chỉ một mã còn hiệu lực. | 03/12 | `C03c/D`:56-57; `DOCS-CHANGES`:10, 39 | Mới. Thay chữ ký kiểu cũ của `QĐ-111ae` | Đã code #158 |
| 122e | `MF-4`: Người duyệt chi duyệt ⟹ phiên bản ở **chờ ban hành** ⟹ Finance ký OTP ban hành (một mã cho nhiều phiên bản) ⟹ thành hiện hành. `SoD-8` chỉ còn cho phiên bản. | 03/12 | `C03c/D`:57-58; `DOCS-CHANGES`:11 | **Sửa** `QĐ-111ad` (`S`:634), `QĐ-97c` (`S`:610) | Đã code #158 |
| 122f | Rà soát kho và việc kho cho IT giữ **hằng tháng**, không gắn kỳ quý. | 04/12 | `C03d/D`:19 | Làm rõ `QĐ-123e` | Đã code #152/#158 |
| 122g | Dự phòng kho dùng chung **giữ như code**: Finance nhập cùng Trần năm khi mở kỳ, sửa được (kèm lý do) tới hạn nộp, khóa sau đó. Không duyệt hay ký riêng cho số kho; ban hành OTP chỉ áp phiên bản phòng. | 04/12 | `C03d/D`:24-25 | Xác nhận `QĐ-111ag` phần kho | Không code |
| 122h | `MF-4` giữ nguyên ba điểm: (1) trưởng phòng không xem/phản hồi phiên bản Finance chốt trước khi duyệt; (2) Finance chỉ trả lại `BM-10` trước hạn nộp, sau khóa kỳ Finance tự chốt; (3) Người duyệt chi chỉ *Duyệt* / *Trả về sửa*. | 03/12 | `C03c/D`:40-41 | Xác nhận `QĐ-111ad`, `QĐ-104f` (`S`:288) | Không code |
| 122i | Giới hạn mã OTP: kiểm chờ 60 giây và 5 mã/giờ/việc **trước**, rồi mới trừ hạn mức 20 mã/giờ/tài khoản. | 04/12 | `R/budget-review-v2-2026-12-03/OVERNIGHT-DECISIONS.md`:63 | Mới (có thể để ở BRD §7, không cần mã) | Đã code |

### 1.3 `QĐ-123` — Ngân sách gọn

Nguồn chính: `R/budget-lite-2026-12-03/DOCS-CHANGES.md`:7-10.

| Mã | Luật | Ngày | Nguồn | Sửa/thay | Code |
| --- | --- | --- | --- | --- | --- |
| 123a | Dự phòng của phòng do Finance **nhập số tự do**: không nhập = 0, không bắt lý do. Bỏ mặc định 10 % và bỏ tham số dự phòng. | 03/12 | `C03c/D`:11; `DOCS-CHANGES`:7 | **Thay toàn bộ** `QĐ-100h` (`S`:616), `QĐ-100k` (`S`:617). Sửa chữ "mặc định 10 %" ở `QĐ-97c` (`S`:610), `QĐ-112d` (`S`:168), `POL-MF4` | Đã code #152. Chữ `POL-MF4` sửa ở #158 L4 |
| 123b | **Trần 20 % dự phòng mỗi Request:** khi cơ sở đã hết, phần Request (giá **chưa thuế**) phải lấy từ dự phòng mà vượt **20 % dự phòng ban đầu** của phòng (số Finance chốt) ⟹ **chặn** và báo. Request nhóm và phiếu nhiều mục **cộng cả Request**. | 03/12 | `C03b/D`:52-54; `C03c/D`:12-13 | **Sửa** `QĐ-97c`, `QĐ-97f` (`S`:612), `QĐ-82d` (`S`:583), `QĐ-117k` (`S`:509) | Đã code #152. Cách tính là mặc định của điều phối; Owner "chưa phản đối" (M-5) |
| 123c | Trần 20 % chỉ kiểm ở **lần kiểm đầu**: gửi, trình lô, Request tiếp tục, đổi gói. Các lần **kiểm lại** (duyệt, duyệt hàng loạt, xác nhận dự phòng) không kiểm lại trần nhưng vẫn kiểm vượt dự phòng và thiếu ngân sách. Lần kiểm đầu tuần tự hóa theo (Cost Center, năm). | 03/12 | `C03c/D`:35-37 | Làm rõ `QĐ-82l(12)` (`S`:431), `QĐ-97g` (`S`:613) | Đã code #152 |
| 123d | Request đã qua trần ở lần gửi thì không bị kiểm trần lại khi trình lại sau *Trả về*. Request từng bị chặn vì trần thì mỗi lần gửi/trình lại đều kiểm trần. | 03/12 | `C03c/D`:42-43 | Mới | Đã code #152 |
| 123e | **Rà soát kho** trong kỳ chốt: mỗi thuê bao/lô có số seat Trống, số ngày trống, chi phí, nhãn, điểm điều chỉnh kế, seat đến từ phòng nào. Tỷ lệ chi phí seat/khóa Trống **> 10 %** ⟹ tạo **việc cho IT phụ trách thuê bao** (cấp lại, hoặc giảm ở điểm điều chỉnh kế): có hạn, nhắc khi quá hạn, đóng khi IT ghi kết quả. Cảnh báo Finance giữ. Không chặn mua. | 03/12 | `C03c/D`:16-18, 32-34 | **Sửa** `QĐ-103k` (`S`:731), `QĐ-115l` (`S`:746). Xác nhận `QĐ-116bg` (`S`:506). **Thay bản** `C03c/D`:17 (điều kiện "> 30 ngày" bị bỏ) | Đã code #152 |
| 123f | Giữ flow cũ: thu hồi seat `K2` ⟹ giải phóng cam kết của phòng, seat Trống về kho, tháng thu hồi tính theo ngày. **Bỏ** gói "tiền seat" (phòng cũ chịu tới hết kỳ). | 03/12 | `C03c/D`:8-9 | Xác nhận `QĐ-104i` (`S`:736) | Không code |

### 1.4 `QĐ-124` — Luật tiền năm sau, tháng ranh giới, audit ngân sách

| Mã | Luật | Ngày | Nguồn | Sửa/thay | Code |
| --- | --- | --- | --- | --- | --- |
| 124a | Chi phí đang chạy không cam kết của `K2` tính cả **năm sau** (seat đang hiệu lực × giá tháng × số tháng lịch tới ngày cuối của seat), trừ vào *Còn lại* năm sau. Năm đã qua tính 0. *Dự kiến cuối năm* cộng khoản này. Khoản này bắt đầu từ tháng seat bắt đầu giữ. | 25–27/11 | `DX`:354, 366, 418 | Làm rõ `QĐ-116af` (`S`:652), `QĐ-117i` (`S`:658) | Đã code #97 |
| 124b | Số năm sau tính "cách 3": seat có Request dùng phần năm sau đã lưu lúc duyệt; seat không có Request tính tới ngày cuối. Ngày cuối, cho **mọi năm**, là `min(valid_until − 1, expected_end_date)`. Bảng năm sau, lượt 01/01 và màn Người duyệt chi dùng một số. | 02/12 | `C02/D`:129, 139 | Làm rõ `QĐ-104a` (`S`:451), `QĐ-116af`, `QĐ-117i` | Đã code #125 |
| 124c | **Tháng ranh giới** (Request tiếp tục): tính từ tháng kế tiếp **chỉ khi** số của Request cũ đã gồm tháng ranh giới; ngược lại tính từ ngày bắt đầu. Áp mọi năm. Không migrate dữ liệu. Request nằm trọn trong tháng ranh giới tính 0 đ. *Dùng lâu dài* tính 12 × giá. Lượt 01/01 của `K1` không có số năm sau đếm tháng cuốn theo ngày neo. | 03/12 | `R/f1-boundary-month-2026-12-03/OPEN-QUESTIONS.md`:8-16, 20-25; `C03/D`:49-51; `C03c/D`:44-45 | **Sửa** `QĐ-104a`, `QĐ-104k` (`S`:453). **Thay bản** `C02/D`:175-179 ("trước demo tính 2 lần") | Đã code #148 (phương án C) |
| 124d | Cấp `K2` vào năm **không có** cam kết của năm cấp ⟹ không ghi số *tránh được*. | 02/12 | `C02/D`:96 | Làm rõ `QĐ-116as` (`S`:821), `QĐ-120e` (`S`:764) | Đã code (#120). Điều phối chốt (M-12) |
| 124e | Hóa đơn: `issuedOn` ≤ hôm nay (ngày nghiệp vụ) và ≥ 01/01/2000; tháng kỳ dịch vụ trong ±12 tháng của tháng phát hành. Áp cả xem trước, nộp và nộp lại. | 02/12 | `R/budget-audit-2026-12-02/SPEC.md`:5, 36-50 | Mới (BRD `FR-5.8`) | Đã code #122 |
| 124f | Seat-tháng tháng 12 năm trước được bù ở mọi tháng. Năm cũ chỉ dọn khi tháng 12 đủ. | 02/12 | `budget-audit/SPEC.md`:84-90 | Làm rõ `QĐ-103r` (`S`:732) | Đã code #122 |
| 124g | Request còn chờ từ năm trước tính vào *đang chờ duyệt chi* của năm hiện tại, theo số của lần kiểm cuối. | 02/12 | `budget-audit/SPEC.md`:105-110 | Làm rõ `QĐ-82l(12)` | Đã code #122 |
| 124h | Giữ chặn đổi Cost Center khi còn cam kết. Phép kiểm Trần năm tính cả phiên bản *Trả về sửa*. | 02/12 | `budget-audit/SPEC.md`:176-177 | Xác nhận `QĐ-116ai` (`S`:653), `QĐ-111ag` | Không code |
| 124i | Request lưu **giá tháng lúc gửi** (Request nhóm `K2` cũng vậy); mọi chỗ giữ tiền đọc giá đã lưu. Kỳ thuê bao đã có dòng thì giá chỉ sửa qua dòng. | 25–27/11 | `DX`:367, 410, 419 | Làm rõ `QĐ-111j` (`S`:473) | Đã code #97 |
| 124j | Rà soát tính lại tháng đã chạy: tính lại số seat theo ngày; seat đã có dòng giữ giá đã ghi; seat mới lấy giá hiện hành. | 27/11 | `R/redesign-w3-2026-11-22/DELTA-W3-FINAL.md`:24; `C28/H`:27 | Làm rõ `QĐ-103r` | Đã code #97 |
| 124k | Baseline ngân sách tách hàng theo (thuê bao, gói), ở cả hàng phòng và hàng kho chưa phân bổ. | 27/11 | `DELTA-W3-FINAL.md`:27 | Mới | Đã code #97 |

### 1.5 `QĐ-125` — Kho, thuê bao, lô sau đợt 3

| Mã | Luật | Ngày | Nguồn | Sửa/thay | Code |
| --- | --- | --- | --- | --- | --- |
| 125a | Lô license mục đích `STOCK` mở cho gói gắn tài khoản (`ACCOUNT`); tiền vào license dư của kho. | 25/11 | `DX`:370 | Mới | Đã code #97 |
| 125b | Hợp đồng chỉ gắn thuê bao `K2`; hợp đồng của lô đi qua lô. | 25/11 | `DX`:373 | Làm rõ hợp đồng | Đã code #97 |
| 125c | Điều chuyển `K1` năm sau khi đã có hóa đơn: cam kết phòng cũ được trả lại phần chuyển đi. | 26/11 | `DX`:394 | Bổ sung `QĐ-120h`. Mất hiệu lực cho gói mới theo `QĐ-129b` | Đã code #97 |
| 125d | Mua seat kèm khi cấp: chống trùng theo (Request, người, dòng thuê bao). | 26/11 | `DX`:395 | Mới | Đã code #97 |
| 125e | Thuê bao *theo thành viên* không có điều chỉnh gia hạn. | 26/11 | `DX`:397 | Mới | Đã code #97 |
| 125f | Seat hãng buộc giữ để đạt mức tối thiểu là *Bị khóa*; không tính *Lỡ điểm điều chỉnh* / `KPI-4`. | 26/11 | `DX`:398 | Làm rõ `QĐ-116aq` (`S`:390) | Đã code #97 |
| 125g | Ghi giảm seat theo hãng trên gói cam kết 12 tháng không cho giảm giữa kỳ ⟹ vẫn ghi, đánh dấu ngoài quy trình. | 26/11 | `DX`:399 | Mới | Đã code #97 |
| 125h | Không lưu nháp thuê bao nhiều dòng. Một kỳ tối đa 20 dòng. | 26/11 | `DX`:400-401 | Mới | Đã code #97 |
| 125i | Nhập ghế nền dòng `K1` theo gói: ghi quyền cá nhân, dùng giá tham chiếu của gói, không đòi thuê bao. | 27/11 | `DX`:409 | Làm rõ `QĐ-115m` | Đã code #97 |
| 125j | Seat `K4` đã hoàn tất thu hồi được nhả về lô ngay trong ngày. | 27/11 | `DX`:420 | Mới | Đã code #97 |
| 125k | Không tạo lô `K4` cho ứng dụng đã ngừng. Gia hạn gói của ứng dụng đã ngừng bị từ chối. | 27/11 | `DELTA-W3-FINAL.md`:23, 28 | Làm rõ ngừng ứng dụng | Đã code #97/#99 |
| 125l | Mọi hóa đơn gắn thuê bao (kỳ, gia hạn, mua seat, chọn dòng) chỉ **IT phụ trách thuê bao** nộp. Lô `K4` không phải `REQUEST` chỉ IT phụ trách lô nộp. Hóa đơn Request `K1`/`K2` và lô `REQUEST` nộp theo phòng. Nộp lại = người phụ trách hiện tại; với Request là người đã nộp. | 28/11 | `C28/H`:36 | Làm rõ `QĐ-118d` (`S`:221) | Đã code #101 |
| 125m | Bàn giao IT hiện số workspace và lô license. | 27/11 | `DELTA-W3-FINAL.md`:25 | Bổ sung `QĐ-118f` | Đã code #97 |
| 125n | Giới hạn mô hình đã biết, ghi tài liệu, không code: hai thuê bao song song cùng gói thì tách gói *— năm* / *— tháng*; bậc giá không tuyến tính đi qua chênh lệch hóa đơn; không hỗ trợ kỳ 24 tháng. | 25/11 | `DX`:382, 385 | Ghi chú `QĐ-116ag` | Không code |
| 125o | Phí theo mức dùng / credit (Claude, Figma AI, Atlassian) **ngoài phạm vi**: công ty tắt trả theo mức dùng; nếu phát sinh, Finance ghi ngoài kho. | 25/11 | `DX`:384 | Mới (BRD §3.2) | Không code |

### 1.6 `QĐ-126` — Phiếu nhiều mục đợt 4, làm thay tạm, người giữ máy

| Mã | Luật | Ngày | Nguồn | Sửa/thay | Code |
| --- | --- | --- | --- | --- | --- |
| 126a | Phiếu nhiều mục có **1–6 mục** (một mục cũng hợp lệ), không có mã hiển thị. Mỗi mục một thông báo như hiện nay. | 25/11 | `R/redesign-w4-2026-11-25/OWNER-ANSWERS.md`:8, 10-11 | Làm rõ `QĐ-120` (phiếu 1–6) | Đã code #107 |
| 126b | Phiếu có hai gói tách theo cách trả của cùng sản phẩm thì **không chặn**. Chặn trùng trong phiếu **theo gói**. | 27/11 | `OWNER-ANSWERS.md`:20 | Làm rõ `QĐ-116az` (`S`:505) | Đã code #107 |
| 126c | Trưởng phòng rút được Request, kể cả **dòng** Request nhóm, ở hàng đợi trình. | 25/11, 29/11 | `OWNER-ANSWERS.md`:9; `C29/H`:30 | Làm rõ `QĐ-116b` | Đã code #107 |
| 126d | Mục phiếu chờ xác nhận dự phòng **không** trừ cho các mục đứng sau trong cùng phiếu. Nơi khác giữ `BR-MF1-06f`. Màn ngân sách có thể tạm âm. | 29/11 | `C29/H`:28 | Làm rõ `QĐ-117k`(1) | Đã code #107 |
| 126e | Request bị *Trả về* ở bước 1 thôi tính là "đang chờ duyệt chi". Xác nhận dự phòng từ chối Request còn lần *Trả về* chưa trả lời; Request đó phải trình lại qua lô kèm ghi chú. | 29/11 | `C29/H`:33-34 | Làm rõ `QĐ-117k`(2) | Đã code #107 |
| 126f | Khi Super Admin đã chỉ định người làm thay tạm, **cả IT phụ trách phòng lẫn người làm thay** đều làm được việc của phòng tới khi chỉ định hết hạn. | 02/12 | `C02/D`:79-80 | **Sửa** `QĐ-118e` (`S`:222) | Đã code |
| 126g | Đổi người giữ máy chỉ cần IT phụ trách **phòng của người đang giữ** (hoặc người làm thay tạm). Giao máy mới vẫn theo phòng người nhận. | 02/12 | `C02/D`:89-90 | Làm rõ chữ `QĐ-118i` (`S`:226) | Đã code #120 |
| 126h | Người duyệt chi **không** gửi Request (giữ luật cũ). | 03/12 | `C03b/D`:28-29 | Xác nhận `QĐ-103b` (`S`:443), `QĐ-93d` | Đã code |
| 126i | Mục tiêu trước demo: phạm vi 5 MF và các flow phụ đã chốt, 100 % happy case, ≥ 90 % exception case. Demo 07/12 chỉ để quyết có được ra hội đồng chính thức. | 03–04/12 | `C03b/D`:20-24; `C04b/D`:116-117 | Không phải luật: ghi ở ghi chú `QĐ-126` hoặc kế hoạch, không cần mã | — |
| 126j | Nhắc quá SLA cấp không gửi IT khi phần đang chờ là của nhân viên. Không bù `due_on` cho tác vụ cũ. | 03/12 | `C03b/D`:15-16; `R/grant-sla-followup-2026-12-03/OVERNIGHT-DECISIONS.md`:6-10 | Phụ thuộc M-2. Nếu `121g` giữ "bỏ" thì mã này bỏ | Đã code #137 |

### 1.7 `QĐ-127` — Đổi gói trong một ứng dụng

Nguồn chính: `R/plan-switch-2026-12-03/OPEN-QUESTIONS.md`:8-16 và `DOCS-CHANGES.md`:7-16.

| Mã | Luật | Ngày | Nguồn | Sửa/thay | Code |
| --- | --- | --- | --- | --- | --- |
| 127a | **GH-4:** tại một thời điểm, một người giữ tối đa **một gói trả phí `K1`/`K2`** của mỗi ứng dụng và không mở song song Request cho gói khác của cùng ứng dụng. Không có cờ ngoại lệ; ngoại lệ thật thì IT tách ứng dụng trong danh mục. | 03/12 | `OPEN-QUESTIONS`:8; `C03/D`:92 | **Sửa** `QĐ-103c` (`S`:444), thêm GH-4 | Đã code #160 |
| 127b | Request cá nhân đổi sang gói khác phải khai **"thay cho"** quyền đang giữ. Request nhóm không đổi gói: dòng của người đang giữ gói khác bị từ chối. | 03/12 | `OPEN-QUESTIONS`:11; `DOCS-CHANGES`:8 | **Thay phần F-16 của** `QĐ-90d` (`S`:329); giữ F-24 | Đã code #160 |
| 127c | Kiểm ngân sách theo **toàn bộ** chi phí gói mới; phần gói cũ tự trả về khi thu hồi xong. | 03/12 | `OPEN-QUESTIONS`:9 | Mới | Đã code #160 |
| 127d | Cấp gói mới xong ⟹ hệ thống tự mở (hoặc thêm lý do `PLAN_SWITCH` vào) tác vụ thu hồi quyền cũ, hạn **ngày cấp + 2 ngày làm việc**. Ghế đang có tác vụ thu hồi khác vẫn làm "thay cho" được. Đổi gói bị hủy trước khi cấp xong thì quyền cũ không bị đụng. | 03/12 | `OPEN-QUESTIONS`:10, 15; `DOCS-CHANGES`:11 | **Sửa** `QĐ-94c`(5) (`S`:330), `QĐ-115j` (`S`:373), `QĐ-116az`(1) | Đã code #160 |
| 127e | **Chưa** hỗ trợ đổi tại chỗ trên cùng thuê bao; báo lỗi rõ. | 03/12 | `OPEN-QUESTIONS`:13 | Ghi giới hạn ở `QĐ-115j` | Đã code #160 |
| 127f | Gói cũ `K1` đã trả trước thì trả song song tới hết kỳ; người duyệt thấy cảnh báo; hoàn tiền của hãng xử lý ngoài hệ thống. | 03/12 | `OPEN-QUESTIONS`:14 | Mới | Đã code #160 |
| 127g | Request tiếp tục gửi lại sau *Trả về* vẫn kiểm GH-4. Người giữ ≥ 2 gói từ dữ liệu cũ thì rút rồi gửi Request đổi gói. | 03/12 | `C03d/D`:10-13 | Mới | Không code (0 dòng) |
| 127h | Request đổi gói vẫn đếm GH-2; không đổi "thay cho" sau khi gửi; không ghi "tiết kiệm" vào KPI. Nhãn "đổi từ gói X" chỉ ở màn chi tiết; 4 danh sách để sau demo. | 03/12 | `OPEN-QUESTIONS`:20-24; `C03d/D`:14 | Mới | Đã code #160. 4 danh sách: sau demo |
| 127i | Quyền không có Request của người đang giữ vai Super Admin / Người duyệt chi không tính GH-4 và không bị thu hồi qua đổi gói. | 03/12 | `OPEN-QUESTIONS`:16 | Phụ thuộc `QĐ-121b` (bỏ cấp thẳng): chỉ còn áp cho dữ liệu cũ (M-3b) | Đã code #160 |

### 1.8 `QĐ-128` — Hóa đơn một chạm, Finance ký OTP, tỷ giá, thuế

Nguồn chính: `R/invoice-one-touch-2026-12-03/OPEN-QUESTIONS.md`:7-27 và `C03/D`:15-41.

| Mã | Luật | Ngày | Nguồn | Sửa/thay | Code |
| --- | --- | --- | --- | --- | --- |
| 128a | Thuế AI đọc được trên hóa đơn **luôn** ghi là *không khấu trừ* và tô kiểm, với **mọi** nhà cung cấp, không dùng hồ sơ thuế. Hệ quả chấp nhận: thực chi lớn hơn số đã duyệt đúng bằng thuế in. | 03/12 | `C03/D`:39; `OPEN-QUESTIONS`:7, 26 | **Thay bản** Q-1 lần 3 (`C03/D`:33). Sửa luật thuế `QĐ-112e`, hồ sơ thuế | Đã code #139 |
| 128b | Nhà cung cấp chưa có hồ sơ thuế ⟹ ước tính thuế **0** (nhãn `NO_PROFILE`), không còn hồ sơ mặc định T2. Kiểm ngân sách vẫn theo giá chưa thuế. | 03/12 | `R/no-tax-zero-2026-12-03/CHANGES.md`:1-5 | **Sửa** luật thuế ước tính (`QĐ-112e`) | Đã code #132 |
| 128c | Gói chưa có giá trả 0 kèm cờ `NO_PRICE`; phần mềm nội bộ trả 0 kèm cờ `NOT_APPLICABLE`. Không còn giá trị rỗng. | 03/12 | `C03/D`:35, 81-82 | Làm rõ `QĐ-82n` | Đã code #138 |
| 128d | Hóa đơn ngoại tệ **tự quy đổi** sang VND. Không ai nhập tỷ giá: job nền lấy **tỷ giá bán công khai Vietcombank** mỗi ngày; dùng tỷ giá gần nhất trong 7 ngày trước ngày hóa đơn; không có thì để trống cho IT nhập. Hóa đơn ghi tỷ giá, nguồn, ngày. | 03/12 | `C03/D`:24; `OPEN-QUESTIONS`:21 | **Thay bản** Q-2 lần 1 (`C03/D`:17, "Finance nhập bảng"). Sửa `QĐ-111*` "bỏ bảng tỷ giá" | Đã code #139 |
| 128e | Tham số phí thẻ ngoại tệ (0–5 %, Finance đặt, mặc định 0) được cộng vào số VND quy đổi; IT sửa được. | 03/12 | `C03/D`:29; `OPEN-QUESTIONS`:25 | Mới | Đã code #139 |
| 128f | Finance xác nhận hóa đơn bằng **mã OTP email ở mọi lần ký**. Biên nhận gửi người ký và người nộp. Câu cam kết có phiên bản (`PI-SIGN-1`). Hạn ký 5 ngày làm việc, không đếm ngày nộp, nhắc một lần. | 03/12 | `OPEN-QUESTIONS`:10-12, 14 | **Sửa** `QĐ-111u` (`S`:738), `QĐ-103l` (`S`:733) | Đã code #139 |
| 128g | Hóa đơn không in kỳ ⟹ lấy kỳ chưa có hóa đơn sớm nhất của đích; không có thì tháng của ngày hóa đơn; luôn tô kiểm. | 03/12 | `C03/D`:34; `OPEN-QUESTIONS`:15 | Mới | Đã code #139 |
| 128h | Hóa đơn nhiều dòng xử lý theo **dạng hóa đơn của từng nhà cung cấp** (9 dạng). Chưa lưu từng dòng. | 03/12 | `C03/D`:18; `OPEN-QUESTIONS`:9 | Làm rõ `QĐ-115ai` (`S`:852) | Đã code #139 |
| 128i | Thư thật qua SMTP. Chỉ gửi tới địa chỉ trong danh sách cho phép mỗi khi SMTP không phải máy cục bộ; thư tới miền dành riêng bị hủy. | 03/12 | `C03/D`:19, 26-28, 40 | Kỹ thuật/vận hành: ghi BRD §7, không cần mã | Đã code #139 |
| 128j | AI đọc hóa đơn: hóa đơn GTGT VN có cột "Đơn vị tính" có thể mất gợi ý dòng, IT chọn tay (chấp nhận cho demo). Guard cột tiền theo cặp trên dòng mô tả. Nhãn thuế chỉ chuẩn hóa dấu câu. | 03–04/12 | `C03d/D`:7-8, 44-47 | Giới hạn đã biết của `QĐ-115ai` | Đã code #151/#164. Phần còn lại sau demo |
| 128k | Hóa đơn ngoại tệ có thể gọi model 2 lần (giữ). Bản đọc chỉ lưu `{documentId, sha256, sizeBytes}`. Gửi lại sau khi đọc lỗi tạo bản đọc mới, tính vào hạn mức 20 lần/giờ. | 01/12 | `C01/H`:32 | Làm rõ `QĐ-115ai` | Đã code #120 |
| 128l | Phiếu đối chiếu hóa đơn (F5) của hóa đơn đã xác nhận đọc **bản chụp** lưu lúc xác nhận; hóa đơn cũ tính lại kèm nhãn. | 01/12 | `C01/H`:31 | Làm rõ `QĐ-116g` (`S`:855) | Đã code #120 |

### 1.9 `QĐ-129` — Tác vụ nộp hóa đơn từng kỳ, `K1` chỉ gói tháng, tiền K2/K1/K4

Nguồn chính: `C04b/D`:94-110, 123-145, 157-176 và `R/invoice-period-2026-12-04/SPEC.md`:346.

| Mã | Luật | Ngày | Nguồn | Sửa/thay | Code |
| --- | --- | --- | --- | --- | --- |
| 129a | **Tác vụ nộp hóa đơn mỗi kỳ:** mỗi kỳ thanh toán của thuê bao `K2` (tháng/quý/năm), mỗi tháng của `K1` (Request nhóm: một tác vụ mỗi Request mỗi tháng) và mỗi **lô `K4` mới** sinh một tác vụ cho IT. Tác vụ mở đúng ngày thanh toán hoặc ngày mua, hạn là **ngày làm việc thứ 5**. | 04/12 | `C04b/D`:33-35, 94-95, 124, 127, 176 | **Sửa** `QĐ-111x` (`S`:741, câu "gói tháng không có tác vụ"). **Thay toàn bộ** `QĐ-114am` (`S`:744) | Lane L1a/L1b |
| 129b | Người nhận tác vụ: IT phụ trách thuê bao hiện tại (đổi người thì tác vụ đi theo). `K1`: IT phụ trách phòng của người dùng. `K4` mua cho Request: IT đang làm cho phòng của Request. Không có người dùng được ⟹ tác vụ chờ và báo Super Admin. | 04/12 | `C04b/D`:97, 124, 170 | Áp `QĐ-118d`, `QĐ-118f` | Lane |
| 129c | Tác vụ đóng khi có hóa đơn **đã nộp** gắn đúng thuê bao và tháng thuộc kỳ. Thuê bao nhiều dòng đóng khi mọi dòng còn sống có hóa đơn. Hóa đơn mua thêm seat không đóng tác vụ. Hóa đơn bị trả lại ⟹ tác vụ mở lại, không báo lại. IT không đóng tay. Kỳ không còn phải trả (hủy ở điểm điều chỉnh) ⟹ không sinh kỳ sau. | 04/12 | `C04b/D`:96, 98, 102; `R/invoice-period-2026-12-04/SPEC.md`:346(a)(d) | Mới | Lane |
| 129d | Thông báo khi tác vụ mở và khi quá hạn. Thuê bao "hãng xuất hóa đơn sau": hạn và cờ = ngày thanh toán kỳ kế + 5 ngày làm việc; gói năm dùng 95 ngày của tham số có sẵn. Khi bật tính năng: tạo tác vụ, đã quá hạn, cho mọi kỳ đang bị cờ và mọi lô `K4` mua trong 12 tháng chưa có hóa đơn. Finance và Super Admin đọc mọi tác vụ. Dashboard IT có 2 ô. | 04/12 | `C04b/D`:99-101, 168, 173, 192-193 | Bổ sung `QĐ-115p` (`S`:747) | Lane |
| 129e | Hạn 5 ngày làm việc của hóa đơn là **hằng số**, không phải tham số. | 04/12 | `C04b/D`:108 | Gỡ mâu thuẫn `QĐ-111x` ↔ `QĐ-115an` (`S`:220) | Lane |
| 129f | **`K1` chỉ còn gói tháng**; muốn rẻ hơn thì chuyển `K2`. Mỗi Request `K1` 1–12 tháng, dùng tiếp qua Request tiếp tục. `K1` không có *Dùng lâu dài*. `K2`/`K5` giữ *Dùng lâu dài*. Quyền/Request `K1` năm cũ chạy tiếp như lịch sử; chỉ chặn khai gói `K1` năm mới. Danh mục ghi rõ JetBrains gói cá nhân không làm `K1`. | 04/12 | `C04b/D`:123, 143-145, 174, 194 | **Sửa** `QĐ-111i` (`S`:472). **Thay toàn bộ** `QĐ-116ad` (`S`:748), `QĐ-116al` (`S`:504), thành lịch sử | Lane L4 (code hiện `K1_TERM_LIMIT_MONTHS = 9`, `src/core/term-limit.ts:39`) |
| 129g | Hóa đơn lần mua thêm seat `K2` **chỉ IT phụ trách thuê bao** nộp và nhận nhắc. IT phụ trách phòng chỉ ghi lần mua và hoàn tất tác vụ cấp kèm tệp. | 04/12 | `C04b/D`:125 | Làm rõ `QĐ-125l` | Lane |
| 129h | **Chặn** hóa đơn cả kỳ thứ hai cho cùng thuê bao cùng tháng. Cờ "ngoài thời hạn" (không chặn) khi tháng không thuộc kỳ của bản ghi được chọn. | 04/12 | `C04b/D`:105-106 | Mới | Lane |
| 129i | Tiền: (1) số kỳ vọng của hóa đơn kỳ `K2` lấy số seat ở **ngày thanh toán**, mọi chu kỳ; (2) dòng đối chiếu "chênh thời điểm" để tổng các phòng + chưa phân bổ + dòng đối chiếu = tổng chi công ty; (3) giá dòng có **ngày hiệu lực**, seat Trống tháng cũ giữ giá cũ. Tính lại seat-tháng tháng cũ theo giá từng tháng: sau demo. | 04/12 | `C04b/D`:159-161, 171-172, 175 | Làm rõ `QĐ-103r`, `QĐ-115l`, `FR-5.1`(1) | Lane L2/L3. Q-3: sau demo |
| 129j | `SBF-11a` (lệch số lượng/đơn giá khi nộp hóa đơn) **giữ**, chuyển sang PP-3. Bỏ nhánh chuyển sang hồ sơ ngoài quy trình. | 04/12 | `C04b/D`:110 | Bổ sung `QĐ-34b` (`S`:718) | Code nhánh cũ giữ tới gói deprecation |
| 129k | Sau demo, chưa làm (giới hạn đã ghi): gói năm gia hạn trễ; lô `K4` vào danh sách cờ; gói quý / hóa đơn nhiều tháng; so tên hãng; thuế/phí `K2` ở kho; credit memo; 3 ca `K4` khác (khóa theo người có kỳ ⟹ `K2`, khóa theo máy có kỳ, bảo trì). | 04/12 | `C04b/D`:98, 107, 109, 128, 162-163 | Ghi chú | Sau demo |
| 129l | Tải văn bản chính sách thêm định dạng **PDF**; tải (md/html/pdf) **không ghi audit**. | 04/12 | `C04b/D`:150-151, 169 | Bổ sung `QĐ-115at`. **Thay bản** `C04b/D`:151 ("cùng audit") | Lane L5A |

### 1.10 `QĐ-130` — Bỏ Shadow IT, giữ kiểm soát tài khoản trong workspace công ty

| Mã | Luật | Ngày | Nguồn | Sửa/thay | Code |
| --- | --- | --- | --- | --- | --- |
| 130a | **Bỏ Shadow IT khỏi phạm vi** (lý do: khó kiểm soát). Bỏ cả việc tìm phần mềm ngoài danh mục: hồ sơ `COLLECTOR_UNLISTED`, ô số tài khoản đang hoạt động ở hãng / `ACCOUNT_COUNT`, quyết định thực thi lại `RE_EXECUTION`, job đối soát connector. PP-4 viết lại thành **"kiểm soát tài khoản trong workspace công ty"**. | 04/12 | `C04b/D`:58-60, 65, 139-140; `R/tool-vendor-2026-12-02/v2/SPEC-2.2.md`:33-43 | **Thay toàn bộ** `QĐ-116k` (`S`:795). **Sửa** `QĐ-111y` (`S`:791), `QĐ-114v` (`S`:793), BRD PP-4, §5.6/`FR-6` | Code giữ; seed không tạo; gỡ ở gói deprecation sau demo |
| 130b | `SBF-07a` (hồ sơ ngoài quy trình) **không còn là luồng nghiệp vụ**. Chỉ dùng bước đóng có sẵn cho hồ sơ "đã gỡ khỏi workspace" (kết cục thu hồi kèm tệp; FE nhãn "Đã gỡ khỏi workspace"). | 04/12 | `C04b/D`:251, 258-259; `SPEC-2.2.md`:40 | **Sửa** `QĐ-96e` (`S`:772), `QĐ-103m` (`S`:788), `QĐ-104j` (`S`:789), `QĐ-118c` phần `SBF-07a` | Lane TV-B. Gỡ sau demo (M-4) |
| 130c | **Giữ** phần "thành viên trong workspace công ty mà không có quyền": hồ sơ `NO_ASSIGNMENT`, `UNMATCHED_IDENTITY`. Lý do: phát hiện IT tự gán seat Trống ngoài hệ thống. | 04/12 | `C04b/D`:131-138 | **Sửa một phần** quyết định "bỏ Shadow IT" cùng ngày | Code có sẵn |
| 130d | Danh sách thành viên (Members / mọi nguồn danh sách thành viên) có người **không ghế** ⟹ mở `NO_ASSIGNMENT` "là thành viên ngày dd/mm". | 04/12 | `C04b/D`:185 | Làm rõ BRD `FR-4.8` | Lane TV-A |
| 130e | IT Admin **không tự quyết, không tự đóng** hồ sơ (`NO_ASSIGNMENT` / ngoài quy trình) nói về chính mình; IT khác quyết. Hồ sơ nói về một IT Admin ⟹ báo Super Admin. Super Admin xem được (chỉ đọc) hai danh sách hồ sơ. | 04/12 | `C04b/D`:183-184, 258-259; `ERRATA-2.3.md` E-5 | Mới (SoD) | Lane TV-B |
| 130f | Chỉ định danh chưa khớp còn **mở** mới chặn G3; định danh đã `DISMISSED` không chặn. | 04/12 | `C04b/D`:186 | Làm rõ `QĐ-119d` | Lane TV-A |
| 130g | `KPI-1` giữ cho PP-3 (tỷ lệ chi tiêu khớp danh mục, từ chi tiêu đã ghi); bỏ phần "chi ngoài quy trình do phát hiện". | 04/12 | `C04b/D`:63 | Sửa BRD `KPI-1` (BRD:104) | **Chưa xác minh** code `KPI-1` (grep `origin/dev` không ra; M-6) |
| 130h | Giới hạn đã biết: kích hoạt khóa `K4` ngoài hệ thống không phát hiện được (trừ đối chiếu số kích hoạt ở trang hãng). | 04/12 | `C04b/D`:142 | Ghi chú | Không code |

### 1.11 `QĐ-131` — Usage `MF-5`, collector và văn bản minh bạch

| Mã | Luật | Ngày | Nguồn | Sửa/thay | Code |
| --- | --- | --- | --- | --- | --- |
| 131a | ChatGPT Business: nhập hai tệp thật, Members và User leaderboard, ghép roster cùng ngày cuối. Thêm kiểu dòng **hoạt động trong cửa sổ** (`ACTIVE_IN_WINDOW`, lưu from/to; ngày cuối = cuối cửa sổ). Leaderboard được dùng làm bằng chứng âm khi ghép với Members cùng ngày (định nghĩa lỏng ghi rõ). Dữ liệu thật chỉ bật sau khi thử. | 02–04/12 | `C02/D`:115, 158; `C03d/D`:32; `SPEC-2.2.md`:23 | **Sửa** `QĐ-21` (`S`:663), `QĐ-119b` (`S`:706), `QĐ-119c` | Lane TV-A |
| 131b | Ghế `K1` không nhận kết luận vắng từ nguồn `ACTIVE_IN_WINDOW` của workspace. | 03/12 | `C03d/D`:33 | Mới | Lane TV-C |
| 131c | Người được tạo nguồn usage và nhập tệp vendor: IT Admin dùng được **và** là IT phụ trách ứng dụng **hoặc** IT phụ trách một thuê bao còn cấp ghế của ứng dụng đó. | 04/12 | `C04b/D`:229-230, 265; `ERRATA-2.3.md`:18-31 | Bổ sung `QĐ-118d` | Lane TV-A |
| 131d | Khuyến nghị chưa quyết của người **nghỉ dài** chuyển **tạm dừng** (không đóng), kiểm hằng ngày và kiểm ngay trước khi trưởng phòng quyết. Khi người đó quay lại, khuyến nghị vào hàng chờ với hạn mới. Bàn giao khi nghỉ việc vẫn đóng như cũ. | 04/12 | `C04b/D`:13, 73-75 | Làm rõ `US-03-03`, `SBF-02` | Lane TV-C |
| 131e | Checklist khởi tạo bước 5 *xong* khi có ≥ 1 lần nhập usage đã xác nhận hoặc ≥ 1 ngày dữ liệu collector; không chặn bước khác. | 04/12 | `C04b/D`:14, 82 | Làm rõ `SBF-01` | Lane TV-B |
| 131f | Tác vụ thu hồi nguồn ghost seat có hạn thu hồi thường (tham số chung `REVOCATION_DUE_WORKING_DAYS`, mặc định 5), tính **từ ngày IT được làm** (hết ân hạn 7 ngày). Nhắc quá hạn: người đã nhận tác vụ ⟹ IT phụ trách ⟹ mọi IT Admin, 1 lần/tác vụ/ngày làm việc, không báo Super Admin. | 04/12 | `C04b/D`:15, 69, 83, 253, 259 | **Sửa** `QĐ-116q` (`S`:703) phần `MF-5`; cùng gốc với `QĐ-121e` | Lane TV-C |
| 131g | BE **xóa dữ liệu collector quá 6 tháng**. Nhánh xóa khi nghỉ việc để sau demo. | 04/12 | `C04b/D`:215 | Làm rõ BRD `FR-10.6`, §7.5 | Lane TV-A/C. Nhánh nghỉ việc: sau demo |
| 131h | Collector **chỉ cài** trên máy của người **đang dùng một trong 3 công cụ AI được theo dõi** (Codex, Claude Code, agy). Claude Code nằm trong allowlist từ đầu; ứng dụng `claude` có **một gói `K1`**, không thuê bao, không ghế. agy là `K1`, không thuê bao. | 04/12 | `C04b/D`:19, 231-232, 245-246, 266; `ERRATA-2.3.md`:49-53 | **Thay bản** `C04b/D`:16-18 (thêm Claude Team) và `C04b/D`:64 (bỏ Claude Code). Bổ sung BRD §5.4.4b, `QĐ-101d` | BR không code. Phần seed: Lane TV-S |
| 131i | Văn bản minh bạch trong seed và BRD Phụ lục D phải đúng sự thật: Tool đọc và lưu email tài khoản AI **tại máy**, gửi **hằng ngày 17:00**, Tool sửa cấu hình Claude/agy, mô tả điều xảy ra khi dừng thu thập. Nút Tool ghi "Xác nhận tự gửi" / "Tắt tự gửi" (không dùng chữ "đồng ý"). | 04/12 | `C04b/D`:219-220, 187 | Áp `QĐ-62q` (`S`:865), `QĐ-58f` | Seed: Lane TV-S. Chữ Tool: sau demo |
| 131j | Trước demo chỉ BE và seed mô phỏng; dữ liệu đi qua đúng route Tool đang dùng; **không** demo Tool thật gửi lên BE. **Sau demo**: Tool xác nhận một lần (T-1), gửi bù 14 ngày (T-2), usage theo tài khoản AI với định danh chỉ cho tenant công ty (T-3); BE kênh tài khoản; thông báo cờ định danh tài khoản; ghép theo email chính xác. | 02–04/12 | `C02/D`:133; `C04b/D`:20, 79-80, 199-205; `ERRATA-2.3.md`:15 | **Thay bản** `C02/D`:112-114 ("không sửa Tool"), `C02/D`:169 (cả gói sau demo), `C03d/D`:29 (đủ trước demo). Khi làm phải sửa `QĐ-101a` (`S`:875), `QĐ-101c` (`S`:876), `QĐ-74d` (`S`:870) | Sau demo |
| 131k | Vendor khác (Adobe, GitHub chỉ `MEMBER_LIST`; G3/G4 của Canva/Adobe chuyển sang M365; Canva không có nguồn) theo khả năng thật của hãng. | 02/12 | `C02/D`:125 | Làm rõ `QĐ-119a` | Seed đã code #126; phần còn lại Lane TV-S |

### 1.12 `QĐ-132` — Bằng chứng IT Admin bắt buộc tệp

| Mã | Luật | Ngày | Nguồn | Sửa/thay | Code |
| --- | --- | --- | --- | --- | --- |
| 132a | **Mọi chỗ IT Admin ghi kết quả thực tế đều bắt buộc tệp; ô chữ không bắt buộc.** Gồm: cấp, thu hồi (kể cả cắt truy cập), `ALREADY_GONE`, khóa tài khoản/hộp thư, gia hạn, nhận máy, đóng phiếu SaaS, mua/giảm ghế, nâng trần kích hoạt. | 02–03/12 | `C02/D`:143; `C03/D`:55-58; `R/it-evidence-file-2026-12-03/OPEN-QUESTIONS.md`:5-6, 27-42 | **Thay bản** Q-EV2 (`C29/H`:26: "ghi chú bắt buộc, tệp tùy chọn"). Sửa `QĐ-111az` (`S`:479), `QĐ-115v` (`S`:885) | Đã code #157 |
| 132b | Thao tác **sửa dữ liệu nhập sai** cũng bắt buộc tệp: hủy bản ghi máy, đánh dấu phiếu trùng, sửa số ghế. | 03/12 | `C03/D`:59 | Mới | Đã code #157 |
| 132c | Một bộ tệp chung (≤ 3) cho một lần hoàn tất thu hồi, phủ cả tắt gia hạn và cắt truy cập. Đóng Request/dòng khi người nghỉ/chuyển chỉ đòi tệp khi có tác vụ cấp cần hủy. | 03/12 | `C03/D`:59; `OPEN-QUESTIONS`:16-17 | Mới | Đã code #157 |
| 132d | Ô **lý do** của một quyết định trong hệ thống (thất bại, rút khóa, thu hồi credential, dừng thu thập…) **không** đòi tệp. | 03/12 | `OPEN-QUESTIONS`:19, 39, 42 | Mới | Đã code #157 |
| 132e | Ai đọc tệp: Super Admin và **IT phụ trách chủ** của tệp theo luật module chủ. Người báo lỗi SaaS xem được tệp. Khi IT không ghi chữ, người báo nhận câu chuẩn. | 28/11, 03/12 | `C29/H`:26; `OPEN-QUESTIONS`:20-21 | Mới | Đã code #105/#157 |
| 132f | Tệp hợp lệ: ≤ 3 tệp PNG/JPEG/WebP/PDF, cỡ theo tham số. Việc của người chưa xếp phòng xong ⟹ chỉ Super Admin đọc. | 28/11 | `C29/H`:26 | Mới | Đã code #105 |

### 1.13 `QĐ-133` — AI phân tích Request và đọc hóa đơn

| Mã | Luật | Ngày | Nguồn | Sửa/thay | Code |
| --- | --- | --- | --- | --- | --- |
| 133a | Request **nhóm** cũng chấm câu đối chiếu `1.2-08`/`1.7-08` và xác nhận lần hai theo từng người của dòng. Thẻ phân tích theo từng người. | 29/11 | `DX`:433, 437 | Bổ sung `QĐ-115ae` (`S`:848) | Đã code #117 |
| 133b | Xác nhận lần hai **chỉ khi Duyệt**. | 29/11 | `DX`:434 | **Sửa** (thu hẹp) `QĐ-115aj` (`S`:493) | Đã code #117 |
| 133c | Lý do ngắn tối thiểu 20 ký tự (hằng số). Đọc hóa đơn tối đa 20 lần/giờ/IT Admin (hằng số). | 29/11 | `DX`:435 | Làm rõ `QĐ-115ai` | Đã code #117 |
| 133d | Thư viện chính sách từ chối sửa chữ câu đối chiếu (vẫn cho bỏ câu). | 29/11 | `DX`:436 | Bổ sung `QĐ-112a` | Đã code #117 |
| 133e | Gói khác của cùng ứng dụng tính là "đã có gói cùng nhóm". "Đang giữ" gồm phần mềm gắn máy công ty người đó giữ. Gói đang được thay (đổi gói) bị loại khỏi dữ kiện này. | 29/11, 03/12 | `DX`:438-439; `plan-switch/OPEN-QUESTIONS.md`:24 | Làm rõ `QĐ-115ae` | Đã code #117/#160 |
| 133f | F5 và cờ Finance làm trong đợt. F5 tô lệch khi trường đọc `VERIFIED` khác số IT nhập (so tuyệt đối). | 29/11 | `DX`:440-441 | Làm rõ `QĐ-116g` (`S`:855) | Đã code #117 |
| 133g | Đọc hóa đơn chỉ điền sẵn hóa đơn **một dòng**; nhiều dòng thì hiện danh sách dòng cho IT nhập. Bỏ ô "Đơn vị xuất hóa đơn". | 29/11 | `DX`:442 | **Sửa chữ** `QĐ-115ai` (`S`:852). Một phần được mở rộng bởi `QĐ-128h` (M-9) | Đã code #117/#139 |
| 133h | Cờ Finance của cam kết đầu năm chép từ cam kết gần nhất trước đó của cùng Request; chưa có thì đọc checklist 1.2 + 1.7. Gia hạn vẫn đối chiếu. Xác nhận thừa bỏ qua im lặng. | 01/12 | `C01/H`:29-30 | Làm rõ `QĐ-116aa` | Đã code #120 |
| 133i | Luật thời hạn (TERM) bằng code: xin > 2× thời lượng nêu **và** chênh ≥ 1 tháng ⟹ hỏi thêm; nhiều thời lượng hoặc không rõ ⟹ im lặng; không có thời hạn ⟹ không tính mâu thuẫn. | 01/12 | `C01/H`:35; `R/redesign-w8-2026-12-01/QUESTIONS.md`:9 | Mới | Đã code #120 |
| 133j | Chặn tiêm lệnh chỉ theo tín hiệu rõ (JSON, chỉ dẫn cho AI, giả danh hệ thống, ép nhãn, từ xin quyết định). URL và chữ "duyệt" đứng một mình vẫn hợp lệ. | 01/12 | `C01/H`:36 | Mới | Đã code #120 |
| 133k | Ngôn ngữ thẻ AI: chỉ dịch nhãn và câu mẫu theo `Accept-Language`; model vẫn dùng tiếng Việt. | 01/12 | `C01/H`:34 | Làm rõ `QĐ-135a` | Đã code #120 |
| 133l | AI sự cố: model chưa cấu hình thì chặn; lỗi 401/404/stub không tiêu lượt thử; có ngắt mạch (5 lỗi/10 phút, nghỉ 5 phút); chấp nhận thẻ "đang phân tích" ~5 phút khi ngắt mạch mở. | 01/12, 03/12 | `C01/H`:33; `C03/D`:46; `W8 QUESTIONS`:29 | Làm rõ `QĐ-115ah` (`S`:851) | Đã code #120 |
| 133m | Phủ định có phạm vi ("chưa dùng công cụ AI nào cho lập trình") không tính mâu thuẫn. "Phòng đã có phần mềm tương đương" **chỉ đếm ghế của đồng nghiệp**, không tính người xin. AI chỉ rà và đề xuất, người duyệt quyết. | 03/12 | `C03/D`:44-45 | Làm rõ `QĐ-115ae` | Đã code #133 |
| 133n | Danh sách lịch sử lần gọi AI **vẫn hoãn** (giữ `QĐ-118b`). Dữ liệu AI vẫn lưu ở bảng `ai_invocations`, `request_analyses`, `purchase_invoice_readings`. | 04/12 | `C04/H`:61; `R/pre-demo-pass2-2026-12-04/INPUT-BACKLOG.md`:19-20 | Xác nhận `QĐ-118b` (`S`:826). Câu mở: M-14 | Không code |

### 1.14 `QĐ-134` — Mở rộng mobile

| Mã | Luật | Ngày | Nguồn | Sửa/thay | Code |
| --- | --- | --- | --- | --- | --- |
| 134a | Mobile giữ 3 vai: Employee, trưởng phòng, Người duyệt chi; không thêm vai. | 04/12 | `C04b/D`:237 | Xác nhận `QĐ-61d` (`S`:151) | 0 sửa BE |
| 134b | Trước demo thêm: trưởng phòng quyết khuyến nghị `MF-5` đủ (xem, bằng chứng, checklist 5.4, Giữ/Miễn trừ/Thu hồi); tab "Chờ trình" và trình duyệt chi **từng Request**, kể cả trình lại sau *Trả về*, kèm xác nhận dự phòng; tổng quan phòng; ngân sách phòng (xem); tổng quan của tôi; xin dùng tiếp; trả lại phần mềm; tổng quan ngân sách công ty (xem); rà soát quý và phiên bản ngân sách năm **chỉ xem**; đổi gói. | 04/12 | `C04b/D`:238-240, 254 | **Sửa** `QĐ-61b` (`S`:149), `QĐ-66o` (`S`:422), `QĐ-82l(16)` (`S`:434: lô 1 Request trên mobile) | Mô tả API đã push (Docs `948faa2`, `3d26bd1`); FE mobile không phải việc nhóm BE |
| 134c | Sau demo: đọc chính sách, phần mềm trên máy, điều chuyển/nghỉ việc của tôi, Request của phòng, thành viên phòng, lịch sử Request công ty, báo lỗi SaaS không tệp, trả thay seat, báo trước biến động nhân sự. | 04/12 | `C04b/D`:241-242 | Như trên | Sau demo |
| 134d | Không thêm: gửi lại sau *Trả về* của nhân viên trên mobile (giữ `QĐ-116ab`); việc IT/Finance có tệp, thao tác hàng loạt, AI, OTP ban hành, khóa bản quyền, thiết bị/usage. | 04/12 | `C04b/D`:243 | Xác nhận `QĐ-116ab` (`S`:502), `QĐ-61d` | — |

### 1.15 `QĐ-135` — Thông báo, ngôn ngữ, `KPI-2`, lưu giữ kỹ thuật, tải chính sách

| Mã | Luật | Ngày | Nguồn | Sửa/thay | Code |
| --- | --- | --- | --- | --- | --- |
| 135a | Thông điệp lỗi trả tiếng Việt hoặc tiếng Anh theo `Accept-Language`; thiếu header ⟹ tiếng Việt. FE web và mobile gửi header ở mọi request. | 29/11 | `DX`:443, 445; `R/redesign-w6-2026-11-29/QUESTIONS.md`:3, 25 | Mới (BRD §7) | Đã code #115 |
| 135b | `KPI-2` do Super Admin đọc. Request gia hạn tính theo lần duyệt cuối. Bước kết thúc vì không cần (`STEP_NOT_REQUIRED`) đếm riêng. | 29/11 | `DX`:444; `R/redesign-w6-2026-11-29/QUESTIONS.md`:20, 27-28 | Làm rõ BRD `KPI-2` | Đã code #115 |
| 135c | Đổi tham số vận hành bắt buộc có lý do. Có route danh mục hành động audit. Bỏ `K3` ở enum đầu vào (response vẫn giữ). Tải văn bản chính sách giữ. | 29/11 | `DX`:443 | Làm rõ `QĐ-115an` (`S`:220), `QĐ-115at` | Đã code #115 |
| 135d | Đợt 6 **không tách route**; route cũ không đánh dấu `deprecated`. | 29/11 | `DX`:443 | **Thay bản** `DX`:426-427 (mở lại 4 operation). `QĐ-118b`(4) giữ nguyên | Kỹ thuật: không ghi mã |
| 135e | Thông báo gửi IT/Super Admin in người dạng "Họ tên (mã NV)" kèm phòng. Thông báo bước giao trưởng phòng / Người duyệt chi chỉ in họ tên. Thông báo gia hạn không in số tiền. | 02/12 | `C02/D`:102-103, 122 | Bổ sung bảng thông báo BRD | Đã code #127 |
| 135f | Request đã duyệt đủ nhưng phòng chưa có IT dùng được ⟹ câu riêng gửi Super Admin, đề nghị chỉ định người làm thay. Nhắc hết hạn quyền gửi trưởng phòng: "Nhắc nhân viên gửi Request tiếp tục sử dụng". | 02/12 | `C02/D`:104-105, 121 | **Thay bản** `C02/D`:105 (câu "trưởng phòng tạo Request tiếp tục thay"). Giữ `QĐ-100t`, `QĐ-118c`(1) | Đã code #127 |
| 135g | Thêm thông báo cho IT phụ trách phòng khi tác vụ thu hồi mở do trả quyền / thu hồi ghế bỏ. Rút/hủy tác vụ cấp ở phòng không có IT ⟹ báo Super Admin. | 02/12 | `C02/D`:106-107 | Áp `QĐ-118g` (`S`:224) | Đã code #127 |
| 135h | Hàng đợi kỹ thuật: mail đã gửi xong giữ 30 ngày; phiên và token chết giữ 30 ngày; job dọn đêm 00:00 giờ VN chạy ở worker. | 27/11 | `R/redesign-w5-redis-2026-11-27/OWNER-ANSWERS.md`:14-17 | Ghi BRD §7.5 (`C27/H`:31) | Đã code #94/#96 |
| 135i | Thông báo rà soát kho, rà soát quý, *Chuyển*, đề nghị, ban hành: 5 mã mới. | 04/12 | `budget-review-v2/DOCS-CHANGES.md`:41 | Bổ sung bảng thông báo | Đã code #158 |
| 135j | Thông báo khi tác vụ nộp hóa đơn kỳ mở và khi quá hạn: 3 mã. | 04/12 | `C04b/D`:100; `invoice-period/SPEC.md`:347 | Bổ sung | Lane |

### 1.16 Mục ghi để biết, không ghi thành mã QĐ

- **Super Admin không thuộc phòng nào** trong seed: ngoại lệ dữ liệu demo so với `FR-8.7`; cài đặt thật không đổi (`R/redesign-w8-2026-12-01/SEED-TABLE.md`:11). Xem M-11.
- **Seed:**
  - ngân sách 2027 dừng ở bước Finance (`C02/D`:163-165);
  - bỏ dữ liệu seed chi ngoài quy trình (`C02/D`:131);
  - 3 hồ sơ bẫy TC-2 (`C03b/D`:36-38; `C04b/D`:76-77);
  - ENG5 chờ xác minh (`C03d/D`:30);
  - ChatGPT 4 khoảng (`C04b/D`:78, 189, 252);
  - collector 6 máy;
  - email `@saoviet.example` (`C03/D`:40);
  - `seed:reset` sáng 07/12.
- **Vận hành:** Resend SMTP; ngân sách Modal; thao tác vận hành chỉ cho seed (`C02/D`:136).
- **Exception case** Q-A3…Q-A7, Q-B04…Q-B15 (`C03b/H`:41-48) đã **tạm hoãn** tới trước Prompt 4+6 (`C03b/D`:33). **Không ghi** thành QĐ.
- **Mâu thuẫn QĐ cũ do audit User Stories nêu** (`C25/H`:40: `QĐ-62b`↔`114aa`, `66w`↔`117g`, `111aj`↔`115m`, `103y(4)`↔`116aq`): đã có luật "QĐ mới thắng, sửa tại chỗ QĐ cũ" (`DX`:356). Chưa kiểm sổ hiện tại đã sửa đủ chưa. Đưa vào việc (e) audit.

## 2. Điểm mơ hồ/mâu thuẫn cần Owner chốt (16 điểm)

| # | Điểm | Phương án | Khuyến nghị |
| --- | --- | --- | --- |
| M-1 | **Cách đánh số.** Ba nhóm mã tạm trùng nhau: `QĐ-121` có 3 nghĩa khác nhau trong BE. Riêng `QĐ-122a…e` chỉ có một nghĩa. | A. Theo chủ đề như §1, giữ `121` = flow phụ và `122` = ngân sách v2 (khớp tham chiếu BE nhiều nhất); ghi bảng ánh xạ mã tạm ⟹ mã chính thức ở "Ghi chú `QĐ-121`". B. Đánh số theo ngày (25/11 → 04/12), mọi mã tạm đổi. C. Gộp cả lượt vào một số `QĐ-121` với mã con a…ez. | **A.** C trái quy ước "1–4 câu mỗi mã" và quá dài để tra. |
| M-2 | **SLA cấp (`QĐ-94j`).** 04/12 chốt "bỏ cảnh báo SLA cấp 2 ngày làm việc" vì cho rằng chưa có code (`SBF-REMAINING-v2.md`:20 ghi code 0), nhưng `GRANT_SLA_REMINDER` + `due_on` đã merge (#134, #137; `git grep` 7 file). | A. Giữ cảnh báo đã code; `121g` đổi thành "giữ SLA cấp". B. Bỏ thật: gỡ code ở gói deprecation; `121g` + `126j` ghi bỏ. | **A.** Code đã chạy và đã review; bỏ đi chỉ thêm việc. |
| M-3 | **Quyền theo vai** sau `121b`: (a) `QĐ-108c` (xin lại gói đang giữ theo vai) và `QĐ-127i` (miễn GH-4 cho quyền không Request của người giữ vai) còn ý nghĩa không; (b) quyền theo vai đã ghi trước đây trong seed/dữ liệu. | A. Đưa `QĐ-104g/106f/117a/108c` xuống mục 5; `127i` chỉ áp dữ liệu cũ. B. Giữ `108c`. | **A.** |
| M-4 | **`SBF-07a` trên sơ đồ.** Code vẫn dùng bước đóng của hồ sơ ngoài quy trình cho `NO_ASSIGNMENT` "đã gỡ". | A. Xóa sơ đồ `SBF-07a`; vẽ bước đóng như nhánh của `SBF-08`; catalog ghi `SBF-07a` "ngoài phạm vi 04/12". B. Giữ `SBF-07a` bản rút gọn (chỉ đóng hồ sơ). | **A.** Khớp quyết định bỏ, ít sơ đồ hơn. |
| M-5 | **Cách tính trần 20 %** (phần lấy từ dự phòng; 20 % của dự phòng **ban đầu**; nhóm/phiếu cộng cả Request) là mặc định của điều phối, Owner "chưa phản đối" (`C03c/D`:13). | A. Owner xác nhận để ghi `QĐ-123b` là của Owner. B. Đổi cách tính (cần sửa code #152). | **A.** |
| M-6 | **`KPI-1`** chưa thấy code (`git grep` không ra; `SPEC-2.2.md` §17 cũng ghi "KPI-1 tính ở đâu"). | A. Giữ định nghĩa cho PP-3, ghi "chưa hiện thực, báo cáo thủ công". B. Bỏ `KPI-1`, còn 4 KPI. C. Thêm việc code sau demo. | **A** trước demo; C nếu kịp trước bảo vệ. |
| M-7 | **Phiên bản do *Chuyển* tạo ghi `decider_role = SPENDING_APPROVER`** dù Finance quyết (`R/budget-review-v2-2026-12-03/OVERNIGHT-DECISIONS.md`:35). Trái `122b` ("Người duyệt chi bỏ quyền duyệt điều chỉnh"). | A. Tài liệu ghi đúng luật (Finance quyết); lệch code ghi backlog R-1 sau demo. B. Sửa code trước demo (cần migration). | **A.** Đã ở backlog sau demo (`INPUT-BACKLOG.md`:19). |
| M-8 | **BR "collector chỉ cài cho người dùng 3 công cụ AI"** (`131h`) so với luật bàn giao máy kèm `BM-06` và thông báo theo dõi cho mọi máy công ty (`QĐ-115v`, `QĐ-62q`, `SBF-05`). Tôi chưa đọc đủ hai mã này để khẳng định có xung đột. | A. Thông báo theo dõi/`BM-06` vẫn cho mọi máy; chỉ việc **cài collector** giới hạn. B. Chỉ máy có collector mới cần thông báo theo dõi. | **A.** Ít đổi luật cũ nhất. Cần kiểm lại `QĐ-62q`/`115v` khi viết QĐ. |
| M-9 | **Hóa đơn nhiều dòng:** `133g` (29/11, chỉ điền sẵn hóa đơn một dòng) so với `128h` (03/12, luật theo 9 dạng hóa đơn của hãng). | A. `128h` thắng phần nhiều dòng; `133g` chỉ còn "bỏ ô đơn vị xuất hóa đơn". B. Giữ cả hai như hai lớp. | **A.** Ghi một câu trong `QĐ-128h`. |
| M-10 | **FDD bớt chi tiết.** Không tìm thấy phản hồi viết của giáo viên về FDD (agent đã đọc `REVIEW 1/`, `REVIEW 2/`, `Meeting/`). Chỉ có lời Owner. | A. 15 nhánh ⟹ ~10 nhánh, mỗi nhánh ≤ 5 lá (~45 lá). B. Giữ 15 nhánh, mỗi nhánh 3–4 lá. C. Chỉ bỏ lá của tính năng đã bỏ. | **A** (đề xuất cụ thể ở `DOCS-SYNC-PLAN.md` §3.6). Owner xác nhận mức. |
| M-11 | **Super Admin không thuộc phòng** chỉ là ngoại lệ seed demo, hay thành luật? | A. Ghi chú ở runbook seed, không ghi QĐ. B. Thành QĐ: Super Admin được phép không xếp phòng (sửa `FR-8.7`). | **A.** |
| M-12 | **Quyết định do điều phối tự chốt** ("Owner có thể đảo"): `124d` (D-38), `123d` (Q-10), `122a` (tháng 12 = đóng năm), O-5, `135d`, seat nền F-1 (C-1). | A. Owner xác nhận cả lô để ghi là quyết định của Owner. B. Ghi "điều phối đề xuất, Owner chưa xác nhận" trong ngoặc. | **A.** Sổ chỉ ghi quyết định của người thực sự quyết (rules `authoring.md` mục 5). |
| M-13 | **Danh sách State Machine** (giáo viên: chỉ vẽ thực thể có cột trạng thái chi phối hành vi, khớp mọi điểm dừng trong MF, có cả exception, và thêm trạng thái ứng dụng/phần mềm). | A. 10 SM ở `DOCS-SYNC-PLAN.md` §3.7. B. 7 SM lõi (bỏ PurchaseInvoice, Subscription, BudgetReviewPeriod). | **A.** |
| M-14 | **Thực thể AI trên ERD** (giáo viên: "thiếu thực thể lưu data từ AI") trong khi `QĐ-118b` hoãn màn xem lịch sử gọi AI. | A. ERD có `ai_invocations`, `request_analyses`, `purchase_invoice_readings`; giữ hoãn màn. B. Mở lại màn lịch sử AI. | **A.** |
| M-15 | **Danh sách thực thể Conceptual (24) và bảng Logical (29)** (`DOCS-SYNC-PLAN.md` §3.8) cần Owner duyệt. Gate `check-logical-erd.py` hiện đòi 28–35 thực thể. | A. Duyệt danh sách và đổi gate thành 25–29. B. Owner sửa danh sách. | **A.** |
| M-16 | **Ghi QĐ cho phần "sau demo" chưa code** (`131j` Tool T-1…T-3, `121a`, `121c`, `121e`, `121f`). | A. Ghi ngay với nhãn "sau demo", tài liệu nghiệp vụ mô tả đích. B. Chỉ ghi khi code xong. | **A.** Cho phần Owner đã chốt chi tiết (`121a/c/e/f`). `131j` để B, vì phải sửa `QĐ-101a/101c/74d` và chi tiết pháp lý chưa xong. |

## 3. Chưa đọc / chưa xác minh

- Chưa đọc toàn văn:
  - các SPEC lớn: `redesign-w4/SPEC.md` (838 dòng), `redesign-w5-ai/SPEC.md` (1080), `redesign-w6/SPEC.md`, `redesign-w8/SPEC.md`, `notify-clarity/SPEC.md` (695), `case-matrix-*` (1924);
  - phần thân `invoice-one-touch/SPEC.md`, `it-evidence-file/SPEC.md`, `f1-boundary-month/SPEC.md`, `plan-switch/SPEC.md`, `budget-lite/SPEC.md`, `budget-review-v2/SPEC.md`.

  Tôi chỉ lấy mục câu Owner/quyết định và tệp `DOCS-CHANGES`. Có thể còn luật nhỏ do SPEC "tự chốt" (vd `W6 QUESTIONS` T-W6-*, đợt 5 T10–T24) chưa vào bảng.
- `redesign-w3-2026-11-22/OWNER-ANSWERS.md`, `FIX-W3-*.md`: chỉ dùng phần đã chép sang `DX` và `DELTA-W3-FINAL.md`.
- `C04b/MOBILE-SCOPE-ANALYSIS.md` chưa đọc toàn văn; lấy kết luận ở `C04b/D`:235-246.
- Trạng thái code chỉ kiểm bằng `git grep`/`git log` trên `origin/dev` `a5f4da87f`. Chưa chạy test.
  - "Đã code #n" dựa trên tiêu đề PR và handoff, không kiểm từng AC.
  - Các nhánh lane `feat/invoice-period-*` có trên remote; nhánh `feat/tv-*` chưa thấy (`git branch -r`).
- Số dòng `S` là của sổ hiện tại trên đĩa (đọc 04/12). Sổ sửa xong thì số dòng đổi.
