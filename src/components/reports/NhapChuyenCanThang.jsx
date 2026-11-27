import { useEffect, useMemo, useState } from "react";
import apiClient from "../../services/apiClient";
import { Button, Modal } from "../../ui";

/**
 * Nhập chuyên cần tháng cũ theo lớp (27/11/2026).
 *
 * Tháng 5–7/2026 phần lớn học sinh không có phiếu và chưa có điểm danh nên lộ trình
 * chuyên cần trên phiếu gửi phụ huynh trống. Super admin mở tháng ở Cài đặt; giáo viên
 * nhập 3 ô cho học sinh lớp mình. Em đã có phiếu -> sửa 3 ô trên phiếu (điểm, trạng thái
 * duyệt giữ nguyên); em chưa có phiếu -> lưu riêng, chỉ dùng cho lộ trình chuyên cần.
 * API: GET/POST /attendance/chuyen-can-thang/.
 */

const O = ["attendance_total", "attendance_present", "attendance_late"];
const NHAN_TT = { draft: "Nháp", submitted: "Đã gửi duyệt", approved: "Đã duyệt", revision_required: "Trả lại",
  rejected: "Từ chối", locked: "Đã khoá" };

const chuoi = (v) => (v === null || v === undefined ? "" : String(v));

export default function NhapChuyenCanThang({ lopId, tenLop, thang, nam, onClose, onXong }) {
  const [duLieu, setDuLieu] = useState(null);
  const [nhap, setNhap] = useState({});
  const [dangTai, setDangTai] = useState(true);
  const [dangLuu, setDangLuu] = useState(false);
  const [loi, setLoi] = useState("");
  const [loiDong, setLoiDong] = useState({});
  const [thongBao, setThongBao] = useState("");

  useEffect(() => {
    let huy = false;
    setDangTai(true);
    setLoi("");
    apiClient.get("/attendance/chuyen-can-thang/", { params: { classroom: lopId, month: thang, year: nam } })
      .then(({ data }) => {
        if (huy) return;
        setDuLieu(data);
        setNhap(Object.fromEntries((data.rows || []).map((r) => [r.student, Object.fromEntries(O.map((k) => [k, chuoi(r[k])]))])));
      })
      .catch((e) => { if (!huy) setLoi(e?.response?.data?.detail || "Không tải được danh sách học sinh."); })
      .finally(() => { if (!huy) setDangTai(false); });
    return () => { huy = true; };
  }, [lopId, thang, nam]);

  const rows = useMemo(() => duLieu?.rows || [], [duLieu]);
  const doi = (hs, k) => (e) => {
    const v = e.target.value.replace(/[^0-9]/g, "").slice(0, 3);
    setNhap((p) => ({ ...p, [hs]: { ...p[hs], [k]: v } }));
  };
  const daDoi = rows.filter((r) => O.some((k) => chuoi(r[k]) !== (nhap[r.student]?.[k] ?? "")));

  const kiemDong = (v) => {
    if (O.every((k) => v[k] === "")) return "";
    if (v.attendance_total === "" || v.attendance_present === "") return "Nhập đủ Tổng buổi và Có mặt.";
    const [t, c, m] = O.map((k) => Number(v[k] || 0));
    if (c > t) return "Có mặt lớn hơn Tổng buổi.";
    if (m > c) return "Đi muộn lớn hơn Có mặt.";
    return "";
  };

  const luu = async () => {
    const sai = {};
    daDoi.forEach((r) => { const l = kiemDong(nhap[r.student]); if (l) sai[r.student] = l; });
    setLoiDong(sai);
    if (Object.keys(sai).length) { setLoi("Có dòng chưa đúng, sửa rồi lưu lại."); return; }
    setDangLuu(true);
    setLoi("");
    try {
      const { data } = await apiClient.post("/attendance/chuyen-can-thang/", {
        classroom: lopId, month: thang, year: nam,
        rows: daDoi.map((r) => ({ student: r.student, ...nhap[r.student] })),
      });
      setThongBao(`Đã lưu chuyên cần của ${data.saved} học sinh.`);
      setDuLieu((d) => ({ ...d, rows: d.rows.map((r) => {
        const v = nhap[r.student];
        if (!daDoi.includes(r)) return r;
        return { ...r, ...Object.fromEntries(O.map((k) => [k, v[k] === "" ? null : Number(v[k])])), nguon: r.nguon || "bo_sung" };
      }) }));
      onXong?.();
    } catch (e) {
      const d = e?.response?.data;
      if (d?.loi) setLoiDong(Object.fromEntries(d.loi.map((x) => [x.student, x.loi])));
      setLoi(d?.detail || "Không lưu được.");
    } finally {
      setDangLuu(false);
    }
  };

  const taiMau = async () => {
    const XLSX = await import("xlsx");
    const ws = XLSX.utils.json_to_sheet(rows.map((r) => ({
      "Mã HS": r.student, "Họ tên": r.ten,
      "Tổng buổi": nhap[r.student]?.attendance_total ?? "", "Có mặt": nhap[r.student]?.attendance_present ?? "",
      "Đi muộn": nhap[r.student]?.attendance_late ?? "",
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Chuyen can");
    XLSX.writeFile(wb, `Chuyen-can-${tenLop || lopId}-${nam}-${String(thang).padStart(2, "0")}.xlsx`);
  };

  const docFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await f.arrayBuffer());
      const ds = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "" });
      const coTrongLop = new Set(rows.map((r) => r.student));
      let so = 0;
      const boQua = [];
      setNhap((p) => {
        const moi = { ...p };
        ds.forEach((d) => {
          const hs = Number(d["Mã HS"]);
          if (!coTrongLop.has(hs)) { if (d["Mã HS"] !== "") boQua.push(d["Mã HS"]); return; }
          moi[hs] = {
            attendance_total: chuoi(d["Tổng buổi"]).trim(),
            attendance_present: chuoi(d["Có mặt"]).trim(),
            attendance_late: chuoi(d["Đi muộn"]).trim(),
          };
          so += 1;
        });
        return moi;
      });
      setThongBao(`Đã đọc ${so} dòng từ file — kiểm tra rồi bấm Lưu.${boQua.length ? ` Bỏ qua ${boQua.length} dòng không thuộc lớp.` : ""}`);
    } catch {
      setLoi("Không đọc được file. Dùng file mẫu tải từ nút “Tải file mẫu”.");
    }
  };

  const suaDuoc = !!duLieu?.sua_duoc;
  const o = (r, k) => (
    <input value={nhap[r.student]?.[k] ?? ""} onChange={doi(r.student, k)} disabled={!suaDuoc} inputMode="numeric"
           aria-label={`${k === "attendance_total" ? "Tổng buổi" : k === "attendance_present" ? "Có mặt" : "Đi muộn"} — ${r.ten}`}
           style={{ width: 64, minHeight: 36, textAlign: "center" }} />
  );

  return (
    <Modal
      open
      onClose={onClose}
      title={`Nhập chuyên cần tháng ${thang}/${nam}`}
      subtitle={tenLop ? `Lớp ${tenLop}` : undefined}
      size="lg"
      footer={(
        <>
          <Button onClick={onClose}>Đóng</Button>
          {suaDuoc ? (
            <Button variant="primary" onClick={luu} loading={dangLuu} loadingText="Đang lưu..." disabled={!daDoi.length}>
              Lưu {daDoi.length ? `(${daDoi.length} em)` : ""}
            </Button>
          ) : null}
        </>
      )}
    >
      {dangTai ? <p>Đang tải…</p> : null}
      {!dangTai && duLieu && !suaDuoc ? (
        <p style={{ padding: "10px 12px", borderRadius: 10, background: "#FEF3C7", color: "#92400E" }}>
          Tháng {thang}/{nam} chưa mở nhập chuyên cần. Nhờ super admin mở ở Cài đặt › Thời gian › Học tập.
          {duLieu.thang_mo?.length ? ` Đang mở: ${duLieu.thang_mo.map((x) => x.split("-").reverse().join("/")).join(", ")}.` : ""}
        </p>
      ) : null}
      {suaDuoc ? (
        <p style={{ fontSize: 13, color: "#5B616B", margin: "0 0 10px" }}>
          Chỉ sửa 3 ô chuyên cần; điểm, nhận xét và trạng thái duyệt của phiếu giữ nguyên. Em chưa có phiếu tháng này thì
          số nhập chỉ dùng cho lộ trình chuyên cần trên phiếu gửi phụ huynh. Đi muộn tính trong Có mặt.
        </p>
      ) : null}
      {suaDuoc ? (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
          <Button variant="ghost" onClick={taiMau} disabled={!rows.length}>⬇ Tải file mẫu</Button>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
            <span className="btn-like" style={{ textDecoration: "underline" }}>Nhập từ file Excel</span>
            <input type="file" accept=".xlsx,.xls" onChange={docFile} style={{ display: "none" }} />
          </label>
        </div>
      ) : null}
      {loi ? <p role="alert" style={{ color: "var(--danger, #B91C1C)" }}>{loi}</p> : null}
      {thongBao ? <p style={{ color: "#15803D" }}>{thongBao}</p> : null}
      {!dangTai && !rows.length && !loi ? <p>Lớp chưa có học sinh.</p> : null}
      {rows.length ? (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr style={{ textAlign: "left", color: "#5B616B", fontSize: 12 }}>
                <th style={{ padding: 8 }}>Học sinh</th><th style={{ padding: 8 }}>Nguồn</th>
                <th style={{ padding: 8 }}>Tổng buổi</th><th style={{ padding: 8 }}>Có mặt</th><th style={{ padding: 8 }}>Đi muộn</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.student} style={{ borderTop: "1px solid #F1EDE7", background: loiDong[r.student] ? "#FEF2F2" : undefined }}>
                  <td style={{ padding: 8 }}>
                    {r.ten}
                    {loiDong[r.student] ? <div style={{ color: "#B91C1C", fontSize: 12 }}>{loiDong[r.student]}</div> : null}
                  </td>
                  <td style={{ padding: 8, fontSize: 12, color: "#5B616B" }}>
                    {r.nguon === "phieu" ? `Phiếu · ${NHAN_TT[r.phieu_status] || r.phieu_status}` : r.nguon === "bo_sung" ? "Nhập bù" : "Chưa có"}
                  </td>
                  <td style={{ padding: 8 }}>{o(r, "attendance_total")}</td>
                  <td style={{ padding: 8 }}>{o(r, "attendance_present")}</td>
                  <td style={{ padding: 8 }}>{o(r, "attendance_late")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Modal>
  );
}
