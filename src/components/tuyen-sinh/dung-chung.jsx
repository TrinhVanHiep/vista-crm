import { Badge } from "../../ui";

/** Màu nhãn trạng thái hồ sơ / lịch demo — dùng chung cho mọi tab của Tuyển sinh. */
const MAU_TT = { moi: "blue", da_lien_he: "gray", cho_demo: "orange", da_demo: "purple", dang_tu_van: "orange",
                 can_nhac: "gray", da_ghi_danh: "green", luu_tru: "red" };
const MAU_DEMO = { da_dat: "orange", co_mat: "green", vang: "red", huy: "gray" };

export const NhanTrangThai = ({ ma, ten }) => <Badge tone={MAU_TT[ma] || "gray"}>{ten}</Badge>;
export const NhanDemo = ({ ma, ten }) => <Badge tone={MAU_DEMO[ma] || "gray"}>{ten}</Badge>;

/* ---- Giao diện V4.4 (lớp .ts4, styles/tuyenSinh.css) ---- */
const TONE_TT = { moi: "lam", da_lien_he: "", cho_demo: "vang", da_demo: "cam", dang_tu_van: "cam", can_nhac: "",
                  da_ghi_danh: "xanh", luu_tru: "do" };
const TONE_DEMO = { da_dat: "vang", co_mat: "xanh", vang: "do", huy: "" };
export const Nhan = ({ tone = "", children }) => <span className={`ts4-nhan${tone ? ` ts4-nhan--${tone}` : ""}`}>{children}</span>;
export const NhanTT = ({ ma, ten }) => <Nhan tone={TONE_TT[ma]}>{ten}</Nhan>;
export const NhanDemoTS = ({ ma, ten }) => <Nhan tone={TONE_DEMO[ma]}>{ten}</Nhan>;
export const NhanViecTS = ({ v }) => (v.trang_thai === "xong" ? <Nhan tone="xanh">Đã xong</Nhan>
  : v.trang_thai === "huy" ? <Nhan>Đã huỷ</Nhan>
  : v.qua_han ? <Nhan tone="do">Quá hạn</Nhan>
  : !v.nguoi_lam ? <Nhan tone="do">Chưa có người làm</Nhan> : <Nhan tone="vang">Cần xử lý</Nhan>);

/** Hai số cuối của mã hồ sơ (TS-0012 → 12) cho ô đại diện. */
export const kyHieu = (ma) => String(ma || "").replace(/\D/g, "").slice(-2) || "—";
export const phanTram = (tu, mau) => (mau > 0 ? Math.round((tu / mau) * 100) : 0);

/** Biểu tượng nét mảnh (stroke) cho tab / ô chỉ số. */
const NET = {
  nha: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  cot: "M5 20V10M10 20V4M15 20v-7M20 20v-4",
  nguoi: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 3.5a4 4 0 0 1 0 7.5M18 15c2.5.6 4 2.6 4 6",
  bang: "M6 3h9l4 4v14H6zM9 9h6M9 13h6M9 17h4",
  lich: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  the: "M7 3h10v18H7zM10 7h4M10 11h4M10 15h2",
  chuong: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0",
  huy: "M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM8.5 13 7 21l5-3 5 3-1.5-8",
  dong_ho: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  dau: "M5 12l4 4 10-10",
  canh_bao: "M12 3l10 18H2zM12 10v5M12 18v.5",
  tai: "M12 3v12M7 10l5 5 5-5M4 21h16",
};
export const Ico = ({ ten }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={NET[ten] || NET.bang} />
  </svg>
);

export const ngayVN = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "—");
export const gioVN = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  const p = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit",
    day: "2-digit", month: "2-digit", year: "numeric", hour12: false }).formatToParts(d);
  const l = (k) => p.find((x) => x.type === k)?.value || "";
  return `${l("hour")}:${l("minute")} ${l("day")}/${l("month")}/${l("year")}`;
};

export const o = { padding: "9px 10px", borderBottom: "1px solid #f0e8dc", fontSize: 13.5, textAlign: "left", verticalAlign: "top" };
export const oDau = { ...o, fontSize: 12, fontWeight: 600, color: "#5B616B", borderBottom: "2px solid #eadfce", whiteSpace: "nowrap" };
export const oNhap = { width: "100%", padding: "9px 10px", border: "1px solid #d9cdb8", borderRadius: 8, fontSize: 13.5, background: "#fff" };
