import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './auth/ProtectedRoute.jsx';
import RoleGuard from './auth/RoleGuard.jsx';
import { ROUTE_PERMISSIONS } from './auth/permissions.js';
import DashboardLayout from './layouts/DashboardLayout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Courses from './pages/Courses.jsx';
import HoSoNhanSu from './pages/HoSoNhanSu.jsx';
import CalendarDetail from './pages/CalendarDetail.jsx';
import MonthlyScorecards from './pages/MonthlyScorecards.jsx';
import ParentReport from './pages/ParentReport.jsx';
import InPhieuCaLop from './pages/InPhieuCaLop.jsx';
import ClassManager from './pages/ClassManager.jsx';
import MonthlyReports from './pages/MonthlyReports.jsx';
import DailyReport from './pages/DailyReport.jsx';
import ComingSoon from './pages/ComingSoon.jsx';
import CaiDat from './pages/CaiDat.jsx';
import TuyenSinh from './pages/TuyenSinh.jsx';
import MediaPlan from './pages/MediaPlan.jsx';
import Finance from './pages/Finance.jsx';
import TaiChinh from './pages/TaiChinh.jsx';
import ThiDuaQuanLy from './pages/ThiDuaQuanLy.jsx';
import CreateAccount from './pages/CreateAccount.jsx';
import Students from './pages/Students.jsx';
import ProgramDetail from './pages/ProgramDetail.jsx';
import ClassDetail from './pages/ClassDetail.jsx';
import Teachers from './pages/Teachers.jsx';
import Attendance from './pages/Attendance.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Unauthorized from './pages/Unauthorized.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import StudentLearningReport from './pages/StudentLearningReport.jsx';
import StudentProfile from './pages/StudentProfile.jsx';
import Emulation from './pages/Emulation.jsx';
import PhieuLuongCuaToi from './pages/PhieuLuongCuaToi.jsx';
import styles from './styles/dashboard.module.css';
import { useAuth } from './auth/AuthProvider.jsx';
import { getDefaultRouteForRole, isRouteAllowedForRole } from './auth/roleRoutes.js';

const placeholderRoutes = [
  { path: 'documents', title: 'Tài liệu', allowedRoles: ROUTE_PERMISSIONS.documents },
  { path: 'settings', title: 'Cài đặt', allowedRoles: ROUTE_PERMISSIONS.settings },
];

function PlaceholderPage({ title }) {
  return (
    <div className={styles['placeholder-page']}>
      <h1>{title}</h1>
      <p>Trang đang được phát triển. Vui lòng quay lại sau.</p>
    </div>
  );
}

function RoleHome() {
  const { role } = useAuth();
  if (isRouteAllowedForRole('/', role)) {
    return <Dashboard />;
  }
  return <Navigate to={getDefaultRouteForRole(role)} replace />;
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      {/* Backend đã có reset_password từ lâu nhưng thiếu hẳn trang này, nên mọi
          liên kết đặt lại mật khẩu đều rơi vào "*" rồi bị đẩy về trang chủ. */}
      <Route path="/reset-password/:uid/:token" element={<ResetPassword />} />
      <Route path="/unauthorized" element={<Unauthorized />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<DashboardLayout />}>
          <Route
            index
            element={
              <RoleHome />
            }
          />
          <Route
            path="courses"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.courses}>
                <Courses />
              </RoleGuard>
            }
          />
          <Route
            path="students"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.students}>
                <Students />
              </RoleGuard>
            }
          />
          <Route
            path="chuong-trinh"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.programs}>
                <ProgramDetail />
              </RoleGuard>
            }
          />
          <Route
            path="classrooms/:classroomId"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.programs}>
                <ClassDetail />
              </RoleGuard>
            }
          />
          <Route
            path="teachers"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.teachers}>
                <Teachers />
              </RoleGuard>
            }
          />
          <Route
            path="attendance"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.attendance}>
                <Attendance />
              </RoleGuard>
            }
          />
          {/* Hồ sơ nhân sự mới (14/10/2026, thiết kế HoSoCuaToi): mọi vai nội bộ có "Hồ sơ của tôi".
              /employee-profile cũ mở ra dữ liệu giả — chuyển về màn mới. */}
          <Route
            path="ho-so-cua-toi"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.hoSo}>
                <HoSoNhanSu />
              </RoleGuard>
            }
          />
          <Route path="employee-profile" element={<Navigate to="/ho-so-cua-toi" replace />} />
          {/* Trước đây trỏ vào EmployeeProfile — màn dựng cho nhân sự — nên hồ sơ
              học viên nằm cạnh "Chi tiết tính lương". Nay có màn riêng. */}
          <Route
            path="students/:studentId"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.studentProfile}>
                <StudentProfile />
              </RoleGuard>
            }
          />
          <Route
            path="teachers/:teacherId"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.hoSo}>
                <HoSoNhanSu />
              </RoleGuard>
            }
          />
          <Route
            path="calendar-detail"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.calendar}>
                <CalendarDetail />
              </RoleGuard>
            }
          />
          <Route
            path="monthly-scorecards"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.monthlyScorecards}>
                <MonthlyScorecards />
              </RoleGuard>
            }
          />
          {/* Giao việc nằm trong Lịch làm việc (lịch công tác) — chủ TT chốt 12/10/2026. */}
          <Route path="giao-viec" element={<Navigate to="/calendar-detail" replace />} />
          <Route
            path="phieu-luong"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.payslip}>
                <PhieuLuongCuaToi />
              </RoleGuard>
            }
          />
          <Route
            path="thi-dua-thang"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.emulation}>
                <Emulation />
              </RoleGuard>
            }
          />
          {/* Màn chấm nay là một tab BÊN TRONG Thi đua tháng — cùng một menu,
              nội dung đổi theo vai. Giữ đường dẫn cũ để link/bookmark đã gửi đi
              không chết, chỉ dẫn về đúng chỗ mới. */}
          <Route path="cham-thi-dua" element={<Navigate to="/thi-dua-thang" replace />} />
          <Route
            path="thi-dua-quan-ly"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.thiDuaQuanLy}>
                <ThiDuaQuanLy />
              </RoleGuard>
            }
          />
          {/* Đường cũ: URL ghi "report-card" (phiếu gửi phụ huynh) nhưng lại mở
              màn Báo cáo ngày — hai thứ khác hẳn nhau. Đổi sang /bao-cao-ngay và
              giữ lối cũ chuyển hướng, để link đã gửi cho ai rồi không gãy. */}
          <Route path="report-card" element={<Navigate to="/bao-cao-ngay" replace />} />
          <Route
            path="quan-ly-lop"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.classManager}>
                <ClassManager />
              </RoleGuard>
            }
          />
          <Route
            path="phieu-bao-cao/:scorecardId"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.parentReport}>
                <ParentReport />
              </RoleGuard>
            }
          />
          <Route
            path="phieu-bao-cao-lop"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.parentReport}>
                <InPhieuCaLop />
              </RoleGuard>
            }
          />
          <Route
            path="bao-cao-hoc-tap"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.studentLearningReport}>
                <StudentLearningReport />
              </RoleGuard>
            }
          />
          <Route
            path="monthly-reports"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.monthlyReports}>
                <MonthlyReports />
              </RoleGuard>
            }
          />
          <Route
            path="bao-cao-ngay"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.dailyReport}>
                <DailyReport />
              </RoleGuard>
            }
          />
          <Route
            path="truyen-thong"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.media}>
                <MediaPlan />
              </RoleGuard>
            }
          />
          {/* Học phí 2026 đã gộp vào Tài chính → Học phí & Công nợ; giữ link cũ. */}
          <Route path="hoc-phi" element={<Navigate to="/finance?tab=tuition" replace />} />
          <Route
            path="kho-tai-lieu"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.documents}>
                <ComingSoon />
              </RoleGuard>
            }
          />
          <Route
            path="tuyen-sinh"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.tuyenSinh}>
                <TuyenSinh />
              </RoleGuard>
            }
          />
          <Route
            path="cai-dat"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.settings}>
                <CaiDat />
              </RoleGuard>
            }
          />
          <Route
            path="accounts/create"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.accounts}>
                <CreateAccount />
              </RoleGuard>
            }
          />
          <Route
            path="finance"
            element={
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.financeMenu} quyenRieng="quyen_ghi_tai_chinh">
                <TaiChinh />
              </RoleGuard>
            }
          />
          {/* Bản thống kê thu chi cũ: giữ lại vì phần nhập doanh thu từ Excel
              vẫn đang dùng, chưa chuyển sang mô hình sổ giao dịch. */}
          <Route
            path="finance/thong-ke"
            element={
              /* Biểu đồ thu chi theo tháng = hiệu suất kinh doanh: cùng nhóm với
                 Tổng quan tài chính, quản lý không xem. */
              <RoleGuard allowedRoles={ROUTE_PERMISSIONS.financeOverview}>
                <Finance />
              </RoleGuard>
            }
          />
          {placeholderRoutes.map(({ path, title, allowedRoles }) => (
            <Route
              key={path}
              path={path}
              element={
                <RoleGuard allowedRoles={allowedRoles}>
                  <PlaceholderPage title={title} />
                </RoleGuard>
              }
            />
          ))}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
