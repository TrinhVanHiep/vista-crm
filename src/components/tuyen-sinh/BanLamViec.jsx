import { useEffect, useState } from "react";
import { layCongViecTuyenSinh, layTongQuanTuyenSinh, loiTuyenSinh } from "../../services/tuyenSinhService";
import { Ico, NhanDemoTS, NhanTT, NhanViecTS, gioVN, phanTram } from "./dung-chung";

/**
 * Bàn làm việc theo vai (giao diện V4.4 chủ TT gửi 15/12/2026): QLCS · QLĐT · GV.
 * Đợt 1 dùng số liệu ĐÃ CÓ (hồ sơ, sale chính, demo, đầu vào, công việc); đợt 2 thêm cổng kiểm duyệt G0–G5.
 * Đợt 3 thêm khung chiến dịch. Học phí / chăm sóc làm ở đợt sau nên không hiện ở đây — không bày số giả.
 */

const Kpi = ({ nhan, so, phu, ico, noi, onBam }) => {
  const Than = onBam ? "button" : "div";
  return (
    <Than type={onBam ? "button" : undefined} onClick={onBam} className={`ts4-khung ts4-kpi${noi ? " ts4-kpi--noi" : ""}`}>
      <div className="ts4-kpi__dau"><span>{nhan}</span><span className="ts4-kpi__ico"><Ico ten={ico} /></span></div>
      <div className="ts4-kpi__so ts4-so">{so}</div>
      <div className="ts4-kpi__phu">{phu}</div>
    </Than>
  );
};

const Khung = ({ tieuDe, mota, nut, children }) => (
  <section className="ts4-khung">
    <div className="ts4-khung__dau">
      <div><h2>{tieuDe}</h2>{mota ? <p>{mota}</p> : null}</div>
      {nut}
    </div>
    {children}
  </section>
);

const Thanh = ({ nhan, so, mau, xanh, onBam }) => {
  const pt = phanTram(so, mau);
  const noiDung = (
    <>
      <div className="ts4-thanh__dong"><span>{nhan}</span><span>{so}<small>· {pt}%</small></span></div>
      <div className={`ts4-thanh__ray${xanh ? " ts4-thanh__ray--xanh" : ""}`}><i style={{ width: `${pt}%` }} /></div>
    </>
  );
  return onBam ? <button type="button" className="ts4-thanh" onClick={onBam}>{noiDung}</button> : <div className="ts4-thanh">{noiDung}</div>;
};

/** Danh sách việc + chip lọc. Mỗi chip là một nhóm của API công việc. */
function KhungViec({ tieuDe, nhomDs, onMoHoSo, onTatCa }) {
  const [nhom, setNhom] = useState(nhomDs[0][0]);
  const [dl, setDl] = useState(null);
  const [loi, setLoi] = useState("");
  useEffect(() => {
    let huy = false;
    setDl(null);
    layCongViecTuyenSinh({ nhom }).then((d) => { if (!huy) setDl(d); })
      .catch((e) => { if (!huy) setLoi(loiTuyenSinh(e, "Không tải được công việc.")); });
    return () => { huy = true; };
  }, [nhom]);
  const dem = dl?.dem || {};
  const ds = dl?.ds || [];
  return (
    <Khung tieuDe={tieuDe}
           mota={dl ? `${dem.doi ?? 0} việc đang mở · ${dem.qua_han ?? 0} quá hạn${dl.thay_ca_doi ? ` · ${dem.cho_phan_cong ?? 0} chưa có người làm` : ""}` : "Đang tải…"}
           nut={<button type="button" className="ts4-btn ts4-btn--nho" onClick={onTatCa}>Tất cả công việc</button>}>
      <div className="ts4-chips" role="group" aria-label="Lọc công việc">
        {nhomDs.map(([k, ten]) => (
          <button key={k} type="button" className="ts4-chip" aria-pressed={nhom === k} onClick={() => setNhom(k)}>
            {ten} <b>{dem[k] ?? "–"}</b>
          </button>
        ))}
      </div>
      {loi ? <div className="ts4-trong" style={{ color: "#A6281F" }}>{loi}</div> : null}
      {dl && !ds.length ? <div className="ts4-trong">Không có việc nào ở nhóm này.</div> : null}
      {ds.slice(0, 6).map((v) => (
        <div key={v.id} className="ts4-viec">
          <div><div className="ts4-viec__ten">{v.tieu_de}</div><div className="ts4-viec__phu">{v.ho_ten} · {v.ma}</div></div>
          <div className="ts4-viec__ai">
            <div>{v.nguoi_lam_ten || "Chưa có người làm"}</div>
            <div className={v.qua_han ? "ts4-tre" : "ts4-viec__phu"}>{gioVN(v.han)}</div>
          </div>
          <div><NhanViecTS v={v} /></div>
          <button type="button" className="ts4-btn ts4-btn--chinh ts4-btn--nho" onClick={() => onMoHoSo(v.ho_so)}>Mở hồ sơ</button>
        </div>
      ))}
      {ds.length > 6 ? (
        <div className="ts4-xem-them"><button type="button" className="ts4-btn ts4-btn--nho" onClick={onTatCa}>Xem thêm {ds.length - 6} việc</button></div>
      ) : null}
    </Khung>
  );
}

/** Danh sách lịch demo gọn (sắp tới / chờ ghi kết quả). */
function DsDemo({ ds, trong, onMoHoSo, nutGhi }) {
  if (!ds.length) return trong ? <div className="ts4-trong">{trong}</div> : null;
  return ds.slice(0, 6).map((d) => (
    <div key={d.id} className="ts4-viec">
      <div><div className="ts4-viec__ten">{d.ho_ten}</div><div className="ts4-viec__phu">{d.ma} · {d.kieu_ten}{d.lop ? ` · ${d.lop}` : ""}</div></div>
      <div className="ts4-viec__ai"><div>{d.giao_vien_ten}</div><div className="ts4-viec__phu">{gioVN(d.bat_dau)}</div></div>
      <div><NhanDemoTS ma={d.trang_thai} ten={nutGhi ? "Chờ ghi kết quả" : d.trang_thai_ten} /></div>
      <button type="button" className={`ts4-btn ts4-btn--nho${nutGhi ? " ts4-btn--chinh" : ""}`} onClick={() => onMoHoSo(d.ho_so)}>
        {nutGhi ? "Ghi kết quả" : "Mở hồ sơ"}
      </button>
    </div>
  ));
}

function DsHoSo({ ds, trong, onMoHoSo, nut = "Mở hồ sơ" }) {
  if (!ds.length) return <div className="ts4-trong">{trong}</div>;
  return ds.slice(0, 6).map((h) => (
    <div key={h.id} className="ts4-viec">
      <div><div className="ts4-viec__ten">{h.ho_ten}</div><div className="ts4-viec__phu">{h.ma}{h.khoi_lop ? ` · ${h.khoi_lop}` : ""}{h.chuong_trinh ? ` · ${h.chuong_trinh}` : ""}</div></div>
      <div className="ts4-viec__ai"><div>{h.sale_chinh_ten || "Chưa phân công"}</div><div className="ts4-viec__phu">{h.phu_huynh || h.sdt || ""}</div></div>
      <div><NhanTT ma={h.trang_thai} ten={h.trang_thai_ten} /></div>
      <button type="button" className="ts4-btn ts4-btn--nho" onClick={() => onMoHoSo(h.id)}>{nut}</button>
    </div>
  ));
}

/** Phễu: số hồ sơ theo từng trạng thái trên tổng số hồ sơ được xem. */
function KhungPheu({ tq, tieuDe, mota, chiGom, onLoc }) {
  const tong = tq.tong || 0;
  const ds = tq.pheu.filter((p) => !chiGom || chiGom.includes(p.ma));
  const gd = tq.pheu.find((p) => p.ma === "da_ghi_danh")?.so || 0;
  return (
    <Khung tieuDe={tieuDe} mota={mota}>
      <div style={{ paddingTop: 2 }}>
        {ds.map((p) => <Thanh key={p.ma} nhan={p.ten} so={p.so} mau={tong} xanh={p.ma === "da_ghi_danh"} onBam={() => onLoc(p.ma)} />)}
      </div>
      <div className="ts4-chot"><span>Đã ghi danh / tổng hồ sơ ({gd}/{tong})</span><b>{phanTram(gd, tong)}%</b></div>
    </Khung>
  );
}

const so = (tq, ma) => tq.pheu.find((p) => p.ma === ma)?.so || 0;

/** Cổng đang chờ chính người xem kiểm duyệt (máy chủ đã lọc đúng người duyệt, không tự duyệt). */
function KhungDuyet({ kd, onMoHoSo, luonHien }) {
  const tc = Object.entries(kd.theo_cong || {}).map(([k, n]) => `${k}: ${n}`).join(" · ");
  if (!luonHien && !kd.so_cho_toi) return null;
  return (
    <Khung tieuDe="Chờ tôi kiểm duyệt" mota={`${kd.so_cho_toi} bước chờ bạn duyệt${tc ? ` · toàn bộ đang chờ — ${tc}` : ""}`}>
      {kd.cho_toi.length ? kd.cho_toi.slice(0, 8).map((x) => (
        <div key={`${x.ho_so}-${x.cong}`} className="ts4-viec">
          <div><div className="ts4-viec__ten">{x.cong} · {x.ten}</div><div className="ts4-viec__phu">{x.ho_ten} · {x.ma}</div></div>
          <div className="ts4-viec__ai"><div>{x.nguoi_nop || "—"} gửi</div><div className="ts4-viec__phu">{gioVN(x.nop_luc)}</div></div>
          <div><span className="ts4-nhan ts4-nhan--vang">Chờ kiểm duyệt</span></div>
          <button type="button" className="ts4-btn ts4-btn--chinh ts4-btn--nho" onClick={() => onMoHoSo(x.ho_so)}>Kiểm duyệt</button>
        </div>
      )) : <div className="ts4-trong">Không có bước nào chờ bạn kiểm duyệt.</div>}
    </Khung>
  );
}

/** Chiến dịch đang chạy (đợt 3): tiến độ chỉ tiêu chung + phần của tôi, nhiệm vụ chiến dịch, chiến dịch chờ tôi duyệt. */
function KhungChienDich({ cd, onTab }) {
  if (!cd || (!cd.dang_chay.length && !cd.viec_cua_toi && !cd.cho_toi_duyet)) return null;
  return (
    <Khung tieuDe="Chiến dịch tuyển sinh" mota="Chỉ tiêu học sinh mới đạt thực thu ≥ 50% trong kỳ"
           nut={<button type="button" className="ts4-btn ts4-btn--nho" onClick={() => onTab("muc-tieu")}>Xem chiến dịch</button>}>
      <div style={{ paddingTop: 2 }}>
        {cd.dang_chay.map((c) => (
          <Thanh key={c.id} nhan={`${c.ten}${c.cua_toi ? ` · của tôi ${c.cua_toi.dat}/${c.cua_toi.chi_tieu}` : ""}`} so={c.dat} mau={c.muc_tieu} xanh
                 onBam={() => onTab("muc-tieu", { cd: String(c.id) })} />
        ))}
      </div>
      {cd.viec_cua_toi ? (
        <button type="button" className="ts4-chot ts4-bam" style={{ width: "100%", border: 0, font: "inherit" }} onClick={() => onTab("cong-viec", { nhom: "chien_dich" })}>
          <span>Nhiệm vụ chiến dịch chờ tôi</span><b>{cd.viec_cua_toi}</b>
        </button>) : null}
      {cd.cho_toi_duyet ? (
        <button type="button" className="ts4-chot ts4-bam" style={{ width: "100%", border: 0, font: "inherit" }} onClick={() => onTab("muc-tieu")}>
          <span>Chiến dịch chờ tôi phê duyệt</span><b>{cd.cho_toi_duyet}</b>
        </button>) : null}
    </Khung>
  );
}

export default function BanLamViec({ vai, lan, onMoHoSo, onTab, onLoc }) {
  const [tq, setTq] = useState(null);
  const [loi, setLoi] = useState("");
  useEffect(() => {
    setLoi("");
    layTongQuanTuyenSinh().then(setTq).catch((e) => setLoi(loiTuyenSinh(e, "Không tải được dữ liệu tuyển sinh.")));
  }, [lan]);
  if (loi) return <div className="ts4-khung ts4-trong" style={{ color: "#A6281F" }}>{loi}</div>;
  if (!tq) return <div className="ts4-khung ts4-trong">Đang tải…</div>;
  const toi = tq.cua_toi;
  const tatCaViec = () => onTab("cong-viec");

  if (vai === "qldt") {
    return (
      <>
        <div className="ts4-kpis">
          <Kpi nhan="Chờ tôi kiểm duyệt" so={tq.kiem_duyet.so_cho_toi} phu="Chân dung · đánh giá demo · xếp lớp" ico="dau" noi
               onBam={() => onTab("cong-viec", { nhom: "kiem_duyet" })} />
          <Kpi nhan="Chờ đánh giá đầu vào" so={tq.so_chua_dau_vao} phu="Hồ sơ đang mở chưa có chân dung" ico="bang" />
          <Kpi nhan="Demo chờ ghi kết quả" so={tq.demo_cho_ket_qua.length} phu="Buổi demo đã qua giờ" ico="lich" onBam={() => onTab("lich-demo")} />
          <Kpi nhan="Việc cần xử lý" so={toi.viec_mo} phu={`${toi.viec_qua_han} quá hạn`} ico="chuong" onBam={tatCaViec} />
        </div>
        <div className="ts4-luoi">
          <div className="ts4-cot">
            <KhungDuyet kd={tq.kiem_duyet} onMoHoSo={onMoHoSo} luonHien />
            <KhungViec tieuDe="Việc của tôi" nhomDs={[["cua_toi", "Của tôi"], ["qua_han", "Quá hạn"], ["doi", "Tất cả"]]} onMoHoSo={onMoHoSo} onTatCa={tatCaViec} />
            <Khung tieuDe="Hồ sơ chờ đánh giá đầu vào" mota={`${tq.so_chua_dau_vao} hồ sơ · nhập chân dung (4 kỹ năng, mục tiêu, hỗ trợ) trong từng hồ sơ`}>
              <DsHoSo ds={tq.chua_dau_vao} trong="Mọi hồ sơ đang mở đều đã có chân dung đầu vào." onMoHoSo={onMoHoSo} nut="Nhập chân dung" />
            </Khung>
          </div>
          <div className="ts4-cot ts4-cot--phai">
            <KhungChienDich cd={tq.chien_dich} onTab={onTab} />
            <KhungPheu tq={tq} tieuDe="Tiến độ học thuật" mota="Số hồ sơ theo bước, trên toàn bộ hồ sơ được xem"
                       chiGom={["cho_demo", "da_demo", "dang_tu_van", "da_ghi_danh"]} onLoc={onLoc} />
            <Khung tieuDe="Demo chờ ghi kết quả" mota="Giáo viên demo ghi nhận xét sau buổi">
              <DsDemo ds={tq.demo_cho_ket_qua} trong="Không có buổi demo nào chờ kết quả." onMoHoSo={onMoHoSo} nutGhi />
            </Khung>
            <Khung tieuDe="Demo sắp tới">
              <DsDemo ds={tq.demo_sap_toi} trong="Chưa có lịch demo sắp tới." onMoHoSo={onMoHoSo} />
            </Khung>
          </div>
        </div>
      </>
    );
  }

  if (vai === "gv") {
    return (
      <>
        <div className="ts4-kpis">
          <Kpi nhan="Hồ sơ tôi phụ trách" so={toi.dang_mo} phu={`${toi.tong} hồ sơ sale chính · ${toi.dang_mo} đang tuyển`} ico="nguoi" noi
               onBam={() => onLoc("", "toi")} />
          <Kpi nhan="Đã ghi danh" so={toi.ghi_danh} phu="Hồ sơ tôi là sale chính" ico="dau" />
          <Kpi nhan="Tỷ lệ chuyển đổi" so={`${phanTram(toi.ghi_danh, toi.tong)}%`} phu={`${toi.ghi_danh}/${toi.tong} hồ sơ đã ghi danh`} ico="cot" />
          <Kpi nhan="Việc của tôi" so={toi.viec_mo} phu={`${toi.viec_qua_han} quá hạn · ${tq.kiem_duyet.can_khac_phuc_cua_toi} bước cần khắc phục`} ico="chuong" onBam={tatCaViec} />
        </div>
        <div className="ts4-luoi">
          <div className="ts4-cot">
            <KhungDuyet kd={tq.kiem_duyet} onMoHoSo={onMoHoSo} />
            <KhungViec tieuDe="Việc của tôi" nhomDs={[["cua_toi", "Cần xử lý"], ["qua_han", "Quá hạn"], ["doi", "Tất cả"]]} onMoHoSo={onMoHoSo} onTatCa={tatCaViec} />
            <Khung tieuDe="Buổi demo tôi dạy" mota="Ghi kết quả ngay sau buổi học thử">
              <DsDemo ds={toi.demo_cho_ket_qua} trong="Không có buổi demo nào chờ tôi ghi kết quả." onMoHoSo={onMoHoSo} nutGhi />
              {toi.demo_sap_toi.length ? <DsDemo ds={toi.demo_sap_toi} trong="" onMoHoSo={onMoHoSo} /> : null}
            </Khung>
          </div>
          <div className="ts4-cot ts4-cot--phai">
            <KhungChienDich cd={tq.chien_dich} onTab={onTab} />
            <KhungPheu tq={tq} tieuDe="Hồ sơ liên quan theo bước" mota="Hồ sơ tôi là sale chính, dạy demo hoặc phối hợp" onLoc={onLoc} />
            <Khung tieuDe="Kết quả của tôi" mota="Hồ sơ tôi là sale chính">
              <div className="ts4-ds-so">
                <div><span>Đang tuyển</span><span>{toi.dang_mo}</span></div>
                <div><span>Đã ghi danh</span><span>{toi.ghi_danh}</span></div>
                <div><span>Đã lưu trữ</span><span>{toi.luu_tru}</span></div>
              </div>
            </Khung>
          </div>
        </div>
      </>
    );
  }

  // QLCS và các vai thấy toàn trung tâm
  const gd = so(tq, "da_ghi_danh");
  const canChu = tq.chua_phu_trach.length + tq.viec_qua_han;
  return (
    <>
      <div className="ts4-kpis">
        <Kpi nhan="Hồ sơ đang tuyển" so={tq.dang_mo} phu={`${tq.moi_trong_thang} hồ sơ mới trong tháng`} ico="nguoi" noi onBam={() => onLoc("")} />
        <Kpi nhan="Đã ghi danh" so={gd} phu={`${tq.ghi_danh_trong_thang} ghi danh trong tháng`} ico="dau" onBam={() => onLoc("da_ghi_danh")} />
        <Kpi nhan="Tỷ lệ chuyển đổi" so={`${phanTram(gd, tq.tong)}%`} phu={`${gd}/${tq.tong} hồ sơ đã ghi danh`} ico="cot" />
        <Kpi nhan="Cần chú ý" so={canChu} phu={`${tq.chua_phu_trach.length} chưa có sale chính · ${tq.viec_qua_han} việc quá hạn · ${tq.kiem_duyet.so_cho_toi} chờ tôi duyệt`} ico="canh_bao"
             onBam={tatCaViec} />
      </div>
      <div className="ts4-luoi">
        <div className="ts4-cot">
          <KhungDuyet kd={tq.kiem_duyet} onMoHoSo={onMoHoSo} luonHien />
          <KhungViec tieuDe="Công việc điều hành" nhomDs={[["doi", "Đang mở"], ["qua_han", "Quá hạn"], ["cho_phan_cong", "Chưa có người làm"], ["cua_toi", "Của tôi"]]}
                     onMoHoSo={onMoHoSo} onTatCa={tatCaViec} />
          <Khung tieuDe="Hiệu suất nhân sự" mota="Theo người sale chính của từng hồ sơ; mỗi hồ sơ chỉ tính cho một người"
                 nut={<button type="button" className="ts4-btn ts4-btn--nho" onClick={tatCaViec}>Phân công</button>}>
            {tq.theo_sale.length ? tq.theo_sale.map((n) => (
              <div key={n.id} className="ts4-ns">
                <div><b>{n.ten}</b><div className="ts4-nho">{n.vai}</div></div>
                <div>
                  <div className="ts4-thanh__dong" style={{ marginBottom: 5 }}><span>{n.ghi_danh}/{n.tong} ghi danh</span></div>
                  <div className="ts4-thanh__ray ts4-thanh__ray--xanh" style={{ marginBottom: 0 }}><i style={{ width: `${phanTram(n.ghi_danh, n.tong)}%` }} /></div>
                </div>
                <div style={{ textAlign: "right" }}><b>{n.dang_mo}</b><div className="ts4-nho">đang tuyển</div></div>
              </div>
            )) : <div className="ts4-trong">Chưa có hồ sơ nào được phân công người sale chính.</div>}
          </Khung>
          {tq.chua_phu_trach.length ? (
            <Khung tieuDe="Hồ sơ chưa có sale chính" mota="Phân công để hệ thống sinh việc liên hệ cho người phụ trách">
              <DsHoSo ds={tq.chua_phu_trach} trong="" onMoHoSo={onMoHoSo} nut="Phân công" />
            </Khung>
          ) : null}
        </div>
        <div className="ts4-cot ts4-cot--phai">
            <KhungChienDich cd={tq.chien_dich} onTab={onTab} />
          <KhungPheu tq={tq} tieuDe="Hiệu quả chuyển đổi" mota="Số hồ sơ theo bước, bấm để xem danh sách" onLoc={onLoc} />
          <Khung tieuDe="Lịch demo" mota={`${tq.demo_sap_toi.length} sắp tới · ${tq.demo_cho_ket_qua.length} chờ ghi kết quả`}
                 nut={<button type="button" className="ts4-btn ts4-btn--nho" onClick={() => onTab("lich-demo")}>Xem lịch</button>}>
            <DsDemo ds={tq.demo_cho_ket_qua} trong="" onMoHoSo={onMoHoSo} nutGhi />
            <DsDemo ds={tq.demo_sap_toi} trong={tq.demo_cho_ket_qua.length ? "" : "Chưa có lịch demo sắp tới."} onMoHoSo={onMoHoSo} />
          </Khung>
          <Khung tieuDe="Hẹn chăm sóc lại đến hạn" mota="Hồ sơ cân nhắc đã tới ngày hẹn">
            <DsHoSo ds={tq.hen_lai_den_han} trong="Không có hồ sơ nào đến hạn hẹn." onMoHoSo={onMoHoSo} />
          </Khung>
        </div>
      </div>
    </>
  );
}
