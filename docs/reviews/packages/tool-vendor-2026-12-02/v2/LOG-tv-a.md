# Log TV-A

Mốc gốc `bfb8901d`. Tài liệu áp dụng gồm SPEC 2.2, PLAN 2.2, ERRATA 2.3 và hướng dẫn L3 do Owner cung cấp. Dùng `using-git-worktrees` để tách nhánh, `executing-plans` để thực hiện theo thứ tự, `test-driven-development` để kiểm tra hành vi, `systematic-debugging` để chẩn đoán Prisma và `verification-before-completion` để kiểm tra trước các mốc. Hai skill repo là `create-migration` và `be-quick-check`. Skill `incremental-implementation` không có trên máy, đã làm theo phần tóm tắt ở prompt.

- A1 `126b2932`. Tạo bảng metadata rỗng trong `template1` riêng của `tv-a` theo cách L3. Prisma áp hai migration đúng mốc. Validate, generate và 371 ca gate nền qua.
- A2–A5 `09faedb0`, `64d5a61b`, `855e13ed`, `972c2017`. Nguồn Leaderboard, parser CSV, lưu cửa sổ, supersede và kiểm tra roster lúc preview và confirm.
- `HD1-READY sha=8b2dd362`. Đã push sau typecheck và 47 ca unit. Owner duyệt bổ sung `rowMeaning` vào hai fixture TV-C.
- A7–A9 `2adcb0e0`, `563acbb3`, `61541371`. Hiển thị cửa sổ, finding thành viên và quyền IT theo ứng dụng hoặc thuê bao.
- A10. OpenAPI đã sinh lại và đối chiếu phần A/N. `usageNoAssignmentFindingList` giữ nguyên. Unit theo phạm vi qua 164 ca. `arch:check` và `rules:check` qua. Sau khi bổ sung giới hạn 20 của `activeWindows` vào sổ API và dùng import type trực tiếp, hai suite gate chạy lại đều qua.

Integration và `pnpm check` chạy trên GitHub CI.

- CI `47344999561` của `9d039f3c` đã qua 371 static gate trong job quality, rồi dừng ở kiểm tra drift `docs/generated/module-graph.md`. Đã sinh lại graph, routes và chạy `arch:docs:check` thành công. Diff graph chỉ đổi số tham chiếu của module usage tới catalog, identity access và organization do A9.
- CI `47344999561` phát hiện hai vấn đề khi chạy integration. Bổ sung `rowMeaning` vào danh sách trường được phép trong ca kiểm tra bằng chứng. Mở giới hạn multipart cho đúng bốn trường và một file để upload có cả roster và khoảng ngày. Rà soát cũng bổ sung kiểm tra bản xem trước cũ khi loại hàng của nguồn thay đổi.
- Đã push `bf42f37a` và chạy CI `47351167420` sau các sửa đổi.
- `WAITING TV-A for seed-rerun` (D-11). CI `47344999561` shard 2 báo `NO_ASSIGNMENT:OPEN` kỳ vọng 1, nhận 2. Dòng GitHub ENG2 đã bỏ đúng E-2. Fixture Jira DES2 có ca cấp thất bại R45, cần Owner quyết định dữ liệu demo. `seed-rerun.integration-spec.ts` giữ nguyên.
- Owner đã duyệt bỏ DES2 khỏi roster Jira, giữ kỳ vọng một hồ sơ (D-12). Phạm vi thay đổi là một dòng fixture Jira, chú thích và ca unit fixture tương ứng.
- CI `47356202231` của `2647a170` đã xanh. Shard 2 qua 229 suite, gồm `seed-rerun.integration-spec.ts` và `chatgpt-active-window.integration-spec.ts`. Quality, HTTP contract, ba shard integration, integration chạy tuần tự và e2e-smoke đều qua.
- `LANE TV-A DONE sha=2647a170bbdd9cf8fc213ff0e7b46508e417f2e1 ci=47356202231`
