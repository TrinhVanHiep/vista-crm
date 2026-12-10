import { useEffect, useState } from "react";
import { ghiHoanPhi, layDanhSachQuy, layHoanPhi, loiApi, soDayDu } from "../../services/financeService";
import { color, radius } from "./v3/theme";
import { Button, Drawer, Field, Input, NoteStrip } from "./v3/ui";

/**
 * Học sinh NGHỈ GIỮA CHỪNG (chủ trung tâm chốt 10/12/2026): hiện học phí thực đóng và số trả lại.
 *   Trả lại = đã đóng − số buổi đã học × học phí mỗi buổi (không có khoản nào không hoàn).
 * Số buổi đã học và học phí mỗi buổi máy chủ GỢI Ý từ điểm danh / lộ trình lớp, kế toán sửa được —
 * công thức dưới đây phải khớp giasu_online/finances/hoan_phi.py::_tinh.
 */

const NGUON_GIA = {
  lo_trinh: "học phí ÷ tổng số buổi lộ trình của lớp",
  con_lai: "học phí ÷ số buổi còn lại ghi trong khoản",
  chua_khai: "lớp chưa khai tổng số buổi — nhập tay",
};
const oChon = {
  width: "100%", background: "#fff", border: "1px solid " + color.borderStrong,
  borderRadius: radius.md, padding: "11px 12px", fontSize: 13.5, cursor: "pointer",
};
const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

function Dong({ nhan, so, dam, mau }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "6px 0", fontSize: 13.5,
                  fontWeight: dam ? 800 : 500, color: mau || color.ink }}>
      <span>{nhan}</span><span style={{ fontVariantNumeric: "tabular-nums" }}>{so}</span>
    </div>
  );
}

export default function NganKeoHoanPhi({ hocVien, khoanMo, coTheGhi, onDong, onXong }) {
  const [d, setD] = useState(null);
  const [chon, setChon] = useState(null);
  const [buoi, setBuoi] = useState("");
  const [gia, setGia] = useState("");
  const [quy, setQuy] = useState([]);
  const [taiKhoan, setTaiKhoan] = useState("");
  const [ngay, setNgay] = useState(homNay());
  const [lyDo, setLyDo] = useState("");
  const [chungTu, setChungTu] = useState(null);
  const [loi, setLoi] = useState("");
  const [dangLuu, setDangLuu] = useState(false);

  useEffect(() => {
    if (!hocVien) return;
    setD(null); setLoi(""); setLyDo(""); setChungTu(null); setNgay(homNay());
    layHoanPhi(hocVien).then((kq) => {
      setD(kq);
      const k = kq.khoan.find((x) => x.receivable === khoanMo) || kq.khoan[kq.khoan.length - 1];
      setChon(k?.receivable ?? null);
    }).catch((e) => setLoi(loiApi(e, "Không tải được học phí của học sinh.")));
    layDanhSachQuy().then((ds) => { setQuy(ds); setTaiKhoan((t) => t || String(ds[0]?.id || "")); }).catch(() => {});
  }, [hocVien, khoanMo]);

  const k = d?.khoan.find((x) => x.receivable === chon);
  useEffect(() => {
    if (!k) return;
    setBuoi(String(k.buoi_da_hoc ?? 0));
    setGia(k.gia_buoi != null ? String(Math.round(Number(k.gia_buoi))) : "");
  }, [k?.receivable]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!hocVien) return null;

  // Tính y như máy chủ (finances/hoan_phi.py::_tinh).
  const phaiDong = Number(k?.phai_dong || 0);
  const daDong = Number(k?.da_dong || 0);
  const daHoan = Number(k?.da_hoan || 0);
  const coGia = Number(gia) > 0;
  const daDung = coGia ? Math.min(phaiDong, Math.round((Number(buoi) || 0) * Number(gia))) : null;
  const hoanLai = coGia ? Math.max(0, daDong - daHoan - daDung) : null;
  const conThieu = coGia ? Math.max(0, daDung - daDong) : null;
  const xoaNo = coGia ? Math.max(0, phaiDong - Math.max(daDong, daDung)) : null;
  const coViec = coGia && (hoanLai > 0 || xoaNo > 0);

  const luu = async () => {
    setLoi("");
    if (!coGia) { setLoi("Chưa có học phí mỗi buổi."); return; }
    if (hoanLai > 0 && !taiKhoan) { setLoi("Chưa chọn quỹ / tài khoản chi tiền hoàn."); return; }
    setDangLuu(true);
    try {
      const kq = await ghiHoanPhi({
        receivable: k.receivable, so_buoi: Number(buoi) || 0, gia_buoi: Number(gia), ngay, ly_do: lyDo.trim(),
        ...(hoanLai > 0 ? { account: taiKhoan, chung_tu: chungTu || undefined } : {}),
      });
      onXong?.(`Đã ghi nhận nghỉ giữa chừng: trả lại ${soDayDu(kq.hoan_lai)} đ`
        + (Number(kq.xoa_no) ? `, bỏ ${soDayDu(kq.xoa_no)} đ chưa học khỏi công nợ${kq.cho_duyet ? " (chờ duyệt)" : ""}` : "") + ".");
      onDong?.();
    } catch (e) {
      setLoi(loiApi(e, "Không ghi được hoàn phí."));
    } finally {
      setDangLuu(false);
    }
  };

  const o = { textAlign: "right" };
  return (
    <Drawer
      title="Nghỉ giữa chừng — học phí thực đóng và trả lại"
      sub={d ? `${d.ho_ten}${d.ma ? ` · ${d.ma}` : ""}${d.lop ? ` · lớp ${d.lop}` : ""}${d.trang_thai === "withdrawn" ? " · đã nghỉ" : ""}` : "Đang tải…"}
      onClose={onDong}
      footer={(
        <>
          <Button variant="ghost" onClick={onDong}>Đóng</Button>
          {coTheGhi && k && !k.da_xu_ly ? (
            <Button onClick={luu} disabled={dangLuu || !coViec}>{dangLuu ? "Đang ghi..." : "Ghi nhận"}</Button>
          ) : null}
        </>
      )}
    >
      {loi ? (
        <div style={{ background: color.redSoft, color: color.red, borderRadius: radius.md, padding: "10px 12px",
                      fontSize: 13, marginBottom: 14 }}>{loi}</div>
      ) : null}
      {d && !d.khoan.length ? <NoteStrip>Học sinh này chưa có khoản học phí nào.</NoteStrip> : null}
      {d && d.khoan.length > 1 ? (
        <div style={{ marginBottom: 14 }}>
          <Field label="Khoản học phí">
            <select style={oChon} value={chon ?? ""} onChange={(e) => setChon(Number(e.target.value))}>
              {d.khoan.map((x) => (
                <option key={x.receivable} value={x.receivable}>{`${x.lop || "—"} · kỳ ${x.ky} · ${soDayDu(x.hoc_phi)} đ`}</option>
              ))}
            </select>
          </Field>
        </div>
      ) : null}
      {k ? (
        <>
          {k.da_xu_ly ? <NoteStrip>Khoản này đã ghi nhận nghỉ giữa chừng / hoàn phí ({soDayDu(k.da_hoan)} đ đã trả lại).</NoteStrip> : null}
          <div style={{ border: "1px solid " + color.border, borderRadius: radius.md, padding: "8px 14px", marginBottom: 14 }}>
            <Dong nhan={`Học phí khoản ${k.lop ? `lớp ${k.lop} ` : ""}kỳ ${k.ky}`} so={`${soDayDu(k.hoc_phi)} đ`} />
            {Number(k.giam) ? <Dong nhan="Giảm trừ đã duyệt" so={`−${soDayDu(k.giam)} đ`} /> : null}
            <Dong nhan="Phải đóng" so={`${soDayDu(phaiDong)} đ`} />
            <Dong nhan="Học phí thực đóng" so={`${soDayDu(daDong)} đ`} dam />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 6 }}>
            <Field label="Số buổi đã học">
              <Input value={buoi} style={o} disabled={k.da_xu_ly}
                     onChange={(e) => setBuoi(e.target.value.replace(/[^0-9]/g, ""))} />
            </Field>
            <Field label="Học phí mỗi buổi (đ)">
              <Input value={gia ? soDayDu(gia) : ""} style={o} disabled={k.da_xu_ly}
                     onChange={(e) => setGia(e.target.value.replace(/[^0-9]/g, ""))} />
            </Field>
          </div>
          <div style={{ fontSize: 12, color: color.muted, lineHeight: 1.55, marginBottom: 14 }}>
            Gợi ý: {k.buoi_da_hoc} buổi có mặt theo điểm danh từng em (từ kỳ {k.ky});
            giá = {NGUON_GIA[k.nguon_gia]}{k.tong_buoi ? ` (${k.tong_buoi} buổi)` : ""}.
            Điểm danh từng em chỉ có từ 10/2026 — khoá học bắt đầu trước đó thì sửa lại số buổi cho đúng.
          </div>
          <div style={{ border: "1px solid " + color.border, borderRadius: radius.md, padding: "8px 14px", marginBottom: 14 }}>
            <Dong nhan={`Học phí đã học (${Number(buoi) || 0} buổi × ${coGia ? soDayDu(gia) : "?"} đ)`}
                  so={coGia ? `${soDayDu(daDung)} đ` : "—"} />
            <Dong nhan="Trả lại học sinh" so={coGia ? `${soDayDu(hoanLai)} đ` : "—"} dam mau={hoanLai > 0 ? color.green : undefined} />
            {conThieu > 0 ? <Dong nhan="Còn phải thu (buổi đã học chưa đóng)" so={`${soDayDu(conThieu)} đ`} dam mau={color.red} /> : null}
            {xoaNo > 0 ? <Dong nhan="Học phí chưa học, bỏ khỏi công nợ" so={`${soDayDu(xoaNo)} đ`} /> : null}
          </div>
          {coTheGhi && !k.da_xu_ly ? (
            <>
              {hoanLai > 0 ? (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                  <Field label="Chi tiền hoàn từ quỹ">
                    <select style={oChon} value={taiKhoan} onChange={(e) => setTaiKhoan(e.target.value)}>
                      {quy.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
                    </select>
                  </Field>
                  <Field label="Ngày trả">
                    <Input type="date" value={ngay} onChange={(e) => setNgay(e.target.value)} />
                  </Field>
                  <div style={{ gridColumn: "1 / -1" }}>
                    <Field label="Ảnh minh chứng trả tiền">
                      <input type="file" accept="image/*,application/pdf" onChange={(e) => setChungTu(e.target.files?.[0] || null)}
                             style={{ width: "100%", background: "#fff", border: "1px solid " + color.borderStrong,
                                      borderRadius: radius.md, padding: "9px 11px", fontSize: 13 }} />
                    </Field>
                  </div>
                </div>
              ) : null}
              <Field label="Ghi chú / lý do nghỉ">
                <Input value={lyDo} onChange={(e) => setLyDo(e.target.value)} placeholder="vd. chuyển nhà, phụ huynh xin nghỉ" />
              </Field>
              <div style={{ marginTop: 14 }}>
                <NoteStrip>
                  Bấm “Ghi nhận” sẽ: {hoanLai > 0 ? "ghi một khoản chi “Hoàn cọc / hoàn phí” trên sổ thu chi; " : ""}
                  {xoaNo > 0 ? "lập giảm trừ “Nghỉ giữa chừng” cho phần chưa học (người không có quyền duyệt giảm trừ thì chờ duyệt); " : ""}
                  mỗi khoản học phí chỉ ghi một lần. Trạng thái “đã nghỉ” của học sinh đổi ở màn Học sinh.
                </NoteStrip>
              </div>
            </>
          ) : null}
        </>
      ) : null}
    </Drawer>
  );
}
