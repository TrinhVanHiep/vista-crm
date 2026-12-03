import { useEffect, useMemo, useState } from "react";
import { VAI_QUAN_TRI } from "../auth/permissions";
import { useNavigate } from "react-router-dom";
import { taiBangDiemLop,
  bulkDeleteScorecardPeriod,
  bulkReviewMonthlyScorecards,
  bulkRecallMonthlyScorecards,
  bulkSubmitMonthlyScorecards,
  getMonthlyScorecard,
  importReportCards,
  listClassroomsAll,
  listMonthlyScorecards,
  reportCardTemplate,
} from "../services/calendarService";
import { useAuth } from "../auth/AuthProvider";
import NhapChuyenCanThang from "../components/reports/NhapChuyenCanThang";
import ReportCardEditor from "../components/report/ReportCardEditor";
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  Field,
  Modal,
  Kpi,
  KpiGrid,
  Page,
  PageHeader,
} from "../ui";

/**
 * Báo cáo kết quả học tập của học sinh theo tháng.
 *
 * Khác hai màn đã có:
 * - "Bảng điểm tháng" (MonthlyScorecards) là nơi giáo viên NHẬP từng đầu điểm.
 * - "Phiếu báo cáo" (ParentReport) là phiếu của MỘT em, để in/gửi phụ huynh.
 * Màn này là chỗ TỔNG HỢP cả trung tâm trong một tháng: xếp loại chung, so sánh
 * giữa các lớp, và lọc ra những em cần hỗ trợ — thứ mà hai màn kia không trả lời.
 */

const THANG = Array.from({ length: 12 }, (_, i) => i + 1);
const NAM = [2025, 2026, 2027];

// Ngưỡng theo grade_label mà giáo viên đang chấm (xem dữ liệu thật: Giỏi/Khá/
// Trung bình/Yếu). Giữ đúng thứ tự này để cột phân bố luôn đọc từ cao xuống thấp.
const XEP_LOAI = [
  { key: "Giỏi", mau: "#2E9E5B" },
  { key: "Khá", mau: "#3B82F6" },
  { key: "Trung bình", mau: "#F5A623" },
  { key: "Yếu", mau: "#D64545" },
];

// Chỉ dùng các tone .badge có thật trong vista4.css (green/blue/orange/red/
// purple/gray) — không có .badge.yellow, dùng nhầm là badge mất nền.
const TONE_XEP_LOAI = {
  "Giỏi": "green",
  "Khá": "blue",
  "Trung bình": "orange",
  "Yếu": "red",
};

const NHAN_TRANG_THAI = {
  draft: "Nháp",
  submitted: "Chờ duyệt",
  approved: "Đã duyệt",
  revision_required: "Cần sửa",
  rejected: "Từ chối",
  locked: "Đã khoá",
};

const TONE_TRANG_THAI = {
  draft: "gray",
  submitted: "orange",
  approved: "green",
  revision_required: "purple",
  rejected: "red",
  locked: "gray",
};

const so1 = (v) => (Number.isFinite(Number(v)) ? Number(v).toFixed(1) : null);

/** Hiển thị mức tăng/giảm so với tháng trước. null = tháng trước chưa có bảng điểm. */
function MucThayDoi({ delta, chuThich = "mới" }) {
  if (delta == null) return <span className="muted" title="Tháng trước chưa có bảng điểm">{chuThich}</span>;
  // Chênh lệch dưới 0.05 điểm % thì coi như đứng yên, tránh hiện "+0.0 ▲".
  if (Math.abs(delta) < 0.05) return <span className="muted">≈ 0</span>;
  const tang = delta > 0;
  return (
    <span className={tang ? "slr-up" : "slr-down"}>
      {tang ? "▲" : "▼"} {tang ? "+" : ""}{delta.toFixed(1)}
    </span>
  );
}

function tiLeChuyenCan(item) {
  const tong = Number(item.attendance_total);
  const comat = Number(item.attendance_present);
  // Ô Có mặt trống: Number(null) = 0 nên trước đây hiện "null/8 (0.0%)" như thể
  // em vắng cả tháng. Trống là THIẾU SỐ, không phải 0.
  if (item.attendance_present == null || item.attendance_present === "") return null;
  if (!Number.isFinite(tong) || tong <= 0 || !Number.isFinite(comat)) return null;
  return (comat / tong) * 100;
}

function trungBinh(ds) {
  const so = ds.filter((v) => Number.isFinite(v));
  if (!so.length) return null;
  return so.reduce((a, b) => a + b, 0) / so.length;
}

export default function StudentLearningReport() {
  const navigate = useNavigate();
  const { role } = useAuth();
  const homNay = new Date();

  // Giáo viên NHẬP và GỬI DUYỆT; quản lý/admin DUYỆT hoặc TRẢ LẠI. Danh sách vai
  // phải khớp SCORECARD_REVIEWER_ROLE_NAMES ở backend (users/permissions.py) —
  // lệch một vai là nút hiện ra nhưng bấm vào nhận 403.
  const laNguoiDuyet = ["superadmin", "admin", "center_manager", "training_manager"].includes(role);
  const laNguoiNhap = ["superadmin", "admin", "teacher"].includes(role);
  // Xoá hàng loạt là thao tác không hồi được nên chỉ quản trị, khớp backend.
  const laQuanTri = VAI_QUAN_TRI.includes(role);

  const [thang, setThang] = useState(homNay.getMonth() + 1);
  const [nam, setNam] = useState(homNay.getFullYear());
  const [lopId, setLopId] = useState("");
  // Nhập bảng điểm ngay tại màn này thay vì đẩy sang màn cũ khác hẳn thiết kế.
  const [moNhap, setMoNhap] = useState(false);
  const [moChuyenCan, setMoChuyenCan] = useState(false);
  const [fileNhap, setFileNhap] = useState(null);
  const [dangNhap, setDangNhap] = useState(false);
  const [loiNhap, setLoiNhap] = useState("");
  const [ketQuaNhap, setKetQuaNhap] = useState(null);
  // Khoá nạp lại sau khi nhập file. Khai ở đây, TRÊN useEffect tải dữ liệu.
  const [taiLai, setTaiLai] = useState(0);
  // Sửa từng em ngay trên danh sách (03/12/2026): trước kia "Sửa" chuyển sang trang
  // phiếu rồi phải bấm thêm "Nhập thông tin phiếu" — giáo viên không tìm ra.
  const [phieuSua, setPhieuSua] = useState(null);
  const [dangMoPhieu, setDangMoPhieu] = useState(null);
  const [xepLoai, setXepLoai] = useState("");
  const [chiXemGiam, setChiXemGiam] = useState(false);
  const [locTrangThai, setLocTrangThai] = useState("");
  // Tập id đang tích chọn, để nộp/duyệt cả lớp trong một lượt.
  const [dangChon, setDangChon] = useState(() => new Set());
  const [dangXuLy, setDangXuLy] = useState(false);
  // { ids, quyetDinh } — mở hộp nhập lý do trước khi trả lại/từ chối.
  const [hoiDuyet, setHoiDuyet] = useState(null);
  const [ghiChuDuyet, setGhiChuDuyet] = useState("");
  // Dọn bảng điểm nhập nhầm tháng: bước 1 đếm, bước 2 mới xoá thật.
  const [hoiDon, setHoiDon] = useState(null);
  const [donCaDaDuyet, setDonCaDaDuyet] = useState(false);

  const [lops, setLops] = useState([]);
  const [itemsGoc, setItems] = useState([]);
  const [itemsTruoc, setItemsTruoc] = useState([]);
  // Lọc theo chương trình học — lọc tại chỗ trên phiếu đã tải, nên mọi khối
  // của màn (phân bổ xếp loại, theo lớp, danh sách) đều chỉ tính chương trình đó.
  const [chuongTrinh, setChuongTrinh] = useState("");
  const tenChuongTrinh = (i) => String(i.program_name || "").trim() || "Chưa gắn chương trình";
  // Lấy theo TOÀN BỘ lớp (cộng với phiếu đã tải), không chỉ theo phiếu tháng
  // này: tháng mới chỉ vài lớp có điểm thì ô lọc chỉ còn một chương trình, người
  // dùng tưởng các chương trình khác mất.
  const cacChuongTrinh = useMemo(
    () => [...new Set([
      ...lops.map((l) => String(l.program_name || "").trim()).filter(Boolean),
      ...itemsGoc.map(tenChuongTrinh),
    ])].sort((a, b) => a.localeCompare(b, "vi")),
    [itemsGoc, lops],
  );
  const items = useMemo(
    () => (chuongTrinh ? itemsGoc.filter((i) => tenChuongTrinh(i) === chuongTrinh) : itemsGoc),
    [itemsGoc, chuongTrinh],
  );
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState("");
  const [dangXuat, setDangXuat] = useState(false);
  const [thongBao, setThongBao] = useState("");

  useEffect(() => {
    let huy = false;
    listClassroomsAll({ mine: 1 })
      .then((ds) => { if (!huy) setLops(Array.isArray(ds) ? ds : []); })
      .catch(() => { if (!huy) setLops([]); });
    return () => { huy = true; };
  }, []);

  useEffect(() => {
    let huy = false;
    setDangTai(true);
    setLoi("");
    const params = { month: thang, year: nam, page_size: 500 };
    if (lopId) params.classroom = lopId;
    // listMonthlyScorecards trả về {results, count, ...} (normalizeCollection),
    // KHÔNG phải mảng — đọc thẳng như mảng thì lúc nào cũng ra rỗng.
    // Tải luôn tháng liền trước để so sánh. Tháng 1 thì lùi về tháng 12 năm trước.
    const thangTruoc = thang === 1 ? 12 : thang - 1;
    const namTruoc = thang === 1 ? nam - 1 : nam;
    const paramsTruoc = { ...params, month: thangTruoc, year: namTruoc };

    Promise.all([
      listMonthlyScorecards(params),
      // Thiếu dữ liệu tháng trước không phải lỗi (tháng đầu tiên chẳng hạn) —
      // nuốt lỗi ở đây để không làm hỏng cả màn, cột so sánh sẽ hiện "mới".
      listMonthlyScorecards(paramsTruoc).catch(() => ({ results: [] })),
    ])
      .then(([nay, truoc]) => {
        if (huy) return;
        setItems(Array.isArray(nay?.results) ? nay.results : []);
        setItemsTruoc(Array.isArray(truoc?.results) ? truoc.results : []);
      })
      .catch(() => {
        if (!huy) {
          setItems([]);
          setItemsTruoc([]);
          setLoi("Không tải được bảng điểm. Vui lòng thử lại.");
        }
      })
      .finally(() => { if (!huy) setDangTai(false); });
    return () => { huy = true; };
  }, [thang, nam, lopId, taiLai]);

  // Kết quả tháng trước, tra theo mã học sinh.
  const diemTruocTheoHS = useMemo(() => {
    const m = new Map();
    itemsTruoc.forEach((i) => {
      const v = Number(i.total_percent);
      if (Number.isFinite(v)) m.set(i.student, v);
    });
    return m;
  }, [itemsTruoc]);

  const chenhLech = (item) => {
    const truoc = diemTruocTheoHS.get(item.student);
    const nay = Number(item.total_percent);
    if (!Number.isFinite(truoc) || !Number.isFinite(nay)) return null;
    return nay - truoc;
  };

  const soEmDangGiam = useMemo(
    () => items.filter((i) => { const d = chenhLech(i); return d != null && d < -0.05; }).length,
    [items, diemTruocTheoHS],
  );

  const danhSachHienThi = useMemo(() => {
    let ds = xepLoai ? items.filter((i) => i.grade_label === xepLoai) : items;
    if (locTrangThai) ds = ds.filter((i) => i.status === locTrangThai);
    if (chiXemGiam) {
      ds = ds.filter((i) => { const d = chenhLech(i); return d != null && d < -0.05; });
      // Tụt nhiều nhất lên đầu — đó là những em cần can thiệp trước.
      ds = [...ds].sort((a, b) => (chenhLech(a) ?? 0) - (chenhLech(b) ?? 0));
    }
    return ds;
  }, [items, xepLoai, locTrangThai, chiXemGiam, diemTruocTheoHS]);

  // --- Nộp và duyệt bảng điểm -------------------------------------------
  // Giáo viên chỉ nộp được phiếu nháp/cần sửa; quản lý chỉ duyệt được phiếu ĐÃ
  // NỘP. Hai luật này backend cũng gác, ở đây chỉ để nút không mời bấm việc
  // chắc chắn hỏng.
  // Ba trạng thái này khớp TRANG_THAI_NOP_DUOC ở backend (teaching/views.py).
  // "rejected" có mặt để phiếu bị từ chối không thành ngõ cụt.
  const SUA_NOP_DUOC = ["draft", "revision_required", "rejected"];
  const nopDuoc = (r) => laNguoiNhap && SUA_NOP_DUOC.includes(r.status);
  const duyetDuoc = (r) => laNguoiDuyet && r.status === "submitted";
  // Không thêm nhánh "|| laNguoiDuyet": admin vốn ghi được mọi trạng thái ở
  // backend, nhưng màn phiếu đã ẩn ô nhập với phiếu đã duyệt, nên nút "Sửa" chỉ
  // dẫn tới một trang không sửa được gì.
  const suaDuoc = (r) => laNguoiNhap && SUA_NOP_DUOC.includes(r.status);
  const moSuaPhieu = async (id) => {
    setDangMoPhieu(id);
    setLoi("");
    try {
      setPhieuSua(await getMonthlyScorecard(id));
    } catch {
      setLoi("Không mở được phiếu của học viên này. Vui lòng thử lại.");
    } finally {
      setDangMoPhieu(null);
    }
  };
  // Rút lại (01/12/2026): giáo viên gửi duyệt xong mới thấy sai thì tự lấy phiếu
  // về Nháp để sửa, không phải chờ quản lý bấm Trả lại. Chỉ phiếu CHỜ DUYỆT —
  // duyệt rồi thì vẫn khoá. Quản trị đã có nút Trả lại nên không hiện thêm.
  const rutDuoc = (r) => role === "teacher" && r.status === "submitted";

  const idDangChon = useMemo(
    () => danhSachHienThi.filter((r) => dangChon.has(r.id)).map((r) => r.id),
    [danhSachHienThi, dangChon],
  );
  // Gửi ĐÚNG những phiếu làm được, không gửi cả tập đã chọn: chọn tất cả rồi bấm
  // "Gửi duyệt" mà kèm theo phiếu đã duyệt thì backend phải bỏ qua và người dùng
  // nhận một câu "bỏ qua N bảng" dài loằng ngoằng cho việc mình không hề định làm.
  const idNopDuoc = useMemo(
    () => danhSachHienThi.filter((r) => dangChon.has(r.id) && nopDuoc(r)).map((r) => r.id),
    [danhSachHienThi, dangChon, laNguoiNhap],
  );
  const idRutDuoc = useMemo(
    () => danhSachHienThi.filter((r) => dangChon.has(r.id) && rutDuoc(r)).map((r) => r.id),
    [danhSachHienThi, dangChon, role],
  );
  const idDuyetDuoc = useMemo(
    () => danhSachHienThi.filter((r) => dangChon.has(r.id) && duyetDuoc(r)).map((r) => r.id),
    [danhSachHienThi, dangChon, laNguoiDuyet],
  );

  const doiChon = (id) =>
    setDangChon((truoc) => {
      const sau = new Set(truoc);
      if (sau.has(id)) sau.delete(id);
      else sau.add(id);
      return sau;
    });

  const chonTatCa = () =>
    setDangChon((truoc) => {
      const het = danhSachHienThi.every((r) => truoc.has(r.id));
      if (het) return new Set();
      return new Set(danhSachHienThi.map((r) => r.id));
    });

  /** Gộp câu trả lời của backend thành một dòng người đọc hiểu được. */
  const ketQuaThanhChu = (kq, so, danhTu) => {
    const bo = Number(kq?.skipped_count) || 0;
    let chu = `Đã ${danhTu} ${so} bảng điểm.`;
    if (bo) {
      const ly = (kq.skipped || []).slice(0, 3).map((x) => `${x.ten || `#${x.id}`}: ${x.ly_do}`);
      chu += ` Bỏ qua ${bo} bảng — ${ly.join("; ")}${bo > 3 ? "..." : ""}`;
    }
    return chu;
  };

  const chayViec = async (viec) => {
    setDangXuLy(true);
    setLoi("");
    setThongBao("");
    try {
      await viec();
      setDangChon(new Set());
      setTaiLai((v) => v + 1);
    } catch (e) {
      setLoi(
        e?.response?.data?.detail ||
          e?.response?.data?.decision ||
          e?.message ||
          "Không thực hiện được.",
      );
    } finally {
      setDangXuLy(false);
    }
  };

  const guiDuyet = (ids) =>
    chayViec(async () => {
      const kq = await bulkSubmitMonthlyScorecards(ids);
      setThongBao(ketQuaThanhChu(kq, kq.submitted_count, "gửi duyệt"));
    });

  const rutLai = (ids) =>
    chayViec(async () => {
      const kq = await bulkRecallMonthlyScorecards(ids);
      setThongBao(ketQuaThanhChu(kq, kq.recalled_count, "rút về nháp"));
    });

  /** Bước 1: chỉ ĐẾM, chưa xoá — để người dùng thấy rõ sắp mất những gì. */
  const demTruocKhiDon = () =>
    chayViec(async () => {
      const kq = await bulkDeleteScorecardPeriod({
        month: thang, year: nam,
        classroom: lopId || undefined,
        include_approved: donCaDaDuyet || undefined,
      });
      setHoiDon(kq);
    });

  const donThatSu = () =>
    chayViec(async () => {
      const kq = await bulkDeleteScorecardPeriod({
        month: thang, year: nam,
        classroom: lopId || undefined,
        include_approved: donCaDaDuyet || undefined,
        confirm: true,
      });
      setHoiDon(null);
      setThongBao(`Đã xoá ${kq.scorecards} bảng điểm của tháng ${thang}/${nam}.`);
    });

  const chotDuyet = (ids, quyetDinh, ghiChu) =>
    chayViec(async () => {
      const kq = await bulkReviewMonthlyScorecards(ids, { decision: quyetDinh, note: ghiChu });
      const nhan = { approve: "duyệt", reject: "từ chối", "request-revision": "trả lại" };
      setThongBao(ketQuaThanhChu(kq, kq.reviewed_count, nhan[quyetDinh] || "xử lý"));
    });

  const tongQuan = useMemo(() => {
    const diem = items.map((i) => Number(i.total_percent)).filter(Number.isFinite);
    const cc = items.map(tiLeChuyenCan).filter(Number.isFinite);
    const canHoTro = items.filter(
      (i) => i.grade_label === "Yếu" || i.grade_label === "Trung bình",
    ).length;
    return {
      soBangDiem: items.length,
      soHocSinh: new Set(items.map((i) => i.student)).size,
      diemTB: trungBinh(diem),
      ccTB: trungBinh(cc),
      canHoTro,
    };
  }, [items]);

  const phanBo = useMemo(() => {
    const dem = new Map(XEP_LOAI.map((x) => [x.key, 0]));
    items.forEach((i) => {
      if (dem.has(i.grade_label)) dem.set(i.grade_label, dem.get(i.grade_label) + 1);
    });
    const tong = items.length || 1;
    return XEP_LOAI.map((x) => ({
      ...x,
      soLuong: dem.get(x.key) || 0,
      phanTram: ((dem.get(x.key) || 0) / tong) * 100,
    }));
  }, [items]);

  const theoLop = useMemo(() => {
    const nhom = new Map();
    // Lớp đã giải tán (vd. ST04 -> ST204) không đưa vào so sánh (19/10/2026).
    const daGiaiTan = new Set(lops.filter((l) => l.status === "dissolved").map((l) => l.id));
    items.forEach((i) => {
      const khoa = i.classroom;
      if (daGiaiTan.has(khoa)) return;
      if (!nhom.has(khoa)) {
        nhom.set(khoa, { id: khoa, ten: i.classroom_name || "--", ds: [] });
      }
      nhom.get(khoa).ds.push(i);
    });
    // Trung bình lớp tháng trước, tính trên CÙNG danh sách học sinh đang xét để
    // lớp thêm/bớt học sinh không bị hiểu nhầm thành điểm tăng hay giảm.
    const tbTruoc = (ds) => trungBinh(ds.map((i) => diemTruocTheoHS.get(i.student)));
    return [...nhom.values()]
      .map((n) => ({
        id: n.id,
        ten: n.ten,
        soHS: new Set(n.ds.map((i) => i.student)).size,
        diemTB: trungBinh(n.ds.map((i) => Number(i.total_percent))),
        delta: (() => {
          const nay = trungBinh(n.ds.map((i) => Number(i.total_percent)));
          const truoc = tbTruoc(n.ds);
          return Number.isFinite(nay) && Number.isFinite(truoc) ? nay - truoc : null;
        })(),
        ccTB: trungBinh(n.ds.map(tiLeChuyenCan)),
        canHoTro: n.ds.filter(
          (i) => i.grade_label === "Yếu" || i.grade_label === "Trung bình",
        ).length,
      }))
      .sort((a, b) => (b.diemTB ?? -1) - (a.diemTB ?? -1));
  }, [items, diemTruocTheoHS, lops]);

  // Báo cáo tổng theo CHƯƠNG TRÌNH học (Starter, Movers, cấp 2...): ban giám đốc
  // nhìn theo chương trình chứ không theo từng lớp. Cùng các phiếu đang lọc trên
  // màn (tháng/năm/lớp/xếp loại), nên số cộng lại khớp với bảng theo lớp.
  const theoChuongTrinh = useMemo(() => {
    const nhom = new Map();
    items.forEach((i) => {
      const ten = String(i.program_name || "").trim() || "Chưa gắn chương trình";
      if (!nhom.has(ten)) nhom.set(ten, { ten, ds: [], lop: new Set() });
      const n = nhom.get(ten);
      n.ds.push(i);
      n.lop.add(i.classroom);
    });
    const tbTruoc = (ds) => trungBinh(ds.map((i) => diemTruocTheoHS.get(i.student)));
    return [...nhom.values()]
      .map((n) => {
        const nay = trungBinh(n.ds.map((i) => Number(i.total_percent)));
        const truoc = tbTruoc(n.ds);
        const dem = Object.fromEntries(XEP_LOAI.map((x) => [x.key, 0]));
        n.ds.forEach((i) => { if (i.grade_label in dem) dem[i.grade_label] += 1; });
        return {
          id: n.ten,
          ten: n.ten,
          soLop: n.lop.size,
          soHS: new Set(n.ds.map((i) => i.student)).size,
          soPhieu: n.ds.length,
          diemTB: nay,
          delta: Number.isFinite(nay) && Number.isFinite(truoc) ? nay - truoc : null,
          ccTB: trungBinh(n.ds.map(tiLeChuyenCan)),
          dem,
          canHoTro: dem["Trung bình"] + dem["Yếu"],
        };
      })
      .sort((a, b) => b.soHS - a.soHS);
  }, [items, diemTruocTheoHS]);

  const cotChuongTrinh = [
    { key: "ten", header: "Chương trình", render: (r) => <b>{r.ten}</b> },
    { key: "soLop", header: "Số lớp", align: "center" },
    { key: "soHS", header: "HS có bảng điểm", align: "center" },
    {
      key: "diemTB", header: "Điểm TB", align: "right",
      render: (r) => (so1(r.diemTB) ? `${so1(r.diemTB)}%` : "--"),
    },
    {
      key: "thaydoi", header: "So tháng trước", align: "right",
      render: (r) => <MucThayDoi delta={r.delta} chuThich="--" />,
    },
    {
      key: "ccTB", header: "Chuyên cần", align: "right",
      render: (r) => (so1(r.ccTB) ? `${so1(r.ccTB)}%` : "--"),
    },
    {
      key: "phanbo", header: "Giỏi · Khá · TB · Yếu",
      render: (r) => (
        <div style={{ display: "grid", gap: 4, minWidth: 170 }}>
          {/* Thanh chồng theo tỉ lệ Giỏi/Khá/TB/Yếu, màu theo XEP_LOAI. */}
          <div style={{ display: "flex", height: 8, borderRadius: 4, overflow: "hidden", background: "var(--border-soft, #eee)" }}>
            {XEP_LOAI.map((x) => (r.dem[x.key] ? (
              <span key={x.key} title={`${x.key}: ${r.dem[x.key]}`}
                    style={{ width: `${(r.dem[x.key] / (r.soPhieu || 1)) * 100}%`, background: x.mau }} />
            ) : null))}
          </div>
          <span className="small muted" style={{ fontVariantNumeric: "tabular-nums" }}>
            {XEP_LOAI.map((x) => r.dem[x.key]).join(" · ")}
          </span>
        </div>
      ),
    },
    {
      key: "canHoTro", header: "Cần hỗ trợ", align: "center",
      render: (r) =>
        r.canHoTro > 0 ? <Badge tone="orange">{r.canHoTro} em</Badge> : <span className="muted">0</span>,
    },
  ];

  const cotLop = [
    { key: "ten", header: "Lớp", render: (r) => <b>{r.ten}</b> },
    { key: "soHS", header: "Sĩ số có bảng điểm", align: "center" },
    {
      key: "diemTB",
      header: "Điểm trung bình",
      align: "right",
      render: (r) => (so1(r.diemTB) ? `${so1(r.diemTB)}%` : "--"),
    },
    {
      key: "ccTB",
      header: "Chuyên cần",
      align: "right",
      render: (r) => (so1(r.ccTB) ? `${so1(r.ccTB)}%` : "--"),
    },
    {
      key: "thaydoi",
      header: "So tháng trước",
      align: "right",
      render: (r) => <MucThayDoi delta={r.delta} chuThich="--" />,
    },
    {
      key: "canHoTro",
      header: "Cần hỗ trợ",
      align: "center",
      render: (r) =>
        r.canHoTro > 0 ? <Badge tone="orange">{r.canHoTro} em</Badge> : <span className="muted">0</span>,
    },
  ];

  const coTheThaoTac = laNguoiNhap || laNguoiDuyet;

  const cotHocSinh = [
    // Cột tích chọn chỉ hiện với người có việc để làm; học viên/khách xem thì
    // bảng giữ nguyên như cũ.
    ...(coTheThaoTac
      ? [{
          key: "chon",
          header: (
            <input
              type="checkbox"
              aria-label="Chọn tất cả"
              checked={danhSachHienThi.length > 0 && danhSachHienThi.every((r) => dangChon.has(r.id))}
              onChange={chonTatCa}
            />
          ),
          align: "center",
          render: (r) => (
            <input
              type="checkbox"
              aria-label={`Chọn ${r.student_name || "học sinh"}`}
              checked={dangChon.has(r.id)}
              // Cả dòng là vùng bấm điều hướng sang phiếu — không chặn nổi bọt
              // thì tích một ô là nhảy sang màn khác.
              onClick={(e) => e.stopPropagation()}
              onChange={() => doiChon(r.id)}
            />
          ),
        }]
      : []),
    {
      key: "student_name",
      header: "Học sinh",
      render: (r) => <b>{r.student_name || "--"}</b>,
    },
    { key: "classroom_name", header: "Lớp", render: (r) => r.classroom_name || "--" },
    {
      key: "chuyencan",
      header: "Chuyên cần",
      align: "center",
      render: (r) => {
        const t = tiLeChuyenCan(r);
        if (t == null && Number(r.attendance_total) > 0) {
          return (
            <span className="slr-warn" title="Phiếu có Tổng buổi nhưng thiếu số buổi Có mặt">
              ?/{r.attendance_total} · thiếu số có mặt
            </span>
          );
        }
        if (t == null) return "--";
        return `${r.attendance_present}/${r.attendance_total} (${so1(t)}%)`;
      },
    },
    {
      key: "total_percent",
      header: "Kết quả",
      align: "right",
      render: (r) => (so1(r.total_percent) ? `${so1(r.total_percent)}%` : "--"),
    },
    {
      key: "thaydoi",
      header: "So tháng trước",
      align: "right",
      render: (r) => <MucThayDoi delta={chenhLech(r)} />,
    },
    {
      key: "grade_label",
      header: "Xếp loại",
      align: "center",
      render: (r) =>
        r.grade_label ? (
          <Badge tone={TONE_XEP_LOAI[r.grade_label] || "gray"}>{r.grade_label}</Badge>
        ) : (
          "--"
        ),
    },
    {
      key: "crm_warning",
      header: "Cảnh báo",
      render: (r) => (r.crm_warning ? <span className="slr-warn">⚠ {r.crm_warning}</span> : ""),
    },
    {
      key: "status",
      header: "Trạng thái",
      align: "center",
      render: (r) => (
        <Badge tone={TONE_TRANG_THAI[r.status] || "gray"}>
          {NHAN_TRANG_THAI[r.status] || r.status}
        </Badge>
      ),
    },
    // Trước đây bảng dừng ở cột Trạng thái: muốn sửa một em phải BIẾT là bấm
    // được vào cả dòng, mà không có gì gợi ý. Nay hiện nút rõ ràng.
    ...(coTheThaoTac
      ? [{
          key: "thaotac",
          header: "Thao tác",
          align: "right",
          // DataTable chỉ nhận `width` cho cột (không nhận className). 1% =
          // co lại vừa đúng nội dung, để hàng nút nằm trên một dòng.
          width: "1%",
          render: (r) => (
            <div
              className="slr-thaotac"
              onClick={(e) => e.stopPropagation()}
            >
              {suaDuoc(r) ? (
                <Button
                  size="sm"
                  loading={dangMoPhieu === r.id}
                  title="Nhập điểm, chuyên cần, nhận xét của riêng em này"
                  onClick={() => moSuaPhieu(r.id)}
                >
                  Sửa
                </Button>
              ) : (
                <Button size="sm" variant="link" onClick={() => navigate(`/phieu-bao-cao/${r.id}`)}>
                  Xem
                </Button>
              )}
              {nopDuoc(r) ? (
                <Button
                  size="sm"
                  variant="primary"
                  disabled={dangXuLy}
                  onClick={() => guiDuyet([r.id])}
                >
                  Gửi duyệt
                </Button>
              ) : null}
              {rutDuoc(r) ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={dangXuLy}
                  title="Lấy phiếu về Nháp để sửa, sửa xong gửi duyệt lại"
                  onClick={() => rutLai([r.id])}
                >
                  Rút lại
                </Button>
              ) : null}
              {duyetDuoc(r) ? (
                <>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={dangXuLy}
                    onClick={() => chotDuyet([r.id], "approve", "")}
                  >
                    Duyệt
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={dangXuLy}
                    onClick={() => { setHoiDuyet({ ids: [r.id], quyetDinh: "request-revision" }); setGhiChuDuyet(""); }}
                  >
                    Trả lại
                  </Button>
                </>
              ) : null}
            </div>
          ),
        }]
      : []),
  ];

  // Xuất Excel TOÀN BỘ học viên đang lọc, 3 sheet: tổng quan, theo lớp, chi tiết.
  // Nạp xlsx bằng import động như màn Lịch để không kéo thư viện vào bundle chính.
  const xuatExcel = async () => {
    setLoi("");
    setThongBao("");
    setDangXuat(true);
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.utils.book_new();
      const tenLop = lopId
        ? lops.find((l) => String(l.id) === String(lopId))
        : null;

      const themSheet = (ten, rows) => {
        const an = rows.length ? rows : [{ "Không có dữ liệu": "" }];
        const ws = XLSX.utils.json_to_sheet(an);
        ws["!cols"] = Object.keys(an[0] || {}).map((k) => ({
          wch: Math.min(Math.max(String(k).length + 6, 14), 40),
        }));
        XLSX.utils.book_append_sheet(wb, ws, ten);
      };

      themSheet("Tong quan", [
        { "Chỉ số": "Kỳ báo cáo", "Giá trị": `Tháng ${thang}/${nam}` },
        { "Chỉ số": "Phạm vi", "Giá trị": tenLop ? `Lớp ${tenLop.class_code || tenLop.name}` : "Toàn trung tâm" },
        { "Chỉ số": "Học sinh có bảng điểm", "Giá trị": tongQuan.soHocSinh },
        { "Chỉ số": "Điểm trung bình (%)", "Giá trị": so1(tongQuan.diemTB) ?? "" },
        { "Chỉ số": "Chuyên cần trung bình (%)", "Giá trị": so1(tongQuan.ccTB) ?? "" },
        { "Chỉ số": "Cần hỗ trợ (Trung bình + Yếu)", "Giá trị": tongQuan.canHoTro },
        { "Chỉ số": "Giảm điểm so với tháng trước", "Giá trị": soEmDangGiam },
        ...phanBo.map((x) => ({
          "Chỉ số": `Xếp loại ${x.key}`,
          "Giá trị": `${x.soLuong} (${so1(x.phanTram)}%)`,
        })),
      ]);

      themSheet("Theo chuong trinh", theoChuongTrinh.map((c) => ({
        "Chương trình": c.ten,
        "Số lớp": c.soLop,
        "HS có bảng điểm": c.soHS,
        "Điểm trung bình (%)": so1(c.diemTB) ?? "",
        "Thay đổi so tháng trước (điểm %)": c.delta == null ? "" : Number(c.delta.toFixed(1)),
        "Chuyên cần (%)": so1(c.ccTB) ?? "",
        "Giỏi": c.dem["Giỏi"],
        "Khá": c.dem["Khá"],
        "Trung bình": c.dem["Trung bình"],
        "Yếu": c.dem["Yếu"],
        "Cần hỗ trợ": c.canHoTro,
      })));

      themSheet("Theo lop", theoLop.map((l) => ({
        "Lớp": l.ten,
        "Sĩ số có bảng điểm": l.soHS,
        "Điểm trung bình (%)": so1(l.diemTB) ?? "",
        "Thay đổi so tháng trước (điểm %)": l.delta == null ? "" : Number(l.delta.toFixed(1)),
        "Chuyên cần (%)": so1(l.ccTB) ?? "",
        "Cần hỗ trợ": l.canHoTro,
      })));

      // Sheet chi tiết luôn xuất TOÀN BỘ học viên của kỳ, không phụ thuộc bộ lọc
      // xếp loại đang bật trên màn — người dùng bấm "xuất báo cáo cho toàn bộ học
      // viên" thì mong đợi đủ danh sách, không phải đúng phần đang xem.
      themSheet("Chi tiet hoc vien", items.map((i) => ({
        "Học sinh": i.student_name || "",
        "Lớp": i.classroom_name || "",
        "Giáo viên": i.teacher_name || "",
        "Số buổi có mặt": i.attendance_present ?? "",
        "Tổng số buổi": i.attendance_total ?? "",
        "Chuyên cần (%)": so1(tiLeChuyenCan(i)) ?? "",
        "Kết quả (%)": so1(i.total_percent) ?? "",
        "Tháng trước (%)": so1(diemTruocTheoHS.get(i.student)) ?? "",
        "Thay đổi (điểm %)": (() => { const d = chenhLech(i); return d == null ? "" : Number(d.toFixed(1)); })(),
        "Xếp loại": i.grade_label || "",
        "Cảnh báo": i.crm_warning || "",
        "Trạng thái": NHAN_TRANG_THAI[i.status] || i.status || "",
        "Điểm mạnh": i.strengths || "",
        "Cần cải thiện": i.improvements || "",
        "Mục tiêu tháng tới": i.next_goal || "",
        "Nhận xét của giáo viên": i.teacher_comment || "",
      })));

      const hau = tenLop ? `-${(tenLop.class_code || tenLop.name).replace(/\s+/g, "")}` : "";
      XLSX.writeFile(wb, `Bao-cao-hoc-tap-${nam}-${String(thang).padStart(2, "0")}${hau}.xlsx`, {
        compression: true,
      });
      setThongBao(`Đã xuất ${items.length} học viên ra Excel.`);
    } catch {
      setLoi("Không xuất được Excel. Vui lòng thử lại.");
    } finally {
      setDangXuat(false);
    }
  };

  const boLoc = (
    <div className="slr-filters">
      <label>
        <span>Tháng</span>
        <select value={thang} onChange={(e) => setThang(Number(e.target.value))}>
          {THANG.map((m) => (
            <option key={m} value={m}>Tháng {m}</option>
          ))}
        </select>
      </label>
      <label>
        <span>Năm</span>
        <select value={nam} onChange={(e) => setNam(Number(e.target.value))}>
          {NAM.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </label>
      <label>
        <span>Chương trình</span>
        <select value={chuongTrinh} onChange={(e) => { setChuongTrinh(e.target.value); setLopId(""); }}>
          <option value="">Tất cả chương trình</option>
          {cacChuongTrinh.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        <span>Lớp</span>
        <select value={lopId} onChange={(e) => setLopId(e.target.value)}>
          <option value="">Tất cả lớp</option>
          {lops
            .filter((l) => !chuongTrinh || (String(l.program_name || "").trim() || "Chưa gắn chương trình") === chuongTrinh)
            .map((l) => (
            <option key={l.id} value={l.id}>{l.class_code || l.name}</option>
          ))}
        </select>
      </label>
      <label>
        <span>Xếp loại</span>
        <select value={xepLoai} onChange={(e) => setXepLoai(e.target.value)}>
          <option value="">Tất cả</option>
          {XEP_LOAI.map((x) => (
            <option key={x.key} value={x.key}>{x.key}</option>
          ))}
        </select>
      </label>
    </div>
  );

  const taiFileMau = async () => {
    setLoiNhap("");
    try {
      // Truyền lớp đang lọc để file mẫu điền sẵn họ tên học viên của lớp đó.
      // Kèm tháng để file điền sẵn chuyên cần từ điểm danh.
      const blob = await reportCardTemplate({ ...(lopId ? { classroom: lopId } : {}), month: thang, year: nam });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Mau-bao-cao-hoc-tap-${nam}-${String(thang).padStart(2, "0")}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setLoiNhap("Không tải được file mẫu. Vui lòng thử lại.");
    }
  };

  const guiFileNhap = async (event) => {
    event.preventDefault();
    if (!fileNhap) {
      setLoiNhap("Vui lòng chọn file Excel (.xlsx) để nhập.");
      return;
    }
    setDangNhap(true);
    setLoiNhap("");
    setKetQuaNhap(null);
    try {
      const fd = new FormData();
      fd.append("file", fileNhap);
      fd.append("month", thang);
      fd.append("year", nam);
      const kq = await importReportCards(fd);
      setKetQuaNhap(kq);
      setTaiLai((v) => v + 1);
    } catch (error) {
      setLoiNhap(
        error?.response?.data?.detail || "Không nhập được file. Kiểm tra lại định dạng.",
      );
    } finally {
      setDangNhap(false);
    }
  };

  return (
    <Page className="v4page">
      <PageHeader
        crumbs={[{ label: "Tổng quan", to: "/" }, { label: "Báo cáo kết quả học tập" }]}
        title="Báo cáo kết quả học tập"
        description={`Kết quả học tập của học sinh theo tháng — Tháng ${thang}/${nam}`}
        actions={
          <>
          {/* Nhập ngay tại đây. Trước kia nút này đẩy sang /monthly-scorecards —
              một màn dựng từ trước, thiết kế khác hẳn phần còn lại của hệ thống. */}
          <Button variant="ghost" onClick={() => { setMoNhap(true); setLoiNhap(""); setKetQuaNhap(null); }}>
            Nhập bảng điểm
          </Button>
          {/* Chuyên cần tháng cũ (27/11/2026): mở theo tháng ở Cài đặt. */}
          {laNguoiNhap || laNguoiDuyet ? (
            <Button
              variant="ghost"
              disabled={!lopId}
              title={lopId ? "" : "Chọn một lớp ở bộ lọc để nhập chuyên cần"}
              onClick={() => setMoChuyenCan(true)}
            >
              Nhập chuyên cần
            </Button>
          ) : null}
          {/* Bảng điểm cả lớp (Excel) — cần chọn một lớp ở bộ lọc. */}
          <Button
            variant="ghost"
            disabled={!lopId}
            title={lopId ? "" : "Chọn một lớp ở bộ lọc để tải bảng điểm cả lớp"}
            onClick={() => taiBangDiemLop({ classroom: lopId, month: thang, year: nam })
              .catch(() => setThongBao("Không tải được bảng điểm lớp."))}
          >
            ⬇ Tải bảng điểm cả lớp
          </Button>
          {/* Bản chi tiết (phiếu phụ huynh) cả lớp, mỗi em một trang → lưu PDF. */}
          <Button
            variant="ghost"
            title="Phiếu báo cáo của cả lớp, mỗi em một trang A4 — lưu thành 1 file PDF để in"
            onClick={() => {
              // Không làm mờ nút khi chưa chọn lớp: nút mờ thì giáo viên tưởng không có tính năng.
              if (!lopId) {
                setLoi("Chọn một lớp ở ô “Lớp” trong bộ lọc trước, rồi bấm “Tải phiếu cả lớp (PDF)”.");
                window.scrollTo({ top: 0, behavior: "smooth" });
                return;
              }
              const l = lops.find((x) => String(x.id) === String(lopId));
              const q = new URLSearchParams({
                classroom: lopId, month: thang, year: nam, ten: l?.class_code || l?.name || "",
              });
              navigate(`/phieu-bao-cao-lop?${q}`);
            }}
          >
            🖨️ Tải phiếu cả lớp (PDF)
          </Button>
          {/* Nhập file là phép GỘP một chiều — nhập lại KHÔNG hoàn tác được lượt
              nhập sai tháng, vì ô để trống giữ nguyên số cũ. Đây là lối thoát. */}
          {laQuanTri ? (
            <Button variant="danger" disabled={dangTai || !items.length} onClick={demTruocKhiDon}>
              Dọn bảng điểm tháng này
            </Button>
          ) : null}
          <Button
            variant="primary"
            onClick={xuatExcel}
            loading={dangXuat}
            loadingText="Đang xuất..."
            disabled={dangTai || !items.length}
          >
            ⬇ Xuất Excel toàn bộ học viên
          </Button>
          </>
        }
      />

      {boLoc}
      {phieuSua ? (
        <ReportCardEditor
          card={phieuSua}
          onDong={() => setPhieuSua(null)}
          onXong={() => { setPhieuSua(null); setThongBao("Đã lưu phiếu của học viên."); setTaiLai((n) => n + 1); }}
        />
      ) : null}
      {moChuyenCan && lopId ? (
        <NhapChuyenCanThang
          lopId={lopId}
          tenLop={(() => { const l = lops.find((x) => String(x.id) === String(lopId)); return l?.class_code || l?.name || ""; })()}
          thang={thang}
          nam={nam}
          onClose={() => setMoChuyenCan(false)}
          onXong={() => setTaiLai((n) => n + 1)}
        />
      ) : null}

      {loi ? (
        <div className="alert red" role="alert" style={{ marginBottom: 14 }}>
          <span>⚠️</span>
          <div>{loi}</div>
        </div>
      ) : null}
      {thongBao ? (
        <div className="alert green" role="status" style={{ marginBottom: 14 }}>
          <span>✅</span>
          <div style={{ flex: 1 }}>{thongBao}</div>
          <button type="button" className="btn ghost sm" onClick={() => setThongBao("")}>Đóng</button>
        </div>
      ) : null}

      <KpiGrid cols={4}>
        <Kpi ico="🎓" icoClass="orange" label="Học sinh có bảng điểm"
             value={dangTai ? "..." : tongQuan.soHocSinh}
             sub={`${tongQuan.soBangDiem} bảng điểm trong tháng`} />
        <Kpi ico="📊" icoClass="orange" label="Điểm trung bình"
             value={dangTai ? "..." : so1(tongQuan.diemTB) ? `${so1(tongQuan.diemTB)}%` : "--"}
             sub="toàn trung tâm" />
        <Kpi ico="🗓️" icoClass="yellow" label="Chuyên cần trung bình"
             value={dangTai ? "..." : so1(tongQuan.ccTB) ? `${so1(tongQuan.ccTB)}%` : "--"}
             sub="số buổi có mặt / tổng số buổi" />
        <Kpi ico="🩺" icoClass="red" label="Cần hỗ trợ"
             value={dangTai ? "..." : tongQuan.canHoTro}
             sub="xếp loại Trung bình hoặc Yếu" />
      </KpiGrid>

      {/* Khối "Phân bố xếp loại" toàn trung tâm đã bỏ theo yêu cầu (02/10/2026):
          xếp loại nay xem theo từng chương trình ở bảng ngay dưới. Số liệu
          phân bố vẫn xuất trong file Excel (sheet Tổng quan). */}
      <Card title="Báo cáo tổng theo chương trình học">
        <DataTable columns={cotChuongTrinh} rows={theoChuongTrinh} loading={dangTai}
                   rowKey={(r) => r.id}
                   empty="Chưa có bảng điểm nào trong tháng này."
                   minWidth={820} />
      </Card>

      <Card title="So sánh giữa các lớp">
        <DataTable columns={cotLop} rows={theoLop} loading={dangTai}
                   rowKey={(r) => r.id}
                   empty="Chưa có lớp nào có bảng điểm trong tháng này."
                   minWidth={620} />
      </Card>

      <Card
        title={`Danh sách học sinh${xepLoai ? ` — xếp loại ${xepLoai}` : ""}${chiXemGiam ? " — đang giảm" : ""}`}
        action={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <select
              className="slr-loc-tt"
              value={locTrangThai}
              onChange={(e) => setLocTrangThai(e.target.value)}
              aria-label="Lọc theo trạng thái"
            >
              <option value="">Mọi trạng thái</option>
              {Object.entries(NHAN_TRANG_THAI).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <Button
              variant={chiXemGiam ? "primary" : "ghost"}
              size="sm"
              disabled={!soEmDangGiam}
              onClick={() => setChiXemGiam((v) => !v)}
            >
              {chiXemGiam ? "Đang lọc: giảm điểm" : `Chỉ xem em đang giảm (${soEmDangGiam})`}
            </Button>
            {xepLoai ? (
              <Button variant="ghost" size="sm" onClick={() => setXepLoai("")}>Bỏ lọc xếp loại</Button>
            ) : null}
          </div>
        }
      >
        {/* Thanh này chỉ hiện khi đã tích chọn — nộp/duyệt cả lớp trong một lượt
            thay vì bấm từng em. */}
        {coTheThaoTac && idDangChon.length ? (
          <div className="slr-hangloat">
            <span>
              Đã chọn <b>{idDangChon.length}</b> bảng điểm
            </span>
            <div className="slr-hangloat__nut">
              {idNopDuoc.length ? (
                <Button
                  size="sm"
                  variant="primary"
                  loading={dangXuLy}
                  onClick={() => guiDuyet(idNopDuoc)}
                >
                  Gửi duyệt {idNopDuoc.length} bảng
                </Button>
              ) : null}
              {idRutDuoc.length ? (
                <Button
                  size="sm"
                  variant="ghost"
                  loading={dangXuLy}
                  onClick={() => rutLai(idRutDuoc)}
                >
                  Rút lại {idRutDuoc.length} bảng để sửa
                </Button>
              ) : null}
              {idDuyetDuoc.length ? (
                <>
                  <Button
                    size="sm"
                    variant="primary"
                    loading={dangXuLy}
                    onClick={() => chotDuyet(idDuyetDuoc, "approve", "")}
                  >
                    Duyệt {idDuyetDuoc.length} bảng
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={dangXuLy}
                    onClick={() => { setHoiDuyet({ ids: idDuyetDuoc, quyetDinh: "request-revision" }); setGhiChuDuyet(""); }}
                  >
                    Trả lại
                  </Button>
                </>
              ) : null}
              <Button size="sm" variant="ghost" onClick={() => setDangChon(new Set())}>
                Bỏ chọn
              </Button>
            </div>
          </div>
        ) : null}
        <DataTable
          columns={cotHocSinh}
          rows={danhSachHienThi}
          loading={dangTai}
          rowKey={(r) => r.id}
          onRowClick={(r) => navigate(`/phieu-bao-cao/${r.id}`)}
          empty="Không có học sinh nào khớp bộ lọc."
          minWidth={coTheThaoTac ? 1120 : 880}
        />
        {!dangTai && danhSachHienThi.length ? (
          <p className="small muted" style={{ marginTop: 10 }}>
            {coTheThaoTac
              ? "Bấm “Sửa” để mở phiếu của một em, hoặc tích chọn nhiều em rồi xử lý một lượt."
              : "Bấm vào một dòng để mở phiếu báo cáo gửi phụ huynh."}
          </p>
        ) : null}
      </Card>
      <Modal
        open={moNhap}
        onClose={() => setMoNhap(false)}
        title="Nhập bảng điểm học viên"
        subtitle={(() => {
          const l = lops.find((x) => String(x.id) === String(lopId));
          return `Tháng ${thang}/${nam}${l ? ` — lớp ${l.class_code || l.name}` : " — toàn trung tâm"}`;
        })()}
        size="md"
      >
        <form onSubmit={guiFileNhap}>
          <p className="small muted" style={{ marginBottom: 12, lineHeight: 1.6 }}>
            Tải file mẫu về, điền điểm rồi nhập lại. File mẫu điền sẵn họ tên và lớp
            của học viên nên không phải gõ tay.{" "}
            <strong>Ô để trống nghĩa là không đổi</strong> — giáo viên chỉ cần điền
            phần mình phụ trách, không ghi rỗng đè lên dữ liệu người khác đã nhập.
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
            <Button type="button" variant="ghost" onClick={taiFileMau}>
              Tải file mẫu
            </Button>
            <label className="btn ghost" style={{ cursor: "pointer", margin: 0 }}>
              {fileNhap ? fileNhap.name : "Chọn file .xlsx"}
              <input
                type="file"
                accept=".xlsx"
                hidden
                onChange={(e) => { setFileNhap(e.target.files?.[0] || null); setLoiNhap(""); }}
              />
            </label>
          </div>

          {loiNhap ? <div className="alert red" style={{ marginBottom: 12 }}><span>⚠️</span><div>{loiNhap}</div></div> : null}

          {ketQuaNhap ? (
            <div className="alert green" style={{ marginBottom: 12, display: "block" }}>
              {/* Backend trả created_count / updated_count riêng, không có
                  success_count — đọc sai khoá thì lúc nào cũng hiện "0 phiếu". */}
              <div>
                Đã tạo mới <strong>{ketQuaNhap.created_count ?? 0}</strong> phiếu, cập nhật{" "}
                <strong>{ketQuaNhap.updated_count ?? 0}</strong> phiếu
                {ketQuaNhap.error_count ? `, ${ketQuaNhap.error_count} dòng lỗi:` : "."}
              </div>
              {/* Phiếu đã gửi duyệt / đã duyệt / đã khoá thì backend giữ nguyên,
                  không ghi đè. Không in ra thì người nhập tưởng đã lưu. */}
              {ketQuaNhap.skipped_count ? (
                <div style={{ marginTop: 6 }}>
                  Giữ nguyên <strong>{ketQuaNhap.skipped_count}</strong> phiếu đã gửi duyệt
                  hoặc đã duyệt (file không ghi đè các phiếu này):
                  <ul style={{ margin: "6px 0 0 18px", fontSize: 12.5 }}>
                    {(ketQuaNhap.skipped || []).slice(0, 12).map((e, i) => (
                      <li key={i}>{typeof e === "string" ? e : e.message}</li>
                    ))}
                  </ul>
                  {/* 03/12/2026: GV lớp 701 nhập lại file mãi không vào chuyên cần T8 vì
                      16 phiếu đã duyệt. Chỉ đường đúng theo việc cần sửa. */}
                  <div style={{ marginTop: 8, padding: "8px 10px", borderRadius: 8, background: "#FEF3C7", color: "#92400E" }}>
                    <strong>Cần sửa chuyên cần</strong> (Tổng buổi / Có mặt / Đi muộn)? Bấm nút{" "}
                    <strong>“Nhập chuyên cần”</strong> — sửa được cả phiếu đã duyệt, điểm và trạng thái
                    duyệt giữ nguyên, không phải gửi duyệt lại.
                    {laNguoiNhap && lopId ? (
                      <>
                        {" "}
                        <Button size="sm" onClick={() => { setMoNhap(false); setMoChuyenCan(true); }}>
                          Mở Nhập chuyên cần
                        </Button>
                      </>
                    ) : null}
                    <div style={{ marginTop: 4 }}>
                      Cần sửa điểm: phiếu Chờ duyệt thì bấm “Rút lại” rồi nhập lại file; phiếu Đã duyệt thì
                      nhờ quản lý bấm “Trả lại”.
                    </div>
                  </div>
                </div>
              ) : null}
              {Array.isArray(ketQuaNhap.errors) && ketQuaNhap.errors.length ? (
                <ul style={{ margin: "6px 0 0 18px", fontSize: 12.5 }}>
                  {ketQuaNhap.errors.slice(0, 12).map((e, i) => (
                    <li key={i}>
                      {typeof e === "string"
                        ? e
                        : `${e.row ? `Dòng ${e.row}: ` : ""}${e.message || JSON.stringify(e)}`}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          <div className="alert orange" style={{ marginBottom: 14, display: "block" }}>
            <div style={{ fontSize: 12.5, lineHeight: 1.6 }}>
              <strong>Muốn nhập tay từng học viên?</strong> Đóng hộp này, bấm nút
              “Sửa” ở dòng của học viên đó để nhập điểm, chuyên cần và nhận xét
              riêng em đó — không phải nhập lại cả lớp.
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <Button type="button" variant="ghost" onClick={() => setMoNhap(false)}>
              Đóng
            </Button>
            <Button type="submit" variant="primary" loading={dangNhap} loadingText="Đang nhập..." disabled={!fileNhap}>
              Nhập file
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(hoiDon)}
        onClose={() => setHoiDon(null)}
        title={`Dọn bảng điểm tháng ${thang}/${nam}`}
        subtitle={lopId ? "Chỉ lớp đang lọc" : "Toàn bộ các lớp"}
        size="sm"
      >
        {hoiDon ? (
          <>
            <div className="alert red" style={{ display: "block", marginBottom: 12 }}>
              <div>
                Sắp xoá <strong>{hoiDon.scorecards}</strong> bảng điểm
                {hoiDon.classrooms ? ` thuộc ${hoiDon.classrooms} lớp` : ""}. Không hoàn tác được.
              </div>
              {hoiDon.by_status && Object.keys(hoiDon.by_status).length ? (
                <ul style={{ margin: "6px 0 0 18px", fontSize: 12.5 }}>
                  {Object.entries(hoiDon.by_status).map(([k, v]) => (
                    <li key={k}>{NHAN_TRANG_THAI[k] || k}: {v}</li>
                  ))}
                </ul>
              ) : null}
            </div>
            <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13 }}>
              <input
                type="checkbox"
                checked={donCaDaDuyet}
                onChange={(e) => { setDonCaDaDuyet(e.target.checked); setHoiDon(null); }}
              />
              <span>
                Xoá cả bảng điểm <strong>đã duyệt</strong> và <strong>đã khoá</strong>.
                Mặc định giữ lại — tích ô này rồi bấm “Dọn bảng điểm tháng này” lần nữa để đếm lại.
              </span>
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 16 }}>
              <Button type="button" variant="ghost" onClick={() => setHoiDon(null)}>Huỷ</Button>
              <Button
                type="button"
                variant="danger"
                loading={dangXuLy}
                disabled={!hoiDon.scorecards}
                onClick={donThatSu}
              >
                Xoá {hoiDon.scorecards} bảng điểm
              </Button>
            </div>
          </>
        ) : null}
      </Modal>

      {/* Trả lại / từ chối thì BẮT BUỘC nói lý do — giáo viên nhận thông báo mà
          không biết sai chỗ nào thì lần nộp sau vẫn sai y hệt. */}
      <Modal
        open={Boolean(hoiDuyet)}
        onClose={() => setHoiDuyet(null)}
        title="Trả lại bảng điểm cho giáo viên"
        subtitle={hoiDuyet ? `${hoiDuyet.ids.length} bảng điểm` : ""}
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const { ids, quyetDinh } = hoiDuyet;
            setHoiDuyet(null);
            chotDuyet(ids, quyetDinh, ghiChuDuyet.trim());
          }}
        >
          <Field label="Lý do trả lại" required hint="Giáo viên sẽ nhận được đúng dòng này trong thông báo.">
            <textarea
              rows={4}
              value={ghiChuDuyet}
              onChange={(e) => setGhiChuDuyet(e.target.value)}
              placeholder="Ví dụ: thiếu điểm kỹ năng Nghe của 3 em, nhờ thầy cô bổ sung."
            />
          </Field>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 14 }}>
            <Button type="button" variant="ghost" onClick={() => setHoiDuyet(null)}>
              Đóng
            </Button>
            <Button type="submit" variant="danger" disabled={!ghiChuDuyet.trim()}>
              Trả lại
            </Button>
          </div>
        </form>
      </Modal>
    </Page>
  );
}
