# Review Đợt 6, Neon sửa lượt R2

Ngày 29/12/2026. Người review: chat điều phối 45, thêm một subagent Opus `high` (Owner cho phép 1 đến 2 trong lượt này).

**Kết luận**

- **Máy chủ (A, B): ĐẠT.** Mọi mục đúng, không còn đột biến sống. Neon bắt đầu lát M được ngay.
- **Tool (C): CHƯA ĐẠT, cần lượt sửa nhỏ R3.** C2 làm hỏng hai ca mà bản 1.5.13 đang đúng, và C1 còn test sẽ đỏ từ 18/01/2027. Prompt: `coordinator/2026-12-29/PROMPT-D6-NEON-SUA-R3.md`.

| #   | Bước                               | Trạng thái | Bằng chứng                                                                                                                                                                                                                                                       |
| --- | ---------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                       | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`                                                                                                                                                |
| 2   | Nhánh, base, SHA cuối              | [x]        | `int/d6-dev` `80b79028f774a7b631eb3ac7bdd0e21715220b27` (base `286bcfc9f`, 13 tệp, +501 −181); `int/d6` `da12508d5f87f9e4002d6af4c4c089fa777935c9` (phần B trên `66b9b4bfc`); Tool `70d26e36cac816d3e39e9cb6c04f8feaa54d2ee1` (base `57ca743`, 13 tệp, +400 −35) |
| 3   | Đọc toàn bộ diff `src/`, `prisma/` | [x]        | Đọc hết cả ba phần. `prisma/` không đổi. Ba lần gộp `80b79028f`, `66b9b4bfc`, `da12508d5` trùng khít `git merge-tree`                                                                                                                                            |
| 4   | Diff test, kỳ vọng bị sửa          | [x]        | Đọc hết. Kỳ vọng cũ bị đổi: VD-13 bỏ `expectedAmount`, `variance` (API không trả) và `matchResult` (prompt cấm khẳng định); bỏ `existingIds`; `attachedBefore` theo ngày; test `c6_1` của Tool xóa sẵn sổ Claude vì C2(b). Đều có lý do                          |
| 5   | Đối chiếu SPEC, GAP                | [x]        | Mục 1, 2. GAP-I4, GAP-88 duyệt. GAP-89: hướng đúng, làm chưa trọn (R3)                                                                                                                                                                                           |
| 6   | Kiến trúc                          | [x]        | `tx` đi hết tới repo; `instantAtWallClock`, `reportingCurrency` là hàm sẵn có; không thêm phụ thuộc giữa module                                                                                                                                                  |
| 7   | Migration                          | [-]        | Không có                                                                                                                                                                                                                                                         |
| 8   | Production wiring                  | [x]        | Route, provider không đổi; `openapi.json` có mô tả 366 ngày. Tool: `_recompute_tool_data_left` được gọi ở lượt thu và lúc lưu lựa chọn                                                                                                                           |
| 9   | Bảo mật, quyền                     | [x]        | Xóa số liệu: không ai xóa được phần của mình hay ngoài phạm vi (đột biến A2a, A3b, A3c). Tên máy, SID không còn trong lịch sử. Tên tài khoản Windows còn ở `PROGRESS-D6-T.md:83`; hai tệp trên `main` cũng có sẵn                                                |
| 10  | ≥ 5 đột biến tự chạy               | [x]        | Máy chủ 15, Tool 14; **cả 29 bị bắt**. Mục 3                                                                                                                                                                                                                     |
| 11  | CI, nightly đúng SHA cuối          | [x]        | CI `52450855158`, `52452327349`; nightly `52450860234`, `52452331528`: xanh, `headSha` khớp. MUT CI: job `mutation` trong nightly xanh. Tool không có CI                                                                                                         |
| 12  | Phản biện độc lập                  | [x]        | Một subagent Opus; phiên chính kiểm từng Required. Chạy chéo khác hãng: không đề xuất, lượt sửa nhỏ                                                                                                                                                              |
| 13  | `git show`, `git grep` đúng SHA    | [x]        | Dùng thay Graphify để so đúng dòng                                                                                                                                                                                                                               |
| 14  | Báo cáo reviewer phụ, nguyên văn   | [x]        | `REVIEW-R2-ADVERSARIAL-OPUS-2026-12-29.md`                                                                                                                                                                                                                       |
| 15  | Báo cáo trung thực                 | [x]        | Mục 4                                                                                                                                                                                                                                                            |
| 16  | Sau khi merge                      | [-]        | Chưa merge vào `dev`                                                                                                                                                                                                                                             |

## 1. Từng mục

| Mục        | Kết quả                                                                                                                                                          |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1 → A6    | Đạt                                                                                                                                                              |
| B1, B3     | Đạt                                                                                                                                                              |
| B2         | Đạt. Bổ sung ở lát M: hai kết quả còn thiếu của route xóa số liệu (403 `AUTHORIZATION.FORBIDDEN`; 200 với `deletedDays: 0`), và câu _chờ `feat/ai-g4-fix`_ đã cũ |
| C1         | Hai test nêu trong prompt đã sửa. **Còn ba test sẽ đỏ trong 60 ngày**, và một chỗ sửa sinh lỗi chập chờn                                                         |
| C2         | (a), (b) đúng như prompt. **Hỏng hai ca khác**, xem R3-1, R3-2                                                                                                   |
| C3         | Đạt. Còn hai chỗ lời báo không khớp thực tế (R3-5)                                                                                                               |
| C4, C5, C7 | Đạt                                                                                                                                                              |
| C6         | Đạt, năm đột biến đều bị bắt                                                                                                                                     |

## 2. Required, đều ở Tool

| Mã R3 | Việc                                                                                                               | Độ chắc                                          |
| ----- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| 1     | Còn dữ liệu cũ nhưng ô trạng thái đang có câu khác (ví dụ _Đã ghi danh._) thì không báo gì. 1.5.13 có báo          | chạy thật ở cả hai bản                           |
| 2     | Sổ `ai-accounts.json` không đọc được, còn email bên trong, mà không báo. 1.5.13 có báo                             | chạy thật ở cả hai bản                           |
| 3     | Báo cáo HTML còn sót: dùng cờ trong bộ nhớ, nên dòng báo treo khi tệp đã hết và mất khi mở lại app                 | chạy thật (vế treo); đọc mã (vế mất)             |
| 4     | Test hết hạn theo ngày: VD-96 từ 18/01/2027, VD-83 và VD-32ca từ 19/01/2027; test EXE gửi lại có thể đỏ ngẫu nhiên | chạy thật với đồng hồ lệch; vế ngẫu nhiên đọc mã |

## 3. Đột biến

**Máy chủ** (Postgres cục bộ; mã gốc 23 integration và 19 unit xanh): bỏ lọc lần giữ của mình; bỏ `tx` ở kiểm quyền và ở `deviceExists`; kiểm rỗng sau khi lọc; bỏ hẳn 403; bỏ chặn tự xóa; KPI-1 ném lỗi khi đã có kỳ; dùng hằng `VND`; bỏ kiểm tiền khác; mốc `90 × 24 giờ`; hạn sớm một ngày; lọc sớm một ngày; bỏ dòng đã chọn ở xem trước, ở nộp; hạn hôm nay là quá hạn. Bốn đột biến sống của lượt trước nay đều đỏ.

**Tool:** năm đột biến C6; năm ở C2; bốn ở C3; đổi thứ tự khóa quyền. Bảng: `tool-dot-bien.txt`.

## 4. Phần đã chạy và chưa làm

- Tool, trọn bộ trừ EXE, với đồng hồ đẩy tới 60 ngày (khung `dich-gio/`; chạy hai đợt vì phiên bị ngắt). Ca đỏ thật: bảng ở mục 2. Chưa rõ: `test_conversations` CLI, VD-53g. Ca đỏ do chính khung, không phải lỗi sản phẩm: `canary` (đã chứng minh: mtime của tệp vẫn theo giờ thật); `agy_hook_health`, VD-73b, `portable_agy_package` (đỏ ngay ở lệch một ngày); `runtime_owner`, `test_startup_removed_outside_app…` (đã biết từ lượt trước); VD-110 (nhiều khả năng cùng nguyên nhân mtime, chưa chứng minh).
- **Không** chạy lại trọn bộ Tool ở giờ thật và 22 test EXE của 1.5.14: dựa vào số Neon báo. Các module bị sửa thì có chạy: xanh.
- Không chạy trọn bộ máy chủ trên máy này: dựa vào CI và nightly.
- Chưa thử test máy chủ khi đồng hồ sang 2027 (#141 còn mở).
- Chưa review phần của Bảo.
