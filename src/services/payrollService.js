import apiClient from "./apiClient";

/**
 * Bảng lương — lương tạm tính do máy chủ tính từ cấu hình lương từng người,
 * chấm công (ca trực) và các buổi dạy đã duyệt. Ở đây chỉ gọi và hiển thị.
 */

export async function layBangLuong({ thang, nam }) {
  const { data } = await apiClient.get("/payroll/preview/teachers/", {
    params: { month: thang, year: nam, page_size: 500 },
  });
  return Array.isArray(data) ? data : data?.results || [];
}

export async function layCoCauLuong() {
  const { data } = await apiClient.get("/payroll/co-cau-luong/");
  return data;
}

/** Tải file mẫu bảng chấm công tháng (điền sẵn email + họ tên nhân sự). */
export async function taiMauChamCong({ thang, nam }) {
  const res = await apiClient.get("/payroll/cham-cong/mau/", {
    responseType: "blob",
    params: { month: thang, year: nam },
  });
  const url = URL.createObjectURL(new Blob([res.data]));
  const a = document.createElement("a");
  a.href = url;
  a.download = `Mau-cham-cong-${String(thang).padStart(2, "0")}-${nam}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Nhập bảng chấm công. ghi=false chỉ xem trước; KHÔNG tự đặt Content-Type. */
export async function nhapChamCong(tep, { thang, nam, ghi = false }) {
  const fd = new FormData();
  fd.append("file", tep);
  fd.append("month", thang);
  fd.append("year", nam);
  if (ghi) fd.append("ghi", "1");
  const { data } = await apiClient.post("/payroll/cham-cong/nhap/", fd);
  return data;
}

/** Khấu trừ / điều chỉnh tay của một người trong một tháng (BHXH, thuế 2 nguồn, phạt…). */
export async function layDieuChinh(teacherId, { thang, nam }) {
  const { data } = await apiClient.get(`/payroll/dieu-chinh/${teacherId}/`, { params: { month: thang, year: nam } });
  return data;
}

export async function luuDieuChinh(teacherId, { thang, nam }, payload) {
  const { data } = await apiClient.put(`/payroll/dieu-chinh/${teacherId}/`, { ...payload, month: thang, year: nam });
  return data;
}

/** Đơn giá trả giáo viên / lượt học sinh của từng lớp (mặc định + set tay). */
export async function layDonGiaLop() {
  const { data } = await apiClient.get("/payroll/don-gia-lop/");
  return Array.isArray(data) ? data : [];
}

export async function luuDonGiaLop(classroomId, gia) {
  const { data } = await apiClient.put(`/payroll/don-gia-lop/${classroomId}/`, { teacher_rate_per_student: gia });
  return data;
}

/** Cấu hình lương cố định của từng người (TeacherPayrollConfig). */
export async function layCauHinhLuong() {
  const { data } = await apiClient.get("/payroll/configs/teachers/", { params: { page_size: 500 } });
  return Array.isArray(data) ? data : data?.results || [];
}

export async function luuCauHinhLuong(id, payload) {
  const { data } = id
    ? await apiClient.patch(`/payroll/configs/teachers/${id}/`, payload)
    : await apiClient.post("/payroll/configs/teachers/", payload);
  return data;
}

/** Cơ chế hưởng riêng theo GV + lớp (% riêng hoặc tiền cố định mỗi ca) — payroll/co_che_lop.py. */
export async function layCoCheLop(teacherId) {
  const { data } = await apiClient.get("/payroll/co-che-lop/", { params: { teacher: teacherId } });
  return { ds: data?.ds || [], lopChon: data?.lop_chon || [] };
}

export async function luuCoCheLop(payload) {
  const { data } = await apiClient.post("/payroll/co-che-lop/", payload);
  return data;
}

export async function xoaCoCheLop(id) {
  const { data } = await apiClient.delete(`/payroll/co-che-lop/${id}/`);
  return data;
}

/** Máy chấm công: mã trên máy + gợi ý gán người (attendance/gan_nguoi.py). */
export async function layNguoiTrenMay() {
  const { data } = await apiClient.get("/payroll/may-cham-cong/nguoi/");
  return data;
}

/** Gán một mã máy (loai: teacher | user | student | null = bỏ gán) hoặc { tat_ca_chac_chan: true }. */
export async function ganNguoiMay(payload) {
  // Gán hàng loạt nối lại hàng nghìn lượt quẹt cũ: mặc định 15 giây là không đủ.
  const { data } = await apiClient.post("/payroll/may-cham-cong/gan/", payload, { timeout: 180000 });
  return data;
}

/** File chấm công bổ sung đang chờ duyệt của tháng. */
export async function layCongChoDuyet({ thang, nam }) {
  const { data } = await apiClient.get("/payroll/cham-cong/duyet/", { params: { month: thang, year: nam } });
  return Array.isArray(data) ? data : [];
}

export async function duyetCong({ thang, nam }, quyetDinh, teacherIds) {
  const { data } = await apiClient.post("/payroll/cham-cong/duyet/", {
    month: thang, year: nam, quyet_dinh: quyetDinh, teacher_ids: teacherIds,
  });
  return data;
}

/** Nhân sự chưa có cấu hình lương (giáo viên + QLCS, thiết kế… chưa có hồ sơ). */
export async function layNhanSuChuaCoLuong() {
  const { data } = await apiClient.get("/payroll/nhan-su-luong/");
  return Array.isArray(data) ? data : [];
}

export async function themNhanSuLuong(payload) {
  const { data } = await apiClient.post("/payroll/nhan-su-luong/", payload);
  return data;
}

/** Điểm danh học sinh bổ sung (hôm máy lỗi): mẫu theo lớp, nhập, duyệt. */
export async function taiMauDiemDanhHs({ thang, nam }) {
  const res = await apiClient.get("/payroll/diem-danh-hs/mau/", { responseType: "blob", params: { month: thang, year: nam } });
  const url = URL.createObjectURL(new Blob([res.data]));
  const a = document.createElement("a");
  a.href = url;
  a.download = `Diem-danh-bo-sung-${String(thang).padStart(2, "0")}-${nam}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function nhapDiemDanhHs(tep, { thang, nam, ghi = false }) {
  const fd = new FormData();
  fd.append("file", tep);
  fd.append("month", thang);
  fd.append("year", nam);
  if (ghi) fd.append("ghi", "1");
  const { data } = await apiClient.post("/payroll/diem-danh-hs/nhap/", fd);
  return data;
}

export async function layDiemDanhHsChoDuyet({ thang, nam }) {
  const { data } = await apiClient.get("/payroll/diem-danh-hs/duyet/", { params: { month: thang, year: nam } });
  return Array.isArray(data) ? data : [];
}

export async function duyetDiemDanhHs({ thang, nam }, quyetDinh, lopIds) {
  const { data } = await apiClient.post("/payroll/diem-danh-hs/duyet/", {
    month: thang, year: nam, quyet_dinh: quyetDinh, lop_ids: lopIds,
  });
  return data;
}

/** Xuất bảng lương tháng (Excel): tổng hợp + lương dạy theo lớp + chi tiết từng ca. */
export async function xuatBangLuong({ thang, nam }) {
  const res = await apiClient.get("/payroll/xuat-excel/", { responseType: "blob", params: { month: thang, year: nam } });
  const url = URL.createObjectURL(new Blob([res.data]));
  const a = document.createElement("a");
  a.href = url;
  a.download = `Bang-luong-${String(thang).padStart(2, "0")}-${nam}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Nhập SỔ ĐIỂM DANH GỐC theo ca (file Excel trung tâm đang dùng). ghi=false: xem trước. */
export async function nhapSoDiemDanh(tep, { thang, nam, ghi = false, soChuan = false }) {
  const fd = new FormData();
  fd.append("file", tep);
  fd.append("month", thang);
  fd.append("year", nam);
  if (ghi) fd.append("ghi", "1");
  if (soChuan) fd.append("so_chuan", "1");
  const { data } = await apiClient.post("/so-diem-danh/nhap/", fd, { timeout: 180000 });
  return data;
}

// Phiếu lương một người một tháng; không truyền teacher = phiếu của chính mình.
export async function layPhieuLuong({ thang, nam, teacher }) {
  const { data } = await apiClient.get("/payroll/phieu-luong/", {
    params: { month: thang, year: nam, ...(teacher ? { teacher } : {}) },
  });
  return data;
}

// Chốt lương tháng theo bảng đối soát kế toán (13/10/2026).
export async function layLuongChot({ thang, nam }) {
  const { data } = await apiClient.get("/payroll/luong-chot/", { params: { month: thang, year: nam } });
  return data;
}

export async function nhapLuongChot(tep, { thang, nam, ghi = false, gan = {} }) {
  const fd = new FormData();
  fd.append("file", tep);
  fd.append("month", thang);
  fd.append("year", nam);
  if (ghi) fd.append("ghi", "1");
  fd.append("gan", JSON.stringify(gan));
  const { data } = await apiClient.post("/payroll/luong-chot/", fd, { timeout: 120000 });
  return data;
}

export async function boLuongChot({ thang, nam, xacNhan }) {
  const { data } = await apiClient.delete("/payroll/luong-chot/", { params: { month: thang, year: nam, xac_nhan: xacNhan } });
  return data;
}
