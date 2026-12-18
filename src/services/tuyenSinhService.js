import apiClient from "./apiClient";

/** Tuyển sinh giai đoạn 1 — backend giasu_online/tuyen_sinh (views.py). */
const lay = (r) => r.data;

export const layDanhMucTuyenSinh = () => apiClient.get("/tuyen-sinh/danh-muc/").then(lay);
export const layTongQuanTuyenSinh = () => apiClient.get("/tuyen-sinh/tong-quan/").then(lay);
export const layHoSoTuyenSinh = (params) => apiClient.get("/tuyen-sinh/ho-so/", { params }).then(lay);
export const layChiTietHoSo = (id) => apiClient.get(`/tuyen-sinh/ho-so/${id}/`).then(lay);
export const taoHoSoTuyenSinh = (d) => apiClient.post("/tuyen-sinh/ho-so/", d).then(lay);
export const suaHoSoTuyenSinh = (id, d) => apiClient.patch(`/tuyen-sinh/ho-so/${id}/`, d).then(lay);
/** hanhDong: trang-thai | phan-cong | lien-quan | go-lien-quan | dau-vao | ghi-chu | dat-demo | giao-viec
 *  V4.4 đợt 2: chan-dung | phuong-an | tu-van | nop {cong, ghi_chu} | duyet {cong, ket_luan, tieu_chi, nhan_xet, han, phien_ban} */
export const hanhDongHoSo = (id, hanhDong, d) => apiClient.post(`/tuyen-sinh/ho-so/${id}/${hanhDong}/`, d).then(lay);
export const ghiKetQuaDemo = (id, d) => apiClient.post(`/tuyen-sinh/demo/${id}/ket-qua/`, d).then(lay);
export const chuanBiDemo = (id, d) => apiClient.post(`/tuyen-sinh/demo/${id}/chuan-bi/`, d).then(lay);
export const layLichDemo = (params) => apiClient.get("/tuyen-sinh/lich-demo/", { params }).then(lay);

/** Giai đoạn 2 — công việc. nhom: cua_toi | doi | qua_han | cho_phan_cong | da_dong; hanhDong: xong | huy | giao-lai */
export const layCongViecTuyenSinh = (params) => apiClient.get("/tuyen-sinh/cong-viec/", { params }).then(lay);
export const hanhDongViec = (id, hanhDong, d) => apiClient.post(`/tuyen-sinh/cong-viec/${id}/${hanhDong}/`, d).then(lay);

/** V4.4 đợt 3 — chiến dịch. GET {id?} -> {ds, chi_tiet, quyen, nhan_su, cho_toi_duyet};
 *  hanhDong: gui | duyet {ket_luan, nhan_xet} | sua | phan-cong {nguoi, vai_tro, chi_tieu, ly_do} | go-thanh-vien | giao-viec | chot
 *  việc: nop {minh_chung} | duyet {ket_luan: dat|bo_sung, nhan_xet} | huy {ly_do}. Hồ sơ: hanhDongHoSo(id, "chien-dich", {chien_dich}) */
export const layChienDich = (params) => apiClient.get("/tuyen-sinh/chien-dich/", { params }).then(lay);
export const taoChienDich = (d) => apiClient.post("/tuyen-sinh/chien-dich/", d).then(lay);
export const hanhDongChienDich = (id, hanhDong, d) => apiClient.post(`/tuyen-sinh/chien-dich/${id}/${hanhDong}/`, d).then(lay);
export const hanhDongViecCD = (id, hanhDong, d) => apiClient.post(`/tuyen-sinh/viec-chien-dich/${id}/${hanhDong}/`, d).then(lay);

/** V4.4 đợt 4 — ghi danh & Sale. layGhiDanh({tim_hs?}) -> {cho, da, dieu_chuyen, quyen} | {hoc_sinh};
 *  hồ sơ: ghi-danh {tao_moi|hoc_sinh, classroom, so_buoi, hoc_phi_lo_trinh, hen_dong} | sua-ghi-danh | hen-dong | de-nghi-thu
 *  | sale {ql_nguoi, ql_ty_le, gv_nguoi, gv_ty_le, ly_do} | gui-sale | duyet-sale {ket_luan, nhan_xet} */
export const layGhiDanh = (params) => apiClient.get("/tuyen-sinh/ghi-danh/", { params }).then(lay);
export const laySale = (params) => apiClient.get("/tuyen-sinh/sale/", { params }).then(lay);
export const chuyenSaleVaoLuong = (d) => apiClient.post("/tuyen-sinh/sale/chuyen-luong/", d).then(lay);
/** V4.4 đợt 5 — chăm sóc học sinh mới. layChamSoc({loc?}) -> {ds, dem, tong}. */
export const layChamSoc = (params) => apiClient.get("/tuyen-sinh/cham-soc/", { params }).then(lay);

export const loiTuyenSinh = (e, macDinh) => {
  const d = e?.response?.data;
  if (d && typeof d === "object") {
    const v = d.detail || Object.values(d)[0];
    return Array.isArray(v) ? String(v[0]) : String(v || macDinh);
  }
  return macDinh;
};
