# PROMPT — Đợt 5, lượt sửa R1 sau review 27/12/2026 — coder: Neon

**Bối cảnh:** máy chủ 5B gần xong. Tool còn hai lỗi nặng: bản có app không tự gửi được lượt nào, và bản nguồn có thể gửi công cụ nhân viên chưa đồng ý. Ngoài ra Tool có thể tính lượt dùng cho nhầm tài khoản. Hầu hết lỗi lọt vì test gọi tắt vào giữa, không đi đường thật giữa app và worker. Bảng lỗi: [review/REVIEW-DOT-5-2026-12-27.md](review/REVIEW-DOT-5-2026-12-27.md).

**Thứ tự ưu tiên:** `SPEC-DOT-5.md` **1.10 §13** > các mục khác của SPEC > prompt này > `PLAN-DOT-5.md` > skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-DOT-5.md` ghi bản **1.10**, có §13, **trên `origin/dev`** sau `git fetch`; chưa thấy ⟹ PR tài liệu chưa vào, dừng và báo. Đọc SPEC, prompt này và thư mục `review/` bằng `git show origin/dev:…` của repo BE: bản nằm trong nhánh máy chủ còn là 1.5.
- Máy chủ: `feat/5b-b-account-usage` từ `411692ff5`, worktree `D:/FPT/FALL2026/worktrees/be-5b-b`.
- Tool: `feat/5b-t-account-usage` từ `dcd3aa9`, worktree `D:/FPT/FALL2026/worktrees/tool-5a`. Sửa cả phần lịch trên nhánh này, không quay lại `feat/5a-t2-delivery`.
- Owner không đang thi hay trình bày trên máy này.

## Skill (đọc `SKILL.md` trước khi làm)

`test-driven-development`, `systematic-debugging`, `security-and-hardening`, `verification-before-completion`.

## Việc

Mỗi task một commit, test đỏ **trước**, dán dòng đỏ vào PROGRESS. Làm đúng thứ tự: máy chủ trước để Bảo gộp được.

| Task | Việc                                                                                                                                                                                                                                                                                                      | Khoản §13   | VD                         | MUT                     |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | -------------------------- | ----------------------- |
| M1   | `ai-usage-batch.service.ts`, `ai-usage.repo.ts`, `ai-usage-account.service.ts`: lọc theo số lượt sau gộp, đọc trong cùng giao dịch                                                                                                                                                                        | 1           | 60, 61                     | 40 vế 1, 2              |
| M2   | Thông báo mẫu ở `shared-demo-v5/devices.ts`, `devices.steps.ts`; sửa câu `RepeatableRead` ở `devices/README.md`; sửa dòng SQL và thêm VD-2b, 2c, 2d, 7c vào `PROGRESS-DOT-5-BE.md`                                                                                                                        | 2           | 62                         | 40 vế 3                 |
| M3   | `pnpm check`, push, `ci.yml` rồi `nightly.yml` đúng SHA cuối. Xanh ⟹ **báo Owner ngay**, rồi làm tiếp                                                                                                                                                                                                     | —           | —                          | —                       |
| K1   | Khung test đi đường thật: app và `authorized_worker_main` nói chuyện qua `ControlBroker` thật (pipe tên riêng cho test), máy chủ `FakeBe`, CLI giả. Chứng minh đỏ VD-63, 64 ngay trên mã hiện tại. Các VD sau: viết và chứng minh đỏ **đúng hành vi** ở đầu task của nó, vì lỗi quyền chạy đang che chúng | —           | 63, 64                     | —                       |
| K2   | `desktop_requests.py`, `desktop.py`: quyền chạy, bản chụp lúc hỏi, tạm dừng, `scope`                                                                                                                                                                                                                      | 3, 5, 6, 12 | 63, 64, 66, 67, 73         | 41, 43, 44, 46 vế 3     |
| K3   | `__main__.py`, `be_uploader.py`, `desktop_worker.py`, `collection_policy.py`, `desktop.py`, `desktop_requests.py`: tập rỗng, rút công cụ, tệp hỏng byte                                                                                                                                                   | 4, 10, 11   | 65, 71, 72                 | 42, 46 vế 2, 51 vế 1    |
| K4   | `desktop.py`, `desktop_setup.py`, `desktop_requests.py`: app do lịch mở, kiểm sẵn sàng, CLI đổi, công cụ mới                                                                                                                                                                                              | 7, 8, 9, 13 | 68, 69, 70, 74             | 45, 46 vế 1, 4, 5       |
| K5   | Lịch: `desktop_schedule.py`, `desktop_cli.py`, `scripts/desktop.py`, `desktop.py`, `desktop_uninstall.py`, `enrollment.py`, `__main__.py`, `scripts/install_schedule.ps1`, `scripts/build_desktop.py`                                                                                                     | 14, 15      | 75 → 78                    | 47                      |
| K6   | Màn ghi danh ở `desktop_panel.py`; `USER_GUIDE_VI.md`, `WINDOWS-APP-VI.md`, `QUICKSTART-TEST.md`, `docs/RUNBOOK-IT.md`                                                                                                                                                                                    | 16          | 85                         | —                       |
| A1   | `be_uploader.py`, `report.py`, `validation.py`, `__main__.py`, `desktop_worker.py`: ghi mọi lần đọc, nạp sổ đúng lúc, hỏi lại cổng                                                                                                                                                                        | 17, 18, 21  | 79, 80 (trừ câu ở HTML)    | 48, 49 vế 1, 51 vế 2, 3 |
| A2   | `account_refs.py`, `claude_usage.py`, `agy_invocation.py`, `validation.py`, `be_uploader.py`, `enrollment.py`: lỗi tạm thời, lỗi ghi                                                                                                                                                                      | 19, 20, 22  | 81, 82                     | 49 vế 2 → 4             |
| A3   | `claude_usage.py`, `validation.py`, `report.py`, `be_batch.py`, `report_html.py`, `be_uploader.py`: Claude hai email theo ngày, câu ở HTML, số chưa gắn                                                                                                                                                   | 23, 24, 25  | 83, 84, câu HTML của 80(a) | 50, 51 vế 4             |
| A4   | Bù test cũ, danh sách dưới                                                                                                                                                                                                                                                                                | —           | —                          | —                       |
| Z    | Kiểm cuối                                                                                                                                                                                                                                                                                                 | —           | —                          | —                       |

**A4, bù cho đúng mức SPEC:**

- VD-30: đủ ba công cụ. Hàm chặn không được để `except Exception` của `report.py` nuốt: ghi lại lời gọi rồi kiểm sau.
- VD-33h: đường thăm dò hạn mức với email thiếu. VD-33d, 33j, 33l: dựng đủ dữ kiện cột _Cho_.
- VD-34 _chỉ có số của sổ cũ_ và `agy-app`: test đang băm giờ `+00:00`, mã dùng `Z`, nên ca này luôn xanh. Dùng hàm `iso()` của Tool.
- VD-35: thêm lô đã nhận trước đó, kiểm `days`, kiểm HTML ở (a).
- VD-39, hai ca: (1) chạy lệnh `be-upload --dry-run` thật với email giả, stdout có `***` và không có email; (2) lần gửi gặp 422 nhắc lại email, kiểm stderr, `desktop.log`, tệp trạng thái, checkpoint không có email.
- Nối dây: mỗi nơi gọi `account/read` (`check_accounts`, `upload_main`, `be-upload`, `local-report`, `provider-status`) có một test chứng minh lần đọc tới được sổ khi cờ bật, và không mở sổ khi cờ tắt.
- VD-50 → VD-55b: dùng **từng dòng** của bảng _VD so với test thật_ trong `review/REVIEW-TOOL-P0-P2-ADVERSARIAL-OPUS-2026-12-27.md` làm danh sách việc. Ghi vào PROGRESS mỗi dòng: test nào bù, hoặc VD mới nào ở §13 đã bao trùm.
- VD-32c (a) viết lại đúng nguyên văn, trùng VD-83.

## Chỗ dễ sai nhất

1. **Không gọi `_dispatch` thẳng và không tự dựng quyền chạy** trong VD mức `C*`. Phải đi qua kênh thật, vì lỗi nặng nhất nằm đúng ở đó.
2. **VD-65:** đồng hồ của lượt lịch phải cách lần xác minh 24 giờ. Ghim hai mốc bằng nhau thì không bao giờ thấy lỗi.
3. **VD-79:** không ghi B vào sổ trước. Lần thấy B đầu tiên phải đến từ CLI giả, trong chính lượt gửi.
4. **Không rõ của ai thì để chưa gắn.** Gắn sai có thể làm nhân viên mất seat oan.
5. **Lịch:** test tự động không đọc, tạo hay xóa lịch thật; ngoại lệ là bộ test gỡ cài đặt bản EXE như cũ, và VD-75 C: EXE đã đóng gói có **đọc** tên lịch thật khi mở, vì bộ chặn trong unittest không với tới tiến trình con. Trước mỗi lượt có hai bộ này, kiểm bằng lệnh riêng rằng máy **không** có lịch `AICollector-Daily-1700-UTC7`; có ⟹ không chạy, báo Owner. Test không được bấm _Có_ cho `SCHEDULE` trong EXE. Không thêm cửa sau cho test vào mã sản phẩm. Đổi cách gọi lịch thì mở rộng bộ chặn ở `tests/_profile_guard.py` **trước**. `test_desktop_uninstall.py` phải kiểm hàm đang chạy ở `desktop_schedule.py`, xóa bản sao ở `desktop_uninstall.py`.
6. **PROGRESS:** tên test chép từ kết quả chạy. Trước khi báo xong, `git grep` từng tên; không có ⟹ chưa được ghi PASS.

## An toàn

Giữ nguyên mục _An toàn_ của `PROMPT-DOT-5.md`: hồ sơ giả đặt **trước** lệnh Python đầu tiên, chạy qua `hid.py`, so mã băm cấu hình thật trước và sau test EXE. Thêm: trước khi bắt đầu và sau **mỗi lượt chạy trọn bộ hoặc test EXE**, bạn tự kiểm bằng lệnh riêng, ngoài test: Windows có lịch `AICollector-Daily-1700-UTC7` hay khóa khởi động `AICollector` không. Ngày 27/12 máy Owner không có cả hai; thấy xuất hiện ⟹ dừng, báo Owner, không tự xóa. Tool không push. Không mở PR, không merge, không deploy, không gọi máy chủ hay tài khoản thật.

## Kiểm và báo xong

1. Tool: **toàn bộ** unittest trên SHA cuối, rồi `compileall`, `demo`, đóng gói EXE, đủ test bản EXE. Sửa thêm bất cứ gì sau đó ⟹ chạy lại toàn bộ.
2. MUT-40 → MUT-51, đúng chữ, từng vế một; ghi **tên test đỏ và dòng lỗi**, không chỉ ghi tên tệp. Lỗi biên dịch, lỗi import, hết giờ **không** tính là bắt được.
3. Chạy lại MUT-20 → MUT-25 và MUT-30 → MUT-39 sau khi sửa.
4. PROGRESS của cả hai repo (`docs/reviews/packages/d5b-tai-khoan-ai-2026-12-25/PROGRESS-DOT-5-BE.md`, `be-integration/PROGRESS-DOT-5-TOOL.md`): mục _R1_ có SHA 40 ký tự, bảng VD ghi tên test và mức thật, MUT, GAP, phần chưa kiểm. Sửa 5 tên test sai của Phần 3.
5. Viết lại VD-40, VD-41 đúng SPEC §8.2 cho bản EXE; thêm VD-75 mức W; ghi _chờ Owner_.
6. Xong thì dừng, báo Owner. **Chưa sang Đợt 6** cho tới khi Owner báo.

## Luật cứng

Áp nguyên mục _Luật cứng_ của `PROMPT-DOT-5.md`, thay _SPEC-DOT-5 1.5_ bằng **1.10**; tên test ở máy chủ bắt đầu bằng mã VD, ở Tool bắt đầu `test_5B_VD_…`. GAP mới của Tool đánh số từ `GAP-49`, của máy chủ từ `GAP-BE-6`. Nhắc lại ba điều đã bị phạm ở lượt trước: không đổi dữ liệu của ví dụ; test có kỳ vọng ngoài bảng thì ghi GAP; SPEC đọc được hai nghĩa ở vùng nhạy cảm thì dừng task đó và hỏi.
