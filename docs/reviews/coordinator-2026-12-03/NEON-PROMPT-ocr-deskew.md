# Prompt cho Neon — hoàn tất nhánh `fix/ocr-deskew` (AI service)

> **Người làm: ĐÃ XONG 03/12 — PR AI-SERVICE #5, không giao lại**

> Owner dán nguyên văn phần dưới vào Neon.

---

Bạn làm việc trên repo AI service Python `D:/FPT/FALL2026/Code/AI-module-SEP` (FastAPI chạy trên Modal, OCR bằng Tesseract trong `src/ai_service/invoice_ocr.py`). Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## Bối cảnh

- E2E AI thật ngày 02/12: hai ảnh hóa đơn **nghiêng 3°** (`ocr-02`, `ocr-05` trong `D:/FPT/FALL2026/NOTE MD/e2e-w5/w8/data/ocr/`, xem `manifest.json`) bị OCR đọc sai ô: đơn giá = tổng tiền, số lượng = 1 thay vì 5.
- Nhánh `fix/ocr-deskew` (commit `41e300f`, đã push) thêm bước chỉnh nghiêng, nhưng **review Opus chặn merge**. Đọc đủ báo cáo: `C:/Users/Asus/AppData/Local/Temp/claude/cb9d99d994b36370/eef5c56f-e372-415e-a090-87ee98782b74/scratchpad/REVIEW-OCR-DESKEW-opus.md`. Script thử của reviewer (`exp1`–`exp4.py`) nằm cùng thư mục.
- **Working tree hiện đang dở** (agent trước bị ngắt): đã stage việc gỡ prompt v2 về v1 (đổi tên `invoice_extraction_v2.py` ⟹ `invoice_extraction_v1.py`, fixture, MANIFEST, test, `app.py`, `app_v2.py`, `eval/smoke_w5.py`, README); `invoice_ocr.py` có sửa chưa stage. Chạy `git status` và `git diff` để nắm trước khi làm tiếp. Không `reset --hard`, không bỏ thay đổi khi chưa hiểu.

## Việc phải làm

1. **Gỡ hẳn thay đổi prompt khỏi nhánh** (quyết định điều phối 03/12): nhánh giữ `inv-prompt-v1`, module, fixture, MANIFEST, test, README, eval giống `main`. Kiểm bằng `git diff main...HEAD -- src/ai_service/prompts tests/fixtures` phải rỗng. Luật "unitPrice null khi chỉ có thành tiền" sẽ làm ở gói khác.
2. **F1 — sửa thuật toán ước góc** (`estimate_skew`): sau khi xoay thì cắt bỏ lề (theo `sin 10°`) để vùng tô nền không làm sai điểm; chấm điểm bằng **tổng bình phương hiệu giữa hai hàng kề nhau** (như bản thử của reviewer). Tinh chỉnh để không xoay nhầm bảng có kẻ dọc và trang chỉ có một dòng chữ.
3. **F4:** chỉ xoay khi còn trong ngân sách thời gian (`stop_at`); nếu ảnh sau xoay có cạnh > 4000 px thì `thumbnail` lại. Giữ timeout OCR 20 s, giới hạn bộ nhớ worker 1 GiB.
4. **F5 — test:** thêm ca ảnh chụp trên nền bàn (nền xám ~120, nhiễu, blur, ±3°), trang có logo/con dấu đậm nghiêng 3°, bảng kẻ dọc, trang một dòng, nhánh hết ngân sách, PDF scan đi qua deskew. Đổi tên test `..._kept_in_memory_bounds` (không đo bộ nhớ). TDD: test đỏ trước khi sửa.
5. **F8:** README ghi đúng ngân sách tính theo trang; `fillcolor` theo mode ảnh.
6. **F2 — bằng chứng Tesseract thật:** máy local không có Tesseract. Dựng bằng Docker (bật Docker Desktop trước), ví dụ image `python:3.12-slim` + `apt-get install -y tesseract-ocr tesseract-ocr-vie`, mount repo, cài deps theo `pyproject.toml`, rồi:
   - chạy **đủ** `pytest` trong container, kể cả test cần Tesseract;
   - chạy script đo trên các ảnh trong `NOTE MD/e2e-w5/w8/data/ocr/` (theo `manifest.json`): góc ước được và văn bản OCR **trước (main) / sau (nhánh)**. Tiêu chí: ocr-02, ocr-05 đọc đúng hơn; các ảnh đang đúng không tụt.
   - Lưu bảng kết quả vào `eval/reports/2026-12-03-ocr-deskew.md` (không chép dữ liệu cá nhân).

## Ràng buộc

- Chỉ sửa trong repo AI-module-SEP, nhánh `fix/ocr-deskew`. Không thêm dependency nặng (repo/image chưa có numpy/OpenCV — chỉ Pillow).
- Commit nhỏ, message tiếng Anh, không attribution. Push nhánh. **Không** merge, **không** mở PR, **không** `modal deploy`.
- `ruff check`, `ruff format --check` sạch.

## Báo cáo lại cho điều phối (Claude)

Hash commit; `git diff --stat main...HEAD`; bảng góc + kết quả OCR từng ảnh (main vs nhánh); kết quả pytest trong Docker (pass/skip/fail); việc còn lại.
