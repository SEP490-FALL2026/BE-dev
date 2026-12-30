# Review Đợt 6 — Neon: gộp `dev`, lát M, lát M6 (30/12/2026)

**Kết luận: Đạt cả ba phần.** M6 được gộp vào `int/d6`. Không có điểm Required; hai điểm Optional ở cuối.

| # | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill đã đọc | [x] | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development` |
| 2 | Nhánh, base, SHA | [x] | A1 `4ead34e86` → `af4d96d4d`; A2 `92e277641` → `977b245da`; M `5a457d365` → `89b435f87` (cây trùng `int/d6` `8a47609b4`, diff rỗng); M6 `8a47609b4` → `67824e87a646a5cf44734b289e4547ce7a2e3752`. M 94 tệp src/prisma +2285/−720; M6 30 tệp +943/−326 |
| 3 | Đọc toàn bộ diff `src/`, `prisma/` | [x] | Đọc hết phần mã, trừ tệp `*.spec.ts` (đọc ở dòng 4) |
| 4 | Test, kỳ vọng bị đổi | [x] | Soát mọi `expect`/`it` bị xóa ở M, M6: đều do SPEC M1 (`D29-11`), M2, M4, M6; ca nào bỏ cũng có ca thay |
| 5 | Đối chiếu SPEC, GAP | [x] | Bảng dưới; GAP-1 → 8, GAP-M6-1 → 5 chấp nhận |
| 6 | Kiến trúc, khóa | [x] | Thứ tự khóa M2: 1 → 3c → 4 → 6 → 6c → 6d → 7 → 8; M6 thêm khóa hai gói (7) trước `openTasks`; khớp `database-business.md` |
| 7 | Migration | [x] | `20261231030000` (bỏ `NOT NULL` + CHECK), `20261231040000` (cột, FK, CHECK, index). Không sửa hàm hay trigger. Áp sạch trên Postgres 17 cục bộ trong khuôn test |
| 8 | Nối vào sản phẩm | [x] | Provider mới đều có trong `licensing.module.ts`, `devices.module.ts`; controller mua ghế gọi `SeatUpgradeService` |
| 9 | Quyền | [x] | Mua gộp kiểm quyền mọi người trước, kiểm lại trong giao dịch; phiếu báo lỗi 403 `NOT_IN_CHARGE`; `completeIn` không lộ ra route |
| 10 | ≥ 5 đột biến | [x] | 19/19 đỏ, chạy trên Postgres thật; bảng dưới |
| 11 | CI, nightly đúng SHA | [x] | M `52603574634`, M6 `52629810677`; nightly `52611091759`, `52636305237`: đã đọc log checkout, đúng SHA |
| 12 | Phản biện | [x] | Phiên chính tự phản biện: người nhận lệch Request, kho ở ngày mua, ghi trễ, hai lượt đóng phiếu cùng lúc, khóa chéo bị thử lại che |
| 13 | Tra chéo module | [x] | `git grep` nơi đọc giá lần mua, `expectedQuantity`, `mismatchesOfRow` ở đúng SHA |
| 14 | Báo cáo reviewer phụ | [-] | Phần này không dùng subagent |
| 15 | Trung thực | [x] | Mục _Chưa làm_ |
| 16 | Sau merge | [-] | Chưa vào `dev` |

## Đối chiếu SPEC

| Mục | Kết quả |
| --- | --- |
| Gộp `dev` | Ngoài `docs/`, `ai-assist` chỉ thêm tám tệp đã nêu và đổi mốc một migration; `ai-assist` trùng `dev` (nhánh `int/d6` bớt 29 dòng do E1) |
| M1 | Đúng. Nộp và ký đọc số ghế qua cùng `seatsOfSelectedLines` |
| M2 | Đúng cả 10 khoản |
| M3, M4, M5 | Đúng |
| M6 | Đúng cả 7 khoản, một giao dịch |

## Đột biến (19/19 đỏ)

| Đột biến | Test đỏ |
| --- | --- |
| Bỏ kiểm người thụ hưởng là người của Request | VD-M2u |
| Bỏ kiểm kho | VD-M2c, M2m, M2s, M2v |
| Xét ghế trống ở ngày mua | VD-M2v |
| Bỏ kiểm lý do | VD-M2l |
| Đếm cả Request gia hạn | VD-M2s |
| Bỏ kiểm quyền | VD-M2o, M2t |
| Bỏ `UNIT_PRICE_REQUIRED` | VD-M1d, M1t |
| Ngày thanh toán lùi về mùng 1 | VD-M1j/M1m/M1p |
| Ký không xét hồ sơ lệch khác | VD-M1u |
| Tính cả hóa đơn mua thêm | VD-M1v |
| Nhiều dòng chưa mở sổ lấy cột của kỳ | VD-M1s |
| Không trừ ghế cũ khi ghi trễ | VD-M6l |
| Dùng giá đầy đủ | VD-M6a/b/d, M6c, M6e, M6j |
| Bỏ kiểm giá tăng; bỏ kiểm đúng dòng cũ | VD-M6f → M6m |
| Bớt ghế cũ từ ngày mua | VD-M6j, M6l |
| Báo IT được giao; bỏ kiểm phụ trách | VD-M4 → M4j |
| Route _Hoàn tất_ không đòi tệp | `it-evidence-helper` |

Hai bộ đồng thời VD-M2d, M2j, M6k xanh, và nhật ký Postgres có **0** dòng `deadlock detected`. Test chỉ kiểm mã trả về dưới 500 nên tự nó không thấy khóa chéo đã được thử lại; phải đọc nhật ký mới kết luận được.

## Optional

1. Lúc ký, phép so **số ghế** dùng số kỳ vọng đã lưu lúc nộp, chỉ phép so **tiền** đọc lại. Thêm 1 ghế vào thuê bao 30 ghế giữa lúc nộp và lúc ký lệch khoảng 3 %, dưới ngưỡng 5 % nên không mở phiếu. PLAN-D6-M chỉ yêu cầu đọc lại phần tiền ⟹ không bắt sửa.
2. `seatPurchaseBilling` và `seatPurchaseSource` dựng cùng một `source` hai lần.

## Chưa làm

- Chưa chạy M, M6 ở đồng hồ 02/01/2027: hai lát viết sau lần chạy của #141.
- Chưa so danh sách phiếu lệch demo trước và sau M1 (Neon cũng chưa làm).
