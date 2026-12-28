import type { InitialPolicy } from './initial-policies.types';

/** POL-MF3: the text of the first version, from the approved set of policies (`QĐ-112b`, `Bộ chính sách khởi tạo.md` 1.0). */
export const POL_MF3: InitialPolicy = {
  code: 'POL-MF3',
  title: 'Chính sách điều chỉnh quyền khi nhân viên chuyển phòng',
  applicableRoles: ['MANAGER', 'IT_ADMIN'],
  content: {
    sections: [
      {
        heading: 'Mục đích',
        body: 'chuyển phòng không làm tích lũy quyền cũ — thu hồi rồi tự xin lại, không giữ seat; chi phí đi đúng phòng của người giữ.',
      },
      {
        heading: 'Phạm vi',
        body: 'mọi điều chuyển phòng có ngày hiệu lực (`MF-3`); không gồm đổi chức vụ hay thôi vai.',
      },
      {
        heading: 'Vai trò',
        body: 'Super Admin — ghi điều chuyển, kế nhiệm; Trưởng phòng mới — duyệt nhu cầu Request ở phòng mới; IT Admin phụ trách phòng mới — thu hồi quyền cũ; người chuyển — tự gửi Request thường sau khi quyền cũ được thu hồi.',
      },
      {
        heading: 'Quy định',
        body: '1. Super Admin ghi phòng mới đang hoạt động, ngày hiệu lực ≥ hôm nay và căn cứ (một ô chữ); tối đa một điều chuyển chưa đóng; người chuyển là trưởng phòng cũ ⟹ **bắt buộc** kế nhiệm (`QĐ-110n`, `QĐ-110h`, `QĐ-111bd`). — _Đối chiếu:_ Khớp chuẩn · [NIST PS-5](https://csf.tools/reference/nist-sp-800-53/r5/ps/ps-5/); [NIST AC-2](https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-2/)\n2. Ngày hiệu lực, nhân viên thuộc phòng mới và hệ thống mở thu hồi quyền cũ. Hạn là ngày hiệu lực hoặc ngày mở nếu ghi nhận muộn (`QĐ-138a`). — _Đối chiếu:_ Nội bộ (đã sửa DX-09) · [NIST PS-5](https://csf.tools/reference/nist-sp-800-53/r5/ps/ps-5/); [CIS 6.2](https://controls-assessment-specification.readthedocs.io/en/latest/control-6/control-6.2.html)\n3. Sau khi thu hồi, người còn nhu cầu **tự gửi Request thường ở phòng mới** qua `MF-1` và áp `GH-1`, `GH-4` (`QĐ-138a`, `QĐ-138b`, `QĐ-140b`). — _Đối chiếu:_ Khớp chuẩn · [NIST PS-5](https://csf.tools/reference/nist-sp-800-53/r5/ps/ps-5/); [NIST AC-2](https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-2/)\n4. Ngày hiệu lực: hệ thống tự hủy Request trả phí còn mở ở phòng cũ. Cam kết giải phóng theo phần tháng chưa dùng tại ngày hiệu lực, trừ `K1` năm đã trả trước. Chi phí đã phát sinh giữ nguyên (`QĐ-138a`, `QĐ-138b`). — _Đối chiếu:_ Nội bộ — QĐ\n5. Hệ thống giao tác vụ thu hồi quyền theo tài khoản, kể cả `K5`, cho IT Admin phụ trách phòng mới. Quyền theo máy xử lý qua luồng thu máy (`QĐ-138a`, `QĐ-139c`). — _Đối chiếu:_ Khớp chuẩn · [CIS 6.2](https://controls-assessment-specification.readthedocs.io/en/latest/control-6/control-6.2.html); [NIST PS-4](https://csf.tools/reference/nist-sp-800-53/r5/ps/ps-4/)\n6. `K1` của người **vẫn làm việc**: chỉ tắt gia hạn và ghi bằng chứng, người chuyển phối hợp; **không** đặt lại mật khẩu, **không** khóa hộp thư (`QĐ-111az`, R-35). — _Đối chiếu:_ Nội bộ — QĐ\n7. Request ở phòng mới dùng luật cấp bình thường. Phần `K1` năm đã trả giữ cho phòng cũ, không bù trừ sang Request mới (`QĐ-138b`). — _Đối chiếu:_ Nội bộ — QĐ\n8. Trách nhiệm ở phòng cũ (IT phụ trách thuê bao, admin nhà cung cấp) chuyển **ngay trong ngày hiệu lực**; IT làm tay theo hàng việc hiện có, cách chuyển như `POL-MF2` quy định 9 (`QĐ-110j`, `QĐ-110k`). — _Đối chiếu:_ Khớp chuẩn (đã sửa DX-09) · [ISO A.6.5](https://www.isms.online/iso-27001/annex-a-2022/6-5-responsibilities-after-termination-change-of-employment-2022/) (TT)\n9. Mọi tác vụ thu hồi quyền cũ xong ⟹ hệ thống lưu ảnh chụp quyền trước/sau và **tự đóng** điều chuyển (`QĐ-110r`). — _Đối chiếu:_ Tương tự thực tế · [NIST AC-2](https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-2/)',
      },
      {
        heading: 'Ngoại lệ',
        body: 'phòng mới chưa có trưởng phòng ⟹ Request đứng chờ (`QĐ-110i`) · phòng mới chưa có Cost Center ⟹ Request chỉ lưu nháp · nghỉ việc khi thu hồi chưa xong ⟹ `MF-2` tiếp quản (`QĐ-138a`) · thôi vai xử lý theo `QĐ-146d` · đổi chức vụ chỉ là sửa hồ sơ.',
      },
      {
        heading: 'Căn cứ',
        body: 'nội bộ `QĐ-110n`→`QĐ-110r`, `QĐ-111bd`, `QĐ-111bg`, `QĐ-138a`, `QĐ-138b`, `FR-2.16`.',
      },
      {
        heading: 'Tham chiếu',
        body: 'QT `3.1`→`3.8`; `BM-04`, `BM-09`; `SBF-13`, `SBF-16`, `SBF-18`.',
      },
    ],
    steps: [],
  },
};
