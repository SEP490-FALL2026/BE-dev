import type { InitialPolicy } from './initial-policies.types';

/** POL-MF1: the text of the first version, from the approved set of policies (`QĐ-112b`, `Bộ chính sách khởi tạo.md` 1.0). */
export const POL_MF1: InitialPolicy = {
  code: 'POL-MF1',
  title: 'Chính sách cấp phát quyền dùng phần mềm',
  applicableRoles: ['MANAGER', 'SPENDING_APPROVER', 'IT_ADMIN'],
  content: {
    sections: [
      {
        heading: 'Mục đích',
        body: 'nhân viên có đúng công cụ cho công việc hiện tại, trên tài khoản công ty, với chi phí đã được người có thẩm quyền duyệt và ghi khoản cam kết. Trưởng phòng quyết nhu cầu, Người duyệt chi duyệt chi và IT Admin thực hiện cấp quyền.',
      },
      {
        heading: 'Phạm vi',
        body: 'Request cấp mới và tiếp tục sử dụng cho gói đã có trong danh mục, cá nhân hoặc nhóm, từ lúc gửi tới khi tác vụ cấp hoàn tất (`MF-1`).',
      },
      {
        heading: 'Vai trò',
        body: 'Trưởng phòng — quyết nhu cầu, trình lô, xác nhận dùng dự phòng; Người duyệt chi — duyệt chi từng Request hoặc cả lô; IT Admin — chọn nguồn cấp và thực hiện cấp quyền; Hệ thống — tính tiền, kiểm ngân sách, giới hạn.',
      },
      {
        heading: 'Quy định',
        body: '1. **Một form _Xin phần mềm_, tìm danh mục trước:** form hiện danh sách phần mềm của phòng trước và cho tìm toàn bộ danh mục. Nhân viên chọn gói đang dùng được trong danh mục để gửi Request (`QĐ-140c`, `QĐ-140d`, `FR-3.4`). — _Đối chiếu:_ Tương tự thực tế · [Loughborough](https://lboro.ac.uk/services/it/topics/saas-guide-5-users-or-more/); [ServiceNow community](https://www.servicenow.com/community/sam-articles/sam-office-hours-q-amp-a-april-2026-emea-apac-session/ta-p/3576818) (S)\n2. **Phần mềm chưa có trong danh mục:** Trưởng phòng gửi đề xuất `NEW_APPLICATION` kèm lý do tại `SBF-15`. Khi ứng dụng và gói đã có và đang dùng được trong danh mục, nhân viên có thể gửi Request riêng (`QĐ-140c`, `QĐ-140d`). — _Đối chiếu:_ Tương tự thực tế · [Loughborough](https://lboro.ac.uk/services/it/topics/saas-guide-5-users-or-more/)\n3. **Ai gửi:** mọi tài khoản trừ Super Admin, Người duyệt chi và nhân viên chưa xếp phòng; Request cho một người chỉ do chính người đó gửi; Trưởng phòng gửi nhóm từ 2 người, không gồm mình; Employee gửi nhóm tối đa 10 người cùng phòng, không gồm Trưởng phòng (`QĐ-103b`, `QĐ-100t`, `QĐ-100aa`, `QĐ-103u`). — _Đối chiếu:_ Nội bộ — QĐ\n4. **Giới hạn:** `GH-1` chống trùng gói và `GH-4` giới hạn gói trả phí cùng ứng dụng, kiểm từng người khi gửi, kể cả hai mục cùng phiếu. Đổi gói bằng Request khai _thay cho_, cùng kỳ K2 đủ điều kiện thì kết thúc quyền cũ và trả seat về Trống khi IT hoàn tất đổi, còn khác kỳ mới mở thu hồi sau cấp (`QĐ-152`). Phiếu có mục vi phạm thì không gửi mục nào (`QĐ-140b`, `QĐ-115ac`, `QĐ-127a`, `QĐ-127b`, `QĐ-127d`, `QĐ-127j`). — _Đối chiếu:_ Nội bộ — QĐ\n5. **_Thời gian dùng_:** `K1` tháng, `K2` và `K5` nhập 1–12 tháng hoặc bỏ trống để dùng tới cuối năm. Bỏ trống mà cấp sang năm sau thì giữ số tháng đã định giá lúc gửi. Quyền `K1` năm cũ cố định 12 tháng, `K4` không hỏi. Ngày kết thúc vượt hợp đồng thì tự cắt tại ngày hết hợp đồng (`QĐ-140a`, `QĐ-129f`, `FR-2.8`). — _Đối chiếu:_ Tương tự thực tế · [Zluri](https://help.zluri.com/docs/access-request-workflows)\n6. **Gói cá nhân `K1` — chỉ kỳ tháng:** mua trên email công ty của chính người dùng, không có thuê bao, không vào kho; tối đa 12 tháng mỗi Request và mỗi lần tiếp tục; không khai gói `K1` năm mới — muốn rẻ hơn thì dùng gói trong kho `K2`; gói cá nhân JetBrains không làm `K1` vì hãng không cho công ty trả (`QĐ-115m`, `QĐ-129f`); nhu cầu dài hạn hoặc nhiều người cùng phần mềm ⟹ ưu tiên gói Team/Business trong kho dùng chung `K2` có trang quản trị (`C-11`, `QĐ-103d`, `QĐ-108a`, `QĐ-111i`; thông lệ R12B §1). — _Đối chiếu:_ Nội bộ — QĐ (đã sửa DX-20; sửa ở bản 1.1 theo `QĐ-115m`, bản 1.3 theo `QĐ-129f`)\n7. **Số tiền** = giá tháng × số tháng × số người, giá gốc chưa thuế, bằng VND; phần thuộc năm sau hiện sẵn và **lưu lúc duyệt** (`C-08`, `QĐ-111j`, `QĐ-111k`, `QĐ-111an`). — _Đối chiếu:_ Nội bộ — QĐ\n8. **Định tuyến:** Request trả phí của Trưởng phòng không vào lô, Người duyệt chi quyết một bước; phòng chưa có Trưởng phòng ⟹ Request trả phí đứng chờ ở bước nhu cầu; phần mềm nội bộ không phí đã có trong danh mục của Trưởng phòng hoặc phòng chưa có Trưởng phòng ⟹ IT cấp thẳng, cờ audit; người xin vừa thành trưởng phòng ⟹ mọi Request trả phí còn mở của họ thành một bước cho Người duyệt chi, cờ audit (`QĐ-103b`, `QĐ-103o`, `QĐ-110i`, `QĐ-111bc`, `QĐ-114r`, `QĐ-116c`, R-43). — _Đối chiếu:_ Nội bộ — QĐ\n9. **Kiểm tra ngân sách ba kết quả:** trong số cơ sở ⟹ Người duyệt chi · vượt số cơ sở còn trong dự phòng ⟹ Trưởng phòng xác nhận kèm một dòng lý do · vượt dự phòng, phần lấy từ dự phòng vượt **20 % dự phòng ban đầu** của phòng (giá chưa thuế; Request nhóm và phiếu cộng cả Request; chỉ kiểm ở lần kiểm đầu), chưa có ngân sách hiệu lực hoặc báo giá hết hạn ⟹ **chặn**; không override; kiểm lại lúc duyệt (`C-09`, `FR-3.20`, `QĐ-100u`, `QĐ-123b`, `QĐ-123c`). — _Đối chiếu:_ Tương tự thực tế · [Oracle Fusion](https://docs.oracle.com/en/cloud/saas/supply-chain-and-manufacturing/25c/fapma/budgetary-control-and-encumberance-accounting.html) (S); [Infor LN](https://docs.infor.com/ln/2024.x/en-us/lnolh/tfbgcug/tdom000022.html) (S)\n10. **Checklist** ở `1.2`, `1.6`, `1.7`: phải trả lời hết, tất cả _Có_ mới duyệt được; lô, Request nhóm và nhiều mục của phiếu quyết một lần dùng một bộ trả lời ghi vào từng Request; hệ thống chỉ chấm _Đạt / Không đạt_ cho câu có luật dữ liệu (bảng _Câu hệ thống đối chiếu_ dưới checklist `1.7`), kết quả theo cặp (Request, câu); trả lời _Có_ cho câu _Không đạt_ ⟹ xác nhận lần hai rồi mới lưu, cờ audit _duyệt dù hệ thống báo không đạt_; quyết định lưu câu trả lời và số phiên bản chính sách (`QĐ-111ap`, `QĐ-111aq`, `QĐ-111be`, `QĐ-115aj`, `QĐ-116a`, `FR-8.13`). — _Đối chiếu:_ Nội bộ — QĐ; phần lưu vết · [ISO A.5.18](https://www.isms.online/iso-27001/annex-a-2022/5-18-access-rights-2022/) (TT)\n11. **Cấp từ kho trước khi mua:** IT Admin phụ trách phòng người nhận gán seat/khóa _Trống_ cùng gói (gói `K4` `ACCOUNT`: còn cấp được khi có cả license trống và khóa trong kho chưa rút — `QĐ-116v`); kho của workspace đã chọn hết với `K2`, hoặc kho gói hết theo luật `K4`, ⟹ mua thêm trong phạm vi đã duyệt; `K1` cấp theo checklist `K1` trong thẻ việc (email chính chủ; email/số điện thoại khôi phục và MFA nếu có chỉ dùng phương thức do công ty kiểm soát, không gắn số điện thoại, email hay ứng dụng xác thực cá nhân — `POL-GEN` quy định 3) và bằng chứng (`C-13`, `QĐ-111m`, `QĐ-111az`). — _Đối chiếu:_ Tương tự thực tế (đã sửa DX-01) · [Flexera](https://www.flexera.com/media/pdfs/solution-brief-request-reharvest-servicenow.pdf) (S); [CIS 6](https://cas8.docs.cisecurity.org/en/latest/source/Controls6/) Gói `K2` có từ hai workspace trở lên: IT phải chọn workspace khi cấp. Mua thêm seat chỉ xét chỗ trống của đúng workspace đó. Lô khóa `K4` giữ luật cũ (`QĐ-155k`). Cấp xong cho Request đã duyệt mà người đó đang giữ seat cùng gói ở workspace khác: cảnh báo IT, không chặn, không đổi cách tính tiền. Request **mới** cho gói đang giữ vẫn bị `GH-1` chặn. Cấp quyền theo vai cho người đã giữ cùng gói vẫn chặn (`QĐ-155l`). Mua thêm seat một lần cho nhiều Request nhận mọi Request đã duyệt đang chờ cấp, kể cả khi IT chưa bấm _Cấp_. Cùng thao tác mua, hệ thống mở việc cấp cho từng người và giữ đúng seat cho người đó (`QĐ-156a`).\n12. **Tiếp tục sử dụng:** chỉ cho quyền có thời hạn, cùng gói, cửa sổ 30 ngày trước ngày hết; `K1` tiếp tục 1–12 tháng (quyền `K1` năm cũ đúng 12 tháng); duyệt trước hạn ⟹ giữ seat, không mở thu hồi; Request tiếp tục còn đứng chờ khi tới hạn ⟹ quyền giữ tới khi có quyết định, không còn trần giữ quyền (`QĐ-111l`, `QĐ-116d`, `QĐ-121e`, `QĐ-129f`, `FR-3.22`). — _Đối chiếu:_ Nội bộ — QĐ; cơ chế gần · [Zluri](https://help.zluri.com/docs/access-request-workflows) Người đã thôi vai không gửi được Request tiếp tục cho quyền theo vai; hệ thống kiểm lại lúc áp kết quả (`QĐ-156i`).\n13. **Hạn:** mỗi bước duyệt 2 ngày làm việc, cấp 2 ngày làm việc sau duyệt cuối; quá hạn chỉ nhắc, không tự quyết (`FR-3.8`, `QĐ-100j`, `QĐ-94j`). — _Đối chiếu:_ Nội bộ — QĐ',
      },
      {
        heading: 'Ngoại lệ',
        body: 'quyền theo vai của Người duyệt chi do IT phụ trách nguồn ghi trực tiếp theo `QĐ-146a`, không tính GH-4 (`QĐ-127i`) · Trưởng phòng rút kèm lý do mọi Request trong hàng đợi trình của mình; người yêu cầu rút được Request đang _Trả về bổ sung_ (`QĐ-113d`, `QĐ-116b`) · seat còn trong ân hạn thu hồi được mua thay khi chờ sẽ vượt SLA, IT ghi lý do (`C-13`) · Request đã duyệt chưa cấp tới 31/12 không hết hiệu lực (`C-10`).',
      },
      {
        heading: 'Căn cứ',
        body: 'Quy chế tài chính nội bộ; nội bộ `QĐ-103b`, `QĐ-103o`, `QĐ-110i`, `QĐ-111c`, `QĐ-111i`→`QĐ-111m`, `QĐ-111ap`, `QĐ-111aq`, `QĐ-114b`, `QĐ-115aa`→`QĐ-115ac`, `QĐ-115aj`, `QĐ-115m`, `QĐ-116a`→`QĐ-116f`, `QĐ-123b`, `QĐ-123c`, `QĐ-127a`→`QĐ-127d`, `QĐ-129f`, `QĐ-140a`→`QĐ-140d`, `FR-3.2`→`FR-3.4`, `FR-3.20`→`FR-3.23`, `FR-8.13`.',
      },
      {
        heading: 'Tham chiếu',
        body: 'QT `1.1`→`1.11`; `BM-01`; sơ đồ `MF-1`, `SBF-17`, `SBF-19`. Đề xuất phần mềm cho phòng xem `POL-SAAS` và `SBF-15`.',
      },
    ],
    steps: [
      {
        code: '1.2',
        title: 'Xác nhận nhu cầu · Trưởng phòng',
        checklist: [
          {
            code: '1.2-01',
            text: 'Người quyết là trưởng phòng hiệu lực của phòng người yêu cầu và không phải người thụ hưởng',
            check: 'SYSTEM',
          },
          {
            code: '1.2-02',
            text: 'Không người thụ hưởng nào vướng `GH-1` hoặc `GH-4`',
            check: 'SYSTEM',
          },
          {
            code: '1.2-03',
            text: 'Phòng có Cost Center hiện hành; số tiền và cam kết về Cost Center của chính phòng này',
            check: 'SYSTEM',
          },
          {
            code: '1.2-04',
            text: 'Nhu cầu gắn với công việc hiện tại của từng người thụ hưởng (đặc quyền tối thiểu)',
            check: 'PERSON',
          },
          {
            code: '1.2-05',
            text: 'Công cụ người thụ hưởng đang có và danh sách phần mềm của phòng không đáp ứng được nhu cầu này',
            check: 'PERSON',
          },
          {
            code: '1.2-06',
            text: 'Gói và _Thời gian dùng_ không vượt nhu cầu (hệ thống đã giới hạn: `K1` chỉ gói tháng, 1–12 tháng)',
            check: 'PERSON',
          },
          {
            code: '1.2-07',
            text: 'Đã xem lịch sử quyền của người thụ hưởng với phần mềm này (Request tiếp tục: Request cũ được liên kết)',
            check: 'PERSON',
          },
          {
            code: '1.2-08',
            text: 'Người thụ hưởng chưa giữ quyền phần mềm cùng nhóm chức năng với gói đang xin',
            check: 'PERSON',
          },
        ],
      },
      {
        code: '1.6',
        title: 'Xác nhận dùng dự phòng · Trưởng phòng',
        checklist: [
          {
            code: '1.6-01',
            text: 'Số tiền vượt số cơ sở nhưng còn trong dự phòng của phòng',
            check: 'SYSTEM',
          },
          {
            code: '1.6-02',
            text: 'Người xác nhận không phải người thụ hưởng của Request',
            check: 'SYSTEM',
          },
          {
            code: '1.6-03',
            text: 'Đã xem phần vượt, phần dự phòng còn lại sau khi dùng và đèn ngân sách của phòng',
            check: 'PERSON',
          },
          {
            code: '1.6-04',
            text: 'Đã cân nhắc giảm số người, số tháng, số lượng mà vẫn không đáp ứng được nhu cầu',
            check: 'PERSON',
          },
          {
            code: '1.6-05',
            text: 'Nhu cầu không thể chờ tới khi Finance _Chuyển_ ngân sách hoặc tới năm sau',
            check: 'PERSON',
          },
        ],
      },
      {
        code: '1.7',
        title: 'Duyệt chi · Người duyệt chi',
        checklist: [
          {
            code: '1.7-01',
            text: 'Người duyệt chi không phải người yêu cầu hay người thụ hưởng',
            check: 'SYSTEM',
          },
          {
            code: '1.7-02',
            text: 'Số tiền tính từ giá gói hoặc báo giá còn hiệu lực, giá gốc chưa thuế, bằng VND',
            check: 'SYSTEM',
          },
          {
            code: '1.7-03',
            text: 'Kiểm lại lúc duyệt: trong số cơ sở, hoặc dùng dự phòng đã được Trưởng phòng xác nhận (Request một bước: cờ đã hiện)',
            check: 'SYSTEM',
          },
          {
            code: '1.7-04',
            text: 'Đã xem nhu cầu đã xác nhận (Request một bước: lý do của người yêu cầu) và lý do dùng dự phòng nếu có',
            check: 'PERSON',
          },
          {
            code: '1.7-05',
            text: 'Đã xem mức kiểm soát và kết luận đánh giá của IT cho gói; chấp nhận rủi ro còn lại theo kết luận của IT',
            check: 'PERSON',
          },
          {
            code: '1.7-06',
            text: 'Đã xem số tiền năm nay, số tiền năm sau và cảnh báo mềm (nếu qua năm), tiền trả nhà cung cấp cả năm (nếu lần đầu mua gói năm)',
            check: 'PERSON',
          },
          {
            code: '1.7-07',
            text: 'Kiểu cấp hợp lý về chi phí: `K1` cho nhu cầu cá nhân ngắn hạn; nhu cầu dài hạn hoặc nhiều người đã cân nhắc kho dùng chung `K2` (căn cứ thông tin cạnh câu: số seat/khóa _Trống_ của đúng gói đang xin — không chấm)',
            check: 'PERSON',
          },
          {
            code: '1.7-08',
            text: 'Người thụ hưởng chưa giữ quyền phần mềm cùng nhóm chức năng với gói đang xin',
            check: 'PERSON',
          },
        ],
      },
    ],
  },
};
