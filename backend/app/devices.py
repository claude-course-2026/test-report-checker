"""Danh mục thiết bị (F12) và chi tiết thiết bị: các lần thử, so sánh giá trị đo qua các lần (F13)."""
from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import DA_AN, DA_XAC_NHAN, Device, Report
from app.rules import norm

# Các mục sửa được ở danh mục. Hãng và số chế tạo là cách nhận ra thiết bị nên chỉ sửa trong biên bản.
EDITABLE = ["loai", "pha", "vi_tri", "nam", "kieu", "dien_ap", "tan_so", "lap_dat"]


class DeviceError(Exception):
    """Lỗi người dùng hiểu được (ví dụ xóa thiết bị còn biên bản)."""


def _tests(d: Device) -> list[Report]:
    """Các lần thử đã xác nhận (không tính biên bản đã ẩn), mới nhất trước."""
    tests = [l.report for l in d.report_links if l.report.status == DA_XAC_NHAN]
    return sorted(tests, key=lambda r: (r.ngay_tu or date.min, r.confirmed_at or datetime.min), reverse=True)


def _counts(r: Report) -> dict:
    w = r.warnings or []
    loi = sum(1 for x in w if x.get("level") == "loi")
    return {"loi": loi, "can_xem": len(w) - loi}


def list_item(d: Device) -> dict:
    tests = _tests(d)
    last = tests[0] if tests else None
    return {
        "id": d.id, "serial": d.serial, "hang": d.hang, "loai": d.loai, "pha": d.pha, "vi_tri": d.vi_tri,
        "nam": d.nam, "kieu": d.kieu, "dien_ap": d.dien_ap, "tan_so": d.tan_so, "lap_dat": d.lap_dat,
        "dac_tinh": d.dac_tinh or [], "tests": len(tests),
        "last_date": last and last.ngay_tu and last.ngay_tu.isoformat(),
        "last_ket_luan": last and last.ket_luan, "last_report_id": last and last.id,
        "last_warnings": _counts(last) if last else {"loi": 0, "can_xem": 0},
    }


def all_devices(db: Session) -> list[dict]:
    """Thiết bị có ít nhất một biên bản đã xác nhận (biên bản đã ẩn không tính)."""
    rows = db.scalars(select(Device).order_by(Device.vi_tri, Device.serial, Device.pha))
    return [x for x in map(list_item, rows) if x["tests"]]


# ---------- So sánh giá trị đo qua các lần thử ----------
def _belongs(m, d: Device, single: bool) -> bool:
    """Giá trị đo thuộc thiết bị này: cùng pha, hoặc biên bản chỉ có một thiết bị, hoặc giá trị không ghi pha."""
    return single or not d.pha or not m.pha or norm(m.pha) == norm(d.pha)


def _item(m) -> tuple[str, str]:
    """Tên phép đo để so giữa các lần: bảng · hạng mục (bỏ nhãn pha) · đại lượng."""
    labels = [x for x in m.hang_muc.split(" · ") if x and norm(x) != norm(m.pha)]
    parts = [m.bang_ten or m.bang_muc, *labels, m.dai_luong]
    text = " · ".join(p for p in parts if p)
    return norm(text) + "|" + norm(m.don_vi), text


def compare(d: Device, tests: list[Report]) -> dict:
    rows: dict[str, dict] = {}
    for i, r in enumerate(tests):
        single = len(r.device_links) <= 1
        for m in r.measurements:
            if not _belongs(m, d, single):
                continue
            key, text = _item(m)
            row = rows.setdefault(key, {"item": text, "unit": m.don_vi, "values": [None] * len(tests)})
            if row["values"][i] is None:
                row["values"][i] = m.text
    keep = [r for r in rows.values() if any(v not in (None, "", "/") for v in r["values"])]
    return {
        "tests": [{"report_id": r.id, "so": r.so, "ngay_tu": r.ngay_tu and r.ngay_tu.isoformat()} for r in tests],
        "rows": keep,
    }


def detail(d: Device) -> dict:
    tests = _tests(d)
    hidden = sum(1 for l in d.report_links if l.report.status == DA_AN)
    return {
        **list_item(d), "hidden_reports": hidden,
        "test_list": [{"report_id": r.id, "so": r.so, "ngay_tu": r.ngay_tu and r.ngay_tu.isoformat(),
                       "ngay_den": r.ngay_den and r.ngay_den.isoformat(), "ket_luan": r.ket_luan,
                       "warnings": _counts(r)} for r in tests],
        "compare": compare(d, tests),
    }


# ---------- Sửa, xóa ----------
def update(d: Device, changes: dict) -> None:
    for k, v in changes.items():
        if k not in EDITABLE:
            raise DeviceError("Hãng và số chế tạo sửa trong biên bản (thẻ Thiết bị), vì ứng dụng nhận ra thiết bị "
                              "theo hai mục này." if k in ("hang", "serial") else "Mục này không sửa được.")
        setattr(d, k, ("" if v is None else str(v)).strip() or None)


def delete(db: Session, d: Device) -> None:
    n = len(d.report_links)
    if n:
        hidden = sum(1 for l in d.report_links if l.report.status == DA_AN)
        extra = f" (có {hidden} biên bản đã ẩn)" if hidden else ""
        raise DeviceError(f"Không xóa được: thiết bị còn {n} biên bản{extra}. "
                          "Thiết bị chỉ xóa được khi không còn biên bản nào gắn vào.")
    db.delete(d)
