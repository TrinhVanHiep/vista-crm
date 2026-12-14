import { useEffect, useMemo, useRef, useState } from "react";
import { dinhDangTien, ghiNhanThuTien, loiApi, xemLanThuHocPhiLop } from "../../services/financeService";
import { color, radius } from "./v3/theme";
import { Button, Modal, NoteStrip, Pill } from "./v3/ui";

/**
 * Ghi thu HÀNG LOẠT từ file học phí theo lớp (14/12/2026).
 *
 * Chủ TT: file kỳ 12 có 408 lần “đã đóng”, ghi tay từng lần quá lâu -> cho ghi hàng loạt nhưng “vẫn đảm bảo có kèm
 * ảnh và rõ từng lần”, và chốt MỖI LẦN THU MỘT ẢNH RIÊNG (không dùng chung ảnh).
 *
 * Máy chủ chỉ đọc file ra danh sách lần thu (không ghi gì). Mỗi dòng ở đây gọi đúng đường “Ghi nhận thu” như ghi tay
 * nên luật ảnh bắt buộc, kỳ khoá sổ, quyền… giữ nguyên; dòng nào chưa có ảnh thì không ghi được.
 */
const HINH_THUC = [["cash", "Tiền mặt"], ["transfer", "Chuyển khoản"]];
const dauAnh = (f) => `${f.name}|${f.size}|${f.lastModified}`;
const boDau = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();

export default function GhiThuHangLoat({ tep, thang, nam, onDong, onXong }) {
  const [dl, setDl] = useState(null);
  const [loi, setLoi] = useState("");
  const [sua, setSua] = useState({});        // key -> { anh, paid_at, method }
  const [kq, setKq] = useState({});          // key -> { tt: "dang" | "xong" | "loi", msg }
  const [lop, setLop] = useState("");
  const [dangGhi, setDangGhi] = useState(false);
  const [baoAnh, setBaoAnh] = useState("");
  const oNhieuAnh = useRef(null);
  const daGhiMoi = useRef(0);

  useEffect(() => {
    let con = true;
    xemLanThuHocPhiLop(tep, { month: thang, year: nam })
      .then((d) => { if (con) setDl(d); })
      .catch((e) => { if (con) setLoi(loiApi(e, "Không đọc được file.")); });
    return () => { con = false; };
  }, [tep, thang, nam]);

  const dong = useMemo(() => (dl?.rows || []).map((r) => {
    const s = sua[r.key] || {};
    const k = kq[r.key];
    return {
      ...r, anh: s.anh || null, paid_at: s.paid_at || r.paid_at, method: s.method || r.method,
      status: k?.tt === "xong" ? "da_ghi" : r.status, dang: k?.tt === "dang",
      message: k?.msg || r.message,
      loiGhi: k?.tt === "loi",
    };
  }), [dl, sua, kq]);
  const cacLop = useMemo(() => [...new Set(dong.map((r) => r.sheet))], [dong]);
  const hien = lop ? dong.filter((r) => r.sheet === lop) : dong;
  const choGhi = dong.filter((r) => r.status === "cho_ghi");
  const sanSang = choGhi.filter((r) => r.anh);

  const doi = (key, them) => setSua((c) => ({ ...c, [key]: { ...(c[key] || {}), ...them } }));

  // Mỗi lần thu một ảnh riêng: cùng một file ảnh không gắn được cho hai dòng.
  const ganAnh = (key, f) => {
    if (!f) return;
    const trung = Object.entries(sua).find(([k, v]) => k !== key && v.anh && dauAnh(v.anh) === dauAnh(f));
    if (trung) {
      setBaoAnh(`Ảnh “${f.name}” đã gắn cho một lần thu khác — mỗi lần thu phải có một ảnh riêng.`);
      return;
    }
    setBaoAnh("");
    doi(key, { anh: f });
  };

  // Chọn nhiều ảnh một lúc: tên file bắt đầu bằng MÃ HỌC SINH (vd. VIS-503-001.jpg; lần 2 thì VIS-503-001_2.jpg).
  const ganNhieu = (files) => {
    const ds = [...(files || [])];
    let khop = 0;
    const khongKhop = [];
    const them = {};
    const daDung = new Set(Object.values(sua).filter((v) => v.anh).map((v) => dauAnh(v.anh)));
    ds.forEach((f) => {
      const ten = boDau(f.name.replace(/\.[^.]+$/, ""));
      const m = ten.match(/^(.*?)(?:[ _-]+(?:L|LAN)?\s*([12]))?$/);
      const ungVien = (ma, lan) => choGhi.filter((r) => r.student_code && boDau(r.student_code) === ma
        && r.lan === lan && !r.anh && !them[r.key]);
      let cv = ungVien(ten, 1);
      if (!cv.length && m && m[2]) cv = ungVien(m[1], Number(m[2]));
      if (cv.length === 1 && !daDung.has(dauAnh(f))) {
        them[cv[0].key] = f; daDung.add(dauAnh(f)); khop += 1;
      } else khongKhop.push(f.name);
    });
    setSua((c) => {
      const moi = { ...c };
      Object.entries(them).forEach(([k, f]) => { moi[k] = { ...(moi[k] || {}), anh: f }; });
      return moi;
    });
    setBaoAnh(`Đã gắn ${khop}/${ds.length} ảnh theo mã học sinh.`
      + (khongKhop.length ? ` Không khớp: ${khongKhop.slice(0, 6).join(", ")}${khongKhop.length > 6 ? "…" : ""}` : ""));
    if (oNhieuAnh.current) oNhieuAnh.current.value = "";
  };

  const ghiTatCa = async () => {
    setDangGhi(true);
    for (const r of sanSang) {
      setKq((c) => ({ ...c, [r.key]: { tt: "dang" } }));
      try {
        await ghiNhanThuTien({
          student: r.student, amount: r.amount, paid_at: r.paid_at, method: r.method,
          account: dl.accounts?.[r.method === "transfer" ? "bank" : "cash"] || r.account,
          reference: r.reference, allocations: r.allocations, chung_tu: r.anh,
        });
        daGhiMoi.current += 1;
        setKq((c) => ({ ...c, [r.key]: { tt: "xong", msg: "Đã ghi." } }));
      } catch (e) {
        setKq((c) => ({ ...c, [r.key]: { tt: "loi", msg: loiApi(e, "Không ghi được lần thu này.") } }));
      }
    }
    setDangGhi(false);
  };

  // Bấm ra ngoài hộp cũng là đóng: còn ảnh đã gắn mà chưa ghi thì hỏi lại, kẻo mất công gắn.
  const [hoiDong, setHoiDong] = useState(false);
  const dong_ = (chac) => {
    if (dangGhi) return;
    if (sanSang.length && chac !== true) { setHoiDong(true); return; }
    if (daGhiMoi.current) onXong?.(`Đã ghi ${daGhiMoi.current} lần thu kèm ảnh.`);
    onDong();
  };

  const o = { padding: "7px 8px", borderBottom: "1px solid " + color.border, fontSize: 12.5, verticalAlign: "middle" };
  const dau = { ...o, fontSize: 11.5, fontWeight: 700, color: color.muted, textAlign: "left", background: "#FAFBFC", position: "sticky", top: 0 };

  return (
    <Modal
      title={`Ghi tiền đã thu trong file — kỳ ${String(thang).padStart(2, "0")}/${nam}`}
      sub="Mỗi lần thu là một phiếu thu riêng và phải có một ảnh minh chứng riêng. Dòng chưa có ảnh thì chưa ghi."
      width={1080}
      onClose={() => dong_()}
      footer={(
        <>
          {hoiDong ? (
            <span style={{ marginRight: "auto", fontSize: 12.5, color: color.red, display: "inline-flex", alignItems: "center", gap: 8 }}>
              Còn {sanSang.length} lần đã gắn ảnh nhưng chưa ghi — đóng là mất ảnh đã gắn.
              <Button variant="ghost" onClick={() => dong_(true)}>Vẫn đóng</Button>
              <Button variant="ghost" onClick={() => setHoiDong(false)}>Ở lại</Button>
            </span>
          ) : null}
          <Button variant="ghost" onClick={() => dong_()}>Đóng</Button>
          <Button onClick={ghiTatCa} disabled={dangGhi || !sanSang.length}>
            {dangGhi ? "Đang ghi…" : `Ghi ${sanSang.length} lần thu đã gắn ảnh`}
          </Button>
        </>
      )}
    >
      {loi ? <div style={{ background: color.redSoft, color: color.red, borderRadius: radius.md, padding: "12px 14px", fontSize: 13 }}>{loi}</div> : null}
      {!dl && !loi ? <div style={{ fontSize: 13, color: color.muted }}>Đang đọc file…</div> : null}
      {dl ? (
        <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
            <Pill tone="amber">{choGhi.length} lần chờ ghi · {dinhDangTien(choGhi.reduce((t, r) => t + r.amount, 0))} đ</Pill>
            <Pill tone="green">{dong.filter((r) => r.status === "da_ghi").length} lần đã ghi</Pill>
            {dong.some((r) => r.status === "loi") ? <Pill tone="red">{dong.filter((r) => r.status === "loi").length} lần chưa ghi được</Pill> : null}
            <Pill tone="grey">{sanSang.length} lần đã gắn ảnh</Pill>
            <select value={lop} onChange={(e) => setLop(e.target.value)}
                    style={{ marginLeft: "auto", padding: "6px 8px", borderRadius: 8, border: "1px solid " + color.border, fontSize: 13 }}>
              <option value="">Tất cả lớp ({cacLop.length})</option>
              {cacLop.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
            <Button variant="ghost" onClick={() => oNhieuAnh.current?.click()}>Chọn nhiều ảnh theo mã HS</Button>
            <input ref={oNhieuAnh} type="file" accept="image/*,.pdf" multiple hidden onChange={(e) => ganNhieu(e.target.files)} />
          </div>
          {baoAnh ? <div style={{ fontSize: 12.5, color: color.amber, marginBottom: 8 }}>{baoAnh}</div> : null}
          <div style={{ maxHeight: "56vh", overflow: "auto", border: "1px solid " + color.border, borderRadius: radius.md }}>
            <table style={{ width: "100%", minWidth: 940, borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th style={dau}>Lớp</th><th style={dau}>Học viên</th><th style={dau}>Lần</th>
                  <th style={{ ...dau, textAlign: "right" }}>Số tiền</th><th style={dau}>Ngày thu</th>
                  <th style={dau}>Hình thức</th><th style={dau}>Ảnh minh chứng</th><th style={dau}>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {hien.map((r) => {
                  const khoa = r.status !== "cho_ghi" || r.dang || dangGhi;
                  return (
                    <tr key={r.key} style={{ background: r.status === "da_ghi" ? "#F6FBF8" : r.status === "loi" ? "#FEF8F8" : "#fff" }}>
                      <td style={o}>{r.sheet}</td>
                      <td style={o}>
                        <b style={{ whiteSpace: "nowrap" }}>{r.student_name}</b>
                        <div style={{ fontSize: 11, color: color.muted }}>{r.student_code || "—"}{r.chu_ngay ? ` · file ghi: ${r.chu_ngay}` : ""}</div>
                      </td>
                      <td style={o}>{r.lan}</td>
                      <td style={{ ...o, textAlign: "right", fontWeight: 700 }}>{dinhDangTien(r.amount)}</td>
                      <td style={o}>
                        <input type="date" value={r.paid_at} disabled={khoa} onChange={(e) => doi(r.key, { paid_at: e.target.value })}
                               style={{ fontSize: 12.5, padding: "4px 6px", borderRadius: 6, border: "1px solid " + (r.co_ngay ? color.border : color.amber) }} />
                      </td>
                      <td style={o}>
                        <select value={r.method} disabled={khoa} onChange={(e) => doi(r.key, { method: e.target.value })}
                                style={{ fontSize: 12.5, padding: "4px 6px", borderRadius: 6, border: "1px solid " + color.border }}>
                          {HINH_THUC.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                        </select>
                      </td>
                      <td style={o}>
                        {r.status === "cho_ghi" ? (
                          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: khoa ? "default" : "pointer", color: r.anh ? color.green : color.orange, fontWeight: 600 }}>
                            <input type="file" accept="image/*,.pdf" hidden disabled={khoa}
                                   onChange={(e) => { ganAnh(r.key, e.target.files?.[0]); e.target.value = ""; }} />
                            {r.anh ? `✓ ${r.anh.name.length > 22 ? r.anh.name.slice(0, 20) + "…" : r.anh.name}` : "+ Gắn ảnh"}
                          </label>
                        ) : <span style={{ color: color.faint }}>—</span>}
                      </td>
                      <td style={{ ...o, maxWidth: 260 }}>
                        {r.dang ? <Pill tone="amber">Đang ghi…</Pill>
                          : r.status === "da_ghi" ? <Pill tone="green">Đã ghi</Pill>
                          : r.status === "loi" || r.loiGhi ? <Pill tone="red">Chưa ghi được</Pill>
                          : <Pill tone="grey">{r.anh ? "Sẵn sàng" : "Chờ ảnh"}</Pill>}
                        {r.message && r.message !== "Đã ghi." ? <div style={{ fontSize: 11, color: r.status === "loi" || r.loiGhi ? color.red : color.muted, marginTop: 3, lineHeight: 1.35 }}>{r.message}</div> : null}
                      </td>
                    </tr>
                  );
                })}
                {!hien.length ? <tr><td style={{ ...o, textAlign: "center", color: color.muted }} colSpan={8}>File không có lần “đã đóng” nào.</td></tr> : null}
              </tbody>
            </table>
          </div>
          <div style={{ marginTop: 12 }}>
            <NoteStrip>
              Làm dở cũng không sao: lần nào đã ghi thì lần sau tải lại đúng file này sẽ hiện “Đã ghi”, không ghi hai lần.
              Ô ngày viền vàng là ô hệ thống không đọc được ngày trong file — sửa lại cho đúng ngày thu.
              Chọn nhiều ảnh một lúc: đặt tên ảnh bằng mã học sinh (ví dụ VIS-503-001.jpg; lần 2 thì VIS-503-001_2.jpg).
            </NoteStrip>
          </div>
        </>
      ) : null}
    </Modal>
  );
}
