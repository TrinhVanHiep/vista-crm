import { useCallback, useEffect, useState } from "react";
import { Button, Card, Field } from "../../ui";
import {
  chuyenSaleVaoLuong, hanhDongHoSo, layChiTietHoSo, layGhiDanh, laySale, loiTuyenSinh,
} from "../../services/tuyenSinhService";
import { Hop, Kpi, Loi, chu, homNay, useGui } from "./ChienDich";
import { Nhan, NhanTT, gioVN, ngayVN, oNhap } from "./dung-chung";

/**
 * Ghi danh, học phí, Sale 50% (giao diện V4.4, đợt 4 — chủ TT chốt 16/12/2026). Thực thu, mốc 50%, quyền hưởng, ai nhập /
 * duyệt / chuyển lương đều do máy chủ tính (tuyen_sinh/hoc_phi_sale.py); màn này chỉ hiện và gửi.
 */

export const tien = (n) => (n == null ? "—" : `${Number(n).toLocaleString("vi-VN")}\u00a0đ`);   // không xuống dòng trước "đ"
const soTien = (v) => String(v ?? "").replace(/\D/g, "");
const TT_SALE = {
  khong_thuoc_dien: ["Không thuộc diện", ""], chua_dat: ["Chưa đạt 50%", ""], thieu_ty_le: ["Đạt 50% · thiếu tỷ lệ", "vang"],
  cho_duyet: ["Chờ duyệt / điều chỉnh", "cam"], cho_chuyen: ["Đã duyệt · chờ chuyển", "lam"], da_chuyen: ["Đã chuyển", "xanh"],
};
const DE_XUAT = { nhap: "Nháp", cho_duyet: "Chờ duyệt", da_duyet: "Đã duyệt" };
export const NhanSale = ({ tt }) => <Nhan tone={TT_SALE[tt]?.[1]}>{TT_SALE[tt]?.[0] || tt}</Nhan>;

const ThanhThu = ({ r }) => (
  <div style={{ minWidth: 120 }}>
    <div className="ts4-thanh__ray ts4-thanh__ray--xanh"><i style={{ width: `${Math.min(100, r.ty_le || 0)}%` }} /></div>
    <div className="ts4-nho" style={{ marginTop: 3 }}>
      {r.ty_le || 0}% {r.dat_50_luc ? (r.dang_dat ? "· đạt 50%" : "· không còn đạt") : ""}
      {r.thieu_chung_tu ? <span style={{ color: "#B91C1C" }}> · thiếu chứng từ</span> : null}
    </div>
  </div>
);

// ------------------------------------------------------------------ xác nhận ghi danh
export function HopXacNhanGhiDanh({ h, lop, onDong, onXong }) {
  const pa = h.phuong_an || {};
  const lopMo = lop.filter((l) => !["completed", "closed", "dissolved"].includes(l.status));
  const [f, setF] = useState({ tao_moi: true, hoc_sinh: "", classroom: lopMo.some((l) => String(l.id) === String(pa.classroom)) ? pa.classroom : "", so_buoi: pa.so_buoi || "",
    hoc_phi_lo_trinh: "", hen_dong: "" });
  const [tim, setTim] = useState(h.ho_ten || "");
  const [kq, setKq] = useState(null);
  const { dang, loi, gui } = useGui(onXong);
  const timHs = () => layGhiDanh({ tim_hs: tim }).then((d) => setKq(d.hoc_sinh)).catch(() => setKq([]));
  return (
    <Hop tieuDe={`Xác nhận ghi danh · ${h.ho_ten}`} dang={dang} onDong={onDong} nutLuu="Xác nhận ghi danh"
         onLuu={() => gui(() => hanhDongHoSo(h.id, "ghi-danh", { ...f, hoc_phi_lo_trinh: soTien(f.hoc_phi_lo_trinh),
           hoc_sinh: f.tao_moi ? "" : f.hoc_sinh }))}>
      <Loi loi={loi} />
      <div style={{ display: "grid", gap: 12 }}>
        <Field label="Học sinh trong hệ thống" required>
          <div style={{ display: "flex", gap: 16, fontSize: 13.5 }}>
            <label><input type="radio" checked={f.tao_moi} onChange={() => setF({ ...f, tao_moi: true })} /> Tạo học sinh mới (xếp vào lớp, cấp mã tự động)</label>
            <label><input type="radio" checked={!f.tao_moi} onChange={() => setF({ ...f, tao_moi: false })} /> Chọn học sinh có sẵn</label>
          </div>
        </Field>
        {!f.tao_moi ? (
          <div>
            <div style={{ display: "flex", gap: 8 }}>
              <input style={oNhap} value={tim} placeholder="Tên, mã HS hoặc 4+ số điện thoại" onChange={(e) => setTim(e.target.value)}
                     onKeyDown={(e) => { if (e.key === "Enter") timHs(); }} />
              <Button onClick={timHs}>Tìm</Button>
            </div>
            {kq ? (kq.length ? (
              <div style={{ marginTop: 8, display: "grid", gap: 4 }}>
                {kq.map((s) => (
                  <label key={s.id} style={{ fontSize: 13.5 }}>
                    <input type="radio" checked={String(f.hoc_sinh) === String(s.id)} onChange={() => setF({ ...f, hoc_sinh: s.id })} />{" "}
                    <b>{s.ten}</b> <span className="ts4-nho">{[s.ma, s.lop].filter(Boolean).join(" · ")}</span>
                  </label>
                ))}
              </div>
            ) : <div className="ts4-nho" style={{ marginTop: 6 }}>Không tìm thấy học sinh phù hợp.</div>) : null}
          </div>
        ) : <p className="ts4-nho" style={{ margin: 0 }}>Tạo theo đúng đường “Thêm học sinh vào lớp”: trùng tên + SĐT trong hệ thống thì cập nhật em có sẵn, không tạo hồ sơ trùng.</p>}
        <Field label="Lớp ghi danh" required hint={pa.classroom ? "Lấy sẵn từ phương án xếp lớp (G4)" : undefined}>
          <select style={oNhap} value={f.classroom} onChange={(e) => setF({ ...f, classroom: e.target.value })}>
            <option value="">— Chọn lớp —</option>
            {lopMo.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </Field>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          {chu(f, setF, "so_buoi", "Số buổi", { required: true, type: "number", min: 1 })}
          {chu(f, setF, "hen_dong", "Hẹn đóng học phí", { type: "date" })}
        </div>
        {chu(f, setF, "hoc_phi_lo_trinh", "Học phí lộ trình đăng ký (đ)", { required: true,
          hint: "Mẫu số của mốc thực thu 50%. Không tạo khoản phải thu — kế toán vẫn thu theo tháng." })}
      </div>
    </Hop>
  );
}

// ------------------------------------------------------------------ hộp nhỏ dùng chung
function HopHen({ id, banDau, onDong, onXong }) {
  const [f, setF] = useState({ hen_dong: banDau || homNay() });
  const { dang, loi, gui } = useGui(onXong);
  return (
    <Hop tieuDe="Đổi hẹn đóng học phí" dang={dang} onDong={onDong} onLuu={() => gui(() => hanhDongHoSo(id, "hen-dong", f))}>
      <Loi loi={loi} />{chu(f, setF, "hen_dong", "Ngày hẹn đóng", { type: "date", required: true })}
    </Hop>
  );
}

function HopDeNghiThu({ id, keToan, onDong, onXong }) {
  const [f, setF] = useState({ nguoi_lam: keToan[0]?.id || "", so_tien: "", ghi_chu: "" });
  const { dang, loi, gui } = useGui(onXong);
  return (
    <Hop tieuDe="Đề nghị xác minh thu" dang={dang} onDong={onDong} nutLuu="Gửi kế toán"
         onLuu={() => gui(() => hanhDongHoSo(id, "de-nghi-thu", f))}>
      <Loi loi={loi} />
      <div style={{ display: "grid", gap: 12 }}>
        <p className="ts4-nho" style={{ margin: 0 }}>Tạo việc cho kế toán kiểm tra tiền về và ghi phiếu thu. Chỉ phiếu thu đã ghi trên hệ thống mới được tính vào mốc 50%.</p>
        <Field label="Kế toán nhận việc" required>
          <select style={oNhap} value={f.nguoi_lam} onChange={(e) => setF({ ...f, nguoi_lam: e.target.value })}>
            <option value="">— Chọn —</option>
            {keToan.map((k) => <option key={k.id} value={k.id}>{k.ten}</option>)}
          </select>
        </Field>
        {chu(f, setF, "so_tien", "Số tiền phụ huynh báo đã đóng (đ)")}
        {chu(f, setF, "ghi_chu", "Ghi chú (hình thức, ngày chuyển…)", { dai: true })}
      </div>
    </Hop>
  );
}

function HopSuaGhiDanh({ id, gd, onDong, onXong }) {
  const [f, setF] = useState({ so_buoi: gd.so_buoi || "", hoc_phi_lo_trinh: gd.hoc_phi || "", ly_do: "" });
  const { dang, loi, gui } = useGui(onXong);
  return (
    <Hop tieuDe="Sửa thông tin ghi danh" dang={dang} onDong={onDong}
         onLuu={() => gui(() => hanhDongHoSo(id, "sua-ghi-danh", { ...f, hoc_phi_lo_trinh: soTien(f.hoc_phi_lo_trinh) }))}>
      <Loi loi={loi} />
      <div style={{ display: "grid", gap: 12 }}>
        {chu(f, setF, "so_buoi", "Số buổi", { required: true, type: "number", min: 1 })}
        {chu(f, setF, "hoc_phi_lo_trinh", "Học phí lộ trình (đ)", { required: true, hint: "Mốc 50% được tính lại theo học phí mới." })}
        {chu(f, setF, "ly_do", "Lý do sửa", { required: true, dai: true })}
      </div>
    </Hop>
  );
}

function HopSale({ id, sale, nhanSu, onDong, onXong }) {
  const p = sale?.phan || {};
  const [f, setF] = useState({ ql_nguoi: p.ql?.nguoi || "", ql_ty_le: p.ql?.ty_le ?? "", gv_nguoi: p.gv?.nguoi || "",
    gv_ty_le: p.gv?.ty_le ?? "", ly_do: sale?.ly_do || "" });
  const { dang, loi, gui } = useGui(onXong);
  const phan = (v, ten) => (
    <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 10 }}>
      <Field label={`Người hưởng phần ${ten}`}>
        <select style={oNhap} value={f[`${v}_nguoi`]} onChange={(e) => setF({ ...f, [`${v}_nguoi`]: e.target.value })}>
          <option value="">— Không có —</option>
          {nhanSu.map((n) => <option key={n.id} value={n.id}>{n.ten} · {n.vai}</option>)}
        </select>
      </Field>
      {chu(f, setF, `${v}_ty_le`, "Tỷ lệ %", { type: "number", min: 0 })}
    </div>
  );
  return (
    <Hop tieuDe="Người hưởng & tỷ lệ Sale" dang={dang} onDong={onDong}
         onLuu={() => gui(() => hanhDongHoSo(id, "sale", f))}>
      <Loi loi={loi} />
      <div style={{ display: "grid", gap: 12 }}>
        <p className="ts4-nho" style={{ margin: 0 }}>Nhập tay, không có tỷ lệ mặc định. Ghi 0% khi không có người hưởng, kèm lý do. Sau khi lưu cần gửi duyệt; super admin / admin duyệt (không phải người nhập hay người hưởng).</p>
        {phan("ql", "Quản lý")}
        {phan("gv", "Giáo viên")}
        {chu(f, setF, "ly_do", "Lý do / ghi chú (bắt buộc khi có 0%)", { dai: true })}
      </div>
    </Hop>
  );
}

function HopDuyetSale({ id, onDong, onXong }) {
  const [f, setF] = useState({ ket_luan: "duyet", nhan_xet: "" });
  const { dang, loi, gui } = useGui(onXong);
  return (
    <Hop tieuDe="Duyệt tỷ lệ Sale" dang={dang} onDong={onDong} nutLuu="Xác nhận" onLuu={() => gui(() => hanhDongHoSo(id, "duyet-sale", f))}>
      <Loi loi={loi} />
      <div style={{ display: "grid", gap: 12 }}>
        <Field label="Kết luận" required>
          <select style={oNhap} value={f.ket_luan} onChange={(e) => setF({ ...f, ket_luan: e.target.value })}>
            <option value="duyet">Duyệt</option><option value="tra_lai">Trả lại</option>
          </select>
        </Field>
        {chu(f, setF, "nhan_xet", f.ket_luan === "tra_lai" ? "Lý do trả lại" : "Nhận xét", { dai: true, required: f.ket_luan === "tra_lai" })}
      </div>
    </Hop>
  );
}

function HopGiaoDich({ id, onDong }) {
  const [gd, setGd] = useState(null);
  const [loi, setLoi] = useState("");
  useEffect(() => { layChiTietHoSo(id).then((h) => setGd(h.ghi_danh)).catch((e) => setLoi(loiTuyenSinh(e, "Không tải được."))); }, [id]);
  return (
    <Hop tieuDe="Phiếu thu học phí được tính" onDong={onDong}>
      <Loi loi={loi} />
      {!gd ? (loi ? null : "Đang tải…") : gd.phieu.length ? (
        <table className="ts4-bang">
          <thead><tr><th>Ngày thu</th><th>Số tiền</th><th>Chứng từ</th></tr></thead>
          <tbody>{gd.phieu.map((p, i) => (
            <tr key={i}><td>{ngayVN(p.ngay)}</td><td>{tien(p.so_tien)}</td><td>{p.co_chung_tu ? "Có" : <span style={{ color: "#B91C1C" }}>Thiếu</span>}</td></tr>
          ))}</tbody>
        </table>
      ) : <div className="ts4-trong">Chưa có phiếu thu học phí nào từ ngày tạo hồ sơ.</div>}
    </Hop>
  );
}

// ------------------------------------------------------------------ khối trong hồ sơ
export function KhoiGhiDanh({ h, nhanSu, keToan, onXong }) {
  const gd = h.ghi_danh;
  const [hop, setHop] = useState(null);
  const dong = () => setHop(null);
  const xong = (moi) => { setHop(null); onXong(moi); };
  const q = gd.quyen || {};
  const s = gd.sale;
  return (
    <Card title="Ghi danh & học phí" action={
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {q.hen_dong ? <Button size="sm" onClick={() => setHop("hen")}>Đổi hẹn</Button> : null}
        <Button size="sm" onClick={() => setHop("thu")}>Đề nghị xác minh thu</Button>
        {q.sua ? <Button size="sm" onClick={() => setHop("sua")}>Sửa học phí</Button> : null}
      </div>}>
      <div style={{ display: "grid", gap: 4, fontSize: 13.5 }}>
        <div>Học sinh: <b>{gd.hoc_sinh_ten}</b> {gd.hoc_sinh_ma ? <span className="ts4-nho">({gd.hoc_sinh_ma})</span> : null} · Lớp <b>{gd.lop_ten || "—"}</b> · {gd.so_buoi} buổi</div>
        <div>Học phí lộ trình <b>{tien(gd.hoc_phi)}</b> · đã thu <b>{tien(gd.da_thu)}</b> · còn lại <b>{tien(gd.con_lai)}</b>
          {gd.hen_dong ? <> · hẹn đóng <b>{ngayVN(gd.hen_dong)}</b></> : null}</div>
        <ThanhThu r={gd} />
        {gd.dat_50_luc ? <div className="ts4-nho">Đạt mốc 50% lần đầu: {gioVN(gd.dat_50_luc)}</div> : null}
        {gd.phieu?.length ? <div className="ts4-nho">{gd.phieu.length} phiếu thu học phí được tính.</div> : null}
      </div>
      {s ? (
        <div style={{ marginTop: 12, paddingTop: 10, borderTop: "1px solid #f0e8dc" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <b style={{ fontSize: 13.5 }}>Sale</b> <NhanSale tt={s.trang_thai} />
            {s.de_xuat ? <span className="ts4-nho">Đề xuất: {DE_XUAT[s.de_xuat]}</span> : null}
            <span style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
              {q.sale_nhap ? <Button size="sm" onClick={() => setHop("sale")}>{s.de_xuat ? "Điều chỉnh %" : "Nhập người hưởng & %"}</Button> : null}
              {q.sale_gui ? <Button size="sm" variant="primary" onClick={() => setHop("gui")}>Gửi duyệt</Button> : null}
              {q.sale_duyet ? <Button size="sm" variant="primary" onClick={() => setHop("duyet")}>Duyệt Sale</Button> : null}
            </span>
          </div>
          {s.de_xuat === "nhap" && s.nhan_xet ? <div className="ts4-kd__thieu" style={{ marginTop: 6 }}><b>Bị trả lại:</b> {s.nhan_xet}</div> : null}
          {Object.keys(s.phan).length ? (
            <div className="ts4-bang-boc" style={{ marginTop: 8 }}><table className="ts4-bang">
              <thead><tr><th>Phần</th><th>Người hưởng</th><th>Tỷ lệ</th><th>Quyền hưởng</th><th>Đã chuyển</th><th>Chênh lệch</th></tr></thead>
              <tbody>{Object.entries(s.phan).map(([v, p]) => (
                <tr key={v}><td>{v === "ql" ? "Quản lý" : "Giáo viên"}</td><td>{p.ten || "—"}</td>
                  <td>{p.ty_le == null ? <span style={{ color: "#B91C1C" }}>Chưa nhập</span> : `${p.ty_le}%`}</td>
                  <td>{tien(p.quyen_huong)}</td><td>{tien(p.da_chuyen)}</td>
                  <td style={{ color: p.chenh_lech < 0 ? "#B91C1C" : undefined }}>{tien(p.chenh_lech)}</td></tr>
              ))}</tbody>
            </table></div>
          ) : <div className="ts4-nho" style={{ marginTop: 6 }}>Bạn không có phần Sale trong hồ sơ này.</div>}
          {s.ly_do ? <div className="ts4-nho" style={{ marginTop: 4 }}>Ghi chú: {s.ly_do}</div> : null}
        </div>
      ) : <p className="ts4-nho" style={{ marginBottom: 0 }}>Học sinh đang học (điều chuyển): không tính KPI tuyển mới / Sale.</p>}

      {hop === "hen" ? <HopHen id={h.id} banDau={gd.hen_dong} onDong={dong} onXong={xong} /> : null}
      {hop === "thu" ? <HopDeNghiThu id={h.id} keToan={keToan} onDong={dong} onXong={xong} /> : null}
      {hop === "sua" ? <HopSuaGhiDanh id={h.id} gd={gd} onDong={dong} onXong={xong} /> : null}
      {hop === "sale" ? <HopSale id={h.id} sale={s} nhanSu={nhanSu} onDong={dong} onXong={xong} /> : null}
      {hop === "gui" ? (
        <HopGui id={h.id} onDong={dong} onXong={xong} />
      ) : null}
      {hop === "duyet" ? <HopDuyetSale id={h.id} onDong={dong} onXong={xong} /> : null}
    </Card>
  );
}

function HopGui({ id, onDong, onXong }) {
  const { dang, loi, gui } = useGui(onXong);
  return (
    <Hop tieuDe="Gửi duyệt tỷ lệ Sale" dang={dang} onDong={onDong} nutLuu="Gửi duyệt" onLuu={() => gui(() => hanhDongHoSo(id, "gui-sale", {}))}>
      <Loi loi={loi} /><p style={{ margin: 0, fontSize: 13.5 }}>Gửi người hưởng và tỷ lệ cho super admin / admin duyệt. Trong lúc chờ duyệt không sửa được.</p>
    </Hop>
  );
}

// ------------------------------------------------------------------ tab Ghi danh
export function TabGhiDanh({ danhMuc, lan, onMoHoSo }) {
  const [dl, setDl] = useState(null);
  const [loi, setLoi] = useState("");
  const [hop, setHop] = useState(null);
  const tai = useCallback((bo = { v: false }) => {
    setLoi("");
    layGhiDanh().then((d) => { if (!bo.v) setDl(d); }).catch((e) => { if (!bo.v) setLoi(loiTuyenSinh(e, "Không tải được ghi danh.")); });
  }, []);
  useEffect(() => { const bo = { v: false }; tai(bo); return () => { bo.v = true; }; }, [tai, lan]);
  const xong = () => { setHop(null); tai(); };
  const bang = (ds, trong) => (ds.length ? (
    <div className="ts4-bang-boc">
      <table className="ts4-bang">
        <thead><tr><th>Học sinh / mã</th><th>Lớp / số buổi</th><th>Học phí</th><th>Đã thu</th><th>Còn lại</th><th>Hẹn đóng</th><th>Thao tác</th></tr></thead>
        <tbody>{ds.map((r) => (
          <tr key={r.id}>
            <td><b>{r.ho_ten}</b><div className="ts4-nho">{[r.hoc_sinh_ma, r.ma].filter(Boolean).join(" · ")} · sale: {r.ghi_danh_sale_ten || "—"}</div></td>
            <td>{r.lop_ten || "—"}<div className="ts4-nho">{r.so_buoi} buổi</div></td>
            <td>{tien(r.hoc_phi)}</td>
            <td>{tien(r.da_thu)}<ThanhThu r={r} /></td>
            <td>{tien(r.con_lai)}</td>
            <td>{r.hen_dong ? ngayVN(r.hen_dong) : "—"}</td>
            <td style={{ whiteSpace: "nowrap" }}>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button type="button" className="ts4-btn ts4-btn--nho" onClick={() => setHop({ k: "thu", id: r.id })}>Đề nghị xác minh thu</button>
                <button type="button" className="ts4-btn ts4-btn--nho" onClick={() => setHop({ k: "hen", id: r.id, hen: r.hen_dong })}>Đổi hẹn</button>
                <button type="button" className="ts4-btn ts4-btn--nho" onClick={() => setHop({ k: "gd", id: r.id })}>Giao dịch</button>
                <button type="button" className="ts4-btn ts4-btn--nho" onClick={() => onMoHoSo(r.id)}>Hồ sơ</button>
              </div>
            </td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  ) : <div className="ts4-trong">{trong}</div>);
  if (!dl) return <section className="ts4-khung"><div className="ts4-trong" style={{ color: loi ? "#A6281F" : undefined }}>{loi || "Đang tải…"}</div></section>;
  return (
    <>
      <section className="ts4-khung">
        <div className="ts4-khung__dau"><div><h2>Chờ xác nhận ghi danh</h2><p>Các hồ sơ đang ở bước “Chờ chốt” — cần sale chính + G5 duyệt</p></div></div>
        {dl.cho.length ? dl.cho.map((r) => (
          <div key={r.id} className="ts4-viec">
            <div><div className="ts4-viec__ten">{r.ho_ten} <NhanTT ma={r.trang_thai} ten={r.trang_thai_ten} /></div>
              <div className="ts4-viec__phu">{[r.ma, r.chuong_trinh, r.sale_chinh_ten ? `Sale: ${r.sale_chinh_ten}` : "Chưa có sale chính"].filter(Boolean).join(" · ")}</div></div>
            <div className="ts4-viec__ai">
              <button type="button" className={`ts4-btn ts4-btn--nho${r.du_dieu_kien ? " ts4-btn--chinh" : ""}`} onClick={() => onMoHoSo(r.id)}>
                {r.du_dieu_kien ? "Xác nhận ghi danh" : "Xem điều kiện ghi danh"}</button>
            </div>
          </div>
        )) : <div className="ts4-trong">Không có hồ sơ chờ chốt.</div>}
      </section>
      <section className="ts4-khung" style={{ marginTop: 14 }}>
        <div className="ts4-khung__dau"><div><h2>Danh sách đã ghi danh</h2><p>Học phí lộ trình, thực thu hợp lệ (phiếu thu học phí trên hệ thống) và lịch hẹn</p></div></div>
        {bang(dl.da, "Chưa có hồ sơ ghi danh.")}
      </section>
      <section className="ts4-khung" style={{ marginTop: 14 }}>
        <div className="ts4-khung__dau"><div><h2>Điều chuyển học viên hiện hữu</h2><p>Học sinh đã học tại VISTA · không tính KPI tuyển mới / Sale. Đổi lớp làm ở màn Học sinh – Lớp học.</p></div></div>
        {bang(dl.dieu_chuyen, "Chưa có hồ sơ điều chuyển.")}
      </section>
      {hop?.k === "thu" ? <HopDeNghiThu id={hop.id} keToan={danhMuc?.ke_toan || []} onDong={() => setHop(null)} onXong={xong} /> : null}
      {hop?.k === "hen" ? <HopHen id={hop.id} banDau={hop.hen} onDong={() => setHop(null)} onXong={xong} /> : null}
      {hop?.k === "gd" ? <HopGiaoDich id={hop.id} onDong={() => setHop(null)} /> : null}
    </>
  );
}

// ------------------------------------------------------------------ tab KPI & Sale
const LOC = [["", "Tất cả hồ sơ"], ["chua_dat", "Chưa đạt 50% / không thuộc diện"], ["thieu_ty_le", "Đạt 50% · thiếu tỷ lệ"],
  ["cho_duyet", "Chờ duyệt / điều chỉnh"], ["cho_chuyen", "Đã duyệt · chờ chuyển"], ["da_chuyen", "Đã chuyển, không còn chênh lệch"]];

function KhoiChuyenLuong({ chuyen, onXong }) {
  const now = new Date();
  const [f, setF] = useState({ thang: now.getMonth() + 1, nam: now.getFullYear() });
  const [xem, setXem] = useState(null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState("");
  const chay = async (xacNhan) => {
    setDang(true); setLoi("");
    try {
      const kq = await chuyenSaleVaoLuong({ ...f, xac_nhan: xacNhan });
      setXem(kq);
      if (xacNhan) onXong();
    } catch (e) { setLoi(loiTuyenSinh(e, "Không chuyển được.")); setXem(null); } finally { setDang(false); }
  };
  return (
    <section className="ts4-khung" style={{ marginTop: 14 }}>
      <div className="ts4-khung__dau">
        <div><h2>Chuyển Sale vào lương</h2>
          <p>{chuyen.bat_dau ? `Đã bật từ lương tháng ${chuyen.bat_dau_ten}. Chỉ chuyển phần chênh lệch dương của hồ sơ đã duyệt; hoàn tiền làm giảm quyền hưởng thì hiện chênh lệch âm để xử lý, không tự trừ.`
            : "Chưa bật (Cài đặt › Thời gian › Tuyển sinh › Tháng bắt đầu tính Sale theo %): hiện chỉ tính và hiện số, thưởng sale vẫn theo cách cũ."}</p></div>
      </div>
      {chuyen.bat_dau && chuyen.co_the ? (
        <div className="ts4-khung__than">
          <Loi loi={loi} />
          <div style={{ display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap" }}>
            <Field label="Tháng lương"><input style={{ ...oNhap, width: 90 }} type="number" min={1} max={12} value={f.thang} onChange={(e) => { setF({ ...f, thang: e.target.value }); setXem(null); }} /></Field>
            <Field label="Năm"><input style={{ ...oNhap, width: 100 }} type="number" value={f.nam} onChange={(e) => { setF({ ...f, nam: e.target.value }); setXem(null); }} /></Field>
            <Button loading={dang} onClick={() => chay(false)}>Xem trước</Button>
            {xem && !xem.da_chuyen && xem.ds.length ? <Button variant="primary" loading={dang} onClick={() => chay(true)}>Chuyển {tien(xem.tong)} vào lương</Button> : null}
          </div>
          {xem ? (
            <div style={{ marginTop: 10 }}>
              {xem.da_chuyen ? <p style={{ color: "#166534", fontSize: 13.5 }}>Đã chuyển {tien(xem.tong)} vào Thưởng sale tháng {xem.thang}/{xem.nam}.</p> : null}
              {xem.ds.length ? (
                <table className="ts4-bang"><thead><tr><th>Hồ sơ</th><th>Phần</th><th>Người hưởng</th><th>Tỷ lệ</th><th>Thực thu</th><th>Chuyển</th></tr></thead>
                  <tbody>{xem.ds.map((x, i) => (
                    <tr key={i}><td>{x.ho_ten} <span className="ts4-nho">{x.ma}</span></td><td>{x.vai === "ql" ? "QL" : "GV"}</td><td>{x.ten}</td>
                      <td>{x.ty_le}%</td><td>{tien(x.da_thu)}</td><td><b>{tien(x.so_tien)}</b></td></tr>
                  ))}</tbody></table>
              ) : <div className="ts4-nho">Không có phần chênh lệch nào để chuyển trong tháng này.</div>}
              {xem.loi.map((l, i) => <div key={i} style={{ color: "#B45309", fontSize: 13 }}>{l}</div>)}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

export function TabKpiSale({ lan, onMoHoSo }) {
  const [loc, setLoc] = useState("");
  const [dl, setDl] = useState(null);
  const [loi, setLoi] = useState("");
  const [lanRieng, setLanRieng] = useState(0);
  useEffect(() => {
    let bo = false;
    setLoi("");
    laySale(loc ? { trang_thai: loc } : {}).then((d) => { if (!bo) setDl(d); })
      .catch((e) => { if (!bo) setLoi(loiTuyenSinh(e, "Không tải được KPI & Sale.")); });
    return () => { bo = true; };
  }, [loc, lan, lanRieng]);
  if (!dl) return <section className="ts4-khung"><div className="ts4-trong" style={{ color: loi ? "#A6281F" : undefined }}>{loi || "Đang tải…"}</div></section>;
  const t = dl.tong;
  const xuat = async () => {
    const XLSX = await import("xlsx");
    const hang = dl.ds.map((r) => {
      const p = r.sale?.phan || {};
      return {
        "Mã hồ sơ": r.ma, "Học sinh": r.ho_ten, "Mã HS": r.hoc_sinh_ma, "Lớp": r.lop_ten, "Sale chính lúc ghi danh": r.ghi_danh_sale_ten,
        "Học phí lộ trình": r.hoc_phi, "Thực thu": r.da_thu, "Tỷ lệ thu %": r.ty_le, "Đạt 50% lúc": r.dat_50_luc ? gioVN(r.dat_50_luc) : "",
        "Trạng thái Sale": TT_SALE[r.sale?.trang_thai]?.[0] || "",
        "QL": p.ql?.ten || "", "QL %": p.ql?.ty_le ?? "", "QL quyền hưởng": p.ql?.quyen_huong ?? "", "QL đã chuyển": p.ql?.da_chuyen ?? "", "QL chênh lệch": p.ql?.chenh_lech ?? "",
        "GV": p.gv?.ten || "", "GV %": p.gv?.ty_le ?? "", "GV quyền hưởng": p.gv?.quyen_huong ?? "", "GV đã chuyển": p.gv?.da_chuyen ?? "", "GV chênh lệch": p.gv?.chenh_lech ?? "",
      };
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(hang), "Doi soat Sale");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dl.kpi_thang.map((k) => ({ "Tháng": k.thang, "Sale chính": k.ten, "HS mới đạt 50%": k.dat }))), "KPI thang");
    XLSX.writeFile(wb, `doi-soat-sale-tuyen-sinh-${homNay()}.xlsx`);
  };
  return (
    <>
      <section className="ts4-khung">
        <div className="ts4-khung__dau">
          <div><h2>{dl.quan_ly ? "Sale & KPI · Đối soát theo hồ sơ" : "Sale & KPI của tôi"}</h2>
            <p>Điều kiện: đã ghi danh + thực thu hợp lệ ≥ 50% học phí lộ trình + tỷ lệ nhập tay đã duyệt.{dl.quan_ly ? "" : " Chỉ hiện phần của bạn."}</p></div>
          {dl.quan_ly ? <button type="button" className="ts4-btn ts4-btn--nho" onClick={xuat}>Xuất Excel đối soát</button> : null}
        </div>
      </section>
      {loi ? <div className="ts4-khung ts4-trong" style={{ color: "#A6281F", marginTop: 14 }}>{loi}</div> : null}
      <div className="ts4-kpis" style={{ marginTop: 14 }}>
        {dl.quan_ly ? (
          <>
            <Kpi nhan="Đạt ngưỡng 50%" so={`${t.dat}/${t.tong}`} phu="Học sinh mới đã ghi danh" />
            <Kpi nhan="Có chênh lệch cần xử lý" so={t.chenh_lech} phu="Chờ chuyển hoặc chênh lệch âm" />
            <Kpi nhan="Chênh lệch QL" so={tien(t.chenh_ql)} phu="Quyền hưởng − đã chuyển" />
            <Kpi nhan="Chênh lệch GV" so={tien(t.chenh_gv)} phu="Quyền hưởng − đã chuyển" />
          </>
        ) : (
          <>
            <Kpi nhan="KPI tuyển sinh đủ 50%" so={t.cua_toi_kpi} phu="Sale chính lúc ghi danh là bạn" />
            <Kpi nhan="Sale lũy kế của tôi" so={tien(t.cua_toi_sale)} phu="Theo tỷ lệ đã nhập" />
            <Kpi nhan="Hồ sơ liên quan Sale" so={t.tong} phu="Có tên bạn" />
          </>
        )}
      </div>
      <section className="ts4-khung" style={{ marginTop: 14 }}>
        <div className="ts4-khung__dau">
          <div><h2>Đối soát</h2><p>{dl.ds.length} bản ghi</p></div>
          <select style={{ ...oNhap, width: "auto" }} value={loc} onChange={(e) => setLoc(e.target.value)} aria-label="Lọc trạng thái Sale">
            {LOC.map(([k, ten]) => <option key={k} value={k}>{ten}</option>)}
          </select>
        </div>
        {dl.ds.length ? (
          <div className="ts4-bang-boc">
            <table className="ts4-bang">
              <thead><tr><th>Học sinh</th><th>Thực thu / học phí</th><th>Quản lý</th><th>Giáo viên</th><th>Trạng thái</th><th /></tr></thead>
              <tbody>{dl.ds.map((r) => {
                const p = r.sale?.phan || {};
                const o = (x) => (x ? (<><div>{x.ten || "—"} · {x.ty_le == null ? <span style={{ color: "#B91C1C" }}>chưa nhập</span> : `${x.ty_le}%`}</div>
                  <div className="ts4-nho">{tien(x.quyen_huong)}{r.sale.de_xuat !== "da_duyet" && x.quyen_huong ? " (tạm tính)" : ""} · đã chuyển {tien(x.da_chuyen)}{x.chenh_lech ? <span style={{ color: x.chenh_lech < 0 ? "#B91C1C" : "#B45309" }}> · chênh {tien(x.chenh_lech)}</span> : null}</div></>) : <span className="ts4-nho">—</span>);
                return (
                  <tr key={r.id}>
                    <td><b>{r.ho_ten}</b><div className="ts4-nho">{[r.hoc_sinh_ma, r.ma].filter(Boolean).join(" · ")} · Sale chính: {r.ghi_danh_sale_ten || "—"}</div></td>
                    <td>{tien(r.da_thu)} / {tien(r.hoc_phi)}<ThanhThu r={r} /></td>
                    <td>{o(p.ql)}</td>
                    <td>{o(p.gv)}</td>
                    <td><NhanSale tt={r.sale.trang_thai} />{r.sale.de_xuat ? <div className="ts4-nho">{DE_XUAT[r.sale.de_xuat]}</div> : null}</td>
                    <td><button type="button" className={`ts4-btn ts4-btn--nho${r.quyen.duyet ? " ts4-btn--chinh" : ""}`} onClick={() => onMoHoSo(r.id)}>
                      {r.quyen.duyet ? "Duyệt" : r.quyen.nhap && r.sale.trang_thai === "thieu_ty_le" ? "Nhập %" : "Hồ sơ"}</button></td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        ) : <div className="ts4-trong">Không có hồ sơ phù hợp bộ lọc.</div>}
      </section>
      <section className="ts4-khung" style={{ marginTop: 14 }}>
        <div className="ts4-khung__dau"><div><h2>KPI tháng / cá nhân</h2><p>Học sinh mới đạt mốc 50% theo tháng đạt × sale chính lúc ghi danh — mỗi em tính một lần</p></div></div>
        {dl.kpi_thang.length ? (
          <div className="ts4-bang-boc"><table className="ts4-bang">
            <thead><tr><th>Tháng</th><th>Sale chính</th><th>HS mới đạt 50%</th></tr></thead>
            <tbody>{dl.kpi_thang.map((k, i) => <tr key={i}><td>{k.thang.split("-").reverse().join("/")}</td><td>{k.ten}</td><td><b>{k.dat}</b></td></tr>)}</tbody>
          </table></div>
        ) : <div className="ts4-trong">Chưa có học sinh mới nào đạt mốc 50%.</div>}
      </section>
      {dl.quan_ly || dl.chuyen.co_the ? <KhoiChuyenLuong chuyen={dl.chuyen} onXong={() => setLanRieng((v) => v + 1)} /> : null}
    </>
  );
}
