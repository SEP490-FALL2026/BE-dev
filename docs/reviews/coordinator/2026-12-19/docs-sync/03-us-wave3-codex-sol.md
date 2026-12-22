# Đồng bộ Docs đợt 3 — User Stories v0.22 — báo cáo Codex `gpt-6.2-sol` (nguyên văn) — 19/12/2026

Đã cập nhật User Stories và Acceptance Criteria Đợt 3 lên **v0.22 — draft, 19/12/2026** theo `QĐ-138` → `QĐ-145`, BRD 4.23 và Định nghĩa phạm vi 2.18. Đã sinh lại index và 16 tệp Epic từ nguồn canonical. Mọi thay đổi nằm trong `BE-UserStory/`. Không commit, không push.

## Bảng thay đổi

Các tệp `EP-*.md` trong bảng là nguồn dưới `BE-UserStory/src/`.

| Tệp                                     | Story/AC chính                                     | Trước → sau                                                                                                                                        | QĐ căn cứ                                                                |
| --------------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `EP-01.md`, `EP-02.md`                  | `US-01-04/07/11/12`, `US-02-02` AC-21              | Tham số và job cũ → hạn thu hồi theo nguồn, cập nhật giới hạn Request và mốc ghost seat                                                            | `QĐ-138a`, `QĐ-139a/b/d`, `QĐ-140a/b/c`, `QĐ-142e`, `QĐ-143a/b`          |
| `EP-03.md`                              | `US-03-01/04/05/06/13/14`                          | Ân hạn và R-49 → thu hồi theo ngày hiệu lực hoặc ngày làm việc cuối. Bổ sung xử lý việc cấp dở, `moneyBack`, tự ghi _đã nghỉ việc_ và thu máy `PC` | `QĐ-138a–d`, `QĐ-139a–c`, `QĐ-140a/c`                                    |
| `EP-04.md`                              | `US-04-01/02/03/05/14/16`                          | Đăng ký danh mục theo đề xuất, các dòng `K2` cùng tier, `revocationNote` tùy chọn, đổi nhãn đối chiếu seat và ẩn hồ sơ thuế nhà cung cấp           | `QĐ-140c/d`, `QĐ-141a/b/c`, `QĐ-145a`                                    |
| `EP-05.md`                              | `US-05-01/02/06/18/20/22/23` và Story liên quan    | Case B → đề xuất của trưởng phòng do IT xét. GH-2 và _Dùng lâu dài_ → GH-1/GH-4 và thời hạn 1–12 tháng hoặc để trống dùng tới cuối năm             | `QĐ-138a–c`, `QĐ-140a–d`, `QĐ-145a`                                      |
| `EP-06.md`                              | `US-06-09/10/15/18/19/20/21/22` và Story liên quan | Kiểm `BM-10` từng dòng, bổ sung sàn đệm, `BM-12`/`BM-13`, khóa sửa dự phòng kho, ngưỡng 10%/30%, quỹ dự phòng chung và quyền xem năm tài chính     | `QĐ-138b`, `QĐ-140a/c`, `QĐ-142a–g`, `QĐ-144a`                           |
| `EP-07.md`, `EP-09.md`                  | `US-07-01/03/04/05/13`, `US-09-10`                 | Bỏ nhắc lời mời theo N/M ngày. Thu hồi thường mặc định 5 ngày làm việc theo nguồn. Thu `PC` giao IT phòng cũ                                       | `QĐ-138a/c`, `QĐ-139a/c/d`, `QĐ-140a`, `QĐ-141d`, `QĐ-143a`              |
| `EP-10.md`, `EP-11.md`                  | `US-10-02/03/05/06/07/08`, `US-11-09`              | Ân hạn gỡ ghost seat mặc định 7 → 0 ngày lịch, giữ 14 ngày cho ghế mới. Cập nhật quyền cũ khi điều chuyển và thời hạn duy trì kỳ                   | `QĐ-138a`, `QĐ-139a`, `QĐ-140a`, `QĐ-143a/b`                             |
| `EP-12.md`                              | `US-12-01/03/05/06/09/10/15/16/17/18/21`           | Đồng bộ báo cáo, cảnh báo và chi phí điều chuyển. Chặn hóa đơn `K2` gắn Request, ẩn Story hồ sơ thuế, bổ sung `BM-10` cho giải trình quý           | `QĐ-138a/b`, `QĐ-139a/d`, `QĐ-140a/b`, `QĐ-141d`, `QĐ-142b/g`, `QĐ-145a` |
| `EP-15.md`, `EP-16.md`                  | `US-15-05/09`, `US-16-01/02`                       | Bổ sung cổng nghiệm thu AI và câu hỏi mẫu. Mobile dùng cùng giới hạn và thời hạn Request như web                                                   | `QĐ-140a–c`, `QĐ-144b`                                                   |
| `README.md`, `00-head.md`, `99-tail.md` | Phiên bản, bảng dùng chung, Phụ lục 3              | v0.21 → v0.22 và cập nhật tóm tắt nghiệp vụ theo Đợt 3                                                                                             | `QĐ-138` → `QĐ-145`                                                      |

So với `HEAD`, có **73 Story thay đổi, 132 AC hiện hành được sửa, 23 AC mới và 64 AC đánh dấu `(bỏ)`**. `US-12-09` chuyển sang `RETIRED`. Kiểm riêng các mã AC xác nhận không mất mã cũ và không trùng mã trong cùng Story.

## Kết quả kiểm

Cả bốn lệnh đều trả mã thoát `0` ở lượt cuối. Với hai lệnh dùng `*.md`, lượt chạy nguyên văn trả `[Errno 22]` do PowerShell truyền wildcard vào Python. Lượt cuối truyền danh sách 16 tệp đã mở rộng.

| Lệnh                     | Kết quả thực chạy                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `build_us.py --write`    | `wrote D:\FPT\FALL2026\Docs\BE-UserStory\user-stories-and-epics.md + 16 epic files in D:\FPT\FALL2026\Docs\BE-UserStory\epics` |
| `build_us.py --check`    | `parity: OK`                                                                                                                   |
| `us_tools.py check-refs` | `checked 1271 node refs (885 active MF/SBF/CTX, 386 legacy WF/UF), 0 problems`                                                 |
| `check_links.py`         | `checked 386 relative links, 0 broken`                                                                                         |

## Câu hỏi cho điều phối

- **Đề xuất `CATALOG` chỉ chọn ứng dụng.** Phạm vi 2.18 cho phép chọn ứng dụng và tùy chọn thêm gói. `QĐ-140c` ghi khi chấp nhận thì IT chọn ứng dụng và gói, trong đoạn mô tả `NEW_APPLICATION`. Với `CATALOG` chỉ có ứng dụng, IT được chấp nhận ở mức ứng dụng hay phải chọn gói trước? `US-05-06` AC-19 hiện chỉ kiểm trường hợp đã có cả ứng dụng và gói.

## `git status --short`

(33 tệp `M` dưới `BE-UserStory/` — README, 16 `epics/EP-*.md`, `src/00-head.md`, `src/99-tail.md`, 13 `src/EP-*.md`, `user-stories-and-epics.md`.)

Kiểm chứng giới hạn ở tài liệu và tệp sinh. R8, đổi gói tại chỗ và chênh lệch code `OFFB-REVOKE-LASTDAY` nằm ngoài phạm vi Đợt 3.
