# Review Bảo, Đợt 6, sửa lượt hai (R2)

**Kết luận: mã ĐẠT, không còn lỗi bắt buộc sửa. Còn thiếu hồ sơ: `PROGRESS-D6-SUA-BAO.md` chưa có dòng nào cho R2, kể cả bảng GAP.** Việc này và vài việc nhỏ gom vào một tin cho Bảo.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                                                                                                                                                                                                                           |
| --- | ------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`                                                                                                                                                                                                                    |
| 2   | Nhánh, SHA                      | [x]        | `int/d6` `53900c9bee0659ab41039abcd98ae2a7bfc55504`, mốc trước `e0a3368d0`; `int/d6-dev` `f93655835dcfcce641c0340520afb20b53020e41`. 41 tệp, +1197 −190, gồm cả H2 (đã review riêng)                                                                                                                                                 |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Mọi tệp `src` của R2. Không có migration mới. Đọc trọn thêm `year-start-carried-over.service.ts`, `settled-next-year.{repo,service}.ts`, `assignment-request-term.repo.ts`, `renewal-carry-chain.repo.ts`, `open-grant-task.repo.ts`, `seat-release.service.ts`, `subscription-renewal-sweep.service.ts`, `assignment-carry.repo.ts` |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | Mục 3                                                                                                                                                                                                                                                                                                                                |
| 5   | Đối chiếu đề bài, GAP           | [x]        | Mục 1. Bảng GAP của coder: **không có** (mục 4)                                                                                                                                                                                                                                                                                      |
| 6   | Kiến trúc                       | [x]        | `requests` hỏi `licensing` qua `LicensingSeatMonthApi`, hỏi `personnel` qua `YearStartTransferReader` đang có. Không thêm phụ thuộc ngược. CI `quality` xanh                                                                                                                                                                         |
| 7   | Migration                       | [x]        | R2 không có. Đọc bù ba tệp chưa ai đọc: `20261231012000`, `14000`, `15000` (mục 5)                                                                                                                                                                                                                                                   |
| 8   | Production wiring               | [x]        | `YearStartTransferReader` khai ở `requests.module.ts:452`, bên trả lời gắn ở `year-start-transfers.listener.ts`. Test đi qua route thật `GET /budget-cycles/:year/carried-over`                                                                                                                                                      |
| 9   | Quyền, bảo mật                  | [x]        | Không route mới, không đổi quyền. Câu lỗi riêng chỉ lấy từ schema có `publicMessageVi`; lỗi khác vẫn trả câu chung, không lộ dữ liệu người gửi                                                                                                                                                                                       |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 18 đột biến: 16 đỏ, 2 tương đương (mục 2)                                                                                                                                                                                                                                                                                            |
| 11  | CI, nightly đúng SHA            | [x]        | `int/d6`: CI `52925749030`, nightly `52925753309`. `int/d6-dev`: CI `52916391985`, nightly `52916388258`. Cả bốn `success`                                                                                                                                                                                                           |
| 12  | Phản biện                       | [x]        | Phiên chính tự phản biện (`D20-1`), bốn ca tự nghĩ P4 → P7 (mục 2). Không chạy chéo hãng: Codex hết hạn mức                                                                                                                                                                                                                          |
| 13  | Tra chéo module                 | [x]        | `git show`, `git grep` đúng SHA                                                                                                                                                                                                                                                                                                      |
| 14  | Báo cáo reviewer phụ            | [-]        | Không dùng subagent cho phần này                                                                                                                                                                                                                                                                                                     |
| 15  | Trung thực                      | [x]        | Mục 6                                                                                                                                                                                                                                                                                                                                |
| 16  | Sau merge                       | [-]        | Chưa gộp vào `dev`. Ba commit nghiệp vụ `aa09da4ed`, `66f840360`, `40c18f99f` đã nằm trong `int/d6`                                                                                                                                                                                                                                  |

## 1. Từng việc

| Việc                                                     | Kết quả                                                                                                                                                                                      | Test                                                   |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| 1. Danh sách chuyển năm bỏ người không còn được giữ tiền | Đúng cả bốn điều kiện                                                                                                                                                                        | VD-R1a → e; phép dựng lỗi cũ P1, P1g, P2, P3g nay xanh |
| 2. Thuê bao tháng tự gia hạn trễ quá 60 ngày             | Đúng. Mỗi lượt một kỳ; thuê bao năm và loại không tự gia hạn giữ 60 ngày. Truy vấn chỉ lấy kỳ chưa được nối, nên không quét lại kỳ cũ                                                        | VD-R2a → d; phép dựng B1 40, 60, 61, 93 ngày           |
| 3. Hủy trễ hạn, có người nhận ghế sau hạn chót           | Mã vốn đúng, nay có test giữ                                                                                                                                                                 | VD-R3                                                  |
| 4. Ba điều kiện của chuỗi gia hạn                        | Hai điều kiện có test giữ; _liền ngày_ là tương đương                                                                                                                                        | `revocation-future-carry`, `renewal-boundary-month`    |
| 5. Chính sách 1.10                                       | 178 / 178 đoạn của tám tệp khớp `Docs` `19ab5286` (so chữ hai chiều, bỏ dấu câu và định dạng; phần nguồn không có trong mã chỉ là đầu mục, căn cứ, dòng tiêu đề bảng); không còn _chưa code_ | —                                                      |
| 6. Việc nhỏ                                              | Đủ sáu ý                                                                                                                                                                                     | VD-F4b, VD-21                                          |

## 2. Đột biến và ca tự nghĩ

| Đột biến                                              | Kết quả                                                                                                                    |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Bỏ điều kiện điều chuyển                              | Đỏ: VD-R1b                                                                                                                 |
| Bỏ đổi gói tại chỗ                                    | Đỏ: VD-R1c                                                                                                                 |
| Bỏ đi theo chuỗi khi tìm thu hồi                      | Đỏ: VD-R1e                                                                                                                 |
| Bỏ điều kiện thu hồi xong                             | Đỏ: VD-R1e                                                                                                                 |
| Giữ cả dòng `FAILED`                                  | Đỏ: VD-R1a                                                                                                                 |
| Giữ cả dòng `CANCELLED`                               | Đỏ: VD-R1d                                                                                                                 |
| Bỏ lọc `effectiveOn <= today`                         | **Tương đương**: nguồn chỉ trả điều chuyển đã `EFFECTIVE` (P7)                                                             |
| Trả lại hạn 60 ngày cho thuê bao tháng                | Đỏ: VD-R2a                                                                                                                 |
| Bỏ hạn cho cả thuê bao năm                            | Đỏ: VD-R2d                                                                                                                 |
| Bỏ hạn cho thuê bao tháng không tự gia hạn            | Đỏ: unit `renewal-adjustment-alerts.policy`                                                                                |
| Bỏ điều kiện hủy sau hạn chót                         | Đỏ: VD-R3                                                                                                                  |
| Chuỗi: bỏ _liền ngày_                                 | **Tương đương**: `AssignmentCarryRepo.carry` là nơi ghi duy nhất, luôn đặt ngày bắt đầu bằng ngày kết thúc của quyền trước |
| Chuỗi: bỏ `source`                                    | Đỏ: `renewal-boundary-month`                                                                                               |
| Đuôi chuỗi: bỏ `cancelled_at` (hai tệp, hai đột biến) | Đỏ: `revocation-future-carry`                                                                                              |
| Bộ lọc lỗi bỏ câu riêng                               | Đỏ: VD-21, hai ca                                                                                                          |
| Bỏ chặn 0 ghế                                         | Đỏ: VD-21                                                                                                                  |
| `releasable=false` lọc như `true`                     | Đỏ: VD-F4, VD-F4b                                                                                                          |

Ca tự nghĩ (`tai-hien-r1-2026-12-30/rvtmp-r2…`):

- **P4** Request một người bị đóng _không cấp được_ sau 01/01: không còn dòng, cam kết trả hết. Đúng.
- **P6** Nhóm ba người: một chuyển phòng, một bị thu hồi, còn đúng dòng của người thứ ba. Đúng.
- **P7** Điều chuyển hẹn ngày sau: dòng vẫn còn cho tới ngày hiệu lực. Đúng.
- **P5** Chuyển phòng **trước** 01/01, IT chưa thu hồi xong: xem mục 4, điểm 2.

## 3. Kỳ vọng cũ bị đổi

- Ca `GAP-B1` bị bỏ, thay bằng VD-R2a → d, đúng đề bài.
- Hai ca `VD-21` chuyển khỏi bảng 422 chung sang ca riêng, kiểm chặt hơn (câu chữ, hai ngôn ngữ, đường dẫn).
- Bốn bộ test ghim ngày để không đỏ vào 31/12: `budget-review-explanation`, `commitment-release-ledger-rule`, `transfer-grace-sweep-ledger`, `year-start-commitments`. Chỉ đổi ngày dựng dữ liệu; số tiền kỳ vọng tính theo ngày đó, thêm hai ca 31/12.

## 4. Phát hiện

1. **Thiếu hồ sơ (phải bổ sung, không chặn việc gộp).** `PROGRESS-D6-SUA-BAO.md` không đổi so với `e0a3368d0`. Cần: bảng việc ⟹ test, đột biến kèm dòng đỏ, bảng GAP. Ít nhất hai GAP phải có: _liền ngày_ là tương đương; cách đưa câu lỗi riêng qua `localizedMessage`, đề bài không nêu.
2. **FYI, không phải lỗi của R2.** Lan nhận ghế 10/12, chuyển phòng 20/12, tới 01/01 IT chưa thu hồi. Lượt 01/01 vẫn giữ 600.000 đ năm 2027 ở phòng cũ, và danh sách có dòng này. Thu hồi xong 05/01 thì trả lại 561.290 đ, còn 38.710 đ, dòng biến mất. Đây là luật có sẵn (`D-86`, chú thích ở `SeatReleaseService.afterRevocation`). Danh sách khớp với tiền đang giữ. Đề xuất giữ nguyên.
3. **Nit.** `year_start_seat_holds` chưa có trong danh sách bảng chỉ ghi thêm của `database-role-judgement.ts`; trigger vẫn chặn.

## 5. Ba migration đọc bù

- **`012000` `year_start_seat_holds`:** khóa chính ba cột; khóa ngoại trỏ người hưởng của Request nên không khóa hàng nhân viên ngược chiều; trigger chặn sửa, xóa, `TRUNCATE`. Không khóa bảng lớn.
- **`014000` `usage_imports.workspace_id`:** cột cho phép trống, có khóa ngoại và chỉ mục.
- **`015000` tệp minh chứng hết hạn:** so hàm `document_attachment_guard` với bản trước chỉ **thêm** nhánh `READY` → `EXPIRED` cho `SAAS_ISSUE_EVIDENCE`; hai CHECK chỉ nới đúng loại đó. `pg_get_constraintdef` trên PostgreSQL 17 khớp tệp; giữ `evidence_owner_id` và `purchase_invoice_id` của các bản trước.
- 391 migration áp xong, không cái nào dở.

## 6. Phạm vi thật

- **Tự chạy:** 6 bộ integration của R2 (62 ca xanh), 4 tệp dựng lỗi (17 ca; P5 đỏ là ca dò, không phải kỳ vọng của SPEC), P5b, HTTP 78 ca, 18 đột biến.
- **Dựa vào CI:** bộ test đầy đủ, `tsc`, ESLint, gate.
- **12 dòng Đợt 6 chưa kiểm được** ở `SOAT-DU-VIEC-D6-OPUS-2026-12-31.md`: không dòng nào là mã của R2 (slide, hình vẽ, chạy thật, tài liệu Đợt 8). Vẫn để mở.
