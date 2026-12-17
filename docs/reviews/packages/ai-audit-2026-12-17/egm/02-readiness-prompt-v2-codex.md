# Kiểm định AI — 02-readiness `PROMPT-NEON.md` bản 2 (Codex `gpt-6.2-sol` high, chỉ đọc, qua agent bọc Sonnet; AI `main` `587aa1241`, BE `dev` `c4546856a`) — nguyên văn

## Blocker

- **Harness BE chạy tay sẽ làm đỏ CI.** `*.ai-audit-spec.ts` khớp quy tắc nhận diện spec, nhưng `test/ai-audit/` không thuộc runner nào đã đăng ký. Jest config riêng vẫn chạy được bằng tay, còn `pnpm test:discovery` trong `pnpm check` sẽ báo lỗi. Dùng hậu tố `*.ai-audit.ts` với `testMatch` riêng, hoặc mở allowlist để đăng ký runner chỉ chạy tay. PROMPT-NEON.md:12 · `scripts/verify/test-layout.mjs:3,41` · `scripts/verify/runners.mjs:5` · `package.json:64`.
- **App dev bị dừng trước khi chạy hết các lượt.** Trình tự hiện tại deploy một lần rồi stop sau mỗi lượt. Làm đúng thứ tự này thì lượt 2 và 3 không có app để warmup, còn E chưa có vị trí xác định trong vòng đời deploy. Chốt chu trình deploy → kiểm model thật → warmup → chạy → stop cho từng lượt, đặt E trong một lượt cụ thể và retry hữu hạn chính mẫu gặp `MODEL_LOADING` đầu tiên để giữ đủ mẫu. PROMPT-NEON.md:103 · AI `README.md:110,133`.
- **Ghi GAP có thể làm cổng BE xanh dù ca thất bại.** Dòng 97 cho phép "100 % khớp (hoặc GAP đã ghi)", trong khi D17-D yêu cầu BE và ngoại lệ đạt 100%. Ca lệch phải giữ trạng thái chưa đạt và được ghi GAP để điều phối xử lý. PROMPT-NEON.md:97 · DECISIONS.md:359.
- **Cổng tài liệu vẫn cho hai cách chấm AU-8.** OCR có thể trả giá trị đúng với `NEEDS_CHECK`, còn scorer tham chiếu chỉ cộng trường đúng ở trạng thái `VERIFIED`. Bản 2 cũng chưa khóa `locale`, `businessDate` và việc đối chiếu đủ một dòng cho mỗi ID nhãn trong từng lượt. Chốt các đầu vào và quy tắc này, giữ nhãn vắng ngoài tử số lẫn mẫu số, rồi quét riêng mọi đầu ra `VERIFIED`, kể cả các trường mapper trả thêm ngoài danh sách ô của scorer cũ. PROMPT-NEON.md:35 · `PROMPT-NEON.md:46,50–53` · BE `score-invoice-eval.ts:29–38,120–148,172` · `invoice-span.policy.ts:467–474,505–521`.
- **AU-14 có thể đạt khi hai câu hỏi đổi tiền đề cho nhau giữa các slot.** `questions` là chuỗi tự do theo từng slot, còn bản 2 chốt danh sách dữ kiện và so tập tiền đề ở cấp mẫu. Cần chốt mã tiền đề được phép theo từng slot và cách chấm câu diễn đạt lại. Cùng cổng này, `STATES_TASK` với `quote: null` qua được schema và phép đếm trích dẫn ngoài nguồn, dù prompt model yêu cầu trích dẫn công việc từ `reason`. Chốt cả quy tắc có hoặc vắng trích dẫn theo từng nhánh. PROMPT-NEON.md:65 · AI `contract_v2.py:170–190` · `prompts/access_request_analysis_v2.py:25–45`.

## Major

- **AU-25 chưa chỉ đúng điểm giả lập nghẽn.** `503 BUSY` phát sinh ở bộ đọc PDF trước khi model runner được gọi. Nếu làm chậm model runner, test đi vào đường timeout của AU-26. Chỉ định làm đầy semaphore của bộ đọc và xác nhận model runner chưa được gọi, theo test hiện có. PROMPT-NEON.md:75 · AI `app_v2.py:194–202` · `pdf_isolated.py:83–89` · `tests/test_ceiling_contract.py:146–156`.

## Minor

Không có.

**Xác nhận 10 điểm lượt trước**

- **4 Blocker.** Mã HTTP và mã lỗi **AU-21–27 đều khớp**, với cách kích AU-25 còn hở như trên. Bảng **AU-31–39 khớp hành vi BE** khi dựng đúng tiền điều kiện. Riêng AU-38, test tích hợp được dẫn chỉ kiểm `503` và kết quả trên kỳ, nên vẫn cần bằng chứng invocation `FAILED` trước khi tính ca đạt. Hai cổng chấm Request và tài liệu đã có nhãn chốt trước, cặp AU-14 và policy BE, nhưng còn các lỗ hổng chấm nêu trên. AI `errors.py:22–57`, `app_v2.py:75–92,143–202` · BE `decision-analysis-model.integration-spec.ts:31–46`, `invoice-reading.controller.ts:43–53,86–91`, `invoice-reading.http-errors.ts:7–12`, `ceiling-document.controller.ts:21–46`, `ceiling-document-reading.service.ts:50–69,173–192`, `ceiling-document-reading.integration-spec.ts:120–127`, `ceiling-document.policy.ts:40–43`.
- **4 Major.** Dispatch `ci.yml` và `nightly.yml` trên nhánh test đã đúng, với `ref` nightly ghim SHA checkout. Allowlist và lệnh kiểm AI đã cụ thể. Harness MODEL đã có entry point nhưng vướng test discovery. Đích app và Secret dev, kiểm model thật và lọc `baseUrl` đã được chốt, còn trình tự redeploy giữa các lượt. `PROMPT-NEON.md:9–13,99–114` · BE `.github/workflows/ci.yml:51–54`, `.github/workflows/nightly.yml:9–15,48–52`.
- **2 Minor.** Đã bỏ `ACCESS_REQUEST_QUEUE_SUMMARY` khỏi phạm vi gọi AI và ghi đường dẫn đầy đủ cho `logs.txt`. Khối luật cứng khớp mẫu sau hai thay thế được phép. `PROMPT-NEON.md:13,23,126–136` · `PROMPT-CODER-LUAT-CUNG.md:6–16`.

Phạm vi xác nhận tĩnh gồm PROMPT bản 2 chưa commit, báo cáo `egm/01`, D17-D/E và mẫu luật. Mã nguồn hai repo được đọc qua `git show` tại AI `origin/main=587aa1241` và BE `origin/dev=c4546856a`. Không đọc mã nguồn working tree, sửa tệp, chạy test/build, dispatch CI hay deploy.

Chưa giao code được
