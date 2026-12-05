import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / ".env", encoding="utf-8-sig")

url = os.getenv("DATABASE_URL") or "sqlite:///./data/app.db"
if url.startswith("sqlite:///./"):
    url = "sqlite:///" + (ROOT / url.removeprefix("sqlite:///./")).as_posix()
    (ROOT / "data").mkdir(exist_ok=True)

engine = create_engine(url, connect_args={"check_same_thread": False} if url.startswith("sqlite") else {})
SessionLocal = sessionmaker(bind=engine)

# Thư mục lưu file PDF đã tải lên (test đặt PDF_DIR sang thư mục tạm)
PDF_DIR = Path(os.getenv("PDF_DIR") or ROOT / "data" / "pdfs")


class Base(DeclarativeBase):
    pass


def get_db():
    with SessionLocal() as session:
        yield session
