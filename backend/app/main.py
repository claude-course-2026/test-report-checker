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

from app import ai, auth as A, chat as CH, devices as DV, export as XL, reports as S
from app.devices import DeviceError
from app.limits import OPS, NUMERIC, all_limits, as_dict
from app.database import PDF_DIR, ROOT, SessionLocal, get_db
from app.models import CHO_DUYET, DA_AN, DA_XAC_NHAN, DANG_DOC, Device, Limit, Report, User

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


# ---------- Đăng nhập: mọi chức năng dưới /api cần đăng nhập, trừ các địa chỉ dưới đây ----------
OPEN_API = {"/api/health", "/api/auth/state", "/api/auth/login", "/api/auth/setup", "/api/auth/logout"}
MSG_LOGIN = "Cần đăng nhập để dùng ứng dụng."
MSG_TEMP = "Bạn cần đổi mật khẩu tạm trước khi dùng ứng dụng."


@app.middleware("http")
async def require_login(request: Request, call_next):
    path = request.url.path
    if (path == "/api" or path.startswith("/api/")) and path not in OPEN_API:
        try:
            with SessionLocal() as db:
                user = A.session_user(db, request.cookies.get(A.COOKIE))
                if user is None:
                    return JSONResponse({"detail": MSG_LOGIN, "code": "login"}, status_code=401)
                if user.mat_khau_tam and path != "/api/auth/password":
                    return JSONResponse({"detail": MSG_TEMP, "code": "temp_password"}, status_code=403)
                request.state.user_id = user.id
        except SQLAlchemyError as exc:
            return db_error(request, exc)
    return await call_next(request)


def me(request: Request, db: Session = Depends(get_db)) -> User:
    """Người đang đăng nhập (đã được kiểm tra ở bước trên)."""
    user = db.get(User, getattr(request.state, "user_id", 0))
    if user is None:
        raise HTTPException(401, MSG_LOGIN)
    return user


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
async def upload(files: list[UploadFile], background: BackgroundTasks, db: Session = Depends(get_db),
                 user: User = Depends(me)):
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
                   status=DANG_DOC, uploaded_at=S.now(), serials=[], uploaded_by_id=user.id)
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


def _apply(db: Session, r: Report, body: Changes, user: User):
    try:
        S.apply_changes(db, r, [c.model_dump() for c in body.changes], user.id)
    except S.EditError as e:
        raise HTTPException(400, str(e)) from e


@app.patch("/api/reports/{report_id}")
def edit_report(report_id: int, body: Changes, db: Session = Depends(get_db), user: User = Depends(me)):
    r = get_report(db, report_id)
    if r.status not in (CHO_DUYET, DA_XAC_NHAN):
        raise HTTPException(400, "Biên bản này chưa sửa được (đang đọc, đọc lỗi hoặc đã ẩn).")
    _apply(db, r, body, user)
    db.commit()
    return S.detail(r, all_limits(db))


@app.post("/api/reports/{report_id}/confirm")
def confirm_report(report_id: int, body: Changes | None = None, db: Session = Depends(get_db),
                   user: User = Depends(me)):
    r = get_report(db, report_id)
    if r.status != CHO_DUYET:
        raise HTTPException(400, "Chỉ xác nhận được biên bản đang chờ duyệt.")
    if body and body.changes:
        _apply(db, r, body, user)
    S.confirm(db, r, user.id)
    db.commit()
    return S.detail(r, all_limits(db))


@app.post("/api/reports/{report_id}/reread")
def reread_report(report_id: int, background: BackgroundTasks, db: Session = Depends(get_db),
                  user: User = Depends(me)):
    r = get_report(db, report_id)
    if r.status in (DA_XAC_NHAN, DA_AN, DANG_DOC):
        raise HTTPException(400, "Chỉ đọc lại được biên bản chưa xác nhận và không đang đọc.")
    S.start_reread(db, r, user.id)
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


# ---------- Đăng nhập và tài khoản ----------
def _auth_error(e: A.AuthError):
    return HTTPException(e.status, str(e))


def _set_cookie(resp: Response, token: str) -> None:
    resp.set_cookie(A.COOKIE, token, max_age=A.SESSION_DAYS * 24 * 3600, httponly=True, samesite="lax")


class LoginIn(BaseModel):
    ten_dang_nhap: str
    mat_khau: str


class SetupIn(BaseModel):
    ho_ten: str
    ten_dang_nhap: str
    mat_khau: str


class PasswordIn(BaseModel):
    mat_khau_cu: str | None = None
    mat_khau_moi: str


class AccountIn(BaseModel):
    ho_ten: str
    ten_dang_nhap: str
    mat_khau: str


class ResetIn(BaseModel):
    mat_khau: str


class LockIn(BaseModel):
    khoa: bool


@app.get("/api/auth/state")
def auth_state(request: Request, db: Session = Depends(get_db)):
    """Trang đăng nhập hỏi: đã có tài khoản nào chưa, ai đang đăng nhập."""
    user = A.session_user(db, request.cookies.get(A.COOKIE))
    return {"has_users": A.has_users(db), "user": A.user_dict(user) if user else None}


@app.post("/api/auth/setup")
def auth_setup(body: SetupIn, response: Response, db: Session = Depends(get_db)):
    """Tạo tài khoản đầu tiên: chỉ làm được khi chưa có tài khoản nào."""
    if A.has_users(db):
        raise HTTPException(400, "Ứng dụng đã có tài khoản. Hãy đăng nhập.")
    try:
        user = A.create_user(db, body.ho_ten, body.ten_dang_nhap, body.mat_khau, temporary=False)
    except A.AuthError as e:
        raise _auth_error(e) from e
    _set_cookie(response, A.start_session(db, user))
    db.commit()
    return {"user": A.user_dict(user)}


@app.post("/api/auth/login")
def auth_login(body: LoginIn, response: Response, db: Session = Depends(get_db)):
    try:
        user = A.login(db, body.ten_dang_nhap, body.mat_khau)
    except A.AuthError as e:
        raise _auth_error(e) from e
    _set_cookie(response, A.start_session(db, user))
    db.commit()
    return {"user": A.user_dict(user)}


@app.post("/api/auth/logout")
def auth_logout(request: Request, response: Response, db: Session = Depends(get_db)):
    A.end_session(db, request.cookies.get(A.COOKIE))
    db.commit()
    response.delete_cookie(A.COOKIE)
    return {"ok": True}


@app.post("/api/auth/password")
def auth_password(body: PasswordIn, db: Session = Depends(get_db), user: User = Depends(me)):
    try:
        A.change_password(db, user, body.mat_khau_cu, body.mat_khau_moi)
    except A.AuthError as e:
        raise _auth_error(e) from e
    db.commit()
    return {"user": A.user_dict(user)}


def _account(db: Session, account_id: int) -> User:
    u = db.get(User, account_id)
    if u is None:
        raise HTTPException(404, "Không tìm thấy tài khoản.")
    return u


@app.get("/api/accounts")
def list_accounts(db: Session = Depends(get_db)):
    return [A.user_dict(u) for u in db.scalars(select(User).order_by(User.id))]


@app.post("/api/accounts")
def add_account(body: AccountIn, db: Session = Depends(get_db)):
    try:
        user = A.create_user(db, body.ho_ten, body.ten_dang_nhap, body.mat_khau, temporary=True)
    except A.AuthError as e:
        raise _auth_error(e) from e
    db.commit()
    return A.user_dict(user)


@app.post("/api/accounts/{account_id}/reset")
def reset_account(account_id: int, body: ResetIn, db: Session = Depends(get_db), user: User = Depends(me)):
    target = _account(db, account_id)
    try:
        A.reset_password(db, user, target, body.mat_khau)
    except A.AuthError as e:
        raise _auth_error(e) from e
    db.commit()
    return A.user_dict(target)


@app.post("/api/accounts/{account_id}/lock")
def lock_account(account_id: int, body: LockIn, db: Session = Depends(get_db), user: User = Depends(me)):
    target = _account(db, account_id)
    try:
        A.set_locked(db, user, target, body.khoa)
    except A.AuthError as e:
        raise _auth_error(e) from e
    db.commit()
    return A.user_dict(target)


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
