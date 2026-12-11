import { useSyncExternalStore } from "react";
import apiClient from "../services/apiClient";
import { ROUTE_PERMISSIONS } from "../auth/permissions";
import { VAI_DUYET_CAP_1, VAI_DUYET_CAP_2 } from "./duyetBaoCao";

/**
 * Cài đặt hệ thống (13/11/2026) — chủ TT chỉnh ở /cai-dat, backend cai_dat/dinh_nghia.py.
 * MAC_DINH = đúng giá trị backend dùng khi chưa chỉnh (để màn vẫn chạy khi chưa tải xong / lỗi mạng).
 * Ma trận quyền: nạp xong thì sửa TẠI CHỖ các mảng vai dùng chung (ROUTE_PERMISSIONS, VAI_DUYET_CAP_*)
 * để mọi màn đang import chúng tự theo, không phải sửa từng nơi.
 */
export const MAC_DINH = {
  hen_toi_da_ngay: 7,
  thi_dua_han_nop_ngay: 0,
  han_an_han_ngay: 0,
  loi_tru_moi_loi: 1,
  loi_tru_toi_da: 10,
  xn_luong_tu_ngay: 10,
  xn_luong_den_ngay: 15,
  qldt_cong_toi_thieu: 15,
  bat_buoc_anh_thu_chi: true,
  khoa_nhap_phieu_thu: true,
  khoa_nhap_khoan_chi: true,
  viec_xong_can_anh: true,
  anh_minh_chung_toi_da: 10,
  popup_nhiem_vu: true,
  xep_loai_xuat_sac: 91,
  xep_loai_tot: 81,
  xep_loai_kha: 71,
  xep_loai_trung_binh: 61,
  q_xem_tai_chinh: ["admin", "center_manager", "training_manager", "accountant"],
  q_ghi_tai_chinh: ["admin", "accountant"],
  q_duyet_tai_chinh: ["admin"],
  q_sua_luong: ["accountant", "admin", "center_manager"],
  q_duyet_bc_cap1: ["admin", "center_manager"],
  q_duyet_bc_cap2: ["admin", "training_manager"],
  q_phu_trach_don_nghi: ["admin", "training_manager"],
  q_phu_trach_de_xuat: ["admin", "center_manager"],
  q_cham_thi_dua: ["admin", "center_manager", "training_manager"],
  mo_nhap_chuyen_can_thang: [],
};

let trangThai = { gia_tri: { ...MAC_DINH }, da_nap: false };
const nguoiNghe = new Set();

function phat() {
  nguoiNghe.forEach((f) => f());
}

function thayTaiCho(mang, moi) {
  mang.splice(0, mang.length, ...moi);
}

/** Vai có quyền `khoa` (luôn gồm superadmin, như backend vai_co_quyen). */
export function vaiCo(khoa, giaTri = trangThai.gia_tri) {
  return ["superadmin", ...(giaTri[khoa] || MAC_DINH[khoa] || []).filter((v) => v !== "superadmin")];
}

// Hợp các ô của bảng quyền: [[phân hệ, hành động], …] -> danh sách vai (luôn gồm superadmin).
function hopO(g, o) {
  return [...new Set(["superadmin", ...o.flatMap(([ph, hd]) => g[`mq_${ph}_${hd}`] || [])])];
}
const TIEN = ["hoc_phi", "thu_chi", "bang_luong"];
const GHI = ["them", "sua", "xoa"];

function apDungQuyen(g) {
  thayTaiCho(ROUTE_PERMISSIONS.financeApprove, vaiCo("q_duyet_tai_chinh", g));
  thayTaiCho(ROUTE_PERMISSIONS.kpiAdmin, vaiCo("q_cham_thi_dua", g));
  if (Array.isArray(g.mq_hoc_phi_xem)) {
    // Đợt 4 (11/12/2026): tài chính theo bảng quyền — khớp users/permissions.py (is_finance_writer / is_payroll_editor /
    // is_finance_user). Màn Tài chính còn dùng MỘT cờ ghi chung cho học phí + thu chi; backend chặn riêng từng phân hệ.
    thayTaiCho(ROUTE_PERMISSIONS.financeWrite, hopO(g, ["hoc_phi", "thu_chi"].flatMap((ph) => GHI.map((hd) => [ph, hd]))));
    thayTaiCho(ROUTE_PERMISSIONS.payrollEdit, hopO(g, GHI.map((hd) => ["bang_luong", hd])));
    const xemTc = hopO(g, TIEN.flatMap((ph) => ["xem", ...GHI].map((hd) => [ph, hd])));
    thayTaiCho(ROUTE_PERMISSIONS.finance, xemTc);
    thayTaiCho(ROUTE_PERMISSIONS.financeMenu, xemTc);
    thayTaiCho(VAI_DUYET_CAP_1, vaiCo("q_duyet_bc_cap1", g));
    thayTaiCho(VAI_DUYET_CAP_2, vaiCo("q_duyet_bc_cap2", g));
    return;
  }
  // Chưa nạp được bảng quyền (lỗi mạng): theo các quyền tài chính cũ / mặc định.
  thayTaiCho(ROUTE_PERMISSIONS.financeWrite, vaiCo("q_ghi_tai_chinh", g));
  thayTaiCho(ROUTE_PERMISSIONS.payrollEdit, vaiCo("q_sua_luong", g));
  // Khớp backend is_finance_user: xem ∪ ghi ∪ sửa lương.
  const xem = [...new Set([...vaiCo("q_xem_tai_chinh", g), ...vaiCo("q_ghi_tai_chinh", g), ...vaiCo("q_sua_luong", g)])];
  thayTaiCho(ROUTE_PERMISSIONS.finance, xem);
  thayTaiCho(ROUTE_PERMISSIONS.financeMenu, xem);
  thayTaiCho(VAI_DUYET_CAP_1, vaiCo("q_duyet_bc_cap1", g));
  thayTaiCho(VAI_DUYET_CAP_2, vaiCo("q_duyet_bc_cap2", g));
}

/**
 * Bảng quyền Xem / Thêm / Sửa / Xoá theo phân hệ (11/12/2026, backend cai_dat/phan_quyen.py).
 * Phân hệ CHƯA chuyển: vai có sẵn vẫn theo ROUTE_PERMISSIONS; chỉ vai TỰ TẠO được thêm vào menu / route theo ô “Xem”.
 * Phân hệ ĐÃ chuyển (ROUTE_THEO_BANG — đợt 2: học sinh, lớp học, nhân sự): menu / route của MỌI vai theo bảng.
 */
// route -> [phân hệ, hành động] quyết định ai vào được. Khớp DA_AP_DUNG bên backend.
const ROUTE_THEO_BANG = {
  students: ["hoc_sinh", "xem"],
  studentProfile: ["hoc_sinh", "xem"],
  programs: ["lop_hoc", "xem"],
  classManager: ["lop_hoc", "sua"],
  teachers: ["nhan_su", "xem"],
  accounts: ["nhan_su", "them"],
  tuyenSinh: ["tuyen_sinh", "xem"],
};
const VAI_HE_THONG = ["superadmin", "admin", "center_manager", "training_manager", "teacher", "staff",
  "accountant", "designer", "student", "parent"];
const ROUTE_THEO_PHAN_HE = {
  hoc_sinh: ["students", "studentProfile"],
  lop_hoc: ["programs"],
  nhan_su: ["teachers", "accounts"],
  lich_ca_day: ["calendar"],
  bao_cao_ca: ["monthlyReports", "dailyReport"],
  diem_danh: ["attendance"],
  hoc_phi: ["finance", "financeMenu"],
  thu_chi: ["finance", "financeMenu"],
  bang_luong: ["finance", "financeMenu"],
  thi_dua: ["emulation"],
  ket_qua_hoc_tap: ["studentLearningReport", "parentReport"],
  cai_dat: ["settings"],
};
/**
 * Menu GOM nhiều việc (11/12/2026): danh sách vai gốc của route có cả vai vào vì lý do khác (designer vào “Báo cáo”
 * để làm báo cáo truyền thông, học viên vào bảng điểm của mình…), nên không thay cả danh sách bằng ô “Xem”.
 * Chỉ áp phần CHÊNH so với mặc định: vai bị bỏ tích -> gỡ khỏi menu; vai được thêm tích -> thêm vào menu.
 * “Lịch làm việc” không nằm đây: lịch công tác cá nhân thì nhân sự nào cũng có.
 */
const ROUTE_HON_HOP = {
  dailyReport: "bao_cao_ca",
  monthlyReports: "bao_cao_ca",
  emulation: "thi_dua",
  studentLearningReport: "ket_qua_hoc_tap",
  parentReport: "ket_qua_hoc_tap",
  monthlyScorecards: "ket_qua_hoc_tap",
};
// Bản chụp danh sách gốc (lúc nạp module) để mỗi lần áp bảng đều tính lại từ gốc.
const ROUTE_GOC = Object.fromEntries(Object.keys(ROUTE_HON_HOP).map((r) => [r, [...ROUTE_PERMISSIONS[r]]]));
let macDinhXem = {};

let vaiLocMayChu = null;
/**
 * Vai dùng để LỌC dữ liệu trên giao diện (“giáo viên chỉ thấy lớp mình”): vai tự tạo có phạm vi “Chỉ lớp mình dạy”
 * được coi như "teacher" — khớp users/permissions.py::vai_theo_pham_vi. Chưa nạp được thì dùng vai thật.
 */
export function vaiLoc(vai) {
  return vaiLocMayChu || vai;
}

/** Máy chủ gửi mặc định của các ô “Xem” (GET /cai-dat/ -> mac_dinh_xem). */
export function datMacDinhXem(md) {
  macDinhXem = md || {};
}

// Màn cá nhân mà nhân sự nào cũng có.
const ROUTE_NHAN_SU = ["hoSo", "payslip", "employeeProfile", "documents"];
let vaiTuTaoDaThem = [];

function apDungMaTran(g) {
  const tuTao = new Set();
  const them = (khoaRoute, vai) => {
    const m = ROUTE_PERMISSIONS[khoaRoute];
    if (m && !m.includes(vai)) m.push(vai);
  };
  // Gỡ vai tự tạo của lần nạp trước (vai vừa bị bỏ tích / bị xoá) rồi thêm lại theo bảng hiện tại.
  Object.values(ROUTE_PERMISSIONS).forEach((m) => {
    vaiTuTaoDaThem.forEach((v) => { const i = m.indexOf(v); if (i >= 0) m.splice(i, 1); });
  });
  Object.entries(ROUTE_HON_HOP).forEach(([route, ph]) => {
    const k = `mq_${ph}_xem`;
    const hienTai = g[k];
    const macDinh = macDinhXem[k];
    if (!Array.isArray(hienTai) || !Array.isArray(macDinh)) return; // chưa nạp được: giữ danh sách gốc
    const boTich = macDinh.filter((v) => !hienTai.includes(v));
    const themTich = hienTai.filter((v) => !macDinh.includes(v));
    thayTaiCho(ROUTE_PERMISSIONS[route], [...new Set([...ROUTE_GOC[route].filter((v) => !boTich.includes(v)), ...themTich])]);
  });
  Object.entries(ROUTE_THEO_PHAN_HE).forEach(([ph, routes]) => {
    (g[`mq_${ph}_xem`] || []).filter((v) => !VAI_HE_THONG.includes(v)).forEach((v) => {
      tuTao.add(v);
      routes.forEach((r) => them(r, v));
    });
  });
  tuTao.forEach((v) => ROUTE_NHAN_SU.forEach((r) => them(r, v)));
  vaiTuTaoDaThem = [...tuTao];
  // Phân hệ đã chuyển: thay hẳn danh sách vai của route bằng ô tương ứng. Chưa nạp được cài đặt (lỗi mạng) thì
  // khoá không có trong `g` -> giữ danh sách mặc định, không làm mất menu của ai.
  Object.entries(ROUTE_THEO_BANG).forEach(([route, [ph, hd]]) => {
    const ds = g[`mq_${ph}_${hd}`];
    if (Array.isArray(ds)) thayTaiCho(ROUTE_PERMISSIONS[route], ["superadmin", ...ds.filter((v) => v !== "superadmin")]);
  });
}

/** Người đang đăng nhập có quyền `hanhDong` (xem / them / sua / xoa) ở `phanHe` theo bảng quyền. */
export function duocPhep(vai, phanHe, hanhDong, macDinh = ["admin", "center_manager", "training_manager"],
  giaTri = trangThai.gia_tri) {
  if (vai === "superadmin") return true;
  const ds = giaTri[`mq_${phanHe}_${hanhDong}`];
  // Chưa nạp được cài đặt (lỗi mạng): theo `macDinh` — luật trước khi có bảng; backend vẫn là chốt chặn.
  return Array.isArray(ds) ? ds.includes(vai) : macDinh.includes(vai);
}

export function datGiaTri(giaTri) {
  const g = { ...MAC_DINH, ...(giaTri || {}) };
  apDungQuyen(g);
  apDungMaTran(g);
  trangThai = { gia_tri: g, da_nap: true };
  phat();
}

let dangNap = null;
/** Nạp (một lần mỗi phiên, `lai` = nạp lại sau khi lưu). Lỗi mạng: giữ mặc định, không chặn màn nào. */
export function napCaiDat(lai = false) {
  if (dangNap && !lai) return dangNap;
  dangNap = apiClient.get("/cai-dat/")
    .then(({ data }) => {
      vaiLocMayChu = data?.vai_loc || null;
      datMacDinhXem(data?.mac_dinh_xem); datGiaTri(data?.gia_tri); return data;
    })
    // Lỗi mạng: dùng mặc định nhưng vẫn đánh dấu đã nạp, để RoleGuard không chờ mãi (trang trắng).
    .catch(() => { datGiaTri(trangThai.gia_tri); return null; });
  return dangNap;
}

/** Đọc một giá trị (ngoài React). */
export function cd(khoa) {
  return trangThai.gia_tri[khoa] ?? MAC_DINH[khoa];
}

function dangKy(f) {
  nguoiNghe.add(f);
  return () => nguoiNghe.delete(f);
}

/** Hook: { cd, vaiCo, da_nap } — tự vẽ lại khi cài đặt nạp xong / đổi. */
export function useCaiDat() {
  const s = useSyncExternalStore(dangKy, () => trangThai);
  return {
    da_nap: s.da_nap,
    cd: (khoa) => s.gia_tri[khoa] ?? MAC_DINH[khoa],
    vaiCo: (khoa) => vaiCo(khoa, s.gia_tri),
  };
}
