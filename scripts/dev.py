"""Chạy backend và giao diện khi phát triển: python scripts/dev.py"""
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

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


procs = []
try:
    procs.append(start([python, "-m", "uvicorn", "app.main:app", "--app-dir", "backend",
                        "--reload", "--port", "8000"], ROOT))
    procs.append(start([npm, "run", "dev"], ROOT / "frontend"))
    while all(p.poll() is None for p in procs):
        time.sleep(1)
except KeyboardInterrupt:
    pass
finally:
    for p in procs:
        stop(p)
