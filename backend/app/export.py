"""Xuất Excel (F14): 3 trang tính Biên bản, Kết quả đo, Cảnh báo cho đúng các biên bản được chọn."""
import io
from datetime import date, datetime

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

from app import doc as D
from app.auth import name_of
from app.models import Report

STATUS = {"dang_doc": "Đang đọc", "doc_loi": "Đọc lỗi", "cho_duyet": "Chờ duyệt",
          "da_xac_nhan": "Đã xác nhận", "da_an": "Đã ẩn"}
LEVEL = {"loi": "Lỗi", "can_xem": "Cần xem"}
RULE = {"vuot_gioi_han": "Vượt giới hạn", "thieu_thong_tin": "Thiếu thông tin", "mau_thuan": "Mâu thuẫn",
        "trung_lap": "Có thể trùng", "doc_khong_chac": "AI đọc không chắc"}
DATE_FMT, TIME_FMT = "dd/mm/yyyy", "dd/mm/yyyy hh:mm"
# Thông tin chung lấy nguyên văn từ biên bản (sau các cột chính)
EXTRA_FIELDS = ["ten_bien_ban", "don_vi_thu_nghiem", "khach_hang", "noi_thu_nghiem", "muc_dich", "tieu_chuan",
                "moi_truong", "nguoi_thu_nghiem", "nguoi_ky", "kieu", "dien_ap_dinh_muc", "tan_so", "lap_dat"]


def _sheet(wb: Workbook, title: str, head: list[str], rows: list[list], widths: dict[int, int], first=False):
    ws = wb.active if first else wb.create_sheet()
    ws.title = title
    ws.append(head)
    for c in ws[1]:
        c.font = Font(bold=True)
        c.fill = PatternFill("solid", fgColor="DCE6F5")
        c.alignment = Alignment(vertical="center", wrap_text=True)
    for r in rows:
        ws.append(r)
    for i, h in enumerate(head, start=1):
        ws.column_dimensions[get_column_letter(i)].width = widths.get(i, max(12, min(len(h) + 4, 30)))
    for row in ws.iter_rows(min_row=2):
        for c in row:
            if isinstance(c.value, datetime):
                c.number_format = TIME_FMT
            elif isinstance(c.value, date):
                c.number_format = DATE_FMT
    ws.freeze_panes = "A2"
    if rows:
        ws.auto_filter.ref = ws.dimensions
    return ws


def _so(r: Report) -> str:
    return r.so or r.file_name


def workbook(reports: list[Report]) -> bytes:
    wb = Workbook()

    head = ["Số biên bản", "Loại thiết bị", "Hãng", "Số chế tạo", "Vị trí / ngăn lộ", "Ngày thử từ", "Ngày thử đến",
            "Ngày phát hành", "Kết luận", "Cảnh báo Lỗi", "Cảnh báo Cần xem", "Trạng thái",
            *[D.FIELD_LABELS[k] for k in EXTRA_FIELDS], "Tên file", "Số trang", "Tải lên lúc", "Xác nhận lúc",
            "Người xác nhận"]
    rows = []
    for r in reports:
        w = r.warnings or []
        loi = sum(1 for x in w if x.get("level") == "loi")
        issued = D.field(r.doc, "ngay_phat_hanh")
        rows.append([
            _so(r), r.loai, r.hang, ", ".join(r.serials or []), r.vi_tri, r.ngay_tu, r.ngay_den,
            D.parse_date(issued) or issued or None, r.ket_luan, loi, len(w) - loi, STATUS.get(r.status, r.status),
            *[D.field(r.doc, k) or None for k in EXTRA_FIELDS],
            r.file_name, r.pages, r.uploaded_at, r.confirmed_at, name_of(r.confirmed_by) if r.confirmed_at else None,
        ])
    _sheet(wb, "Biên bản", head, rows, {1: 28, 2: 24, 4: 28, 5: 16, 12: 14}, first=True)

    head = ["Số biên bản", "Mục", "Phép thử", "Hạng mục", "Pha", "Đại lượng", "Giá trị nguyên văn", "Giá trị số",
            "Đơn vị", "Không đo", "Trang", "AI chắc", "Trạng thái biên bản"]
    rows = []
    for r in reports:
        for m in D.measurements(r.doc):
            rows.append([_so(r), m["bang_muc"], m["bang_ten"], m["hang_muc"], m["pha"], m["dai_luong"], m["text"],
                         m["so"], m["don_vi"], "Có" if m["khong_do"] else "", m["trang"],
                         "Có" if m["chac"] else "Không", STATUS.get(r.status, r.status)])
    _sheet(wb, "Kết quả đo", head, rows, {1: 28, 3: 34, 4: 22, 6: 22, 7: 16})

    head = ["Số biên bản", "Mức", "Loại cảnh báo", "Nội dung", "Trang", "Trạng thái biên bản"]
    rows = []
    for r in reports:
        for w in r.warnings or []:
            rows.append([_so(r), LEVEL.get(w.get("level"), w.get("level")), RULE.get(w.get("rule"), w.get("rule")),
                         w.get("text"), w.get("page"), STATUS.get(r.status, r.status)])
    ws = _sheet(wb, "Cảnh báo", head, rows, {1: 28, 3: 18, 4: 90})
    for row in ws.iter_rows(min_row=2, min_col=4, max_col=4):
        for c in row:
            c.alignment = Alignment(wrap_text=True, vertical="top")

    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()
