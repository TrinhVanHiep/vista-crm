import { useState } from "react";

/**
 * Cỡ chữ của phiếu báo cáo học tập (11/12/2026, chủ TT: cho giáo viên tự chỉnh cỡ chữ để khỏi phải sửa giao diện
 * nhiều lần). Lưu theo trình duyệt; áp bằng biến CSS --co-chu trên .pr2-root (styles/parentReport.css nhân vào mọi
 * cỡ chữ nhỏ của tờ phiếu). Chữ càng to thì khối nhận xét càng cao, tờ dài ra và tỉ lệ in tự co lại để vẫn vừa một
 * trang A4.
 */
// Trần 110%: đo trên phiếu đủ kỹ năng, từ 120% khối “Tổng quan kỹ năng” (cao cố định 216px) tràn 31px, đè lên hàng
// dưới. Muốn to hơn nữa phải dàn lại tờ phiếu (hoặc in 2 trang) chứ không chỉ tăng cỡ chữ.
export const MUC_CO_CHU = [[0.9, "Nhỏ"], [1, "Chuẩn"], [1.05, "Lớn"], [1.1, "Rất lớn"]];
const KHOA = "vista_bao_cao_co_chu";

export function useCoChuBaoCao() {
  const [coChu, setCoChu] = useState(() => {
    const v = Number(localStorage.getItem(KHOA));
    return MUC_CO_CHU.some(([m]) => m === v) ? v : 1;
  });
  const dat = (v) => {
    const so = Number(v);
    setCoChu(so);
    try { localStorage.setItem(KHOA, String(so)); } catch { /* trình duyệt chặn lưu: vẫn áp cho lần xem này */ }
  };
  return [coChu, dat];
}
