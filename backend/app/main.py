import hashlib
import logging
import uuid
from contextlib import asynccontextmanager

from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse, Response
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app import ai, chat as CH, devices as DV, export as XL, reports as S
from app.devices import DeviceError
from app.limits import OPS, NUMERIC, all_limits, as_dict
from app.database import PDF_DIR, ROOT, SessionLocal, get_db
from app.models import CHO_DUYET, DA_AN, DA_XAC_NHAN, DANG_DOC, Device, Limit, Report

log = logging.getLogger(__name__)
DIST = (ROOT / "frontend" / "dist").resolve()
MSG_DB = ("Cơ sở dữ liệu đang gặp sự cố, chưa lưu được. Các chỗ bạn vừa sửa vẫn còn trên màn hình, "
          "hãy thử lại sau ít phút.")


@asynccontextmanager
async def lifespan(_: FastAPI):
    try:
        with SessionLocal() as db:
            S.mark_interrupted(db)
            all_limits(db)  # lần đầu: tạo bảng giới hạn làm sẵn
            db.commit()
    except SQLAlchemyError:
        log.exception("Không mở được cơ sở dữ liệu lúc khởi động")
    yield


app = FastAPI(lifespan=lifespan)


@app.exception_handler(SQLAlchemyError)
def db_error(_: Request, exc: SQLAlchemyError):
    log.exception("Lỗi cơ sở dữ liệu", exc_info=exc)
    return JSONResponse({"detail": MSG_DB}, status_code=503)


def get_report(db: Session, report_id: int) -> Report:
    r = db.get(Report, report_id)
    if r is None:
        raise HTTPException(404, "Không tìm thấy biên bản. Có thể đã bị xóa.")
    return r


@app.get("/api/health")
def health():
    return {"ok": True}


# ---------- Biên bản ----------
@app.get("/api/reports")
def list_reports(db: Session = Depends(get_db)):
    rows = db.scalars(select(Report).order_by(Report.uploaded_at.desc(), Report.id.desc()))
    return [S.list_item(r) for r in rows]


@app.post("/api/reports")
async def upload(files: list[UploadFile], background: BackgroundTasks, db: Session = Depends(get_db)):
    PDF_DIR.mkdir(parents=True, exist_ok=True)
    created, skipped = [], []
    for f in files:
        data = await f.read()
        name = f.filename or "bien-ban.pdf"
        if not data.startswith(b"%PDF"):
            skipped.append({"file": name, "reason": "File không phải PDF, đã bỏ qua"})
            continue
        stored = f"{uuid.uuid4().hex}.pdf"
        (PDF_DIR / stored).write_bytes(data)
        try:
            pages = ai.page_count(PDF_DIR / stored)
        except ai.AIError as e:
            (PDF_DIR / stored).unlink(missing_ok=True)
            skipped.append({"file": name, "reason": str(e)})
            continue
        r = Report(file_name=name, file_path=stored, sha256=hashlib.sha256(data).hexdigest(), pages=pages,
                   status=DANG_DOC, uploaded_at=S.now(), serials=[])
        db.add(r)
        db.commit()
        created.append(r.id)
        background.add_task(S.process_report, r.id)
    return {"created": created, "skipped": skipped}


@app.get("/api/reports/{report_id}")
def report_detail(report_id: int, db: Session = Depends(get_db)):
    return S.detail(get_report(db, report_id), all_limits(db))


@app.get("/api/reports/{report_id}/pdf")
def report_pdf(report_id: int, db: Session = Depends(get_db)):
    r = get_report(db, report_id)
    path = PDF_DIR / r.file_path
    if not path.is_file():
        raise HTTPException(404, "Không tìm thấy file PDF của biên bản này trên máy chủ.")
    return FileResponse(path, media_type="application/pdf")


class Change(BaseModel):
    path: list[str | int]
    value: str


class Changes(BaseModel):
    changes: list[Change] = []


def _apply(db: Session, r: Report, body: Changes):
    try:
        S.apply_changes(db, r, [c.model_dump() for c in body.changes])
    except S.EditError as e:
        raise HTTPException(400, str(e)) from e


@app.patch("/api/reports/{report_id}")
def edit_report(report_id: int, body: Changes, db: Session = Depends(get_db)):
    r = get_report(db, report_id)
    if r.status not in (CHO_DUYET, DA_XAC_NHAN):
        raise HTTPException(400, "Biên bản này chưa sửa được (đang đọc, đọc lỗi hoặc đã ẩn).")
    _apply(db, r, body)
    db.commit()
    return S.detail(r, all_limits(db))


@app.post("/api/reports/{report_id}/confirm")
def confirm_report(report_id: int, body: Changes | None = None, db: Session = Depends(get_db)):
    r = get_report(db, report_id)
    if r.status != CHO_DUYET:
        raise HTTPException(400, "Chỉ xác nhận được biên bản đang chờ duyệt.")
    if body and body.changes:
        _apply(db, r, body)
    S.confirm(db, r)
    db.commit()
    return S.detail(r, all_limits(db))


@app.post("/api/reports/{report_id}/reread")
def reread_report(report_id: int, background: BackgroundTasks, db: Session = Depends(get_db)):
    r = get_report(db, report_id)
    if r.status in (DA_XAC_NHAN, DA_AN, DANG_DOC):
        raise HTTPException(400, "Chỉ đọc lại được biên bản chưa xác nhận và không đang đọc.")
    S.start_reread(db, r)
    db.commit()
    background.add_task(S.process_report, r.id)
    return S.detail(r, all_limits(db))


@app.post("/api/reports/{report_id}/restore")
def restore_report(report_id: int, db: Session = Depends(get_db)):
    r = get_report(db, report_id)
    if r.status != DA_AN:
        raise HTTPException(400, "Biên bản này không bị ẩn.")
    r.status = DA_XAC_NHAN
    S.refresh_pending(db)
    db.commit()
    return S.detail(r, all_limits(db))


@app.delete("/api/reports/{report_id}")
def delete_report(report_id: int, db: Session = Depends(get_db)):
    r = get_report(db, report_id)
    if r.status == DANG_DOC:
        raise HTTPException(400, "Biên bản đang được đọc, hãy chờ đọc xong rồi xóa.")
    if r.status in (DA_XAC_NHAN, DA_AN):  # đã xác nhận thì chỉ ẩn, khôi phục được
        r.status = DA_AN
        S.refresh_pending(db)
        db.commit()
        return {"hidden": True}
    path = PDF_DIR / r.file_path
    db.delete(r)
    db.flush()
    S.refresh_pending(db)
    db.commit()
    path.unlink(missing_ok=True)
    return {"deleted": True}


class Accept(BaseModel):
    paths: list[list[str | int]]


@app.post("/api/reports/{report_id}/accept")
def accept_values(report_id: int, body: Accept, db: Session = Depends(get_db)):
    """Nút "Đúng rồi" trên cảnh báo AI đọc không chắc."""
    r = get_report(db, report_id)
    if r.status not in (CHO_DUYET, DA_XAC_NHAN):
        raise HTTPException(400, "Biên bản này chưa sửa được (đang đọc, đọc lỗi hoặc đã ẩn).")
    try:
        S.accept(db, r, body.paths)
    except S.EditError as e:
        raise HTTPException(400, str(e)) from e
    db.commit()
    return S.detail(r, all_limits(db))


# ---------- Giới hạn kiểm tra ----------
class LimitIn(BaseModel):
    loai: str = ""
    phep_thu: str
    dai_luong: str = ""
    ap_dung: str = ""
    phep_so: str
    gia_tri: str = ""
    don_vi: str = ""
    nguon: str = ""
    bat: bool = True


class LimitPatch(BaseModel):
    loai: str | None = None
    phep_thu: str | None = None
    dai_luong: str | None = None
    ap_dung: str | None = None
    phep_so: str | None = None
    gia_tri: str | None = None
    don_vi: str | None = None
    nguon: str | None = None
    bat: bool | None = None


def _check_limit(x: Limit) -> None:
    x.phep_thu, x.gia_tri = x.phep_thu.strip(), x.gia_tri.strip().replace(",", ".") if x.phep_so in NUMERIC | {
        "chenh_le", "thang_le"} else x.gia_tri.strip()
    if not x.phep_thu:
        raise HTTPException(400, "Hãy ghi tên phép thử (ví dụ \"Tổn hao điện môi\").")
    if x.phep_so not in OPS:
        raise HTTPException(400, "Hãy chọn cách so.")
    if x.phep_so in NUMERIC | {"chenh_le", "thang_le"}:
        try:
            float(x.gia_tri)
        except ValueError:
            raise HTTPException(400, "Giá trị giới hạn phải là một con số, ví dụ 0,5.") from None
    if x.phep_so == "bang_chu" and not x.gia_tri:
        raise HTTPException(400, "Hãy ghi chữ cần có, ví dụ \"OK, Đúng\".")


@app.get("/api/limits")
def list_limits(db: Session = Depends(get_db)):
    rows = all_limits(db)
    db.commit()
    return {"limits": rows, "ops": OPS}


@app.post("/api/limits")
def add_limit(body: LimitIn, db: Session = Depends(get_db)):
    existing = all_limits(db)
    x = Limit(**body.model_dump(), tam=False, thu_tu=max((r["thu_tu"] for r in existing), default=0) + 1)
    _check_limit(x)
    db.add(x)
    S.refresh_pending(db)
    db.commit()
    return as_dict(x)


@app.patch("/api/limits/{limit_id}")
def edit_limit(limit_id: int, body: LimitPatch, db: Session = Depends(get_db)):
    x = db.get(Limit, limit_id)
    if x is None:
        raise HTTPException(404, "Không tìm thấy dòng giới hạn này.")
    changes = body.model_dump(exclude_none=True)
    for k, v in changes.items():
        setattr(x, k, v)
    if set(changes) - {"bat"}:
        x.tam = False  # người dùng đã xem và sửa mức đề xuất
    _check_limit(x)
    S.refresh_pending(db)
    db.commit()
    return as_dict(x)


# ---------- Thiết bị ----------
def get_device(db: Session, device_id: int) -> Device:
    d = db.get(Device, device_id)
    if d is None:
        raise HTTPException(404, "Không tìm thấy thiết bị. Có thể đã bị xóa.")
    return d


@app.get("/api/devices")
def list_devices(db: Session = Depends(get_db)):
    return DV.all_devices(db)


@app.get("/api/devices/{device_id}")
def device_detail(device_id: int, db: Session = Depends(get_db)):
    return DV.detail(get_device(db, device_id))


@app.patch("/api/devices/{device_id}")
def edit_device(device_id: int, body: dict, db: Session = Depends(get_db)):
    d = get_device(db, device_id)
    try:
        DV.update(d, body)
    except DeviceError as e:
        raise HTTPException(400, str(e)) from e
    db.commit()
    return DV.detail(d)


@app.delete("/api/devices/{device_id}")
def delete_device(device_id: int, db: Session = Depends(get_db)):
    d = get_device(db, device_id)
    try:
        DV.delete(db, d)
    except DeviceError as e:
        raise HTTPException(409, str(e)) from e
    db.commit()
    return {"deleted": True}


# ---------- Chatbot ----------
class ChatMsg(BaseModel):
    role: str
    text: str


class ChatIn(BaseModel):
    messages: list[ChatMsg]


@app.post("/api/chat")
def chat_ask(body: ChatIn, db: Session = Depends(get_db)):
    """Hỏi đáp về biên bản đã xác nhận; câu trả lời kèm biên bản nguồn. Không sửa dữ liệu."""
    history = [m.model_dump() for m in body.messages]
    if not history or history[-1]["role"] != "user" or not history[-1]["text"].strip():
        raise HTTPException(400, "Bạn hãy nhập câu hỏi.")
    try:
        return CH.ask(db, history)
    except ai.AIError as e:
        raise HTTPException(503, str(e)) from e


# ---------- Xuất Excel ----------
class ExportIn(BaseModel):
    ids: list[int]


@app.post("/api/export")
def export_excel(body: ExportIn, db: Session = Depends(get_db)):
    """Xuất đúng các biên bản đang hiện trên danh sách, theo thứ tự đang hiện."""
    found = {r.id: r for r in db.scalars(select(Report).where(Report.id.in_(body.ids)))} if body.ids else {}
    rows = [found[i] for i in dict.fromkeys(body.ids) if i in found]
    data = XL.workbook(rows)
    name = f"bien-ban-{S.now().date().isoformat()}.xlsx"
    return Response(data, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": f'attachment; filename="{name}"'})


# Giữ route này ở cuối file: trả file tĩnh, còn lại trả index.html để tải lại trang con không lỗi
@app.get("/{path:path}", include_in_schema=False)
def frontend(path: str):
    if path == "api" or path.startswith("api/"):
        raise HTTPException(404, "Không tìm thấy")
    file = (DIST / path).resolve()
    if file.is_file() and file.is_relative_to(DIST):
        return FileResponse(file)
    # File của bản giao diện cũ (trang mở từ trước khi cập nhật): báo không có, không trả trang chính
    if path.startswith("assets/"):
        raise HTTPException(404, "Không tìm thấy file giao diện. Tải lại trang để dùng bản mới.")
    if (DIST / "index.html").is_file():
        return FileResponse(DIST / "index.html")
    raise HTTPException(404, "Giao diện chưa được build")
