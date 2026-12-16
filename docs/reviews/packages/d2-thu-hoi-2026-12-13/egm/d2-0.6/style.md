# EGM style (Sonnet) — D2 SPEC/PLAN 0.6 — 14/12/2026

Blockers (choice left to coder / unknown not D-n)
1. §3.4 "coder chọn chỗ đọc … đọc sạch ⟹ D-n, dừng mục" — conflicts §9; name the read source.
2. §3.3 budgets "coder đọc từng chỗ — chỗ là hành vi khác R-49 ⟹ giữ + D-n" — give a test (only branches mentioning R-49/QĐ-117c).
3. "git grep … rồi sửa" in SPEC §3.6 and PLAN — state rule + expected value.
4. §3.5 "chữ vi/en sửa tối thiểu" — give exact text; en missing.
5. "như hôm nay" / "như 0.5 §x" everywhere — name the behaviour; give the 0.5 path (git show) at first use.
6. §3.4 "như nhánh CANCEL hiện có", "BeneficiaryGoneItNotice / thông báo hủy có sẵn" — "/" is a choice; name both.
7. §3.6 range conflict "0–30" vs "Super Admin vẫn đặt 1–30".
8. §7.2 "(sang A hoặc bỏ)" — "hoặc" violation; state per VD.
9. A-11 "Khi: kết thúc Request" — name end state.
10. §9 "sửa / xóa kỳ vọng"; infra rerun fails again ⟹ dừng phiên.

Vague: "nếu seed có", "nếu nhắc đường cũ", "nếu cần hàm thuần", "A10 có thể làm trước A3 nếu Prisma cần"; "migration sẽ lỗi — chấp nhận" (say seed:reset first); "~110 tệp" source; stop vs D-n precedence when gap needs out-of-list file (stop wins).

Terminology: define "ngày mở", "quyền cấp muộn"; "mở thu hồi" ⟹ "mở tác vụ thu hồi"; cancel cause = "nguyên nhân", escalation = "lý do bỏ qua"; "ân hạn ghost seat" vs "ân hạn điều chuyển"; one name "Request trả phí phòng cũ"; "hôm nay" in §1 ⟹ "hiện tại (dev 9b8f6abfa)".

Long sentences: split §3.1.1 into rename table; §3.1.2 three instructions; §3.1.4 rewrite; §3.4 bullets into condition/action/how; §3.3 behaviour bullet first; §3.9 list; §5 shared files table.

Identifiers: NEW-14a repeated 7×; PLAN says "SPEC/PLAN 0.7 merge" while docs are 0.6; column count 5 vs 6 inconsistent; "đã ghi hiệu lực/đã hiệu lực"; PLAN `{…,transfer-snapshot.json}.ts` typo; PLAN X `transfer-grace.policy.spec.ts` vs A0 rename; integration test names after rename; PLAN MUT column "A3" collides with task A3 (write MUT-A3); B VD mapping incl. B-1; "thao tác rút" undefined.

Nits: "/" as "và"; §10 "điểm thiết kế" list redundant — keep only undecided items; PLAN "Sau merge" as checklist.
