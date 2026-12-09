import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { dinhDangTien, loiApi } from "../../services/financeService";
import { layCoCheLop, luuCoCheLop, xoaCoCheLop } from "../../services/payrollService";
import { Button } from "./v3/ui";
import { color } from "./v3/theme";

/**
 * Cơ chế hưởng RIÊNG theo lớp của một giáo viên (08/12/2026, chủ TT chốt: % riêng hoặc tiền cố định
 * mỗi ca, theo GV + lớp). Áp từ tháng chọn trở đi cho mọi ca của lớp đó; tháng trước giữ nguyên.
 * Cơ chế lớp là số cuối cùng (09/12/2026): thắng cả số sửa tay ở ca (✎ Sửa → Lương dạy theo từng ca).
 * Mỗi dòng lưu ngay khi bấm Thêm / Xoá. Nút "Lưu" ở chân khung Cấu hình lương cũng lưu dòng đang nhập dở
 * (ref.luu) — 08/12/2026 trên prod người dùng nhập xong bấm "Lưu" chân khung nên cơ chế không được ghi.
 * Lưu / xoá xong máy chủ tự tính lại các tháng đã chốt chưa chuyển lương (payroll/co_che_lop.py).
 */
const o = { padding: "6px 8px", borderRadius: 8, border: "1px solid " + color.borderStrong, fontSize: 13, background: "#fff" };
const nay = new Date();
const thangISO = (thang, nam) => `${nam}-${String(thang).padStart(2, "0")}`;
const thangNay = thangISO(nay.getMonth() + 1, nay.getFullYear());
const moTa = (x) => (x.kieu === "ty_le" ? `${x.gia_tri}% hưởng` : `${dinhDangTien(x.gia_tri)} đ / ca`);

const baoTinhLai = (r) => [
  r?.tinh_lai_chot?.length ? `Đã tính lại lương dạy tháng đã chốt: ${r.tinh_lai_chot.join("; ")}.` : "",
  r?.bo_qua_da_chuyen?.length ? `Giữ nguyên ${r.bo_qua_da_chuyen.join(", ")} (đã đánh dấu chuyển lương).` : "",
].filter(Boolean).join(" ");

const CoCheLopRieng = forwardRef(function CoCheLopRieng({ teacherId, tyLeMacDinh, thang, nam, onDoi }, ref) {
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState("");
  const [tb, setTb] = useState("");
  const [dang, setDang] = useState(false);
  // "Áp từ tháng" mặc định = tháng đang xem trên Bảng lương (thường là tháng đang làm lương).
  const [moi, setMoi] = useState({ classroom: "", kieu: "ty_le", gia_tri: "", thang: thang && nam ? thangISO(thang, nam) : thangNay });
  const [taiLai, setTaiLai] = useState(0);

  useEffect(() => {
    let con = true;
    layCoCheLop(teacherId).then((x) => con && setD(x)).catch((e) => con && setLoi(loiApi(e, "Không tải được cơ chế theo lớp.")));
    return () => { con = false; };
  }, [teacherId, taiLai]);

  // -> true: đã lưu (hoặc không có gì để lưu); false: lỗi / thiếu ô, đã hiện lỗi.
  const them = async () => {
    setLoi(""); setTb("");
    if (!moi.classroom) { setLoi("Chọn lớp."); return false; }
    if (moi.gia_tri === "") { setLoi(moi.kieu === "ty_le" ? "Nhập % hưởng." : "Nhập số tiền mỗi ca."); return false; }
    const [tuNam, tuThang] = moi.thang.split("-").map(Number);
    setDang(true);
    try {
      const r = await luuCoCheLop({ teacher: teacherId, classroom: Number(moi.classroom), kieu: moi.kieu,
        gia_tri: moi.gia_tri, tu_thang: tuThang, tu_nam: tuNam });
      setTb(["Đã lưu cơ chế riêng.", baoTinhLai(r)].filter(Boolean).join(" "));
      setMoi((p) => ({ ...p, classroom: "", gia_tri: "" }));
      setTaiLai((n) => n + 1);
      onDoi?.();
      return true;
    } catch (e) {
      setLoi(loiApi(e, "Không lưu được."));
      return false;
    } finally {
      setDang(false);
    }
  };
  // Dòng đang nhập dở (đã chọn lớp hoặc gõ số) — nút "Lưu" chân khung lưu luôn dòng này.
  const dangNhap = Boolean(moi.classroom || moi.gia_tri !== "");
  const api = useRef({ dangNhap: false, luu: async () => true });
  api.current = { dangNhap, luu: () => (dangNhap ? them() : Promise.resolve(true)) };
  useImperativeHandle(ref, () => ({ dangNhap: () => api.current.dangNhap, luu: () => api.current.luu() }), []);

  const xoa = async (x) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Bỏ cơ chế riêng lớp ${x.lop} (${moTa(x)}, từ ${x.tu_thang}/${x.tu_nam})?`)) return;
    setLoi(""); setTb("");
    try {
      const r = await xoaCoCheLop(x.id);
      setTb(["Đã bỏ cơ chế riêng.", baoTinhLai(r)].filter(Boolean).join(" "));
      setTaiLai((n) => n + 1);
      onDoi?.();
    } catch (e) {
      setLoi(loiApi(e, "Không xoá được."));
    }
  };

  return (
    <div style={{ gridColumn: "1 / -1", border: "1px solid " + color.border, borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
      <div>
        <b style={{ fontSize: 14 }}>Cơ chế riêng theo lớp</b>
        <div style={{ fontSize: 12.5, color: color.muted, marginTop: 2 }}>
          Lớp không có trong danh sách dưới đây tính theo mặc định ({tyLeMacDinh}% hưởng). Đặt % riêng, hoặc tiền cố định
          mỗi ca (không phụ thuộc sĩ số). Áp từ tháng chọn trở đi; đây là số cuối cùng, thay cả học phí / % đã sửa tay ở từng ca.
        </div>
      </div>
      {!d ? <div style={{ color: loi ? color.red : color.muted, fontSize: 13 }}>{loi || "Đang tải…"}</div> : (
        <>
          {d.ds.length ? (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ color: color.muted, textAlign: "left" }}>
                  {["Lớp", "Cơ chế", "Áp từ", ""].map((h) => <th key={h} style={{ padding: "4px 6px", fontWeight: 600 }}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {d.ds.map((x) => (
                  <tr key={x.id} style={{ borderTop: "1px solid " + color.border }}>
                    <td style={{ padding: 6, fontWeight: 600 }}>{x.lop}</td>
                    <td style={{ padding: 6 }}>{moTa(x)}</td>
                    <td style={{ padding: 6 }}>Tháng {x.tu_thang}/{x.tu_nam}</td>
                    <td style={{ padding: 6, textAlign: "right" }}>
                      <button type="button" onClick={() => xoa(x)}
                              style={{ border: 0, background: "none", color: color.red, cursor: "pointer", fontSize: 12.5 }}>Xoá</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <div style={{ fontSize: 13, color: color.muted }}>Chưa có lớp nào đặt cơ chế riêng.</div>}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <select aria-label="Lớp" value={moi.classroom} style={{ ...o, minWidth: 120 }}
                    onChange={(e) => setMoi((p) => ({ ...p, classroom: e.target.value }))}>
              <option value="">— chọn lớp —</option>
              {d.lopChon.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
            <select aria-label="Cách tính" value={moi.kieu} style={o}
                    onChange={(e) => setMoi((p) => ({ ...p, kieu: e.target.value, gia_tri: "" }))}>
              <option value="ty_le">% hưởng riêng</option>
              <option value="co_dinh">Tiền cố định mỗi ca</option>
            </select>
            <input aria-label={moi.kieu === "ty_le" ? "% hưởng" : "Số tiền mỗi ca"} inputMode="numeric"
                   placeholder={moi.kieu === "ty_le" ? "VD: 60" : "VD: 150.000"} style={{ ...o, width: 110, textAlign: "right" }}
                   value={moi.kieu === "co_dinh" && moi.gia_tri ? dinhDangTien(moi.gia_tri) : moi.gia_tri}
                   onChange={(e) => setMoi((p) => ({ ...p, gia_tri: p.kieu === "ty_le"
                     ? e.target.value.replace(/[^\d.]/g, "") : e.target.value.replace(/[^\d]/g, "") }))} />
            <span style={{ fontSize: 13, color: color.muted }}>{moi.kieu === "ty_le" ? "%" : "đ / ca"} · từ tháng</span>
            <input aria-label="Áp từ tháng" type="month" value={moi.thang} style={o}
                   onChange={(e) => setMoi((p) => ({ ...p, thang: e.target.value || thangNay }))} />
            <Button disabled={dang} onClick={them}>{dang ? "Đang lưu…" : "Thêm"}</Button>
          </div>
          {loi ? <div style={{ color: color.red, fontSize: 13 }}>{loi}</div> : null}
          {tb ? <div style={{ color: color.green, fontSize: 13 }}>{tb}</div> : null}
        </>
      )}
    </div>
  );
});

export default CoCheLopRieng;
