# PROGRESS — W5a

Skill-first: đã đọc `ponytail` (full), `superpowers:using-superpowers`, `superpowers:executing-plans`, `superpowers:test-driven-development`, `.claude/skills/be-quick-check/SKILL.md`, `superpowers:verification-before-completion`, `superpowers:using-git-worktrees`, `openai-docs` và `writing-good-tests.md`.

SPEC/PLAN/QUESTIONS bản 2.0; làm một mình, tuần tự, một nhánh. SPEC/PLAN và LUẬT CỨNG thắng workflow chung của skill. Unit chạy theo file; integration/http chỉ viết và chạy trên CI.

**FIX-W5A-REQ-R1 — đã commit/push, kết thúc gói sửa review:** source `7cf6787597ec9668e084270ea9c263724435c2e7` đã push lên origin/feat/redesign-w5a; baseline b897c4c9; C0/D-1 đã được Owner duyệt. Flags năm mới ưu tiên snapshot Y-1, chỉ Request không có commitment mới dùng batch checklist hai bước của người được duyệt chi. Hai test C0/T4 đã sửa expected theo quyết định mới; DTO enum, error hierarchy, quote substring, manifest cả hai root đã sửa. TDD RED→GREEN; 142 unit/12 files, 352 gates/17 suites, 11 mutant RED→git restore→GREEN. Typecheck/lint/arch/rules/export/format exit 0; OpenAPI chỉ thêm enum vào hai schema, 479 operations. Chi tiết pkg/FIX-W5A-REQ-R1.md. HTTP/integration chỉ viết, chưa có CI mới R1; CI3 phía dưới chỉ chứng nhận source cũ fd8dea8b. Không merge dev, cron giữ tắt. Tự review solo; chưa có reviewer độc lập.

**Phạm vi mới nhất — Owner 30/11 sáng:** Codex chỉ B2 → B3 → B4 → B12 → B5 → CI lần 1 rồi báo cáo/dừng (D-18). B6/B7/B8/B9/B10/B11/B13/T6 đã giao Bảo ở `feat/redesign-w5a-ai`, không tự lấy lại hoặc nhập nhánh. Không sửa ai-assist/decision-analysis*, invoice-*, operating-parameters, seed, README. Hai facade catalog/licensing chỉ thêm method cuối lớp. B2 phải push ngay và ghi `B2 pushed <sha>`. Cron đã Disabled, không bật lại.

**Kết quả cuối — đạt tiêu chí CI Owner, báo cáo rồi dừng:** [46380232238](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46380232238), source `fd8dea8b3959803535a7df5f985b9944a2d496b9`, workflow failure do 637 lỗi nền + đúng hai ngoại lệ C0/T4, **0 đỏ mới khác**. Đủ 637 tên nền: 495 error block giống hệt, 142 chỉ khác UUID, không error block nền đổi khác. 39/39 spec mới xanh; policy-library 12/12 có LB1-01, multi 4/4 có RETURN; M2 đã áp và migrate/drift success. Quality 10934 unit/977 suites, 352 gates/17 suites, 311 script test; E2E 48/48, serial 100/100, timing 31/31. Quick cuối 15/15 lệnh exit 0, 16 unit, 352 gates, 28 capability-script test. D-42/D-44 đã duyệt/áp; các checkpoint đang chạy/chờ bên dưới là lịch sử. C0 D-1 vẫn chờ điều phối duyệt, không ghi nghiệm thu. Không vòng 4 hoặc gói làn -ai; cron giữ tắt.

## Nền và phạm vi

**Owner tiếp tục 30/11, D-20 + D-22:** D-20 đã duyệt và áp; B3 đã kiểm lại trên nền `3d7b0b74` rồi dừng D-23, lưu/restore WIP mới có chứa fixture D-20. Quyền chung cho B3/B4/B12/B5 chỉ nối thêm enum/union/mã lỗi mà SPEC ghi, giữ mọi giá trị cũ/matcher và ghi FIX-TEST. Các checkpoint D-20/D-23 chờ là lịch sử; Owner đã duyệt D-23/T21. Không có quyền mới ngoài phạm vi đó.

- `git fetch origin` thành công; SPEC hiện diện trên `origin/dev` tại `f7995cba8d0c82814ae482f58a3a5487796abb20`.
- Worktree `D:/FPT/FALL2026/Code/w5a`, nhánh `feat/redesign-w5a`, đã push upstream. Identity `baophi852 <baophi852@gmail.com>`.
- Checkout gốc có hai file archive đợt 6 bị xóa chưa commit; giữ nguyên, không thao tác các file đó.
- `pnpm.cmd install --frozen-lockfile --prefer-offline`: exit 0, 1070 packages; `pnpm.cmd prisma:generate`: exit 0, Prisma 7.9.1. Sandbox chặn network ban đầu; lệnh chạy lại với quyền network thành công.
- Baseline được Owner chỉ định: CI `46116992628` (đã xác minh 637 test đỏ/108 file; từng tên test và thông điệp ở JSON bằng chứng).
- Task Scheduler `Codex-W5a-Ping-2h`: đã đăng ký `Ready`, chu kỳ 2 giờ, thời hạn 24 giờ, gửi `codex queue --resume` vào thread `01a22846-ef7c-7373-81ae-64fa01b7e505`. Script/log: `D:/FPT/FALL2026/NOTE MD/CodexCron/w5a-ping.ps1`, `w5a-ping.log`. Chưa có lượt chạy tự động; file `w5a-stop` chặn ping khi kết thúc.

## Gói

| Gói | Trạng thái                       | SHA      | Ca SPEC                      | Lệnh kiểm / số thật                                                                      | CI                                                               |
| --- | -------------------------------- | -------- | ---------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| C0  | Owner duyệt D-1 (FIX-W5A-REQ-R1) | be9cc527 | §5.6, S7                     | 15 JSON; clone autocrlf=true 30/30 SHA-256; quick checks exit 0; 349 gates               | HTTP có 1 test cũ lỗi thời; FIX-TEST                             |
| T1  | xong-unit                        | 29fc188e | §5.1–5.5, §8.1               | 80 pass/0 fail; 349 gates; quick checks exit 0; 2 đột biến restore xanh                  | quality/unit và HTTP ai-assist xanh; kiểm gói đạt                |
| T2  | xong-unit; xem CI                | 9927fead | §6.6, S5                     | 9 pass/0 fail; 349 gates; quick checks exit 0; 2 integration đã viết                     | 2/2 Redis integration xanh; kiểm gói đạt                         |
| T4  | xong-unit; xem CI                | 547c52de | §6.4.2, §6.7, §6.12          | 206 pass/0 fail; 349 gates; quick checks + Prisma validate/generate exit 0               | 14/14 integration mới + schema drift xanh; 1 test enum cũ đỏ     |
| T3  | xong-unit                        | 61fe8b16 | §10 T10                      | tier assertion đỏ→xanh; typecheck/arch/graph/rules/export exit 0; 349 gates              | quality/unit và HTTP ai-assist xanh; kiểm gói đạt                |
| B1  | xong; cổng CI đạt                | 22a33e46 | §6.2.1(1),(9),(11)           | 93 pass/0 fail; 349 gates; quick exit 0; 3 đột biến restore xanh; 479 routes             | CI 46380232238: unit mới PASS, policy-library 12/12; cổng CI đạt |
| B2  | xong; cổng CI đạt                | c80eeaab | §6.2.1(2), W5A-7/8           | 37 pass/0 fail; 349 gates; quick exit 0; 6 đột biến restore xanh; 479 routes không drift | CI 46380232238: device-bound 5/5, unit mới PASS; cổng CI đạt     |
| B3  | xong; cổng CI đạt                | 730d92e2 | §6.2.1(3–10), S4, T19/T21    | 82 unit pass; 352 gates; quick exit 0; 7 đột biến restore xanh; 479 operation            | CI 46380232238: confirmation 13/13, HTTP need 8/8, multi 4/4     |
| B4  | xong; cổng CI đạt                | a76a882b | §6.2.1(3–10), S4/T19/T20/T21 | 136 unit; 352 gates; quick exit 0; 8 đột biến restore xanh; 479 operations               | CI 46380232238: HTTP spend 10/10, multi 4/4; RETURN D-43 xanh    |
| B12 | xong; cổng CI đạt                | 0b53a92d | §6.2.2, cross-check-group    | 63 unit; 352 gates; quick exit 0; 10 đột biến restore xanh; 479 operation                | CI 46380232238: group integration 13/13, HTTP 18/18              |
| B5  | xong; cổng CI đạt                | a37bfe39 | §6.2.1(11), §8 M2, W5A-9     | 91 unit; 352 gates; quick exit 0; 10 đột biến restore xanh; 479 operation                | CI 46380232238: flags 8/8; M2 migrate/drift success              |
| B6  | ngoài làn Codex — giao Bảo       | —        | theo D-18 / PLAN §1.1        | không làm trên nhánh này                                                                 | nhánh feat/redesign-w5a-ai; Owner gộp                            |
| B7  | ngoài làn Codex — giao Bảo       | —        | theo D-18 / PLAN §1.1        | không làm trên nhánh này                                                                 | nhánh feat/redesign-w5a-ai; Owner gộp                            |
| B9  | ngoài làn Codex — giao Bảo       | —        | theo D-18 / PLAN §1.1        | không làm trên nhánh này                                                                 | nhánh feat/redesign-w5a-ai; Owner gộp                            |
| B11 | ngoài làn Codex — giao Bảo       | —        | theo D-18 / PLAN §1.1        | không làm trên nhánh này                                                                 | nhánh feat/redesign-w5a-ai; Owner gộp                            |
| B8  | ngoài làn Codex — giao Bảo       | —        | theo D-18 / PLAN §1.1        | không làm trên nhánh này                                                                 | nhánh feat/redesign-w5a-ai; Owner gộp                            |
| B13 | ngoài làn Codex — giao Bảo       | —        | theo D-18 / PLAN §1.1        | không làm trên nhánh này                                                                 | nhánh feat/redesign-w5a-ai; Owner gộp                            |
| T6  | ngoài làn Codex — giao Bảo       | —        | theo D-18 / PLAN §1.1        | không làm trên nhánh này                                                                 | nhánh feat/redesign-w5a-ai; Owner gộp                            |
| B10 | ngoài làn Codex — giao Bảo       | —        | theo D-18 / PLAN §1.1        | không làm trên nhánh này                                                                 | nhánh feat/redesign-w5a-ai; Owner gộp                            |

## Tiếp tục theo Owner 30/11/2026

B2 pushed c80eeaabbdb750cd6d6d9ffa848c54555fd4da47

- B2 đã qua đủ §2 sau duyệt D-19; scope assert 28 file / 21 TS, không ngoài danh sách, chỉ thêm dòng ở hai facade cuối lớp và file chung nguồn. Sau commit git status -s rỗng. Tiếp B3; chưa CI mới vì CI1 chạy sau B5.

- **B2 hiện dừng D-19:** sau hai lượt sửa lint, plan.repo.ts còn 502 >500. Đã lưu WIP 22 file (53050 bytes, SHA-256 `9a0df704ada8d2f0616fb740e751d0eb9667f59124b30a3ffc495d3d8c6b9853`) và restore đúng file, không commit/push code đỏ. Đề nghị thêm repo helper + spec cạnh nhau, patch 6702 bytes/SHA-256 `232512d3b4aa12aa6d7307e4d7c085b2fc6ad1aceed9a3e1c89ea5d261c0b1ab`, chưa áp; xem pkg/B2.md. D-17 đã được duyệt, không còn blocker cũ. Chưa có dòng B2 pushed vì gói chưa đạt gate.

- **B2 dừng preflight D-17:** cần mở đúng `catalog/plan/plan-facts.service.ts`, `licensing/assignment/assignment.service.ts` để chuyển tiếp query lô qua dependency hiện có. Hai facade đã đủ 8 dependency, không thêm repo thứ 9. Đã chuẩn bị scope patch (1758 bytes, SHA-256 `35c713ce32860c042d7f49108b0f06ab018686b964b70994c813f43024321623`), apply --check exit 0, chưa áp; WIP B2 rỗng vì chưa sửa source. Xem `pkg/B2.md`. B1 đã xong, các gói sau vẫn phụ thuộc B2; không tự mở phạm vi hoặc bật lại ping.

- B1 đã commit/push `22a33e46e8442182451e900056c674fdd86d098b`. Sau commit, `git status -s` rỗng trước cập nhật bằng chứng này. Format cuối exit 0; scope assert đúng 24 file / 19 TS, không ngoài danh sách; OpenAPI + shared manifest chỉ thêm dòng; self-review đã xong. Chưa có CI cho source B1.
- **Cron hiện tại:** người dùng yêu cầu tắt ping. Đã xác minh `Codex-W5a-Ping-2h` Disabled và stop marker tồn tại (D-16); không tự bật lại. Các mô tả Ready/lần kế bên dưới là lịch sử, không phải trạng thái hiện tại.

- **Cập nhật mới nhất:** Owner trả lời “Duyệt đúng 4 file, tiếp tục B1” cho D-14. Đã áp lại patch kết hợp, triển khai trong phạm vi này. Các ghi chép dừng D-14 ngay dưới là checkpoint lịch sử trước khi nhận trả lời; hiện tiếp tục B1. D-15 xử lý vị trí map chữ chuẩn trong file có sẵn để gỡ vòng capability; không đổi nghiệp vụ.

- D-9/D-10 được duyệt đúng Owner mục 1–2: đã kiểm đủ SHA-256 và áp hai patch cùng test WIP. Lệnh unit hai file trong `pkg/B1.md`: 6 fail / 30 pass / 36 tests, đúng thiếu hành vi mới. Fixture đổi duy nhất mã, giữ assertion; ghi FIX-TEST.
- D-14: thiếu codec answers và unit spec persistence trong PLAN §3.1. Đã đề nghị đúng bốn file trong `pkg/B1.md`, chưa tạo file ngoài danh sách. Theo Owner mục 5 dừng B1, lưu `D:/FPT/FALL2026/NOTE MD/CodexCron/w5a-B1-owner-resume.patch` (8338 bytes; SHA-256 `3ccdb3611a2de533782c219a562a95120681f1fccb90faa19698ffa960d9a720`), restore đúng năm file; `git status --porcelain` rỗng trước cập nhật tracker; patch `git apply --check` exit 0. Quyền D-9/D-10 không bị thu hồi; khi D-14 được duyệt chỉ áp patch kết hợp một lần.
- Các gói phụ thuộc giữ nguyên theo D-12; không mở CI nghiệp vụ khi chưa có B1–B5, không nhảy gói hoặc coi ping là quyền mở phạm vi. Chưa kết thúc nhiệm vụ; báo cáo này là checkpoint chờ D-14.
- Owner mục 3–4 giữ nguyên hai test C0/T4 và cho phép chúng ngoài 637 tên + thông điệp nền; mọi spec mới phải xanh, không đỏ mới khác. Không coi đây là phê duyệt C0 hay toàn nhánh.

## CI lần 1 sau B5 — lượt đầu chưa đạt, đang sửa vòng 1

[46358981786](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46358981786), head `06443d7c3f1f322fdc6f0759b20f62026677df57`, source B5 `a37bfe39c594423f0353ac65e118ab33949957ae`, kết luận failure. 678 đỏ = đủ 637 nền theo tên + message + hai ngoại lệ C0/T4 + **39 đỏ mới khác**. M2 migrate/drift skipped do quality unit đỏ. Có đủ 39 spec mới trong artifact: 306 test, 281 pass/25 fail. Chi tiết mọi tên/message và job ở [CI-CLASSIFICATION-46358981786.md](CI-CLASSIFICATION-46358981786.md).

Vòng sửa 1: fixture monthly thêm flags: []; bốn example đổi placeholder ngắn (4 unit mới RED→GREEN); D-37 được Owner duyệt đúng một dòng chẩn đoán seed; D-39 sửa nhóm OTHER/lifecycle của bốn spec integration mới, giữ mọi assertion. Quick cuối 148 unit/17 spec, 352 gates/17 suites, 12 TS lint và các bước exit 0; integration chỉ viết, chưa GREEN lại trên CI. Đã commit/push vòng sửa 1 `b271f66e8c53853dcb93fe85e82efa72f790c66b`; lượt kiểm lại [46363270183](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46363270183) đang chạy trên đúng ref. D-40 xin đúng hai file seed; D-41 xin patch ba test cũ; cả hai chưa có quyền và chưa áp. Source seed và ba test cũ ngoài scope giữ nguyên, không coi là nợ nền hoặc ngoại lệ thêm. Cron đã đọc lại Disabled, stop marker True.

## CI1 vòng sửa 2 đã push; kiểm lại vòng 1 kết thúc

### Kết luận cuối CI vòng sửa 3

[Đủ 639 test đỏ và message](CI-CLASSIFICATION-46380232238.md); JSON gốc NOTE MD/CodexCron/w5a-ci-46380232238-classification.json và acceptance.json. Artifact đếm 639 fail trùng parser, không runtime suite error hoặc artifact thiếu. Hai ngoại lệ so đúng tên/error block với run trước; không thêm ngoại lệ. Đủ 29 unit spec mới PASS trong full log và 10 HTTP/integration spec mới 95/95. Unit artifact cuối chỉ 30 test/2 file do script ghi lại; không thay full unit 10934/977.

Ca sửa CI đã kiểm thật: seed-bootstrap 2/2, seed-calendar 3/3, seed-rerun 3/3, seed.integration 8/8, seed-check-runtime 3/3; D-41 review-view 7/7, need-checklist 13/13, policy-library 12/12. B3 confirmation 13/13, B4 multi 4/4, B12 group 13/13, B5 flags 8/8. Quality log ghi Applying migration 20261215000200_w5a_commitment_flags và drift success; không áp DB/seed/migration local.

Run cuối chứa dcc4bd83 (D-40/D-41), 9851651e (D-43), fd8dea8b (D-42/D-44). Các commit sau chỉ tài liệu bằng chứng. Không còn WIP source cần áp lại hoặc gói trong làn dừng chờ phạm vi; C0 D-1 vẫn là duyệt bộ vàng còn chờ, làn -ai ngoài phạm vi. Patch lịch sử/hash giữ trong logsCodex.txt, không áp lại. Nợ đợt 8 heldBy.orderBy giữ nguyên. Full test chỉ chạy trên CI GitHub.

**Owner đã duyệt D-42/D-44, đã áp hai patch vào đúng ba file.** Hash đầy đủ/apply --check đều đạt; README/script và kỳ vọng lịch sử POL-MF1 đúng proposal. Đang chạy bộ kiểm nhanh cuối trước push/dispatch CI vòng 3, không tạo migration bổ sung hoặc tự vòng 4. Các đoạn chờ D-42/D-44 ngay dưới là lịch sử.

Kiểm nhanh cuối sau áp D-42/D-44: 15/15 lệnh exit 0, 16 unit/2 suites, 352 gates/17 suites, 28 capability-script test/8 suites; typecheck/lint/arch/rules/OpenAPI/graph/routes/capabilities requests + ai-assist/rules-format/Prettier đạt. OpenAPI/docs/generated không drift; integration LB1-01 chưa chạy local. Bằng chứng w5a-CI1-final-results.json và pkg/CI1-fix3.md; tiếp commit/push/dispatch đúng CI vòng 3, không tự vòng 4.

**Bổ sung LB1-01 theo Owner — D-44 chờ duyệt.** Chứng minh offline toàn bộ tám content backfill bằng template trước B1; chỉ hai câu PERSON W5 làm template hiện tại khác. D-41 đã có trong dcc4bd83, chưa nằm trong CI 46363270183 (head b271f66e); chưa gọi test đã xanh lại. Đề nghị giữ test theo revision lịch sử, patch mới chỉ comment + giới hạn filter hai mã vào POL-MF1, bảy policy khác nguyên content/toEqual. w5a-CI1-LB1-history-scope-proposal.patch 1034 bytes SHA-256 52454884bfa489664257d8c1a26eaf4a14165efde90bf86beaa917b652ca68bb, apply --check exit 0, chưa áp; không tạo/sửa migration. Script/JSON/proposal đầy đủ ở NOTE MD/CodexCron/w5a-LB1-history-proof.py, w5a-LB1-history-proof.json và w5a-CI1-LB1-proposal.md. D-42 cũng chưa duyệt; chưa dispatch CI vòng 3 hoặc tự vòng 4.

**Vòng sửa 3 D-43 đã commit/push `9851651eeb7df89994be2c3d31c010d66d16bc1e`.** Đúng một block assertion RETURN dùng localeCompare cả hai vế; source và mọi assertion APPROVE giữ nguyên, scope assert đúng bảy file gồm sáu tài liệu bằng chứng. Bộ kiểm tuần tự 12 lệnh exit 0: typecheck, lint một integration, arch, rules, gates 352/17 suites, OpenAPI không drift, unit batch decision 16/1 suite, graph/routes/capabilities requests + ai-assist và format-write. Ba kiểm tài liệu cuối rules:check/rules:format/Prettier changed files exit 0; git diff --check exit 0; git status -s rỗng sau commit. Push exit 0, dcc4bd83→9851651e. Cron xác minh lại Disabled, stop marker True. D-42 vẫn chưa duyệt/áp, chưa dispatch lượt CI vòng 3 vì hai lỗi script đã biết vẫn chặn M2 drift; không tự vòng 4. Chi tiết pkg/CI1-fix3.md.

Owner đã duyệt D-40 đúng hai file seed và D-41 đúng patch ba test cũ. Đã áp D-41 sau kiểm hash/apply --check; D-40 có RED 4 fail/22 pass → GREEN 26, cuối 29 seed + 5 checklist-kit unit = 34 pass. Quick typecheck/lint 5 TS/arch/rules/export/format exit 0; 352 gates. Tám mutation đều RED → git restore → GREEN; sau restore unit 34/34. Đã commit/push `dcc4bd83c6ce5d9ee1676c32512d698783eee7c3`. Source/rules ngoài đúng hai file seed không đổi, không chạy seed/DB local.

CI1 kiểm lại [46363270183](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46363270183) kết thúc failure, head b271f66e, chưa chứa dcc4bd83. HTTP 1 fail/2931 pass, chỉ ngoại lệ C0; lỗi ví dụ đã hết. Unit quality 10917 pass/977 suites, gates 352 pass; Node script 309 pass/2 fail/311 tests. M2 drift skipped. [Bảng từng test và message](CI-CLASSIFICATION-46363270183.md): 495 lỗi nền cùng error block, 142 chỉ khác UUID; 652 Jest đỏ cộng hai script Node, không đếm trùng parent TAP. Chín seed và ba test cũ đã có fix2 nhưng chưa được run này kiểm; còn một ca mới RETURN ở multi cần D-43.

29/29 unit spec mới đều PASS trong full log; artifact có đủ 10/10 HTTP/integration spec mới, 94 pass/1 fail/95 tests. Unit artifact cuối chỉ 30 test/2 file, không dùng để thay full log 10917/977. B1/B2 unit mới và B2 device-bound 5/5; B3 confirmation 13/13 + HTTP need 8/8; B4 HTTP spend 10/10 nhưng multi 3/4; B12 group integration 13/13 + HTTP 18/18; B5 flags 8/8. Cổng chung vẫn chưa đạt vì còn đỏ mới và M2 chưa chạy.

D-42 proposal thực tế `w5a-CI1-capability-card-proposal.patch`: 6091 bytes, SHA-256 `dbe1d8a85cca27939aa2216efbf762927a90752157c99cfa2f519824ed59a995`, apply --check exit 0, chưa áp. D-43 `w5a-CI1-return-assertion-proposal.patch`: 906 bytes, SHA-256 `e2c7644e0e1e3837df592df56b09927a644594a622d56bb0569e777ff083c0fb`, apply --check exit 0, chưa áp; chỉ đề nghị sắp hai vế đúng assertion RETURN, giữ toEqual và mọi kiểm thứ tự APPROVE. Đã hỏi quyền và thêm vòng sửa vì đã dùng hai vòng CI. Không coi continue là duyệt hai đề nghị này.

## CI kỹ thuật bổ sung — failure, chưa thay thế cổng nghiệp vụ

[46294459075](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46294459075), head `61fe8b16833fa53eab9239e10e07507f10ff68bf`. Chạy sớm vì B1 dừng, không thay thế cổng nghiệp vụ sau B5. Trước dispatch: export/graph/routes/capabilities requests + ai-assist exit 0, 479 operations, không API drift.

- `quality`: success; 957 suites / 10691 unit pass; 17 suites / 349 gates pass; schema drift và OpenAPI export xanh. Cả 9 unit spec mới xuất hiện PASS trong log.
- T4: `ai-analysis-schema.integration-spec.ts` 14 pass / 0 fail; T2: `account-rate-limit.integration-spec.ts` 2 pass / 0 fail. Artifact shard 2 xác minh số thật, PostgreSQL và Redis thật; không gọi Modal.
- Tổng đỏ: 639 test / 110 file. Đủ 637 tên nền (108 file); thêm đúng hai test cũ lỗi thời C0/T4, ghi FIX-TEST, không nới assertion. Owner 30/11 mục 3–4 cho phép đúng hai ngoại lệ này; conclusion của run vẫn `failure`. Việc so thông điệp có các khác biệt UUID/thứ tự admin nêu dưới, không giấu chúng thành khớp nguyên byte.
- Trong 637 tên nền: 494 cùng khối lỗi sau cắt code frame; 142 chỉ khác UUID; một ca vendor admin đảo thứ tự hai object, đã assert cùng tập object và phần lỗi còn lại giống. Raw primary message: 495 giống / 142 khác UUID. Giữ raw + khối lỗi đầy đủ trong JSON bằng chứng.
- HTTP: 1 fail / 2895 pass. Shard 1: 257 fail / 1929 pass / 1 skipped; shard 2: 180 fail / 1961 pass; shard 3: 201 fail / 1839 pass / 4 skipped. Không thêm skip.
- Inband: 31 timing + 100 serial pass. Smoke: 48 pass. Không deploy.
- Phân loại **từng tên test + thông điệp**: [CI-CLASSIFICATION-46294459075.md](CI-CLASSIFICATION-46294459075.md); dữ liệu/raw/artifact ở `D:/FPT/FALL2026/NOTE MD/CodexCron/w5a-ci-46294459075-*`.
- CI lần 1 nghiệp vụ, lần 2/3 chưa tới điều kiện; không chạy lại cùng code để che lỗi. D-9/D-10 đã được duyệt; D-14 mới đang chờ Owner.

## Pre-flight giao diện

| Sản xuất → dùng   | Giao diện                                      | Kết luận                                                        |
| ----------------- | ---------------------------------------------- | --------------------------------------------------------------- |
| C0 → T1           | Owner duyệt D-1 (FIX-W5A-REQ-R1)               | T1 parse và kiểm SHA; chưa có schema trước C0                   |
| T1/T4 → B9/B11    | contract v2, repo DB, lỗi client               | giữ v1 gửi tới T6, giữ v1 đọc lịch sử lâu dài                   |
| B1/B2 → B3/B4/B12 | câu PERSON chuẩn, luật theo key, mode bắt buộc | chỉ APPROVE; group theo người; không nới guard cũ               |
| B4/B12 → B5       | cờ trong bộ nhớ trước ghi checklist            | cần cả xác nhận nhu cầu trước đó và dòng được duyệt             |
| B6/B7 → B9/B13    | facade bước mở và căn cứ theo vai              | vòng tự quét, không listener/ghi trong tx giao bước             |
| B11 → B8          | F4 qua documentId                              | VERIFIED so tuyệt đối; nhiều dòng không điền quantity/unitPrice |
| B7/CI → T6 → B10  | thay 3 route trước gỡ tóm tắt/khóa             | không gỡ trước CI xanh                                          |

## Đột biến

| Gói | Đột biến                                                | Đỏ → restore xanh                                                         |
| --- | ------------------------------------------------------- | ------------------------------------------------------------------------- |
| T1  | UTF-16 thay code point; bỏ retry                        | 2 fail/18 pass → 20 pass; 7 fail/30 pass → 37 pass                        |
| T2  | bỏ `!isBlocked`                                         | 1 fail/3 pass → 4 pass                                                    |
| T4  | bỏ SKIP LOCKED (SQL unit); bỏ subject id; bỏ NFKC       | 1 fail/2 pass → 3 pass; 2 fail/1 pass → 3 pass; 1 fail/4 pass → 5 pass    |
| B1  | bỏ khóa chữ; bỏ APPROVE; coi note null là chưa xác nhận | 4 fail/13 pass → 17 pass; 4 fail/2 pass → 6 pass; 2 fail/9 pass → 11 pass |

| B3 | `approve-only` | 4 fail/9 pass → git restore → 13 pass |
| B3 | `ticket-no-writes` | 2 fail/23 pass → git restore → 25 pass |
| B3 | `ticket-guards-first` | 1 fail/24 pass → git restore → 25 pass |
| B3 | `override-audit` | 1 fail/12 pass → git restore → 13 pass |
| B3 | `audit-after-decision` | 2 fail/11 pass → git restore → 13 pass |
| B3 | `confirmation-line-key` | 1 fail/5 pass → git restore → 6 pass |
| B3 | `post-nested-inventory` | 4 fail/33 pass → git restore → 37 pass |

Chi tiết lệnh `git restore` và giới hạn bằng chứng trong `pkg/T1.md`, `pkg/T2.md`, `pkg/T4.md`. Chưa chạy đột biến DB trên CI.

## Mã lỗi/thông điệp mới

- B12/B5 không thêm mã lỗi hoặc message mới; B5 chỉ thêm metadata `APPROVED_DESPITE_CROSS_CHECK`.

- B4 dùng lại `POLICY.CROSS_CHECK_UNCONFIRMED`/message B2, audit `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN` và hai reason B3 trong wire spend; không khai mã/message mới.

- B3 đã triển khai và kiểm local: audit `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN`; result reason `CROSS_CHECK_UNCONFIRMED`, `CROSS_CHECK_PENDING`. Dùng lại HTTP 422/message của B2; source B3 `730d92e2` qua bộ kiểm đầy đủ. Điều phối gắn các mã/thông điệp khi gộp sau khi gói qua gate.

`AI.QUEUE_EXPIRED` (T4, nội bộ; không thêm thông điệp HTTP). Các lỗi client T1 không tạo mã HTTP mới; mapper v1 giữ nguyên.

- T1 thêm `AiServiceDocumentUnreadableError`: `The document has no readable PDF text.`; `AiServiceContextRejectedError` giữ thông điệp an toàn của `AiServiceUnavailableError` (chỉ status/code, không body/token/URL).
- Mã contract v2 (không phải mã endpoint BE mới): `CONTEXT_INVALID`, `UNAUTHORIZED`, `CONTRACT_VERSION_MISMATCH`, `CONTEXT_TOO_LARGE`, `DOCUMENT_UNREADABLE`, `BUSY`, `MODEL_ERROR`, `MODEL_LOADING`, `MODEL_TIMEOUT`.
- B2 đã push sau duyệt D-19: HTTP 422 `POLICY.CROSS_CHECK_UNCONFIRMED`, message `Cross-check mismatches must be confirmed before approval.`; lỗi lập trình nội bộ `Approval cross-checks cannot be skipped.` không ánh xạ mã HTTP riêng.
- B1 thêm mã HTTP 422 `POLICY_LIBRARY.CROSS_CHECK_TEXT_FIXED`, message `Cross-check questions must keep their canonical text and PERSON check.`, details `{ items: string[] }`. Đã triển khai trong source và ví dụ hai route draft, thêm dòng manifest dùng chung; chưa có mã thành công HTTP BE hay audit action mới. B3/B4 đã push; B9/B11 thuộc làn Bảo. Điều phối gắn mã/message mới vào khung vi/en khi gộp.

Full test chỉ chạy trên CI GitHub.

## Bằng chứng bổ sung

- Baseline đã tải artifact và `--log-failed`, xác minh bằng lệnh: 637 test đỏ / 108 file. Parser giữ tên từng test, thông điệp và failure block ở `D:/FPT/FALL2026/NOTE MD/CodexCron/w5a-baseline-46116992628-tests.json` (637 khóa duy nhất). Run: https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46116992628; head `595cdc4872de98495cd6657da5a2ebdd0f7839c1`.
- Cron lịch sử lúc tạo: `PT2H`, `P1D`, lần kế khi đó `2026-11-30T02:11:41+07:00`; đã tắt theo D-16. Kiểm lại sau B5 ngày 30/11: `Disabled`, stop marker `True`.
- C0: clone cục bộ mới ở `D:/FPT/FALL2026/NOTE MD/CodexCron/w5a-c0-clone`, `core.autocrlf=true`, 30/30 SHA-256 đúng. Không kiểm bản repo AI.
- T1: thêm hai method bắt buộc vào fake `UnconfiguredModel` trong `ai-service-clients.service.spec.ts` để consumer hiện có biên dịch; không đổi assertion/kỳ vọng. File thuộc capability `ai-service/**` của làn kỹ thuật (PLAN §3.1).
- T1: schema red ban đầu do thiếu module (0 test chạy); sau triển khai, ca base64 5 MiB đỏ thật (`RangeError` ở regex), sửa round-trip Buffer và 20/20 schema test xanh. Không gọi đây là red của toàn bộ 20 assertion.

## Gộp hai làn W5a và đợt 6 trên `int/redesign-w5a` (30/11)

- Nhánh `int/redesign-w5a`: merge `origin/feat/redesign-w5a` (làn req, `2a0d4348e`), rồi `origin/dev` (đợt 6, `876f72df8`). Giữ T6 xóa module `queue-summary`; đăng ký `AI_FEEDBACK.RECORDED` và `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN` vào danh mục audit; thêm vi/en cho `POLICY.CROSS_CHECK_UNCONFIRMED` và `PURCHASE_INVOICE.RECONCILIATION_FOUND`; số operation 486.
- R1b (`dbaee59ba`): cờ Finance của commitment đầu năm lấy từ commitment gần nhất của cùng request ở năm trước năm đang tạo; không có thì rơi về checklist.
- CI run 1 [46411676181](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46411676181) (`dbaee59ba`): 639 tên integration đỏ = 637 nền + hai ca R1b mới; quality đỏ hai unit `ai-service-client`; http-contract đỏ tám ca cross-check. Run 2 [46416116655](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46416116655) (`85e42b0c3`) và run 3 [46421011832](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46421011832) (`c56ee62c9`): quality, http-contract, inband, smoke xanh; integration 638 tên = 637 nền + ca fallback đầu-cuối R1b. LB1-01 xanh.
- Ca fallback đầu-cuối R1b bị gỡ (không dựng được request đã duyệt mà không có commitment: guard lịch sử chặn xóa, user test không phải superuser); nhánh fallback được phủ bằng unit và ca integration mức repo. Chi tiết ở `FIX-TEST-w5a.md`.
- Vòng review gộp: sửa chữ vi (`POLICY.CROSS_CHECK_UNCONFIRMED`, nhãn audit `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN`, `AI_INVOCATION.*`); `setAiSwitch` và ba integration-spec AI dùng `putOperatingParameter`; `AiServiceContextRejectedError` ⟹ `AI.INTERNAL_ERROR` có unit test và log ERROR bằng `describeForOperator`/`traceForOperator` ở cả hai run service (SPEC §5.5). Danh sách vi/en hoãn wave 8 ở `FIX-TEST-w5a.md`.
