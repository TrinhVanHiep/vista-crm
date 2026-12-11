import { Badge } from "../../ui";

/** Màu nhãn trạng thái hồ sơ / lịch demo — dùng chung cho mọi tab của Tuyển sinh. */
const MAU_TT = { moi: "blue", da_lien_he: "gray", cho_demo: "orange", da_demo: "purple", dang_tu_van: "orange",
                 can_nhac: "gray", da_ghi_danh: "green", luu_tru: "red" };
const MAU_DEMO = { da_dat: "orange", co_mat: "green", vang: "red", huy: "gray" };

export const NhanTrangThai = ({ ma, ten }) => <Badge tone={MAU_TT[ma] || "gray"}>{ten}</Badge>;
export const NhanDemo = ({ ma, ten }) => <Badge tone={MAU_DEMO[ma] || "gray"}>{ten}</Badge>;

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
