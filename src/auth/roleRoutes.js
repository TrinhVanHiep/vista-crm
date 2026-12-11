import { ROUTE_PERMISSIONS, VAI_QUAN_TRI } from './permissions';

const ROUTE_ORDER = [
  { path: '/', allowedRoles: ROUTE_PERMISSIONS.dashboard },
  { path: '/courses', allowedRoles: ROUTE_PERMISSIONS.courses },
  { path: '/calendar-detail', allowedRoles: ROUTE_PERMISSIONS.calendar },
  { path: '/monthly-scorecards', allowedRoles: ROUTE_PERMISSIONS.monthlyScorecards },
  { path: '/thi-dua-thang', allowedRoles: ROUTE_PERMISSIONS.emulation },
  { path: '/cham-thi-dua', allowedRoles: ROUTE_PERMISSIONS.kpiAdmin },
  { path: '/bao-cao-hoc-tap', allowedRoles: ROUTE_PERMISSIONS.studentLearningReport },
  { path: '/phieu-bao-cao/:scorecardId', allowedRoles: ROUTE_PERMISSIONS.parentReport },
  { path: '/phieu-bao-cao-lop', allowedRoles: ROUTE_PERMISSIONS.parentReport },
  { path: '/quan-ly-lop', allowedRoles: ROUTE_PERMISSIONS.classManager },
  { path: '/bao-cao-ngay', allowedRoles: ROUTE_PERMISSIONS.dailyReport },
  { path: '/monthly-reports', allowedRoles: ROUTE_PERMISSIONS.monthlyReports },
  { path: '/truyen-thong', allowedRoles: ROUTE_PERMISSIONS.media },
  { path: '/kho-tai-lieu', allowedRoles: ROUTE_PERMISSIONS.documents },
  { path: '/cai-dat', allowedRoles: ROUTE_PERMISSIONS.settings },
  { path: '/tuyen-sinh', allowedRoles: ROUTE_PERMISSIONS.tuyenSinh },
  { path: '/students', allowedRoles: ROUTE_PERMISSIONS.students },
  { path: '/chuong-trinh', allowedRoles: ROUTE_PERMISSIONS.programs },
  { path: '/classrooms/:classroomId', allowedRoles: ROUTE_PERMISSIONS.programs },
  { path: '/students/:studentId', allowedRoles: ROUTE_PERMISSIONS.employeeProfile },
  { path: '/teachers', allowedRoles: ROUTE_PERMISSIONS.teachers },
  { path: '/teachers/:teacherId', allowedRoles: ROUTE_PERMISSIONS.hoSo },
  { path: '/attendance', allowedRoles: ROUTE_PERMISSIONS.attendance },
  { path: '/phieu-luong', allowedRoles: ROUTE_PERMISSIONS.payslip },
  { path: '/ho-so-cua-toi', allowedRoles: ROUTE_PERMISSIONS.hoSo },
  { path: '/employee-profile', allowedRoles: ROUTE_PERMISSIONS.employeeProfile },
  { path: '/finance', allowedRoles: ROUTE_PERMISSIONS.financeMenu },
  { path: '/accounts/create', allowedRoles: ROUTE_PERMISSIONS.accounts },
  { path: '/documents', allowedRoles: ROUTE_PERMISSIONS.documents },
  { path: '/settings', allowedRoles: ROUTE_PERMISSIONS.settings },
];

const ROLE_ALIASES = {
  superadmin: ['superadmin', 'super admin', 'super-admin'],
  admin: ['admin', 'administrator', 'quan tri', 'quantri', 'quan ly', 'quanly'],
  center_manager: ['center_manager', 'center manager', 'centermanager', 'quan ly co so', 'quanly co so', 'ql co so', 'quan_ly_co_so', 'co so'],
  training_manager: ['training_manager', 'training manager', 'trainingmanager', 'academic manager', 'quan ly dao tao', 'quanly dao tao', 'ql dao tao', 'quan_ly_dao_tao', 'dao tao'],
  teacher: ['teacher', 'giang vien', 'gv', 'giao vien'],
  staff: ['staff', 'employee', 'academic staff', 'academic_staff', 'nhan vien', 'nhanvien', 'nhan_vien', 'dieu phoi', 'dieuphoi', 'coordinator'],
  student: ['student', 'hoc vien', 'hv'],
};

const normalizeText = (value) =>
  String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');

export function normalizeRole(role) {
  if (!role) return null;
  const raw = typeof role === 'string' ? role : role?.name ?? role?.display_name;
  if (!raw) return null;
  const normalized = normalizeText(raw);
  const alias = Object.entries(ROLE_ALIASES).find(([, items]) =>
    items.includes(normalized),
  );
  return alias ? alias[0] : normalized;
}

export function isRoleAllowed(allowedRoles, role) {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  const normalizedRole = normalizeRole(role);
  if (!normalizedRole) return false;
  // Tầng quản trị đi thẳng, giống hệt super admin. Nhờ vậy nếu sau này thêm màn
  // mới mà quên khai vai quản lý trong ROUTE_PERMISSIONS thì họ vẫn vào được,
  // không rơi vào cảnh "có quyền ở backend mà không có đường vào".
  if (VAI_QUAN_TRI.includes(normalizedRole)) return true;
  const list = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
  return list.includes(normalizedRole);
}

const ROLE_DEFAULT_ROUTES = {
  superadmin: '/',
  admin: '/',
  // Quản lý nay cùng tầng quản trị nên vào thẳng Tổng quan như admin, thay vì
  // rơi vào màn Báo cáo như hồi họ chỉ có vài màn.
  center_manager: '/',
  training_manager: '/',
  teacher: '/calendar-detail',
  staff: '/calendar-detail',
  student: '/monthly-scorecards',
  // Kế toán chỉ có màn Tài chính. Thiếu dòng này thì getDefaultRouteForRole trả
  // '/unauthorized' và họ đăng nhập xong là kẹt ở màn "Không đủ quyền" —
  // có quyền gọi API nhưng không có đường vào.
  accountant: '/finance',
  // 16/10/2026: thiếu dòng này nên designer đăng nhập xong rơi thẳng vào "Không đủ quyền".
  designer: '/calendar-detail',
};

export function getDefaultRouteForRole(role) {
  const normalizedRole = normalizeRole(role);
  if (ROLE_DEFAULT_ROUTES[normalizedRole]) return ROLE_DEFAULT_ROUTES[normalizedRole];
  // Vai tự tạo ở Cài đặt (11/12/2026): vào màn đầu tiên bảng quyền cho phép.
  const dau = normalizedRole && ROUTE_ORDER.find((r) => !r.path.includes(':') && r.allowedRoles.includes(normalizedRole));
  return dau ? dau.path : '/unauthorized';
}

function matchRoutePattern(pattern, path) {
  const patternParts = String(pattern || '').split('/').filter(Boolean);
  const pathParts = String(path || '').split('/').filter(Boolean);
  if (patternParts.length !== pathParts.length) return false;
  return patternParts.every((part, index) => part.startsWith(':') || part === pathParts[index]);
}

export function isRouteAllowedForRole(path, role) {
  const match = ROUTE_ORDER.find((item) => matchRoutePattern(item.path, path));
  if (!match) return false;
  return isRoleAllowed(match.allowedRoles, role);
}

export function resolveRouteForRole(role, path) {
  if (path && isRouteAllowedForRole(path, role)) {
    return path;
  }
  return getDefaultRouteForRole(role);
}
