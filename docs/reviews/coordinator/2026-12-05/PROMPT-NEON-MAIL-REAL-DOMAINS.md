Người làm: **chat Neon 1** (hoặc chat Neon mới) — gửi thư tới mọi tên miền thật, chặn miền giả; gửi qua API HTTPS của Resend; seed thêm hộp thư thật cho SP và Super Admin

Người làm: **chat Neon 1**, **sau** khi xong `PROMPT-NEON-K2-STARTED-MONTHS.md` (nhánh riêng, không trộn). Owner chốt 05/12/2026
(thay luật Q-12/Q-13 ngày 03/12 về allowlist từng địa chỉ).

## 0. Bối cảnh

Production hiện chỉ gửi thư tới địa chỉ có trong `MAIL_ALLOWED_RECIPIENTS` (bắt buộc ở production —
`src/infrastructure/config/env-schema.ts` ~140–200, `assertMailAllowlist`); mọi thư khác bị hủy `RECIPIENT_NOT_ALLOWED` ở
`src/modules/notifications/email/email-dispatcher.service.ts` `deliver` → `recipientAllowed` (~dòng 86–90). Hệ quả demo: giảng viên
đưa email của mình để tạo tài khoản ⟹ lời mời bị hủy. Có sẵn biến tùy chọn `MAIL_ALLOWED_RECIPIENT_DOMAINS`.

## 1. Luật mới (Owner 05/12)

1. **Gửi tới mọi địa chỉ có tên miền thật**: tên miền có bản ghi nhận thư **MX** trong DNS ⟹ được gửi (gmail.com, fpt.edu.vn,
   outlook.com, mail công ty thật…).
2. **Chặn trước khi gửi** (hủy `CANCELLED`, mã mới `RECIPIENT_DOMAIN_INVALID`):
   - miền dành riêng/giả: đuôi `.example`, `.test`, `.invalid`, `.localhost`, `.local` (giữ luật `.example` hiện có);
   - miền không tồn tại (DNS `NXDOMAIN`) hoặc tồn tại nhưng **không có MX** (không dùng bản ghi A thay MX).
3. **Lỗi DNS tạm thời** (timeout, `SERVFAIL`, mạng) ⟹ **không hủy**: coi là lỗi gửi tạm thời theo cơ chế thử lại hiện có của outbox
   (đọc cách `failBeforeSend`/thử lại đang làm; dùng đúng đường đó, không tạo cơ chế mới). Hết số lần thử ⟹ như hiện tại.
4. **Không cần biến môi trường ở production nữa**: bỏ bắt buộc `MAIL_ALLOWED_RECIPIENTS` ở `env-schema.ts` (production, SMTP ngoài, có
   `SMTP_USER/PASSWORD`). Hai biến `MAIL_ALLOWED_RECIPIENTS` / `MAIL_ALLOWED_RECIPIENT_DOMAINS` **nếu được đặt** vẫn giữ nghĩa cũ: là
   **lớp hạn chế thêm** (chỉ gửi trong danh sách) — để máy dev/CI giới hạn được; **không đặt** ⟹ chỉ áp luật 1–3.
5. Tra MX qua `node:dns/promises` `resolveMx`, có **timeout ngắn** (vd 3 giây) và **bộ nhớ đệm theo tên miền trong tiến trình** (vd 1
   giờ cho kết quả có/không có MX; không đệm lỗi tạm thời). Tách thành `.policy`/`.service` riêng theo luật module (adapter DNS ở
   `src/infrastructure`, không gọi DNS trong policy thuần). Test không gọi DNS thật (tiêm resolver giả).
6. Mailpit/local SMTP: giữ hành vi hiện có cho máy dev (Owner không đổi phần này).

## 2. Seed: thêm hộp thư thật cho Người duyệt chi và Super Admin

`src/cli/seed/seed-run.ts` `parseDemoMailboxOverrides` (~dòng 329) hiện có `SEED_DEMO_FINANCE_EMAIL`, `SEED_DEMO_IT_EMAIL`. Thêm
`SEED_DEMO_SPENDING_APPROVER_EMAIL` (tài khoản Người duyệt chi của seed v5) và `SEED_DEMO_SUPER_ADMIN_EMAIL` (Super Admin seed), cùng cách:
địa chỉ thường (không `+alias`, `validatePlainMailbox`), **bốn địa chỉ đôi một khác nhau** (lỗi rõ ràng nếu trùng), biến nào không đặt thì
tài khoản đó giữ email seed. Đây là biến **lúc chạy seed** (Owner nhập khi `seed:reset`), không phải biến chạy API. Đổi email Super Admin
phải giữ đúng cách đăng nhập seed đang dùng (đọc `demo-run.types.ts:93`, cách FIN/IT đang đổi `workEmail`/login email; làm y như vậy). Cập
nhật `src/cli/seed/fixture/shared-demo-v5/README.md` (mục biến môi trường demo) và `docs/guides/containers.md` (bỏ câu "bắt buộc
`MAIL_ALLOWED_RECIPIENTS`", ghi luật MX mới).

## 2b. Gửi thư qua API HTTPS của Resend thay vì SMTP (Owner 05/12)

Lý do: VPS có thể bị chặn cổng SMTP (25/465/587); API Resend đi qua HTTPS 443.

- `src/infrastructure/mail/mail-transport.ts` hiện chỉ có `SmtpMailTransport` (nodemailer). Thêm `ResendMailTransport extends
MailTransport` gọi **`POST https://api.resend.com/emails`** bằng `fetch` có sẵn của Node (header `Authorization: Bearer <RESEND_API_KEY>`,
  body JSON `{ from, to: [to], subject, text }`), **không thêm dependency** (không cài SDK `resend`). Timeout 20 giây bằng
  `AbortController`.
- Chọn transport bằng biến **`MAIL_PROVIDER`** = `smtp` | `resend` (mặc định `smtp` để máy dev giữ Mailpit/nodemailer như cũ). `resend` ⟹
  bắt buộc `RESEND_API_KEY` (env-schema báo lỗi rõ nếu thiếu); `SMTP_*` khi đó không bắt buộc. `from` dùng lại `SMTP_FROM` (hoặc đổi tên
  thành `MAIL_FROM` nếu gọn hơn — giữ tương thích: nếu đổi thì vẫn đọc `SMTP_FROM` khi `MAIL_FROM` trống). Đăng ký provider trong module
  mail hiện có (đọc nơi `SmtpMailTransport` được bind cho `MailTransport`, chọn theo `MAIL_PROVIDER` ở đó).
- Ánh xạ lỗi vào `MailSendError` giữ đúng nghĩa hiện tại (`permanent` = thử lại vô ích):
  - HTTP 400, 401, 403, 404, 422 ⟹ `RESEND_<status>`, `permanent: true`;
  - HTTP 429 và 5xx ⟹ `RESEND_<status>`, `permanent: false`;
  - timeout / lỗi mạng ⟹ `RESEND_NETWORK`, `permanent: false`.
- **Không** log API key hay nội dung thư; log chỉ mã lỗi và id thư Resend trả về (nếu có).
- Spec `mail-transport.spec.ts` cạnh file: giả `fetch` (không gọi Resend thật).
- Tài liệu: `docs/guides/containers.md` + `.env.example` thêm `MAIL_PROVIDER`, `RESEND_API_KEY` (giá trị rỗng/ví dụ, không key thật). Sau
  merge Owner đặt trên VPS `MAIL_PROVIDER=resend`, `RESEND_API_KEY=<key Resend đang dùng làm mật khẩu SMTP>`.

## 3. Ví dụ nghiệp vụ (mỗi dòng ≥ 1 test, không sửa kỳ vọng)

| Mã    | Đầu vào                                                                    | Kết quả                                                                              |
| ----- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| VD-1  | `thay.a@fpt.edu.vn`, resolver trả có MX, không đặt allowlist               | gửi                                                                                  |
| VD-2  | `ai.do@gmail.com`, có MX                                                   | gửi                                                                                  |
| VD-3  | `nv.des1@saoviet.example`                                                  | `CANCELLED RECIPIENT_DOMAIN_INVALID`, không gọi DNS                                  |
| VD-4  | `x@abc.test`, `x@abc.invalid`, `x@pc.local`                                | `CANCELLED RECIPIENT_DOMAIN_INVALID`                                                 |
| VD-5  | `x@khong-ton-tai-123.vn`, resolver `ENOTFOUND`/`NXDOMAIN`                  | `CANCELLED RECIPIENT_DOMAIN_INVALID`                                                 |
| VD-6  | `x@co-web-khong-mail.vn`, resolver trả mảng MX rỗng / `ENODATA`            | `CANCELLED RECIPIENT_DOMAIN_INVALID`                                                 |
| VD-7  | `x@gmail.com`, resolver timeout / `ESERVFAIL`                              | không hủy; lỗi tạm thời, thử lại theo outbox                                         |
| VD-8  | `MAIL_ALLOWED_RECIPIENTS=fin@gmail.com` đặt; gửi `ai.do@gmail.com` (có MX) | `CANCELLED RECIPIENT_NOT_ALLOWED` (lớp hạn chế thêm vẫn chạy)                        |
| VD-9  | production, SMTP ngoài, **không** đặt `MAIL_ALLOWED_RECIPIENTS`            | API/worker **khởi động được** (env schema không báo lỗi)                             |
| VD-10 | hai thư tới cùng miền trong 1 giờ                                          | resolver chỉ được gọi 1 lần (đệm)                                                    |
| VD-11 | seed: `SEED_DEMO_SPENDING_APPROVER_EMAIL` trùng `SEED_DEMO_FINANCE_EMAIL`  | seed báo lỗi rõ, không chạy                                                          |
| VD-12 | seed: đặt cả 4 biến khác nhau                                              | 4 tài khoản FIN, IT, SP, Super Admin có đúng email đó; tài khoản khác giữ email seed |
| VD-13 | `MAIL_PROVIDER=resend`, Resend trả 200 `{ id }`                            | gửi xong; request đúng URL, header Bearer, body `from/to/subject/text`               |
| VD-14 | Resend trả 422                                                             | `MailSendError('RESEND_422', permanent: true)`                                       |
| VD-15 | Resend trả 429 hoặc 503                                                    | `MailSendError('RESEND_429'/'RESEND_503', permanent: false)`                         |
| VD-16 | `fetch` hết 20 giây / lỗi mạng                                             | `MailSendError('RESEND_NETWORK', permanent: false)`                                  |
| VD-17 | `MAIL_PROVIDER=resend`, thiếu `RESEND_API_KEY`                             | env-schema báo lỗi, không khởi động                                                  |
| VD-18 | không đặt `MAIL_PROVIDER`                                                  | dùng `SmtpMailTransport` như cũ                                                      |

## 4. Đột biến bắt buộc (bạn chạy, ghi bảng vào log)

| Mã     | Đổi gì                                                      | Test phải đỏ |
| ------ | ----------------------------------------------------------- | ------------ |
| MUT-1  | bỏ kiểm đuôi `.example`                                     | VD-3         |
| MUT-2  | coi MX rỗng là hợp lệ                                       | VD-6         |
| MUT-3  | lỗi DNS tạm thời ⟹ hủy thay vì thử lại                      | VD-7         |
| MUT-4  | bỏ lớp allowlist khi biến được đặt                          | VD-8         |
| MUT-5  | giữ `required()` của `MAIL_ALLOWED_RECIPIENTS` ở production | VD-9         |
| MUT-6  | bỏ đệm theo tên miền                                        | VD-10        |
| MUT-7  | bỏ kiểm trùng 4 email seed                                  | VD-11        |
| MUT-8  | 4xx của Resend ⟹ `permanent: false`                         | VD-14        |
| MUT-9  | 429 ⟹ `permanent: true`                                     | VD-15        |
| MUT-10 | bỏ header `Authorization`                                   | VD-13        |
| MUT-11 | bỏ kiểm bắt buộc `RESEND_API_KEY` khi `resend`              | VD-17        |

## 5. Cách làm

- Skill Preflight: `superpowers:test-driven-development`, `agent-skills:security-and-hardening` (đây là chỗ gửi thư ra ngoài), repo
  `be-quick-check`, `superpowers:verification-before-completion`.
- Nhánh mới từ `origin/dev`: `fix/mail-real-domains`, worktree mới `D:/FPT/FALL2026/Code/fix-mail-domains`.
- LUẬT CỨNG: không đổi nghiệp vụ ngoài mục 1–2; không đọc/sửa `.env*` thật, không gửi thư thật, không đụng VPS; test không gọi DNS
  thật; commit tiếng Anh, không attribution; chỉ push nhánh này; không mở PR. Mã lỗi mới có trong nơi khai báo mã hủy thư + test assert
  đúng mã. Quick check (typecheck, lint file sửa, `arch:check`, `rules:check`, `arch:docs:check`, `test:gates`, `test:scripts`,
  `openapi:export` không drift, unit theo file) ⟹ push ⟹ `gh workflow run ci.yml --ref fix/mail-real-domains` ⟹ log
  `D:/FPT/FALL2026/NOTE MD/logs-mail-domains.txt`: `PACKAGE READY sha=… ci=… mut=<n>/<n> killed`.
- Giả định trong prompt sai với code ⟹ dừng, ghi `WAITING` + bằng chứng file:dòng.
- Sau merge (Owner, ghi trong log để điều phối nhắc): xóa `MAIL_ALLOWED_RECIPIENTS` (và `MAIL_ALLOWED_RECIPIENT_DOMAINS` nếu có) khỏi
  `.env.app` trên VPS, đặt `MAIL_PROVIDER=resend` + `RESEND_API_KEY`, restart api + worker, gửi thử 1 thư; `seed:reset` với 4 biến
  `SEED_DEMO_*_EMAIL`.
