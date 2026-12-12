# Permission và fixture bổ sung — D-28/D-29

Skill đã đọc: systematic-debugging, test-driven-development, executing-plans,
be-quick-check, verification-before-completion; Ponytail full. Primary sửa tuần tự,
subagent chỉ đọc. RED từ CI46547539875, chưa chạy test DB trên máy.

Application responsibility: sáu ca quyền cũ cập nhật đúng QĐ-118f/l, SA chuyển/validate/
no-op; audit role SA. Hai IT đồng thời bị403, không ai được chỉ định, không audit đổi
người phụ trách; giữ lock/waiters thật. Các dữ liệu before/after, target validation,
reads/pagination và 404 giữ nguyên. FIX-TEST có từng ca.

Bốn factory thiếu primary: transfer-read-grace nguồn, mobile P-DES, offboarding P-DES,
return holder và K5 riêng dùng helper setItAdminInCharge hiện có. Không thay actor,
assertion hoặc phòng destination/stranger/headless. Review xác định14 blocker403, không
gọi đó là14test đã xanh.

Ghost G2: primary P-WORLD vẫn worldIT. File-local post/get mặc định worldIT cho các
luồng world; caller it1/it2/Finance/employee/SA được chỉ rõ vẫn giữ. Ca service account
có holder ở phòng seed dùng it1 đúng phòng của holder để tới SEAT_NOT_REVOCABLE.
Failed reclaim claim/fail/close dùng worldIT. Ca ngoài scope thêm403/zero tasks/OPEN
trước khi primary reclaim, giữ task ABRUPT_DEPARTURE và audit byInCharge=true.
Không bổ nhiệm thay tạm hoặc đổi primary để người ngoài scope được thực thi.

Typecheck0; các kiểm tiếp theo ghi PROGRESS theo kết quả thực tế. Không xóa thêm test,
không đổi src nghiệp vụ hoặc gate/config/seed.
