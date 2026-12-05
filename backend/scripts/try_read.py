"""Thử cho AI đọc một file PDF và ghi kết quả ra JSON: python backend/scripts/try_read.py <file.pdf> <out.json>"""
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import ai  # noqa: E402

t = time.time()
try:
    data, pages = ai.read_report(Path(sys.argv[1]))
except ai.AIError as e:
    sys.exit(f"Lỗi: {e}")
Path(sys.argv[2]).write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"Đọc xong {pages} trang trong {time.time() - t:.0f} giây, {len(data['bang'])} bảng, {len(data['thiet_bi'])} thiết bị")
