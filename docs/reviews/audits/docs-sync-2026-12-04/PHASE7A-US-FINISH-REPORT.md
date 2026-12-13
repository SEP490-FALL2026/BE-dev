# PHASE7A-US-FINISH-REPORT — hoàn thiện User Stories v0.21 (05/12/2026)

**Skill đã đọc/dùng:** `docs-sync-check` (Docs `.claude/skills`, quy trình đồng bộ tài liệu + bộ checker) · `superpowers:verification-before-completion` (mọi số dưới đây lấy từ lệnh chạy sau lần sửa cuối).
Rules đã đọc: Docs `CLAUDE.md`, `rules/README.md`, `context.md`, `authoring.md`, `synchronization.md`, `domain-guardrails.md`, `BE-UserStory/README.md`, `tools/build_us.py`; sổ QĐ (mục 3 `QĐ-120`→`QĐ-135n`, mục 5); `OWNER-ANSWERS.md`; `PHASE5-US-REPORT.md`; audit `Docs/Reviews/us-audit-2026-11-25/REPORT.md`.

**Diễn biến:** đã mở 8 fork theo Epic; điều phối yêu cầu dừng vì hạn mức → fork bị ngắt sau vài phút, đã ghi một phần vào `src/EP-01, 03, 04, 05, 07, 12, 16` (255 dòng thêm/225 bớt). Phần đó **giữ** (không làm lại), chỉ kiểm bằng checker + scanner, **chưa đọc duyệt từng câu**. Phần còn lại tôi tự làm, ưu tiên Story của 5 MF (EP-03/05/06/07/12).

## 1. Kết quả

| Hạng mục | Số |
| --- | --- |
| Commit (Docs, local, chưa push) | **`a5bd49a`** — 33 file (BE-UserStory/** + `Diagrams/use-case-diagram/use-case-traceability.md` sinh lại bằng `uc_build.py` vì đổi AC) |
| Story | 205 mã · 163 đang dùng (156 `BASELINED`, 4 `DEFERRED`, 3 `RESEARCH-DEPENDENT`) · 42 `RETIRED` — không đổi |
| AC đang dùng | 2045 → **2095** (+51 AC mới, 1 AC chuyển `(bỏ)`, ~103 dòng AC viết lại) |
| Phiên bản | giữ **0.21 — draft**; ghi "Hoàn thiện 05/12/2026" ở header `00-head`, Phụ lục 3 (dòng 0.21), F.4 (dòng EP-13 đổi tên), README |

### 1.1 Câu luật cũ viết lại (chỉ Story/AC đang dùng; dòng *Trạng thái*, AC `(bỏ)`, ngoặc lịch sử để nguyên)

Tôi tự sửa ~190 chỗ (+ phần fork). Scanner cụm từ luật cũ **không** kèm dấu hiệu luật hiện hành: trước lượt hàng trăm → sau **18**, đã đọc từng chỗ: còn lại là cờ *ngoài quy trình* của **sổ số seat** (hiện hành, `QĐ-125g`), câu Open question/lịch sử, "Thay bản tóm tắt" của AI — không phải luật cũ.

| Nhóm | Chỗ sửa chính |
| --- | --- |
| Bản tóm tắt hằng tháng (`QĐ-121j`) | `US-12-15` (Persona, BR, dòng 7/58/74, AC-6, AC-28 viết lại, `TS-28`, `TS-40` bỏ), `US-11-03`, `US-11-04`, `US-11-08` (4 chỗ), `US-12-19`, `US-12-21`, `US-01-07` |
| Chốt số tháng (`QĐ-122a`, `QĐ-124f`) | `US-12-15` (BR, dòng 91, AC-41), `US-12-21` (AC-1, 2, 4, 6, 8, `TS-2`), `US-06-06` (4 chỗ *chốt tháng 12*), `US-12-20` |
| *Bổ sung/Trả lại/Giảm Trần*, Người duyệt chi duyệt điều chỉnh (`QĐ-122b`, `122j`) | `US-12-15` dòng 92 → *Chuyển đã thực hiện*, `US-12-21` (AC-1, AC-8, `TS-9`, `TS-11`), `US-03-15` (3 chỗ) |
| Ngoài quy trình/`BM-07`/`SBF-07a`/thực thi lại (`QĐ-130a`, `130b`, `129j`) | `US-12-12` **viết lại cả Story** (3 nguồn của dòng *Chưa phân bổ Cost Center*), `US-01-12` (`BM-07` → đã bỏ), `US-07-05` (dòng 8, AC-11, `TS-7`), `US-07-07` (Phạm vi quyền, bảng, AC-16, `TS-7/12/16`), `US-03-06`, `US-06-01`, `US-08-06`, `US-15-05`, `US-15-06`, `US-02-05`, `US-01-02` |
| Shadow IT/discovery/`ACCOUNT_COUNT` | `US-14-04`, `US-14-05` (*discovery* → *danh sách thành viên workspace*), `US-04-16`, `US-14-07` |
| Quyền theo vai thu gọn (`QĐ-121b`) | `US-07-14` (Business value, Preconditions, Alternative, BR, Source, `TS-8/9` bỏ, `TS-10→12` mới), `US-04-16`, `US-07-15`, `US-04-14`, `US-12-12` |
| `K1` ≤ 9 tháng → 1–12 (`QĐ-129f`) | `US-11-09` (2), `US-07-13`, `US-12-21`; `K1` năm chỉ còn quyền cũ: `US-06-06`, `US-07-05`, `US-11-09` |
| Khác | `US-02-05` AC-7 cột cờ máy (`QĐ-121i`); `US-06-19` dự phòng số tự do (`QĐ-123a`); `US-12-12` AC-4 chi phí nội bộ (`QĐ-121h`); `US-15-06` "hai tính năng AI" → ba (`QĐ-133`, vẫn `DEFERRED`) |
| Lỗi cấu trúc phát hiện thêm | `US-12-15` có **hai AC-41** (lượt v0.21 thêm trùng số) → AC v0.21 đổi thành AC-43, AC-44, sửa dẫn chéo ở `US-11-09`, thêm `TS-43/44` |

### 1.2 Trích mã bị thay (mục 5 sổ QĐ)

| | Trước | Sau |
| --- | --- | --- |
| Nhãn *(đã thay bởi … — v0.21)* trong Story đang dùng | 53 | 6 — chỉ ở dòng bảng đã `(bỏ)` của `US-07-07` và tiêu đề `US-07-14` (giữ anchor) |
| 26 mã mới bị thay, trích ngoài ngoặc chú thích | 20 (sau fork) | **0 câu nêu luật** — 18 còn lại là chú thích "thay `QĐ-x`" hoặc dòng bảng đã bỏ |
| Mọi mã bị thay, trích ngoài ngoặc chú thích | 110 | 91 — đã đọc: dạng "`QĐ-115c` (thay `QĐ-111r`)", "`QĐ-110g` (… — thay `QĐ-63a`)" hoặc mã kèm nhãn *(thay toàn bộ bởi …)*; đã đổi các câu còn nêu luật (`QĐ-111r`→`115c`, `77g`→`113d`, `50c`→`111y`, `63a/63b`→`110g`, `100h`→`123a`, `116ad`→`115m`, `49e/61e`→`115ae`) |

### 1.3 AC mới (51; fork ghi 22, tôi ghi 29)

Tôi ghi: `US-07-10` AC-12 (`121d`) · `US-06-15` AC-22→24 (`122g`, `122k`, `124k`) · `US-06-06` AC-28, 29 (`123f`, `133h`) · `US-06-12` AC-37 (`124g`) · `US-06-14` AC-25 (`126c`) · `US-06-16` AC-13, 14 (`126d`, `126e`) · `US-05-14` AC-25 (`124c`) · `US-12-16` AC-25, 26 (`124e`, `129i` — tính lại tháng cũ *(sau demo)*) · `US-12-18` AC-15 (`124j`) · `US-12-19` AC-10 (`125f`) · `US-04-16` AC-7 (`125g`) · `US-04-12` AC-22 (`130h`) · `US-03-13` AC-22 (`125c`) · `US-07-15` AC-12 (`125d`) · `US-02-05` AC-24 (`125i`) · `US-09-10` AC-8 (`126g`) · `US-09-03` AC-13 (`131i`, chữ Tool *(sau demo)*) · `US-15-10` AC-5 (`128l`, `133f`) · `US-15-05` AC-25 (`133n`) · `US-01-13` AC-10 (`133d`) · `US-01-01` AC-28 (`135a`) · `US-12-06` AC-15, 16 (`135b`, `130g` — chưa hiện thực, tính thủ công) · `US-14-04` AC-6 (`135h`). Mỗi AC có Given/When/Then số cụ thể, `TS-n`, mã vào *Business rules* và *Source traceability*, ghi chú ở *Trạng thái*.
Fork ghi (trước khi dừng) các mã: `121g`, `124a`, `124b`, `124d`, `124i`, `125m`, `125n`, `125o`, `126f`, `128b`, `129j`, `130c`, `134a`, `135e`, `135f`, `135g` (đã kiểm bằng scanner phủ mã; chưa đọc duyệt câu).
**Phủ mã sau lượt:** mọi mã `QĐ-121a`→`QĐ-135j` có trích trong Story/AC đang dùng, trừ `QĐ-135k`→`135n` (luật bộ sơ đồ/ERD/FDD — không phải chức năng, không thêm AC) và các chữ cái để trống có chủ ý (`122i`, `126a`, `126i`, `128i`, `131j`, `135d` — không trích).

## 2. Audit US 25/11 (150 phát hiện)

| Kết quả | Số | Mã |
| --- | --- | --- |
| **Xử lý** (có nhãn *audit US 25/11* trong nguồn) | 37 | X-1, X-2 (`US-02-02` AC-21/`TS-16` theo `QĐ-120j`; `US-05-02` AC-14 do fork), EP01-1, EP01-2, EP03-1, 2, 5, 6, 9, 10, 11, 15, EP04-1, 10, 11, 13, 17, EP06-2, EP07-1, 2, 4, 5, 7, 8, EP09-1, EP11-5, EP12-2, 5, 6, 7, 10, 11, 18, 19, 23, 25, EP14-1 |
| **Bỏ qua — lỗi thời** | 18 | EP13-1→8 (`US-13-03`, `US-13-05` `RETIRED` — `QĐ-130a/b`) · EP03-3 (trần 10 ngày bỏ — `QĐ-121e`) · EP03-4, EP07-3, EP12-17, EP12-27 (`K1` năm khai mới bỏ, chỉ còn quyền cũ — `QĐ-129f`) · EP07-6 (`US-07-06` `RETIRED`) · EP12-21 (`US-12-11` `RETIRED`) · EP12-22 (`US-12-14` `RETIRED`) · EP07-10 (`ROLE_RIGHT` nay là bản thu gọn *(sau demo)* — `QĐ-121b`) · EP11-7 (mốc thông báo đã có luật `QĐ-129d`, `QĐ-135j`, `US-11-09` AC-11→15) |
| **Còn mở — cần Owner** | 10 | EP01-8, EP03-18, EP04-9, EP04-12, EP06-4, EP06-9, EP08-4, EP09-6, EP09-7, EP12-12 (sổ hiện hành chưa trả lời) |
| **Còn mở — chưa làm** (dừng fork/hạn mức) | 85 | EP01-3→7, 9→11 · EP02-1→5 · EP03-7, 8, 12→14, 16, 17, 19→21 · EP04-2→8, 14→16, 18→21 · EP06-1 (một phần: chữ *chốt tháng 12* đã sửa), 3, 5→8, 10, 11 · EP07-9, 11 · EP08-1→3, 5 · EP09-2→5, 8→12 · EP10-1→4 · EP11-1→4, 6 · EP12-1, 3, 4, 8, 9 (một phần), 13→16, 20, 24, 26 · EP14-2→5. Đa số là THIẾU/AY có căn cứ `QĐ-120a`→`120p` (W2E/W3 nay đã vào sổ) |

## 3. Output checker (chạy sau lần sửa cuối, gốc `Docs`)

```text
python -X utf8 -B BE-UserStory/tools/build_us.py --write  → wrote index + 16 epic files
python -X utf8 -B BE-UserStory/tools/build_us.py --check  → parity: OK
  report: stories 205, live 163, acs 2095, missing_fields {}, dup_ids [], wfuf_active {}, uncovered_fr []
python -X utf8 -B BE-UserStory/tools/us_tools.py check-refs BE-UserStory/epics/*.md
  → checked 1294 node refs (908 active MF/SBF/CTX, 386 legacy WF/UF), 0 problems
python -X utf8 -B BE-UserStory/tools/check_links.py BE-UserStory/user-stories-and-epics.md BE-UserStory/epics/*.md BE-UserStory/README.md
  → checked 401 relative links, 0 broken
cd Diagrams/use-case-diagram/tools && uc_build.py --check → lần đầu FAIL (use-case-traceability.md lệch do AC mới)
  → chạy uc_build.py (sinh lại), build_us.py --write lại → uc_build parity: OK
uc_check.py → checks: 123  failed: 0
Kiểm mã QĐ trích trong src/*.md (script tạm): unknown codes: {}; không trích 122i/126a/126i/128i/131j/135d; không còn mã W2E-*/W3-*
Kiểm trùng số AC trong mỗi Story: 0
```

## 4. Còn mở

1. 85 phát hiện audit chưa làm + 10 câu Owner (mục 2).
2. Phần fork ghi (7 file) **chưa đọc duyệt từng câu** — nên cho một reviewer đọc `git show a5bd49a -- BE-UserStory/src/EP-01.md EP-03.md EP-04.md EP-05.md EP-07.md EP-12.md EP-16.md`.
3. Story đang dùng chưa rà kỹ ngoài scanner: EP-08, EP-09, EP-10, EP-13, EP-15, EP-16 (scanner sạch nhưng không đọc toàn văn).
4. 91 trích mã bị thay còn lại đều ở dạng chú thích "thay …"; nếu Owner muốn sạch hẳn cần một lượt gỡ chú thích lịch sử khỏi *Business rules*.
5. Tiêu đề `US-07-14` còn chữ `QĐ-104g` *(đã thay bởi `QĐ-121b`)* — giữ để không đổi anchor.
6. Commit có thêm `Diagrams/use-case-diagram/use-case-traceability.md` (tệp sinh, chỉ đổi dải AC/mã trích) — ngoài `BE-UserStory/**` nhưng bắt buộc để `uc_build --check` xanh.
