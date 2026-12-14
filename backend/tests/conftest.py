import os
import tempfile
from pathlib import Path

_tmp = Path(tempfile.mkdtemp())
os.environ["DATABASE_URL"] = "sqlite:///" + (_tmp / "test.db").as_posix()
os.environ["PDF_DIR"] = str(_tmp / "pdfs")

import pytest
from fastapi.testclient import TestClient

from app import models  # noqa: F401
from app.database import Base, engine
from app.main import app


# Tài khoản dùng chung cho test: client mặc định đã đăng nhập bằng tài khoản này
TEST_USER = {"ho_ten": "Nguyễn Văn An", "ten_dang_nhap": "an", "mat_khau": "matkhau123"}


def _fresh_db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    from app.database import SessionLocal
    from app.limits import all_limits
    with SessionLocal() as db:  # như lúc ứng dụng khởi động: có sẵn bảng giới hạn
        all_limits(db)
        db.commit()


@pytest.fixture
def anon():
    """Ứng dụng mới, chưa có tài khoản nào, chưa đăng nhập."""
    _fresh_db()
    return TestClient(app)


@pytest.fixture
def client(anon):
    """Đã đăng nhập bằng tài khoản "an"."""
    r = anon.post("/api/auth/setup", json=TEST_USER)
    assert r.status_code == 200, r.text
    return anon


@pytest.fixture(autouse=True)
def no_real_env_file(monkeypatch, tmp_path):
    """Test không đọc khóa thật trong .env của dự án."""
    from app import ai
    monkeypatch.setattr(ai, "ENV_FILE", tmp_path / "khong-co.env")
