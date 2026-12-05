# PHASE5-US-REPORT — User Stories v0.21 theo `QĐ-121` → `QĐ-135n` (04/12/2026)

**Skill đã đọc và dùng:**

| Skill | Mục đích |
| --- | --- |
| `agent-skills:documentation-and-adrs` (thay `docs-sync-check`: skill này không có trong danh sách của phiên) | Giữ quy ước mã, nguồn có thẩm quyền, quy ước `RETIRED`/AC `(bỏ)` của repo |
| `superpowers:verification-before-completion` | Mọi kết luận dưới đây có output checker chạy lại sau lần sửa cuối |

Rules đã đọc: Docs `CLAUDE.md`, `AGENTS.md`, `rules/README.md`, `context.md`, `authoring.md`, `synchronization.md`, `domain-guardrails.md`, `implementation.md`; `BE-UserStory/README.md`, `tools/build_us.py`, `us_tools.py`; sổ QĐ (149 mã `QĐ-121`→`QĐ-135n`, mục 5); `DOCS-SYNC-PLAN.md` §3.11; `OWNER-ANSWERS.md`; `PHASE4-G1/G2A/G2B/G4-REPORT.md`; spec `MF-*`, `SBF-*`, `fdd-code-map-v8.json`; Prisma `budgets.prisma` (đề nghị *Chuyển*, `APPROVED_AWAITING_ISSUE`).

Không commit, không push. Không chạy `uc_build.py`. Lượt bị ngắt một lần vì giới hạn API giữa lúc sửa EP-06; phần đã ghi đĩa được kiểm bằng `git diff`, không làm lại.

## 1. File đã sửa

- Nguồn (sửa tay): `Docs/BE-UserStory/src/00-head.md`, `99-tail.md`, `EP-01.md` → `EP-16.md` (đủ 16 epic), `Docs/BE-UserStory/README.md` (dòng phiên bản).
- Sinh lại bằng `build_us.py --write`: `user-stories-and-epics.md`, `epics/EP-01.md` → `EP-16.md`.
- **Không** sửa `src/uc-trace.json`. Tệp này đổi trong lúc tôi làm do nhóm UC chạy `uc_build.py` song song: họ đã ánh xạ `US-06-21` → `UC82`, `US-06-22` → `UC20`, bỏ `US-07-06`, và thêm các Story mới khác.
- Phiên bản: **0.20 → 0.21 — draft**, 04/12/2026. Có dòng Phụ lục 3 (`99-tail.md`), metadata ở `00-head.md`, dòng EP-13 ở bảng Epic.

## 2. Số đếm (bảng sinh C.2/F.4)

| | v0.20 (`DOCS-SYNC-PLAN` §1) | v0.21 |
| --- | --- | --- |
| Mã Story | 199 | **205** |
| Story đang dùng | 164 | **163**: 156 `BASELINED`, 4 `DEFERRED`, 3 `RESEARCH-DEPENDENT` |
| `RETIRED` | 35 | **42** |
| AC đang dùng (`build_us` key `acs`) | 2080 | **2045** — giảm vì AC của 7 Story `RETIRED` không còn tính |

Có **73 Story** mang nhãn `v0.21`. Trong đó **87 AC** mới hoặc viết lại có gắn nhãn, và **33 AC** chuyển `(bỏ)`.

## 3. Story thêm, viết lại, `RETIRED`

**Thêm (6):**

| Story | Nội dung | QĐ |
| --- | --- | --- |
| `US-06-21` | Trưởng phòng gửi đề nghị *Chuyển* `GIVE`/`ASK` | `122c`, `122j`, `135i` |
| `US-06-22` | Finance ký ban hành phiên bản bằng mã email | `122e`, `122d` |
| `US-07-16` | Tệp bằng chứng bắt buộc cho mọi kết quả thực tế | `132a`→`132f` |
| `US-12-22` | Rà soát kho hằng tháng, việc kho cho IT khi tỷ lệ *Trống* > 10 % | `123e`, `122f` |
| `US-13-08` | Hồ sơ thành viên workspace `NO_ASSIGNMENT`/`UNMATCHED_IDENTITY`; IT khác quyết; Super Admin chỉ đọc | `130b`→`130f` |
| `US-16-05` | Trưởng phòng trên mobile: khuyến nghị `MF-5`, *Chờ trình*, ngân sách phòng | `134b` |

**Viết lại toàn bộ (2):**

- `US-06-20`: chỉ còn *Chuyển*; Finance quyết và ký mã email; Người duyệt chi chỉ xem. AC-1, 3, 5, 6, 8, 9 chuyển `(bỏ)`; AC-12 → AC-14 mới.
- `US-05-16`: `DEFERRED` ⟹ `BASELINED`. Nội dung: đổi gói khai *thay cho*, GH-4, tự mở thu hồi gói cũ +2 ngày (`QĐ-127`).

**`RETIRED` (7)** — dòng *Đã thay bởi / Lý do* theo quy ước repo, giữ mã:

| Story | Lý do | Thay bởi |
| --- | --- | --- |
| `US-07-06` | Đối soát connector | `US-13-08` |
| `US-12-11` | Chi phí phần mềm nội bộ (`QĐ-121h`) | — |
| `US-12-14` | Chốt số tháng (`QĐ-122a`) | `US-12-21` |
| `US-13-02` | IdP/OAuth (Shadow IT, `QĐ-130a`) | — |
| `US-13-03` | Hồ sơ ngoài quy trình (Shadow IT, `QĐ-130a`) | `US-13-08` |
| `US-13-04` | Tiện ích trình duyệt cho mục đích phát hiện (Shadow IT, `QĐ-130a`) | — |
| `US-13-05` | `BM-07` (Shadow IT, `QĐ-130a`) | `US-13-08` |

`US-13-01`, `US-13-06`, `US-13-07` vốn đã `RETIRED`. Epic `EP-13` đổi tên thành *Kiểm soát thành viên workspace công ty*.

**Sửa theo luật mới** (thêm AC, chuyển AC `(bỏ)`, sửa câu, thêm ghi chú `v0.21` ở dòng *Trạng thái*):

| Nhóm luật | Story / AC |
| --- | --- |
| Ngân sách v2 | `US-06-09` (AC-30 dự phòng số tự do), `US-06-11` (*chờ ban hành*), `US-06-12` (AC-34 → AC-36 trần 20 %), `US-06-15` (AC-13 bỏ; AC-8 Trần năm khóa cả năm), `US-06-19`, `US-12-21` (chỉ rà soát quý, ký mã email), `US-12-15` (AC-40 bỏ; AC-41, AC-42 thông báo; dòng 77, 90 bỏ) |
| Hóa đơn | `US-11-09` (AC-11 → AC-15 tác vụ nộp hóa đơn kỳ), `US-12-16` (AC-20 → AC-24 một chạm, Vietcombank, chặn kỳ trùng, bỏ ô đơn vị), `US-12-17` (AC-16 Finance ký mã email, AC-17 thuế), `US-12-10` (AC-2 bỏ, AC-13 *không khấu trừ*), `US-12-02` (AC-13 bỏ), `US-12-12` (bảy AC ngoài quy trình bỏ), `US-12-01` |
| `K1` chỉ gói tháng 1–12 tháng | `US-05-23` AC-16; `US-04-02` AC-18; mọi chữ "1–9 tháng" → 1–12; mọi chữ "`K1` năm cố định 12 tháng" chỉ còn áp cho quyền có từ trước |
| GH-4 | `US-05-22` (AC-14; AC-12 thôi vai bỏ), `US-05-25` AC-11 |
| Bằng chứng tệp | `US-07-05` (AC-25 bỏ), `US-09-10`, `US-07-14` |
| Usage `MF-5` | `US-08-01` AC-10 người nhập, `US-08-02` AC-8 Members/Leaderboard, `US-10-03`, `US-10-06` AC-23 và `US-03-03` AC-9 tạm dừng, `US-10-07` AC-23 hạn thu hồi |
| Collector | `US-09-09` AC-11 allowlist, AC-12 gửi hằng ngày / xóa 6 tháng; `US-09-03` văn bản minh bạch |
| Sau demo | `US-07-14` (quyền theo vai thu gọn; AC-8, AC-9 bỏ; AC-10 → AC-12), `US-14-02`/`US-14-06` (`SBF-10` thu gọn), `US-03-01` AC-29 (thu máy `PC`), `US-03-05` AC-17 (hạn thu hồi + nhắc; bỏ trần giữ), `US-05-14` (AC-24 trần 10 ngày bỏ), `US-07-03` (AC-8 bỏ, AC-10 lời mời 3/14 ngày) |
| Mobile | `US-16-01` AC-13, `US-16-03` AC-17, `US-16-02` |
| AI | `US-15-05` (AC-22 → AC-24), `US-15-09` AC-5, `US-15-10` |
| Khác | `US-01-04` AC-23 (tham số có lý do), `US-01-13` AC-9 và `US-01-16` AC-7 (PDF, tải không audit), `US-02-04` AC-8 (bước 5), `US-02-05` AC-23 (bỏ cột cờ máy), `US-04-03` AC-20, `US-04-12` AC-21, `US-04-16`, `US-07-07` (AC-8, AC-9, AC-14, AC-15 bỏ), cùng ghi chú đọc theo luật mới ở `US-01-02`, `US-01-07`, `US-03-15`, `US-05-18`, `US-07-01`, `US-11-03`/`04`/`08`, `US-15-06` |

## 4. Tham chiếu nút sơ đồ đã sửa

- **49/49 lỗi** của `check-refs` đã hết:

  | Spec | Sửa |
  | --- | --- |
  | `SBF-07a` | Mọi tham chiếu nút → ghi *"(`SBF-07a` đã bỏ — `QĐ-130b`)"* |
  | `SBF-08` | `d_cause`, `c_leg`, `d_dir`, `c_prov`, `c_reclaim` → `a_rev`, `a_close` |
  | `SBF-11a` | `a_susp` → `d_cause` hoặc bỏ |
  | `SBF-11` | `a_inv` bỏ; `a_pub` → `e_qexp` |

- Story mới trỏ nút hiện hành: `SBF-11 e_prop, m_adj, a_adj, d_adec`; `MF-4 a_sign, s_pub`; `MF-1 d_valid, d_sw, c_old`; `MF-5 c_wm, a_att`; `SBF-08 s_cmp…a_close`; `SBF-20 s_ratio, d_ratio, s_warn`.
- Mã FDD (10 chỗ) đổi theo `fdd-code-map-v8.json`, ghi kèm mã cũ: `1.4→7.1`, `2.5→6.1`, `5.3→6.2`, `4.2→1.1`, `4.4→1.2`, `9.3/9.4→6.4`, `11.1/11.2→7.3`, `15.1→7.4`, `15.2→bỏ`.

## 5. Ruling (quyết định của người viết, không phải luật mới)

1. **R-1 thắng `DOCS-SYNC-PLAN`.** Quyền theo vai **thu gọn** (`US-07-14` sửa, không `RETIRED`).
2. **Số tháng `K1`.** `K1` = 1–12 tháng theo `QĐ-111i`/`QĐ-129f` hiện hành. Thay mọi chữ "1–9 tháng" (cách đọc cũ của `QĐ-115m`).
3. **Đổi tiêu đề.** Không đổi tiêu đề `US-11-09`/`US-12-21` để giữ anchor; phần luật mới ở ghi chú `v0.21` và AC mới.
4. **Mã `QĐ` bị thay.** 95 lần trích trong Story đang dùng của 26 mã mới vào mục 5 do `QĐ-121`→`135` thay mà không có ngữ cảnh "thay" được gắn tại chỗ *"(đã thay bởi … — v0.21)"*. Câu quanh mã chưa được viết lại từng câu, nhưng Story có ghi chú "đọc theo `QĐ-…`".
5. **Trần năm.** Cắt ngân sách giữa năm ghi theo lời Owner (3c: ngoài hệ thống hoặc *Chuyển*, Trần mới từ năm sau) ở `US-06-15` AC-8, kèm nhãn "chờ ghi sổ ở lượt audit cuối" — sổ chưa có mã cho câu này.
6. **`US-15-06` giữ `DEFERRED`.** Lá FDD `15.2` đã bỏ nhưng chưa có `QĐ` cho Story → chờ Owner quyết.

## 6. Output checker (chạy sau lần sửa cuối, tại gốc `Docs`)

```text
python -I -B BE-UserStory/tools/build_us.py --check
parity: OK
(report: stories 205, live 163, acs 2045, dup_ids [], missing_fields {}, uncovered_fr [], wfuf_active {})

python -I -B BE-UserStory/tools/us_tools.py check-refs BE-UserStory/epics/*.md
checked 1293 node refs (907 active MF/SBF/CTX, 386 legacy WF/UF), 0 problems      # trước: 49 problems

python -X utf8 -B BE-UserStory/tools/check_links.py BE-UserStory/user-stories-and-epics.md BE-UserStory/epics/*.md BE-UserStory/README.md
checked 401 relative links, 0 broken

python -B -X utf8 Diagrams/use-case-diagram/tools/uc_check.py        (chỉ đọc)
checks: 123  failed: 0
  external.build_us_check True  ['parity: OK']
  external.us_check_refs  True  ['checked 1293 node refs …, 0 problems']
  external.us_check_links True  ['checked 389 relative links, 0 broken']

Kiểm mã QĐ (script tạm ở scratchpad):
  unknown codes: 0                                  # mọi mã QĐ trích trong src tồn tại trong sổ
  26 mã mới vào mục 5 (do QĐ-121→135 thay): unflagged live cites: 0
```

**Lưu ý thứ tự chạy.** `uc_check` từng báo `external.build_us_check` STALE: nhóm UC ghi lại `uc-trace.json` lúc 23:37:15, sau lần `build_us --write` của tôi lúc 23:36:46. Tôi chạy lại `build_us --write`, sau đó cả 3 check external đều xanh. Từ nay, mỗi lần chạy `uc_build.py` thì phải chạy `build_us.py --write` sau đó.

## 7. Còn mở

1. **Mã `QĐ` bị thay trước lượt này.** Còn khoảng 600 lần trích, phần lớn nằm trong ngoặc lịch sử; khoảng 80 lần nằm trên các dòng tôi chạm (ô lịch sử phiên bản, dòng Epic) nhưng là chữ có từ trước. Lượt này không dọn.
2. **Câu chữ cũ còn trong Story đang dùng.** Tôi đã thêm ghi chú `v0.21` "đọc theo luật mới" nhưng chưa viết lại từng câu:

   | Cụm từ | Số lần | Story chính |
   | --- | --- | --- |
   | "tóm tắt hằng tháng" | 33 | `US-12-15`, `US-11-0x`, `US-01-0x` |
   | "hồ sơ ngoài quy trình" | 45 | `US-12-12`, `US-07-07` |
   | "chốt số tháng" | 25 | `US-12-21`, `US-12-15` |

   Cần một lượt viết lại câu chữ.
3. **Mã chưa có Story/AC riêng:** `QĐ-124a`→`124k`, `125c/d/i/m/n/o`, `126c`→`126g`, `128b`/`128c` (chỉ một phần), `130g` (`KPI-1`), `135a`, `135b` (`KPI-2`), `135e`/`f`/`g`. Phần lớn là làm rõ hành vi đã code.
4. **Gói hóa đơn kỳ chưa merge.** `US-11-09` AC-11 → AC-15 viết theo SPEC/QĐ; kiểm lại tên và mã sau khi merge.
5. **Audit US ngày 25/11.** 150 phát hiện chưa xử lý (§3.11 của `DOCS-SYNC-PLAN`).
6. **`domain-guardrails.md` còn ghi luật cũ** (10 %, *Bổ sung/Trả lại/Giảm Trần*, tóm tắt tháng, ngoài quy trình). Nằm ngoài phạm vi US.
7. **Bảng G.1.1 dùng BRD 4.20** đọc tự động; `uncovered_fr` = []. `FR-6.x` mới được `US-13-08` phủ.
