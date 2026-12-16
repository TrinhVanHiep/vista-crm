import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button, Field, Modal, Page } from "../ui";
import BanLamViec from "../components/tuyen-sinh/BanLamViec";
import HoSoChiTiet from "../components/tuyen-sinh/HoSoChiTiet";
import TabCongViec from "../components/tuyen-sinh/CongViec";
import TabChienDich from "../components/tuyen-sinh/ChienDich";
import { useAuth } from "../auth/AuthProvider";
import { Ico, NhanDemoTS, NhanTT, gioVN, kyHieu, ngayVN, oNhap } from "../components/tuyen-sinh/dung-chung";
import { layDanhMucTuyenSinh, layHoSoTuyenSinh, layLichDemo, loiTuyenSinh, taoHoSoTuyenSinh } from "../services/tuyenSinhService";
import "../styles/tuyenSinh.css";

/**
 * Tuyển sinh — giao diện theo bản mô phỏng V4.4 chủ TT gửi 15/12/2026 (đợt 1: chỉ giao diện, chạy trên dữ liệu thật đã có).
 * Bàn làm việc khác nhau theo vai của tài khoản đăng nhập: QLCS · QLĐT · GV. Tab chưa có dữ liệu ở máy chủ ghi rõ mở ở
 * đợt nào và KHÔNG bày số liệu giả. Luật nghiệp vụ vẫn ở tuyen_sinh/services.py.
 */
const TAB = [
  ["tong-quan", "Bàn làm việc", "nha"],
  ["muc-tieu", "Chiến dịch & KPI", "cot"],
  ["ho-so", "Hồ sơ", "nguoi"],
  ["cong-viec", "Công việc", "bang"],
  ["lich-demo", "Lịch demo", "lich"],
  ["ghi-danh", "Ghi danh", "the", 4],
  ["cham-soc", "Chăm sóc", "chuong", 5],
  ["sale", "KPI & Sale", "huy", 4],
  ["luu-tru", "Lưu trữ", "dong_ho"],
];
const CHUA_MO = {
  "ghi-danh": ["Ghi danh & học phí", "Ghi danh ngay từ hồ sơ, lập khoản học phí và theo dõi mốc thực thu.",
    ["Danh sách chờ xác nhận ghi danh", "Học phí phải thu, đã thu, còn lại, hẹn đóng", "Điều chuyển học viên hiện hữu (không tính KPI tuyển mới)"]],
  "cham-soc": ["Chăm sóc học sinh mới", "Lịch nhiệm vụ D0, D+7, D+30 theo ngày học đầu thực tế, báo cáo phụ huynh và can thiệp.",
    ["Chuẩn bị buổi học đầu", "Báo cáo D+7, D+30 và duyệt", "Can thiệp / cuối kỳ"]],
  sale: ["KPI & Sale", "Ghi nhận KPI khi đủ điều kiện: đã ghi danh + thực thu hợp lệ ≥ 50% lộ trình; tỷ lệ Sale nhập tay và duyệt.",
    ["Đối soát theo hồ sơ", "Đề xuất / duyệt tỷ lệ Sale cho quản lý và giáo viên", "Chuyển sang bảng lương (không chi tiền tự động)"]],
};
const VAI = {
  qlcs: ["Quản lý cơ sở", "Quản lý cơ sở · Tuyển sinh", "Mục tiêu, hiệu suất chuyển đổi và công việc cần xử lý."],
  qldt: ["Quản lý đào tạo", "Tuyển sinh · Quản lý đào tạo", "Đầu vào, học demo và nhiệm vụ học thuật."],
  gv: ["Giáo viên", "Tuyển sinh · Giáo viên", "Hồ sơ phụ trách, lịch demo và việc của tôi."],
};
const vaiCua = (role) => (role === "training_manager" ? "qldt"
  : ["superadmin", "admin", "center_manager", "staff", "accountant"].includes(role) ? "qlcs" : "gv");

function ThemHoSo({ danhMuc, onDong, onXong }) {
  const [f, setF] = useState({ nguon: "website", loai_hoc_sinh: "moi" });
  const [loi, setLoi] = useState("");
  const [dang, setDang] = useState(false);
  const oChu = (k, nhan, batBuoc) => (
    <Field label={nhan} required={batBuoc}>
      <input style={oNhap} value={f[k] || ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </Field>
  );
  const luu = async () => {
    setDang(true); setLoi("");
    try { onXong(await taoHoSoTuyenSinh(f)); } catch (e) { setLoi(loiTuyenSinh(e, "Không tạo được hồ sơ.")); } finally { setDang(false); }
  };
  return (
    <Modal open onClose={onDong} size="md" title="Hồ sơ tuyển sinh mới"
           footer={<><Button onClick={onDong} disabled={dang}>Huỷ</Button><Button variant="primary" loading={dang} onClick={luu}>Tạo hồ sơ</Button></>}>
      {loi ? <div style={{ color: "#B91C1C", marginBottom: 10, fontSize: 13.5 }}>{loi}</div> : null}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        {oChu("ho_ten", "Họ tên học sinh", true)}
        {oChu("khoi_lop", "Lớp đang học (vd. Lớp 6)")}
        {oChu("phu_huynh", "Phụ huynh")}
        {oChu("sdt", "Số điện thoại")}
        {oChu("chuong_trinh", "Chương trình quan tâm")}
        <Field label="Nguồn">
          <select style={oNhap} value={f.nguon} onChange={(e) => setF({ ...f, nguon: e.target.value })}>
            {(danhMuc?.nguon || []).map((n) => <option key={n.ma} value={n.ma}>{n.ten}</option>)}
          </select>
        </Field>
        <div style={{ gridColumn: "1 / -1" }}>
          <Field label="Người sale chính" hint="Để trống thì hồ sơ nằm ở hàng chờ phân công.">
            <select style={oNhap} value={f.sale_chinh || ""} onChange={(e) => setF({ ...f, sale_chinh: e.target.value })}>
              <option value="">— Chưa phân công —</option>
              {(danhMuc?.nhan_su || []).map((n) => <option key={n.id} value={n.id}>{n.ten} · {n.vai}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Loại học sinh" hint="Chỉ học sinh mới tính chỉ tiêu chiến dịch">
          <select style={oNhap} value={f.loai_hoc_sinh} onChange={(e) => setF({ ...f, loai_hoc_sinh: e.target.value })}>
            {(danhMuc?.loai_hoc_sinh || []).map((n) => <option key={n.ma} value={n.ma}>{n.ten}</option>)}
          </select>
        </Field>
        <div>{oChu("ghi_chu", "Ghi chú")}</div>
        <label style={{ gridColumn: "1 / -1", display: "flex", gap: 8, alignItems: "center", fontSize: 13.5 }}>
          <input type="checkbox" checked={!!f.ph_dong_y} onChange={(e) => setF({ ...f, ph_dong_y: e.target.checked })} />
          Phụ huynh đồng ý cung cấp thông tin cho trung tâm
        </label>
      </div>
      <p style={{ fontSize: 12.5, color: "#5B616B", marginBottom: 0 }}>
        Cần ít nhất tên phụ huynh hoặc số điện thoại để liên hệ. Bước G0 · Tiếp nhận tự đạt khi đủ thông tin, có người sale chính và phụ huynh đã đồng ý.
        {danhMuc?.chien_dich_dang_chay?.length === 1 ? ` Hồ sơ tự gắn chiến dịch “${danhMuc.chien_dich_dang_chay[0].ten}”.` : ""}
      </p>
    </Modal>
  );
}

/** Tab Hồ sơ: danh sách bên trái, chi tiết hồ sơ đang chọn bên phải. */
function TabHoSo({ danhMuc, vai, toiId, chon, onChon, loc, setLoc, lan, onDoi }) {
  const [ds, setDs] = useState(null);
  const [loi, setLoi] = useState("");
  const chiTietRef = useRef(null);
  useEffect(() => {
    setLoi("");
    const p = { nhom: loc.trang_thai === "luu_tru" ? "luu_tru" : "khong_luu_tru", q: loc.q, trang_thai: loc.trang_thai, sale_chinh: loc.sale_chinh };
    layHoSoTuyenSinh(p).then(setDs).catch((e) => setLoi(loiTuyenSinh(e, "Không tải được hồ sơ.")));
  }, [loc, lan]);
  const pham = [["", "Tất cả liên quan"], ["toi", "Tôi phụ trách"], ...(vai === "qlcs" ? [["chua", "Chưa phân công"]] : [])];
  const chonHoSo = (id) => {
    onChon(id);
    if (window.matchMedia?.("(max-width:1180px)").matches) setTimeout(() => chiTietRef.current?.scrollIntoView({ behavior: "smooth" }), 60);
  };
  return (
    <div className="ts4-tach">
      <section className="ts4-khung">
        <div className="ts4-khung__dau">
          <div><h2>Hồ sơ tuyển sinh</h2><p>Sale chính theo hồ sơ; giáo viên demo và người phối hợp ghi trong từng hồ sơ</p></div>
          <span className="ts4-nhan">{ds ? `${ds.tong} hồ sơ` : "…"}</span>
        </div>
        <div className="ts4-chips" role="group" aria-label="Phạm vi hồ sơ">
          {pham.map(([k, ten]) => (
            <button key={k || "tat"} type="button" className="ts4-chip" aria-pressed={loc.sale_chinh === k} onClick={() => setLoc({ ...loc, sale_chinh: k })}>{ten}</button>
          ))}
        </div>
        <div className="ts4-loc">
          <input placeholder="Tìm tên, mã, SĐT, phụ huynh" value={loc.q} onChange={(e) => setLoc({ ...loc, q: e.target.value })} aria-label="Tìm hồ sơ" />
          <select value={loc.trang_thai} onChange={(e) => setLoc({ ...loc, trang_thai: e.target.value })} aria-label="Lọc trạng thái">
            <option value="">Mọi trạng thái (trừ lưu trữ)</option>
            {(danhMuc?.trang_thai || []).map((t) => <option key={t.ma} value={t.ma}>{t.ten}</option>)}
          </select>
        </div>
        {loi ? <div className="ts4-trong" style={{ color: "#A6281F" }}>{loi}</div> : null}
        <div className="ts4-ds-ho-so">
          {!ds ? <div className="ts4-nho" style={{ padding: 10 }}>Đang tải…</div>
            : !ds.ds.length ? <div className="ts4-nho" style={{ padding: 10 }}>Không có hồ sơ khớp bộ lọc.</div>
            : ds.ds.map((h) => (
              <button key={h.id} type="button" className="ts4-ho-so" aria-current={chon === h.id} onClick={() => chonHoSo(h.id)}>
                <span className="ts4-avatar">{kyHieu(h.ma)}</span>
                <span style={{ minWidth: 0 }}>
                  <div className="ts4-ho-so__ten">{h.ho_ten}</div>
                  <div className="ts4-nho">{[h.khoi_lop, h.ma].filter(Boolean).join(" · ")}</div>
                  {h.chuong_trinh ? <div className="ts4-nho">{h.chuong_trinh}</div> : null}
                </span>
                <span className="ts4-ho-so__phai">
                  <NhanTT ma={h.trang_thai} ten={h.trang_thai_ten} />
                  <span style={h.sale_chinh ? undefined : { color: "#A6281F", fontWeight: 600 }}>{h.sale_chinh_ten || "Chưa phân công"}</span>
                </span>
              </button>
            ))}
        </div>
      </section>
      <div ref={chiTietRef} style={{ minWidth: 0 }}>
        {chon ? <HoSoChiTiet key={chon} id={chon} khung danhMuc={danhMuc} toiId={toiId} onDong={() => onChon(null)} onDoi={onDoi} />
          : (
            <section className="ts4-khung ts4-chua-mo">
              <span className="ts4-avatar ts4-avatar--lon" style={{ margin: "0 auto" }}><Ico ten="nguoi" /></span>
              <h2>Chọn một hồ sơ</h2>
              <p>Bấm vào hồ sơ bên trái để xem thông tin, các bước, việc tiếp theo, lịch demo và nhật ký xử lý.</p>
            </section>
          )}
      </div>
    </div>
  );
}

export default function TuyenSinh() {
  const [thamSo, setThamSo] = useSearchParams();
  const tab = TAB.some(([k]) => k === thamSo.get("tab")) ? thamSo.get("tab") : "tong-quan";
  const chon = Number(thamSo.get("hs")) || null;
  const datTab = (k, them = {}) => setThamSo(k === "tong-quan" ? {} : { tab: k, ...them }, { replace: true });
  const { user } = useAuth();
  const vai = vaiCua(user?.role);
  const [danhMuc, setDanhMuc] = useState(null);
  const [demo, setDemo] = useState(null);
  const [luu, setLuu] = useState(null);
  const [loc, setLoc] = useState({ q: "", trang_thai: "", sale_chinh: "" });
  const [loi, setLoi] = useState("");
  const [moThem, setMoThem] = useState(false);
  const [lan, setLan] = useState(0);

  useEffect(() => { layDanhMucTuyenSinh().then(setDanhMuc).catch((e) => setLoi(loiTuyenSinh(e, "Không tải được danh mục tuyển sinh."))); }, []);
  const tai = useCallback(() => {
    const bao = (e) => setLoi(loiTuyenSinh(e, "Không tải được dữ liệu tuyển sinh."));
    if (tab === "lich-demo") layLichDemo().then(setDemo).catch(bao);
    if (tab === "luu-tru") layHoSoTuyenSinh({ nhom: "luu_tru" }).then(setLuu).catch(bao);
  }, [tab]);
  useEffect(() => { tai(); }, [tai, lan]);

  const moHoSo = (id) => datTab("ho-so", { hs: String(id) });
  const locHoSo = (trangThai, sale = "") => { setLoc({ q: "", trang_thai: trangThai, sale_chinh: sale }); datTab(trangThai === "luu_tru" ? "luu-tru" : "ho-so"); };
  const [tenVai, tieuDeBan, motaBan] = VAI[vai];
  const muc = TAB.find(([k]) => k === tab);
  const chuaMo = muc[3] ? CHUA_MO[tab] : null;

  return (
    <Page className="ts4">
      <header className="ts4-khung ts4-dau">
        <div>
          <p className="ts4-eyebrow">VISTA CRM · {tenVai}</p>
          <h1>{tab === "tong-quan" ? tieuDeBan : muc[1] === "Hồ sơ" ? "Tuyển sinh" : muc[1]}</h1>
          <p className="ts4-mota">{tab === "tong-quan" ? motaBan : "Theo dõi và xử lý theo từng giai đoạn."}</p>
        </div>
        {danhMuc?.quyen?.them ? (
          <div className="ts4-dau__nut">
            <button type="button" className="ts4-btn ts4-btn--chinh ts4-btn--lon" onClick={() => setMoThem(true)}>+ Hồ sơ mới</button>
          </div>
        ) : null}
      </header>

      <nav className="ts4-khung ts4-tabs" role="tablist" aria-label="Phân hệ tuyển sinh">
        {TAB.map(([k, ten, ico, dot]) => (
          <button key={k} type="button" role="tab" className="ts4-tab" aria-selected={tab === k} onClick={() => datTab(k)}>
            <Ico ten={ico} />{ten}{dot ? <span className="ts4-tab__sau" title={`Mở ở đợt ${dot}`}>Đợt {dot}</span> : null}
          </button>
        ))}
      </nav>
      <div className="ts4-tab-chon">
        <select value={tab} onChange={(e) => datTab(e.target.value)} aria-label="Chọn phân hệ tuyển sinh">
          {TAB.map(([k, ten, , dot]) => <option key={k} value={k}>{ten}{dot ? ` (đợt ${dot})` : ""}</option>)}
        </select>
      </div>

      {loi ? <div className="ts4-khung ts4-trong" style={{ color: "#A6281F", marginBottom: 14 }}>{loi}</div> : null}

      {tab === "tong-quan" ? (
        <>
          <div className="ts4-khung ts4-pham-vi">
            <div>
              <p className="ts4-eyebrow">Phạm vi báo cáo</p>
              <h2>{vai === "gv" ? "Hồ sơ tôi tham gia" : vai === "qldt" ? "Phạm vi học thuật" : "Toàn trung tâm"}</h2>
              <div className="ts4-nho">Số liệu thật trên các hồ sơ bạn được xem</div>
            </div>
          </div>
          <BanLamViec vai={vai} lan={lan} onMoHoSo={moHoSo} onTab={datTab} onLoc={locHoSo} />
        </>
      ) : null}

      {tab === "ho-so" ? (
        <TabHoSo danhMuc={danhMuc} vai={vai} toiId={user?.id} chon={chon} lan={lan} loc={loc} setLoc={setLoc}
                 onChon={(id) => datTab("ho-so", id ? { hs: String(id) } : {})} onDoi={() => setLan((v) => v + 1)} />
      ) : null}

      {tab === "muc-tieu" ? <TabChienDich lan={lan} onMoHoSo={moHoSo} /> : null}

      {tab === "cong-viec" ? <TabCongViec danhMuc={danhMuc} toiId={user?.id} onMo={moHoSo} lan={lan} /> : null}

      {tab === "lich-demo" ? (
        <section className="ts4-khung">
          <div className="ts4-khung__dau">
            <div><h2>Lịch demo</h2><p>{demo ? `Từ ${ngayVN(demo.tu)} đến ${ngayVN(demo.den)} · ${demo.ds.length} buổi` : "Đang tải…"}</p></div>
          </div>
          <div className="ts4-bang-boc">
            <table className="ts4-bang">
              <thead><tr><th>Học sinh</th><th>Hình thức / lớp</th><th>Giáo viên</th><th>Thời gian</th><th>Trạng thái</th><th /></tr></thead>
              <tbody>
                {(demo?.ds || []).map((d) => (
                  <tr key={d.id} className="ts4-bam" onClick={() => moHoSo(d.ho_so)}>
                    <td><b>{d.ho_ten}</b><div className="ts4-nho">{d.ma}</div></td>
                    <td>{d.kieu_ten}{d.lop ? ` · ${d.lop}` : ""}</td>
                    <td>{d.giao_vien_ten}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{gioVN(d.bat_dau)}</td>
                    <td><NhanDemoTS ma={d.trang_thai} ten={d.trang_thai_ten} /></td>
                    <td style={{ textAlign: "right" }}><button type="button" className="ts4-btn ts4-btn--nho">Mở hồ sơ</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {demo && !demo.ds.length ? <div className="ts4-trong">Không có lịch demo trong khoảng này.</div> : null}
          <p className="ts4-ghi-chu" style={{ padding: "0 20px 16px" }}>Xếp lịch demo trong từng hồ sơ (nút “Xếp lịch demo”). Bấm một dòng để mở hồ sơ và ghi kết quả.</p>
        </section>
      ) : null}

      {tab === "luu-tru" ? (
        <section className="ts4-khung">
          <div className="ts4-khung__dau">
            <div><h2>Hồ sơ lưu trữ</h2><p>Giữ nguyên lịch sử, kết quả và quyết định; mở lại được từ trong hồ sơ</p></div>
            <span className="ts4-nhan">{luu ? `${luu.tong} hồ sơ` : "…"}</span>
          </div>
          <div className="ts4-bang-boc">
            <table className="ts4-bang">
              <thead><tr><th>Hồ sơ</th><th>Trạng thái</th><th>Lý do</th><th>Phụ trách</th><th>Cập nhật</th><th /></tr></thead>
              <tbody>
                {(luu?.ds || []).map((h) => (
                  <tr key={h.id} className="ts4-bam" onClick={() => moHoSo(h.id)}>
                    <td><b>{h.ho_ten}</b><div className="ts4-nho">{h.ma}</div></td>
                    <td><NhanTT ma={h.trang_thai} ten={h.trang_thai_ten} /></td>
                    <td>{h.ly_do_luu_tru || "—"}</td>
                    <td>{h.sale_chinh_ten || "—"}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{ngayVN(h.updated_at)}</td>
                    <td style={{ textAlign: "right" }}><button type="button" className="ts4-btn ts4-btn--nho">Xem hồ sơ</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {luu && !luu.ds.length ? <div className="ts4-trong">Chưa có hồ sơ lưu trữ.</div> : null}
        </section>
      ) : null}

      {chuaMo ? (
        <section className="ts4-khung ts4-chua-mo">
          <span className="ts4-avatar ts4-avatar--lon" style={{ margin: "0 auto" }}><Ico ten={muc[2]} /></span>
          <h2>{chuaMo[0]} — mở ở đợt {muc[3]}</h2>
          <p>{chuaMo[1]}</p>
          <ul>{chuaMo[2].map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
      ) : null}

      {moThem ? <ThemHoSo danhMuc={danhMuc} onDong={() => setMoThem(false)}
                         onXong={(h) => { setMoThem(false); setLan((v) => v + 1); moHoSo(h.id); }} /> : null}
    </Page>
  );
}
