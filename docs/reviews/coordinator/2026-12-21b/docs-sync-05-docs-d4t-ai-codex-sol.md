Đã đồng bộ Docs với PR **#281** và **#280** trên BE `dev` `8e28d5dc8`. Docs vẫn ở `main`, `HEAD` trùng `origin/main`. Không pull, push, commit hay reset.

| Nội dung         | Trước → sau                                                                                                                                                                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ba API đọc usage | **Tối đa 366 ngày → tối đa 1 năm theo lịch.** Ngày cuối bằng ngày bắt đầu cộng 1 năm trừ 1 ngày. Bắt đầu 29/02 thì ngày cuối là 28/02 năm sau. Vượt giới hạn vẫn trả `422 USAGE_OVERVIEW.RANGE_INVALID`, `details.reason = RANGE_TOO_LONG`. |
| Chữ hiển thị     | Sáu nhãn audit R1 đổi “Mở…” → “Tạo…”. Cập nhật mẫu thông báo dùng “seat”, 27 mô tả tham số, `groundsNote` và mô tả kỳ ngân sách. `openedAt = null` khi kỳ còn nháp.                                                                         |
| Trần             | BE nhận ngày ký thiếu chữ “ngày” và hậu tố `đồng` / `VNĐ` / `VND`. Khi cả `year` và `ceilingAmountMinor` đều `NOT_FOUND`, `signedOn` đang `VERIFIED` chuyển sang `NEEDS_CHECK` và giữ giá trị.                                              |
| Hóa đơn          | Dòng có `SL × đơn giá ≠ thành tiền` hạ các ô `VERIFIED` trong ba ô xuống `NEEDS_CHECK`, giữ giá trị. Tổng thuế và thuế từng dòng nhận số âm theo quy tắc của tổng tiền.                                                                     |
| Phân tích        | “Có dùng … đâu mà …” được nhận là phủ định. Khi khớp trích dẫn, BE ưu tiên nguyên văn rồi mới coi nháy đơn cong và thẳng là tương đương.                                                                                                    |

**AI chưa deploy.** Theo `D21-5` của Owner ngày 21/12, AI chỉ deploy một lần khi mọi tính năng AI cùng BE đạt ít nhất 90% ở cả ca thuận và ca lỗi. Lần chấm giữ kín ngày 21/12, Gói 3 chưa đạt ở Hóa đơn và Phân tích.

### Tệp đã sửa

Trong [Figma UI-UX/API-Integration](<D:/FPT/FALL2026/Docs/Figma UI-UX/API-Integration>):

- `README.md`, `catalog/{audit-actions,errors,notifications}.md`, `flows/{ai-assist,ghost-seat-reclaim}.md`, `roles/super-admin.md`
- `tools/annotations/{ai-assist,settings-and-money,usage-ghost-seats}.md`, `tools/glossary/fields.json`, `tools/build-api-docs.mjs`, `tools/test/reference.test.mjs`
- Đã sinh lại `reference/{ai-assist,budgets,personnel-offboarding-notices,personnel-transfers-leaves,settings-and-money,usage-ghost-seats}.md`

[Biên bản Review 3](<D:/FPT/FALL2026/Docs/Requiments/REVIEW 3/NoteGhiAm.md:120>) giữ nguyên lời trích “366 ngày” và có ghi chú đính chính theo #281.

### Kiểm chứng

| Lệnh hoặc phép kiểm                                                                                  | Kết quả                                                                                                  |
| ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `node tools/build-api-docs.mjs --be <snapshot>`, rồi `--check` và `--compare coverage-manifest.json` | Đạt. 505/505 operation có chú thích, 7.537/7.537 dòng field có mô tả, contract của snapshot tương đương. |
| `node --test "tools/test/*.test.mjs"` với `API_DOCS_BE=<snapshot>`                                   | **73/73 đạt**, gồm kiểm giới hạn mới trên cả ba API usage.                                               |
| `git diff --check`, `build_us.py --check`, `check_links.py`                                          | Đạt. User Stories khớp nguồn, 386 link tương đối hợp lệ.                                                 |
| `check-rules.mjs --workspace`                                                                        | Checker báo 567 tệp BE, 4.248 link, 0 lỗi.                                                               |
| Đối chiếu trực tiếp với BE `dev`                                                                     | Khớp 27/27 cặp nhãn và mô tả tham số, 6/6 nhãn audit R1 và 3/3 mô tả lỗi usage `422`.                    |

Reference FE vẫn dùng snapshot đã công bố và ghi rõ phần bổ sung theo `dev`. Kết quả chấm giữ kín được ghi theo thông tin Owner bạn cung cấp, chưa xác minh độc lập.

Cơ chế phê duyệt chặn ghi `Decisions/project-decisions.md` và chặn dọn thư mục kiểm tạm `.docs-sync-281-scratch/`. `D21-5` đã được ghi trong hướng dẫn FE, còn thư mục tạm vẫn hiện là untracked.
