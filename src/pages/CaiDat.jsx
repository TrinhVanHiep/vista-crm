import { useEffect, useMemo, useState } from "react";
import apiClient from "../services/apiClient";
import { Badge, Button, Card, Modal, Page, PageHeader } from "../ui";
import { napCaiDat } from "../utils/caiDat";

/**
 * Cài đặt hệ thống (13/11/2026, hồ sơ .bdt/work/CAI-DAT) — chủ TT tự chỉnh luật vận hành:
 * Thời gian · Phân quyền & giao việc · Tính năng · Lịch sử. Chỉ Super admin sửa; quản trị khác xem.
 * Danh mục, kiểu, khoảng giá trị, mặc định đều do máy chủ trả (cai_dat/dinh_nghia.py).
 */
const TABS = [
  ["thoi_gian", "Thời gian"],
  ["ma_tran", "Quyền Xem / Thêm / Sửa / Xoá"],
  ["vai_tro", "Vai trò"],
  ["quyen", "Phân quyền & giao việc"],
  ["tinh_nang", "Tính năng"],
  ["lich_su", "Lịch sử thay đổi"],
];

const loiApi = (e, macDinh) => {
  const d = e?.response?.data;
  if (d && typeof d === "object") {
    const v = d.detail || Object.values(d)[0];
    return Array.isArray(v) ? v[0] : String(v || macDinh);
  }
  return macDinh;
};

const bang = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const hienGiaTri = (d, v, tenVai) => {
  if (v === null || v === undefined) return "—";
  if (d?.kieu === "bat_tat" || typeof v === "boolean") return v ? "Bật" : "Tắt";
  if (Array.isArray(v)) {
    if (d?.kieu === "chon_nhieu") return v.map((x) => (d.lua_chon.find((l) => l[0] === x) || [x, x])[1]).join(", ") || "(không mục nào)";
    return v.map((x) => tenVai[x] || x).join(", ") || "(chỉ Super admin)";
  }
  if (typeof v === "object") return `${v.ten || ""}: ${v.co ? "có quyền" : "không"}`;
  return `${v}${d?.don_vi ? ` ${d.don_vi}` : ""}`;
};

function nhomTheoMuc(ds) {
  const ra = [];
  ds.forEach((d) => {
    let n = ra.find((x) => x.muc === d.muc);
    if (!n) { n = { muc: d.muc, ds: [] }; ra.push(n); }
    n.ds.push(d);
  });
  return ra;
}

function DongCaiDat({ d, giaTri, doi, duocSua, onDoi }) {
  const daSua = !bang(giaTri, d.mac_dinh);
  let o;
  if (d.kieu === "so") {
    o = (
      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
        <input type="number" min={d.min} max={d.max} value={giaTri ?? ""} disabled={!duocSua}
               aria-label={d.ten}
               onChange={(e) => onDoi(d.khoa, e.target.value === "" ? "" : Number(e.target.value))}
               style={{ width: 92, minHeight: 38 }} />
        {d.don_vi ? <span style={{ color: "#5B616B" }}>{d.don_vi}</span> : null}
      </span>
    );
  } else if (d.kieu === "bat_tat") {
    o = (
      <label style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: duocSua ? "pointer" : "default" }}>
        <input type="checkbox" checked={!!giaTri} disabled={!duocSua} onChange={(e) => onDoi(d.khoa, e.target.checked)}
               style={{ width: 18, height: 18 }} />
        <b style={{ color: giaTri ? "#178A4C" : "#8a7a66" }}>{giaTri ? "Bật" : "Tắt"}</b>
      </label>
    );
  } else if (d.kieu === "chon_nhieu") {
    o = (
      <span style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        {d.lua_chon.map(([ma, ten]) => (
          <label key={ma} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <input type="checkbox" checked={(giaTri || []).includes(ma)} disabled={!duocSua}
                   onChange={(e) => onDoi(d.khoa, e.target.checked ? [...(giaTri || []), ma] : (giaTri || []).filter((x) => x !== ma))} />
            {ten}
          </label>
        ))}
      </span>
    );
  }
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: "6px 16px", padding: "12px 0",
                  borderTop: "1px solid #f0e8dc", alignItems: "center" }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 600 }}>
          {d.ten} {doi ? <Badge tone="orange">Chưa lưu</Badge> : daSua ? <Badge tone="blue">Đã chỉnh</Badge> : null}
        </div>
        <div style={{ fontSize: 13, color: "#5B616B", marginTop: 2 }}>{d.mo_ta}</div>
        <div style={{ fontSize: 12, color: "#8a7a66", marginTop: 2 }}>
          Mặc định: {hienGiaTri(d, d.mac_dinh, {})}
          {d.sua_boi ? ` · sửa bởi ${d.sua_boi}` : ""}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
        {o}
        {duocSua && daSua ? (
          <Button variant="ghost" size="sm" onClick={() => onDoi(d.khoa, d.mac_dinh)} title="Trả về giá trị mặc định">Về mặc định</Button>
        ) : null}
      </div>
    </div>
  );
}

const TH_VAI = { padding: "8px 4px", borderBottom: "2px solid #eadfce", width: 84, fontSize: 12, lineHeight: 1.3,
                 verticalAlign: "bottom", textAlign: "center" };

function BangQuyen({ ds, vai, nhap, duocSua, onDoi }) {
  const cot = vai.filter((v) => v.ten !== "superadmin");
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 300 + (cot.length + 1) * 84, fontSize: 13.5 }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left", padding: "8px 6px", borderBottom: "2px solid #eadfce", width: 300 }}>Quyền / việc</th>
            <th style={{ ...TH_VAI }} title="Luôn có mọi quyền">Super admin</th>
            {cot.map((v) => (
              <th key={v.ten} style={TH_VAI}>{v.hien_thi}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {nhomTheoMuc(ds).map((n) => [
            <tr key={`m-${n.muc}`}>
              <td colSpan={cot.length + 2} style={{ padding: "12px 6px 4px", fontWeight: 700, color: "#B7791F" }}>{n.muc}</td>
            </tr>,
            ...n.ds.map((d) => {
              const gt = nhap[d.khoa] ?? d.gia_tri;
              const doi = d.khoa in nhap && !bang(nhap[d.khoa], d.gia_tri);
              return (
                <tr key={d.khoa} style={{ borderTop: "1px solid #f0e8dc", background: doi ? "#FFF7EC" : undefined }}>
                  <td style={{ padding: "8px 6px" }}>
                    <div style={{ fontWeight: 600 }}>{d.ten}</div>
                    <div style={{ fontSize: 12, color: "#5B616B" }}>{d.mo_ta}</div>
                  </td>
                  <td style={{ textAlign: "center" }}><input type="checkbox" checked disabled aria-label={`${d.ten} — Super admin`} /></td>
                  {cot.map((v) => (
                    <td key={v.ten} style={{ textAlign: "center" }}>
                      <input type="checkbox" checked={gt.includes(v.ten)} disabled={!duocSua}
                             aria-label={`${d.ten} — ${v.hien_thi}`}
                             onChange={(e) => onDoi(d.khoa, e.target.checked ? [...gt, v.ten] : gt.filter((x) => x !== v.ten))} />
                    </td>
                  ))}
                </tr>
              );
            }),
          ])}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Bảng quyền theo phân hệ (11/12/2026): mỗi hàng một phân hệ, mỗi vai 4 ô Xem / Thêm / Sửa / Xoá.
 * Mỗi ô là một khoá `mq_<phân hệ>_<hành động>` (backend cai_dat/phan_quyen.py).
 */
function MaTranQuyen({ ds, vai, hanhDong, nhap, duocSua, onDoi }) {
  const cot = vai.filter((v) => v.ten !== "superadmin");
  const phanHe = nhomTheoMuc(ds);
  const o = { padding: "6px 4px", borderLeft: "1px solid #f0e8dc", textAlign: "center", whiteSpace: "nowrap" };
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 240 + cot.length * 128, fontSize: 13.5 }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left", padding: "8px 6px", borderBottom: "2px solid #eadfce", width: 240 }}>Phân hệ</th>
            {cot.map((v) => (
              <th key={v.ten} style={{ ...TH_VAI, width: 128, borderLeft: "1px solid #f0e8dc" }}>
                {v.hien_thi}
                <div style={{ fontWeight: 400, color: "#8A7C6E", fontSize: 11, marginTop: 3, letterSpacing: 1 }}>
                  {hanhDong.map((h) => h.ten[0]).join(" · ")}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {phanHe.map((n) => {
            const theoHd = Object.fromEntries(n.ds.map((d) => [d.hanh_dong, d]));
            const dau = n.ds[0];
            return (
              <tr key={n.muc} style={{ borderTop: "1px solid #f0e8dc" }}>
                <td style={{ padding: "8px 6px" }}>
                  <div style={{ fontWeight: 600 }}>{n.muc}
                    {dau?.da_ap_dung ? null : <span title="Phân hệ này chưa chuyển sang đọc bảng quyền: với các vai có sẵn, hệ thống vẫn theo luật cũ cho đến đợt cập nhật của phân hệ."
                                                  style={{ marginLeft: 6, fontSize: 11, fontWeight: 600, color: "#B7791F", background: "#FFF7EC", borderRadius: 6, padding: "1px 6px" }}>sắp áp dụng</span>}
                  </div>
                  <div style={{ fontSize: 12, color: "#5B616B" }}>{dau?.mo_ta}</div>
                </td>
                {cot.map((v) => (
                  <td key={v.ten} style={o}>
                    {hanhDong.map((h) => {
                      const d = theoHd[h.ma];
                      if (!d) return null;
                      const gt = nhap[d.khoa] ?? d.gia_tri;
                      const doi = d.khoa in nhap && !bang(nhap[d.khoa], d.gia_tri);
                      return (
                        <input key={h.ma} type="checkbox" checked={gt.includes(v.ten)} disabled={!duocSua}
                               title={`${n.muc} — ${h.ten} — ${v.hien_thi}`} aria-label={`${n.muc} — ${h.ten} — ${v.hien_thi}`}
                               style={{ margin: "0 4px", outline: doi ? "2px solid #F26522" : undefined }}
                               onChange={(e) => onDoi(d.khoa, e.target.checked ? [...gt, v.ten] : gt.filter((x) => x !== v.ten))} />
                      );
                    })}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Tạo / đổi tên / xoá vai trò (11/12/2026). Vai có sẵn chỉ đổi tên hiển thị; vai mới tạm có đủ quyền. */
const PHAM_VI = [["toan", "Toàn trung tâm"], ["lop_minh", "Chỉ lớp mình dạy"]];

function VaiTro({ ds, duocSua, onDoi }) {
  const [ten, setTen] = useState("");
  // Phạm vi dữ liệu của vai tự tạo (11/12/2026): bảng quyền nói được làm GÌ, phạm vi nói trên dữ liệu NÀO.
  const [phamVi, setPhamVi] = useState("toan");
  const [sua, setSua] = useState(null); // {id, hien_thi}
  const [loi, setLoi] = useState("");
  const [dang, setDang] = useState(false);
  const [hoiXoa, setHoiXoa] = useState(null);
  const goi = async (viec, macDinh) => {
    setLoi(""); setDang(true);
    try { await viec(); await onDoi(); return true; } catch (e) { setLoi(loiApi(e, macDinh)); return false; } finally { setDang(false); }
  };
  const tao = async () => {
    if (await goi(() => apiClient.post("/roles/roles/", { display_name: ten.trim(), pham_vi: phamVi }), "Không tạo được vai trò.")) setTen("");
  };
  const luuTen = async () => {
    if (await goi(() => apiClient.patch(`/roles/roles/${sua.id}/`, { display_name: sua.hien_thi.trim() }), "Không đổi được tên.")) setSua(null);
  };
  const doiPhamVi = (v, moi) => goi(() => apiClient.patch(`/roles/roles/${v.id}/`, { pham_vi: moi }), "Không đổi được phạm vi.");
  const xoa = async () => {
    const v = hoiXoa; setHoiXoa(null);
    await goi(() => apiClient.delete(`/roles/roles/${v.id}/`), "Không xoá được vai trò.");
  };
  const oNhap = { padding: "8px 10px", border: "1px solid #d9cdb8", borderRadius: 8, fontSize: 13.5, minWidth: 220 };
  return (
    <Card title="Vai trò">
      <p style={{ marginTop: 0, color: "#5B616B", fontSize: 13.5 }}>
        Vai có sẵn của hệ thống chỉ đổi được tên hiển thị. Vai mới tạo có đủ quyền Xem / Thêm / Sửa / Xoá ở mọi phân hệ
        trừ “Cài đặt & vai trò” — chỉnh lại ở tab “Quyền Xem / Thêm / Sửa / Xoá”. Gán vai cho nhân sự ở Hành chính - Nhân sự › Sửa thông tin.
        <br />
        <b>Phạm vi</b> của vai tự tạo: “Toàn trung tâm” thấy học sinh, lớp, ca dạy, báo cáo của cả trung tâm; “Chỉ lớp mình dạy”
        chỉ thấy lớp và ca được gán như một giáo viên. Vai tự tạo không có quyền duyệt / ký của quản lý.
      </p>
      {loi ? <div style={{ color: "#B91C1C", marginBottom: 10, fontSize: 13.5 }}>{loi}</div> : null}
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 720, fontSize: 13.5 }}>
          <thead>
            <tr style={{ textAlign: "left" }}>
              {["Tên vai trò", "Mã", "Loại", "Phạm vi dữ liệu", "Số tài khoản", ""].map((h) => (
                <th key={h} style={{ padding: "8px 6px", borderBottom: "2px solid #eadfce" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ds.map((v) => (
              <tr key={v.id} style={{ borderTop: "1px solid #f0e8dc" }}>
                <td style={{ padding: "8px 6px", fontWeight: 600 }}>
                  {sua?.id === v.id
                    ? <input style={oNhap} value={sua.hien_thi} onChange={(e) => setSua({ ...sua, hien_thi: e.target.value })} aria-label="Tên vai trò" />
                    : v.hien_thi}
                </td>
                <td style={{ padding: "8px 6px", color: "#5B616B" }}>{v.ten}</td>
                <td style={{ padding: "8px 6px" }}>{v.he_thong ? <Badge>Có sẵn</Badge> : <Badge tone="orange">Tự tạo</Badge>}</td>
                <td style={{ padding: "8px 6px" }}>
                  {v.he_thong ? <span style={{ color: "#8A7C6E" }}>theo vai có sẵn</span> : (
                    <select value={v.pham_vi || "toan"} disabled={!duocSua || dang} aria-label={`Phạm vi của ${v.hien_thi}`}
                            style={{ ...oNhap, minWidth: 170, padding: "6px 8px" }} onChange={(e) => doiPhamVi(v, e.target.value)}>
                      {PHAM_VI.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                    </select>
                  )}
                </td>
                <td style={{ padding: "8px 6px" }}>{v.so_nguoi}</td>
                <td style={{ padding: "8px 6px", textAlign: "right", whiteSpace: "nowrap" }}>
                  {!duocSua ? null : sua?.id === v.id ? (
                    <>
                      <Button variant="primary" disabled={dang || !sua.hien_thi.trim()} onClick={luuTen}>Lưu</Button>{" "}
                      <Button variant="ghost" disabled={dang} onClick={() => setSua(null)}>Huỷ</Button>
                    </>
                  ) : (
                    <>
                      <Button variant="ghost" disabled={dang} onClick={() => setSua({ id: v.id, hien_thi: v.hien_thi })}>Đổi tên</Button>{" "}
                      {v.he_thong ? null : (
                        <Button variant="ghost" disabled={dang || v.so_nguoi > 0}
                                title={v.so_nguoi > 0 ? "Còn tài khoản mang vai này — đổi vai cho họ trước" : "Xoá vai trò"}
                                onClick={() => setHoiXoa(v)}>Xoá</Button>
                      )}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {duocSua ? (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14, alignItems: "center" }}>
          <input style={oNhap} value={ten} onChange={(e) => setTen(e.target.value)} placeholder="Tên vai trò mới, vd. Trợ giảng" aria-label="Tên vai trò mới" />
          <select value={phamVi} onChange={(e) => setPhamVi(e.target.value)} aria-label="Phạm vi dữ liệu của vai mới"
                  style={{ ...oNhap, minWidth: 170 }}>
            {PHAM_VI.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
          <Button variant="primary" disabled={dang || !ten.trim()} onClick={tao}>Thêm vai trò</Button>
        </div>
      ) : null}
      {hoiXoa ? (
        <Modal open title="Xoá vai trò" onClose={() => setHoiXoa(null)}
               footer={<><Button variant="ghost" onClick={() => setHoiXoa(null)}>Huỷ</Button><Button variant="primary" onClick={xoa}>Xoá</Button></>}>
          Xoá vai trò “{hoiXoa.hien_thi}”? Vai này sẽ bị gỡ khỏi mọi ô trong bảng quyền.
        </Modal>
      ) : null}
    </Card>
  );
}

function QuyenRieng({ duocSua }) {
  const [du, setDu] = useState(null);
  const [loi, setLoi] = useState("");
  const [tim, setTim] = useState("");
  useEffect(() => {
    apiClient.get("/cai-dat/quyen-rieng/").then(({ data }) => setDu(data)).catch((e) => setLoi(loiApi(e, "Không tải được danh sách.")));
  }, []);
  const doi = async (u, nhom, bat) => {
    setLoi("");
    try {
      const { data } = await apiClient.post("/cai-dat/quyen-rieng/", { user_id: u.id, nhom, bat });
      setDu((d) => ({ ...d, nhan_su: d.nhan_su.map((x) => (x.id === u.id ? { ...x, nhom: data.nhom } : x)) }));
    } catch (e) {
      setLoi(loiApi(e, "Không lưu được."));
    }
  };
  const ds = (du?.nhan_su || []).filter((u) => !tim.trim() || `${u.ten} ${u.vai}`.toLowerCase().includes(tim.trim().toLowerCase()));
  return (
    <Card title="Quyền riêng từng người">
      <p style={{ marginTop: 0, color: "#5B616B", fontSize: 13.5 }}>
        Cấp thêm cho một người cụ thể mà không mở cho cả vai. Có hiệu lực khi người đó tải lại trang.
      </p>
      {du ? (
        <>
          <input type="search" placeholder="Tìm nhân sự…" value={tim} onChange={(e) => setTim(e.target.value)}
                 style={{ minHeight: 38, width: "100%", maxWidth: 320, marginBottom: 10 }} />
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 520, fontSize: 13.5 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left", padding: "6px", borderBottom: "2px solid #eadfce" }}>Nhân sự</th>
                  {du.nhom.map((n) => (
                    <th key={n.ma} style={{ padding: "6px", borderBottom: "2px solid #eadfce" }} title={n.ten}>{n.ten.split(" (")[0]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ds.map((u) => (
                  <tr key={u.id} style={{ borderTop: "1px solid #f0e8dc" }}>
                    <td style={{ padding: "6px" }}>{u.ten} <span style={{ color: "#8a7a66", fontSize: 12 }}>· {u.vai}</span></td>
                    {du.nhom.map((n) => (
                      <td key={n.ma} style={{ textAlign: "center" }}>
                        <input type="checkbox" checked={u.nhom.includes(n.ma)} disabled={!duocSua}
                               aria-label={`${n.ten} — ${u.ten}`} onChange={(e) => doi(u, n.ma, e.target.checked)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul style={{ fontSize: 12.5, color: "#5B616B", paddingLeft: 18 }}>
            {du.nhom.map((n) => <li key={n.ma}>{n.ten}</li>)}
          </ul>
        </>
      ) : <div style={{ color: "#5B616B" }}>{loi || "Đang tải…"}</div>}
      {du && loi ? <div style={{ color: "#B91C1C" }}>{loi}</div> : null}
    </Card>
  );
}

function LichSu({ tenVai, theoKhoa }) {
  const [ds, setDs] = useState(null);
  const [loi, setLoi] = useState("");
  useEffect(() => {
    apiClient.get("/cai-dat/lich-su/").then(({ data }) => setDs(data)).catch((e) => setLoi(loiApi(e, "Không tải được lịch sử.")));
  }, []);
  if (!ds) return <Card><div style={{ color: "#5B616B" }}>{loi || "Đang tải…"}</div></Card>;
  return (
    <Card title="Lịch sử thay đổi">
      {ds.length ? (
        <div style={{ overflowX: "auto" }}>
          <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 560, fontSize: 13.5 }}>
            <thead>
              <tr>
                {["Lúc", "Người đổi", "Mục", "Cũ", "Mới"].map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: 6, borderBottom: "2px solid #eadfce" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ds.map((x) => (
                <tr key={x.id} style={{ borderTop: "1px solid #f0e8dc" }}>
                  <td style={{ padding: 6, whiteSpace: "nowrap" }}>{new Date(x.luc).toLocaleString("vi-VN")}</td>
                  <td style={{ padding: 6 }}>{x.nguoi}</td>
                  <td style={{ padding: 6 }}>{x.ten}</td>
                  <td style={{ padding: 6, color: "#8a7a66" }}>{hienGiaTri(theoKhoa[x.khoa], x.cu, tenVai)}</td>
                  <td style={{ padding: 6, fontWeight: 600 }}>{hienGiaTri(theoKhoa[x.khoa], x.moi, tenVai)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <div style={{ color: "#5B616B" }}>Chưa có thay đổi nào — hệ thống đang chạy theo mặc định.</div>}
    </Card>
  );
}

export default function CaiDat() {
  const [tab, setTab] = useState("thoi_gian");
  const [du, setDu] = useState(null);
  const [nhap, setNhap] = useState({});
  const [loi, setLoi] = useState("");
  const [bao, setBao] = useState("");
  const [dangLuu, setDangLuu] = useState(false);
  // Hỏi lại bằng hộp trong trang (03/12/2026): window.confirm bị trình duyệt nhúng (mở link
  // từ Zalo…) hoặc trình duyệt đã chặn hộp thoại trả về "Huỷ" ngay mà không hiện gì -> bấm
  // Lưu không có tác dụng, không báo lỗi.
  const [hoiLuu, setHoiLuu] = useState(false);

  const tai = () => apiClient.get("/cai-dat/")
    .then(({ data }) => { setDu(data); setNhap({}); })
    .catch((e) => setLoi(loiApi(e, "Không tải được cài đặt.")));
  useEffect(() => { tai(); }, []);

  const theoKhoa = useMemo(() => Object.fromEntries((du?.danh_muc || []).map((d) => [d.khoa, d])), [du]);
  const tenVai = useMemo(() => Object.fromEntries((du?.vai || []).map((v) => [v.ten, v.hien_thi])), [du]);
  const doi = Object.keys(nhap).filter((k) => theoKhoa[k] && !bang(nhap[k], theoKhoa[k].gia_tri));
  // Bảng quyền + vai trò: quản lý và super admin sửa (11/12/2026); các tab khác vẫn chỉ super admin.
  const TAB_QUYEN = ["quyen", "ma_tran", "vai_tro"];
  const duocSua = TAB_QUYEN.includes(tab) ? !!du?.duoc_sua_quyen : !!du?.duoc_sua;

  const onDoi = (khoa, v) => { setBao(""); setLoi(""); setNhap((n) => ({ ...n, [khoa]: v })); };

  const luu = async () => {
    setHoiLuu(false);
    const goi = {};
    doi.forEach((k) => {
      const d = theoKhoa[k];
      goi[k] = bang(nhap[k], d.mac_dinh) && d.kieu !== "vai" ? null : nhap[k];
    });
    setDangLuu(true);
    setLoi("");
    try {
      await apiClient.put("/cai-dat/", goi);
      await tai();
      await napCaiDat(true);
      setBao(`Đã lưu ${doi.length} thay đổi. Mọi người thấy hiệu lực khi tải lại trang.`);
    } catch (e) {
      setLoi(loiApi(e, "Không lưu được cài đặt."));
    } finally {
      setDangLuu(false);
    }
  };

  const ds = (du?.danh_muc || []).filter((d) => d.nhom === tab && !d.an);
  return (
    <Page className="v4page">
      <PageHeader
        crumbs={[{ label: "Tổng quan", to: "/" }, { label: "Cài đặt hệ thống" }]}
        title="Cài đặt hệ thống"
        description="Mốc thời gian, phân quyền và giao việc, bật / tắt tính năng — áp dụng cho toàn trung tâm."
      />
      {du && !duocSua ? (
        <div style={{ background: "#eef2fb", color: "#2F5DB8", borderRadius: 10, padding: "10px 14px", marginBottom: 12, fontSize: 13.5 }}>
          {TAB_QUYEN.includes(tab) ? "Bạn đang xem. Chỉ người có quyền “Cài đặt & vai trò — Sửa” được sửa bảng quyền và vai trò."
            : "Bạn đang xem. Chỉ chủ trung tâm (Super admin) được sửa cài đặt ở tab này."}
        </div>
      ) : null}
      <div role="tablist" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {TABS.map(([k, ten]) => (
          <Button key={k} role="tab" aria-selected={tab === k} variant={tab === k ? "primary" : "ghost"} onClick={() => setTab(k)}>{ten}</Button>
        ))}
      </div>
      {!du ? <Card><div style={{ color: loi ? "#B91C1C" : "#5B616B" }}>{loi || "Đang tải…"}</div></Card> : null}
      {du && tab === "lich_su" ? <LichSu tenVai={tenVai} theoKhoa={theoKhoa} /> : null}
      {du && tab === "ma_tran" ? (
        <Card title="Quyền Xem / Thêm / Sửa / Xoá theo phân hệ">
          <p style={{ marginTop: 0, color: "#5B616B", fontSize: 13.5 }}>
            Mỗi vai có 4 ô theo thứ tự <b>X</b>em · <b>T</b>hêm · <b>S</b>ửa · <b>X</b>oá. Super admin luôn có mọi quyền. Phân hệ gắn nhãn
            “sắp áp dụng” chưa đọc bảng này: các vai có sẵn vẫn theo luật cũ cho đến đợt cập nhật của phân hệ đó. Các luật kiểm soát
            (không tự ký thi đua, không tự sửa lương của mình, người lập và người duyệt khác nhau) không tắt được ở đây.
          </p>
          <MaTranQuyen ds={ds} vai={du.vai || []} hanhDong={du.hanh_dong || []} nhap={nhap} duocSua={duocSua} onDoi={onDoi} />
        </Card>
      ) : null}
      {du && tab === "vai_tro" ? <VaiTro ds={du.vai_chi_tiet || []} duocSua={duocSua} onDoi={async () => { await tai(); await napCaiDat(true); }} /> : null}
      {du && tab === "quyen" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Card title="Quyền theo vai">
            <p style={{ marginTop: 0, color: "#5B616B", fontSize: 13.5 }}>
              Tích vai nào thì vai đó có quyền / phụ trách việc đó. Mục “Giao việc”: vai được tích nhận thông báo, popup
              nhắc và chịu điểm thi đua quản lý của loại việc đó. Vai quản lý (Super Admin, Admin, Quản lý cơ sở, Quản lý đào tạo) duyệt được cả việc / đơn của chính mình.
            </p>
            <BangQuyen ds={ds} vai={du.vai || []} nhap={nhap} duocSua={duocSua} onDoi={onDoi} />
          </Card>
          <QuyenRieng duocSua={duocSua} />
        </div>
      ) : null}
      {du && (tab === "thoi_gian" || tab === "tinh_nang") ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {nhomTheoMuc(ds).map((n) => (
            <Card key={n.muc} title={n.muc}>
              {n.ds.map((d) => (
                <DongCaiDat key={d.khoa} d={d} giaTri={nhap[d.khoa] ?? d.gia_tri} duocSua={duocSua}
                            doi={d.khoa in nhap && !bang(nhap[d.khoa], d.gia_tri)} onDoi={onDoi} />
              ))}
            </Card>
          ))}
        </div>
      ) : null}
      {duocSua && tab !== "lich_su" && tab !== "vai_tro" && (doi.length || loi || bao) ? (
        <div style={{ position: "sticky", bottom: 0, background: "#fffaf3", borderTop: "1px solid #eadfce", padding: "12px 0",
                      marginTop: 16, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", zIndex: 5 }}>
          {doi.length ? <b>{doi.length} thay đổi chưa lưu</b> : null}
          {doi.length ? (
            <>
              <Button variant="primary" disabled={dangLuu} onClick={() => setHoiLuu(true)}>{dangLuu ? "Đang lưu…" : "Lưu thay đổi"}</Button>
              <Button variant="ghost" disabled={dangLuu} onClick={() => { setNhap({}); setLoi(""); }}>Huỷ</Button>
            </>
          ) : null}
          {loi ? <span style={{ color: "#B91C1C" }}>{loi}</span> : null}
          {bao ? <span style={{ color: "#178A4C" }}>{bao}</span> : null}
        </div>
      ) : null}
      {hoiLuu ? (
        <Modal
          open
          onClose={() => setHoiLuu(false)}
          title={`Lưu ${doi.length} thay đổi?`}
          footer={(
            <>
              <Button onClick={() => setHoiLuu(false)}>Huỷ</Button>
              <Button variant="primary" onClick={luu}>Lưu</Button>
            </>
          )}
        >
          <ul style={{ margin: "0 0 10px 18px", padding: 0 }}>
            {doi.map((k) => (
              <li key={k}>
                <b>{theoKhoa[k].ten}</b>: {hienGiaTri(theoKhoa[k], theoKhoa[k].gia_tri, tenVai)} →{" "}
                <b>{hienGiaTri(theoKhoa[k], nhap[k], tenVai)}</b>
              </li>
            ))}
          </ul>
          <p style={{ margin: 0, color: "#5B616B", fontSize: 13.5 }}>
            Áp dụng ngay cho mọi người (chỉ từ lúc lưu trở đi, không tính lại quá khứ).
          </p>
        </Modal>
      ) : null}
    </Page>
  );
}
