import { useEffect, useState } from "react";
import { dinhDangTien, ghiSo, layDanhSachQuy, loiApi } from "../../services/financeService";
import { cd } from "../../utils/caiDat";
import { Button, Drawer, Field, Input, NoteStrip } from "./v3/ui";
import { color, radius } from "./v3/theme";

/**
 * Ngăn “Ghi nhận thu” (11/12/2026): khoản thu KHÔNG gắn học sinh (bán đồng phục, cho thuê phòng, tài trợ…) — ghi một
 * dòng Thu trên sổ giao dịch, vào thẳng quỹ, kèm ảnh minh chứng. Thu của một học sinh cụ thể thì ghi ở Học phí & Công nợ.
 * Trước là một phần của tab “Thu khác”; chủ TT chốt gộp thu – chi về một tab nên chỉ còn ngăn này, mở từ tab Thu – Chi.
 */

const dd = (v) => `${dinhDangTien(Math.round(Number(v || 0)))} đ`;
const oChon = {
  width: "100%", background: "#fff", border: "1px solid " + color.borderStrong,
  borderRadius: radius.md, padding: "11px 12px", fontSize: 13.5, cursor: "pointer",
};

export default function NganKeoGhiThu({ ngayMacDinh, onDong, onXong }) {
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
    <Drawer title="Ghi nhận thu" sub="Thu không gắn với học sinh nào: bán đồng phục, cho thuê phòng, tài trợ…"
            onClose={onDong}
            footer={(
              <>
                <Button variant="ghost" onClick={onDong}>Hủy</Button>
                <Button onClick={luu} disabled={dangLuu}>{dangLuu ? "Đang ghi..." : "Ghi nhận thu"}</Button>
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
        Khoản thu của một học sinh cụ thể (học phí, quỹ lớp, apps, tài liệu, lệ phí thi…) thì ghi ở tab Học phí &amp; Công nợ
        để theo dõi được công nợ của em; khoản đó vẫn hiện ở sổ thu chi này.
      </NoteStrip>
    </Drawer>
  );
}
