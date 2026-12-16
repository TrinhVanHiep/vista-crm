import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Badge, Button, Card, EmptyState, Field, Modal } from "../../ui";
import { hanhDongViec, layCongViecTuyenSinh, loiTuyenSinh } from "../../services/tuyenSinhService";
import { gioVN, o, oDau, oNhap } from "./dung-chung";
import { DsViecCD, HopViecCD } from "./ChienDich";

/**
 * Công việc tuyển sinh (giai đoạn 2, 14/12/2026). Chủ TT chốt: danh sách riêng, quá hạn chỉ nhắc — không tính lỗi nhiệm
 * vụ, không trừ thi đua. Việc do hệ thống sinh tự đóng khi hồ sơ sang bước (không có nút “Xong”); việc giao tay báo
 * xong phải ghi kết quả. Luật ở tuyen_sinh/cong_viec.py.
 */
const NHOM = [["cua_toi", "Việc của tôi"], ["doi", "Cả đội"], ["qua_han", "Quá hạn"], ["cho_phan_cong", "Chờ phân công"], ["kiem_duyet", "Kiểm duyệt"], ["chien_dich", "Chiến dịch"], ["da_dong", "Đã đóng (30 ngày)"]];

const NhanViec = ({ v }) => (v.trang_thai === "xong" ? <Badge tone="green">Đã xong</Badge>
  : v.trang_thai === "huy" ? <Badge tone="gray">Đã huỷ</Badge>
  : v.qua_han ? <Badge tone="red">Quá hạn</Badge> : <Badge tone="orange">Đang làm</Badge>);

/** Bảng việc dùng chung cho tab Công việc và cho từng hồ sơ. onLam(kieu, viec): kieu = xong | huy | giao-lai. */
export function BangViec({ ds, onMo, onLam, hienHoSo = true, duocSua, toiId }) {
  if (!ds.length) return <div style={{ fontSize: 13.5, color: "#5B616B" }}>Không có việc nào.</div>;
  const dau = [hienHoSo ? "Hồ sơ" : null, "Việc", "Người làm", "Hạn", "Trạng thái", ""].filter((x) => x !== null);
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: hienHoSo ? 820 : 640 }}>
        <thead><tr>{dau.map((t, i) => <th key={i} style={oDau}>{t}</th>)}</tr></thead>
        <tbody>
          {ds.map((v) => {
            const mo = v.trang_thai === "cho";
            const cuaToi = toiId && v.nguoi_lam === toiId;
            return (
              <tr key={v.id}>
                {hienHoSo ? (
                  <td style={{ ...o, cursor: "pointer" }} onClick={() => onMo?.(v.ho_so)}>
                    <b>{v.ho_ten}</b><div style={{ fontSize: 12, color: "#5B616B" }}>{v.ma} · {v.ho_so_trang_thai}</div>
                  </td>
                ) : null}
                <td style={o}>
                  <b>{v.tieu_de}</b>
                  <div style={{ fontSize: 12, color: "#5B616B" }}>
                    {v.tu_dong ? "Hệ thống tự sinh" : `Giao bởi ${v.nguoi_giao_ten || "—"}`}{v.mo_ta ? ` · ${v.mo_ta}` : ""}
                  </div>
                  {mo && v.goi_y ? <div style={{ fontSize: 12, color: "#8A7C6E", fontStyle: "italic" }}>{v.goi_y}</div> : null}
                  {!mo && v.ket_qua ? <div style={{ fontSize: 12.5, marginTop: 2 }}>{v.ket_qua}</div> : null}
                </td>
                <td style={{ ...o, color: v.nguoi_lam ? undefined : "#B91C1C", fontWeight: v.nguoi_lam ? 400 : 700 }}>{v.nguoi_lam_ten || "Chưa có người làm"}</td>
                <td style={{ ...o, whiteSpace: "nowrap", color: v.qua_han ? "#B91C1C" : undefined, fontWeight: v.qua_han ? 700 : 400 }}>{gioVN(v.han)}</td>
                <td style={o}><NhanViec v={v} />{!mo && v.dong_luc ? <div style={{ fontSize: 12, color: "#5B616B", marginTop: 3 }}>{gioVN(v.dong_luc)}</div> : null}</td>
                <td style={{ ...o, textAlign: "right", whiteSpace: "nowrap" }}>
                  {mo && v.tu_dong && hienHoSo ? <Button size="sm" onClick={() => onMo?.(v.ho_so)}>Mở hồ sơ</Button> : null}
                  {mo && !v.tu_dong && (cuaToi || duocSua) ? <Button size="sm" variant="primary" onClick={() => onLam("xong", v)}>Báo xong</Button> : null}{" "}
                  {mo && duocSua ? <Button size="sm" onClick={() => onLam("giao-lai", v)}>{v.nguoi_lam ? "Giao lại" : "Giao việc"}</Button> : null}{" "}
                  {mo && !v.tu_dong && duocSua ? <Button size="sm" onClick={() => onLam("huy", v)}>Huỷ</Button> : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const sangO = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

/** Hộp thoại Báo xong / Huỷ / Giao lại cho một việc. onXong() được gọi sau khi máy chủ nhận. */
export function HopViec({ kieu, viec, nhanSu, onDong, onXong }) {
  const [f, setF] = useState(kieu === "giao-lai" ? { nguoi_lam: viec.nguoi_lam || "", han: sangO(viec.han) } : {});
  const [loi, setLoi] = useState("");
  const [dang, setDang] = useState(false);
  const TIEU_DE = { xong: "Báo xong việc", huy: "Huỷ việc", "giao-lai": viec.nguoi_lam ? "Giao lại việc" : "Giao việc cho người làm" };
  const luu = async () => {
    setDang(true); setLoi("");
    try {
      const d = kieu === "giao-lai" ? { nguoi_lam: f.nguoi_lam || null, han: f.han ? new Date(f.han).toISOString() : null } : f;
      await hanhDongViec(viec.id, kieu, d);
      onXong();
    } catch (e) { setLoi(loiTuyenSinh(e, "Không thực hiện được.")); } finally { setDang(false); }
  };
  return (
    <Modal open onClose={onDong} size="md" title={TIEU_DE[kieu]}
           footer={<><Button onClick={onDong} disabled={dang}>Đóng</Button><Button variant="primary" loading={dang} onClick={luu}>Lưu</Button></>}>
      <p style={{ marginTop: 0, fontSize: 13.5 }}><b>{viec.tieu_de}</b> — {viec.ho_ten} ({viec.ma})</p>
      {loi ? <div style={{ color: "#B91C1C", marginBottom: 10, fontSize: 13.5 }}>{loi}</div> : null}
      <div style={{ display: "grid", gap: 12 }}>
        {kieu === "xong" ? (
          <Field label="Kết quả" required hint="Ví dụ: đã gọi, phụ huynh hẹn thứ 7 đưa con đến.">
            <textarea style={{ ...oNhap, minHeight: 84 }} value={f.ket_qua || ""} onChange={(e) => setF({ ...f, ket_qua: e.target.value })} />
          </Field>
        ) : null}
        {kieu === "huy" ? (
          <Field label="Lý do huỷ" required>
            <textarea style={{ ...oNhap, minHeight: 70 }} value={f.ly_do || ""} onChange={(e) => setF({ ...f, ly_do: e.target.value })} />
          </Field>
        ) : null}
        {kieu === "giao-lai" ? (
          <>
            <Field label="Người làm" required>
              <select style={oNhap} value={f.nguoi_lam || ""} onChange={(e) => setF({ ...f, nguoi_lam: e.target.value })}>
                <option value="">— Chọn nhân sự —</option>
                {(nhanSu || []).map((n) => <option key={n.id} value={n.id}>{n.ten} · {n.vai}</option>)}
              </select>
            </Field>
            <Field label="Hạn">
              <input style={oNhap} type="datetime-local" value={f.han || ""} onChange={(e) => setF({ ...f, han: e.target.value })} />
            </Field>
          </>
        ) : null}
      </div>
    </Modal>
  );
}

/** Tab 04 · Công việc & nhân sự. */
export default function TabCongViec({ danhMuc, toiId, onMo, lan }) {
  const [thamSo, setThamSo] = useSearchParams();
  const nhom = NHOM.some(([k]) => k === thamSo.get("nhom")) ? thamSo.get("nhom") : "cua_toi";
  const [dl, setDl] = useState(null);
  const [loi, setLoi] = useState("");
  const [hop, setHop] = useState(null);
  const [lanRieng, setLanRieng] = useState(0);
  const tai = useCallback(() => {
    setLoi("");
    layCongViecTuyenSinh({ nhom }).then(setDl).catch((e) => setLoi(loiTuyenSinh(e, "Không tải được công việc.")));
  }, [nhom]);
  useEffect(() => { tai(); }, [tai, lan, lanRieng]);
  const duocSua = !!danhMuc?.quyen?.sua;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="ts4-khung">
        <div className="ts4-khung__dau">
          <div><h2>Công việc & kiểm duyệt</h2><p>Việc tự sinh theo từng bước của hồ sơ và việc giao tay</p></div>
        </div>
        <div className="ts4-chips" role="group" aria-label="Nhóm công việc">
          {NHOM.filter(([k]) => dl?.thay_ca_doi !== false || !["cho_phan_cong"].includes(k)).map(([k, ten]) => (
            <button key={k} type="button" className="ts4-chip" aria-pressed={nhom === k}
                    onClick={() => setThamSo({ tab: "cong-viec", nhom: k }, { replace: true })}>
              {ten}{dl?.dem?.[k] != null ? <b>{dl.dem[k]}</b> : null}
            </button>
          ))}
        </div>
        <div className="ts4-khung__than">
        {loi ? <div style={{ color: "#B91C1C", marginBottom: 10 }}>{loi}</div> : null}
        {!dl ? <div style={{ color: "#5B616B" }}>Đang tải…</div>
          : nhom === "chien_dich" ? <DsViecCD ds={dl.viec_cd || []} hienCD onMo={(v) => setHop({ kieu: "cd", viec: v })} />
          : dl.ds.length ? <BangViec ds={dl.ds} onMo={onMo} onLam={(kieu, viec) => setHop({ kieu, viec })} duocSua={duocSua} toiId={toiId} />
          : <EmptyState icon="✅" title="Không có việc nào ở nhóm này" hint="Việc tự sinh xuất hiện theo từng bước của hồ sơ; việc giao tay tạo trong từng hồ sơ (nút “Giao việc”)." />}
        <p style={{ fontSize: 12.5, color: "#5B616B", marginBottom: 0 }}>
          Việc quá hạn chỉ được nhắc (người làm trước, quá 24 giờ thì báo quản lý) — không tính lỗi nhiệm vụ, không trừ điểm thi đua.
          Hạn của từng loại việc chỉnh ở Cài đặt hệ thống › Thời gian › Tuyển sinh.
        </p>
        </div>
      </section>
      {dl?.thay_ca_doi ? (
        <Card title={`Nhân sự tuyển sinh (${dl.nhan_su.length})`}>
          {dl.nhan_su.length ? (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 520 }}>
                <thead><tr>{["Nhân sự", "Vai trò", "Hồ sơ đang phụ trách", "Việc đang mở", "Quá hạn"].map((t) => <th key={t} style={oDau}>{t}</th>)}</tr></thead>
                <tbody>
                  {dl.nhan_su.map((n) => (
                    <tr key={n.id}>
                      <td style={{ ...o, fontWeight: 700 }}>{n.ten}</td>
                      <td style={o}>{n.vai}</td>
                      <td style={o}>{n.ho_so_phu_trach}</td>
                      <td style={o}>{n.viec_mo}</td>
                      <td style={{ ...o, color: n.qua_han ? "#B91C1C" : undefined, fontWeight: n.qua_han ? 700 : 400 }}>{n.qua_han}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div style={{ fontSize: 13.5, color: "#5B616B" }}>Chưa ai được phân công hồ sơ hoặc việc tuyển sinh.</div>}
        </Card>
      ) : null}
      {hop?.kieu === "cd" ? <HopViecCD v={hop.viec} onDong={() => setHop(null)} onXong={() => { setHop(null); setLanRieng((x) => x + 1); }} /> : null}
      {hop && hop.kieu !== "cd" ? <HopViec kieu={hop.kieu} viec={hop.viec} nhanSu={danhMuc?.nhan_su} onDong={() => setHop(null)}
                      onXong={() => { setHop(null); setLanRieng((x) => x + 1); }} /> : null}
    </div>
  );
}
