"""Sao lưu cơ sở dữ liệu SQLite và thư mục PDF vào backups/<thời điểm>/"""
import shutil
import sqlite3
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def database_path():
    url = "sqlite:///./data/app.db"
    env = ROOT / ".env"
    if env.exists():
        for line in env.read_text(encoding="utf-8-sig").splitlines():
            key, sep, value = line.partition("=")
            if sep and key.strip() == "DATABASE_URL" and value.strip():
                url = value.strip().strip("\"'")
    if not url.startswith("sqlite:///"):
        sys.exit("Cơ sở dữ liệu không phải SQLite, script này không sao lưu được.")
    path = Path(url[len("sqlite:///"):])
    return path if path.is_absolute() else ROOT / path


db = database_path()
pdfs = ROOT / "data" / "pdfs"
if not db.exists() and not pdfs.exists():
    print("Chưa có dữ liệu để sao lưu.")
    sys.exit(0)

target = ROOT / "backups" / datetime.now().strftime("%Y%m%d-%H%M%S-%f")
target.mkdir(parents=True)
if db.exists():
    source = sqlite3.connect(db)
    copy = sqlite3.connect(target / db.name)
    source.backup(copy)
    copy.close()
    source.close()
if pdfs.exists():
    shutil.copytree(pdfs, target / "pdfs")
print(f"Đã sao lưu vào: {target}")
