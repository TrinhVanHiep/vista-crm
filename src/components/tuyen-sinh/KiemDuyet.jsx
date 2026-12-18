import { useState } from "react";
import { Button, Field, Modal } from "../../ui";
import { hanhDongHoSo, loiTuyenSinh } from "../../services/tuyenSinhService";
import { Nhan, gioVN, ngayVN, oNhap } from "./dung-chung";

/**
 * Cổng kiểm duyệt G0–G5 (giao diện V4.4, đợt 2 — chủ TT chốt 16/12/2026). Ai gửi / ai duyệt / còn thiếu gì đều do máy
 * chủ tính (tuyen_sinh/kiem_duyet.py) và trả trong `h.kiem_duyet`; màn này chỉ hiện và gửi.
 */

const TONE = { chua_du: "", cho_duyet: "vang", da_duyet: "xanh", tra_lai: "do", can_duyet_lai: "do", da_huy: "" };
export const NhanCong = ({ g }) => (
  <Nhan tone={TONE[g.trang_thai]}>{g.cham && g.trang_thai === "chua_du" ? (g.bat_buoc ? "Chưa nộp" : "Chưa mở") : g.trang_thai_ten}</Nhan>);
const KQ = { dat: "Đạt", chua_dat: "Chưa đạt", na: "N/A" };

/** Buổi demo đang xét — giống kiem_duyet.demo_hien_hanh (gần nhất, chưa huỷ / không vắng). */
export const demoHienHanh = (h) => [...(h.lich_demo || [])].filter((d) => !["huy", "vang"].includes(d.trang_thai))
  .sort((a, b) => String(b.bat_dau).localeCompare(String(a.bat_dau)))[0] || null;

const Dong = ({ nhan, children }) => (
  <div style={{ display: "flex", gap: 10, padding: "4px 0", fontSize: 13.5 }}>
    <span style={{ width: 150, color: "#5B616B", flexShrink: 0 }}>{nhan}</span>
    <span style={{ fontWeight: 600, minWidth: 0, wordBreak: "break-word", whiteSpace: "pre-wrap" }}>{children || "—"}</span>
  </div>
);

export function DiemKyNang({ cd, danhMuc }) {
  const ds = danhMuc?.ky_nang || [];
  return (
    <div className="ts4-ky-nang">
      {ds.map((k) => {
        const v = cd?.ky_nang?.[k.ma];
        return (
          <div key={k.ma}>
            <span>{k.ten}</span>
            <b>{v == null ? "N/A" : `${v}%`}</b>
            <i><em style={{ width: `${v || 0}%` }} /></i>
          </div>
        );
      })}
    </div>
  );
}

/** V4.4 đợt 5: chuyên cần tự lấy từ điểm danh tay (LMS N/A tới khi LMS lên production). */
export const ChuyenCan = ({ cc }) => (cc ? `${cc.co_mat}/${cc.tong} buổi có mặt (${ngayVN(cc.tu)} – ${ngayVN(cc.den)}) · LMS: ${cc.lms}`
  : "—");

/** Minh chứng của cổng chăm sóc G6–G9 = báo cáo GV đã nộp. */
function MinhChungCham({ h, g }) {
  const bc = g.bao_cao || {};
  const cs = h.cham_soc || {};
  return (
    <>
      <Dong nhan="Lớp / GV phụ trách">{[h.ghi_danh?.lop_ten, cs.gv_lop].filter(Boolean).join(" · ")}</Dong>
      <Dong nhan="Ngày học đầu">{cs.ngay_hoc_dau ? ngayVN(cs.ngay_hoc_dau) : `Chưa xác nhận${cs.ngay_du_kien ? ` (dự kiến ${ngayVN(cs.ngay_du_kien)})` : ""}`}</Dong>
      {g.cong !== "G6" ? <Dong nhan="Chuyên cần">{ChuyenCan({ cc: bc.chuyen_can || g.chuyen_can })}</Dong> : null}
      {bc.boi ? (
        <>
          <Dong nhan={g.nhan_minh_chung}>{bc.minh_chung}</Dong>
          <Dong nhan="Kết quả">{bc.ket_qua_ten}</Dong>
          <Dong nhan="Kế hoạch hỗ trợ">{bc.ho_tro}</Dong>
          <Dong nhan="Người nộp">{`${bc.boi_ten} · ${gioVN(bc.luc)}`}</Dong>
        </>
      ) : <p className="ts4-nho">Chưa nộp báo cáo.</p>}
    </>
  );
}

/** Minh chứng nguồn của từng cổng — lấy từ dữ liệu hồ sơ. */
function MinhChung({ h, k }) {
  const d = demoHienHanh(h);
  const pa = h.phuong_an || {};
  const tv = h.tu_van || {};
  const ten = (ds, ma) => (ds || []).find((x) => x.ma === ma)?.ten || "—";
  if (k === "G0") return (
    <>
      <Dong nhan="Học sinh">{`${h.ho_ten} · ${h.ma}`}</Dong>
      <Dong nhan="Phụ huynh">{[h.phu_huynh, h.sdt].filter(Boolean).join(" · ")}</Dong>
      <Dong nhan="Nguồn">{h.nguon_ten}</Dong>
      <Dong nhan="Sale chính">{h.sale_chinh_ten || "Chưa phân công"}</Dong>
      <Dong nhan="PH đồng ý cung cấp TT">{h.ph_dong_y ? "Đã đồng ý" : "Chưa xác nhận"}</Dong>
    </>
  );
  if (k === "G1") {
    const cd = h.chan_dung || {};
    if (!cd.boi) return <p className="ts4-nho">Chưa có chân dung đầu vào.</p>;
    return (
      <>
        <Dong nhan="Bài kiểm tra">{[cd.bai, cd.ngay ? ngayVN(cd.ngay) : ""].filter(Boolean).join(" · ")}</Dong>
        <DiemKyNang cd={cd} danhMuc={h.danh_muc_kd} />
        <Dong nhan="Mục tiêu, nhu cầu">{cd.muc_tieu}</Dong>
        <Dong nhan="Minh chứng, điểm mạnh / hạn chế">{cd.minh_chung}</Dong>
        <Dong nhan="Định hướng demo, hỗ trợ">{cd.ho_tro}</Dong>
        <Dong nhan="Người nhập">{`${cd.boi_ten} · ${gioVN(cd.luc)}`}</Dong>
      </>
    );
  }
  if (k === "G2" || k === "G3") {
    if (!d) return <p className="ts4-nho">Chưa có lịch demo.</p>;
    return (
      <>
        <Dong nhan="Buổi demo">{`${gioVN(d.bat_dau)} · ${d.kieu_ten}${d.lop ? ` · ${d.lop}` : ""}`}</Dong>
        <Dong nhan="Giáo viên">{d.giao_vien_ten}</Dong>
        {k === "G2" ? <Dong nhan="Chuẩn bị">{d.chuan_bi ? `${d.chuan_bi} (${d.chuan_bi_boi})` : "Chưa chuẩn bị"}</Dong> : (
          <>
            <Dong nhan="Kết quả">{d.trang_thai_ten}</Dong>
            <Dong nhan="Nhận xét">{d.danh_gia}{d.diem != null ? ` (${Number(d.diem)}/10)` : ""}</Dong>
            <Dong nhan="Kết luận đề xuất">{d.ket_luan_ten}</Dong>
          </>
        )}
      </>
    );
  }
  if (!pa.classroom) return <p className="ts4-nho">Chưa có phương án xếp lớp.</p>;
  return (
    <>
      <Dong nhan="Lớp đề xuất">{pa.lop_ten}</Dong>
      <Dong nhan="Hình thức">{ten(h.danh_muc_kd?.hinh_thuc, pa.hinh_thuc)}</Dong>
      <Dong nhan="Học đầu dự kiến">{`${ngayVN(pa.ngay_bat_dau)} · ${pa.so_buoi} buổi`}</Dong>
      <Dong nhan="Mục tiêu, căn cứ">{pa.muc_tieu}</Dong>
      <Dong nhan="Hỗ trợ cá nhân">{pa.ho_tro}</Dong>
      {k === "G5" ? <Dong nhan="Phụ huynh">{tv.phan_hoi ? `${ten(h.danh_muc_kd?.phan_hoi, tv.phan_hoi)}${tv.ghi_chu ? ` · ${tv.ghi_chu}` : ""}` : "Chưa ghi phản hồi"}</Dong> : null}
    </>
  );
}

const ngayMai = () => {
  const d = new Date(Date.now() + 24 * 3600 * 1000);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

/** Hộp thoại một cổng: xem minh chứng + kết quả, gửi duyệt, hoặc kiểm duyệt theo từng tiêu chí. */
export function HopCong({ h, g, onDong, onXong }) {
  const [tc, setTc] = useState(g.tieu_chi.map(() => ""));
  const bc = g.bao_cao || {};
  const [f, setF] = useState({ ket_luan: "da_duyet", nhan_xet: "", han: ngayMai(), ghi_chu: "",
    minh_chung: bc.minh_chung || "", ket_qua: bc.ket_qua || "", ho_tro: bc.ho_tro || "" });
  const [loi, setLoi] = useState("");
  const [dang, setDang] = useState(false);
  const duyet = g.co_the_duyet;
  const nop = g.co_the_nop;

  const gui = async (hanhDong, d) => {
    setDang(true); setLoi("");
    try { onXong(await hanhDongHoSo(h.id, hanhDong, d)); } catch (e) { setLoi(loiTuyenSinh(e, "Không lưu được.")); } finally { setDang(false); }
  };
  const luuDuyet = () => {
    if (tc.some((x) => !x)) return setLoi("Chọn kết luận cho từng tiêu chí.");
    if (!f.nhan_xet.trim()) return setLoi("Ghi nhận xét / lý do / căn cứ.");
    if (f.ket_luan === "da_duyet" && tc.includes("chua_dat")) return setLoi("Còn tiêu chí chưa đạt — chọn “Yêu cầu bổ sung”.");
    return gui("duyet", { cong: g.cong, ket_luan: f.ket_luan, tieu_chi: tc, nhan_xet: f.nhan_xet, phien_ban: g.phien_ban,
      han: f.ket_luan === "tra_lai" && f.han ? new Date(f.han).toISOString() : null });
  };

  const footer = (
    <>
      <Button onClick={onDong} disabled={dang}>{duyet || nop ? "Huỷ" : "Đóng"}</Button>
      {duyet ? <Button variant="primary" loading={dang} onClick={luuDuyet}>Lưu quyết định</Button> : null}
      {!duyet && nop ? <Button variant="primary" loading={dang} onClick={() => (g.cham
        ? gui("bao-cao-cham", { cong: g.cong, minh_chung: f.minh_chung, ket_qua: f.ket_qua, ho_tro: f.ho_tro, ghi_chu: f.ghi_chu })
        : gui("nop", { cong: g.cong, ghi_chu: f.ghi_chu }))}>
        Gửi duyệt{g.nguoi_duyet_du_kien.length ? ` tới ${g.nguoi_duyet_du_kien[0]}` : ""}</Button> : null}
    </>
  );

  return (
    <Modal open onClose={onDong} size="lg" title={`${g.cong} · ${g.ten}`} subtitle={`${h.ho_ten} · ${h.ma}`} footer={footer}>
      {loi ? <div style={{ color: "#B91C1C", marginBottom: 10, fontSize: 13.5 }}>{loi}</div> : null}
      <div className="ts4-kd">
        <section className="ts4-kd__mc">
          <div className="ts4-eyebrow">Minh chứng nguồn</div>
          {g.cham ? <MinhChungCham h={h} g={g} /> : <MinhChung h={h} k={g.cong} />}
          <div className="ts4-kd__meta">
            <span>Trạng thái: <NhanCong g={g} /></span>
            <span>Phiên bản: <b>{g.phien_ban || "—"}</b></span>
            <span>Người gửi: <b>{g.nguoi_nop || "—"}</b>{g.nop_luc ? ` · ${gioVN(g.nop_luc)}` : ""}</span>
            <span>Người duyệt: <b>{g.nguoi_duyet || g.nguoi_duyet_du_kien.join(", ") || "—"}</b>{g.duyet_luc && g.nguoi_duyet ? ` · ${gioVN(g.duyet_luc)}` : ""}</span>
          </div>
          {g.ghi_chu_nop ? <p className="ts4-kd__trich">Ghi chú khi gửi: {g.ghi_chu_nop}</p> : null}
          {g.nhan_xet && !duyet ? <p className="ts4-kd__trich">{g.trang_thai === "tra_lai" ? "Yêu cầu khắc phục: " : "Nhận xét: "}{g.nhan_xet}
            {g.han_khac_phuc ? ` (hạn ${gioVN(g.han_khac_phuc)})` : ""}</p> : null}
          {g.so_lich_su ? <p className="ts4-nho">{g.so_lich_su} phiên bản trước được lưu trong lịch sử.</p> : null}
        </section>
        <section className="ts4-kd__tc">
          <div className="ts4-eyebrow">Tiêu chí kiểm duyệt</div>
          {g.tieu_chi.map((t, i) => (
            <div key={t} className="ts4-kd__dong">
              <span>{t}</span>
              {duyet ? (
                <select style={{ ...oNhap, width: 140 }} value={tc[i]} aria-label={t}
                        onChange={(e) => setTc(tc.map((x, j) => (j === i ? e.target.value : x)))}>
                  <option value="">Chọn</option>
                  <option value="dat">Đạt</option>
                  <option value="chua_dat">Chưa đạt</option>
                  {g.cho_na ? <option value="na">N/A có lý do</option> : null}
                </select>
              ) : <b>{KQ[g.ket_qua_tieu_chi?.[i]] || "—"}</b>}
            </div>
          ))}
          {duyet ? (
            <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
              <Field label="Kết luận" required>
                <select style={oNhap} value={f.ket_luan} onChange={(e) => setF({ ...f, ket_luan: e.target.value })}>
                  <option value="da_duyet">Đạt yêu cầu</option>
                  <option value="tra_lai">Yêu cầu bổ sung (trả lại)</option>
                </select>
              </Field>
              <Field label="Nhận xét / lý do / căn cứ" required>
                <textarea style={{ ...oNhap, minHeight: 80 }} value={f.nhan_xet} onChange={(e) => setF({ ...f, nhan_xet: e.target.value })} />
              </Field>
              {f.ket_luan === "tra_lai" ? (
                <Field label="Hạn khắc phục" required>
                  <input style={oNhap} type="datetime-local" value={f.han} onChange={(e) => setF({ ...f, han: e.target.value })} />
                </Field>
              ) : null}
            </div>
          ) : nop && g.cham ? (
            <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
              <div className="ts4-eyebrow">Nộp báo cáo · gửi QLĐT duyệt</div>
              {g.cong !== "G6" ? <p className="ts4-nho">Chuyên cần (tự lấy từ điểm danh tay): {ChuyenCan({ cc: g.chuyen_can })}</p> : null}
              <Field label={g.nhan_minh_chung} required>
                <textarea style={{ ...oNhap, minHeight: 80 }} value={f.minh_chung} onChange={(e) => setF({ ...f, minh_chung: e.target.value })} />
              </Field>
              <Field label="Kết quả / tình trạng" required>
                <select style={oNhap} value={f.ket_qua} onChange={(e) => setF({ ...f, ket_qua: e.target.value })}>
                  <option value="">Chọn</option>
                  {g.ket_qua_chon.map((x) => <option key={x.ma} value={x.ma}>{x.ten}</option>)}
                </select>
              </Field>
              <Field label="Kế hoạch hỗ trợ / hành động tiếp theo" required>
                <textarea style={{ ...oNhap, minHeight: 64 }} value={f.ho_tro} onChange={(e) => setF({ ...f, ho_tro: e.target.value })} />
              </Field>
              {g.cong === "G9" ? <p className="ts4-nho">Chỉ là đề xuất — không tự đổi lớp hay xoá lịch sử ghi danh. Đổi lớp làm ở Học sinh – Lớp học.</p> : null}
            </div>
          ) : nop ? (
            <div style={{ marginTop: 10 }}>
              <Field label="Ghi chú khi gửi (không bắt buộc)">
                <textarea style={{ ...oNhap, minHeight: 64 }} value={f.ghi_chu} onChange={(e) => setF({ ...f, ghi_chu: e.target.value })} />
              </Field>
            </div>
          ) : g.thieu.length && !["da_duyet", "cho_duyet"].includes(g.trang_thai) ? (
            <div className="ts4-kd__thieu">
              <b>Còn thiếu để gửi duyệt</b>
              <ul>{g.thieu.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          ) : (
            <p className="ts4-nho" style={{ marginTop: 10 }}>
              {g.cong === "G0" ? "G0 tự xét khi đủ thông tin tiếp nhận."
                : g.trang_thai === "cho_duyet" ? `Đang chờ ${g.nguoi_duyet_du_kien.join(", ") || "người duyệt"} kiểm duyệt.`
                : g.trang_thai === "da_duyet" ? "Đã duyệt. Nếu dữ liệu nguồn đổi, bước này tự chuyển “Cần duyệt lại”."
                : "Bạn không phải người phụ trách gửi bước này."}
            </p>
          )}
        </section>
      </div>
    </Modal>
  );
}

/** Khối “Kiểm duyệt” trong chi tiết hồ sơ: 6 dòng G0–G5 (hoặc `ds` = các cổng chăm sóc G6–G9). */
export function KhoiKiemDuyet({ h, onMo, ds }) {
  return (
    <div className="ts4-cong-ds">
      {(ds || h.kiem_duyet).map((g) => {
        const nut = g.co_the_duyet ? "Kiểm duyệt" : g.co_the_nop ? (g.cham ? "Nộp báo cáo" : "Gửi duyệt") : "Xem";
        return (
          <button key={g.cong} type="button" className={`ts4-cong ts4-cong--${g.trang_thai}`} onClick={() => onMo(g)}>
            <span className="ts4-cong__ma">{g.cong}</span>
            <span className="ts4-cong__ten">
              <b>{g.ten}</b>
              <small>
                {g.trang_thai === "cho_duyet" ? `${g.nguoi_nop || "—"} gửi · chờ ${g.nguoi_duyet_du_kien[0] || "người duyệt"}`
                  : g.trang_thai === "da_duyet" ? `${g.nguoi_duyet} duyệt${g.duyet_luc ? ` · ${gioVN(g.duyet_luc)}` : ""}`
                  : g.trang_thai === "tra_lai" ? `Trả lại: ${g.nhan_xet}`
                  : g.thieu[0] || (g.trang_thai !== "chua_du" ? g.nhan_xet
                    : g.cham ? (g.bat_buoc ? `Chưa nộp báo cáo${g.han ? ` · hạn ${gioVN(g.han)}` : ""}` : "Không bắt buộc — mở khi cần can thiệp / cuối kỳ")
                    : "Đủ điều kiện gửi duyệt")}
              </small>
            </span>
            <NhanCong g={g} />
            <span className={`ts4-btn ts4-btn--nho${g.co_the_duyet || g.co_the_nop ? " ts4-btn--chinh" : ""}`}>{nut}</span>
          </button>
        );
      })}
    </div>
  );
}
