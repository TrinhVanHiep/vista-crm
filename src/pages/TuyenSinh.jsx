import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button, Card, EmptyState, Field, Kpi, KpiGrid, Modal, Page, PageHeader } from "../ui";
import HoSoChiTiet from "../components/tuyen-sinh/HoSoChiTiet";
import TabCongViec from "../components/tuyen-sinh/CongViec";
import { useAuth } from "../auth/AuthProvider";
import { NhanDemo, NhanTrangThai, gioVN, ngayVN, o, oDau, oNhap } from "../components/tuyen-sinh/dung-chung";
import {
  layDanhMucTuyenSinh, layHoSoTuyenSinh, layLichDemo, layTongQuanTuyenSinh, loiTuyenSinh, taoHoSoTuyenSinh,
} from "../services/tuyenSinhService";

/**
 * Tuyển sinh (CRM-ADM V3.2, chủ TT duyệt kế hoạch 5 giai đoạn ngày 11/12/2026).
 * GIAI ĐOẠN 1: 01 Tổng quan, 03 Hồ sơ tuyển sinh, 05 Lịch demo, 09 Lưu trữ. GIAI ĐOẠN 2 (14/12/2026): 04 Công việc & nhân sự.
 * Tab chưa làm ghi rõ thuộc giai đoạn nào và KHÔNG bày số liệu giả.
 */
const TAB = [
  ["tong-quan", "01 · Tổng quan", 1],
  ["muc-tieu", "02 · Mục tiêu & kế hoạch", 4],
  ["ho-so", "03 · Hồ sơ tuyển sinh", 1],
  ["cong-viec", "04 · Công việc & nhân sự", 1],
  ["lich-demo", "05 · Lịch demo", 1],
  ["ghi-danh", "06 · Ghi danh & học phí", 3],
  ["cham-soc", "07 · Chăm sóc học sinh mới", 5],
  ["sale", "08 · Sale & hiệu suất KPI", 3],
  ["luu-tru", "09 · Lưu trữ", 1],
];
const CHUA_LAM = {
  "muc-tieu": "Giám đốc giao chỉ tiêu, quản lý phân bổ cho nhân sự, theo dõi thực tế so với mục tiêu.",
  "ghi-danh": "Ghi danh ngay từ hồ sơ, lập khoản học phí, theo dõi mốc thực thu ≥ 50% học phí lộ trình.",
  "cham-soc": "Chăm sóc học sinh mới: trước buổi đầu, D0, D+7, D+30.",
  "sale": "Ghi nhận KPI một lượt khi đủ mốc 50%, đề xuất và duyệt % Sale nhập tay cho quản lý / giáo viên, chuyển sang bảng lương.",
};

function BangHoSo({ ds, onMo, cotThem }) {
  if (!ds.length) return <EmptyState icon="🗂️" title="Chưa có hồ sơ nào" hint="Không có hồ sơ khớp bộ lọc đang chọn." />;
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
        <thead>
          <tr>{["Mã", "Học sinh", "Phụ huynh / SĐT", "Nguồn", "Trạng thái", "Người sale chính", cotThem?.[0] || "Cập nhật"].map((t) => <th key={t} style={oDau}>{t}</th>)}</tr>
        </thead>
        <tbody>
          {ds.map((h) => (
            <tr key={h.id} onClick={() => onMo(h.id)} style={{ cursor: "pointer" }}>
              <td style={{ ...o, fontWeight: 700, whiteSpace: "nowrap" }}>{h.ma}</td>
              <td style={o}><b>{h.ho_ten}</b><div style={{ fontSize: 12, color: "#5B616B" }}>{[h.khoi_lop, h.chuong_trinh].filter(Boolean).join(" · ")}</div></td>
              <td style={o}>{h.phu_huynh || "—"}<div style={{ fontSize: 12, color: "#5B616B" }}>{h.sdt}</div></td>
              <td style={o}>{h.nguon_ten}</td>
              <td style={o}><NhanTrangThai ma={h.trang_thai} ten={h.trang_thai_ten} />
                {h.trang_thai === "can_nhac" && h.hen_lai ? <div style={{ fontSize: 12, color: "#5B616B", marginTop: 3 }}>Hẹn lại {ngayVN(h.hen_lai)}</div> : null}</td>
              <td style={{ ...o, color: h.sale_chinh ? undefined : "#B91C1C", fontWeight: h.sale_chinh ? 400 : 700 }}>{h.sale_chinh_ten || "Chưa phân công"}</td>
              <td style={{ ...o, whiteSpace: "nowrap", color: "#5B616B" }}>{cotThem ? cotThem[1](h) : ngayVN(h.updated_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BangDemo({ ds, onMo }) {
  if (!ds.length) return <div style={{ fontSize: 13.5, color: "#5B616B" }}>Không có lịch demo nào.</div>;
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 640 }}>
        <thead><tr>{["Thời gian", "Học sinh", "Hình thức", "Giáo viên demo", "Kết quả"].map((t) => <th key={t} style={oDau}>{t}</th>)}</tr></thead>
        <tbody>
          {ds.map((d) => (
            <tr key={d.id} onClick={() => onMo(d.ho_so)} style={{ cursor: "pointer" }}>
              <td style={{ ...o, whiteSpace: "nowrap", fontWeight: 600 }}>{gioVN(d.bat_dau)}</td>
              <td style={o}><b>{d.ho_ten}</b> <span style={{ color: "#5B616B" }}>· {d.ma}</span></td>
              <td style={o}>{d.kieu_ten}{d.lop ? ` · ${d.lop}` : ""}</td>
              <td style={o}>{d.giao_vien_ten}</td>
              <td style={o}><NhanDemo ma={d.trang_thai} ten={d.trang_thai_ten} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ThemHoSo({ danhMuc, onDong, onXong }) {
  const [f, setF] = useState({ nguon: "website" });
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
    <Modal open onClose={onDong} size="md" title="Thêm hồ sơ tuyển sinh"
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
        <div style={{ gridColumn: "1 / -1" }}>{oChu("ghi_chu", "Ghi chú")}</div>
      </div>
      <p style={{ fontSize: 12.5, color: "#5B616B", marginBottom: 0 }}>Cần ít nhất tên phụ huynh hoặc số điện thoại để liên hệ.</p>
    </Modal>
  );
}

export default function TuyenSinh() {
  const [thamSo, setThamSo] = useSearchParams();
  const tab = TAB.some(([k]) => k === thamSo.get("tab")) ? thamSo.get("tab") : "tong-quan";
  const setTab = (k) => setThamSo(k === "tong-quan" ? {} : { tab: k }, { replace: true });
  const { user } = useAuth();
  const [danhMuc, setDanhMuc] = useState(null);
  const [tq, setTq] = useState(null);
  const [ds, setDs] = useState(null);
  const [demo, setDemo] = useState(null);
  const [loc, setLoc] = useState({ q: "", trang_thai: "", sale_chinh: "" });
  const [loi, setLoi] = useState("");
  const [moId, setMoId] = useState(null);
  const [moThem, setMoThem] = useState(false);
  const [lan, setLan] = useState(0);

  useEffect(() => { layDanhMucTuyenSinh().then(setDanhMuc).catch((e) => setLoi(loiTuyenSinh(e, "Không tải được danh mục tuyển sinh."))); }, []);

  const tai = useCallback(() => {
    setLoi("");
    const bao = (e) => setLoi(loiTuyenSinh(e, "Không tải được dữ liệu tuyển sinh."));
    if (tab === "tong-quan") layTongQuanTuyenSinh().then(setTq).catch(bao);
    if (tab === "ho-so") layHoSoTuyenSinh({ nhom: "khong_luu_tru", ...loc }).then(setDs).catch(bao);
    if (tab === "luu-tru") layHoSoTuyenSinh({ nhom: "luu_tru", q: loc.q }).then(setDs).catch(bao);
    if (tab === "lich-demo") layLichDemo().then(setDemo).catch(bao);
  }, [tab, loc]);
  useEffect(() => { tai(); }, [tai, lan]);

  const giaiDoan = TAB.find(([k]) => k === tab)[2];
  const themDuoc = !!danhMuc?.quyen?.them;
  const hangCho = (tieuDe, list, trong) => (
    <Card title={`${tieuDe} (${list.length})`}>
      {list.length ? <BangHoSo ds={list} onMo={setMoId} /> : <div style={{ fontSize: 13.5, color: "#5B616B" }}>{trong}</div>}
    </Card>
  );

  return (
    <Page className="v4page">
      <PageHeader
        crumbs={[{ label: "Tổng quan", to: "/" }, { label: "Tuyển sinh" }]}
        title="Tuyển sinh"
        description="Nhận hồ sơ → phân công người sale chính → demo → tư vấn → ghi danh. Cân nhắc thì hẹn chăm sóc lại, không đăng ký thì lưu trữ."
        actions={themDuoc ? <Button variant="primary" onClick={() => setMoThem(true)}>+ Thêm hồ sơ</Button> : null}
      />
      <div role="tablist" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {TAB.map(([k, ten, gd]) => (
          <Button key={k} role="tab" aria-selected={tab === k} size="sm" variant={tab === k ? "primary" : "ghost"} onClick={() => setTab(k)}
                  style={gd > 1 && tab !== k ? { opacity: 0.65 } : undefined}>{ten}</Button>
        ))}
      </div>
      {loi ? <Card><div style={{ color: "#B91C1C" }}>{loi}</div></Card> : null}

      {giaiDoan > 1 ? (
        <Card>
          <EmptyState icon="🛠️" title={`Phần này làm ở giai đoạn ${giaiDoan}`} hint={CHUA_LAM[tab]} />
        </Card>
      ) : null}

      {tab === "tong-quan" && tq ? (
        <div style={{ display: "grid", gap: 16 }}>
          <KpiGrid cols={4}>
            <Kpi ico="🗂️" icoClass="orange" label="Hồ sơ đang mở" value={tq.dang_mo} />
            <Kpi ico="✨" icoClass="blue" label="Hồ sơ mới trong tháng" value={tq.moi_trong_thang} />
            <Kpi ico="🎓" icoClass="green" label="Ghi danh trong tháng" value={tq.ghi_danh_trong_thang} />
            <Kpi ico="⚠️" icoClass="red" label="Chưa có người sale chính" value={tq.chua_phu_trach.length} />
          </KpiGrid>
          <Card title="Công việc">
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", fontSize: 13.5 }}>
              <span>Việc quá hạn: <b style={{ color: tq.viec_qua_han ? "#B91C1C" : undefined }}>{tq.viec_qua_han}</b></span>
              <span>· Việc chưa có người làm: <b style={{ color: tq.viec_cho_phan_cong ? "#B91C1C" : undefined }}>{tq.viec_cho_phan_cong}</b></span>
              <Button size="sm" onClick={() => setThamSo({ tab: "cong-viec", nhom: tq.viec_qua_han ? "qua_han" : "doi" }, { replace: true })}>Xem công việc</Button>
            </div>
          </Card>
          <Card title="Phễu tuyển sinh">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 10 }}>
              {tq.pheu.map((p) => (
                <button key={p.ma} type="button" onClick={() => { setLoc({ q: "", trang_thai: p.ma, sale_chinh: "" }); setTab(p.ma === "luu_tru" ? "luu-tru" : "ho-so"); }}
                        style={{ border: "1px solid #eadfce", borderRadius: 10, background: "#fff", padding: "12px 10px", cursor: "pointer", textAlign: "left" }}>
                  <div style={{ fontSize: 24, fontWeight: 800 }}>{p.so}</div>
                  <NhanTrangThai ma={p.ma} ten={p.ten} />
                </button>
              ))}
            </div>
          </Card>
          {hangCho("Hồ sơ chưa có người sale chính", tq.chua_phu_trach, "Mọi hồ sơ đang mở đều đã có người sale chính.")}
          {hangCho("Hẹn chăm sóc lại đã đến hạn", tq.hen_lai_den_han, "Không có hồ sơ cân nhắc nào đến hạn hẹn.")}
          <Card title={`Demo đã qua giờ, chờ ghi kết quả (${tq.demo_cho_ket_qua.length})`}><BangDemo ds={tq.demo_cho_ket_qua} onMo={setMoId} /></Card>
          <Card title={`Demo sắp tới (${tq.demo_sap_toi.length})`}><BangDemo ds={tq.demo_sap_toi} onMo={setMoId} /></Card>
        </div>
      ) : null}

      {(tab === "ho-so" || tab === "luu-tru") ? (
        <Card title={tab === "ho-so" ? `Hồ sơ tuyển sinh${ds ? ` (${ds.tong})` : ""}` : `Hồ sơ đã lưu trữ${ds ? ` (${ds.tong})` : ""}`}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
            <input style={{ ...oNhap, maxWidth: 280 }} placeholder="Tìm tên, mã, SĐT, phụ huynh" value={loc.q}
                   onChange={(e) => setLoc({ ...loc, q: e.target.value })} aria-label="Tìm hồ sơ" />
            {tab === "ho-so" ? (
              <>
                <select style={{ ...oNhap, maxWidth: 190 }} value={loc.trang_thai} onChange={(e) => setLoc({ ...loc, trang_thai: e.target.value })} aria-label="Lọc trạng thái">
                  <option value="">Mọi trạng thái (trừ lưu trữ)</option>
                  {(danhMuc?.trang_thai || []).filter((t) => t.ma !== "luu_tru").map((t) => <option key={t.ma} value={t.ma}>{t.ten}</option>)}
                </select>
                <select style={{ ...oNhap, maxWidth: 220 }} value={loc.sale_chinh} onChange={(e) => setLoc({ ...loc, sale_chinh: e.target.value })} aria-label="Lọc người sale chính">
                  <option value="">Mọi người sale chính</option>
                  <option value="toi">Hồ sơ của tôi</option>
                  <option value="chua">Chưa phân công</option>
                  {(danhMuc?.nhan_su || []).map((n) => <option key={n.id} value={n.id}>{n.ten}</option>)}
                </select>
              </>
            ) : null}
          </div>
          {ds ? <BangHoSo ds={ds.ds} onMo={setMoId} cotThem={tab === "luu-tru" ? ["Lý do lưu trữ", (h) => h.ly_do_luu_tru || "—"] : undefined} />
            : <div style={{ color: "#5B616B" }}>Đang tải…</div>}
        </Card>
      ) : null}

      {tab === "lich-demo" ? (
        <Card title={demo ? `Lịch demo từ ${ngayVN(demo.tu)} đến ${ngayVN(demo.den)} (${demo.ds.length})` : "Lịch demo"}>
          {demo ? <BangDemo ds={demo.ds} onMo={setMoId} /> : <div style={{ color: "#5B616B" }}>Đang tải…</div>}
          <p style={{ fontSize: 12.5, color: "#5B616B", marginBottom: 0 }}>Xếp lịch demo trong từng hồ sơ (nút “Xếp lịch demo”). Bấm một dòng để mở hồ sơ và ghi kết quả.</p>
        </Card>
      ) : null}

      {tab === "cong-viec" ? <TabCongViec danhMuc={danhMuc} toiId={user?.id} onMo={setMoId} lan={lan} /> : null}

      {moId ? <HoSoChiTiet id={moId} danhMuc={danhMuc} toiId={user?.id} onDong={() => setMoId(null)} onDoi={() => setLan((v) => v + 1)} /> : null}
      {moThem ? <ThemHoSo danhMuc={danhMuc} onDong={() => setMoThem(false)}
                         onXong={(h) => { setMoThem(false); setLan((v) => v + 1); setMoId(h.id); }} /> : null}
    </Page>
  );
}
