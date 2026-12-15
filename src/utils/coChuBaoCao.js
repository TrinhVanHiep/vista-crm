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
// 15/12/2026, chủ TT: lề A4 chuẩn 2-2-2-1 cm (trên-dưới-trái-phải) -> vùng in rộng 180mm, cao 257mm. Khi in, tờ phiếu
// bỏ lề ngang 41px của bản xem (rộng 973px) và thu TY_LE_IN lần: 973 x 0,699 = 680,1px vừa khít 180mm (680,3px).
export const LE_IN_MM = { tren: 20, duoi: 20, trai: 20, phai: 10 };   // khớp @page { margin } trong parentReport.css
export const TY_LE_IN = 0.699;                     // khớp .pr2-sheet { zoom } trong @media print
// Chiều cao vùng in của một trang, quy ra px của bản thiết kế.
export const CAO_TRANG = Math.floor(((297 - LE_IN_MM.tren - LE_IN_MM.duoi) * 96) / 25.4 / TY_LE_IN);
export const PX_MOI_PT = 96 / 72 / TY_LE_IN;       // 1pt trên giấy = bấy nhiêu px bản thiết kế
// 15/12/2026 (lần 2): nhận xét dài nhất trên prod (~1.700 chữ, lớp 801 / ST204) ở 10,5pt vẫn tràn sang trang 3 -> hạ
// ngưỡng xuống 9pt, và cho chọn tay 9 / 10 (trước nhỏ nhất là 11 nên chọn tay không bao giờ co được).
export const CO_VAN_TU_DONG = [13, 9];             // thử từ 13pt nhỏ dần tới 9pt
// 15/12/2026, chủ TT: về lại 2 TRANG (1 tờ in hai mặt) — trang 1 toàn bộ số liệu – biểu đồ, trang 2 nhận xét + chữ ký.
export const SO_TRANG_MUC_TIEU = 2;
// Phần số liệu tự phóng to nhất có thể mà vẫn vừa trang 1: thử từ ZOOM_SO[0] nhỏ dần, không dưới ZOOM_SO[1].
export const ZOOM_SO = [1.45, 0.9];
export const CO_CHU_TRANG_DAU = 1.1;

export const MUC_CO_CHU = [["auto", "Tự động (vừa 2 trang)"], [9, "Cỡ 9"], [10, "Cỡ 10"], [11, "Cỡ 11"], [12, "Cỡ 12"], [13, "Cỡ 13"], [14, "Cỡ 14"]];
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
