# Review đối kháng: Tool lượt R5, bản 1.5.17. Opus, 31/12/2026

Diff `095afef..63aee7121756f9f2e981cf930ecf9c7d0e924264` (mã ở `3c30dbb`). Đường dẫn log tính từ thư mục này.

## Checklist 16 dòng

| # | Trạng thái | Bằng chứng |
| --- | --- | --- |
| 1 | [x] | Đọc `code-review-and-quality`, `security-and-hardening`, `doubt-driven-development`, `verification-before-completion` trước khi soi diff |
| 2 | [x] | 5 tệp, +245/−6, SHA ở trên |
| 3 | [x] | `src/`, `prisma/` không có; đã đọc hết phần đổi trong `ai_collector/` và trọn `tool_data.py`, `desktop_cleanup.py`, `desktop_agents.py` |
| 4 | [x] | Mục _Kỳ vọng cũ bị đổi_ |
| 5 | [x] | Bảng việc; GAP-94 |
| 6 | [x] | `AGENTS.md` của Tool-SEP; thứ tự `.Refresh` rồi khóa trạng thái giữ đúng SPEC T3 khoản 5 |
| 7 | [-] | Không có migration |
| 8 | [x] | `_commit_agent_selection` được `_handle_tool_purge_action`, `_select_agents` gọi; mã trong EXE khớp nguồn |
| 9 | [x] | Báo cáo HTML chứa email: xem R-1. Không thêm dữ liệu mới vào sổ, log |
| 10 | [x] | 23 đột biến có hiệu lực (gồm bốn của coder), 1 đột biến viết sai không tính |
| 11 | [-] | Tool không có CI. Tự chạy trọn bộ và 22 test EXE |
| 12 | [x] | Báo cáo này. Không chạy chéo khác hãng: tôi là agent con, không gọi công cụ ngoài |
| 13 | [x] | `git show`, `git grep`, `grep` trên đúng SHA; không dùng Graphify |
| 14 | [x] | Tệp này |
| 15 | [x] | Mục _Chưa làm_ |
| 16 | [-] | chat chính |

## Kết luận từng phần

| Phần | Kết luận |
| --- | --- |
| Lỗi R-1 của lượt trước (tắt sau khi xóa CSDL, tắt lúc chờ khóa) | Đã sửa, đã tắt hẳn tiến trình để thử |
| Vị trí ghi dấu | **Chưa đạt:** ghi dấu nằm sau `telemetry.close()`, khe đo được tới 3,2 giây (R-1 dưới) |
| Tác hại của ghi dấu sớm | Không tìm thấy |
| Test cho hai nhánh từng sống (O-4) | Đạt, T2 và T8 nay đỏ |
| `test_c2` | Không yếu đi |
| ZIP, EXE | Đạt |

## Lỗi

### R-1. Required: ghi dấu chạy sau `telemetry.close()`, app tắt trong lúc đó thì báo cáo vẫn mất dấu

- **Chỗ:** `ai_collector/desktop.py:2349` lưu lựa chọn, `:2369` đóng bộ nhận Claude, `:2373` mới ghi dấu.
- **Vì sao:** `TelemetryReceiver.close()` (`claude_otel.py`) đợi yêu cầu đang xử lý xong. Mỗi yêu cầu có hạn 3 giây, và lúc ghi còn chờ khóa trạng thái tối đa 5 giây (`guarded_write`). Lúc này cửa sổ app đứng, nên người dùng dễ tắt app đúng lúc đó.

| Tình huống khi bỏ Claude | Từ lúc lưu xong tới lúc bắt đầu ghi dấu |
| --- | --- |
| Bộ nhận không chạy (5 lần) | 1,3 đến 3,1 ms |
| Bộ nhận chạy, rảnh (5 lần) | 49 đến 62 ms |
| Có một kết nối chưa gửi xong | 2.701 ms |
| Claude đang gửi, lượt khác giữ khóa trạng thái | 3.160 ms, tính từ lúc vào `telemetry.close()` |

- **Kịch bản:** Lan bỏ chọn Claude trong lúc Claude Code đang gửi số liệu; máy có 4 báo cáo chứa `lan@congty.vn`. App đứng khoảng 3 giây, Lan tắt bằng Task Manager. Mở lại: CSDL Claude được dọn, 4 báo cáo còn nguyên, app không báo còn sót và không thử lại. Chúng chỉ mất theo luật lưu chung (quá 30 ngày hoặc ngoài 16 bản mới nhất).
- **Trái:** prompt Phần C "Gọi `mark_reports_for_purge` ngay **sau** `save_agents`"; `D22-13`. GAP-94 ghi "khe lý thuyết rất ngắn giữa hai lần ghi tệp" là không đúng.
- **Chứng minh:** `test_zz_r5.py`, ca `test_k1b_trong_telemetry_close` đỏ: tiến trình con tắt bằng `os._exit`, mở lại bằng `TrayApplication` thật, còn đủ 4 báo cáo, `bao_con_sot=False` (`logs/r5-probe.txt`). Số đo: `logs/r5-probe.txt`, `logs/r5-probe2.txt`.
- **Sửa:** chuyển lời gọi lên ngay sau khối `try` của `save_agents`, trước `self.agents = names` (`logs/de-xuat-sua.diff`). Đã thử trên bản chép: `k1b` xanh, khe về 0,0 ms ở mọi tình huống, 45/45 `test_tool_data` xanh (`logs/r5-probe-sua.txt`). Thêm một test tắt app trong `telemetry.close()`; hiện không test nào bắt chỗ này (N11 sống). Sửa lại câu ở GAP-94 và ghi chú thay đổi.

**Khe còn lại sau khi sửa (GAP-94):** chỉ còn lần ghi `desktop-report-owned.json`, 3,7 đến 5,5 ms. Hai ca tắt đúng trong khe này (`k1`, `k2a`) vẫn mất dấu. Tôi đề xuất **không** sửa thêm: cần đúng vài mili giây. Muốn khép hẳn thì ghi cờ "cần xóa báo cáo" ngay trong `desktop-agents.json`, cùng một lần thay tệp, lần mở sau thấy cờ thì đánh dấu; phải giữ cờ khi lưu lại lựa chọn. Cách này _chưa chạy thử_.

### Optional

- **O-1. Báo cáo dở dang (`pending`) chưa có test ở bước ghi dấu sớm.** Đột biến N6 (bỏ qua `pending` trong `mark_reports_for_purge`) sống. Mã đang đúng: `test_k7_bao_cao_pending` của tôi xanh. Thêm một báo cáo `pending` vào `test_r5_1a` là đủ.
- **O-2. SPEC-D6-T T3 khoản 5** (việc của điều phối) chưa có bước ghi dấu trong thứ tự _lưu lựa chọn, đóng bộ nhận, lấy khóa, xóa_. Nên thêm "ghi dấu báo cáo" ngay sau "lưu lựa chọn".
- **Nit.** Docstring `mark_reports_for_purge` còn ghi _when deletion cannot acquire state_lock_, nay chạy ở mọi lần bỏ chọn có xóa.

## Tắt app ở từng mốc

Tiến trình con thật, tắt bằng `os._exit(9)`, mở lại bằng `TrayApplication`.

| Mốc tắt | Mở lại |
| --- | --- |
| Trước khi lưu lựa chọn | Không xóa gì, Claude vẫn được chọn. Đúng |
| Ngay sau `save_agents` | **Còn 4 báo cáo, không báo** (khe) |
| Trong `telemetry.close()` | **Còn 4 báo cáo, không báo** (R-1) |
| Đang ghi dấu, trước khi thay tệp | **Còn 4 báo cáo, không báo** (khe); sổ cũ nguyên vẹn |
| Đang ghi dấu, sau khi thay tệp | Dọn hết |
| Lúc chờ khóa trạng thái | Dọn hết |
| Trước khi xóa CSDL Antigravity thứ hai | Dọn hết |
| Sau CSDL thứ hai, trước `-wal`; giữa `-wal` và `-shm` | Dọn hết |
| Bỏ cả ba, sau khi xóa ảnh chụp Codex | Dọn hết |
| Sau báo cáo đầu; sau báo cáo cuối, trước lần ghi sổ cuối | Dọn hết |
| Có báo cáo `pending`, tắt sau khi xóa CSDL | Dọn hết |

## Ghi dấu sớm có gây hại không

| Ca | Kết quả |
| --- | --- |
| Khóa bận, rồi chọn lại Claude | Số liệu Claude giữ nguyên; 4 báo cáo cũ bị xóa ở lượt sau, đúng `D29-16`. Trong lúc chờ, app vẫn báo còn sót dù đã chọn đủ ba công cụ; đã có từ R3 |
| Báo cáo mới và báo cáo `pending` tạo sau đó | Còn nguyên |
| Tệp Lan đã sửa, khóa rảnh | Giữ tệp, không báo sót |
| Tệp Lan đã sửa, khóa bận | Tệp mang dấu tạm và app báo sót; lượt sau giữ tệp, bỏ khỏi sổ, hết báo |
| Sổ hỏng, bốn kiểu | CSDL vẫn xóa, báo cáo giữ, có báo sót, sổ không bị ghi đè |
| Sổ đọc được nhưng một dòng sai kiểu | Dòng bị bỏ, báo cáo còn mà không báo. Có từ trước R5, không nằm trong diff |
| Hai tiến trình cùng ghi sổ | Không mất bản ghi: con tạo 73 báo cáo, app dọn 44 lần, 0 tệp ngoài sổ. Đối chứng bỏ `.Refresh`: 21 tệp ngoài sổ |

Ghi dấu nằm ngoài `state_lock` nhưng vẫn trong `.Refresh`. Đã dò mọi nơi ghi sổ: `reserve_generated_report`, `record_generated_report`, `prune_desktop_reports`, `cleanup_after_success` chỉ được gọi trong `refresh_main`, `upload_main`, đều đang giữ `.Refresh`.

## Từng việc của prompt

| Việc | Test | Chứng minh thật? |
| --- | --- | --- |
| Ghi dấu trước khi chờ `state_lock` | `r5_1a`, `r5_1b` | Có; nhưng không thấy khe `telemetry.close()` |
| Không ghi dấu trước `save_agents` | `r5_1c` | Có, cả `StateBusy` và `OSError` |
| Ghi dấu lỗi vẫn xóa, giữ trạng thái còn sót | `r5_1d` | Có |
| Test cho `pre_mark_failed` | `r5_2a` | Có |
| Test cho `pending` | `r5_2b` | Có ở `purge_tools`; thiếu ở bước ghi dấu sớm (O-1) |
| Sửa bước dọn `test_c2` | | Có |
| 1.5.17, ghi chú, EXE | | Có |

Prompt không giao mã VD hay MUT mới. VD-T3, T3b đến T3i, T3k nằm trong `test_tool_data`, đều xanh.

## Đột biến tự chạy

Chạy trên bản chép `D:/adv-home-agent/R5mut`, so với bản gốc bằng `git diff --no-index` trước mỗi lượt. Log `logs/mut5-tong.txt`, `logs/mut5-them.txt`.

| Mã | Đột biến | Kết quả | Dòng đỏ |
| --- | --- | --- | --- |
| M1 (R5-M1) | chỉ ghi dấu trong `except` | Đỏ, `r5_1a`, `r5_1b` | `None is not True` |
| M2 (R5-M2) | ghi dấu trước `save_agents` | Đỏ, `r5_1c` | `'purge' unexpectedly found` |
| T2 (R5-M3) | bỏ `pre_mark_failed` | Đỏ, `r5_2a` | `1 != 2` |
| T8 (R5-M4) | `pending` không ghi dấu trước | Đỏ, `r5_2b` | `None is not True` |
| T1 | `_purge_reports` không ghi dấu trước | Đỏ, 4 ca | `False is not true` |
| T3 | lượt thử lại xóa cả tệp chưa dấu | Đỏ, 2 ca | `False is not true` |
| T4 | xóa cả tệp người dùng sửa | Đỏ, 2 ca | `False is not true` |
| T5 | ghi sổ lỗi mà không trả tên | Đỏ, `r4_1b` | `False is not true` |
| T7 | không nhớ tệp chưa dấu lúc bỏ chọn | Đỏ, `r4_1b`, `r5_1d` | `False is not true` |
| T9 | `release` không dọn | Đỏ, `r4_2` | `Items in the first set but not the second` |
| T10 | tệp đã sửa vẫn giữ dấu | Đỏ, 2 ca | `'purge' unexpectedly found` |
| N1b | chỉ ghi dấu sau khi có khóa | Đỏ, 3 ca | `None is not true` |
| N2 | khóa bận thì quên tên tệp đã dấu | Đỏ, `r4_1b` | `False is not true` |
| N4 | ghi dấu lỗi thì bỏ xóa | Đỏ, `r4_1b`, `r5_1d` | `True is not false` |
| N7 | mở lại chỉ thử báo cáo khi còn số liệu | Đỏ, 4 ca | `True is not false` |
| N8 | còn sót vẫn quên báo cáo đang xem | Đỏ, `c6_4` | `None != '.runtime/reports/…'` |
| N9 | xóa `-wal` trước tệp chính | Đỏ, `VD_T3d` | `False is not true` |
| N10 | chỉ đánh dấu một tệp | Đỏ, `r5_1a`, `r5_1b` | `None is not True` |
| N11 | chờ 0,3 giây giữa lưu và ghi dấu | **Sống** | R-1 |
| N6 | `mark_reports` bỏ qua `pending` | **Sống** | O-1 |
| T6 | không nhớ tệp chưa dấu lúc mở app | Sống, nhánh thừa: lúc mở app chỉ xử lý tệp đã có dấu | |
| N3 | khóa bận không thêm `state_lock` | Sống. Cờ còn sót vẫn tính lại từ đĩa; theo cách tôi đọc, chỉ khác dòng log và `forget_report` khi không có báo cáo nào | |
| N5 | đánh dấu cả tệp không còn | Sống. Cờ còn sót chỉ tính tệp có trên đĩa, nên gần tương đương | |

N1 viết sai (vẫn giữ lời gọi sớm) nên không tính; thay bằng N1b.

## Test đã chạy

| Lượt | Kết quả |
| --- | --- |
| `test_zz_opus`, `test_zz_probe`, trên bản chép giống hệt nguồn | 10/10 |
| `test_tool_data`, `test_desktop_cleanup`, `test_desktop_app` | 76 ca, 1 lỗi `test_startup_removed_outside_app_is_not_recreated_on_next_launch` |
| Trọn bộ, 188 module, mỗi module một tiến trình | 2.077 ca, 3 đỏ, 1 bỏ qua |
| 22 test EXE, chạy một mình | 22/22, 101 giây |

2.077 cộng 22 là 2.099, khớp số của coder. Ba ca đỏ đều không do R5:
- Ca `startup` cũng đỏ như vậy ở `095afef` (`logs/startup-r4.txt`), là nhiễu đã biết của desktop ẩn.
- Hai ca `test_runtime_owner` do khung `iso.py` thay khóa gỡ cài đặt bằng khóa chung; chạy không qua `iso.py` thì xanh (`logs/runtime-owner-khong-iso.txt`).

Trọn bộ ghép từ hai lượt: 25 module đầu ở `logs/tron-bo-r5.txt`, 163 module còn lại ở `logs/tron-bo-r5-nua-sau.txt`. Lượt đầu tôi dừng khi đã chạy sang phần trùng.

## ZIP và EXE

- SHA-256 `4eb119a2c946fff446ea010f1fe07f24bbff42659af81e8e028d8531693b86ef`, khớp báo cáo và tệp `.sha256`.
- `MANIFEST.sha256`: 677 dòng, 0 lệch. `BUILD.json` và `runtime.VERSION` trong cả ba EXE là `1.5.17`.
- Lấy mã đã biên dịch trong ba EXE, so từng hàm với nguồn ở `3c30dbb` biên dịch lại: mỗi EXE 79/79 module khớp (`logs/so-exe.txt`). Commit lúc 23:38, sau khi dựng 20:18, nhưng nội dung giống nhau.

## Kỳ vọng cũ bị đổi

Không `assert` nào đổi. `test_c2` chỉ thêm bước xóa `app_rep`. Bỏ dòng đó thì ca đỏ ở `assertFalse(app._tool_data_left)` (`logs/c2-ban-cu.txt`), tức app báo đúng vì báo cáo đã đánh dấu còn trên đĩa. Bản cũ chấp nhận hết báo dù báo cáo còn, nên bản mới chặt hơn.

## GAP-94

- Dùng lại `marked` trong `except`, sáu test mới, giữ `1.5.16` giả trong `test_agy_account_usage.py`: đồng ý.
- "Khe rất ngắn … đã được review R4/R5 chấp nhận": **không đồng ý.** Khe tới 3,2 giây, và lúc coder viết câu đó chưa có review R5.

## Sổ tệp

| Tệp trong diff | Đọc |
| --- | --- |
| `ai_collector/desktop.py` | đọc hết phần đổi, cả hàm chứa nó và các hàm gọi; phần còn lại của tệp đọc một phần |
| `ai_collector/runtime.py` | đọc hết phần đổi |
| `tests/test_tool_data.py` | đọc hết phần đổi; các ca cũ đọc một phần |
| `docs/ghi-chu-thay-doi.md`, `be-integration/PROGRESS-D6-T.md` | đọc hết phần đổi |

Ngoài diff, đọc hết: `tool_data.py`, `desktop_cleanup.py`, `desktop_agents.py`. Đọc một phần: `desktop_worker.py`, `claude_otel.py`, `collection_policy.py`, `desktop_coordination.py`, `__main__.py`, `be_credential.py`.

## An toàn

Sáu tệp cấu hình thật: băm trước và sau giống nhau 6/6, kể cả `.codex/config.toml` (`logs/bam-truoc.txt`, `logs/bam-sau.txt`). Lịch Windows và mục tự khởi động không đổi sau lượt EXE, không còn tiến trình `AICollector`. `rv-tool` sạch ở `63aee71`. Không commit, không push.

## Chưa làm

- Test native `agy`, lượt lệch 60 ngày, diễn lại VD-T2 và VD-T3 bằng tay trên EXE 1.5.17.
- Không tắt app giữa chừng trên chính EXE; các ca tắt chạy bằng mã nguồn, mà mã trong EXE giống hệt.
- Tình huống Claude đang gửi được dựng bằng bộ nhận thật và một yêu cầu giả, không phải Claude Code thật.
- Phương án ghi cờ trong `desktop-agents.json` chưa viết, chưa thử.
