# SPEC Đợt 5A — Tool ↔ BE chạy đầu–cuối cho MF-5 bằng dữ liệu theo máy — bản 0.1 — 22/12/2026

| Mục | Nội dung |
| --- | --- |
| Trạng thái | **0.1 — nháp của điều phối, chờ Owner chốt 5 câu ở §9 rồi EGM (`D22-10`: 4 vòng nhẹ một lượt `gpt-6.2-sol` high, 3 vòng chính một lượt `gpt-6.3-astra` high).** Chưa giao coder. |
| Phạm vi | `D21-16`: 5A = SPEC + EGM; 5B (kênh theo tài khoản AI) chỉ nghiên cứu. 5A giữ **hợp đồng API hiện có** (ghi danh, phiên, xoay token, `ai-usage-batches`, `ai-tool-status-snapshots`); không thêm email / workspace / creator / session vào payload |
| Căn cứ | Owner `D21-9` (11 câu, `research/00-CAU-HOI-OWNER.md`); `QĐ-101c` (giai đoạn 1: số response, tổng token, bao phủ theo ngày), `QĐ-119b`, `QĐ-74`, `QĐ-131h`, `QĐ-131i`, `QĐ-131l`; nghiên cứu `research/01-research-astra.md` (Tool ↔ BE ↔ MF-5), `research/02-tool-flows-astra.md` (luồng Tool, §7 thiết kế đề xuất) |
| Mã đối chiếu | Tool-SEP `origin/main` `8d62838`; BE `origin/dev` `ba9b0165d` |
| Repo | Làn **T** (Tool-SEP, Python) và làn **B** (BE, `usage`, `optimization`). Hai làn song song; làn B không đụng làn S Đợt 4 |
| Vùng nhạy cảm | Quyền thu dữ liệu nhân viên (quyền riêng tư), credential, kết luận thu hồi seat (MF-5). Hai nghĩa ⟹ GAP, dừng task |

## 1. Hành vi đã chốt (`D21-9`)

| # | Câu Owner | Luật 5A |
| --- | --- | --- |
| P1 | Phạm vi | 5A (kênh theo máy, hợp đồng hiện có) + 5B nghiên cứu |
| P2 | Máy bị dừng | **Dừng cả thu và gửi**: mọi đường đọc lịch sử / probe / hook / telemetry / tạo báo cáo mới đều qua một cổng quyền thu chung (§3.1) |
| P3 | Mất BE | **Không thu** khi không xác minh được phiên; có mạng lại thì gửi bù từ lịch sử còn trên máy, tối đa **14 ngày**, mỗi request **≤ 7 ngày** |
| P4 | Hook Antigravity, OTel Claude | **Giữ**, thêm cổng dừng chung **trước khi ghi** (Owner dùng máy cá nhân mô phỏng máy công ty) |
| P5 | `codex logout` tự động | **Hỏi trước**; không tự logout |
| P6 | Codex / Claude dùng chung lịch sử CLI, extension, Desktop | **Thu cả**, ghi rõ trong thông báo cho nhân viên |
| P7 | Ngày 0 response | **Không** tính "đã xuất hiện" (BE, §4.1) |
| P8 | Gửi bù | 14 ngày, lô 7 ngày (= P3) |
| P9 | Lịch 17:00 | Lần chạy đầu **hỏi từng lượt**; sau đó người dùng xác nhận một lần ⟹ tự gửi |
| P10 | Đổi người giữ máy | **Bắt buộc xóa** credential + dữ liệu của người cũ trong Tool trước khi người mới ghi danh |
| P11 | Nhân viên dùng lại sau khi đã có khuyến nghị thu hồi | BE **kiểm lại ngay** khi nhận dữ liệu collector mới (§4.2) |

## 2. Thuật ngữ

| Tên | Nghĩa |
| --- | --- |
| Cổng quyền thu | Hàm duy nhất trong Tool trả `ALLOW` / `DENY(lý do)` từ trạng thái điều khiển §3.1; mọi đường đọc / ghi dữ liệu AI gọi nó **trước** khi đọc |
| Trạng thái điều khiển | Trạng thái bền trên máy (`collection_state.json` mới, cạnh credential), §3.1 |
| Lần ghi danh (local) | Định danh ngẫu nhiên Tool tạo mỗi lần ghi danh thành công; xoay token giữ nguyên; ghi danh mới đổi. Checkpoint, báo cáo, quyền tự gửi gắn với định danh này |
| Ngày `COVERED` / `NOT_OBSERVABLE` | Như hợp đồng `ai-usage-batches` hiện có (`ai-usage.dto.ts`) |

## 3. Làn T — Tool-SEP

### 3.1. Trạng thái điều khiển và cổng quyền thu (gói T1)

| Trạng thái | Khi | Cổng |
| --- | --- | --- |
| `NOT_ENROLLED` | không credential | `DENY` (chỉ cho chuẩn bị, ghi danh) |
| `AWAITING_ACKNOWLEDGEMENT` | BE yêu cầu xác nhận | `DENY` (không probe tài khoản, không mở lịch sử) |
| `ACTIVE` | `GET /device-session` hợp lệ trong lượt này | `ALLOW` cho đúng các nguồn BE cho phép |
| `OFFLINE_UNVERIFIED` | không gọi được BE | `DENY` (P3); lượt sau có mạng ⟹ gửi bù |
| `STOPPED` | BE báo dừng (hoặc 403 dừng khi gửi) | `DENY`; giữ credential; trạng thái bền qua khởi động lại |
| `REVOKED` | BE trả revoked / expired | `DENY`; yêu cầu ghi danh lại (Q12 §9) |
| `INVALID` | credential hỏng | `DENY`, hướng dẫn IT |

Gọi cổng ở **mọi** điểm (nghiên cứu `02` §4 đường A–K): trước setup đọc tài khoản; trước worker đọc lịch sử; trước tạo báo cáo HTML mới; trước mỗi callback hook Antigravity / statusLine / watcher; trước khi bộ nhận OTel Claude ghi SQLite; khi nhận 401 / 403; trước mỗi lô gửi; khi ứng dụng khởi động lại. Desktop fallback "BE từ chối vẫn tạo báo cáo" (`desktop_worker.py:558–568`) **bỏ**. Lịch bản nguồn (`scripts/scheduled_upload.ps1`) gọi cổng **trước** khi tạo báo cáo.

### 3.2. Tác dụng phụ (gói T1)

- `codex logout` (`desktop_accounts.py`): **không tự chạy**; thiếu cửa sổ quota ⟹ hỏi người dùng (hộp thoại có / không), không ⟹ chỉ cảnh báo, bỏ phần status của Codex lượt đó (P5).
- Hook Antigravity, OTel Claude: giữ cơ chế cài hiện có; chỉ thêm cổng (P4). Q11 §9 quyết có tự cài khi mở app không.

### 3.3. Đổi người giữ máy và gỡ cài đặt (gói T1)

- Ghi danh mới khi đã có credential của lần ghi danh khác ⟹ Tool **bắt buộc** xóa: credential cũ, `collection_state`, checkpoint, ledger (hook / OTel), báo cáo HTML, cấu hình callback của lần ghi danh cũ — trước khi gửi mã ghi danh mới (P10). Không xóa lịch sử gốc do ứng dụng AI quản lý.
- Gỡ cài đặt (`desktop_uninstall.py`): thêm bước `be-forget` + xóa như trên (Q10 phần gỡ thường §9).

### 3.4. Gửi, receipt, gửi bù (gói T2)

- Cửa sổ: tối đa 14 ngày địa phương (múi của phiên), giới hạn dưới bởi `acceptFromAt` của phiên; chia lô ≤ 7 ngày; gửi tuần tự.
- Receipt: phản hồi phải có đúng một kết quả cho mỗi ngày gửi; thiếu / trùng ⟹ lượt lỗi, không tiến checkpoint. Kết quả `ACCEPTED` / `UNCHANGED` / `REJECTED` hiển thị riêng (không còn `uploaded: true` khi có ngày bị từ chối hoặc không gửi gì — `be_uploader.py`).
- Checkpoint lưu **sau** ACK hợp lệ, gắn lần ghi danh; ngày hôm nay luôn xét lại ở lượt sau; ngày `REJECTED` giữ nguyên, ghi lý do.
- Nguồn đọc: P6 — Codex, Claude: đọc cả kho chung CLI / extension / Desktop; lọc nguồn theo phạm vi BE cho phép **trước khi đọc** (không chỉ lúc dựng payload).
- Log gốc đã mất khi offline: Q8 §9.

### 3.5. Lịch, xác nhận, hiển thị (gói T3)

- Lịch 17:00 (Desktop và bản nguồn) dùng chung cổng §3.1. Lần chạy đầu sau ghi danh: hỏi từng lượt; người dùng chọn "tự gửi từ nay" ⟹ lưu xác nhận gắn lần ghi danh, các lượt sau tự gửi (P9). Ghi danh mới ⟹ xóa xác nhận.
- Báo cáo HTML đi kèm upload: bỏ câu "không tải lên, không gửi đi" (`report_html.py`); ghi đúng phạm vi đã gửi.
- Thông báo cho nhân viên (màn xác nhận ghi danh / tài liệu hướng dẫn): nêu rõ thu cả CLI, extension, Desktop của Codex / Claude (P6) và các nguồn khác đang bật.

## 4. Làn B — BE

### 4.1. Ngày 0 response không tính xuất hiện (P7)

`UsageEvidenceService.employeeOfCollector` (`usage-evidence.service.ts`): `appeared = activeDates.length > 0` (thay `observed.length > 0`). Kiểm lại mọi bên đọc `appeared` của nguồn collector: `usage-assessment.policy.ts` (phân loại G3 `!lastActiveDate && !appeared`; `inCollector ||= person.appeared && source.kind === 'COLLECTOR'`), `usage-gates.policy.ts` (`unmatchedGateOf`). Ý nghĩa mới của `inCollector` (chỉ khi có ngày hoạt động) — nơi dùng `inCollector` lệch nghĩa ⟹ GAP vùng nhạy cảm, dừng.

### 4.2. Kiểm lại ngay khi nhận dữ liệu collector (P11)

Sau khi `AiUsageBatchService` ghi ngày (`upsertDays`) có ít nhất một kết quả `ACCEPTED` với `responses > 0`: gọi luồng phủ định tức thời giống nhập báo cáo hãng — `UsageNegationService.negateForApplication(tx, applicationId, now)` cho **mỗi ứng dụng** của các công cụ có ngày được ghi, trong cùng giao dịch, sau savepoint như `UsageImportListener` (lỗi luật ghi log, không hủy batch). Cách nối: thêm `moment: 'COLLECTOR_ACCEPTED'` vào sự kiện của `UsageImportListeners` hoặc điểm mở rộng mới — chọn cách không đảo chiều phụ thuộc module (`usage` không import `optimization`); ghi lựa chọn vào PROGRESS. Chỉ phủ định / gắn cờ, không sinh khuyến nghị mới (`US-10-03` AC-12).

## 5. Ví dụ nghiệp vụ (`VD-n`)

Fixture Tool: `tests/be_fake.py` (FakeBe) mở rộng để trả đủ receipt; dữ liệu lịch sử tổng hợp. Mức: U unit, C contract (FakeBe), W Windows (scheduler / EXE), I integration BE (Postgres 17), E E2E (Tool thật → BE dev cục bộ).

| VD | Gói | Cho | Khi | Thì | Mức |
| --- | --- | --- | --- | --- | --- |
| VD-1 | T1 | phiên `AWAITING_ACKNOWLEDGEMENT` | người dùng bấm chạy | không probe tài khoản, không mở tệp lịch sử nào (kiểm bằng spy đọc tệp), không ghi usage | C |
| VD-2 | T1 | phiên `STOPPED`, lưu bền | lịch kích hoạt sau khởi động lại máy | không đọc, không gửi, credential còn | W |
| VD-3 | T1 | phiên `ACTIVE` lúc đầu | BE trả 403 dừng khi gửi lô 1 | không gửi lô 2; trạng thái `STOPPED`; lượt sau `DENY` | C |
| VD-4 | T1 | `STOPPED` | hook Antigravity / statusLine được gọi | không thêm bản ghi | U |
| VD-5 | T1 | `STOPPED` | OTel Claude nhận một export | không ghi SQLite | U |
| VD-6 | T1 | BE không gọi được | lịch 17:00 chạy | `OFFLINE_UNVERIFIED`, không đọc lịch sử, không báo cáo mới | C |
| VD-7 | T1 | Codex thiếu cửa sổ quota | setup / `--check-only` | hỏi; chọn "không" ⟹ không `logout`, cảnh báo | U |
| VD-8 | T1 | máy có lần ghi danh của A (credential, checkpoint, ledger, báo cáo) | B ghi danh bằng mã mới | mọi dữ liệu của A bị xóa trước khi gửi mã; Dashboard không còn số của A | C + W |
| VD-9 | T1 | đã cài, có credential | gỡ cài đặt | gọi `be-forget`, xóa credential + dữ liệu Tool; không xóa thư mục lịch sử của ứng dụng AI | W |
| VD-10 | T2 | offline 12 ngày, lịch sử còn | có mạng lại | gửi 12 ngày thành 2 lô (7 + 5), theo thứ tự | C |
| VD-11 | T2 | offline 20 ngày | có mạng lại | chỉ gửi 14 ngày gần nhất (≥ `acceptFromAt`) | C |
| VD-12 | T2 | lô 1 nhận, lô 2 gặp 503 | khởi động lại | checkpoint sau lô 1; lượt sau gửi lại lô 2; BE không cộng trùng | C |
| VD-13 | T2 | gửi 3 ngày | BE trả kết quả 2 ngày | lượt lỗi, checkpoint không tiến | C |
| VD-14 | T2 | 3 ngày: 2 `ACCEPTED`, 1 `REJECTED` | kết thúc lượt | kết quả "một phần", liệt kê ngày + lý do; không `uploaded: true` | U |
| VD-15 | T2 | phiên chỉ cho Codex; người dùng chọn 3 agent | một lượt | chỉ mở lịch sử Codex | C |
| VD-16 | T2 | Codex có phiên từ extension VS Code trong kho chung | một lượt | số response gồm phiên extension | U |
| VD-17 | T3 | lần chạy đầu sau ghi danh | lịch 17:00 | hỏi xác nhận; "không" ⟹ không gửi | W |
| VD-18 | T3 | đã chọn "tự gửi từ nay" | lịch kế | tự gửi, không hỏi | W |
| VD-19 | T3 | báo cáo đi kèm upload | mở HTML | không còn câu "không gửi đi"; hiện phạm vi đã gửi | U |
| VD-20 | B | nhân viên có ngày collector `COVERED` `responses = 0`, không ngày hoạt động, nguồn hãng đủ | quét G3/G4 | `appeared = false` ⟹ phân loại như chưa xuất hiện (G3 nếu đủ điều kiện khác) | U + I |
| VD-21 | B | như VD-20 có danh tính chưa khớp đang mở | `unmatchedGateOf` | chặn như khi không có dữ liệu collector | U |
| VD-22 | B | khuyến nghị thu hồi chưa quyết của nhân viên `E` trên ứng dụng ChatGPT | Tool gửi ngày có `responses > 0` cho `E` | khuyến nghị bị phủ định ngay trong giao dịch batch (như nhập báo cáo hãng); đã quyết ⟹ gắn cờ | I |
| VD-23 | B | batch chỉ có ngày `responses = 0` | ghi | không gọi phủ định | I |
| VD-24 | B | luật phủ định ném lỗi | batch ghi | batch vẫn commit; lỗi ghi log | I |
| VD-25 | E | máy thử, dữ liệu tổng hợp biết trước | ghi danh, xác nhận, gửi, gửi lại, dừng, đổi người giữ | số BE khớp Tool từng ngày; gửi lại không tăng; dừng chặn mọi đường; người mới không thấy dữ liệu cũ | E |

## 6. Đột biến (`MUT-n`)

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-1 | Bỏ kiểm `ACTIVE` trước đọc lịch sử | VD-1, VD-2 |
| MUT-2 | Khôi phục fallback tạo báo cáo khi BE từ chối | VD-6 |
| MUT-3 | Gọi kiểm tài khoản trước cổng | VD-1 |
| MUT-4 | Xóa trạng thái dừng khi khởi động lại | VD-2 |
| MUT-5 | Hook ghi khi `STOPPED` | VD-4 |
| MUT-6 | OTel ghi khi `STOPPED` | VD-5 |
| MUT-7 | Tự `logout` khi thiếu quota | VD-7 |
| MUT-8 | Không xóa checkpoint khi đổi người giữ | VD-8 |
| MUT-9 | Gửi 14 ngày một request | VD-10 |
| MUT-10 | Tiến checkpoint trước ACK | VD-12 |
| MUT-11 | Chấp nhận receipt thiếu ngày | VD-13 |
| MUT-12 | Coi HTTP 200 có `REJECTED` là thành công toàn bộ | VD-14 |
| MUT-13 | Lọc allowlist chỉ lúc dựng payload | VD-15 |
| MUT-14 | BE `appeared = observed.length > 0` | VD-20 |
| MUT-15 | BE không gọi phủ định sau batch | VD-22 |
| MUT-16 | BE gọi phủ định cả khi chỉ có ngày 0 response | VD-23 |

## 7. Task và thứ tự

| Gói | Nội dung | VD | Phụ thuộc |
| --- | --- | --- | --- |
| T1 | Cổng quyền thu, trạng thái bền, chặn mọi đường ghi, tác dụng phụ, đổi người giữ, gỡ | VD-1…9 | Q10, Q11 §9 |
| T2 | Lọc nguồn trước đọc, receipt, checkpoint, gửi bù | VD-10…16 | T1; Q7, Q8 §9 |
| T3 | Lịch, xác nhận, HTML, thông báo | VD-17…19 | T1, T2 |
| B | `appeared` + phủ định tức thời | VD-20…24 | — |
| E | Đầu–cuối trên máy thử (Owner mô phỏng máy công ty) | VD-25 | T1–T3, B merge |

Coder: Owner chọn (gợi ý: làn B cho Bảo hoặc Neon — nhỏ; làn T theo người đã làm Tool-SEP). Mỗi gói một PR; PROGRESS ghi SHA, test, MUT, GAP.

## 8. Ngoài phạm vi 5A

Kênh usage theo tài khoản AI, xác định tài khoản thuộc workspace công ty, đưa định danh tài khoản vào G3/G4 (5B — chờ QĐ định danh / quyền riêng tư); nhiều workspace mỗi ứng dụng (backlog #22); thay đổi hợp đồng API.

## 9. Câu hỏi còn mở cho Owner (chưa chốt ⟹ phần phụ thuộc **chưa** giao)

| # | Câu hỏi | Khuyến nghị | Phương án khác |
| --- | --- | --- | --- |
| Q6 | 5A có gửi trạng thái đăng nhập / quota (`ai-tool-status-snapshots`) không? | **Chỉ usage** ở lần chạy đầu; status sau khi kiểm phạm vi thông báo | Gửi cả status trên máy đã xác nhận |
| Q7 | Một công cụ có nguồn đọc được số dương và nguồn khác lỗi cùng ngày | Ngày `PARTIAL` giữ số dương | Bỏ công cụ / ngày đó; từ chối cả lượt |
| Q8 | Gửi bù khi log gốc đã mất lúc offline | Dựng lại nếu còn log; báo rõ ngày thiếu | Giữ bản tổng hợp cục bộ chờ ACK (không mất số) |
| Q10b | Gỡ cài đặt thường (không đổi người giữ) có xóa credential + dữ liệu Tool không? | **Có**, như đổi người giữ | Cho người dùng chọn |
| Q11 | Mở app có tự cài CLI / startup / hook / OTel không? | Hỏi theo từng nhóm thay đổi | IT cài theo cấu hình duyệt; giữ như hiện nay |
| Q12 | BE trả `REVOKED` khi khóa nhân sự tạm thời | Chấp nhận ghi danh lại (giữ API), ghi runbook IT | BE thêm trạng thái tạm (đổi hợp đồng) |

## 10. Lịch sử

| Bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.1 | 22/12 | Nháp từ nghiên cứu `01`, `02` §7 và `D21-9`; câu còn mở §9 |
