import { useCallback, useEffect, useState } from "react";
import apiClient from "../../services/apiClient";
import { dinhDangTien, ghiSo, layDanhSachQuy, loiApi } from "../../services/financeService";
import { khoaNgay } from "../../utils/khoangThoiGian";
import { cd } from "../../utils/caiDat";
import NganKeoHocPhiCaNhan from "./NganKeoHocPhiCaNhan";
import { Button, Card, CardHead, Drawer, Field, Input, NoteStrip, Pill } from "./v3/ui";
import { color, radius } from "./v3/theme";

/**
 * Tab "Thu khác" (10/12/2026): mọi khoản thu NGOÀI HỌC PHÍ của tháng, gom từ ba nguồn đã có sẵn —
 * không sinh sổ mới, không nhập lại:
 *   1. Phiếu thu (Học phí & Công nợ) phân bổ vào khoản Quỹ lớp / Apps / Tài liệu / Cọc / Lệ phí thi / Khác;
 *   2. Dòng "Thu" ghi tay trên sổ giao dịch (thu không gắn học sinh: bán đồng phục, cho thuê phòng…) — ghi mới ở đây;
 *   3. "Doanh thu khác" kế toán nhập tay cho báo cáo tháng (không vào quỹ).
 * Số 1–2 lấy từ /finances/doi-soat-thu-chi/ (finances/doi_soat_thu_chi.py), cùng nguồn với tab Thu chi.
 */

const dd = (v) => `${dinhDangTien(Math.round(Number(v || 0)))} đ`;
const d = (v) => (Number(v) ? dinhDangTien(Math.round(Number(v))) : "");
const ngayVN = (iso) => String(iso || "").slice(0, 10).split("-").reverse().join("/");
const th = {
  padding: "9px 10px", fontSize: 12, fontWeight: 600, color: color.muted, whiteSpace: "nowrap",
  borderBottom: "1px solid " + color.border, background: color.subtle, textAlign: "left",
};
const td = { padding: "9px 10px", fontSize: 13, borderBottom: "1px solid " + color.border, verticalAlign: "top" };
const tdSo = { ...td, textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
const oChon = {
  width: "100%", background: "#fff", border: "1px solid " + color.borderStrong,
  borderRadius: radius.md, padding: "11px 12px", fontSize: 13.5, cursor: "pointer",
};

function NganKeoGhiThu({ ngayMacDinh, onDong, onXong }) {
  const [ngay, setNgay] = useState(ngayMacDinh);
  const [noiDung, setNoiDung] = useState("");
  const [soTien, setSoTien] = useState("");
  const [quy, setQuy] = useState("");
  const [dsQuy, setDsQuy] = useState([]);
  const [tep, setTep] = useState(null);
  const [loi, setLoi] = useState("");
  const [dangLuu, setDangLuu] = useState(false);

  useEffect(() => {
    layDanhSachQuy().then((ds) => { setDsQuy(ds); setQuy(String(ds[0]?.id || "")); }).catch(() => {});
  }, []);

  const luu = async () => {
    setLoi("");
    if (!noiDung.trim()) { setLoi("Chưa ghi nội dung thu."); return; }
    if (!(Number(soTien) > 0)) { setLoi("Chưa nhập số tiền."); return; }
    if (!quy) { setLoi("Chưa chọn quỹ / tài khoản nhận tiền."); return; }
    if (!tep && cd("bat_buoc_anh_thu_chi")) { setLoi("Chưa đính kèm ảnh minh chứng."); return; }
    setDangLuu(true);
    try {
      await ghiSo({ direction: "in", amount: Number(soTien), occurred_at: ngay, account: quy,
                    description: noiDung.trim(), chung_tu: tep || undefined });
      onXong?.(`Đã ghi khoản thu ${dd(soTien)} — ${noiDung.trim()}.`);
    } catch (e) {
      setLoi(loiApi(e, "Không ghi được khoản thu."));
    } finally {
      setDangLuu(false);
    }
  };

  return (
    <Drawer title="Ghi khoản thu khác" sub="Thu không gắn với học sinh nào: bán đồng phục, cho thuê phòng, tài trợ…"
            onClose={onDong}
            footer={(
              <>
                <Button variant="ghost" onClick={onDong}>Hủy</Button>
                <Button onClick={luu} disabled={dangLuu}>{dangLuu ? "Đang ghi..." : "Ghi khoản thu"}</Button>
              </>
            )}>
      {loi ? (
        <div style={{ background: color.redSoft, color: color.red, borderRadius: radius.md, padding: "11px 13px",
                      fontSize: 13, marginBottom: 16 }}>{loi}</div>
      ) : null}
      <div style={{ display: "grid", gap: 14, marginBottom: 16 }}>
        <Field label="Nội dung thu">
          <Input value={noiDung} onChange={(e) => setNoiDung(e.target.value)} placeholder="Ví dụ: Bán 5 áo đồng phục" />
        </Field>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field label="Ngày thu"><Input type="date" value={ngay} onChange={(e) => setNgay(e.target.value)} /></Field>
          <Field label="Số tiền">
            <Input inputMode="numeric" value={soTien ? dinhDangTien(Number(soTien)) : ""}
                   onChange={(e) => setSoTien(e.target.value.replace(/[^0-9]/g, ""))}
                   style={{ textAlign: "right", fontWeight: 700 }} />
          </Field>
        </div>
        <Field label="Tiền vào quỹ / tài khoản">
          <select style={oChon} value={quy} onChange={(e) => setQuy(e.target.value)}>
            {dsQuy.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
          </select>
        </Field>
        <Field label={cd("bat_buoc_anh_thu_chi") ? "Ảnh minh chứng (bắt buộc) *" : "Ảnh minh chứng"}>
          <input type="file" accept="image/*,application/pdf" onChange={(e) => setTep(e.target.files?.[0] || null)} />
        </Field>
      </div>
      <NoteStrip>
        Khoản thu của một học sinh cụ thể (quỹ lớp, apps, tài liệu, lệ phí thi…) thì dùng nút “Lập khoản thu cho học sinh” để
        theo dõi được công nợ của em, rồi “Ghi nhận thu” ở tab Học phí &amp; Công nợ.
      </NoteStrip>
    </Drawer>
  );
}

export default function ThuKhac({ thang, nam, coTheGhi, onNotice }) {
  const tu = `${nam}-${String(thang).padStart(2, "0")}-01`;
  const den = khoaNgay(new Date(nam, thang, 0));
  const homNay = khoaNgay(new Date());
  const [bc, setBc] = useState(null);
  const [khac, setKhac] = useState(null); // null = không có quyền xem / chưa tải
  const [moi, setMoi] = useState({ noi_dung: "", so_tien: "" });
  const [loi, setLoi] = useState("");
  const [moThu, setMoThu] = useState(false);
  const [moCaNhan, setMoCaNhan] = useState(false);
  const [lan, setLan] = useState(0);

  const tai = useCallback(() => {
    setLoi("");
    apiClient.get("/finances/doi-soat-thu-chi/", { params: { tu, den } })
      .then(({ data }) => setBc(data))
      .catch((e) => { setBc(null); setLoi(loiApi(e, "Không tải được các khoản thu khác.")); });
    apiClient.get("/finances/transactions/doanh-thu-khac/", { params: { month: thang, year: nam } })
      .then(({ data }) => setKhac(data)).catch(() => setKhac(null));
  }, [tu, den, thang, nam]);
  useEffect(() => { tai(); }, [tai, lan]);

  const cot = (bc?.cot_thu || []).filter((c) => c.ma !== "hoc_phi");
  const dong = (bc?.theo_ngay || []).flatMap((n) => n.thu)
    .filter((x) => cot.some((c) => Number(x[c.ma]) > 0));
  const tong = Object.fromEntries(cot.map((c) => [c.ma, dong.reduce((s, x) => s + Number(x[c.ma] || 0), 0)]));
  const tongThu = cot.reduce((s, c) => s + tong[c.ma], 0);
  const tongKhac = (khac || []).reduce((s, k) => s + Number(k.so_tien || 0), 0);

  const themKhac = async () => {
    try {
      const { data } = await apiClient.post("/finances/transactions/doanh-thu-khac/", {
        month: thang, year: nam, noi_dung: moi.noi_dung, so_tien: Number(moi.so_tien || 0),
      });
      setKhac(data); setMoi({ noi_dung: "", so_tien: "" });
    } catch (e) { setLoi(loiApi(e, "Không ghi được doanh thu khác.")); }
  };
  const xoaKhac = async (k) => {
    if (!window.confirm(`Xoá dòng "${k.noi_dung}" ${dd(k.so_tien)}?`)) return;
    try {
      const { data } = await apiClient.delete(`/finances/transactions/doanh-thu-khac/?id=${k.id}`);
      setKhac(data);
    } catch (e) { setLoi(loiApi(e, "Không xoá được.")); }
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Card style={{ padding: "16px 18px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800 }}>Thu khác — tháng {String(thang).padStart(2, "0")}/{nam}</div>
            <div style={{ fontSize: 12.5, color: color.muted, marginTop: 3 }}>
              Mọi khoản thu ngoài học phí: quỹ lớp, apps, tài liệu, cọc, lệ phí thi và các khoản thu không gắn học sinh.
            </div>
          </div>
          {coTheGhi ? (
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Button variant="ghost" icon="plus" onClick={() => setMoCaNhan(true)}
                      title="Lập khoản phải thu (quỹ lớp, apps, tài liệu…) cho một học sinh để theo dõi công nợ">
                Lập khoản thu cho học sinh
              </Button>
              <Button icon="plus" onClick={() => setMoThu(true)}
                      title="Ghi tiền đã thu không gắn học sinh nào — vào thẳng quỹ, kèm ảnh minh chứng">
                Ghi khoản thu khác
              </Button>
            </div>
          ) : null}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginTop: 14 }}>
          <div style={{ background: color.subtle, borderRadius: radius.md, padding: "12px 14px" }}>
            <div style={{ fontSize: 12, color: color.muted }}>Tổng thu khác đã vào quỹ</div>
            <div style={{ fontSize: 19, fontWeight: 800, margin: "4px 0 2px", color: color.green }}>{dd(tongThu)}</div>
            <div style={{ fontSize: 12, color: color.faint }}>{dong.length} lượt thu</div>
          </div>
          {cot.map((c) => (
            <div key={c.ma} style={{ background: color.subtle, borderRadius: radius.md, padding: "12px 14px" }}>
              <div style={{ fontSize: 12, color: color.muted }}>{c.ten}</div>
              <div style={{ fontSize: 17, fontWeight: 700, marginTop: 4 }}>{dd(tong[c.ma])}</div>
            </div>
          ))}
        </div>
      </Card>

      {loi ? (
        <div style={{ background: color.redSoft, color: color.red, borderRadius: radius.md, padding: "11px 13px", fontSize: 13 }}>{loi}</div>
      ) : null}

      <Card style={{ padding: 0, overflow: "hidden" }}>
        <CardHead title="Các lượt thu khác trong tháng" sub="Từ phiếu thu phân bổ vào khoản ngoài học phí và từ dòng “Thu” ghi tay trên sổ" />
        {!bc ? <div style={{ padding: 18, color: color.muted, fontSize: 13 }}>Đang tải…</div>
          : !dong.length ? (
            <div style={{ padding: "8px 22px 22px", color: color.muted, fontSize: 13.5 }}>
              Tháng này chưa có khoản thu nào ngoài học phí.
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
                <thead>
                  <tr>
                    <th style={th}>Ngày</th><th style={th}>Nội dung thu</th><th style={th}>Học sinh</th><th style={th}>Lớp</th>
                    {cot.map((c) => <th key={c.ma} style={{ ...th, textAlign: "right" }}>{c.ten}</th>)}
                    <th style={th}>Hình thức</th><th style={th}>Minh chứng</th>
                  </tr>
                </thead>
                <tbody>
                  {dong.map((x) => (
                    <tr key={`${x.nguon}-${x.id}`}>
                      <td style={td}>{ngayVN(x.ngay)}</td>
                      <td style={td}>
                        {x.noi_dung}
                        {x.nguon === "so_tay" ? <div style={{ fontSize: 11.5, color: color.faint }}>Ghi tay trên sổ · {x.tham_chieu}</div> : null}
                      </td>
                      <td style={td}>{x.hoc_sinh || "—"}</td>
                      <td style={td}>{x.lop || "—"}</td>
                      {cot.map((c) => <td key={c.ma} style={tdSo}>{d(x[c.ma])}</td>)}
                      <td style={td}>{x.hinh_thuc}</td>
                      <td style={td}>{x.minh_chung
                        ? <a href={x.minh_chung} target="_blank" rel="noopener noreferrer" style={{ color: color.orange, fontWeight: 600 }}>📎 Xem</a>
                        : <Pill tone="amber">Chưa có</Pill>}</td>
                    </tr>
                  ))}
                  <tr style={{ background: "#FBF7F2" }}>
                    <td style={{ ...td, fontWeight: 700 }} colSpan={4}>Cộng tháng</td>
                    {cot.map((c) => <td key={c.ma} style={{ ...tdSo, fontWeight: 700 }}>{d(tong[c.ma])}</td>)}
                    <td style={td} colSpan={2} />
                  </tr>
                </tbody>
              </table>
            </div>
          )}
      </Card>

      {khac ? (
        <Card>
          <CardHead title="Doanh thu khác nhập tay" sub="Chỉ cộng vào doanh thu của báo cáo tháng, KHÔNG vào quỹ — dùng khi tiền không đi qua sổ" />
          <div style={{ padding: "6px 22px 18px" }}>
            {khac.length ? khac.map((k) => (
              <div key={k.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "7px 0", fontSize: 13.5,
                                       borderBottom: "1px solid " + color.border }}>
                <span>{k.noi_dung}</span>
                <span style={{ whiteSpace: "nowrap" }}>{dd(k.so_tien)}
                  {coTheGhi ? (
                    <button type="button" onClick={() => xoaKhac(k)} title="Xoá dòng này"
                            style={{ border: 0, background: "none", color: color.red, cursor: "pointer", marginLeft: 6 }}>✕</button>
                  ) : null}</span>
              </div>
            )) : <div style={{ fontSize: 13, color: color.muted, padding: "6px 0" }}>Chưa có dòng nào.</div>}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", fontWeight: 800, fontSize: 13.5 }}>
              <span>Tổng doanh thu khác nhập tay</span><span>{dd(tongKhac)}</span>
            </div>
            {coTheGhi ? (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
                <Input placeholder="Nội dung" value={moi.noi_dung} onChange={(e) => setMoi((x) => ({ ...x, noi_dung: e.target.value }))}
                       style={{ flex: 2, minWidth: 160 }} />
                <Input placeholder="Số tiền" value={moi.so_tien ? dinhDangTien(moi.so_tien) : ""} style={{ flex: 1, minWidth: 120, textAlign: "right" }}
                       onChange={(e) => setMoi((x) => ({ ...x, so_tien: e.target.value.replace(/[^0-9]/g, "") }))} />
                <Button onClick={themKhac} disabled={!moi.noi_dung.trim() || !moi.so_tien}>Thêm</Button>
              </div>
            ) : null}
          </div>
        </Card>
      ) : null}

      <NoteStrip>
        Tiền thu khác đã vào quỹ được tính vào <b>doanh thu thực thu</b> của tháng ở tab Báo cáo &amp; Đóng sổ. Đừng ghi cùng một khoản
        ở cả “Ghi khoản thu khác” và “Doanh thu khác nhập tay” — sẽ bị cộng hai lần.
      </NoteStrip>

      {moThu ? (
        <NganKeoGhiThu ngayMacDinh={homNay >= tu && homNay <= den ? homNay : tu} onDong={() => setMoThu(false)}
                       onXong={(tb) => { setMoThu(false); onNotice?.(tb); setLan((v) => v + 1); }} />
      ) : null}
      <NganKeoHocPhiCaNhan mo={moCaNhan} thang={thang} nam={nam} onDong={() => setMoCaNhan(false)}
                           onXong={(tb) => { onNotice?.(tb); setLan((v) => v + 1); }} />
    </div>
  );
}
