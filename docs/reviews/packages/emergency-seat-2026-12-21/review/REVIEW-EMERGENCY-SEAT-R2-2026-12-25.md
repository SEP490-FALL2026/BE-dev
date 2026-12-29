# REVIEW — `feat/emergency-seat` (Bảo), lượt sửa R2 — 25/12/2026

**Kết luận: đạt, merge được.** ES-01 → ES-04 sửa đúng, không có lỗi Required nào do gói này gây ra. Review thấy một lỗi có sẵn trên `dev` ở luồng gia hạn (N-01), không thuộc gói; ghi backlog dòng 159.

| # | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill đã đọc | [x] | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development` |
| 2 | Nhánh, base, SHA | [x] | Mã `38faa5dc64cb8504f98e4a37a05872e4df5d6d53`; HEAD `2b535aa8ecc9aaf5bf0d40a8c8660dd604aaaaa8` chỉ thêm PROGRESS. Base `origin/dev` `f78db6925`, đã gộp ở `b9fd03251`. R2 từ lần gộp: 10 tệp, +363 −31 |
| 3 | Đọc toàn bộ diff `src/` | [x] | Trọn diff R2 của `src/` (4 tệp mã, 2 tệp unit spec), cùng thân các hàm gọi tới. Phần trước R2 đã đọc ở review 23/12 và 24/12. Lần gộp `dev` không có sửa tay (`git show --remerge-diff` trống) |
| 4 | Diff test | [x] | Đọc trọn ba tệp integration và hai tệp unit. Kỳ vọng cũ duy nhất đổi: VD-40(i) thêm dòng `L2`, đúng §5.5-B. Helper `line` ở `baseline.service.spec.ts` viết gọn, không đổi kỳ vọng |
| 5 | Đối chiếu SPEC, GAP | [x] | §5.5-A: `transfer-old-rights.service.ts:22-38`, đúng thứ tự bốn bước. §5.5-B: `subscription-renewal-lines.policy.ts:208-219`. §5.5-C: `renewal-record.service.ts:279-296`. §5.5-D giữ. §5.5-E: đã bỏ nhánh chết. Ca hai nghĩa coder không ghi GAP: N-02 |
| 6 | Kiến trúc | [x] | Không thêm phụ thuộc chéo module; job `quality` xanh |
| 7 | Migration | [x] | R2 không có migration. Ba migration của gói đã kiểm trên Postgres 17 ở review 23/12 |
| 8 | Production wiring | [x] | Cả bốn chỗ sửa nằm trên route thật: chi tiết điều chuyển, `GET /me/department-transfer`, ghi gia hạn |
| 9 | Bảo mật, quyền | [x] | Không route mới, không đổi vai, `openapi.json` không đổi |
| 10 | ≥ 5 đột biến tự chạy | [x] | 11 đột biến trên Postgres 17.7: 10 bị bắt, 1 lọt nhưng không có dữ liệu thật nào tạo ra được (bảng dưới) |
| 11 | CI, nightly đúng SHA | [x] | CI `51599278707` 8/8, nightly `51605060712` 6/6 (có job `mutation`, `flows`), `headSha` đúng SHA mã |
| 12 | Phản biện | [x] | Một subagent Opus chỉ đọc (Owner cho phép 25/12). Phiên chính chạy lại N-01, N-02 trên Postgres. Không chạy chéo khác hãng |
| 13 | Tra chéo | [x] | `git show`, `git grep` đúng SHA |
| 14 | Báo cáo reviewer phụ | [x] | [REVIEW-EMERGENCY-SEAT-R2-ADVERSARIAL-OPUS-2026-12-25](REVIEW-EMERGENCY-SEAT-R2-ADVERSARIAL-OPUS-2026-12-25.md), nguyên văn |
| 15 | Trung thực | [x] | Mục cuối |
| 16 | Sau merge | [-] | Chưa merge. Khi merge: PR riêng thêm ba migration vào `scripts/verify/merged-migrations.txt` |

## Điểm phát hiện

| Mã | Mức | Tình huống | Kết quả thật | Xử lý |
| --- | --- | --- | --- | --- |
| N-01 | Required cho luồng gia hạn, **có sẵn trên `dev`** | Thuê bao nhiều dòng, IT hủy, hãng từ chối và vẫn gia hạn 3 + 2 seat | Tái hiện: không gửi kỳ kế ⟹ 422 `NEXT_PERIOD_REQUIRED`; gửi tổng 5 ⟹ 422 `LINES_REQUIRED`; gửi đúng 3 / 2 ⟹ 422 `QUANTITY_INVALID`. **Gửi 0 / 0 lại được nhận 201**, tức hệ thống chỉ nhận số sai thực tế. Thuê bao một dòng ghi được | Backlog 159; không chặn merge |
| N-02 | Nhỏ | Trễ hạn năm, số seat tại hạn chót bằng 0, hủy | Tái hiện: dạng header lưu 0 / 0, dạng dòng lưu 1 / 1. §5.5-B ghi nhánh này không đổi, §5.5-C ghi cả hai dạng 0 / 0 ⟹ SPEC hai nghĩa. Chỉ lệch `KPI-4` một seat khi hãng từ chối hủy | Gộp backlog 159 |
| N-03 | Nhỏ | Xem lại hồ sơ đã hủy | Dòng còn ghi `emergencySeats = 1`. Chỉ đọc mã; chỉ là hiển thị | Gộp backlog 159 |
| N-04 → N-06 | Nhỏ (test) | Thiếu ca đảo thứ tự bước 1–2 của §5.5-A; thiếu unit cho hủy khi `need` đã khóa; VD-50 chỉ kiểm tổng | Mã đúng, đột biến chính đều bị bắt ở integration | Không đòi sửa |

## Đột biến của phiên chính

| Đột biến | Kết quả |
| --- | --- |
| B1 bỏ nhánh `COMPLETED` | Đỏ VD-47(a), (b) |
| B2 đảo thứ tự mắt xích | Đỏ VD-47(d) |
| B3 lấy mắt xích muộn nhất bất kể loại tác vụ | Lọt. Cần mắt xích sớm có tác vụ mở và mắt xích muộn đã hoàn tất; ghi kỳ kế bị chặn khi còn tác vụ mở nên không tạo được |
| B4 hủy cả thuê bao mà không xét nhu cầu khác | Đỏ unit VD-40(h) |
| B5 một dòng bằng 0 là coi như hủy hết | Đỏ VD-14b, VD-40(c), (g) |
| B6 bỏ ngoại lệ hủy cả thuê bao | Đỏ VD-48(a), (e) |
| B7 header lưu số cũ | Đỏ VD-48(d) |
| B8 writer dùng tập khoảng đọc trước khóa (lọt ở R1) | Đỏ VD-49 |
| B9 tổng seat khẩn cấp cộng cả kỳ đã có kỳ kế (lọt ở R1) | Đỏ VD-50 |
| B10 hủy bỏ điều kiện quyền hôm nay | Đỏ unit |
| B11 khoảng nối lại giữ hạn cũ | Đỏ 11 ca |

## Phần đã chạy, phần chưa

- **Đã tự chạy** trên Postgres 17.7 cục bộ: 23 tệp integration liên quan, 209 test xanh; 11 đột biến; ca thăm dò N-01, N-02.
- **Chỉ dựa vào CI, nightly:** unit và HTTP toàn bộ, các integration khác.
- **Lời khai chưa chạy lại:** bảng MUT-51 → MUT-72 của Bảo.
- **Chưa làm:** không dựng thêm lịch khóa song song ngoài bộ có sẵn; N-03 mới đọc mã.
