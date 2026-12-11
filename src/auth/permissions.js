/**
 * Tầng quản trị đầy đủ — PHẢI soi gương với ADMIN_ROLE_NAMES bên
 * giasu_online/users/permissions.py. Lệch một vai là menu hiện ra nhưng bấm vào
 * nhận 403, hoặc ngược lại: có quyền mà không thấy đường vào.
 *
 * Chủ dự án chốt (04/09/2026): quản lý cơ sở và quản lý đào tạo có đầy đủ quyền
 * như super admin. Trung tâm coi bốn vai này là một nhóm điều hành.
 */
export const VAI_QUAN_TRI = ['superadmin', 'admin', 'center_manager', 'training_manager'];

// MỖI KHOÁ MỘT MẢNG RIÊNG ([...VAI_QUAN_TRI], không gán thẳng VAI_QUAN_TRI): utils/caiDat.js sửa các mảng này
// tại chỗ theo bảng quyền — dùng chung thì thêm một vai vào `teachers` là thêm luôn vào VAI_QUAN_TRI.
export const ROUTE_PERMISSIONS = {
  dashboard: [...VAI_QUAN_TRI],
  courses: ['superadmin', 'admin', 'teacher', 'student'],
  // Mọi vai nhân sự nội bộ tra cứu được HS/lớp (để ô tìm kiếm chung dùng được);
  // học viên thì không.
  students: ['superadmin', 'admin', 'teacher', 'staff', 'center_manager', 'training_manager'],
  programs: ['superadmin', 'admin', 'teacher', 'staff', 'center_manager', 'training_manager'],
  teachers: [...VAI_QUAN_TRI],
  attendance: [...VAI_QUAN_TRI],
  calendar: ['superadmin', 'admin', 'teacher', 'staff', 'center_manager', 'training_manager', 'designer', 'accountant'],
  monthlyScorecards: ['superadmin', 'admin', 'teacher', 'student'],
  // Thi đua tháng: giáo viên/nhân viên tự chấm rồi nộp, quản lý duyệt. Học viên
  // không liên quan nên không vào.
  emulation: ['superadmin', 'admin', 'teacher', 'staff', 'center_manager', 'training_manager', 'designer', 'accountant'],
  // Màn CHẤM thi đua của quản trị: chấm phiếu của NGƯỜI KHÁC nên chỉ mở cho
  // các vai quản lý. Giáo viên/nhân viên tự chấm ở /thi-dua-thang.
  // Danh sách này phải khớp VAI_CHAM bên kpi/views.py, lệch là menu hiện ra
  // nhưng bấm vào lại 403.
  kpiAdmin: ['superadmin', 'admin', 'center_manager', 'training_manager'],
  // Thi đua QUẢN LÝ theo tháng (26/10/2026): quản lý đăng ký / báo cáo, Giám đốc (admin) duyệt / nghiệm thu.
  thiDuaQuanLy: ['superadmin', 'admin', 'center_manager', 'training_manager'],
  // Phiếu báo cáo tháng gửi phụ huynh — do giáo viên/quản lý lập.
  // Quản lý cơ sở/đào tạo DUYỆT bảng điểm nên phải mở được phiếu của từng em
  // để xem trước khi bấm duyệt. Quyền GHI vẫn do backend chặn (_assert_can_write).
  parentReport: ['superadmin', 'admin', 'teacher', 'center_manager', 'training_manager'],
  // Báo cáo kết quả học tập là màn TỔNG HỢP để theo dõi chất lượng, nên quản lý
  // cơ sở và quản lý đào tạo xem được; học viên thì không (sẽ thấy cả trung tâm).
  studentLearningReport: ['superadmin', 'admin', 'teacher', 'center_manager', 'training_manager'],
  // Quản lý lớp (đổi mã/tên lớp, gán chương trình) — backend chỉ cho admin.
  classManager: [...VAI_QUAN_TRI],
  // Màn này chứa 2 luồng: báo cáo tháng (quản lý cơ sở duyệt) VÀ duyệt báo cáo
  // ca dạy (quản lý đào tạo duyệt) -> cả 2 vai quản lý đều cần vào.
  // staff không có nhiệm vụ duyệt và bị backend 403 nên không đưa vào menu.
  monthlyReports: ['superadmin', 'admin', 'teacher', 'center_manager', 'training_manager'],
  // Báo cáo ngày (giảng dạy + truyền thông). Tên cũ là 'reportCard' nhưng màn
  // này không phải phiếu báo cáo gửi phụ huynh — phiếu đó ở /phieu-bao-cao/:id.
  dailyReport: ['superadmin', 'admin', 'teacher', 'staff', 'center_manager', 'training_manager', 'designer'],
  // Hồ sơ nhân sự (14/10/2026): mọi vai nội bộ có "Hồ sơ của tôi"; xem người khác thì máy
  // chủ tự lọc nội dung theo quyền (teachers/ho_so.py).
  hoSo: ['superadmin', 'admin', 'teacher', 'staff', 'center_manager', 'training_manager', 'accountant', 'designer'],
  // Phiếu lương cá nhân (12/10/2026): mỗi nhân sự tự xem phiếu lương tháng của mình.
  payslip: ['superadmin', 'admin', 'teacher', 'staff', 'center_manager', 'training_manager', 'accountant', 'designer'],
  employeeProfile: ['superadmin', 'admin', 'teacher', 'staff', 'center_manager', 'training_manager', 'designer', 'accountant'],
  // Hồ sơ học viên tách khỏi employeeProfile: đây là hồ sơ NGƯỜI HỌC, không phải
  // hồ sơ nhân sự, nên quyền cũng phải nói đúng điều đó.
  studentProfile: ['superadmin', 'admin', 'teacher', 'staff', 'center_manager', 'training_manager'],
  // Tài chính: mở thêm cho vai kế toán. Backend đã cho 'accountant' gọi API
  // (users/permissions.py FINANCE_ROLE_NAMES); để lệch ở đây thì kế toán gọi
  // được API nhưng RoleGuard chặn ngay ở cửa, không vào nổi màn hình.
  finance: [...VAI_QUAN_TRI, 'accountant'],
  // Chủ dự án chốt (02/10/2026): quản lý cơ sở / quản lý đào tạo chỉ XEM học
  // phí, công nợ, thu chi, bảng lương; không ghi, không duyệt, không xem Tổng
  // quan tài chính (dòng tiền, hiệu suất kinh doanh). Soi gương với
  // FINANCE_WRITE_ROLE_NAMES / FINANCE_APPROVER_ROLE_NAMES bên backend.
  financeWrite: ['superadmin', 'admin', 'accountant'],
  // Sửa bảng lương (03/11/2026): thêm quản lý cơ sở — khớp PAYROLL_EDITOR_ROLE_NAMES backend.
  payrollEdit: ['superadmin', 'admin', 'accountant', 'center_manager'],
  financeApprove: ['superadmin', 'admin'],
  financeOverview: ['superadmin', 'admin', 'accountant'],
  documents: ['superadmin', 'admin', 'teacher', 'staff', 'center_manager', 'training_manager', 'designer', 'accountant'],
  settings: [...VAI_QUAN_TRI],
  // Tuyển sinh (11/12/2026) — theo ô “Tuyển sinh — Xem” của bảng quyền (utils/caiDat.js ROUTE_THEO_BANG).
  tuyenSinh: [...VAI_QUAN_TRI, 'teacher', 'staff', 'accountant'],
  accounts: [...VAI_QUAN_TRI],
  media: ['superadmin', 'admin', 'staff', 'teacher', 'center_manager', 'training_manager', 'designer'],
  // Cửa vào /finance. Tab Học phí 2026 (mở cho cả staff) đã gộp vào Học phí &
  // Công nợ, mà API tài chính không mở cho staff, nên cửa vào = quyền tài chính.
  financeMenu: [...VAI_QUAN_TRI, 'accountant'],
};
