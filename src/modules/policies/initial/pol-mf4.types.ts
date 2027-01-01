import type { InitialPolicy } from './initial-policies.types';

/** POL-MF4 from the approved initial policy set (`QĐ-112b`, `Bộ chính sách khởi tạo.md`). */
export const POL_MF4: InitialPolicy = {
  code: 'POL-MF4',
  title: 'Chính sách ngân sách phần mềm năm và rà soát trong năm',
  applicableRoles: ['FINANCE', 'MANAGER', 'SPENDING_APPROVER'],
  content: {
    sections: [
      {
        heading: 'Mục đích',
        body: 'mỗi phòng có một ngân sách phần mềm cả năm do Người duyệt chi duyệt và Finance ban hành, nằm trong Trần năm lãnh đạo giao; trong năm số liệu tính liên tục, rà soát hằng quý và chỉ thay đổi qua _Chuyển_ giữa hai phòng hoặc giữa phòng và quỹ dự phòng chung do Finance thực hiện (`QĐ-142g`).',
      },
      {
        heading: 'Phạm vi',
        body: 'kỳ lập ngân sách (`MF-4` B1→B7) và phần trong năm (`SBF-11`: `4.11`→`4.14`), quy tắc qua năm `X-1`→`X-4`.',
      },
      {
        heading: 'Vai trò',
        body: 'Finance — mở kỳ, chốt số và dự phòng, ký ban hành phiên bản, ký rà soát quý, quyết và thực hiện _Chuyển_ (ký bằng mã một lần qua email); Trưởng phòng — nộp `BM-10`, giải trình, gửi đề nghị _Chuyển_; Người duyệt chi — quyết phiên bản (chỉ xem và nhận thông báo về _Chuyển_), không đặt Trần, không ký rà soát (`SoD-3`, `SoD-8`).',
      },
      {
        heading: 'Quy định',
        body: '1. Năm tài chính là năm dương lịch; **mọi** năm phải có kỳ lập ngân sách trước khi có phiên bản (`FR-5.1`, `QĐ-104e`, `QĐ-109f`). — _Đối chiếu:_ Tương tự thực tế · [FinOps](https://www.finops.org/framework/capabilities/budgeting/)\n2. **Kỳ:** _Nháp_ ⟹ **Mở kỳ** (báo trưởng phòng kèm file mẫu và số liệu nền) ⟹ hết hạn nộp là **khóa**, không mở lại; Finance nhập Trần năm và Dự phòng kho dùng chung (`QĐ-111z`, `QĐ-111aa`). Dự phòng kho lớn hơn 10 % Trần năm ⟹ cảnh báo, lớn hơn 30 % ⟹ chặn (`QĐ-142e`). — _Đối chiếu:_ Tương tự thực tế · [FinOps](https://www.finops.org/framework/capabilities/budgeting/)\n3. Trưởng phòng nộp trước hạn **đúng một** tệp mẫu `BM-10` (`.xlsx`) kèm một số tiền đề nghị; ghi chú và tệp minh chứng tùy chọn. Hệ thống đọc, kiểm từng dòng và chặn gửi khi sai mẫu hoặc tổng lệch số đề nghị (`QĐ-142a`). — _Đối chiếu:_ Nội bộ — QĐ\n4. Finance chốt từng phòng: **số cơ sở** (điền sẵn số chuyển năm đã duyệt) + **dự phòng** (Finance nhập số, không nhập = 0, không bắt lý do). Khi tạo hoặc sửa, tổng hai số phải đủ số chuyển năm đã duyệt; khi gửi phải đủ thêm khoản đang chờ duyệt chi; thiếu ⟹ **chặn** và báo số thiếu (`QĐ-142b`). Gửi phiên bản bắt buộc có `BM-12` của phòng hoặc tệp chung kỳ, khớp số chốt (`QĐ-142c`). Phòng không nộp ⟹ chốt từ số liệu nền, có cờ (`QĐ-111bb`, `QĐ-123a`). — _Đối chiếu:_ Tương tự thực tế · [FinOps](https://www.finops.org/framework/capabilities/budgeting/); [Luật NSNN Đ10](https://hethongphapluat.com/luat-ngan-sach-nha-nuoc-2015/dieu-10) (S)\n5. Tổng (số cơ sở + dự phòng) các phòng ≤ **Trần năm − Dự phòng kho dùng chung**, kiểm khi Finance gửi; không chia quý (`QĐ-111aa`, `QĐ-111ac`). — _Đối chiếu:_ Tương tự thực tế · [Sussex virements](https://www.sussex.ac.uk:443/finance/documents/virements-policy---final-approved14dec20.pdf) (S)\n6. Người duyệt chi **bắt buộc** quyết từng phiên bản: chỉ _Duyệt_ hoặc _Trả về sửa_ (lý do bắt buộc); duyệt ⟹ _chờ ban hành_; Finance ký ban hành bằng mã một lần qua email (một mã cho nhiều phiên bản) ⟹ hiện hành, **bất biến cả năm** (`QĐ-111ad`, `QĐ-122e`). — _Đối chiếu:_ Tương tự thực tế · [FinOps](https://www.finops.org/framework/capabilities/budgeting/)\n7. **Không chốt số hằng tháng:** seat-tháng, đèn và cảnh báo tính liên tục, **không khóa dữ liệu** (hóa đơn muộn vẫn ghi); chỉ còn rà soát quý (quy định 9) (`QĐ-111ae`, `QĐ-122a`, R-2). — _Đối chiếu:_ Tương tự thực tế · [APQC](https://www.cfo.com/news/metric-of-the-month-cycle-time-for-monthly-close/) (S); [FinOps](https://www.finops.org/framework/capabilities/budgeting/)\n8. **Ngưỡng và đèn** cố định: phần đã dùng chạm 80 %/100 % số cơ sở ⟹ báo trưởng phòng và Finance; _Vàng_/_Đỏ_/_Dưới mức_ theo dự kiến cuối năm; **chặn cứng** khi duyệt Request giữ nguyên, đèn chỉ cảnh báo mềm (`QĐ-111af`, `QĐ-111ai`, R-3). — _Đối chiếu:_ Tương tự thực tế · [FinOps](https://www.finops.org/framework/capabilities/budgeting/); [Cloudaware](https://docs.cloudaware.com/DOCS/finops-budgeting-forecasting-budgets) (S)\n9. **Rà soát quý** (tháng 3, 6, 9; tháng 12 thay bằng đóng năm 01/01): phòng _Vàng_ (dự kiến cuối năm > số cơ sở hoặc tốc độ chi > 110 % lịch), _Đỏ_ (dự kiến > số cơ sở + dự phòng) hoặc _Dưới mức_ (từ tháng 6, dự kiến < 70 % số cơ sở) giải trình trong 5 ngày làm việc (nguyên nhân, một lần hay kéo dài, hành động, nhu cầu đã biết tới cuối năm); nhu cầu lớn hơn 0 thì kèm một `BM-10` khớp số nhu cầu (`QĐ-142g`); chỉ Finance ký, bằng mã một lần qua email, ký được khi còn phòng chưa giải trình — khi đó Finance ghi danh sách phòng thiếu vào biên bản; đóng quý tính lại seat-tháng cả 3 tháng; thông báo rà soát gửi Finance và trưởng phòng theo quý (`QĐ-111af`, `QĐ-111ah`, `QĐ-122a`, `QĐ-122d`, R-10, R-17). — _Đối chiếu:_ Tương tự thực tế (đã sửa DX-18) · [FinOps](https://www.finops.org/framework/capabilities/budgeting/)\n10. **Điều chỉnh chỉ còn _Chuyển_** giữa hai phòng hoặc giữa phòng và quỹ dự phòng chung. Chuyển giữa hai phòng giữ tổng ngân sách các phòng, chuyển giữa phòng và quỹ làm tổng này thay đổi theo hướng chuyển (`QĐ-142g`). Trưởng phòng gửi đề nghị _Chuyển_ (cho đi phần dư hoặc xin nhận, kèm số và lý do); Finance quyết và thực hiện kèm lý do, ký bằng mã một lần qua email; Người duyệt chi chỉ xem và nhận thông báo; chỉ đổi số cơ sở; Trần không đổi sau khóa kỳ; phần dưới Trần chưa phân bổ không dùng trong năm — phòng thiếu thì đề nghị _Chuyển_ xin nhận từ phòng khác hoặc từ quỹ trong giới hạn quỹ còn lại. Phòng chuyển đi phải giữ số cơ sở ít nhất bằng dự kiến cuối năm (`QĐ-111ag`, `QĐ-111bh`, `QĐ-122b`→`QĐ-122d`, `QĐ-122j`). — _Đối chiếu:_ Tương tự thực tế · [LSE virement](https://info.lse.ac.uk/staff/divisions/Finance-Division/assets/documents/Financial-Planning-and-Analysis/PDFs/Obsolete-PDFs/Virement-procedure.pdf) (S) Khi Finance *Chuyển* từ quỹ dự phòng chung sang phòng, số kho đã dùng gồm cả tháng đang chạy, ước tính đủ tháng theo số seat phòng ban không giữ hôm nay (seat trống, seat theo vai, khẩn cấp, người chưa xếp phòng). Chỉ dùng để kiểm lúc chuyển; báo cáo và dòng kho không đổi (`QĐ-155c`).\n11. **Qua năm:** số năm sau lưu lúc duyệt Request; 01/01 tự tạo cam kết năm mới; năm sau đã có ngân sách mà vượt ⟹ cảnh báo mềm; chưa có ngân sách ⟹ nhắc Finance và Người duyệt chi từ 01/12 rồi mỗi Thứ Hai (`QĐ-111k`, `QĐ-111ak`→`QĐ-111am`). — _Đối chiếu:_ Nội bộ — QĐ Cấp trễ vắt sang năm mới. Khi cấp xong, hệ thống tính lại phần năm nay và phần năm sau theo ngày cấp thật; tổng số tháng không vượt số đã duyệt, không duyệt lại. Tới 01/01 mà chưa cấp thì khoản cam kết 01/01 giữ đủ số tháng đã duyệt, trừ khi hợp đồng của người dùng hết sớm hơn. Áp cho Request cấp mới `K2` và `K1` trả tháng. Không áp cho *dùng tới cuối năm*, Request tiếp tục sử dụng, `K1` năm cũ, `K4`. Với `K1`, tháng của năm cũ đã có hóa đơn ký cũng tính là đã dùng. Finance thấy các khoản này ở danh sách chuyển năm. Ví dụ: `K2` 300.000 đ/tháng, duyệt 3 tháng từ 01/11, cấp xong 10/12 ⟹ năm sau giữ 600.000 đ (tháng 1, 2) thay vì 300.000 đ (`QĐ-155a`). Sau 01/01, khoản cấp trễ chỉ gồm người còn đang được giữ tiền, bỏ người đã thu hồi hoặc đã hủy phần (`QĐ-156j`).\n12. Phòng mới chỉ tạo trong kỳ, trước lần Finance gửi phiên bản đầu tiên; giữa năm không tạo phòng (`QĐ-111ba`, R-16). — _Đối chiếu:_ Nội bộ — QĐ',
      },
      {
        heading: 'Ngoại lệ',
        body: 'phòng chưa có Cost Center không nộp được `BM-10` · chưa có Người duyệt chi dùng được ⟹ chờ có kiểm soát · phòng chưa có ngân sách hiện hành vẫn gửi được đề nghị xin nhận (`QĐ-122c`) · đổi mã Cost Center ⟹ chỉ khi mã cũ hết Request có chi phí và cam kết đang mở, thường là đầu năm (`QĐ-153`). Khi xét *mọi phòng đã duyệt* để khóa dự phòng kho, bỏ qua phòng chưa có Cost Center. Không còn phòng nào để xét thì coi là chưa duyệt (`QĐ-155d`).',
      },
      {
        heading: 'Căn cứ',
        body: 'Quy chế tài chính nội bộ; Trần ngân sách phần mềm năm do Ban lãnh đạo giao; nội bộ `QĐ-111z`→`QĐ-111am`, `QĐ-111ba`, `QĐ-111bb`, `QĐ-111bh`, `QĐ-122a`→`QĐ-122h`, `QĐ-123a`→`QĐ-123c`, `FR-5.1`, `FR-5.15`→`FR-5.18`. Các tham số ngưỡng 80 %/100 %, đèn 110 %/70 % và các hạn 5 ngày làm việc là mặc định nội bộ do dự án chọn, tham khảo thông lệ (ServiceNow, Zylo, FinOps); không phải chuẩn (`QĐ-112d`; DX-21).',
      },
      {
        heading: 'Tham chiếu',
        body: 'QT `4.1`→`4.14`; `BM-10`; sơ đồ `MF-4`, `SBF-11`.',
      },
    ],
    steps: [
      {
        code: '4.7',
        title: 'Quyết phiên bản ngân sách phòng · Người duyệt chi',
        checklist: [
          {
            code: '4.7-01',
            text: 'Người quyết khác người lập phiên bản',
            check: 'SYSTEM',
          },
          {
            code: '4.7-02',
            text: 'Tổng (số cơ sở + dự phòng) các phòng ≤ Trần năm − Dự phòng kho dùng chung',
            check: 'SYSTEM',
          },
          {
            code: '4.7-03',
            text: 'Đã xem đề nghị `BM-10` của trưởng phòng cạnh phiên bản và file giải thích của Finance',
            check: 'PERSON',
          },
          {
            code: '4.7-04',
            text: 'Đã xem số chuyển năm đã duyệt và khoản đang chờ duyệt chi; ngân sách phòng đủ cho cả hai',
            check: 'PERSON',
          },
          {
            code: '4.7-05',
            text: 'Dự phòng Finance nhập hợp lý với rủi ro của phòng (không có mặc định)',
            check: 'PERSON',
          },
          {
            code: '4.7-06',
            text: 'Phòng mang cờ _phòng không nộp đề nghị_ (nếu có): số chốt từ số liệu nền là hợp lý',
            check: 'PERSON',
          },
        ],
      },
    ],
  },
};
