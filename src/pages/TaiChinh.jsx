import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { ROUTE_PERMISSIONS } from "../auth/permissions";
import { duocPhep } from "../utils/caiDat";
import DoiSoatThuChi from "../components/finance/DoiSoatThuChi";
import DongSo from "../components/finance/DongSo";
import ThuKhac from "../components/finance/ThuKhac";
import BaoCaoKqkd from "../components/finance/BaoCaoKqkd";
import BangLuong from "../components/finance/BangLuong";
import HocPhiCongNo from "../components/finance/HocPhiCongNo";
import SoGiaoDich from "../components/finance/SoGiaoDich";
import TongQuanTaiChinh from "../components/finance/TongQuanTaiChinh";
import "../styles/finance.css";
import { color as mau } from "../components/finance/v3/theme";
import { Page, PageHeader } from "../ui";

/**
 * Tài chính V2 — MỘT tab cấp 1, bên trong 8 phân hệ cấp 2.
 *
 * Không tách thành nhiều mục trên thanh điều hướng trái, vì các nghiệp vụ này
 * dùng chung một nguồn sổ giao dịch và cùng một luồng kiểm soát: tách ra thì
 * người dùng phải tự nhớ mình đang ở kỳ nào, và số liệu ở hai màn rất dễ lệch
 * nhau do mỗi màn lọc một kiểu.
 */

const PHAN_HE = [
  ["overview", "Tổng quan"],
  ["tuition", "Học phí & Công nợ"],
  // 10/12/2026 chủ TT: gộp "Đối soát thu chi" + "Khoản chi" thành một tab (khoản chi vốn ghi ở đây).
  ["doi-soat", "Thu chi & Khoản chi"],
  ["income", "Thu khác"],
  ["ledger", "Sổ giao dịch & Đối soát"],
  ["payroll", "Bảng lương"],
  ["report", "Báo cáo & Đóng sổ"],
];

const THANG = Array.from({ length: 12 }, (_, i) => i + 1);

export default function TaiChinh() {
  const { user, role, hasRole } = useAuth();
  const bayGio = useMemo(() => new Date(), []);
  // Quản lý cơ sở / quản lý đào tạo: chỉ xem, và không thấy Tổng quan (dòng
  // tiền, hiệu suất kinh doanh). Backend chặn tương ứng — ẩn ở đây để họ không
  // bấm vào nút rồi nhận 403.
  // quyen_ghi_tai_chinh: cấp riêng từng người (11/11/2026) — xem / ghi như kế toán.
  const rieng = Boolean(user?.quyen_ghi_tai_chinh);
  const coQuyenTaiChinh = rieng || hasRole(ROUTE_PERMISSIONS.finance);
  const coTheGhi = !!user && (user.is_superuser || rieng || hasRole(ROUTE_PERMISSIONS.financeWrite));
  // 11/12/2026: nút ghi của từng tab theo đúng phân hệ trong bảng quyền (backend đã chặn riêng từ đợt 4).
  const ghiTheoBang = (ph) => !!user && (user.is_superuser || rieng
    || duocPhep(role, ph, "them", ROUTE_PERMISSIONS.financeWrite) || duocPhep(role, ph, "sua", ROUTE_PERMISSIONS.financeWrite));
  const coGhiHocPhi = ghiTheoBang("hoc_phi");
  const coGhiThuChi = ghiTheoBang("thu_chi");
  const xemTongQuan = !!user && (user.is_superuser || rieng || hasRole(ROUTE_PERMISSIONS.financeOverview));
  const phanHe = PHAN_HE.filter(([ma]) => (
    ma === "overview" ? xemTongQuan : coQuyenTaiChinh
  ));
  const [thamSo, setThamSo] = useSearchParams();
  const tabUrl = thamSo.get("tab") === "expense" ? "doi-soat" : thamSo.get("tab"); // link cũ ?tab=expense
  const tab = phanHe.some(([ma]) => ma === tabUrl) ? tabUrl : (phanHe[0]?.[0] || "overview");
  const setTab = (ma) => setThamSo(ma === phanHe[0]?.[0] ? {} : { tab: ma }, { replace: true });
  // ?thang=&nam= trên đường dẫn (vd. từ popup "chờ chuyển lương T9") mở đúng kỳ (16/10/2026).
  const [thang, setThang] = useState(() => Number(thamSo.get("thang")) || bayGio.getMonth() + 1);
  const [nam, setNam] = useState(() => Number(thamSo.get("nam")) || bayGio.getFullYear());
  // Đang ở sẵn màn Tài chính mà bấm link có kỳ khác (popup việc cần làm) -> đổi kỳ theo link.
  const thangUrl = Number(thamSo.get("thang")) || 0;
  const namUrl = Number(thamSo.get("nam")) || 0;
  useEffect(() => {
    if (thangUrl) setThang(thangUrl);
    if (namUrl) setNam(namUrl);
  }, [thangUrl, namUrl]);
  const [thongBao, setThongBao] = useState("");

  // Người duyệt giảm trừ / khoá kỳ: chỉ admin, super admin (IsFinanceApprover).
  const laQuanTri = !!user && (user.is_superuser || hasRole(ROUTE_PERMISSIONS.financeApprove));

  // Thông báo thành công tự tắt; để mãi trên màn thì lần sau người dùng không
  // phân biệt được đây là kết quả vừa xong hay của thao tác trước.
  useEffect(() => {
    if (!thongBao) return undefined;
    const h = setTimeout(() => setThongBao(""), 5000);
    return () => clearTimeout(h);
  }, [thongBao]);

  const nam4 = [nam - 1, nam, nam + 1].filter((v, i, a) => a.indexOf(v) === i);

  return (
    <Page className="fin-v3">
      <PageHeader
        crumbs={[{ label: "Tổng quan", to: "/" }, { label: "Tài chính" }]}
        title="Tài chính"
        description="Thu học phí, công nợ, sổ giao dịch, đối soát và đóng sổ trên cùng một nguồn dữ liệu."
        actions={(
          <div className="fin-bar" style={{ margin: 0 }}>
            <select value={thang} onChange={(e) => setThang(Number(e.target.value))}>
              {THANG.map((t) => (
                <option key={t} value={t}>Tháng {String(t).padStart(2, "0")}</option>
              ))}
            </select>
            <select value={nam} onChange={(e) => setNam(Number(e.target.value))}>
              {nam4.map((y) => <option key={y} value={y}>Năm {y}</option>)}
            </select>
          </div>
        )}
      />

      {thongBao ? (
        /* Toast góc phải dưới theo bản thiết kế — không chiếm chỗ trong luồng
           nội dung nên bảng không bị nhảy lên xuống mỗi lần thao tác xong. */
        <div style={{
          position: "fixed", right: 24, bottom: 24, zIndex: 300,
          background: mau.navy, color: "#fff", borderRadius: 10,
          padding: "13px 20px", fontSize: 13.5, fontWeight: 600,
          boxShadow: "0 8px 24px rgba(27,36,48,0.10)", maxWidth: "min(420px, 90vw)",
        }}>{thongBao}</div>
      ) : null}

      <div style={{
        display: "flex", gap: 26, marginTop: 4, marginBottom: 0,
        borderBottom: "1px solid " + mau.borderStrong, overflowX: "auto",
      }} role="tablist">
        {phanHe.map(([ma, ten]) => {
          const dang = tab === ma;
          return (
            <button
              key={ma}
              type="button"
              role="tab"
              aria-selected={dang}
              onClick={() => setTab(ma)}
              style={{
                background: "none", border: 0, cursor: "pointer", padding: "0 2px 12px",
                fontSize: 14, whiteSpace: "nowrap", flex: "0 0 auto",
                borderBottom: "2.5px solid " + (dang ? mau.orange : "transparent"),
                color: dang ? mau.orange : mau.muted,
                fontWeight: dang ? 700 : 500,
              }}
            >
              {ten}
            </button>
          );
        })}
      </div>

      <div className="fin-v3-nen" style={{ marginTop: 18 }}>
      {tab === "overview" ? (
        <TongQuanTaiChinh thang={thang} nam={nam} onDoiTab={setTab} />
      ) : null}

      {tab === "tuition" ? (
        <HocPhiCongNo
          thang={thang} nam={nam} laQuanTri={laQuanTri} coTheGhi={coGhiHocPhi}
          onNotice={setThongBao}
        />
      ) : null}

      {tab === "doi-soat" ? (
        <DoiSoatThuChi thang={thang} nam={nam} coTheGhi={coGhiThuChi} laQuanTri={laQuanTri} onNotice={setThongBao} />
      ) : null}

      {tab === "ledger" ? (
        <SoGiaoDich thang={thang} nam={nam} coTheGhi={coGhiThuChi} onNotice={setThongBao} />
      ) : null}

      {tab === "report" ? (
        <>
          {/* 10/12/2026 chủ TT: làm rõ từng nút của màn này. */}
          <details style={{ background: "#fff", border: "1px solid " + mau.border, borderRadius: 12, padding: "12px 16px",
                            marginBottom: 16, fontSize: 13.5, lineHeight: 1.65 }}>
            <summary style={{ cursor: "pointer", fontWeight: 700 }}>Các nút ở màn này dùng để làm gì?</summary>
            <ul style={{ margin: "10px 0 2px", paddingLeft: 20 }}>
              {xemTongQuan ? (
                <>
                  <li><b>Xuất báo cáo Excel</b> — tải báo cáo kết quả kinh doanh của tháng đang chọn. Chỉ tải file, không đổi dữ liệu.</li>
                  <li><b>Tải file mẫu số liệu</b> / <b>Nhập số liệu chính thức (Excel)</b> — khi kế toán có số doanh thu, chi phí chính thức
                    của tháng thì điền vào file mẫu rồi nhập lên; tháng nào có trong file sẽ dùng số file thay số hệ thống tự tính
                    (trên biểu đồ có dấu *). Hệ thống cho xem trước rồi mới ghi.</li>
                  <li><b>Chi tiết →</b> (ở từng lớp) — xem từng buổi học, từng em có mặt của lớp đó trong tháng.</li>
                  <li><b>Thêm</b> (ô Doanh thu khác) — cộng một dòng doanh thu nhập tay vào tháng; dấu <b>✕</b> để xoá dòng nhập nhầm.</li>
                </>
              ) : null}
              <li><b>Đóng sổ — khoá kỳ</b> — khoá tháng sau khi đã đối soát xong: không ghi, sửa, xoá thu chi của tháng đó nữa.
                Nút chỉ bấm được khi mục “Điều kiện đóng sổ” báo đủ; chỉ tầng quản trị thấy nút.</li>
              <li><b>Mở lại kỳ (ghi lý do)</b> — mở khoá một tháng đã đóng để sửa; bắt buộc ghi lý do và được lưu ở “Nhật ký thao tác”.</li>
            </ul>
          </details>
          {xemTongQuan ? <BaoCaoKqkd thang={thang} nam={nam} /> : null}
          <DongSo
            thang={thang} nam={nam} laQuanTri={laQuanTri} coTheGhi={coGhiThuChi}
            onNotice={setThongBao}
          />
          {xemTongQuan ? (
            <p className="fin-mo" style={{ fontSize: 13, marginTop: 14 }}>
              Biểu đồ thu chi theo tháng và phần nhập doanh thu từ Excel của bản trước
              vẫn dùng được ở <Link to="/finance/thong-ke">Thống kê thu chi</Link>.
            </p>
          ) : null}
        </>
      ) : null}

      {tab === "income" ? (
        <ThuKhac thang={thang} nam={nam} coTheGhi={coGhiThuChi} onNotice={setThongBao} />
      ) : null}

      {tab === "payroll" ? (
        <BangLuong thang={thang} nam={nam} coTheGhi={coTheGhi} onNotice={setThongBao}
                   coSuaLuong={!!user && (user.is_superuser || hasRole(ROUTE_PERMISSIONS.payrollEdit))} />
      ) : null}
      </div>
    </Page>
  );
}
