# PHASE4-REVIEW-B — Main flow, SBF, State Machine (04/12/2026)

Reviewer độc lập (Opus), review + sửa trong phạm vi B. Không commit, không push. Docs gốc `8088df4`.

**Skill đã đọc/dùng:** `agent-skills:code-review-and-quality` (quy trình review, phân mức C/I/M), `agent-skills:documentation-and-adrs` (thay cho `docs-sync-check` — không có trong inventory), `superpowers:verification-before-completion` (chạy lại checker trước khi báo).

Nguồn đã đối chiếu: `PHASE4-BRIEF.md`, `OWNER-ANSWERS.md` (Luật vẽ 6 điểm, M-7, M-13, R-1), báo cáo G2a/G2b/G3, sổ QĐ mục 3 + mục 5 (145 mã bị thay), BRD 4.20 §5.12.3, `mainflows.md`, code `coord-1204` (`prisma/models/*.prisma`, `src/modules/requests|budgets|optimization|personnel|catalog`).

## 1. Phát hiện và xử lý

| # | Mức | Phát hiện (bằng chứng) | Xử lý |
| --- | --- | --- | --- |
| B-1 | **I** | SM-01 thiếu điểm dừng có thật: bước duyệt chi mất/được người giữ. Code `reassignment.policy.ts` `requestStateFor(kind, held)` trả `WAITING_CONTROLLED` khi bước `SPEND` mất người giữ và `AWAITING_SPEND_DECISION` khi có lại. G3 "cố ý không vẽ". Theo giáo viên (review 2 dòng 29-35): phải khớp mọi điểm dừng. | **Đã sửa**: thêm `t39` *holder lost [no valid holder]* và `t40` *holder assigned [spend step]*; `t25` đổi nhãn thành *holder assigned [need step]*; ghi chú `index.md` cập nhật. |
| B-2 | **I** | SM-01 có 13 giao cắt, SM-07 có 4 (luật vẽ 1). | **Đã sửa**: SM-01 đi lại `t06` (dưới đáy khung), `t23` (làn trên), xếp lồng ba làn `t23`/`t39`/`t40` ⟹ **9 giao cắt dù có thêm 2 chuyển** (`t13` dài còn 3, `t22` còn 2). SM-07 đi lại `g10` (làn trên cùng), `g15` (thẳng xuống từ Paused), `g14` dời điểm ra ⟹ **0 giao cắt**. Đã mở PNG cả hai. |
| B-3 | **I** | `SBF-20` còn vẽ cửa *mua khi cấp theo căn cứ quyền theo vai* (`QĐ-117a`) — đã bị thay bởi `QĐ-121b` (R-1: "không có cửa mua khi cấp theo căn cứ vai"). Ở `nodes[1/30/31].vi`, `alternates[5]`, `cases[16]`, `cases[19]`, rules. | **Đã sửa** chữ + rules + manifest (`QĐ-121b`, *sau demo*); hình không đổi. |
| B-4 | **I** | `SBF-10` còn luật đã bỏ: *Không cần sửa* kèm giải thích bắt buộc + gửi lại kèm bằng chứng (`QĐ-116r`(1)), mã thông báo nhắc trước hạn/quá hạn (`QĐ-116r`(4)), *IT Admin* đóng phiếu, *dữ liệu kỹ thuật đã sửa* — `QĐ-121c` "bỏ phần còn lại của `QĐ-116r`". | **Đã sửa** `a_fix`, `end_fix`, `excluded`, `post`, `open[0..2]`, `unhappy[2]`, rules, sources. |
| B-5 | **I** | `SBF-11` `s_alloc`: "Phần mềm nội bộ ⟹ đúng một Cost Center do Finance gán (`QĐ-49g`)" và "`K5`: về phòng người dùng theo hóa đơn" — trái `QĐ-121h` (bỏ chi phí phần mềm nội bộ). Rules còn `QĐ-49g`, `QĐ-50c`, `QĐ-103m`, `QĐ-104g`. | **Đã sửa** chữ và rules (`QĐ-121h`, `QĐ-130b`, `QĐ-121b`). |
| B-6 | **I** | `MF-1` `cases[14]` mô tả `K1` năm như luật hiện hành ("`K1` năm cố định 12 tháng… hợp đồng dưới 12 tháng không xin được — `QĐ-116al`", "`K1` tháng 1–9 tháng") — trái `QĐ-129f` (chỉ gói tháng 1–12; `K1` năm chỉ còn dữ liệu cũ). | **Đã sửa** theo `QĐ-129f` + `mainflows.md` dòng 97/101; `s_commit.vi`, `excluded` (`QĐ-103m`→`QĐ-130b`). |
| B-7 | **I** | `SBF-11`: làn *Spending Approver* chỉ có một nút ⊗ — flow final không thể hiện "Người duyệt chi nhận thông báo/xem" (M-7); nhãn `[no: next month]` đứng lẻ. | **Đã sửa**: thêm ô `View Transfer Notice` (làn SA) → ⊗; guard đổi thành `[no]` (nghĩa *tháng sau* ở `vi`); manifest + đường alternates cập nhật; giữ 9,1 pt (giảm `track_gap` FIN). |
| B-8 | M | Mã ở mục 5 còn trích như hiện hành: `SBF-15` (`QĐ-58d`, `QĐ-103m`), `SBF-16` (`QĐ-111r`), `SBF-01` (`QĐ-116z`), `SBF-01a` (`QĐ-104g`), `SBF-19` (`QĐ-116ad`), `MF-3` (`QĐ-116ad`, `QĐ-106f`), `SBF-20` (`QĐ-114am`, `QĐ-116k`). | **Đã sửa** sang mã thay (`QĐ-130b`, `QĐ-115c`, `QĐ-121i`, `QĐ-121b`, `QĐ-129f`/`QĐ-125c`, `QĐ-129a`/`129d`, `QĐ-130a`) và manifest. Quét lại: chỉ còn mã cũ ở `revision`/lịch sử bản, `sources` (bảng căn cứ lịch sử) hoặc câu đã nói rõ "thay `QĐ-…`" — hợp lệ. |
| B-9 | M | *(sau demo)* thể hiện không đều: chỉ MF-3 có `(Post-Demo)`; `SBF-17` vẽ rẽ nhánh *Accepted Within 14 Days?* (`QĐ-121f`, sau demo) không đánh dấu. | **Đã sửa** `SBF-17` → `Accepted Within 14 Days? (Post-Demo)` (nới ô để chữ không chạm cạnh). Đề xuất quy ước chung ở mục 3. |
| B-10 | M | SM-01 `t29` *withdraw [grant task failed]* từ `AWAITING_EXECUTION`, mô tả "(chưa ai làm)" tự mâu thuẫn. Code: chỉ Request tiếp tục có tác vụ gia hạn mở ở `AWAITING_EXECUTION` (`withdrawal.service.ts` `executeWithdrawal`); Request cấp mới đang `EXECUTING` thì người yêu cầu không rút được (`QĐ-113d`). | **Đã sửa** nhãn `withdraw [extension task failed]` + mô tả. |
| B-11 | M | MF-1 L1 chữ in A3 5,0 pt. | **Một phần**: dời ⊗ cuối nhánh *Reclaim Replaced Plan* xuống cùng cột ⟹ 2688→2612 px, **5,1 pt**. Tăng thật (≥ 7 pt) cần tách trang hoặc thu cột — xem mục 3. |
| B-12 | M | `main-workflows-activity-diagram/index.md` (sửa tay) dòng đầu còn "BRD v4.15, Định nghĩa phạm vi v2.11, quy trình 1.9, `QĐ-01`→`QĐ-115`". | **Đã sửa** thành BRD v4.20, phạm vi v2.16, quy trình 1.15, `QĐ-135n`. |

**Đã kiểm, không lỗi:**
- Quyết định "không vẽ" của G3 hợp lý: `AWAITING_FINANCE_REVIEW`/`AWAITING_BUDGET` không còn nơi ghi (chỉ được đọc lại thành `AWAITING_SPEND_SUBMISSION` — `access-request.policy.ts:39`); `DRAFT` không bao giờ ghi; `BudgetVersion.REJECTED`/`SUPERSEDED` không còn quyết định ghi (`budget.dto.ts:51` chỉ `APPROVE`/`RETURN`, "REJECT … no longer decisions"; issuance `setState('APPROVED')`, không chuyển bản cũ sang `SUPERSEDED`).
- SM-02…SM-06 trạng thái đúng enum Prisma; SM-07 khớp bảng `MOVES` (`ghost-seat-state.policy.ts`) trừ resume về `WAITING_FOR_HEAD`/`RETURNED_TO_HEAD` (ghi ở mục 2). UML: đầu/cuối, khung hợp thành, nhãn `sự kiện [điều kiện] / hành động`, nét đứt cho sau demo — đạt.
- Tên/ID SM khớp `catalog.json` (SM-01…07) và BRD §5.12.3 (cùng bảy thực thể, cùng thứ tự). MF ↔ SBF gọi đúng mã; `SBF-07a` không còn ở MF/SBF đang dùng.

## 2. Còn mở (không sửa — lý do)

1. **SM-04** nhánh *[adjustment (Chuyển) applied, Finance signed]* → `APPROVED`: code chỉ tạo phiên bản từ *Chuyển* khi Cost Center **chưa có** ngân sách hiện hành (`version-adjustment-creation.service.ts`: "has no current version"). Nhãn nên là *[transfer into Cost Center with no budget]*; BRD/`QĐ-122b` coi *Chuyển* là bản ghi một bước — cần Owner chọn cách mô tả (G3 mục lệch 2).
2. **SM-07** *resume [transfer over]* trong code có thể về `AWAITING_DECISION`, `WAITING_FOR_HEAD` hoặc `RETURNED_TO_HEAD` (`routing.enterQueue`), hình chỉ vẽ về `AWAITING_DECISION`/`OPEN`; nên ghi chú ở `index.md` hoặc dùng history pseudo-state — để G3/Owner chọn.
3. **SM-01** còn 9 giao cắt (chủ yếu `t13` *reject need* đi vòng trái và `t22` *reject spend*); giảm tiếp cần đổi bố cục cột. BRD §5.12.3 còn trạng thái *chờ chấp nhận* của tác vụ và *đã nghỉ việc tự động sau ngày cuối* — lệch code (G3 đã ghi; sửa BRD ở lượt audit cuối).
4. **MF-1 L1 in A3**: đề xuất Owner chọn (a) in L1 trên A2/xem 100 % trên màn hình, L0 (6,7 pt) cho trang báo cáo; hoặc (b) tách L1 thành 2 trang (Request→duyệt chi | cấp quyền) — đổi bộ sinh/catalog, ngoài sửa nhỏ.
5. **Quy ước *(sau demo)* chung** (đề xuất): ô có nội dung **toàn bộ** sau demo ⟹ hậu tố `(Post-Demo)` trên hình (MF-3 PC, SBF-17 lời mời); phần sau demo chỉ là một vế ⟹ ghi `*(sau demo)*` ở `vi`. `SBF-10` (cả luồng thu gọn là *sau demo* — `QĐ-121c`) hiện chỉ ghi ở `vi`; nếu Owner muốn đánh dấu trên tiêu đề thì phải đổi `catalog.json`.
6. `supporting-business-flows/index.md` mục 9 *Kiểm phủ* nay **22 lỗi** (trước 6): lệch FDD 7 nhánh (id `2.4`…`15.7` thừa) và số AC/Story do nhóm FDD/US đang sửa song song — không do sửa B; cần cập nhật `manifest.json` `coverage` sau khi nhóm FDD/US xong. `index.md` gốc cũng phải sinh lại lần cuối (`tools/build_index.py` đang bị nhóm khác sửa).
7. Manifest SBF còn mã mục 5 ở phần lịch sử/`legacy` (`QĐ-96e`, `QĐ-98h`, `QĐ-103m` của SBF-08 cũ…) — chỉ là lịch sử, không sửa.
8. Của nhóm khác (không sửa): BE `catalog.prisma` chú thích `retiredAt` còn "Business Owner xác nhận" (G3 đã ghi).

## 3. File đã sửa (Docs/Diagrams)

- State-diagram: `tools/sm_sm01.py`, `tools/sm_sm07.py`, `tools/sm_docs.py` ⟹ sinh lại `SM-01…drawio/.png`, `SM-07…drawio/.png`, `index.md`.
- Specs: `MF-1`, `MF-3`, `SBF-01`, `SBF-01a`, `SBF-10`, `SBF-11`, `SBF-15`, `SBF-16`, `SBF-17`, `SBF-19`, `SBF-20` (sửa text, kiểm `json.loads`) ⟹ build lại `.drawio/.png/.md`; `supporting-business-flows/manifest.json`.
- Sửa tay: `main-workflows-activity-diagram/index.md` (dòng căn cứ). Sinh lại: `index.md`, `supporting-business-flows/index.md`, `open-items.md`.

## 4. PNG đã mở xem (Read)

MF-1…MF-5 L1 (MF-1 hai lần), L0 cả 5; SBF-08, 10, 11 (trước + sau sửa), 11a, 19, 20, và 6 SBF chỉ đổi chữ: 03, 05, 17 (trước + sau), cùng 01a/10/15/16 qua checker; SM-01 (trước + sau), SM-02…SM-07 (SM-07 trước + sau). Luật vẽ: đạt 1–6 trên ảnh sau sửa; điểm còn kém: MF-1 L1 đường bậc thang quanh *Drop or Fix; Resubmit*, SBF-17 nhãn `[retry or switch to manual]` hơi xa đoạn dây, SBF-11a nấc gấp nhỏ ở nhánh fork → ⊗ (đều cosmetic, checker không báo).

## 5. Output checker (chạy sau sửa cuối)

```
python -X utf8 -B tools/flowkit.py check "specs/*.json"   → summary: 31 ok / 0 fail   (MF-1 text=5.1pt, SBF-11 9.1pt, SBF-17 9.8pt)
python -X utf8 -B tools/build_index.py --check           → ok index.md · ok supporting-business-flows/index.md · ok open-items.md
python -X utf8 -B tools/check_links.py                   → ok links checked=578 anchors checked=117 broken=0
python -X utf8 -B tools/smgen.py check (State-diagram)   → SM-01: 24 nodes, 40 edges, 9 crossings, 0 problems; SM-02…SM-06: 0 crossings, 0 problems; SM-07: 11 nodes, 20 edges, 0 crossings, 0 problems
grep "&#" SM-01/SM-07 .drawio                            → 0
```
