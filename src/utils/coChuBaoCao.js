import { useState } from "react";

/**
 * Cỡ chữ & dàn trang của phiếu báo cáo học tập.
 *
 * 14/12/2026, chủ TT: bản in một trang chữ quá bé (đo: ~5,7pt trên giấy) -> in 2 TRANG A4, phần lời văn (nhận xét,
 * định hướng, phụ huynh đồng hành) cỡ 12–13, và tự dàn theo độ dài nhận xét của từng em.
 * - Phần số liệu – biểu đồ (đầu trang 1) giữ bản thiết kế 1055px, khi in thu 0,7 lần; chữ nhỏ nhân CO_CHU_TRANG_DAU.
 * - Phần lời văn dùng biến CSS --cv (px của bản thiết kế) do ParentReportSheet.jsx đặt: "Tự động" lấy cỡ lớn nhất
 *   trong khoảng CO_VAN_TU_DONG mà cả phiếu vừa 2 trang; chọn tay thì theo đúng cỡ đã chọn (có thể sang trang 3).
 */
export const TY_LE_IN = 0.7;                       // khớp .pr2-sheet { zoom } trong @media print
// Vùng in của A4 dọc lề 6mm cao 285mm = 1077,2px; chia tỉ lệ in ra chiều cao một trang theo px bản thiết kế.
export const CAO_TRANG = Math.floor(((297 - 12) * 96) / 25.4 / TY_LE_IN);
export const PX_MOI_PT = 96 / 72 / TY_LE_IN;       // 1pt trên giấy = bấy nhiêu px bản thiết kế
export const CO_VAN_TU_DONG = [13, 10.5];          // thử từ 13pt nhỏ dần tới 10,5pt
// 14/12/2026 (lần 2): chủ TT chọn “giữ đủ mọi khối, in 3 trang” — phần số liệu phóng 1,5 lần (chữ ~10pt) chiếm gần
// 2 trang, lời văn nối tiếp.
export const SO_TRANG_MUC_TIEU = 3;
// Trần 110%: đo trên phiếu đủ kỹ năng, từ 120% khối “Tổng quan kỹ năng” (cao cố định 216px) tràn 31px.
export const CO_CHU_TRANG_DAU = 1.1;

export const MUC_CO_CHU = [["auto", "Tự động (vừa 3 trang)"], [11, "Cỡ 11"], [12, "Cỡ 12"], [13, "Cỡ 13"], [14, "Cỡ 14"]];
const KHOA = "vista_bao_cao_co_chu_van";

export function useCoChuBaoCao() {
  const [coChu, setCoChu] = useState(() => {
    const luu = localStorage.getItem(KHOA);
    return MUC_CO_CHU.some(([m]) => String(m) === luu) && luu !== "auto" ? Number(luu) : "auto";
  });
  const dat = (v) => {
    const moi = v === "auto" ? "auto" : Number(v);
    setCoChu(moi);
    try { localStorage.setItem(KHOA, String(moi)); } catch { /* trình duyệt chặn lưu: vẫn áp cho lần xem này */ }
  };
  return [coChu, dat];
}
