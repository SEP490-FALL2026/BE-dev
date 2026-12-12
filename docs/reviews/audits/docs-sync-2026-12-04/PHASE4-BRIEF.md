# Giai đoạn 4 — vẽ lại sơ đồ: brief chung cho mọi nhóm (04/12/2026)

## Nguồn luật (thứ tự căn cứ)
1. `D:/FPT/FALL2026/Docs/Decisions/project-decisions.md` (tới `QĐ-135n`, commit `12e9a2c`); mục 5 = mã bị thay — không vẽ luật đã thay.
2. BRD 4.20 `D:/FPT/FALL2026/Docs/Requiments/BRD - … .md`, `Định nghĩa phạm vi & nghiệp vụ.md` 2.16, `mainflows.md`, `Quy trình và chính sách theo main flow.md`.
3. Trong thư mục này: `OWNER-ANSWERS.md` (**thắng mọi khuyến nghị**; có **Luật vẽ sơ đồ** 6 điểm và "Điểm giai đoạn 4"), `DOCS-SYNC-PLAN.md` §3.3–§3.10 (tác động theo nhóm), `PHASE3C-FIX-REPORT.md`.
4. Code thật khi cần trạng thái/bảng: `D:/FPT/FALL2026/Code/coord-1204/prisma/models/*.prisma`, `src/` (= `origin/dev`).
5. Rules Docs: `D:/FPT/FALL2026/Docs/CLAUDE.md`, `rules/README.md`, `rules/context.md`, `rules/authoring.md`, `rules/synchronization.md`; mỗi thư mục sơ đồ có guide/README riêng — đọc trước khi vẽ.

## Luật vẽ (bắt buộc — reviewer Opus kiểm từng điểm trên ảnh)
Theo `OWNER-ANSWERS.md` mục "Luật vẽ sơ đồ": dây rõ, không cắt khối, ít giao nhau, nhãn không đè; khối không chồng, căn lưới; chữ ngắn rõ đúng thuật ngữ hiện hành, không bị cắt; **không ký tự lạ** (emoji, escape `&#…;`, ⟹ thay mũi tên…); **đúng chuẩn loại sơ đồ**; **xuất PNG và mở xem ảnh bằng Read** trước khi báo xong. Ngôn ngữ trên hình: giữ quy ước bộ hiện tại (`QĐ-105d`: tên động từ + đối tượng tiếng Anh; mô tả tiếng Việt ở `.md` kèm).

## Công cụ (Windows, Git Bash)
- Python: `python -X utf8 -B …` (không có `python3`). Không sửa tay file sinh ra — sửa spec/model rồi build lại.
- Main flow/SBF: `cd D:/FPT/FALL2026/Docs/Diagrams && python -X utf8 -B tools/flowkit.py build "specs/<file>.json" --png`, `tools/flowkit.py check "specs/*.json"`; index `tools/build_index.py --check`. JSON spec không round-trip qua `json.dumps` — sửa text, kiểm bằng `json.loads`.
- PNG từ `.drawio`: `python -X utf8 -B D:/FPT/FALL2026/Docs/Diagrams/tools/drawio_png.py …` (draw.io CLI `-e` cắt ảnh — đừng dùng thẳng).
- FDD: `functional-decomposition-diagram/build_fdd.py --png --check` (nguồn `function-tree.json` + `fdd-code-map-v8.json`).
- Context: `context-diagram/tools/build_context_diagram.py`.
- Use case: `use-case-diagram/tools/uc_build.py`, `uc_check.py`, `uc_diagram_build.py` (đọc `tools/README.md`, `RuleDrawUsecase.md`, `use-case-drawing-guide.md`).
- ERD: theo `ERD/README.md` (Conceptual: `generate-conceptual-erd.py` → `build-conceptual-md.py --check` → `export-erd-png.py conceptual` → `check-erd-consistency.py`; Logical: `logical_erd_model.py` + `generate-logical-erd.py --check` → `export-logical-erd.py --verify` → `check-logical-erd.py`; định tuyến `erd_drawio.py`). Script không có help coi mọi tham số là đầu ra — chỉ `--check` an toàn.
- Dòng: giữ kiểu xuống dòng của file (dùng `newline=''`/bytes khi ghi bằng Python).

## Ranh giới
- Chỉ sửa file **thuộc nhóm của bạn** (ghi trong prompt). Nhóm khác chạy song song. Thấy cần sửa file nhóm khác ⟹ ghi vào báo cáo, không sửa.
- Không commit, không push. Không đụng `Research-AI/archive/*` (đang bị xóa chưa commit — của Owner).
- Không sửa sổ QĐ/BRD; thấy sơ đồ buộc phải khác tài liệu ⟹ ghi vào báo cáo.

## Báo cáo
`D:/FPT/FALL2026/Code/coord-1204/docs/reviews/audits/docs-sync-2026-12-04/PHASE4-<nhóm>-REPORT.md`: file đã sửa/tạo/xóa; mỗi sơ đồ: luật/QĐ áp, đường dẫn PNG, tự kiểm 6 điểm luật vẽ (đạt/không + chỗ còn kém); output checker thật; phần chưa làm/còn mở. Câu trả lời cuối ≤ 12 dòng.
