"""Nghiệp vụ biên bản: đọc nền bằng AI, sửa kèm lịch sử, xác nhận, đồng bộ thiết bị và kết quả đo."""
import copy
import logging
import threading
from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app import ai, doc as D, rules
from app.auth import name_of
from app.database import PDF_DIR, SessionLocal
from app.limits import all_limits
from app.models import (CHO_DUYET, DA_AN, DA_XAC_NHAN, DANG_DOC, DOC_LOI, Device, EditHistory, Measurement, Report,
                        ReportDevice)

log = logging.getLogger(__name__)
_slots = threading.Semaphore(2)  # tối đa 2 biên bản đọc cùng lúc, tránh quá tải dịch vụ AI


def now() -> datetime:
    return datetime.now().replace(microsecond=0)


def apply_summary(report: Report) -> None:
    for k, v in D.summary_columns(report.doc).items():
        setattr(report, k, v)


# ---------- Đọc bằng AI (chạy nền) ----------
def process_report(report_id: int) -> None:
    with _slots, SessionLocal() as db:
        report = db.get(Report, report_id)
        if report is None or report.status != DANG_DOC:
            return
        try:
            data, pages = ai.read_report(PDF_DIR / report.file_path)
        except ai.AIError as e:
            report.status, report.error = DOC_LOI, str(e)
        except Exception:  # lỗi bất ngờ: vẫn báo được cho người dùng
            log.exception("Đọc biên bản %s lỗi", report_id)
            report.status = DOC_LOI
            report.error = "Có lỗi bất ngờ khi đọc biên bản. Bấm Đọc lại; nếu vẫn lỗi, báo người quản trị máy chủ."
        else:
            report.doc, report.ai_doc, report.pages = data, copy.deepcopy(data), pages
            report.status, report.error = CHO_DUYET, None
            apply_summary(report)
            refresh_warnings(db, report)
            refresh_pending(db, exclude=report.id)  # biên bản cũ cũng thấy cảnh báo trùng
        db.commit()


def mark_interrupted(db: Session) -> None:
    """Máy chủ khởi động lại giữa lúc đọc: chuyển sang Đọc lỗi để người dùng bấm Đọc lại."""
    for r in db.scalars(select(Report).where(Report.status == DANG_DOC)):
        r.status = DOC_LOI
        r.error = "Việc đọc bị gián đoạn do máy chủ khởi động lại. Bấm Đọc lại."
    db.commit()


def start_reread(db: Session, report: Report, user_id: int | None = None) -> None:
    if report.doc is not None:
        db.add(EditHistory(report_id=report.id, at=now(), path=None, item="Đọc lại từ đầu",
                           old="Các chỗ sửa tay trước đó", new="Kết quả AI đọc mới", after_confirm=False,
                           user_id=user_id))
    report.status, report.error = DANG_DOC, None
    report.doc = report.ai_doc = None
    report.warnings = []


# ---------- Sửa ô ----------
class EditError(Exception):
    pass


def apply_changes(db: Session, report: Report, changes: list[dict], user_id: int | None = None) -> None:
    if report.doc is None:
        raise EditError("Biên bản chưa có dữ liệu để sửa.")
    data = copy.deepcopy(report.doc)
    after = report.status == DA_XAC_NHAN
    edited_paths = {tuple(h.path) for h in report.history if h.path}
    for ch in changes:
        path, value = ch["path"], str(ch["value"]).strip()
        try:
            old = D.value_at(data, path) or ""
            if old == value:
                continue
            D.set_path(data, path, value)
        except (KeyError, IndexError, TypeError) as e:
            raise EditError("Ô cần sửa không tồn tại. Hãy tải lại trang.") from e
        shown_old = old
        if tuple(path) not in edited_paths and D.value_at(report.ai_doc, path) == old:
            shown_old = f"AI đọc: {old}"
        db.add(EditHistory(report_id=report.id, at=now(), path=path, item=D.label_for(data, path),
                           old=shown_old, new=value, after_confirm=after, user_id=user_id))
        edited_paths.add(tuple(path))
    report.doc = data
    apply_summary(report)
    if after:
        sync_official(db, report)
    refresh_warnings(db, report)
    if any(ch["path"] and ch["path"][0] in ("fields", "thiet_bi") for ch in changes):
        refresh_pending(db, exclude=report.id)


def accept(db: Session, report: Report, paths: list[list]) -> None:
    """Nút "Đúng rồi": người dùng xem rồi, giá trị AI đọc là đúng."""
    if report.doc is None:
        raise EditError("Biên bản chưa có dữ liệu.")
    data = copy.deepcopy(report.doc)
    for path in paths:
        try:
            node = D.get_path(data, path)
        except (KeyError, IndexError, TypeError) as e:
            raise EditError("Ô cần đánh dấu không tồn tại. Hãy tải lại trang.") from e
        if isinstance(node, dict) and "chac" in node:
            node["chac"] = True
    report.doc = data
    refresh_warnings(db, report)


# ---------- Cảnh báo ----------
def _previous(db: Session, report: Report, hang: str, serial: str) -> dict | None:
    """Lần thử gần nhất trước biên bản này (đã xác nhận) của cùng thiết bị."""
    q = select(Device).where(Device.serial == serial)
    if hang:
        q = q.where(Device.hang == hang)
    best = None
    for dev in db.scalars(q):
        for link in dev.report_links:
            r = link.report
            if r.id == report.id or r.status != DA_XAC_NHAN or not r.doc:
                continue
            if report.ngay_tu and (not r.ngay_tu or r.ngay_tu >= report.ngay_tu):
                continue
            key = (r.ngay_tu or date.min, r.confirmed_at or datetime.min)
            if best is None or key > best[0]:
                best = (key, r)
    if best is None:
        return None
    r = best[1]
    return {"id": r.id, "so": r.so, "ngay_tu": r.ngay_tu, "doc": r.doc}


def context(db: Session, report: Report) -> rules.Context:
    others = [{"id": o.id, "so": o.so, "serials": o.serials or [], "ngay_tu": o.ngay_tu, "uploaded_at": o.uploaded_at,
               "file_name": o.file_name}
              for o in db.scalars(select(Report).where(Report.id != report.id,
                                                       Report.status.notin_([DA_AN, DANG_DOC])))]
    cache: dict = {}

    def previous(hang: str, serial: str):
        if (hang, serial) not in cache:
            cache[(hang, serial)] = _previous(db, report, hang, serial)
        return cache[(hang, serial)]
    return rules.Context(limits=all_limits(db), others=others, previous=previous)


def refresh_warnings(db: Session, report: Report) -> None:
    db.flush()
    report.warnings = rules.check(report.doc, context(db, report)) if report.doc else []


def refresh_pending(db: Session, exclude: int | None = None) -> None:
    """Tính lại cảnh báo của các biên bản chờ duyệt (khi đổi giới hạn, có biên bản mới, xóa...)."""
    for r in db.scalars(select(Report).where(Report.status == CHO_DUYET)):
        if r.id != exclude:
            refresh_warnings(db, r)


# ---------- Lưu chính thức ----------
def sync_official(db: Session, report: Report) -> None:
    """Tạo lại kết quả đo và liên kết thiết bị theo dữ liệu hiện tại."""
    report.measurements.clear()
    for m in D.measurements(report.doc):
        m.pop("chac")
        report.measurements.append(Measurement(**m))
    before = [l.device for l in report.device_links]
    report.device_links.clear()
    db.flush()
    seen = set()
    for d in D.devices(report.doc):
        key = (d["hang"], d["serial"])
        if key in seen:
            continue
        seen.add(key)
        dev = db.scalar(select(Device).where(Device.hang == d["hang"], Device.serial == d["serial"]))
        if dev is None:
            dev = Device(**d)
            db.add(dev)
        else:  # bổ sung thông tin còn trống, không ghi đè thông tin đã có
            for k, v in d.items():
                if v and not getattr(dev, k):
                    setattr(dev, k, v)
        db.flush()
        report.device_links.append(ReportDevice(report_id=report.id, device_id=dev.id))
    db.flush()
    for dev in before:  # thiết bị cũ không còn biên bản nào (ví dụ đã sửa số chế tạo) thì bỏ khỏi danh mục
        db.refresh(dev)
        if not dev.report_links:
            db.delete(dev)


def confirm(db: Session, report: Report, user_id: int | None = None) -> None:
    """Lưu chính thức; cảnh báo còn lại lưu cùng biên bản."""
    report.status, report.confirmed_at, report.confirmed_by_id = DA_XAC_NHAN, now(), user_id
    sync_official(db, report)
    refresh_warnings(db, report)
    refresh_pending(db)  # lần thử này thành "lần thử trước" của các biên bản khác


# ---------- Dữ liệu trả cho giao diện ----------
def list_item(r: Report) -> dict:
    return {
        "id": r.id, "file_name": r.file_name, "so": r.so, "loai": r.loai, "vi_tri": r.vi_tri, "hang": r.hang,
        "serials": r.serials or [], "ngay_tu": r.ngay_tu and r.ngay_tu.isoformat(),
        "ngay_den": r.ngay_den and r.ngay_den.isoformat(), "ket_luan": r.ket_luan, "status": r.status,
        "error": r.error, "pages": r.pages, "uploaded_at": r.uploaded_at.isoformat(),
        "confirmed_at": r.confirmed_at and r.confirmed_at.isoformat(),
        "uploaded_by": name_of(r.uploaded_by), "confirmed_by": name_of(r.confirmed_by) if r.confirmed_at else None,
        "warnings": r.warnings or [],
    }


def detail(r: Report, limits: list[dict] | None = None) -> dict:
    return {
        **list_item(r), "doc": r.doc, "table_notes": rules.table_notes(r.doc, limits or []),
        "field_labels": D.FIELD_LABELS, "info_fields": D.INFO_FIELDS, "device_fields": D.DEVICE_FIELDS,
        "history": [{"at": h.at.isoformat(), "item": h.item, "old": h.old, "new": h.new,
                     "after_confirm": h.after_confirm, "nguoi": name_of(h.user)} for h in r.history],
    }
