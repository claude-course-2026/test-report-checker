"""Chạy ứng dụng: python scripts/dev.py

Máy khác trong mạng mở bằng địa chỉ http://<địa chỉ máy này>:8000 (in ra khi chạy).
Cổng 5173 là bản giao diện tự cập nhật khi sửa mã, chỉ dùng trên máy này."""
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

sys.stdout.reconfigure(line_buffering=True)  # in ngay từng dòng
ROOT = Path(__file__).resolve().parent.parent
venv = ROOT / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
python = str(venv) if venv.exists() else sys.executable
npm = shutil.which("npm")
if not npm:
    sys.exit("Chưa cài Node.js (không tìm thấy npm).")


def stop(proc):
    if os.name == "nt":  # tắt cả tiến trình con
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(proc.pid)], capture_output=True)
    else:
        try:
            os.killpg(proc.pid, 15)
        except ProcessLookupError:
            pass


def start(cmd, cwd):
    return subprocess.Popen(cmd, cwd=cwd, start_new_session=os.name != "nt")


# Máy khác trong mạng dùng bản giao diện đã build (cổng 8000): build nếu chưa có
if not (ROOT / "frontend" / "dist" / "index.html").exists():
    print("Đang chuẩn bị giao diện lần đầu...")
    subprocess.run([npm, "run", "build"], cwd=ROOT / "frontend", check=True)

print("Mở ứng dụng trên máy này: http://localhost:8000")
print("Máy khác trong cùng mạng mở một trong các địa chỉ:")
subprocess.run([python, str(ROOT / "scripts" / "lan_ip.py")])

procs = []
try:
    procs.append(start([python, "-m", "uvicorn", "app.main:app", "--app-dir", "backend",
                        "--reload", "--reload-dir", "backend", "--host", "0.0.0.0", "--port", "8000"], ROOT))
    procs.append(start([npm, "run", "dev"], ROOT / "frontend"))
    while all(p.poll() is None for p in procs):
        time.sleep(1)
except KeyboardInterrupt:
    pass
finally:
    for p in procs:
        stop(p)
