import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import apiClient from "../../services/apiClient";
import { Button } from "./v3/ui";
import { color } from "./v3/theme";

/**
 * Lương dạy theo từng ca (19/10/2026): mỗi ca = sĩ số × đơn giá/lượt của lớp × % hưởng. Kế toán sửa
 * sĩ số, bỏ / bật tính ca, thêm ca thiếu — hệ thống tự tính tổng, không gõ tay tổng lương dạy.
 * Máy chủ: payroll/ca_day_luong.py.
 */
const tien = (v) => Math.round(Number(v || 0)).toLocaleString("vi-VN");
const ngayVN = (iso) => (iso ? iso.split("-").reverse().slice(0, 2).join("/") : "");
const o = { padding: "5px 6px", borderRadius: 6, border: "1px solid " + color.borderStrong, fontSize: 13 };

// ref: { coDoi(), luu() } — khung "Sửa lương" (SuaLuongChot) gọi khi bấm nút Lưu ở chân khung, để sửa ca
// không bị bỏ qua (06/11/2026: QLCS sửa ca rồi bấm "Lưu" chân khung -> phần ca mất, không báo gì).
const BangCaDayLuong = forwardRef(function BangCaDayLuong({ teacherId, thang, nam, lyDo, phanHoi, onDaLuu }, ref) {
  const [d, setD] = useState(null);
  const [sua, setSua] = useState({});   // session -> {si_so?, tinh?}
  const [them, setThem] = useState([]); // [{classroom, ngay, gio, si_so}]
  const [loi, setLoi] = useState("");
  const [dang, setDang] = useState(false);
  const [taiLai, setTaiLai] = useState(0);
  const api = useRef({ coDoi: false, luu: async () => null });
  useImperativeHandle(ref, () => ({ coDoi: () => api.current.coDoi, luu: () => api.current.luu() }), []);

  useEffect(() => {
    let con = true;
    apiClient.get("/payroll/luong-chot/ca-day/", { params: { month: thang, year: nam, teacher: teacherId }, timeout: 60000 })
      .then(({ data }) => { if (con) { setD(data); setSua({}); setThem([]); } })
      .catch((e) => con && setLoi(e?.response?.data?.detail || "Không tải được ca dạy."));
    return () => { con = false; };
  }, [teacherId, thang, nam, taiLai]);

  if (!d) return loi ? <div style={{ color: color.red, fontSize: 13 }}>{loi}</div> : <div style={{ color: color.muted }}>Đang tải ca dạy…</div>;

  const tienCa = (donGia, siSo, tinh, tl) => (!tinh ? 0 : d.nuoc_ngoai ? d.gia_ca : (donGia * siSo * tl) / 100);
  // Ô trống ở học phí / % = quay về mặc định (lớp / nhân sự).
  const giaTri = (s, k, cu, macDinh) => (s[k] === undefined ? cu : s[k] === null || s[k] === "" ? macDinh : Number(s[k]));
  // GV nước ngoài: hai ca cùng giờ chỉ trả 1 ca — tính y như máy chủ (ca đầu của khung giờ), để tổng
  // trên màn khớp số sẽ lưu (20/10/2026: màn hiện 14.175.000 nhưng lưu ra 13.650.000).
  const khungDaTra = new Set();
  const lopTheoKhung = {};
  d.ca.forEach((c) => { (lopTheoKhung[`${c.ngay} ${c.gio}`] ||= []).push(c); });
  const dong = d.ca.map((c) => {
    const s = sua[c.session] || {};
    const siSo = s.si_so ?? c.si_so;
    const tinh = s.tinh ?? c.tinh;
    // Cơ chế riêng của lớp là số CUỐI CÙNG (09/12/2026): "cố định" = tiền/ca, bỏ qua học phí / % sửa tay;
    // "% lớp" thay % (học phí sửa tay vẫn dùng) — tính y như payroll/co_che_lop.py::tien_ca.
    const coChe = c.co_che;
    const tlMacDinh = coChe?.kieu === "ty_le" ? coChe.gia_tri : c.ty_le_mac_dinh;
    const gia = giaTri(s, "don_gia", c.don_gia, c.don_gia_mac_dinh);
    const tl = coChe?.kieu === "ty_le" ? coChe.gia_tri : giaTri(s, "ty_le", c.ty_le, tlMacDinh);
    const coDinh = coChe?.kieu === "co_dinh";
    const tayBiBo = coDinh ? (c.gia_rieng || c.ty_le_rieng) : coChe?.kieu === "ty_le" && c.ty_le_rieng;
    const khung = `${c.ngay} ${c.gio}`;
    const trungDaTra = d.nuoc_ngoai && tinh && khungDaTra.has(khung);
    if (d.nuoc_ngoai && tinh) khungDaTra.add(khung);
    const trungGio = (lopTheoKhung[khung] || []).filter((x) => x.session !== c.session).map((x) => x.lop);
    // Học phí được khấu trừ (10/12/2026): em giảm X% chỉ tính (100 − X)% lượt. Kế toán gõ lại sĩ số thì
    // số kế toán là số cuối (máy chủ cũng vậy: nguồn "ke_toan_sua" không trừ).
    const coGiam = s.si_so == null && c.so_hs_giam > 0;
    const siSoTinh = coGiam ? c.si_so_quy_doi : Number(siSo) || 0;
    const tienLop = coDinh ? (tinh ? coChe.gia_tri : 0) : tienCa(gia, siSoTinh, tinh, tl);
    return { ...c, siSo, coGiam, siSoTinh, tinhMoi: tinh, gia, tl, tlMacDinh, coDinh, tayBiBo, trungDaTra, trungGio,
             tienMoi: trungDaTra ? 0 : tienLop, doi: Object.keys(s).length > 0 };
  });
  const giaLop = Object.fromEntries(d.ca.map((c) => [c.classroom, c.don_gia_mac_dinh]));
  const coCheLop = d.co_che_lop || {};
  const tienThem = (x) => {
    const cc = coCheLop[x.classroom];
    if (cc?.kieu === "co_dinh") return cc.gia_tri;
    const tl = cc?.kieu === "ty_le" ? cc.gia_tri : (x.ty_le !== "" ? Number(x.ty_le) : d.ty_le);
    return tienCa(x.don_gia !== "" ? Number(x.don_gia) : (giaLop[x.classroom] ?? 0), Number(x.si_so) || 0, true, tl);
  };
  const tongMoi = dong.reduce((t, c) => t + c.tienMoi, 0) + them.reduce((t, x) => t + tienThem(x), 0);
  const coDoi = dong.some((c) => c.doi) || them.length > 0;
  const datSua = (id, k, v) => setSua((x) => ({ ...x, [id]: { ...(x[id] || {}), [k]: v } }));

  // -> dữ liệu máy chủ trả (lương dạy, số ca mới) khi lưu được; null khi chưa lưu (lỗi / người dùng huỷ).
  const luu = async () => {
    setLoi("");
    if (!lyDo.trim()) { setLoi("Ghi lý do sửa ở ô bên dưới trước khi lưu."); return null; }
    if (them.some((x) => !x.classroom || !x.ngay || x.si_so === "")) { setLoi("Ca bổ sung cần đủ lớp, ngày, sĩ số."); return null; }
    setDang(true);
    try {
      const body = {
        month: thang, year: nam, teacher: teacherId, ly_do: lyDo.trim(), phan_hoi: phanHoi.trim(),
        sua: Object.entries(sua).map(([session, v]) => ({
          session: Number(session), ...v,
          ...("don_gia" in v ? { don_gia: v.don_gia === "" ? null : v.don_gia } : {}),
          ...("ty_le" in v ? { ty_le: v.ty_le === "" ? null : v.ty_le } : {}),
        })),
        them: them.map((x) => ({ ...x, don_gia: x.don_gia === "" ? null : x.don_gia, ty_le: x.ty_le === "" ? null : x.ty_le })),
      };
      // Ca bổ sung trùng ca đang ghi cho người KHÁC (20/10/2026) -> hỏi chuyển ca, không tạo ca trùng.
      const tenLop = Object.fromEntries(d.lop_chon.map((l) => [l.id, l.name]));
      for (let lan = 0; lan <= body.them.length; lan += 1) {
        try {
          const { data } = await apiClient.post("/payroll/luong-chot/ca-day/", body);
          setTaiLai((v) => v + 1);
          onDaLuu?.(data);
          return data;
        } catch (e) {
          const cc = e?.response?.status === 409 ? e.response.data?.can_chuyen : null;
          if (!cc) throw e;
          const ok = window.confirm(`Lớp ${cc.lop} ngày ${ngayVN(cc.ngay)} ${cc.gio} đang ghi cho ${cc.gv}.\n`
            + "Chuyển ca này sang người đang sửa? Lương dạy của người kia được tính lại và họ nhận thông báo.");
          if (!ok) { setLoi(`Chưa lưu: ca ${ngayVN(cc.ngay)} lớp ${cc.lop} đang là của ${cc.gv}.`); return null; }
          body.them = body.them.map((x) => (x.ngay === cc.ngay && tenLop[x.classroom] === cc.lop ? { ...x, chuyen: true } : x));
        }
      }
    } catch (e) {
      const x = e?.response?.data || {};
      setLoi(x.ly_do || x.detail || x.them || Object.values(x).flat()[0] || "Không lưu được.");
    } finally {
      setDang(false);
    }
    return null;
  };
  api.current = { coDoi, luu };

  return (
    <div style={{ border: "1px solid " + color.border, borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
        <b style={{ fontSize: 14 }}>Lương dạy theo từng ca</b>
        <span style={{ fontSize: 12, color: color.muted }}>
          {d.nuoc_ngoai ? `GV nước ngoài: ${tien(d.gia_ca)} đ / ca` : `Mỗi ca = sĩ số × học phí/lượt × % hưởng (mặc định ${d.ty_le}% của nhân sự này${Object.keys(d.co_che_lop || {}).length ? "; lớp có cơ chế riêng ghi dưới tên lớp" : ""})`}
        </span>
      </div>
      <div style={{ fontSize: 12.5, background: "#FFF6EF", borderRadius: 8, padding: "7px 10px" }}>
        Lưu ý: chỉ sửa ca có số sai. Học phí mặc định theo lớp, % hưởng mặc định theo nhân sự — sửa ở đây chỉ áp cho đúng ca đó;
        xoá trống ô để quay về mặc định. Bỏ tick = không tính lương ca đó.
      </div>
      <div style={{ overflowX: "auto", maxHeight: 320 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5, minWidth: 620 }}>
          <thead>
            <tr style={{ background: color.subtle, color: color.muted, position: "sticky", top: 0 }}>
              {["Tính", "Ngày", "Lớp", "Sĩ số", "Học phí/lượt", "% hưởng", "Thành tiền"].map((h) => (
                <th key={h} style={{ textAlign: "left", padding: "6px", fontWeight: 600 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dong.map((c) => (
              <tr key={c.session} style={{ borderTop: "1px solid " + color.border, background: c.doi ? "#FFF6EF" : undefined,
                                           opacity: c.tinhMoi ? 1 : 0.55 }}>
                <td style={{ padding: 6 }}>
                  <input type="checkbox" checked={c.tinhMoi} onChange={(e) => datSua(c.session, "tinh", e.target.checked)}
                         title={c.tinh ? "" : `Chưa tính lương (báo cáo: ${c.bao_cao || "chưa có"})`} />
                </td>
                <td style={{ padding: 6 }}>{ngayVN(c.ngay)} {c.gio}</td>
                <td style={{ padding: 6 }}>
                  {c.lop}{c.bo_sung ? <span style={{ color: color.orange }}> · bổ sung</span> : null}
                  {c.co_che ? (
                    <div style={{ fontSize: 11.5, color: color.orange }}
                         title="Cơ chế riêng của lớp (đặt ở ⚙ Cấu hình lương) là số cuối cùng — muốn đổi thì sửa ở đó.">
                      Cơ chế lớp: {c.co_che.kieu === "ty_le" ? `${c.co_che.gia_tri}%` : `${tien(c.co_che.gia_tri)} đ/ca`}
                      {c.tayBiBo ? " (bỏ qua số sửa tay ở ca)" : ""}
                    </div>
                  ) : null}
                  {c.trungGio.length ? (
                    <div style={{ fontSize: 11.5, color: color.red }}
                         title="Một người không dạy hai lớp cùng lúc — kiểm lại ca nào thật sự dạy.">
                      ⚠ Trùng giờ với {c.trungGio.join(", ")}{c.trungDaTra ? " — đã tính 1 ca ở lớp kia" : ""}
                    </div>
                  ) : null}
                </td>
                <td style={{ padding: 6 }}>
                  <input value={c.siSo} style={{ ...o, width: 52, textAlign: "right" }} title={`Nguồn: ${c.nguon_nhan}`}
                         onChange={(e) => datSua(c.session, "si_so", e.target.value.replace(/[^0-9]/g, ""))} />
                  {c.coGiam && !c.coDinh && !d.nuoc_ngoai ? (
                    <div style={{ fontSize: 11.5, color: color.muted }}
                         title="Học sinh được giảm học phí / học bổng X% chỉ tính (100 − X)% lượt khi nhân lương dạy.">
                      tính {String(c.siSoTinh).replace(".", ",")} ({c.so_hs_giam} em giảm HP)
                    </div>
                  ) : null}
                </td>
                <td style={{ padding: 6 }}>
                  <input value={c.coDinh ? "" : sua[c.session]?.don_gia ?? (c.gia_rieng ? String(c.don_gia) : "")}
                         placeholder={c.coDinh ? "—" : tien(c.don_gia_mac_dinh)}
                         title={c.coDinh ? "Lớp tính tiền cố định mỗi ca — không dùng học phí" : `Mặc định: ${tien(c.don_gia_mac_dinh)} (${c.gia_nhan})`}
                         disabled={d.nuoc_ngoai || c.coDinh}
                         style={{ ...o, width: 84, textAlign: "right", borderColor: !c.coDinh && (c.gia_rieng || sua[c.session]?.don_gia) ? color.orange : color.borderStrong }}
                         onChange={(e) => datSua(c.session, "don_gia", e.target.value.replace(/[^0-9]/g, ""))} />
                </td>
                <td style={{ padding: 6 }}>
                  <input value={c.co_che ? "" : sua[c.session]?.ty_le ?? (c.ty_le_rieng ? String(c.ty_le) : "")}
                         placeholder={c.coDinh ? "—" : `${c.tlMacDinh}`}
                         title={c.co_che ? "Lớp có cơ chế riêng — sửa ở ⚙ Cấu hình lương" : `Mặc định của nhân sự: ${c.ty_le_mac_dinh}%`}
                         disabled={d.nuoc_ngoai || Boolean(c.co_che)}
                         style={{ ...o, width: 52, textAlign: "right", borderColor: !c.co_che && (c.ty_le_rieng || sua[c.session]?.ty_le) ? color.orange : color.borderStrong }}
                         onChange={(e) => datSua(c.session, "ty_le", e.target.value.replace(/[^0-9.]/g, ""))} />
                </td>
                <td style={{ padding: 6, textAlign: "right", fontWeight: c.doi ? 700 : 400 }}>{tien(c.tienMoi)}</td>
              </tr>
            ))}
            {them.map((x, i) => (
              <tr key={`m${i}`} style={{ borderTop: "1px solid " + color.border, background: "#EEF8F0" }}>
                <td style={{ padding: 6 }}>
                  <button type="button" onClick={() => setThem((t) => t.filter((_, j) => j !== i))}
                          style={{ border: 0, background: "none", color: color.red, cursor: "pointer" }}>✕</button>
                </td>
                <td style={{ padding: 6 }}>
                  <input type="date" value={x.ngay} style={{ ...o, width: 128 }}
                         onChange={(e) => setThem((t) => t.map((y, j) => (j === i ? { ...y, ngay: e.target.value } : y)))} />
                  <input value={x.gio} style={{ ...o, width: 52, marginLeft: 4 }}
                         onChange={(e) => setThem((t) => t.map((y, j) => (j === i ? { ...y, gio: e.target.value } : y)))} />
                </td>
                <td style={{ padding: 6 }}>
                  <select value={x.classroom} style={{ ...o, maxWidth: 150 }}
                          onChange={(e) => setThem((t) => t.map((y, j) => (j === i ? { ...y, classroom: Number(e.target.value) || "" } : y)))}>
                    <option value="">— chọn lớp —</option>
                    {d.lop_chon.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                </td>
                <td style={{ padding: 6 }}>
                  <input value={x.si_so} style={{ ...o, width: 52, textAlign: "right" }}
                         onChange={(e) => setThem((t) => t.map((y, j) => (j === i ? { ...y, si_so: e.target.value.replace(/[^0-9]/g, "") } : y)))} />
                </td>
                <td style={{ padding: 6 }}>
                  <input value={x.don_gia} placeholder={x.classroom && giaLop[x.classroom] != null ? tien(giaLop[x.classroom]) : "theo lớp"}
                         style={{ ...o, width: 84, textAlign: "right" }}
                         onChange={(e) => setThem((t) => t.map((y, j) => (j === i ? { ...y, don_gia: e.target.value.replace(/[^0-9]/g, "") } : y)))} />
                </td>
                <td style={{ padding: 6 }}>
                  <input value={x.ty_le} placeholder={coCheLop[x.classroom]?.kieu === "ty_le" ? `${coCheLop[x.classroom].gia_tri}` : coCheLop[x.classroom] ? "—" : `${d.ty_le}`} style={{ ...o, width: 52, textAlign: "right" }}
                         onChange={(e) => setThem((t) => t.map((y, j) => (j === i ? { ...y, ty_le: e.target.value.replace(/[^0-9.]/g, "") } : y)))} />
                </td>
                <td style={{ padding: 6, color: color.muted, fontSize: 12 }}>tính khi lưu</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" onClick={() => setThem((t) => [...t, { classroom: "", ngay: `${nam}-${String(thang).padStart(2, "0")}-01`, gio: "18:00", si_so: "", don_gia: "", ty_le: "" }])}
                style={{ border: "1px dashed " + color.borderStrong, background: "#fff", borderRadius: 8, padding: "5px 10px", cursor: "pointer", fontSize: 12.5 }}>
          + Thêm ca thiếu
        </button>
        <span style={{ fontSize: 13 }}>
          Tổng lương dạy: <b style={{ color: color.orange }}>{tien(tongMoi)} đ</b>
          {coDoi ? <span style={{ color: color.muted }}> (trước {tien(d.tong)} đ)</span> : null}
          {d.chot ? <span style={{ color: color.muted }}> · đang chốt {tien(d.chot.luong_day)} đ</span> : null}
        </span>
        <Button style={{ marginLeft: "auto" }} onClick={luu} disabled={dang || !coDoi}>
          {dang ? "Đang tính…" : "Lưu ca & tính lại lương dạy"}
        </Button>
      </div>
      {loi ? <div style={{ color: color.red, fontSize: 13 }}>{loi}</div> : null}
    </div>
  );
});

export default BangCaDayLuong;
