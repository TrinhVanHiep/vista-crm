import { useCallback, useEffect, useState } from "react";
import { Card, Field } from "../../ui";
import { hanhDongHoSo, layChamSoc, loiTuyenSinh } from "../../services/tuyenSinhService";
import { Hop, Loi, chu, homNay, useGui } from "./ChienDich";
import { KhoiKiemDuyet } from "./KiemDuyet";
import { Nhan, gioVN, ngayVN, oNhap } from "./dung-chung";

/**
 * Chăm sóc học sinh mới D0 / D+7 / D+30 + cổng G6–G9 (giao diện V4.4, đợt 5 — chủ TT chốt 18/12/2026). Hạn, người làm,
 * ai nộp / duyệt / gửi phụ huynh đều do máy chủ tính (tuyen_sinh/cham_soc.py); màn này chỉ hiện và gửi.
 */

const TONE = { cho_lam: "", qua_han: "do", cho_duyet: "vang", tra_lai: "do", cho_gui: "lam", xong: "xanh", huy: "" };
const LOC = [["", "Tất cả"], ["qua_han", "Quá hạn"], ["cho_lam", "Chờ thực hiện"], ["cho_duyet", "Chờ duyệt"],
  ["tra_lai", "Cần khắc phục"], ["cho_gui", "Chờ gửi phụ huynh"], ["xong", "Đã kết thúc"]];
const MOC = { G6: "D0", G7: "D+7", G8: "D+30", G9: "Can thiệp" };

function HopNgayHocDau({ h, onDong, onXong }) {
  const cs = h.cham_soc;
  const [f, setF] = useState({ ngay: cs.ngay_hoc_dau || cs.ngay_goi_y || "", ghi_chu: "" });
  const { dang, loi, gui } = useGui(onXong);
  return (
    <Hop tieuDe="Xác nhận ngày học đầu" dang={dang} onDong={onDong} onLuu={() => gui(() => hanhDongHoSo(h.id, "ngay-hoc-dau", f))}>
      <Loi loi={loi} />
      <div style={{ display: "grid", gap: 12 }}>
        <p className="ts4-nho" style={{ margin: 0 }}>
          {cs.ngay_goi_y ? `Gợi ý từ điểm danh: buổi đầu tiên em có mặt là ${ngayVN(cs.ngay_goi_y)}.` : "Chưa thấy buổi nào em có mặt trong điểm danh tay."}
          {cs.ngay_du_kien ? ` Ngày dự kiến (buổi kế tiếp của lớp sau ghi danh): ${ngayVN(cs.ngay_du_kien)}.` : ""}
          {" "}Hạn D0 / D+7 / D+30 dời theo ngày này; báo cáo đã nộp sẽ cần duyệt lại nếu đổi ngày.
        </p>
        <Field label="Ngày học đầu thực tế" required>
          <input style={oNhap} type="date" max={homNay()} value={f.ngay} onChange={(e) => setF({ ...f, ngay: e.target.value })} />
        </Field>
        {chu(f, setF, "ghi_chu", "Ghi chú (không bắt buộc)")}
      </div>
    </Hop>
  );
}

function HopGuiPH({ h, g, onDong, onXong }) {
  const [f, setF] = useState({ kenh: "", ghi_chu: "" });
  const { dang, loi, gui } = useGui(onXong);
  return (
    <Hop tieuDe={`Ghi đã gửi phụ huynh · báo cáo ${MOC[g.cong]}`} dang={dang} onDong={onDong} nutLuu="Lưu minh chứng gửi"
         onLuu={() => gui(() => hanhDongHoSo(h.id, "gui-ph", { cong: g.cong, ...f }))}>
      <Loi loi={loi} />
      <div style={{ display: "grid", gap: 12 }}>
        <p className="ts4-nho" style={{ margin: 0 }}>
          Hệ thống không tự gửi tin. Gửi báo cáo đã duyệt cho phụ huynh bằng kênh của bạn, rồi ghi lại ở đây.
        </p>
        {chu(f, setF, "kenh", "Kênh đã gửi (Zalo, gọi điện, gặp trực tiếp…)", { required: true })}
        {chu(f, setF, "ghi_chu", "Ghi chú / mã minh chứng đã gửi", { required: true, dai: true })}
      </div>
    </Hop>
  );
}

/** Khối "Chăm sóc học sinh mới" trong chi tiết hồ sơ đã ghi danh. */
export function KhoiChamSoc({ h, onMoCong, onXong }) {
  const [hop, setHop] = useState(null);   // {kieu: "ngay" | "gui", g?}
  const cs = h.cham_soc;
  if (!cs) return null;
  const xong = (moi) => { setHop(null); onXong(moi); };
  const gui = cs.cong.filter((g) => g.co_the_gui);
  return (
    <Card title="Chăm sóc học sinh mới · G6–G9" action={cs.co_the_xac_nhan_ngay ? (
      <button type="button" className="ts4-btn ts4-btn--nho" onClick={() => setHop({ kieu: "ngay" })}>
        {cs.ngay_hoc_dau ? "Đổi ngày học đầu" : "Xác nhận ngày học đầu"}</button>) : null}>
      {!cs.thuoc_dien ? <p className="ts4-nho" style={{ marginTop: 0 }}>{cs.ly_do}</p> : null}
      <div className="ts4-cs-tom">
        <span>Ngày học đầu: <b>{cs.ngay_hoc_dau ? ngayVN(cs.ngay_hoc_dau) : "Chưa xác nhận"}</b>
          {!cs.ngay_hoc_dau && cs.ngay_du_kien ? ` · dự kiến ${ngayVN(cs.ngay_du_kien)}` : ""}
          {cs.ngay_hoc_dau_boi ? ` · ${cs.ngay_hoc_dau_boi}` : ""}</span>
        <span>GV phụ trách lớp: <b>{cs.gv_lop || "Chưa có — việc vào hàng chờ phân công"}</b></span>
        {cs.xong ? <Nhan tone="xanh">Hoàn tất chăm sóc tháng đầu</Nhan> : null}
      </div>
      <KhoiKiemDuyet h={h} ds={cs.cong} onMo={onMoCong} />
      {cs.cong.filter((g) => g.da_gui).map((g) => (
        <p key={g.cong} className="ts4-nho">Đã gửi phụ huynh báo cáo {MOC[g.cong]}: {g.da_gui.kenh} · {g.da_gui.ghi_chu} ({g.da_gui.boi_ten}, {gioVN(g.da_gui.luc)})</p>
      ))}
      {gui.length ? (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
          {gui.map((g) => (
            <button key={g.cong} type="button" className="ts4-btn ts4-btn--nho ts4-btn--chinh" onClick={() => setHop({ kieu: "gui", g })}>
              Ghi đã gửi PH · {MOC[g.cong]}</button>
          ))}
        </div>
      ) : cs.thuoc_dien && !cs.ph_dong_y ? (
        <p className="ts4-nho">Phụ huynh chưa đồng ý cung cấp thông tin — báo cáo D+7 / D+30 không gửi phụ huynh.</p>
      ) : null}
      {hop?.kieu === "ngay" ? <HopNgayHocDau h={h} onDong={() => setHop(null)} onXong={xong} /> : null}
      {hop?.kieu === "gui" ? <HopGuiPH h={h} g={hop.g} onDong={() => setHop(null)} onXong={xong} /> : null}
    </Card>
  );
}

/** Tab "Chăm sóc": mỗi học sinh mới đã ghi danh × mốc D0 / D+7 / D+30 (+ can thiệp nếu đã mở). */
export function TabChamSoc({ lan, onMoHoSo }) {
  const [loc, setLoc] = useState("");
  const [dl, setDl] = useState(null);
  const [loi, setLoi] = useState("");
  const tai = useCallback(() => {
    let huy = false;
    setLoi("");
    layChamSoc(loc ? { loc } : {}).then((d) => { if (!huy) setDl(d); })
      .catch((e) => { if (!huy) setLoi(loiTuyenSinh(e, "Không tải được lịch chăm sóc.")); });
    return () => { huy = true; };
  }, [loc]);
  useEffect(() => tai(), [tai, lan]);
  const dem = dl?.dem || {};
  const so = (k) => (k === "" ? dl?.tong : k === "cho_lam" ? (dem.cho_lam || 0) + (dem.qua_han || 0) : k === "xong" ? (dem.xong || 0) + (dem.huy || 0) : dem[k] || 0);

  return (
    <section className="ts4-khung">
      <div className="ts4-khung__dau">
        <div><h2>Lịch nhiệm vụ & chăm sóc</h2>
          <p>D0, D+7, D+30 theo ngày học đầu thực tế khi đã xác nhận; trước đó dùng ngày dự kiến (buổi kế tiếp của lớp).</p></div>
      </div>
      <div className="ts4-chips" role="group" aria-label="Lọc nhiệm vụ chăm sóc">
        {LOC.map(([k, ten]) => (
          <button key={k || "tat"} type="button" className="ts4-chip" aria-pressed={loc === k} onClick={() => setLoc(k)}>
            {ten}{dl ? <b>{so(k)}</b> : null}
          </button>
        ))}
      </div>
      {loi ? <div className="ts4-trong" style={{ color: "#A6281F" }}>{loi}</div> : null}
      <div className="ts4-bang-boc">
        <table className="ts4-bang">
          <thead><tr><th>Học sinh</th><th>Mốc</th><th>Ngày học đầu</th><th>Hạn</th><th>Người làm</th><th>Trạng thái</th><th /></tr></thead>
          <tbody>
            {(dl?.ds || []).map((r) => (
              <tr key={`${r.ho_so}-${r.cong}`} className="ts4-bam" onClick={() => onMoHoSo(r.ho_so)}>
                <td><b>{r.ho_ten}</b><div className="ts4-nho">{[r.ma, r.lop, r.sale_chinh_ten && `sale: ${r.sale_chinh_ten}`].filter(Boolean).join(" · ")}</div></td>
                <td><b>{MOC[r.cong]}</b><div className="ts4-nho">{r.cong} · {r.ten}</div></td>
                <td style={{ whiteSpace: "nowrap" }}>{r.ngay_hoc_dau ? ngayVN(r.ngay_hoc_dau) : r.ngay_du_kien ? `Dự kiến ${ngayVN(r.ngay_du_kien)}` : "Chưa có"}</td>
                <td style={{ whiteSpace: "nowrap", color: r.trang_thai === "qua_han" || r.qua_han_gui ? "#B91C1C" : undefined }}>{r.han ? gioVN(r.han) : "—"}</td>
                <td>{r.nguoi_lam || "—"}</td>
                <td><Nhan tone={TONE[r.trang_thai]}>{r.trang_thai_ten}</Nhan>{r.qua_han_gui ? <div className="ts4-nho" style={{ color: "#B91C1C" }}>Quá hạn gửi</div> : null}</td>
                <td style={{ textAlign: "right" }}><button type="button" className="ts4-btn ts4-btn--nho">Mở hồ sơ</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {dl && !dl.ds.length ? <div className="ts4-trong">{loc ? "Không có nhiệm vụ ở nhóm này." : "Chưa có học sinh mới đã ghi danh trong phạm vi bạn xem."}</div> : null}
      {!dl && !loi ? <div className="ts4-trong">Đang tải…</div> : null}
      <p className="ts4-ghi-chu" style={{ padding: "0 20px 16px" }}>
        Mở hồ sơ để xác nhận ngày học đầu, nộp báo cáo (GV phụ trách lớp), duyệt (QLĐT) và ghi đã gửi phụ huynh (sale chính).
        Quá hạn chỉ được nhắc — không tính lỗi nhiệm vụ, không trừ thi đua. Hệ thống không tự gửi tin cho phụ huynh.
      </p>
    </section>
  );
}
