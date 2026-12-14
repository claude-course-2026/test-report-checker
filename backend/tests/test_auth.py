"""Đăng nhập (F18), tài khoản (F19), ghi tên người làm (F20): tiêu chí C24–C30."""
import io
import subprocess
import sys
from datetime import timedelta
from pathlib import Path

from fastapi.testclient import TestClient
from openpyxl import load_workbook
from sqlalchemy import select, update

from app import auth as A
from app.database import SessionLocal
from app.main import app
from app.models import EditHistory, LoginSession, Report, User
from tests.helpers import fake_ai, find_path, make_pdf, upload  # noqa: F401

BINH = {"ho_ten": "Trần Thị Bình", "ten_dang_nhap": "binh", "mat_khau": "tam12345"}


def _add_binh(client) -> int:
    r = client.post("/api/accounts", json=BINH)
    assert r.status_code == 200, r.text
    return r.json()["id"]


def _login(name: str, password: str) -> tuple[TestClient, object]:
    c = TestClient(app)
    return c, c.post("/api/auth/login", json={"ten_dang_nhap": name, "mat_khau": password})


def _binh_ready(client) -> TestClient:
    """binh đăng nhập bằng mật khẩu tạm rồi đổi mật khẩu."""
    _add_binh(client)
    c, r = _login("binh", "tam12345")
    assert r.status_code == 200
    assert c.post("/api/auth/password", json={"mat_khau_moi": "binh-moi-123"}).status_code == 200
    return c


# ---------- C24: lần đầu chạy ----------
def test_first_account_then_straight_in(anon):
    s = anon.get("/api/auth/state").json()
    assert s == {"has_users": False, "user": None}
    r = anon.post("/api/auth/setup", json={"ho_ten": " Nguyễn Văn An ", "ten_dang_nhap": "An", "mat_khau": "matkhau123"})
    assert r.status_code == 200
    s = anon.get("/api/auth/state").json()
    assert s["has_users"] is True and s["user"]["ho_ten"] == "Nguyễn Văn An" and s["user"]["ten_dang_nhap"] == "an"
    assert anon.get("/api/reports").status_code == 200


def test_setup_only_when_no_account(client):
    r = TestClient(app).post("/api/auth/setup", json={"ho_ten": "Kẻ lạ", "ten_dang_nhap": "la", "mat_khau": "matkhau123"})
    assert r.status_code == 400 and "đã có tài khoản" in r.json()["detail"]


def test_setup_short_password(anon):
    r = anon.post("/api/auth/setup", json={"ho_ten": "An", "ten_dang_nhap": "an", "mat_khau": "1234567"})
    assert r.status_code == 400 and r.json()["detail"] == "Mật khẩu cần ít nhất 8 ký tự."


# ---------- C25: chưa đăng nhập thì không thấy dữ liệu ----------
def test_everything_needs_login(client, fake_ai):
    rid = upload(client, ("a.pdf", make_pdf(1))).json()["created"][0]
    other = TestClient(app)
    for method, path, body in [("get", "/api/reports", None), ("get", f"/api/reports/{rid}", None),
                               ("get", f"/api/reports/{rid}/pdf", None), ("get", "/api/devices", None),
                               ("get", "/api/limits", None), ("get", "/api/accounts", None),
                               ("post", "/api/export", {"ids": [rid]}), ("post", "/api/chat", {"messages": []})]:
        r = getattr(other, method)(path, **({"json": body} if body is not None else {}))
        assert r.status_code == 401, path
        assert r.json()["detail"] == "Cần đăng nhập để dùng ứng dụng."
    assert other.get("/api/health").status_code == 200
    assert other.get("/api/auth/state").json()["user"] is None


def test_logout(client):
    assert client.post("/api/auth/logout").status_code == 200
    assert client.get("/api/reports").status_code == 401


# ---------- C26: sai mật khẩu, chặn 5 phút ----------
def test_wrong_password_then_blocked_five_minutes(client):
    c = TestClient(app)
    for _ in range(4):
        r = c.post("/api/auth/login", json={"ten_dang_nhap": "an", "mat_khau": "sai-mat-khau"})
        assert r.status_code == 401 and r.json()["detail"] == "Sai tên đăng nhập hoặc mật khẩu."
    r = c.post("/api/auth/login", json={"ten_dang_nhap": "an", "mat_khau": "sai-mat-khau"})
    assert r.status_code == 429 and r.json()["detail"].startswith("Tạm khóa 5 phút")
    _, r = _login("an", "matkhau123")  # đúng mật khẩu vẫn không vào được trong 5 phút
    assert r.status_code == 429
    with SessionLocal() as db:  # hết 5 phút
        db.execute(update(User).where(User.ten_dang_nhap == "an").values(chan_den=A.now() - timedelta(seconds=1)))
        db.commit()
    _, r = _login("AN", "matkhau123")  # tên đăng nhập không phân biệt hoa thường
    assert r.status_code == 200


def test_unknown_user(anon):
    _, r = _login("khongco", "matkhau123")
    assert r.status_code == 401 and r.json()["detail"] == "Sai tên đăng nhập hoặc mật khẩu."


def test_right_password_resets_wrong_count(client):
    for _ in range(4):
        _login("an", "sai-mat-khau")
    assert _login("an", "matkhau123")[1].status_code == 200
    for _ in range(4):
        assert _login("an", "sai-mat-khau")[1].status_code == 401


# ---------- C27: thêm tài khoản, mật khẩu tạm ----------
def test_temp_password_must_be_changed(client):
    _add_binh(client)
    c, r = _login("binh", "tam12345")
    assert r.status_code == 200 and r.json()["user"]["mat_khau_tam"] is True
    r = c.get("/api/reports")
    assert r.status_code == 403 and r.json()["code"] == "temp_password"
    r = c.post("/api/auth/password", json={"mat_khau_moi": "ngan"})
    assert r.status_code == 400 and r.json()["detail"] == "Mật khẩu cần ít nhất 8 ký tự."
    assert c.post("/api/auth/password", json={"mat_khau_moi": "binh-moi-123"}).status_code == 200
    assert c.get("/api/reports").status_code == 200
    assert _login("binh", "tam12345")[1].status_code == 401
    assert _login("binh", "binh-moi-123")[1].status_code == 200


def test_add_account_checks(client):
    _add_binh(client)
    r = client.post("/api/accounts", json={**BINH, "ten_dang_nhap": " BINH "})
    assert r.status_code == 400 and "đã có người dùng" in r.json()["detail"]
    r = client.post("/api/accounts", json={**BINH, "ten_dang_nhap": "binh2", "mat_khau": "1234"})
    assert r.status_code == 400 and r.json()["detail"] == "Mật khẩu cần ít nhất 8 ký tự."
    r = client.post("/api/accounts", json={**BINH, "ho_ten": " ", "ten_dang_nhap": "binh3"})
    assert r.status_code == 400
    names = [a["ten_dang_nhap"] for a in client.get("/api/accounts").json()]
    assert names == ["an", "binh"]


def test_change_own_password_needs_current(client):
    r = client.post("/api/auth/password", json={"mat_khau_cu": "sai-roi-nhe", "mat_khau_moi": "matkhau456"})
    assert r.status_code == 400 and r.json()["detail"] == "Mật khẩu hiện tại không đúng."
    r = client.post("/api/auth/password", json={"mat_khau_cu": "matkhau123", "mat_khau_moi": "matkhau456"})
    assert r.status_code == 200
    assert _login("an", "matkhau456")[1].status_code == 200


def test_reset_password_for_someone_who_forgot(client):
    c = _binh_ready(client)
    bid = next(a["id"] for a in client.get("/api/accounts").json() if a["ten_dang_nhap"] == "binh")
    r = client.post(f"/api/accounts/{bid}/reset", json={"mat_khau": "tam-moi-99"})
    assert r.status_code == 200 and r.json()["mat_khau_tam"] is True
    assert c.get("/api/reports").status_code == 401  # phiên cũ hết dùng được
    assert _login("binh", "binh-moi-123")[1].status_code == 401
    c2, r = _login("binh", "tam-moi-99")
    assert r.status_code == 200 and c2.get("/api/reports").status_code == 403
    me = client.get("/api/auth/state").json()["user"]["id"]
    assert client.post(f"/api/accounts/{me}/reset", json={"mat_khau": "tam-moi-99"}).status_code == 400


# ---------- C28: khóa tài khoản ----------
def test_lock_kicks_out_and_blocks_login(client):
    c = _binh_ready(client)
    bid = next(a["id"] for a in client.get("/api/accounts").json() if a["ten_dang_nhap"] == "binh")
    r = client.post(f"/api/accounts/{bid}/lock", json={"khoa": True})
    assert r.status_code == 200 and r.json()["khoa"] is True
    assert c.get("/api/reports").status_code == 401  # lần bấm tiếp theo bị đưa về trang Đăng nhập
    _, r = _login("binh", "binh-moi-123")
    assert r.status_code == 403 and "đã bị khóa" in r.json()["detail"]
    assert client.post(f"/api/accounts/{bid}/lock", json={"khoa": False}).status_code == 200
    assert _login("binh", "binh-moi-123")[1].status_code == 200


def test_cannot_lock_self(client):
    me = client.get("/api/auth/state").json()["user"]["id"]
    r = client.post(f"/api/accounts/{me}/lock", json={"khoa": True})
    assert r.status_code == 400 and "chính bạn" in r.json()["detail"]
    assert client.post("/api/accounts/999/lock", json={"khoa": True}).status_code == 404


# ---------- C29: ghi tên người làm ----------
def test_names_of_uploader_editor_confirmer(client, fake_ai):
    rid = upload(client, ("bien-ban-03.pdf", make_pdf(4))).json()["created"][0]
    c = _binh_ready(client)
    d = c.get(f"/api/reports/{rid}").json()
    assert d["uploaded_by"] == "Nguyễn Văn An" and d["confirmed_by"] is None
    path = find_path(d, "11.3", ["B", "1S1-1S2"], "Sai số")
    c.patch(f"/api/reports/{rid}", json={"changes": [{"path": path, "value": "-0.25"}]})
    d = c.post(f"/api/reports/{rid}/confirm").json()
    assert d["confirmed_by"] == "Trần Thị Bình"
    assert d["history"][0]["nguoi"] == "Trần Thị Bình" and d["history"][0]["new"] == "-0.25"
    lst = client.get("/api/reports").json()
    assert lst[0]["confirmed_by"] == "Trần Thị Bình" and lst[0]["uploaded_by"] == "Nguyễn Văn An"
    ws = load_workbook(io.BytesIO(client.post("/api/export", json={"ids": [rid]}).content))["Biên bản"]
    head = [x.value for x in ws[1]]
    assert ws.cell(2, head.index("Người xác nhận") + 1).value == "Trần Thị Bình"


def test_reread_records_who(client, fake_ai):
    rid = upload(client, ("a.pdf", make_pdf(4))).json()["created"][0]
    client.post(f"/api/reports/{rid}/reread")
    h = client.get(f"/api/reports/{rid}").json()["history"][0]
    assert h["item"] == "Đọc lại từ đầu" and h["nguoi"] == "Nguyễn Văn An"


def test_old_data_shows_unknown(client, fake_ai):
    rid = upload(client, ("a.pdf", make_pdf(4))).json()["created"][0]
    d = client.get(f"/api/reports/{rid}").json()
    path = find_path(d, "11.3", ["B", "1S1-1S2"], "Sai số")
    client.post(f"/api/reports/{rid}/confirm", json={"changes": [{"path": path, "value": "-0.25"}]})
    with SessionLocal() as db:  # như dữ liệu có từ trước khi có đăng nhập
        db.execute(update(Report).values(uploaded_by_id=None, confirmed_by_id=None))
        db.execute(update(EditHistory).values(user_id=None))
        db.commit()
    d = client.get(f"/api/reports/{rid}").json()
    assert d["uploaded_by"] == "Không rõ" and d["confirmed_by"] == "Không rõ" and d["history"][0]["nguoi"] == "Không rõ"
    ws = load_workbook(io.BytesIO(client.post("/api/export", json={"ids": [rid]}).content))["Biên bản"]
    assert ws.cell(2, [x.value for x in ws[1]].index("Người xác nhận") + 1).value == "Không rõ"


def test_unconfirmed_has_no_confirmer_in_excel(client, fake_ai):
    rid = upload(client, ("a.pdf", make_pdf(4))).json()["created"][0]
    ws = load_workbook(io.BytesIO(client.post("/api/export", json={"ids": [rid]}).content))["Biên bản"]
    assert ws.cell(2, [x.value for x in ws[1]].index("Người xác nhận") + 1).value is None


# ---------- C30: hết hạn sau 7 ngày không dùng; bật lại máy chủ không mất phiên ----------
def test_session_expires_after_seven_days_unused(client):
    with SessionLocal() as db:
        db.execute(update(LoginSession).values(dung_gan_nhat=A.now() - timedelta(days=7, minutes=1)))
        db.commit()
    assert client.get("/api/reports").status_code == 401
    with SessionLocal() as db:
        assert db.scalar(select(LoginSession)) is None


def test_session_within_seven_days_survives_restart(client):
    with SessionLocal() as db:
        db.execute(update(LoginSession).values(dung_gan_nhat=A.now() - timedelta(days=6, hours=23)))
        db.commit()
    again = TestClient(app, cookies={A.COOKIE: client.cookies.get(A.COOKIE)})  # như trình duyệt sau khi máy chủ bật lại
    assert again.get("/api/reports").status_code == 200
    with SessionLocal() as db:  # dùng lại thì tính lại 7 ngày từ lúc này
        assert db.scalar(select(LoginSession)).dung_gan_nhat > A.now() - timedelta(minutes=1)


def test_password_not_stored_plain(client):
    with SessionLocal() as db:
        stored = db.scalar(select(User)).mat_khau
    assert "matkhau123" not in stored and stored.startswith("scrypt$")


# ---------- Lệnh đặt lại mật khẩu trên máy chủ ----------
def test_server_reset_command(client, tmp_path):
    for _ in range(5):
        _login("an", "sai-mat-khau")
    root = Path(__file__).resolve().parents[2]
    out = subprocess.run([sys.executable, str(root / "scripts" / "reset_password.py"), "an", "lenh-dat-lai-1"],
                         capture_output=True, text=True, cwd=root, env=_env())
    assert out.returncode == 0, out.stderr
    assert "an" in out.stdout
    c, r = _login("an", "lenh-dat-lai-1")
    assert r.status_code == 200 and r.json()["user"]["mat_khau_tam"] is True
    bad = subprocess.run([sys.executable, str(root / "scripts" / "reset_password.py"), "khongco", "lenh-dat-lai-1"],
                         capture_output=True, text=True, cwd=root, env=_env())
    assert bad.returncode != 0 and "Không có tài khoản" in bad.stdout + bad.stderr


def _env():
    import os
    return {**os.environ}
