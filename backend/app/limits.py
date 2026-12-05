"""Bảng Giới hạn kiểm tra: dòng làm sẵn cho máy biến dòng, đọc, mô tả bằng lời."""
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Limit

CT = "Máy biến dòng điện"

# Phép so: mã -> chữ hiện cho người dùng
OPS = {
    "gt": ">", "ge": "≥", "lt": "<", "le": "≤", "abs_le": "Trị tuyệt đối ≤",
    "bang_chu": "Bằng chữ", "chenh_le": "Chênh lệch so với lần thử trước ≤",
    "thang_le": "Không quá (tháng)", "bat_buoc": "Phải có giá trị",
}
NUMERIC = {"gt", "ge", "lt", "le", "abs_le"}

DEFAULTS = [
    dict(loai=CT, phep_thu="Điện trở cách điện", ap_dung="Cuộn sơ cấp", phep_so="gt", gia_tri="500",
         don_vi="MΩ", nguon="QCVN QTĐ-5/BCT"),
    dict(loai=CT, phep_thu="Điện trở cách điện", ap_dung="Cuộn thứ cấp", phep_so="gt", gia_tri="2",
         don_vi="MΩ", nguon="QCVN QTĐ-5/BCT"),
    dict(loai=CT, phep_thu="Tỉ số biến", dai_luong="Sai số", ap_dung="Cấp 0.2", phep_so="abs_le", gia_tri="0.2",
         don_vi="%", nguon="IEC 61869-2"),
    dict(loai=CT, phep_thu="Tỉ số biến", dai_luong="Sai số", ap_dung="Cấp 0.5", phep_so="abs_le", gia_tri="0.5",
         don_vi="%", nguon="IEC 61869-2"),
    dict(loai=CT, phep_thu="Tỉ số biến", dai_luong="Sai số", ap_dung="Cấp 5P", phep_so="abs_le", gia_tri="1",
         don_vi="%", nguon="IEC 61869-2"),
    dict(loai=CT, phep_thu="Cực tính", dai_luong="Cực tính", ap_dung="Mọi cuộn", phep_so="bang_chu",
         gia_tri="OK, Đúng", nguon="Mặc định"),
    dict(loai=CT, phep_thu="Tổn hao điện môi", ap_dung="Mọi sơ đồ", phep_so="le", gia_tri="0.5", don_vi="%",
         nguon="Đề xuất, cần xác nhận", tam=True),
    dict(loai=CT, phep_thu="Điện trở một chiều", ap_dung="Cùng cuộn, cùng thiết bị", phep_so="chenh_le",
         gia_tri="2", don_vi="%", nguon="Đơn vị xác nhận"),
    dict(loai=CT, phep_thu="Điểm gấp khúc", ap_dung="Cấp 5P", phep_so="bat_buoc",
         nguon="Đề xuất, cần xác nhận", tam=True),
    dict(loai="", phep_thu="Hiệu chuẩn thiết bị thử", ap_dung="Ngày hiệu chuẩn đến ngày thử", phep_so="thang_le",
         gia_tri="12", nguon="Đề xuất, cần xác nhận", tam=True),
    dict(loai="", phep_thu="Kiểm tra bên ngoài", ap_dung="Mọi hạng mục", phep_so="bang_chu", gia_tri="Tốt",
         nguon="Mặc định"),
]


def as_dict(x: Limit) -> dict:
    return {k: getattr(x, k) for k in
            ("id", "loai", "phep_thu", "dai_luong", "ap_dung", "phep_so", "gia_tri", "don_vi", "nguon", "bat", "tam",
             "thu_tu")}


def all_limits(db: Session) -> list[dict]:
    """Các dòng giới hạn; lần đầu (bảng trống) thì tạo các dòng làm sẵn."""
    rows = list(db.scalars(select(Limit).order_by(Limit.thu_tu, Limit.id)))
    if not rows:
        for i, d in enumerate(DEFAULTS):
            db.add(Limit(thu_tu=i, **{"dai_luong": "", "gia_tri": "", "don_vi": "", "tam": False, "bat": True, **d}))
        db.flush()
        rows = list(db.scalars(select(Limit).order_by(Limit.thu_tu, Limit.id)))
    return [as_dict(x) for x in rows]


def vnum(x: float) -> str:
    """0.2826 -> "0,2826"; 2110 -> "2.110"; -0.25 -> "−0,25"."""
    s = f"{abs(x):,.6f}".rstrip("0").rstrip(".")
    s = s.replace(",", "_").replace(".", ",").replace("_", ".")
    return ("−" if x < 0 else "") + s


def describe(lim: dict) -> str:
    """Điều kiện đạt bằng lời, ví dụ "> 500 MΩ", "Trị tuyệt đối ≤ 0,2 %"."""
    op = lim["phep_so"]
    unit = f" {lim['don_vi']}" if lim["don_vi"] else ""
    if op in NUMERIC or op == "chenh_le":
        try:
            v = vnum(float(lim["gia_tri"].replace(",", ".")))
        except ValueError:
            v = lim["gia_tri"]
        return f"{OPS[op]} {v}{unit}"
    if op == "bang_chu":
        parts = [x.strip() for x in lim["gia_tri"].replace(";", ",").replace("/", ",").split(",") if x.strip()]
        return "Bằng " + " hoặc ".join(f"\"{x}\"" for x in parts)
    if op == "thang_le":
        return f"Không quá {lim['gia_tri']} tháng"
    return OPS.get(op, op)
