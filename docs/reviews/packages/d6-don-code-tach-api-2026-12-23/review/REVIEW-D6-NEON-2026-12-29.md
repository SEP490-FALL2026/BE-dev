# Review Đợt 6, phần của Neon: lát T, J, I2, H, B

Ngày 29/12/2026. Người review: chat điều phối 43, thêm hai subagent Opus `high` (Owner cho phép 1 đến 2 trong lượt này).

**Kết luận: CHƯA ĐẠT, cần một lượt sửa.** Không có lỗi Critical. Prompt sửa: `coordinator/2026-12-29/PROMPT-D6-NEON-SUA-R1.md`.

| # | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill đã đọc | [x] | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development` |
| 2 | Nhánh, base, SHA cuối | [x] | `int/d6` `91c56587ebadb6668ba34f296ecfc8e1f26a0aa9`; `int/d6-dev` `45fa4e4d327db630d8469ac24ee316b75116d774`; Tool `be2790c2dee266c1739c9dcb983be70b460b710f`, base `c498ea6fb`. Diff từng lát: J `fa3626ce1..bfd109dc8`, I2 `bfd109dc8..b207ad3d1`, H `17415e35c..82a74860d`, B `ff953127b..5993e44fc` |
| 3 | Đọc toàn bộ diff `src/`, `prisma/` | [x] | Phiên chính đọc hết cả bốn lát máy chủ và mã Tool. Năm lần gộp dựng lại bằng `git merge-tree` rồi so: chỉ `ff953127b` có sửa tay, 6 tệp, không mất dòng code |
| 4 | Diff test, kỳ vọng bị sửa | [x] | Máy chủ: đọc hết test của J, I2, H, B; mọi kỳ vọng đổi đều do SPEC H3 hoặc do thêm route. Tool: phiên chính đọc diff `test_desktop_agent_selection.py` và VD-T2, T2k; phần còn lại dựa vào subagent. Một kỳ vọng Tool bị xóa không có lý do (`providers`) |
| 5 | Đối chiếu SPEC, GAP | [x] | Bảng ở mục 1. Hai chỗ SPEC hai nghĩa coder không ghi GAP: email đồng nghiệp, trạng thái Request nhóm. Owner đã chốt (D29-1, D29-2) |
| 6 | Kiến trúc | [x] | Ranh giới module giữ đúng. Lệch: kiểm quyền I4 không truyền `tx` (`docs/rules/database-business.md`, _Facade nhận cùng `tx`_) |
| 7 | Migration | [x] | Bốn migration áp bằng `prisma migrate deploy` trên Postgres 17 cục bộ (384 + 4). So `pg_get_constraintdef`, index, trigger, enum, thân hàm trước và sau: chỉ thêm giá trị và nhánh `READY → EXPIRED` cho `SAAS_ISSUE_EVIDENCE`. `prisma migrate diff --exit-code` = 0 |
| 8 | Production wiring | [x] | Provider, listener, job đều đăng ký; 8 route hóa đơn, `personal-data`, `spending-approver`, `usage-corrections` có trong `openapi.json`; hai route cũ đã mất |
| 9 | Bảo mật, quyền | [x] | Cả chín bộ đọc chứng từ đều chặn Finance với loại khác. Điểm phải sửa: A2, A3 |
| 10 | ≥ 5 đột biến tự chạy | [x] | 20 đột biến, mục 3 |
| 11 | CI, nightly đúng SHA cuối | [x] | CI: I2 `52314381915`, H `52340379959` (chạy lại lần 2), B `52369047995`. Nightly: `int/d6-dev` `52357846508` ở `45fa4e4d3`, `int/d6` `52378834783` ở `91c56587e`. SHA lấy từ log checkout, vì trang tổng quát ghi `main`. MUT CI: không có |
| 12 | Phản biện độc lập | [x] | Hai subagent Opus. Chạy chéo khác hãng: không đề xuất, vì Antigravity là chính người code và Codex đang hết credit |
| 13 | `git show`, `git grep` đúng SHA | [x] | Dùng thay Graphify, vì đồ thị không chắc khớp SHA này |
| 14 | Báo cáo reviewer phụ, nguyên văn | [x] | `REVIEW-J-I2-ADVERSARIAL-OPUS-2026-12-29.md`, `REVIEW-T-ADVERSARIAL-OPUS-2026-12-29.md`, cùng thư mục. Chưa vào `packages/` vì chưa mở PR tài liệu |
| 15 | Báo cáo trung thực | [x] | Mục 4 |
| 16 | Sau khi merge | [-] | Chưa merge vào `dev`. Khi merge: thêm bốn migration vào `merged-migrations.txt` |

## 1. Đối chiếu SPEC

| Lát | Kết quả |
| --- | --- |
| **H** (H1, H3, H4, H5) | Đúng SPEC. Không có lỗi hành vi. Thiếu test Super Admin không đọc được tệp phiếu lệch |
| **B** | Đúng SPEC. Service, tiền, quyền không đổi. Thiếu VD-12d, VD-13 thiếu vế; bảng FE bị mất dòng |
| **J** | J2, J3, #95, #113 đúng. #57 sai khi seat đã gia hạn. J1 lộ email đồng nghiệp |
| **I2** | Trần, KPI-1, cấm tự gắn đúng. Kiểm quyền xóa nằm ngoài giao dịch |
| **T** | Mã hóa, khóa quyền, xóa dữ liệu đúng hướng. Sai một ca email; phần nối vào app gần như không có test |
| **H2, K** | Chưa làm, đúng điều kiện: `feat/ai-g4-fix` chưa vào `dev` |

## 2. Required

| Mã | Việc | Độ chắc |
| --- | --- | --- |
| A1 | `internal-rules-g2.service.ts:145`: tra seat theo `assignmentId`, seat đã gia hạn bị bỏ qua tới lượt quét giờ | đọc code, đối chiếu `AssignmentCarryRepo.carry` |
| A2 | Tệp dữ liệu cá nhân có email đồng nghiệp; test không giữ tập khóa | đọc code; đột biến sống |
| A3 | `usage-correction.service.ts:105`: kiểm quyền không cùng giao dịch; test không giữ phạm vi xóa | đọc code; đột biến sống |
| B1 | `ff953127b` làm mất 22 dòng `FE-HANDOFF.md`, gồm phần của Bảo | so trước và sau |
| B2 | VD-12d không có test qua route | `git grep` |
| C1 | `validation.py`: ngày cũ gửi `email = null` dù đã biết email | tái hiện, `tool-r1-chung-minh.txt` |
| C2 | `USER_GUIDE_VI.md` bỏ câu nói email được gửi lên máy chủ | diff |
| C3 | Sáu chỗ nối vào app, worker không test nào bắt | đột biến sống |
| C4 | Nhiều VD của Tool thiếu vế | subagent; tự kiểm `600` và VD-T2k |
| C5 | Bảy tệp cũ và một tệp mới là CRLF | đếm byte `\r` |
| C7 | Bảng MUT của PROGRESS khác SPEC nhưng ghi _nguyên văn_ | so bảng |

Việc nhỏ hơn: A4, B3 → B5, C6 trong prompt. Theo `D22-13`, lỗi của chính lát đang làm thì sửa luôn, không đẩy sang sổ nợ.

**Điều phối tự làm:** thêm vào `BACKLOG.md` việc xóa nội dung phiếu báo lỗi sau 12 tháng (`QĐ-108g`), ghi D29-1, D29-2 vào `DECISIONS.md`, sửa SPEC J1.

## 3. Đột biến

**Máy chủ** (integration, Postgres cục bộ; mã gốc 18/18 xanh ở sáu tệp đã chạy trước):

| Đột biến | Kết quả |
| --- | --- |
| H1: lượt quét bỏ tác vụ lô đã `ENDED` | đỏ, VD-H1g |
| H3: chỉ chặn đổi cam kết, không chặn đổi kiểu cấp | đỏ, VD-H3c |
| B: xem trước bỏ `subscriptionLineIds` | đỏ, `purchase-invoice-line-price` |
| I7: bỏ kiểm tự gỡ định danh | đỏ, VD-I7c |
| H4: bỏ kiểm vai ở tệp phiếu lệch | **sống** |
| I4: xóa số liệu của mọi người từng giữ máy | **sống** |
| J1: thêm mã người gửi vào tệp cá nhân | **sống** |
| J2: hạn hôm nay tính là quá hạn | **sống** |

Lượt chạy đầu tiên không tính: đột biến chưa áp được vào mã.

**Tool** (`tool-dot-bien.txt`): sáu bị bắt (T5 thêm quyền `Users`, T6 giữ kế thừa, T7 ghi email thường khi mã hóa lỗi, T8 trộn trước khi giải nhãn, T9 bỏ mục Codex không đọc được, T10 không dọn nhãn). Sáu **sống**: T1 → T4, T11, T12, liệt kê ở mục C3 của prompt. T1, T3, T4 có một `ERROR` ở `test_startup_removed_outside_app…`; đó là lỗi đã biết của desktop ẩn, không phải test bắt được đột biến.

## 4. Phần chưa làm, phần dựa vào nguồn khác

- Không tự chạy trọn bộ test; dựa vào CI, nightly và số của Neon (Tool 2.056 test).
- Không chạy bản EXE. Không thử ổ `exFAT`, đổi mật khẩu Windows, người dùng Windows thứ hai.
- A1 chứng minh bằng đọc code, chưa dựng test. VD-J4b phải đỏ trước khi sửa.
- C4 phần lớn dựa vào subagent.
- Chưa review phần của Bảo. Chỉ thấy phần đó khi soát các lần gộp.

## 5. Đã nghi và bác bỏ

- **#19, ngày cắt theo hợp đồng của Request _tiếp tục dùng_:** test đầu tiên của tôi đỏ, nhưng dùng một bản ghi không có thật. Request này luôn lưu `expectedEndDate` nên không đi vào đoạn tính đó.
- **Finance đọc chứng từ loại khác qua route vừa mở:** cả chín bộ đọc đều chặn.
- **Lô khóa quá hạn không hiện với IT không phụ trách phòng nào:** không, người nhận tính theo lô.
