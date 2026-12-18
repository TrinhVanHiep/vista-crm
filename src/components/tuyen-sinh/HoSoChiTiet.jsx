import { useCallback, useEffect, useState } from "react";
import { Button, Card, Field, Modal } from "../../ui";
import { listClassroomsAll } from "../../services/calendarService";
import {
  chuanBiDemo, ghiKetQuaDemo, hanhDongHoSo, layChiTietHoSo, loiTuyenSinh, suaHoSoTuyenSinh,
} from "../../services/tuyenSinhService";
import { NhanDemo, NhanTT, NhanTrangThai, gioVN, kyHieu, ngayVN, o, oDau, oNhap } from "./dung-chung";
import { BangViec, HopViec } from "./CongViec";
import { DiemKyNang, HopCong, KhoiKiemDuyet } from "./KiemDuyet";
import { HopXacNhanGhiDanh, KhoiGhiDanh } from "./GhiDanh";
import { KhoiChamSoc } from "./ChamSoc";

/**
 * Hồ sơ & điều phối (tab 03, giai đoạn 1): thông tin học sinh, trạng thái + bước tiếp, đội ngũ phụ trách, kết quả
 * đầu vào, lịch demo, nhật ký. Mọi luật (bước nào đi được, khi nào cần lý do / ngày hẹn / nhận xét) do máy chủ quyết
 * định — tuyen_sinh/services.py; màn này chỉ hỏi đủ thông tin rồi gửi.
 */

const Dong = ({ nhan, children }) => (
  <div style={{ display: "flex", gap: 10, padding: "5px 0", fontSize: 13.5 }}>
    <span style={{ width: 132, color: "#5B616B", flexShrink: 0 }}>{nhan}</span>
    <span style={{ fontWeight: 600, minWidth: 0, wordBreak: "break-word" }}>{children || "—"}</span>
  </div>
);

const TRUONG = [["ho_ten", "Họ tên học sinh"], ["khoi_lop", "Lớp đang học"], ["phu_huynh", "Phụ huynh"], ["sdt", "Số điện thoại"],
  ["email", "Email"], ["chuong_trinh", "Chương trình quan tâm"], ["nguoi_gioi_thieu", "Người giới thiệu"]];

/**
 * Sáu bước theo giao diện V4.4, gắn với cổng kiểm duyệt (đợt 2): Tiếp nhận = G0, Đầu vào = G1, Học demo = G2 + G3,
 * Tư vấn = G4, Ghi danh = G5 + đã ghi danh. Bước xong khi mọi cổng của nó đã duyệt; có cổng bị trả lại / cần duyệt lại thì
 * đỏ; đang chờ duyệt thì vàng. "Chăm sóc" (đợt 5): xong khi G8 đã duyệt và đã ghi gửi phụ huynh D+30.
 */
const BUOC = [["Tiếp nhận", ["G0"]], ["Đầu vào", ["G1"]], ["Học demo", ["G2", "G3"]], ["Tư vấn", ["G4"]], ["Ghi danh", ["G5"]]];
function buocHoSo(h) {
  const tt = Object.fromEntries((h.kiem_duyet || []).map((g) => [g.cong, g.trang_thai]));
  let daChon = h.trang_thai === "luu_tru";
  const kq = BUOC.map(([ten, cong]) => {
    const xong = cong.every((c) => tt[c] === "da_duyet") && (ten !== "Ghi danh" || h.trang_thai === "da_ghi_danh");
    if (xong) return { ten, tt: "xong" };
    const loi = cong.some((c) => ["tra_lai", "can_duyet_lai"].includes(tt[c]));
    const cho = cong.some((c) => tt[c] === "cho_duyet");
    if (!daChon) { daChon = true; return { ten, tt: loi ? "loi" : cho ? "cho" : "dang" }; }
    return { ten, tt: loi ? "loi" : cho ? "cho" : "" };
  });
  const cs = h.cham_soc;
  if (!cs) return [...kq, { ten: "Chăm sóc", tt: "" }];
  const ttCs = Object.fromEntries(cs.cong.map((g) => [g.cong, g.trang_thai]));
  const loiCs = Object.values(ttCs).some((t) => ["tra_lai", "can_duyet_lai"].includes(t));
  const choCs = Object.values(ttCs).includes("cho_duyet");
  return [...kq, { ten: "Chăm sóc", tt: cs.xong ? "xong" : loiCs ? "loi" : choCs ? "cho" : "dang" }];
}

const TRONG = { fontSize: 13, color: "#5B616B" };export default function HoSoChiTiet({ id, danhMuc, toiId, onDong, onDoi, khung = false }) {
  const [hopViec, setHopViec] = useState(null);   // {kieu, viec} — báo xong / huỷ / giao lại một việc
  const [h, setH] = useState(null);
  const [loi, setLoi] = useState("");
  const [dang, setDang] = useState(false);
  const [hop, setHop] = useState(null); // {kieu, ...} — hộp thoại con đang mở
  const [f, setF] = useState({});
  const [lop, setLop] = useState([]);
  const [cong, setCong] = useState(null);         // cổng kiểm duyệt đang mở
  const [moGhiDanh, setMoGhiDanh] = useState(false);   // V4.4 đợt 4: xác nhận ghi danh (học sinh + lớp + học phí lộ trình)

  const tai = useCallback(() => {
    if (!id) return;
    setLoi("");
    layChiTietHoSo(id).then(setH).catch((e) => setLoi(loiTuyenSinh(e, "Không tải được hồ sơ.")));
  }, [id]);
  useEffect(() => { setH(null); tai(); }, [tai]);
  useEffect(() => { listClassroomsAll().then((ds) => setLop(Array.isArray(ds) ? ds : [])).catch(() => setLop([])); }, []);

  if (!id) return null;
  const nhanSu = danhMuc?.nhan_su || [];
  const suaDuoc = !!h?.quyen?.sua;
  const moHop = (kieu, banDau = {}) => { setLoi(""); setF(banDau); setHop({ kieu }); };

  const gui = async (viec) => {
    setDang(true); setLoi("");
    try {
      const moi = await viec();
      setH(moi); setHop(null); onDoi?.();
    } catch (e) {
      setLoi(loiTuyenSinh(e, "Không thực hiện được."));
    } finally {
      setDang(false);
    }
  };

  const chonNhanSu = (khoa, nhan) => (
    <Field label={nhan} required>
      <select style={oNhap} value={f[khoa] || ""} onChange={(e) => setF({ ...f, [khoa]: e.target.value })}>
        <option value="">— Chọn nhân sự —</option>
        {nhanSu.map((n) => <option key={n.id} value={n.id}>{n.ten} · {n.vai}</option>)}
      </select>
    </Field>
  );
  const oChu = (khoa, nhan, them = {}) => (
    <Field label={nhan} {...(them.batBuoc ? { required: true } : {})}>
      {them.nhieuDong
        ? <textarea style={{ ...oNhap, minHeight: 84 }} value={f[khoa] || ""} onChange={(e) => setF({ ...f, [khoa]: e.target.value })} />
        : <input style={oNhap} type={them.kieu || "text"} value={f[khoa] || ""} onChange={(e) => setF({ ...f, [khoa]: e.target.value })} />}
    </Field>
  );

  const kd = h?.danh_muc_kd || {};
  const ttCong = Object.fromEntries((h?.kiem_duyet || []).map((g) => [g.cong, g.trang_thai]));
  const chon = (khoa, nhan, ds, batBuoc = true) => (
    <Field label={nhan} {...(batBuoc ? { required: true } : {})}>
      <select style={oNhap} value={f[khoa] || ""} onChange={(e) => setF({ ...f, [khoa]: e.target.value })}>
        <option value="">— Chọn —</option>
        {ds.map((x) => <option key={x.ma} value={x.ma}>{x.ten}</option>)}
      </select>
    </Field>
  );
  const HOP = {
    "chan-dung": {
      tieuDe: "Chân dung đầu vào",
      than: (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 12 }}>
            {oChu("bai", "Bài kiểm tra / nguồn bài làm")}
            {oChu("ngay", "Ngày làm", { kieu: "date" })}
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Điểm từng kỹ năng (%) — kỹ năng chưa đo để trống = N/A</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
              {(kd.ky_nang || []).map((k) => (
                <Field key={k.ma} label={k.ten}>
                  <input style={oNhap} type="number" min="0" max="100" value={f.ky_nang?.[k.ma] ?? ""}
                         onChange={(e) => setF({ ...f, ky_nang: { ...(f.ky_nang || {}), [k.ma]: e.target.value } })} />
                </Field>
              ))}
            </div>
          </div>
          {oChu("muc_tieu", "Mục tiêu và nhu cầu học", { nhieuDong: true, batBuoc: true })}
          {oChu("minh_chung", "Minh chứng, điểm mạnh và hạn chế", { nhieuDong: true, batBuoc: true })}
          {oChu("ho_tro", "Định hướng demo và hỗ trợ", { nhieuDong: true, batBuoc: true })}
          <p style={{ ...TRONG, margin: 0 }}>Lưu xong, mở mục Kiểm duyệt › G1 để gửi QLĐT duyệt. Sửa chân dung đã duyệt thì G1 cần duyệt lại.</p>
        </>
      ),
      luu: () => gui(() => hanhDongHoSo(id, "chan-dung", f)),
    },
    "chuan-bi": {
      tieuDe: "Chuẩn bị buổi demo",
      than: oChu("chuan_bi", "Nội dung chuẩn bị và tiêu chí quan sát (vd. hiểu hướng dẫn, phản xạ nói, nhiệm vụ lớp)", { nhieuDong: true, batBuoc: true }),
      luu: () => gui(() => chuanBiDemo(f.demo, { chuan_bi: f.chuan_bi })),
    },
    "phuong-an": {
      tieuDe: "Phương án xếp lớp",
      than: (
        <>
          <Field label="Lớp đề xuất" required>
            <select style={oNhap} value={f.classroom || ""} onChange={(e) => setF({ ...f, classroom: e.target.value })}>
              <option value="">— Chọn lớp —</option>
              {lop.filter((l) => !["completed", "closed", "dissolved"].includes(l.status)).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </Field>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
            {chon("hinh_thuc", "Hình thức", kd.hinh_thuc || [])}
            {oChu("ngay_bat_dau", "Ngày học đầu dự kiến", { kieu: "date", batBuoc: true })}
            {oChu("so_buoi", "Số buổi", { kieu: "number", batBuoc: true })}
          </div>
          {oChu("muc_tieu", "Mục tiêu, căn cứ phù hợp chương trình", { nhieuDong: true, batBuoc: true })}
          {oChu("ho_tro", "Phương án hỗ trợ cá nhân", { nhieuDong: true, batBuoc: true })}
          <p style={{ ...TRONG, margin: 0 }}>Học phí, giảm trừ lập ở đợt 4 (Ghi danh). Phương án gửi QLĐT duyệt ở G4.</p>
        </>
      ),
      luu: () => gui(() => hanhDongHoSo(id, "phuong-an", f)),
    },
    "tu-van": {
      tieuDe: "Phản hồi của phụ huynh về phương án lớp",
      than: (
        <>
          {chon("phan_hoi", "Phụ huynh", kd.phan_hoi || [])}
          {oChu("ghi_chu", "Ghi chú (không bắt buộc)", { nhieuDong: true })}
          <p style={{ ...TRONG, margin: 0 }}>G5 cần phụ huynh “Đồng ý lộ trình” đúng phương án lớp đã được duyệt ở G4.</p>
        </>
      ),
      luu: () => gui(() => hanhDongHoSo(id, "tu-van", f)),
    },
    "trang-thai": {
      tieuDe: `Chuyển sang “${f.ten || ""}”`,
      than: (
        <>
          {f.trang_thai === "can_nhac" ? oChu("hen_lai", "Ngày hẹn chăm sóc lại", { kieu: "date", batBuoc: true }) : null}
          {oChu("ly_do", f.trang_thai === "luu_tru" ? "Lý do lưu trữ" : "Ghi chú (không bắt buộc)", { nhieuDong: true, batBuoc: f.trang_thai === "luu_tru" })}
          {f.trang_thai === "da_ghi_danh" ? (
            <p style={{ fontSize: 13, color: "#5B616B", margin: 0 }}>
              Hiện chỉ đánh dấu hồ sơ đã ghi danh (cần G5 đã duyệt). Lập khoản học phí và ghi nhận thu vẫn làm ở Tài chính ›
              Học phí &amp; Công nợ (nút “Đăng ký học”); nối tự động ở đợt 4.
            </p>
          ) : null}
        </>
      ),
      luu: () => gui(() => hanhDongHoSo(id, "trang-thai", { trang_thai: f.trang_thai, hen_lai: f.hen_lai, ly_do: f.ly_do })),
    },
    "phan-cong": {
      tieuDe: h?.sale_chinh ? "Chuyển người sale chính" : "Phân công người sale chính",
      than: (
        <>
          {chonNhanSu("nguoi", "Người sale chính")}
          {oChu("ly_do", h?.sale_chinh ? "Lý do bàn giao" : "Ghi chú (không bắt buộc)", { nhieuDong: true, batBuoc: !!h?.sale_chinh })}
        </>
      ),
      luu: () => gui(() => hanhDongHoSo(id, "phan-cong", { nguoi: f.nguoi, ly_do: f.ly_do })),
    },
    "lien-quan": {
      tieuDe: "Thêm người liên quan",
      than: (
        <>
          {chonNhanSu("nguoi", "Nhân sự")}
          <Field label="Vai trong hồ sơ" required>
            <select style={oNhap} value={f.vai || ""} onChange={(e) => setF({ ...f, vai: e.target.value })}>
              <option value="">— Chọn vai —</option>
              {(danhMuc?.vai_lien_quan || []).map((v) => <option key={v.ma} value={v.ma}>{v.ten}</option>)}
            </select>
          </Field>
        </>
      ),
      luu: () => gui(() => hanhDongHoSo(id, "lien-quan", { nguoi: f.nguoi, vai: f.vai })),
    },
    "dau-vao": {
      tieuDe: "Kết quả đầu vào",
      than: (
        <>
          {oChu("diem", "Điểm (0–100)", { kieu: "number" })}
          {oChu("nhan_xet", "Nhận xét của giáo viên đánh giá", { nhieuDong: true })}
        </>
      ),
      luu: () => gui(() => hanhDongHoSo(id, "dau-vao", { diem: f.diem, nhan_xet: f.nhan_xet })),
    },
    "ghi-chu": {
      tieuDe: "Ghi nhận liên hệ / ghi chú",
      than: oChu("noi_dung", "Nội dung (vd. đã gọi phụ huynh, hẹn tư vấn thứ Bảy)", { nhieuDong: true, batBuoc: true }),
      luu: () => gui(() => hanhDongHoSo(id, "ghi-chu", { noi_dung: f.noi_dung })),
    },
    "dat-demo": {
      tieuDe: "Xếp lịch demo",
      than: (
        <>
          <Field label="Hình thức" required>
            <select style={oNhap} value={f.kieu || "rieng"} onChange={(e) => setF({ ...f, kieu: e.target.value })}>
              <option value="rieng">Demo 1-1</option>
              <option value="lop_co_san">Vào lớp có sẵn</option>
            </select>
          </Field>
          {f.kieu === "lop_co_san" ? (
            <Field label="Lớp" required>
              <select style={oNhap} value={f.classroom || ""} onChange={(e) => setF({ ...f, classroom: e.target.value })}>
                <option value="">— Chọn lớp —</option>
                {lop.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </Field>
          ) : null}
          {oChu("bat_dau", "Ngày giờ demo", { kieu: "datetime-local", batBuoc: true })}
          {chonNhanSu("giao_vien", "Giáo viên demo")}
          {oChu("ghi_chu", "Ghi chú (phòng, nội dung chuẩn bị…)")}
        </>
      ),
      luu: () => gui(() => hanhDongHoSo(id, "dat-demo", { kieu: f.kieu || "rieng", classroom: f.classroom, bat_dau: f.bat_dau,
        giao_vien: f.giao_vien, ghi_chu: f.ghi_chu })),
    },
    "ket-qua-demo": {
      tieuDe: "Kết quả demo",
      than: (
        <>
          <Field label="Kết quả" required>
            <select style={oNhap} value={f.ket_qua || "co_mat"} onChange={(e) => setF({ ...f, ket_qua: e.target.value })}>
              <option value="co_mat">Học sinh có mặt</option>
              <option value="vang">Vắng</option>
              <option value="huy">Huỷ lịch</option>
            </select>
          </Field>
          {(f.ket_qua || "co_mat") === "co_mat" ? oChu("diem", "Điểm đánh giá (0–10, không bắt buộc)", { kieu: "number" }) : null}
          {(f.ket_qua || "co_mat") === "co_mat" ? chon("ket_luan", "Kết luận đề xuất", kd.ket_luan_demo || []) : null}
          {oChu("danh_gia", (f.ket_qua || "co_mat") === "co_mat" ? "Nhận xét của giáo viên sau demo" : "Ghi chú", {
            nhieuDong: true, batBuoc: (f.ket_qua || "co_mat") === "co_mat" })}
        </>
      ),
      luu: () => gui(() => ghiKetQuaDemo(f.demo, { ket_qua: f.ket_qua || "co_mat", diem: f.diem, danh_gia: f.danh_gia, ket_luan: f.ket_luan })),
    },
    "giao-viec": {
      tieuDe: "Giao việc trên hồ sơ này",
      than: (
        <>
          {oChu("tieu_de", "Việc cần làm", { batBuoc: true })}
          {chonNhanSu("nguoi_lam", "Người làm")}
          {oChu("han", "Hạn", { kieu: "datetime-local", batBuoc: true })}
          {oChu("mo_ta", "Ghi chú (không bắt buộc)", { nhieuDong: true })}
        </>
      ),
      luu: () => gui(() => hanhDongHoSo(id, "giao-viec", { tieu_de: f.tieu_de, nguoi_lam: f.nguoi_lam, mo_ta: f.mo_ta,
        han: f.han ? new Date(f.han).toISOString() : null })),
    },
    "sua": {
      tieuDe: "Sửa thông tin hồ sơ",
      than: (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {TRUONG.map(([k, n]) => <div key={k}>{oChu(k, n, { batBuoc: k === "ho_ten" })}</div>)}
            {oChu("ngay_sinh", "Ngày sinh", { kieu: "date" })}
            <Field label="Nguồn">
              <select style={oNhap} value={f.nguon || "khac"} onChange={(e) => setF({ ...f, nguon: e.target.value })}>
                {(danhMuc?.nguon || []).map((n) => <option key={n.ma} value={n.ma}>{n.ten}</option>)}
              </select>
            </Field>
          </div>
          {oChu("ghi_chu", "Ghi chú", { nhieuDong: true })}
          {h?.trang_thai !== "da_ghi_danh" ? (
            <Field label="Loại học sinh" hint="Chỉ học sinh mới tính chỉ tiêu chiến dịch">
              <select style={oNhap} value={f.loai_hoc_sinh || "moi"} onChange={(e) => setF({ ...f, loai_hoc_sinh: e.target.value })}>
                {(danhMuc?.loai_hoc_sinh || []).map((n) => <option key={n.ma} value={n.ma}>{n.ten}</option>)}
              </select>
            </Field>
          ) : null}
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13.5 }}>
            <input type="checkbox" checked={!!f.ph_dong_y} onChange={(e) => setF({ ...f, ph_dong_y: e.target.checked })} />
            Phụ huynh đồng ý cung cấp thông tin cho trung tâm
          </label>
        </>
      ),
      luu: () => gui(() => suaHoSoTuyenSinh(id, f)),
    },
    "chien-dich": {
      tieuDe: "Chiến dịch của hồ sơ",
      than: (
        <>
          <Field label="Chiến dịch" hint="Chỉ chọn được chiến dịch đang thực hiện; đổi được tới khi ghi danh.">
            <select style={oNhap} value={f.chien_dich || ""} onChange={(e) => setF({ ...f, chien_dich: e.target.value })}>
              <option value="">— Không gắn chiến dịch —</option>
              {(danhMuc?.chien_dich_dang_chay || []).map((c) => <option key={c.id} value={c.id}>{c.ten} ({ngayVN(c.bat_dau)} – {ngayVN(c.ket_thuc)})</option>)}
            </select>
          </Field>
        </>
      ),
      luu: () => gui(() => hanhDongHoSo(id, "chien-dich", { chien_dich: f.chien_dich || null })),
    },
  };
  const hopDang = hop ? HOP[hop.kieu] : null;
  const nutBuoc = (b) => (b.ma === "moi" ? "Mở lại hồ sơ" : b.ma === "luu_tru" ? "Lưu trữ / huỷ hồ sơ" : `→ ${b.ten}`);

  const than = () => (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 14 }}>
        <Card title="Thông tin" action={suaDuoc ? <Button size="sm" onClick={() => moHop("sua", Object.fromEntries(
          [...TRUONG.map(([k]) => k), "ngay_sinh", "nguon", "ghi_chu", "ph_dong_y", "loai_hoc_sinh"].map((k) => [k, h[k] ?? ""])))}>Sửa</Button> : null}>
          <Dong nhan="Phụ huynh">{h.phu_huynh}</Dong>
          <Dong nhan="Số điện thoại">{h.sdt}</Dong>
          <Dong nhan="Email">{h.email}</Dong>
          <Dong nhan="Ngày sinh">{h.ngay_sinh ? ngayVN(h.ngay_sinh) : ""}</Dong>
          <Dong nhan="Chương trình">{h.chuong_trinh}</Dong>
          <Dong nhan="Người giới thiệu">{h.nguoi_gioi_thieu}</Dong>
          <Dong nhan="Ghi chú">{h.ghi_chu}</Dong>
          <Dong nhan="PH đồng ý cung cấp TT">{h.ph_dong_y ? "Đã đồng ý" : <span style={{ color: "#B91C1C" }}>Chưa xác nhận</span>}</Dong>
          <Dong nhan="Loại học sinh">{h.loai_hoc_sinh_ten}</Dong>
          <Dong nhan="Chiến dịch">
            {h.chien_dich_ten || "Không gắn"}
            {h.quyen?.chien_dich ? <>{" "}<Button size="sm" onClick={() => moHop("chien-dich", { chien_dich: h.chien_dich || "" })}>Đổi</Button></> : null}
          </Dong>
          {h.ghi_danh_luc ? <Dong nhan="Ghi danh">{`${gioVN(h.ghi_danh_luc)} · sale: ${h.ghi_danh_sale_ten || "—"}`}</Dong> : null}
          {h.trung_hoc_sinh?.length ? (
            <div style={{ marginTop: 8, padding: "8px 10px", borderRadius: 8, background: "#FFF4E5", color: "#8A4B00", fontSize: 13 }}>
              Trùng tên + SĐT với học sinh đang học: {h.trung_hoc_sinh.map((x) => [x.ten, x.ma, x.lop].filter(Boolean).join(" · ")).join("; ")}.
              {" "}Nếu đúng là em này (chuyển chương trình / học thêm), đổi “Loại học sinh” sang “Đang học” — hồ sơ khi đó không tính chỉ tiêu.
            </div>
          ) : null}
        </Card>
      
        {h.ghi_danh ? <KhoiGhiDanh h={h} nhanSu={nhanSu} keToan={danhMuc?.ke_toan || []}
                                   onXong={(moi) => { if (moi?.id === h.id) setH(moi); else tai(); onDoi?.(); }} /> : null}

        <Card title="Đội ngũ phụ trách" action={suaDuoc && h.trang_thai !== "da_ghi_danh" ? (
          <Button size="sm" onClick={() => moHop("lien-quan")}>+ Thêm người liên quan</Button>) : null}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "4px 0 10px", borderBottom: "1px solid #f0e8dc" }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, color: "#5B616B" }}>Người sale chính</div>
              <div style={{ fontWeight: 700, color: h.sale_chinh ? undefined : "#B91C1C" }}>{h.sale_chinh_ten || "Chưa phân công"}</div>
            </div>
            {suaDuoc && h.trang_thai !== "da_ghi_danh" ? (
              <Button size="sm" variant={h.sale_chinh ? "ghost" : "primary"} onClick={() => moHop("phan-cong")}>
                {h.sale_chinh ? "Chuyển phụ trách" : "Phân công"}
              </Button>
            ) : null}
          </div>
          {h.nguoi_lien_quan.length ? h.nguoi_lien_quan.map((x) => (
            <div key={x.id} style={{ display: "flex", gap: 10, alignItems: "center", padding: "7px 0", fontSize: 13.5 }}>
              <span style={{ width: 170, color: "#5B616B", flexShrink: 0 }}>{x.vai_ten}</span>
              <b style={{ flex: 1 }}>{x.ten}</b>
              {suaDuoc ? (
                <button type="button" title="Gỡ khỏi hồ sơ" disabled={dang}
                        onClick={() => gui(() => hanhDongHoSo(id, "go-lien-quan", { id: x.id }))}
                        style={{ border: 0, background: "none", color: "#B91C1C", cursor: "pointer" }}>✕</button>
              ) : null}
            </div>
          )) : <div style={{ fontSize: 13, color: "#5B616B", paddingTop: 8 }}>Chưa có người liên quan khác.</div>}
        </Card>
      </div>
      
      {h.cham_soc ? <KhoiChamSoc h={h} onMoCong={setCong} onXong={(moi) => { if (moi?.id === h.id) setH(moi); else tai(); onDoi?.(); }} /> : null}

      <Card title="Kiểm duyệt G0–G5">
        <KhoiKiemDuyet h={h} onMo={setCong} />
      </Card>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 14 }}>
        <Card title="Chân dung đầu vào" action={h.quyen.chan_dung ? <Button size="sm" onClick={() => moHop("chan-dung", {
          bai: h.chan_dung.bai || "", ngay: h.chan_dung.ngay || "", ky_nang: { ...(h.chan_dung.ky_nang || {}) },
          muc_tieu: h.chan_dung.muc_tieu || "", minh_chung: h.chan_dung.minh_chung || "", ho_tro: h.chan_dung.ho_tro || "" })}>
          {h.chan_dung.boi ? "Sửa" : "Nhập chân dung"}</Button> : null}>
          {h.chan_dung.boi ? (
            <>
              <Dong nhan="Bài kiểm tra">{[h.chan_dung.bai, h.chan_dung.ngay ? ngayVN(h.chan_dung.ngay) : ""].filter(Boolean).join(" · ")}</Dong>
              <DiemKyNang cd={h.chan_dung} danhMuc={kd} />
              <Dong nhan="Mục tiêu">{h.chan_dung.muc_tieu}</Dong>
              <Dong nhan="Điểm mạnh / hạn chế">{h.chan_dung.minh_chung}</Dong>
              <Dong nhan="Hỗ trợ">{h.chan_dung.ho_tro}</Dong>
              <Dong nhan="Người nhập">{`${h.chan_dung.boi_ten} · ${gioVN(h.chan_dung.luc)}`}</Dong>
            </>
          ) : <div style={TRONG}>Chưa có chân dung. Hiện nhập tay; sẽ nối với bài kiểm tra đầu vào khi phần học trực tuyến chạy chính thức.</div>}
          {h.dau_vao.diem != null || h.dau_vao.nhan_xet ? (
            <div style={{ borderTop: "1px solid #f0e8dc", marginTop: 8, paddingTop: 6 }}>
              <Dong nhan="Điểm tổng (cũ)">{h.dau_vao.diem == null ? "" : `${Number(h.dau_vao.diem)} / 100`}{h.dau_vao.nhan_xet ? ` · ${h.dau_vao.nhan_xet}` : ""}</Dong>
            </div>
          ) : null}
        </Card>

        <Card title="Phương án lớp & phụ huynh" action={(
          <div style={{ display: "flex", gap: 6 }}>
            {h.quyen.phuong_an ? <Button size="sm" onClick={() => moHop("phuong-an", {
              classroom: h.phuong_an.classroom || "", hinh_thuc: h.phuong_an.hinh_thuc || "", ngay_bat_dau: h.phuong_an.ngay_bat_dau || "",
              so_buoi: h.phuong_an.so_buoi || "", muc_tieu: h.phuong_an.muc_tieu || h.chan_dung.muc_tieu || "",
              ho_tro: h.phuong_an.ho_tro || h.chan_dung.ho_tro || "" })}>{h.phuong_an.classroom ? "Sửa phương án" : "Lập phương án"}</Button> : null}
            {h.quyen.tu_van && h.phuong_an.classroom ? <Button size="sm" onClick={() => moHop("tu-van", {
              phan_hoi: h.tu_van.phan_hoi || "", ghi_chu: h.tu_van.ghi_chu || "" })}>Ghi phản hồi PH</Button> : null}
          </div>
        )}>
          {h.phuong_an.classroom ? (
            <>
              <Dong nhan="Lớp đề xuất">{h.phuong_an.lop_ten}</Dong>
              <Dong nhan="Hình thức">{(kd.hinh_thuc || []).find((x) => x.ma === h.phuong_an.hinh_thuc)?.ten}</Dong>
              <Dong nhan="Học đầu dự kiến">{`${ngayVN(h.phuong_an.ngay_bat_dau)} · ${h.phuong_an.so_buoi} buổi`}</Dong>
              <Dong nhan="Mục tiêu">{h.phuong_an.muc_tieu}</Dong>
              <Dong nhan="Hỗ trợ">{h.phuong_an.ho_tro}</Dong>
              <Dong nhan="Phụ huynh">{h.tu_van.phan_hoi ? `${(kd.phan_hoi || []).find((x) => x.ma === h.tu_van.phan_hoi)?.ten}${h.tu_van.ghi_chu ? ` · ${h.tu_van.ghi_chu}` : ""}` : "Chưa ghi phản hồi"}</Dong>
            </>
          ) : <div style={TRONG}>Chưa có phương án. Lập sau khi đánh giá demo được duyệt (G3), rồi gửi QLĐT duyệt ở G4.</div>}
        </Card>
      </div>

      <Card title="Lịch demo" action={suaDuoc && !["da_ghi_danh", "luu_tru"].includes(h.trang_thai) ? (
        <Button size="sm" variant="primary" onClick={() => moHop("dat-demo", { kieu: "rieng" })}>Xếp lịch demo</Button>) : null}>
        {h.lich_demo.length ? (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 560 }}>
              <thead><tr>{["Thời gian", "Hình thức", "Giáo viên", "Kết quả", "Chuẩn bị / nhận xét", ""].map((t) => <th key={t} style={oDau}>{t}</th>)}</tr></thead>
              <tbody>
                {h.lich_demo.map((d) => (
                  <tr key={d.id}>
                    <td style={{ ...o, whiteSpace: "nowrap" }}>{gioVN(d.bat_dau)}</td>
                    <td style={o}>{d.kieu_ten}{d.lop ? ` · ${d.lop}` : ""}</td>
                    <td style={o}>{d.giao_vien_ten}</td>
                    <td style={o}><NhanDemo ma={d.trang_thai} ten={d.trang_thai_ten} /></td>
                    <td style={o}>
                      {d.trang_thai === "da_dat" ? (d.chuan_bi ? `Chuẩn bị: ${d.chuan_bi}` : <span style={{ color: "#B91C1C" }}>Chưa chuẩn bị</span>)
                        : <>{d.danh_gia || d.ghi_chu || "—"}{d.diem != null ? ` (${Number(d.diem)}/10)` : ""}{d.ket_luan_ten ? ` · ${d.ket_luan_ten}` : ""}</>}
                    </td>
                    <td style={{ ...o, textAlign: "right", whiteSpace: "nowrap" }}>
                      {/* Buổi đã có mặt vẫn bổ sung chuẩn bị / sửa đánh giá tới khi G2 / G3 duyệt (máy chủ kiểm lại). */}
                      {(d.trang_thai === "da_dat" || (d.trang_thai === "co_mat" && ttCong.G2 !== "da_duyet"))
                        && (h.quyen.chuan_bi_demo || d.giao_vien === toiId) ? (
                        <Button size="sm" onClick={() => moHop("chuan-bi", { demo: d.id, chuan_bi: d.chuan_bi || "" })}>Chuẩn bị</Button>) : null}{" "}
                      {d.trang_thai === "co_mat" && ttCong.G3 !== "da_duyet" && (suaDuoc || d.giao_vien === toiId) ? (
                        <Button size="sm" onClick={() => moHop("ket-qua-demo", { demo: d.id, ket_qua: "co_mat", danh_gia: d.danh_gia,
                          diem: d.diem ?? "", ket_luan: d.ket_luan || "" })}>Sửa đánh giá</Button>) : null}{" "}
                      {d.trang_thai === "da_dat" ? <Button size="sm" onClick={() => moHop("ket-qua-demo", { demo: d.id, ket_qua: "co_mat" })}>Ghi kết quả</Button> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div style={{ fontSize: 13, color: "#5B616B" }}>Chưa có lịch demo.</div>}
      </Card>
      
      <Card title={`Công việc (${h.cong_viec.filter((v) => v.trang_thai === "cho").length} đang mở)`}
            action={suaDuoc && h.trang_thai !== "luu_tru" ? <Button size="sm" onClick={() => moHop("giao-viec")}>+ Giao việc</Button> : null}>
        <BangViec ds={h.cong_viec} hienHoSo={false} duocSua={suaDuoc} toiId={toiId} onLam={(kieu, viec) => setHopViec({ kieu, viec })} />
      </Card>
      
      <Card title="Nhật ký" action={<Button size="sm" onClick={() => moHop("ghi-chu")}>+ Ghi nhận liên hệ</Button>}>
        {h.nhat_ky.map((n) => (
          <div key={n.id} style={{ display: "flex", gap: 12, padding: "7px 0", borderBottom: "1px solid #f6efe4", fontSize: 13.5 }}>
            <span style={{ width: 128, color: "#5B616B", flexShrink: 0, fontSize: 12.5 }}>{gioVN(n.luc)}</span>
            <span style={{ flex: 1 }}><b>{n.loai_ten}</b> — {n.noi_dung}<span style={{ color: "#8A7C6E" }}>{n.nguoi ? ` · ${n.nguoi}` : ""}</span></span>
          </div>
        ))}
      </Card>
    </>
  );
  const hopCon = (
    <>
      {moGhiDanh && h ? <HopXacNhanGhiDanh h={h} lop={lop} onDong={() => setMoGhiDanh(false)}
                                           onXong={(moi) => { setH(moi); setMoGhiDanh(false); onDoi?.(); }} /> : null}
      {cong && h ? <HopCong key={`${cong.cong}-${cong.phien_ban}`} h={h} g={cong} onDong={() => setCong(null)}
                           onXong={(moi) => { setH(moi); setCong(null); onDoi?.(); }} /> : null}
      {hopViec ? <HopViec kieu={hopViec.kieu} viec={hopViec.viec} nhanSu={nhanSu} onDong={() => setHopViec(null)}
                          onXong={() => { setHopViec(null); tai(); onDoi?.(); }} /> : null}
      {hopDang ? (
        <Modal open onClose={() => setHop(null)} size="md" title={hopDang.tieuDe}
               footer={<><Button onClick={() => setHop(null)} disabled={dang}>Huỷ</Button><Button variant="primary" loading={dang} onClick={hopDang.luu}>Lưu</Button></>}>
          {loi ? <div style={{ color: "#B91C1C", marginBottom: 10, fontSize: 13.5 }}>{loi}</div> : null}
          <div style={{ display: "grid", gap: 12 }}>{hopDang.than}</div>
        </Modal>
      ) : null}
    </>
  );
  // Giao diện V4.4: hồ sơ hiện ngay bên phải danh sách (không mở hộp thoại) với thanh bước + việc tiếp theo.
  if (khung) {
    // Buổi demo đã đặt chưa có kết quả: ai được ghi kết quả thì máy chủ quyết định (GV demo tự ghi buổi của mình).
    const demoCho = h ? h.lich_demo.find((d) => d.trang_thai === "da_dat") : null;
    const viecTiep = h ? h.cong_viec.filter((v) => v.trang_thai === "cho").sort((a, b) => String(a.han).localeCompare(String(b.han)))[0] : null;
    // Việc kiểm duyệt của chính người đang xem: duyệt trước, rồi gửi duyệt.
    const congLam = h ? (h.kiem_duyet.find((g) => g.co_the_duyet) || h.kiem_duyet.find((g) => g.co_the_nop)) : null;
    const g5 = h ? h.kiem_duyet.find((g) => g.cong === "G5") : null;
    return (
      <section className="ts4-khung">
        {!h ? <div className="ts4-trong" style={{ borderTop: 0, color: loi ? "#A6281F" : undefined }}>{loi || "Đang tải…"}</div> : (
          <>
            <div className="ts4-ct-dau">
              <div className="ts4-ct-dau__hang">
                <span className="ts4-avatar ts4-avatar--lon">{kyHieu(h.ma)}</span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h2>{h.ho_ten} <NhanTT ma={h.trang_thai} ten={h.trang_thai_ten} /></h2>
                  <div className="ts4-nho" style={{ marginTop: 4 }}>{[h.ma, h.khoi_lop, h.chuong_trinh, `Nguồn: ${h.nguon_ten}`].filter(Boolean).join(" · ")}</div>
                  <div className="ts4-ct-dau__meta">
                    <span>Phụ huynh: <b>{h.phu_huynh || "—"}</b>{h.sdt ? ` · ${h.sdt}` : ""}</span>
                    <span>Sale chính: <b style={h.sale_chinh ? undefined : { color: "#A6281F" }}>{h.sale_chinh_ten || "Chưa phân công"}</b></span>
                    {h.trang_thai === "can_nhac" ? <span>Hẹn lại: <b>{ngayVN(h.hen_lai)}</b></span> : null}
                    {h.trang_thai === "luu_tru" ? <span>Lý do lưu trữ: <b>{h.ly_do_luu_tru}</b></span> : null}
                  </div>
                </div>
              </div>
              <div className="ts4-buoc" aria-label="Các bước của hồ sơ">
                {buocHoSo(h).map((b, i, ds) => (
                  <span key={b.ten} style={{ display: "contents" }}>
                    <span className={`ts4-buoc__o ts4-buoc__o--${b.tt}`} title={{ sau: "Mở ở đợt sau", cho: "Đang chờ kiểm duyệt", loi: "Có bước bị trả lại / cần duyệt lại" }[b.tt]}>
                      <span className="ts4-buoc__so">{b.tt === "xong" ? "✓" : i + 1}</span>{b.ten}
                    </span>
                    {i < ds.length - 1 ? <span className="ts4-buoc__noi" /> : null}
                  </span>
                ))}
              </div>
            </div>
            <div className="ts4-ct-than">
              {loi && !hop ? <div style={{ color: "#A6281F", fontSize: 13.5 }}>{loi}</div> : null}
              <div className="ts4-tiep">
                <div style={{ minWidth: 0 }}>
                  <small>Việc tiếp theo</small>
                  {viecTiep ? (
                    <>
                      <b>{viecTiep.tieu_de}</b>
                      <div className="ts4-nho">{viecTiep.nguoi_lam_ten || "Chưa có người làm"} · hạn <span className={viecTiep.qua_han ? "ts4-tre" : ""}>{gioVN(viecTiep.han)}</span>
                        {viecTiep.goi_y ? ` · ${viecTiep.goi_y}` : ""}</div>
                    </>
                  ) : <b>{h.trang_thai === "da_ghi_danh" ? "Hồ sơ đã ghi danh" : h.trang_thai === "luu_tru" ? "Hồ sơ đã lưu trữ" : "Không có việc đang mở"}</b>}
                </div>
                {demoCho || congLam || (suaDuoc && h.buoc_tiep.length) ? (
                  <div className="ts4-buoc-nut">
                    {congLam ? (
                      <button type="button" className="ts4-btn ts4-btn--nho ts4-btn--chinh" onClick={() => setCong(congLam)}>
                        {congLam.co_the_duyet ? "Kiểm duyệt" : "Gửi duyệt"} {congLam.cong}</button>
                    ) : null}
                    {demoCho ? (
                      <button type="button" className="ts4-btn ts4-btn--nho ts4-btn--chinh"
                              onClick={() => moHop("ket-qua-demo", { demo: demoCho.id, ket_qua: "co_mat" })}>Ghi kết quả demo</button>
                    ) : null}
                    {suaDuoc ? h.buoc_tiep.map((b) => {
                      const choG5 = b.ma === "da_ghi_danh" && g5?.trang_thai !== "da_duyet";
                      return (
                        <button key={b.ma} type="button" title={choG5 ? "Cần duyệt G5 · Điều kiện ghi danh trước" : undefined}
                                className={`ts4-btn ts4-btn--nho${b.ma === "da_ghi_danh" && !choG5 ? " ts4-btn--chinh" : ""}`}
                                onClick={() => (choG5 ? setCong(g5) : b.ma === "da_ghi_danh" ? setMoGhiDanh(true)
                                  : moHop("trang-thai", { trang_thai: b.ma, ten: b.ten }))}>
                          {b.ma === "da_ghi_danh" && !choG5 ? "Xác nhận ghi danh" : nutBuoc(b)}{choG5 ? " (cần G5)" : ""}</button>
                      );
                    }) : null}
                  </div>
                ) : null}
              </div>
              {than()}
            </div>
          </>
        )}
        {hopCon}
      </section>
    );
  }

  return (
    <Modal open onClose={onDong} size="lg" title={h ? `${h.ma} · ${h.ho_ten}` : "Hồ sơ tuyển sinh"}
           subtitle={h ? `${h.khoi_lop || "Chưa rõ lớp"} · Nguồn: ${h.nguon_ten}` : ""}
           footer={<Button onClick={onDong}>Đóng</Button>}>
      {loi && !hop ? <div style={{ color: "#B91C1C", marginBottom: 10, fontSize: 13.5 }}>{loi}</div> : null}
      {!h ? <div style={{ color: "#5B616B" }}>{loi ? "" : "Đang tải…"}</div> : (
        <div style={{ display: "grid", gap: 14 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <NhanTrangThai ma={h.trang_thai} ten={h.trang_thai_ten} />
            {h.trang_thai === "can_nhac" ? <span style={{ fontSize: 13 }}>Hẹn lại: <b>{ngayVN(h.hen_lai)}</b></span> : null}
            {h.trang_thai === "luu_tru" ? <span style={{ fontSize: 13 }}>Lý do: <b>{h.ly_do_luu_tru}</b></span> : null}
            {suaDuoc ? (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginLeft: "auto" }}>
                {h.buoc_tiep.map((b) => (
                  <Button key={b.ma} size="sm" variant={b.ma === "luu_tru" ? "danger" : b.ma === "da_ghi_danh" ? "primary" : "ghost"}
                          onClick={() => (b.ma === "da_ghi_danh" ? setMoGhiDanh(true) : moHop("trang-thai", { trang_thai: b.ma, ten: b.ten }))}>
                    {b.ma === "moi" ? "Mở lại hồ sơ" : b.ma === "da_ghi_danh" ? "Xác nhận ghi danh" : `→ ${b.ten}`}
                  </Button>
                ))}
              </div>
            ) : null}
          </div>

          {than()}
        </div>
      )}

      {hopCon}
    </Modal>
  );
}
