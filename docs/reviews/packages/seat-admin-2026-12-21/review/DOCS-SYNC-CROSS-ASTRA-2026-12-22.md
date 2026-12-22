# Codex (gpt-6.3-astra, high, chỉ đọc) — phản biện chéo đồng bộ Docs seat admin (QĐ-147b) — 22/12/2026 — NGUYÊN VĂN

Đối tượng: 38 tệp chưa commit trên Docs `main` (bản sửa của subagent Sonnet, 22/12).

**Skill đã dùng:** `code-review-and-quality`, `documentation-and-adrs`, `verification-before-completion`.

Đã phản biện chéo trên Docs `main@3dcdec51`, đối chiếu BE `origin/dev@ba9b0165d`, SPEC 1.3, `D21-6`, `D21-11` và PR #286 (`b705aea13`).

**Kết quả: 0 Critical, 7 Required, 3 Optional.** Luật cốt lõi đã được sửa đúng tại `QĐ-147b`, nhưng còn thiếu đồng bộ ở các yêu cầu liên quan, luồng xử lý, seed và metadata.

## 1. Bảng phát hiện

Đường dẫn trong bảng tính từ gốc Docs. `BRD`, `Phạm vi`, `Quy trình` lần lượt chỉ ba tài liệu tương ứng trong `Requiments/`. `SPEC` chỉ bản BE `docs/reviews/packages/seat-admin-2026-12-21/SPEC.md`.

| Mức | Tệp:dòng | Vấn đề | Sửa cụ thể |
|---|---|---|---|
| **Required** | `Decisions/project-decisions.md:270,1465` · `BE-UserStory/src/EP-07.md:530` | Seed đã ghi đúng là dự kiến, nhưng vẫn giữ **1–2 Request** theo D21-6. D21-11 chốt **2 Request và trưởng phòng IT**. Cả ba chỗ đều thiếu phần trưởng phòng IT. | Ghi rõ dự kiến bổ sung trưởng phòng IT với vai `MANAGER` và 2 Request cá nhân của IT Admin đã cấp, dời sang gói seed + tài khoản khẩn cấp. Căn cứ BE `DECISIONS.md:424,429`, `SPEC.md:39–41`. |
| **Required** | `Figma UI-UX/API-Integration/demo/scenarios.md:3,286` · `BE-UserStory/src/EP-13.md:89,99` | Hướng dẫn demo vẫn dùng `NV-ITA2` làm ca `Member on` và hướng dẫn `NV-ITA1` quyết hồ sơ đó. Đây là snapshot VPS 06/12, nhưng chưa có hướng dẫn tương ứng cho seed mới. | Giữ số liệu lịch sử, bổ sung trường hợp sau #286. `NV-ENG3` mở hồ sơ thành viên, `NV-ITA2` vẫn trong roster nhưng không mở hồ sơ, `NV-ENG1` giữ ca hoạt động. BE `usage.ts:21–26`, `seed-rerun.integration-spec.ts:742–758`. |
| **Required** | `Decisions/project-decisions.md:5,8,149,943` · BRD `:92,163,406,672,874,1300` · Phạm vi `:156,279,429` | `QĐ-130d` và nhiều đoạn hiện hành vẫn khẳng định thành viên không ghế thì tự mở hồ sơ, thiếu ngoại lệ `QĐ-147b`. Đặc biệt `FR-4.8` và `FR-3.4c-1` vẫn giữ luật cũ. Sổ yêu cầu gộp sửa đổi vào mã đang có hiệu lực. | Bổ sung ngoại lệ ngay tại `QĐ-130d`, ghi mã sửa trong ngoặc, cập nhật cột sửa mới nhất của nhóm `QĐ-130`. Đồng bộ các FR và phần tóm tắt PP-4 bằng dẫn chiếu `QĐ-147b`. |
| **Required** | `BE-UserStory/src/EP-08.md:80` · `BE-UserStory/src/EP-13.md:75,89,99` · `Diagrams/use-case-diagram/tools/uc_content/A.json:4855` | AC-8 ChatGPT vẫn ghi thành viên không ghế thì mở. `US-13-08` vẫn dùng "mỗi thành viên". AC-6 gộp cả mất vai IT Admin vào kết quả "báo Super Admin", trong khi `QĐ-130e` chỉ yêu cầu báo khi hồ sơ nói về IT Admin. AC-6 cũng chưa phân biệt rõ `MEMBER` và `ACTIVITY`. | Tách ca chỉ có tên, ca không còn đủ điều kiện miễn và ca hoạt động thật không seat. Chỉ báo Super Admin theo điều kiện `QĐ-130e`. Ghi rõ hoạt động thật **không có seat** mở `ACTIVITY`. Căn cứ `SPEC.md:16–23,47–53`, `Decisions/project-decisions.md:944`. |
| **Required** | `Diagrams/use-case-diagram/tools/uc_content/B.json:55,2178,2196–2198` · `use-case-specification.md:3993,4001–4003` · `Requiments/mainflows.md:1940–1953` | UC42 vẫn mô tả mở hồ sơ cho **mọi** thành viên không ghế. Bước 1 mở hoặc gắn thêm bằng chứng, bước 2 IT xem xét, đến bước 3 mới nói không mở. Sổ tay main flow cũng đặt ngoại lệ sau bước mở hồ sơ. Ca hồ sơ cũ vì vậy dễ bị hiểu là vẫn cập nhật evidence. | Đưa điều kiện miễn vào bước đối chiếu trước khi mở hồ sơ. Khi được miễn, không tạo evidence `MEMBER`, không sửa evidence cũ, không tự đóng. Giữ *Báo nhầm* ở bước xử lý hồ sơ đã mở. Căn cứ `SPEC.md:16–23,48`. |
| **Required** | `Diagrams/specs/SBF-08.json:44,62–69,210–222,294` · `Diagrams/supporting-business-flows/manifest.json:2372–2386` · `Diagrams/specs/MF-5.json:103,793,908` · `MF-5-L0.json:51` | Hình SBF-08 vẫn hỏi `Member Matched to a Seat?`. Admin được miễn không có seat nên nếu đọc riêng hình sẽ đi `[no match]` tới mở hồ sơ. Mô tả nhánh này cũng chưa loại ngoại lệ. MF-5 tiếp tục ghi không ghế là mở. | Đổi câu hỏi và guard để thể hiện khớp quyền **hoặc thuộc diện miễn**. Bổ sung `QĐ-147b` tại `d_res`, giữ nguyên ID và topology nếu phù hợp, đồng bộ manifest, Markdown, draw.io và PNG. Sửa câu dẫn từ MF-5. Căn cứ `rules/synchronization.md:22–26`. |
| **Required** | `Diagrams/specs/SBF-08.json:4–5,12,283` · `Diagrams/supporting-business-flows/SBF-08-vendor-account-reconciliation.md:3` · `Diagrams/index.md:3` · `Diagrams/use-case-diagram/tools/uc_model.py:28–35` | SBF-08 khai `version=4.1`, ngày 21/12, nhưng revision/status ghi 4.2 ngày 22/12. Index tổng ghi đồng bộ tới `QĐ-147` ngày 04/12. Bộ UC vẫn khai BRD 4.20, phạm vi 2.16, US 0.21, `QĐ-135`. | Sửa metadata nguồn SBF-08 thành 4.2 ngày 22/12. Rà `Diagrams/specs/catalog.json:2–3`, `Diagrams/tools/build_index.py:271–274` và baseline UC. Ghi đúng phạm vi đã đồng bộ, tránh tuyên bố toàn bộ sơ đồ đã cập nhật nếu chưa kiểm đủ. |
| **Optional** | `Diagrams/supporting-business-flows/manifest.json:5952–5957,6239,6316–6321` · `supporting-business-flows/index.md:168–172,268,309,320` | Nợ coverage có từ trước. Manifest ghi `US-13-08` có 5 AC, thực tế 6. `US-07-14` ghi 10, thực tế 14. Tổng 163 Story/2.107 AC, trong khi canonical là 162/2.075. `US-12-09` đã retired nhưng còn trong coverage. | Làm mới coverage từ canonical. Phép so độc lập tìm thấy 25 Story lệch số AC và một Story thừa. Xem `BE-UserStory/user-stories-and-epics.md:669–670,1762`, `src/EP-12.md:356`. |
| **Optional** | `Diagrams/use-case-diagram/tools/uc_content/A.json:4855,4918–4938` · `use-case-specification.md:2953,2988` · `use-case-traceability.md:48` | UC23 đã dùng `QĐ-147a/b` trong nội dung, nhưng danh sách quyết định riêng và bảng truy vết chưa có hai mã này. | Thêm hai mã vào `decisions` của UC23 rồi sinh lại. Generator lấy các mã tại `uc_build.py:340–341,1070`. |
| **Optional** | `Requiments/mainflows.md:1,4` · `Diagrams/specs/SBF-08.json:44,383` · `Decisions/project-decisions.md:1461–1472` · Phạm vi `:15–24` | Sổ tay vẫn ghi 21/12 dù viện dẫn các bản 22/12. SBF viết thường "quyền theo vai" sau dấu chấm, dùng "bỏ hồ sơ" dễ hiểu thành xóa hồ sơ cũ. Lịch sử ghi 5 lượt nhưng thực tế sổ QĐ có 8 dòng, phạm vi cũng vượt 5. | Cập nhật ngày, viết hoa đầu câu, đổi thành "không mở hồ sơ thành viên mới". Chỉnh tiêu đề hoặc số dòng lịch sử theo quy ước `QĐ-100f` tại `project-decisions.md:1129`. |

## 2. Đối chiếu năm luật nghiệp vụ

| Luật | Kết quả | Bằng chứng |
|---|---|---|
| Admin đã khai, còn làm việc, đúng ứng dụng, chỉ có tên | Đúng tại nguồn chính | `Decisions/project-decisions.md:271`, `BE-UserStory/src/EP-13.md:99`, BE `plan-usage.repo.ts:44–80`, `plan-facts.service.ts:83–92,115–119` |
| Đã nghỉ, bị chặn, mất vai vẫn mở | Đúng về điều kiện mở | `Decisions/project-decisions.md:271`, BE `SPEC.md:19–20,53` |
| Có hoạt động thật không seat vẫn mở hồ sơ hoạt động | Đúng tại QĐ, cần làm rõ ở AC và sơ đồ | `project-decisions.md:271`, BE `vendor-import-people.service.ts:228–258`, `SPEC.md:49` |
| Hồ sơ cũ không tự đóng, giữ *Báo nhầm* | Đúng tại QĐ và AC-6, UC42 còn mâu thuẫn thứ tự | `project-decisions.md:270–271`, `EP-13.md:82,99`, `B.json:2196–2198` |
| Seed hiện hành và seed dự kiến | Chưa đủ | BE `SPEC.md:39–41`, `seed-rerun.integration-spec.ts:742–758`, Docs `EP-07.md:530`, `demo/scenarios.md:286` |

## 3. Phiên bản và quy ước sổ

| Tài liệu | Kết quả |
|---|---|
| Sổ QĐ | `QĐ-147b` đúng thứ tự, câu đầu đã ghi ngày 22/12, bảng tra nhanh nhóm 147 đúng `2 / 0 / 0`, có dòng lịch sử. `project-decisions.md:4,166,270–271,1465` |
| BRD 4.26 | Đúng tại `:5,17` |
| Định nghĩa phạm vi 2.21 | Đúng tại `:3,19` |
| Quy trình 1.19 | Đúng tại `:5,9` |
| US v0.25 | Đúng tại `BE-UserStory/README.md:13`, `src/00-head.md:8`, `src/99-tail.md:432`, `user-stories-and-epics.md:8,2342` |

Tìm toàn repo chưa thấy câu còn khẳng định **seed hiện hành đã có 1–2 Request admin**. Các chỗ liên quan tại `EP-07.md:530` và `project-decisions.md:270` đã ghi dự kiến. Vấn đề còn lại là số lượng và thành phần seed.

Các câu luật cũ dạng tổng quát còn xuất hiện tại `Quy trình:1016,1085,1252,1421`, `mainflows.md:123,1121,1207` và `Requiments/Các câu hỏi có thể sảy tới.md:65`. Nên bổ sung cùng ngoại lệ khi xử lý Required thứ ba.

## 4. Lệnh kiểm chứng thực chạy

| Lệnh | Kết quả |
|---|---|
| `git --no-optional-locks status -sb` | `main...origin/main`, 39 mục báo sửa. Riêng `Diagrams/supporting-business-flows/index.md` có nội dung trùng HEAD và không có diff. |
| `git diff --shortstat` | **38 files changed, 92 insertions(+), 80 deletions(-)** |
| `git diff --check` | **PASS**, không có lỗi whitespace |
| `git show origin/dev:docs/reviews/packages/seat-admin-2026-12-21/SPEC.md` | Đã đối chiếu bản 1.3, đặc biệt dòng 16–23, 39–41, 47–54 |
| `git show origin/dev:docs/reviews/coordinator/2026-12-13/DECISIONS.md` | Đã đối chiếu D21-6 dòng 424, D21-11 dòng 429 |
| `git show b705aea13` và `git merge-base --is-ancestor b705aea13 origin/dev` | Xác nhận #286 thuộc `origin/dev` |
| `git grep -nIiE` toàn repo với các cụm admin, seed, `NO_ASSIGNMENT`, `NV-ITA2`, `NV-ENG3`, phiên bản cũ | Đã rà cả nguồn và bản sinh, phát hiện các vị trí trong bảng |
| `python -I -B -X utf8 BE-UserStory/tools/build_us.py --check` | **parity: OK** — 205 Story, 162 đang dùng, 2.075 AC |
| `python -I -B -X utf8 Diagrams/use-case-diagram/tools/uc_build.py --check` | **uc_build parity: OK** |
| `python -I -B -X utf8 Diagrams/use-case-diagram/tools/uc_check.py` | **124 checks, 0 failed** |
| `python -B -X utf8 tools/flowkit.py check "specs/SBF-08.json"` từ `Diagrams/` | **1 ok / 0 fail** — 13 node, 13 cạnh, 0 giao cắt, chữ 9,9 pt |
| `python -B -X utf8 tools/build_index.py --check` từ `Diagrams/` | **OK** cả `index.md`, `supporting-business-flows/index.md`, `open-items.md` |
| So sánh JSON và coverage bằng Python trong bộ nhớ | 8/8 bước SBF-08 khớp `what` và `sources` giữa spec/manifest, ID và cạnh giữ nguyên. Coverage lệch như Optional phía trên. |

Đã mở xem trực tiếp PNG SBF-08 hiện có. Checker xác nhận bản sinh khớp nguồn, kể cả XML nhúng trong PNG theo `Diagrams/tools/flowkit.py:1596–1612`. Những lỗi ngữ nghĩa nêu trên vẫn tồn tại dù checker xanh.

**Giới hạn:** Không chạy seed, integration test BE hay render lại hình. Không ghi tệp, commit, push, stash hoặc checkout. Chưa thể xác nhận dữ liệu VPS đã chuyển sang seed của #286.

**ĐẠT SAU KHI SỬA**
