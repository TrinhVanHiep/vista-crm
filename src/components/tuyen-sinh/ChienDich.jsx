import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button, Field, Modal } from "../../ui";
import { hanhDongChienDich, hanhDongViecCD, layChienDich, loiTuyenSinh, taoChienDich } from "../../services/tuyenSinhService";
import { Ico, Nhan, gioVN, ngayVN, oNhap, phanTram } from "./dung-chung";

/**
 * Chiến dịch & KPI (giao diện V4.4, đợt 3 — chủ TT chốt 16/12/2026). Ai lập / duyệt / sửa / chốt và số đạt đều do máy
 * chủ tính (tuyen_sinh/chien_dich.py); màn này chỉ hiện và gửi. Chỉ tiêu đợt 3 = học sinh MỚI đã ghi danh trong kỳ.
 */

const TONE_CD = { nhap: "", cho_duyet: "vang", dang_chay: "xanh", da_chot: "lam" };
const TONE_VIEC = { cho: "vang", cho_duyet: "cam", xong: "xanh", huy: "" };
export const NhanViecCD = ({ v }) => (v.qua_han ? <Nhan tone="do">Quá hạn</Nhan> : <Nhan tone={TONE_VIEC[v.trang_thai]}>{v.trang_thai_ten}</Nhan>);

const homNay = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
const Loi = ({ loi }) => (loi ? <div style={{ color: "#B91C1C", marginBottom: 10, fontSize: 13.5 }}>{loi}</div> : null);
const Hop = ({ tieuDe, dang, onDong, onLuu, nutLuu = "Lưu", children, size = "md" }) => (
  <Modal open onClose={onDong} size={size} title={tieuDe}
         footer={<><Button onClick={onDong} disabled={dang}>Đóng</Button>{onLuu ? <Button variant="primary" loading={dang} onClick={onLuu}>{nutLuu}</Button> : null}</>}>
    {children}
  </Modal>
);
const chu = (f, setF, k, nhan, them = {}) => (
  <Field label={nhan} required={them.required} hint={them.hint}>
    {them.dai ? <textarea style={{ ...oNhap, minHeight: 80 }} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
      : <input style={oNhap} type={them.type || "text"} min={them.min} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}
  </Field>
);

/** Dùng chung: gửi một thao tác, báo lỗi tại chỗ. */
function useGui(onXong) {
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState("");
  const gui = async (ham) => {
    setDang(true); setLoi("");
    try { onXong(await ham()); } catch (e) { setLoi(loiTuyenSinh(e, "Không lưu được.")); } finally { setDang(false); }
  };
  return { dang, loi, gui };
}

function FormChienDich({ ct, nhanSu, giamDoc, onDong, onXong }) {
  const [f, setF] = useState(ct ? { ten: ct.ten, bat_dau: ct.bat_dau, ket_thuc: ct.ket_thuc, chuong_trinh: ct.chuong_trinh,
    muc_tieu: ct.muc_tieu, ke_hoach: ct.ke_hoach, phu_trach: ct.phu_trach } : { bat_dau: homNay(), muc_tieu: 5, phu_trach: "" });
  const { dang, loi, gui } = useGui(onXong);
  const dangChay = ct?.trang_thai === "dang_chay";
  const chonPT = giamDoc && (!ct || ct.quyen.doi_phu_trach);
  return (
    <Hop tieuDe={ct ? "Điều chỉnh chiến dịch" : "Lập chiến dịch tuyển sinh"} dang={dang} onDong={onDong} nutLuu="Lưu chiến dịch"
         onLuu={() => gui(() => (ct ? hanhDongChienDich(ct.id, "sua", f) : taoChienDich(f)))}>
      <Loi loi={loi} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div style={{ gridColumn: "1 / -1" }}>{chu(f, setF, "ten", "Tên chiến dịch", { required: true })}</div>
        {chu(f, setF, "bat_dau", "Ngày bắt đầu", { type: "date", required: true })}
        {chu(f, setF, "ket_thuc", "Ngày kết thúc (tính cả ngày này)", { type: "date", required: true })}
        {chu(f, setF, "chuong_trinh", "Chương trình", { hint: "Để trống = tất cả chương trình" })}
        {chu(f, setF, "muc_tieu", "Chỉ tiêu học sinh mới", { type: "number", min: 1, required: true,
          hint: ct ? `Không thấp hơn đã phân bổ (${ct.da_phan_bo})` : "Học sinh mới đã ghi danh trong kỳ" })}
        {chonPT ? (
          <div style={{ gridColumn: "1 / -1" }}>
            <Field label="Quản lý chịu trách nhiệm" required>
              <select style={oNhap} value={f.phu_trach || ""} onChange={(e) => setF({ ...f, phu_trach: e.target.value })}>
                <option value="">— Chọn quản lý cơ sở —</option>
                {nhanSu.filter((n) => n.phu_trach_duoc).map((n) => <option key={n.id} value={n.id}>{n.ten} · {n.vai}</option>)}
              </select>
            </Field>
          </div>
        ) : null}
        <div style={{ gridColumn: "1 / -1" }}>{chu(f, setF, "ke_hoach", "Kế hoạch hoạt động / kênh / mốc thời gian", { dai: true, required: true })}</div>
        {dangChay ? <div style={{ gridColumn: "1 / -1" }}>{chu(f, setF, "ly_do", "Lý do điều chỉnh", { dai: true, required: true })}</div> : null}
      </div>
      <p className="ts4-nho" style={{ marginBottom: 0 }}>
        {giamDoc ? "Super admin lập thì chiến dịch chạy ngay." : "Lưu xong là bản nháp; bấm “Gửi phê duyệt” để super admin duyệt."}{" "}
        Chỉ tiêu đếm học sinh mới (không tính học sinh đang học chuyển chương trình / học thêm), mỗi em một lần, thời điểm ghi danh trong kỳ.
      </p>
    </Hop>
  );
}

function FormThanhVien({ ct, tv, nhanSu, onDong, onXong }) {
  const [f, setF] = useState(tv ? { nguoi: tv.nguoi, vai_tro: tv.vai_tro, chi_tieu: tv.chi_tieu } : { nguoi: "", chi_tieu: 0 });
  const { dang, loi, gui } = useGui(onXong);
  const con = ct.muc_tieu - ct.da_phan_bo + (tv?.chi_tieu || 0);
  const daCo = new Set(ct.thanh_vien.map((x) => x.nguoi));
  return (
    <Hop tieuDe={tv ? `Điều chỉnh phân công · ${tv.ten}` : "Phân công & giao chỉ tiêu"} dang={dang} onDong={onDong} nutLuu="Lưu phân công"
         onLuu={() => gui(() => hanhDongChienDich(ct.id, "phan-cong", f))}>
      <Loi loi={loi} />
      <div style={{ display: "grid", gap: 12 }}>
        {!tv ? (
          <Field label="Nhân sự" required>
            <select style={oNhap} value={f.nguoi} onChange={(e) => setF({ ...f, nguoi: e.target.value })}>
              <option value="">— Chọn nhân sự —</option>
              {nhanSu.filter((n) => !daCo.has(n.id)).map((n) => <option key={n.id} value={n.id}>{n.ten} · {n.vai}</option>)}
            </select>
          </Field>
        ) : null}
        {chu(f, setF, "chi_tieu", "Chỉ tiêu tuyển mới", { type: "number", min: 0, hint: `Còn ${con} để phân bổ · nhập 0 nếu không giao chỉ tiêu (vd. QLĐT kiểm duyệt)` })}
        {chu(f, setF, "vai_tro", "Vai trò, trách nhiệm và đầu ra", { dai: true, required: true })}
        {chu(f, setF, "ly_do", ct.trang_thai === "dang_chay" && tv ? "Lý do điều chỉnh (bắt buộc khi đổi chỉ tiêu)" : "Ghi chú giao việc", { dai: true })}
      </div>
      <p className="ts4-nho" style={{ marginBottom: 0 }}>Chỉ tiêu cá nhân tính theo người sale chính tại lúc ghi danh; đổi sale sau đó không chuyển chỉ tiêu.</p>
    </Hop>
  );
}

function FormViec({ ct, nhanSu, onDong, onXong }) {
  const trong = [{ nguoi: ct.phu_trach, ten: ct.phu_trach_ten }, ...ct.thanh_vien.filter((x) => x.nguoi !== ct.phu_trach)];
  const duyet = [...trong, ...nhanSu.filter((n) => n.giam_doc && !trong.some((t) => t.nguoi === n.id)).map((n) => ({ nguoi: n.id, ten: n.ten }))];
  const batDau = homNay() > ct.bat_dau ? homNay() : ct.bat_dau;
  // Hạn mặc định: 18:00 ngày hôm sau ngày bắt đầu, không quá ngày kết thúc chiến dịch.
  const mai = new Date(`${batDau}T12:00:00`); mai.setDate(mai.getDate() + 1);
  const hanNgay = [mai.toLocaleDateString("en-CA"), ct.ket_thuc].sort()[0];
  const [f, setF] = useState({ nguoi_lam: "", nguoi_duyet: ct.phu_trach, bat_dau: batDau, han: `${hanNgay}T18:00` });
  const { dang, loi, gui } = useGui(onXong);
  return (
    <Hop tieuDe="Giao nhiệm vụ chiến dịch" dang={dang} onDong={onDong} nutLuu="Giao việc"
         onLuu={() => gui(() => hanhDongChienDich(ct.id, "giao-viec", { ...f, han: f.han ? new Date(f.han).toISOString() : null }))}>
      <Loi loi={loi} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div style={{ gridColumn: "1 / -1" }}>{chu(f, setF, "tieu_de", "Công việc", { required: true })}</div>
        <Field label="Người thực hiện" required>
          <select style={oNhap} value={f.nguoi_lam} onChange={(e) => setF({ ...f, nguoi_lam: e.target.value })}>
            <option value="">— Chọn —</option>
            {trong.map((x) => <option key={x.nguoi} value={x.nguoi}>{x.ten}</option>)}
          </select>
        </Field>
        <Field label="Người duyệt" required hint="Khác người thực hiện">
          <select style={oNhap} value={f.nguoi_duyet} onChange={(e) => setF({ ...f, nguoi_duyet: e.target.value })}>
            {duyet.map((x) => <option key={x.nguoi} value={x.nguoi}>{x.ten}</option>)}
          </select>
        </Field>
        {chu(f, setF, "bat_dau", "Bắt đầu", { type: "date", required: true })}
        {chu(f, setF, "han", "Hạn xử lý", { type: "datetime-local", required: true })}
        <div style={{ gridColumn: "1 / -1" }}>{chu(f, setF, "yeu_cau", "Yêu cầu đầu ra và minh chứng", { dai: true, required: true })}</div>
      </div>
      <p className="ts4-nho" style={{ marginBottom: 0 }}>Việc nằm trong kỳ chiến dịch ({ngayVN(ct.bat_dau)} – {ngayVN(ct.ket_thuc)}). Quá hạn chỉ nhắc, không trừ điểm thi đua.</p>
    </Hop>
  );
}

/** Một nhiệm vụ: xem; người làm nộp minh chứng; người duyệt Đạt / cần bổ sung; người phụ trách huỷ. */
export function HopViecCD({ v, onDong, onXong }) {
  const [f, setF] = useState({ minh_chung: v.minh_chung || "", ket_luan: "dat", nhan_xet: "", ly_do: "" });
  const [huy, setHuy] = useState(false);
  const { dang, loi, gui } = useGui(onXong);
  const kieu = huy ? "huy" : v.co_the_nop ? "nop" : v.co_the_duyet ? "duyet" : null;
  return (
    <Hop tieuDe={v.tieu_de} dang={dang} onDong={onDong} nutLuu={{ nop: "Nộp kiểm duyệt", duyet: "Lưu quyết định", huy: "Huỷ nhiệm vụ" }[kieu]}
         onLuu={kieu ? () => gui(() => hanhDongViecCD(v.id, kieu, f)) : null}>
      <Loi loi={loi} />
      <div className="ts4-kd__trich" style={{ marginBottom: 10 }}>
        <div><b>Yêu cầu:</b> {v.yeu_cau}</div>
        <div className="ts4-nho">{v.chien_dich_ten} · {v.nguoi_lam_ten} → duyệt: {v.nguoi_duyet_ten} · hạn {gioVN(v.han)} · <NhanViecCD v={v} /></div>
        {v.minh_chung && kieu !== "nop" ? <div style={{ marginTop: 6 }}><b>Minh chứng:</b> {v.minh_chung} <span className="ts4-nho">({gioVN(v.nop_luc)})</span></div> : null}
        {v.nhan_xet ? <div style={{ marginTop: 6 }}><b>Nhận xét:</b> {v.nhan_xet}</div> : null}
        {v.ly_do_huy ? <div style={{ marginTop: 6 }}><b>Lý do huỷ:</b> {v.ly_do_huy}</div> : null}
      </div>
      {kieu === "nop" ? chu(f, setF, "minh_chung", "Minh chứng thực hiện", { dai: true, required: true, hint: "Kết quả, đường dẫn ảnh / tài liệu…" }) : null}
      {kieu === "duyet" ? (
        <div style={{ display: "grid", gap: 12 }}>
          <Field label="Quyết định" required>
            <select style={oNhap} value={f.ket_luan} onChange={(e) => setF({ ...f, ket_luan: e.target.value })}>
              <option value="dat">Đạt</option><option value="bo_sung">Yêu cầu bổ sung</option>
            </select>
          </Field>
          {chu(f, setF, "nhan_xet", f.ket_luan === "bo_sung" ? "Cần bổ sung gì" : "Nhận xét", { dai: true, required: f.ket_luan === "bo_sung" })}
        </div>
      ) : null}
      {kieu === "huy" ? chu(f, setF, "ly_do", "Lý do huỷ", { dai: true, required: true }) : null}
      {v.co_the_huy && !huy ? <button type="button" className="ts4-btn ts4-btn--nho" style={{ marginTop: 10 }} onClick={() => setHuy(true)}>Huỷ nhiệm vụ này…</button> : null}
    </Hop>
  );
}

/** Danh sách nhiệm vụ (dùng ở tab này và nhóm "Chiến dịch" của tab Công việc). */
export function DsViecCD({ ds, onMo, hienCD }) {
  if (!ds.length) return <div className="ts4-trong">Chưa có nhiệm vụ trong phạm vi này.</div>;
  return ds.map((v) => (
    <div key={v.id} className="ts4-viec">
      <div><div className="ts4-viec__ten">{v.tieu_de}</div>
        <div className="ts4-viec__phu">{hienCD ? `${v.chien_dich_ten} · ` : ""}{v.nguoi_lam_ten} → {v.nguoi_duyet_ten}</div></div>
      <div className="ts4-viec__ai"><div className={v.qua_han ? "ts4-tre" : "ts4-viec__phu"}>{gioVN(v.han)}</div></div>
      <div><NhanViecCD v={v} /></div>
      <button type="button" className={`ts4-btn ts4-btn--nho${v.co_the_nop || v.co_the_duyet ? " ts4-btn--chinh" : ""}`} onClick={() => onMo(v)}>
        {v.co_the_nop ? "Thực hiện" : v.co_the_duyet ? "Kiểm duyệt" : "Xem việc"}
      </button>
    </div>
  ));
}

function HopDuyetCD({ ct, onDong, onXong }) {
  const [f, setF] = useState({ ket_luan: "duyet", nhan_xet: "" });
  const { dang, loi, gui } = useGui(onXong);
  return (
    <Hop tieuDe={`Phê duyệt · ${ct.ten}`} dang={dang} onDong={onDong} nutLuu="Lưu quyết định" onLuu={() => gui(() => hanhDongChienDich(ct.id, "duyet", f))}>
      <Loi loi={loi} />
      <p className="ts4-nho" style={{ marginTop: 0 }}>{ct.nguoi_tao_ten} gửi lúc {gioVN(ct.gui_luc)} · chỉ tiêu {ct.muc_tieu} HS mới · {ngayVN(ct.bat_dau)} – {ngayVN(ct.ket_thuc)}</p>
      <div style={{ display: "grid", gap: 12 }}>
        <Field label="Quyết định" required>
          <select style={oNhap} value={f.ket_luan} onChange={(e) => setF({ ...f, ket_luan: e.target.value })}>
            <option value="duyet">Phê duyệt — chiến dịch bắt đầu thực hiện</option><option value="tra_lai">Trả lại để sửa</option>
          </select>
        </Field>
        {chu(f, setF, "nhan_xet", f.ket_luan === "tra_lai" ? "Lý do trả lại" : "Nhận xét", { dai: true, required: f.ket_luan === "tra_lai" })}
      </div>
    </Hop>
  );
}

function HopLyDo({ tieuDe, moTa, nhan, nutLuu, onGui, onDong, onXong, batBuoc = true }) {
  const [f, setF] = useState({ ly_do: "" });
  const { dang, loi, gui } = useGui(onXong);
  return (
    <Hop tieuDe={tieuDe} dang={dang} onDong={onDong} nutLuu={nutLuu} onLuu={() => gui(() => onGui(f))}>
      <Loi loi={loi} />
      {moTa ? <p style={{ marginTop: 0, fontSize: 13.5 }}>{moTa}</p> : null}
      {nhan ? chu(f, setF, "ly_do", nhan, { dai: true, required: batBuoc }) : null}
    </Hop>
  );
}

const Kpi = ({ nhan, so, phu, thanh }) => (
  <div className="ts4-khung ts4-kpi">
    <div className="ts4-kpi__dau"><span>{nhan}</span></div>
    <div className="ts4-kpi__so ts4-so">{so}</div>
    {thanh != null ? <div className="ts4-thanh__ray ts4-thanh__ray--xanh"><i style={{ width: `${Math.min(100, thanh)}%` }} /></div> : null}
    <div className="ts4-kpi__phu">{phu}</div>
  </div>
);

export default function TabChienDich({ lan, onMoHoSo }) {
  const [thamSo, setThamSo] = useSearchParams();
  const id = thamSo.get("cd") || "";
  const [dl, setDl] = useState(null);
  const [loi, setLoi] = useState("");
  const [hop, setHop] = useState(null);
  const tai = useCallback((bo = { v: false }) => {
    setLoi("");
    layChienDich(id ? { id } : {}).then((d) => { if (!bo.v) setDl(d); })
      .catch((e) => { if (!bo.v) setLoi(loiTuyenSinh(e, "Không tải được chiến dịch.")); });
  }, [id]);
  useEffect(() => { const bo = { v: false }; tai(bo); return () => { bo.v = true; }; }, [tai, lan]);   // bỏ phản hồi cũ khi đổi chiến dịch nhanh
  const chon = (cd) => setThamSo({ tab: "muc-tieu", ...(cd ? { cd: String(cd) } : {}) }, { replace: true });
  const xong = (moi) => {
    setHop(null);
    if (moi?.id && String(moi.id) !== id && moi.thanh_vien) chon(moi.id);
    else tai();
  };
  const dong = () => setHop(null);
  const ct = dl?.chi_tiet;
  const q = ct?.quyen || {};
  const nhanSu = dl?.nhan_su || [];

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="ts4-khung">
        <div className="ts4-khung__dau">
          <div><h2>Chiến dịch tuyển sinh</h2><p>Kế hoạch theo thời gian, chỉ tiêu học sinh mới, người chịu trách nhiệm và kết quả theo từng nhân sự</p></div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {dl?.ds?.length ? (
              <select style={{ ...oNhap, width: "auto", minWidth: 240 }} value={ct?.id || ""} onChange={(e) => chon(e.target.value)} aria-label="Chọn chiến dịch">
                {dl.ds.map((c) => <option key={c.id} value={c.id}>{c.ten} · {c.trang_thai_ten}</option>)}
              </select>
            ) : null}
            {dl?.quyen?.lap ? <button type="button" className="ts4-btn ts4-btn--chinh" onClick={() => setHop({ k: "lap" })}>+ Lập chiến dịch</button> : null}
          </div>
        </div>
        {loi ? <div className="ts4-trong" style={{ color: "#A6281F" }}>{loi}</div> : null}
        {dl?.cho_toi_duyet?.length ? (
          <div className="ts4-khung__than">
            {dl.cho_toi_duyet.map((c) => (
              <div key={c.id} className="ts4-viec">
                <div><div className="ts4-viec__ten">{c.ten}</div><div className="ts4-viec__phu">Chờ bạn phê duyệt · {c.phu_trach_ten} · chỉ tiêu {c.muc_tieu}</div></div>
                <div /><div><Nhan tone="vang">Chờ phê duyệt</Nhan></div>
                <button type="button" className="ts4-btn ts4-btn--chinh ts4-btn--nho" onClick={() => chon(c.id)}>Mở</button>
              </div>
            ))}
          </div>
        ) : null}
        {!dl ? <div className="ts4-trong">Đang tải…</div> : !ct ? (
          <div className="ts4-trong">Chưa có chiến dịch nào{dl.quyen.lap ? " — bấm “+ Lập chiến dịch” để bắt đầu." : "."}</div>
        ) : null}
      </section>

      {ct ? (
        <>
          <section className="ts4-khung">
            <div className="ts4-khung__dau">
              <div>
                <p className="ts4-eyebrow">Kế hoạch tuyển sinh</p>
                <h2>{ct.ten} <Nhan tone={TONE_CD[ct.trang_thai]}>{ct.trang_thai_ten}</Nhan></h2>
                <p>{ngayVN(ct.bat_dau)} – {ngayVN(ct.ket_thuc)} · {ct.chuong_trinh || "Tất cả chương trình"} · Phụ trách: <b>{ct.phu_trach_ten}</b></p>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                {q.gui ? <button type="button" className="ts4-btn ts4-btn--chinh" onClick={() => setHop({ k: "gui" })}>{q.tu_chay ? "Cho chạy chiến dịch" : "Gửi phê duyệt"}</button> : null}
                {q.duyet ? <button type="button" className="ts4-btn ts4-btn--chinh" onClick={() => setHop({ k: "duyet" })}>Phê duyệt</button> : null}
                {q.giao_viec ? <button type="button" className="ts4-btn ts4-btn--chinh" onClick={() => setHop({ k: "viec" })}>Giao việc</button> : null}
                {q.sua ? <button type="button" className="ts4-btn" onClick={() => setHop({ k: "sua" })}>Điều chỉnh kế hoạch</button> : null}
                {q.chot ? <button type="button" className="ts4-btn" onClick={() => setHop({ k: "chot" })}>Chốt chiến dịch</button> : null}
              </div>
            </div>
            <div className="ts4-khung__than">
              {ct.trang_thai === "nhap" && ct.nhan_xet_duyet ? (
                <div className="ts4-kd__thieu" style={{ marginBottom: 10 }}><b>Bị trả lại:</b> {ct.nhan_xet_duyet}</div>) : null}
              {ct.trang_thai === "cho_duyet" ? <p className="ts4-nho" style={{ marginTop: 0 }}>Đã gửi phê duyệt lúc {gioVN(ct.gui_luc)} — chờ super admin.</p> : null}
              {ct.trang_thai === "da_chot" ? <p className="ts4-nho" style={{ marginTop: 0 }}>Đã chốt bởi {ct.chot_boi_ten} lúc {gioVN(ct.chot_luc)} — số liệu cố định, chỉ xem.</p> : null}
              <div style={{ whiteSpace: "pre-wrap", fontSize: 13.5 }}>{ct.ke_hoach}</div>
            </div>
          </section>

          <div className="ts4-kpis">
            <Kpi nhan="Chỉ tiêu học sinh mới" so={`${ct.dat}/${ct.muc_tieu}`} thanh={phanTram(ct.dat, ct.muc_tieu)} phu={`${phanTram(ct.dat, ct.muc_tieu)}% · đã ghi danh trong kỳ`} />
            <Kpi nhan="Đã phân bổ / còn lại" so={`${ct.da_phan_bo} / ${Math.max(0, ct.muc_tieu - ct.da_phan_bo)}`} phu="Chỉ tiêu cá nhân" />
            <Kpi nhan="Hồ sơ trong chiến dịch" so={ct.moc?.ho_so ?? 0} phu={`${ct.moc?.moi ?? 0} học sinh mới · ${ct.moc?.dang_mo ?? 0} đang mở`} />
            <Kpi nhan="Đã demo / đã ghi danh" so={`${ct.moc?.da_demo ?? 0} / ${ct.moc?.ghi_danh ?? 0}`} phu="Mọi hồ sơ gắn chiến dịch" />
          </div>

          <div className="ts4-luoi">
            <div className="ts4-cot">
              <section className="ts4-khung">
                <div className="ts4-khung__dau">
                  <div><h2>Phân vai & chỉ tiêu</h2><p>Chỉ tiêu cá nhân đếm theo sale chính lúc ghi danh; QLĐT kiểm duyệt, không tự ghi nhận sale</p></div>
                  {q.sua ? <button type="button" className="ts4-btn ts4-btn--chinh ts4-btn--nho" onClick={() => setHop({ k: "tv" })}>Phân công nhân sự</button> : null}
                </div>
                {!ct.thanh_vien.length ? <div className="ts4-trong">Chưa phân công ai.</div> : ct.thanh_vien.map((tv) => (
                  <div key={tv.nguoi} className="ts4-viec">
                    <div><div className="ts4-viec__ten">{tv.ten} <span className="ts4-nho">· {tv.vai}</span></div><div className="ts4-viec__phu" style={{ whiteSpace: "pre-wrap" }}>{tv.vai_tro}</div></div>
                    <div className="ts4-viec__ai" style={{ minWidth: 120 }}>
                      {tv.chi_tieu ? (<><div><b>{tv.dat}/{tv.chi_tieu}</b> HS mới</div>
                        <div className="ts4-thanh__ray ts4-thanh__ray--xanh"><i style={{ width: `${Math.min(100, phanTram(tv.dat, tv.chi_tieu))}%` }} /></div></>)
                        : <div className="ts4-viec__phu">Không giao chỉ tiêu{tv.dat ? ` · đạt ${tv.dat}` : ""}</div>}
                    </div>
                    <div />
                    {q.sua ? (
                      <span style={{ display: "flex", gap: 6 }}>
                        <button type="button" className="ts4-btn ts4-btn--nho" onClick={() => setHop({ k: "tv", tv })}>Điều chỉnh</button>
                        <button type="button" className="ts4-btn ts4-btn--nho" onClick={() => setHop({ k: "go", tv })}>Gỡ</button>
                      </span>) : <span />}
                  </div>
                ))}
                {ct.theo_nguoi.filter((x) => !x.thanh_vien).map((x) => (
                  <div key={`n${x.nguoi}`} className="ts4-viec">
                    <div><div className="ts4-viec__ten">{x.ten}</div><div className="ts4-viec__phu">Sale chính ngoài danh sách phân công</div></div>
                    <div className="ts4-viec__ai"><b>{x.dat}</b> HS mới</div><div /><span />
                  </div>
                ))}
              </section>

              <section className="ts4-khung">
                <div className="ts4-khung__dau">
                  <div><h2>Đối soát kết quả</h2><p>Học sinh mới gắn chiến dịch, ghi danh trong kỳ — mỗi em tính một lần</p></div>
                  <span className="ts4-nhan">{ct.hoc_sinh_dat.length} học sinh</span>
                </div>
                {ct.hoc_sinh_dat.length ? (
                  <div className="ts4-bang-boc">
                    <table className="ts4-bang">
                      <thead><tr><th>Học sinh</th><th>Sale chính lúc ghi danh</th><th>Ghi danh</th><th /></tr></thead>
                      <tbody>
                        {ct.hoc_sinh_dat.map((x) => (
                          <tr key={x.id} className="ts4-bam" onClick={() => onMoHoSo(x.id)}>
                            <td><b>{x.ho_ten}</b><div className="ts4-nho">{x.ma}</div></td>
                            <td>{x.sale_ten}</td>
                            <td style={{ whiteSpace: "nowrap" }}>{gioVN(x.luc)}</td>
                            <td style={{ textAlign: "right" }}><button type="button" className="ts4-btn ts4-btn--nho">Mở hồ sơ</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <div className="ts4-trong">Chưa có học sinh mới ghi danh trong kỳ.</div>}
                <p className="ts4-ghi-chu" style={{ padding: "0 20px 16px" }}>Đợt 4 sẽ đổi mốc tính sang “thực thu hợp lệ ≥ 50% học phí”.</p>
              </section>
            </div>

            <div className="ts4-cot ts4-cot--phai">
              <section className="ts4-khung">
                <div className="ts4-khung__dau">
                  <div><h2>Tiến độ công việc</h2><p>Người làm · hạn · minh chứng · người duyệt</p></div>
                </div>
                <DsViecCD ds={ct.viec} onMo={(v) => setHop({ k: "xem-viec", v })} />
              </section>
              {ct.nhat_ky.length ? (
                <section className="ts4-khung">
                  <div className="ts4-khung__dau"><div><h2>Lịch sử chiến dịch</h2></div></div>
                  <div className="ts4-khung__than" style={{ display: "grid", gap: 8 }}>
                    {ct.nhat_ky.slice(0, 30).map((n, i) => (
                      <div key={i} style={{ fontSize: 13 }}><div>{n.noi_dung}</div><div className="ts4-nho">{n.nguoi} · {gioVN(n.luc)}</div></div>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          </div>
        </>
      ) : null}

      {!ct && dl ? (
        <section className="ts4-khung ts4-chua-mo">
          <span className="ts4-avatar ts4-avatar--lon" style={{ margin: "0 auto" }}><Ico ten="cot" /></span>
          <h2>Chưa có chiến dịch trong phạm vi của bạn</h2>
          <p>Quản lý cơ sở lập chiến dịch và gửi super admin phê duyệt; thành viên được phân công sẽ thấy chiến dịch và chỉ tiêu của mình ở đây.</p>
        </section>
      ) : null}

      {hop?.k === "lap" ? <FormChienDich nhanSu={nhanSu} giamDoc={dl?.quyen?.giam_doc} onDong={dong} onXong={(c) => { setHop(null); chon(c.id); }} /> : null}
      {hop?.k === "sua" ? <FormChienDich ct={ct} nhanSu={nhanSu} giamDoc={dl?.quyen?.giam_doc} onDong={dong} onXong={xong} /> : null}
      {hop?.k === "tv" ? <FormThanhVien ct={ct} tv={hop.tv} nhanSu={nhanSu} onDong={dong} onXong={xong} /> : null}
      {hop?.k === "viec" ? <FormViec ct={ct} nhanSu={nhanSu} onDong={dong} onXong={xong} /> : null}
      {hop?.k === "xem-viec" ? <HopViecCD v={hop.v} onDong={dong} onXong={xong} /> : null}
      {hop?.k === "duyet" ? <HopDuyetCD ct={ct} onDong={dong} onXong={xong} /> : null}
      {hop?.k === "gui" ? (
        <HopLyDo tieuDe={q.tu_chay ? "Cho chạy chiến dịch" : "Gửi phê duyệt"} nutLuu="Xác nhận" onDong={dong} onXong={xong}
                 moTa={q.tu_chay ? "Chiến dịch bắt đầu thực hiện ngay." : "Sau khi gửi, kế hoạch bị khoá cho tới khi super admin phê duyệt hoặc trả lại."}
                 onGui={() => hanhDongChienDich(ct.id, "gui", {})} />) : null}
      {hop?.k === "chot" ? (
        <HopLyDo tieuDe="Chốt chiến dịch" nutLuu="Chốt" onDong={dong} onXong={xong}
                 moTa={`Chốt với kết quả ${ct.dat}/${ct.muc_tieu} học sinh mới. Sau khi chốt số liệu cố định, không sửa / phân công / giao việc nữa; nhiệm vụ còn mở sẽ tự huỷ.`}
                 onGui={() => hanhDongChienDich(ct.id, "chot", {})} />) : null}
      {hop?.k === "go" ? (
        <HopLyDo tieuDe={`Gỡ ${hop.tv.ten} khỏi chiến dịch`} nhan="Lý do" nutLuu="Gỡ" onDong={dong} onXong={xong}
                 onGui={(f) => hanhDongChienDich(ct.id, "go-thanh-vien", { nguoi: hop.tv.nguoi, ly_do: f.ly_do })} />) : null}
    </div>
  );
}
