import { CO_CHU_TRANG_DAU, useCoChuBaoCao } from "../utils/coChuBaoCao";
import { ChonCoChu } from "./ParentReport";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  getMonthlyScorecard,
  getMonthlyScorecardSchema,
  listMonthlyScorecards,
} from "../services/calendarService";
import ParentReportSheet from "./ParentReportSheet.jsx";
import { dungPhieu } from "./ParentReport.jsx";
import { Button } from "../ui";
import "../styles/vista4.css";
import "../styles/parentReport.css";

/* ==========================================================================
   IN PHIẾU BÁO CÁO CẢ LỚP (01/12/2026).
   Giáo viên báo: chỉ tải được Excel bảng điểm cả lớp, còn bản chi tiết (phiếu
   gửi phụ huynh) phải mở và in từng em. Trang này dựng phiếu của mọi em trong
   lớp/tháng, mỗi em một trang A4 → bấm In, chọn "Lưu dưới dạng PDF" là ra một
   file PDF cả lớp. Dùng chung dungPhieu + ParentReportSheet với trang từng em
   nên hai bản in luôn giống hệt nhau.
   ========================================================================== */

// Gọi chi tiết từng phiếu (bản chi tiết có lộ trình/chuyên cần dự phòng mà
// danh sách không có), mỗi lượt vài phiếu để không dồn hàng chục request.
const MOI_LUOT = 4;

export default function InPhieuCaLop() {
  const [coChu, datCoChu] = useCoChuBaoCao();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const lop = params.get("classroom");
  const thang = Number(params.get("month"));
  const nam = Number(params.get("year"));
  const tenLop = params.get("ten") || "";

  const [phieu, setPhieu] = useState([]);
  const [daTai, setDaTai] = useState(0);
  const [tong, setTong] = useState(0);
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState("");

  useEffect(() => {
    let huy = false;
    if (!lop || !thang || !nam) {
      setLoi("Thiếu lớp hoặc tháng. Quay lại màn Kết quả học tập, chọn lớp rồi bấm In phiếu cả lớp.");
      setDangTai(false);
      return undefined;
    }
    (async () => {
      setDangTai(true);
      setLoi("");
      try {
        const [ds, schema] = await Promise.all([
          listMonthlyScorecards({ classroom: lop, month: thang, year: nam, page_size: 500 }),
          getMonthlyScorecardSchema().catch(() => null),
        ]);
        const cacPhieu = (ds?.results || [])
          .slice()
          .sort((a, b) => String(a.student_name || "").localeCompare(String(b.student_name || ""), "vi"));
        if (huy) return;
        setTong(cacPhieu.length);
        const chiTiet = [];
        for (let i = 0; i < cacPhieu.length; i += MOI_LUOT) {
          const lo = await Promise.all(cacPhieu.slice(i, i + MOI_LUOT).map((p) => getMonthlyScorecard(p.id)));
          if (huy) return;
          chiTiet.push(...lo);
          setDaTai(chiTiet.length);
        }
        setPhieu(chiTiet.map((c) => ({ id: c.id, v: dungPhieu(c, schema) })).filter((x) => x.v));
      } catch {
        if (!huy) setLoi("Không tải được phiếu của lớp. Vui lòng thử lại.");
      } finally {
        if (!huy) setDangTai(false);
      }
    })();
    return () => { huy = true; };
  }, [lop, thang, nam]);

  const kyHieu = thang && nam ? `Tháng ${String(thang).padStart(2, "0")}/${nam}` : "";

  // Tên file PDF lấy từ tiêu đề trang: đặt tạm lúc in rồi trả lại.
  const inPhieu = () => {
    const cu = document.title;
    document.title = `Phieu-bao-cao-${tenLop || lop}-${String(thang).padStart(2, "0")}-${nam}`;
    window.print();
    document.title = cu;
  };

  return (
    <div className="pr2-root pr2-ca-lop" style={{ "--co-chu": CO_CHU_TRANG_DAU }}>
      <div className="pr-toolbar pr-noprint pr2-noprint">
        <div className="pr-crumb">
          <Link to="/bao-cao-hoc-tap">Kết quả học tập</Link>
          <span> / </span>
          <span>Phiếu báo cáo cả lớp {tenLop} · {kyHieu}</span>
        </div>
        <div className="pr-toolbar__btns">
          <Button size="sm" onClick={() => navigate(-1)}>‹ Quay lại</Button>
          <ChonCoChu coChu={coChu} onDoi={datCoChu} />
          <Button
            size="sm"
            variant="primary"
            icon="🖨️"
            disabled={dangTai || !phieu.length}
            onClick={inPhieu}
          >
            In / Lưu PDF cả lớp ({phieu.length} phiếu)
          </Button>
        </div>
        {dangTai ? (
          <div className="pr-note">Đang tải phiếu {daTai}/{tong || "…"}…</div>
        ) : null}
        {loi ? <div className="pr-note warn">⚠️ {loi}</div> : null}
        {!dangTai && !loi && !phieu.length ? (
          <div className="pr-note warn">Lớp chưa có phiếu nào trong {kyHieu}.</div>
        ) : null}
        {!dangTai && phieu.length ? (
          <div className="pr-note">
            Mỗi em 1–2 trang A4 (nên in hai mặt). Bấm “In / Lưu PDF cả lớp”, ở mục Máy in chọn
            “Lưu dưới dạng PDF” để ra một file PDF chung cho cả lớp.
          </div>
        ) : null}
      </div>

      {phieu.map((p) => (
        <ParentReportSheet key={p.id} v={p.v} coVan={coChu} />
      ))}
    </div>
  );
}
