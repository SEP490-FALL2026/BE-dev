# egm-implementation-readiness (Opus) — D1c 1.4

Blocker: B1 N1 typecheck (enum); B2 `group-is-private` (`.dependency-cruiser.cjs:96-106`) cấm `version/form` dùng helper `proposal/form` và `adjustment-request` dùng `ProposalFormService` (Đợt 1b nối codec qua token `budget/proposal.repo.ts:9`); B3 vòng capability + tệp không phải điểm vào nhóm (`version-form-template.service.ts`, `ceiling-document.service.ts` vi phạm `group-entry-from-capability`), kiểu `VersionFormLine` trong `version/form` mà `budget/version.repo` cần.

Major: M1 tệp chung thiếu (bảng 6 dòng); M2 N2 helper form; M3 `max-params` + trần 25 tệp; M4 >30 VD không có tên tệp test; M5 `requestedMinor`; M6 `clearForm` thiếu completion/removal; M7 migration tay không DB local, thiếu DDL chính xác (DB-16); M8 mảng lồng ASK trong list, `formCheck.warnings` không giới hạn; M9 test đồng thời + bảng khóa; M10 `form-check` có cần kỳ khóa không, thứ tự lỗi; M11 C-15 "không body" ⟹ Zod path `''` không phải `formAttachmentId` (đổi thành `{}`); M12 C-13 luật Σ với `UNKNOWN_LINE_CODE`.

Nit: nhãn; listener BM-13; `LIMIT_REACHED` đã có; prompt Bảo P1-6b + VD Neon; §3.6 liệt kê 3 tệp không gửi phiên bản; harness 398/400; C-38 thứ tự CC; mẫu chung >200 dòng; `fit` âm; ký tự cấm sheet; codec 1 token 2 cột; `CycleResponseDto` dùng chung; `formCheck` chỉ ở detail; tên registry theo làn; P2: khóa kỳ khi ghi, hạn mức AI, C-35, app dev.

Không lỗi: trigger/CHECK chỉ ở `20261103140100`; mã lỗi/hàm có sẵn; §3.4b khớp `cycle.policy.ts:200-210`; không deadlock; D15-9 khớp C-17; tệp AI-module tồn tại.
