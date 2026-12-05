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


@pytest.fixture
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    from app.database import SessionLocal
    from app.limits import all_limits
    with SessionLocal() as db:  # như lúc ứng dụng khởi động: có sẵn bảng giới hạn
        all_limits(db)
        db.commit()
    return TestClient(app)


@pytest.fixture(autouse=True)
def no_real_env_file(monkeypatch, tmp_path):
    """Test không đọc khóa thật trong .env của dự án."""
    from app import ai
    monkeypatch.setattr(ai, "ENV_FILE", tmp_path / "khong-co.env")
