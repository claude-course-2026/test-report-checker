"""Dữ liệu và hàm dùng chung cho test: PDF giả, câu trả lời AI lưu sẵn."""
import copy
import json
from pathlib import Path

import pymupdf
import pytest

from app import ai

FIXTURES = Path(__file__).parent / "fixtures"
CT_ANSWER = json.loads((FIXTURES / "ct_report.json").read_text(encoding="utf-8"))


def make_pdf(pages: int = 4) -> bytes:
    """PDF A4 nhiều trang để thử tải lên (không cần file mẫu thật)."""
    pdf = pymupdf.open()
    for i in range(pages):
        page = pdf.new_page(width=595, height=842)
        page.insert_text((72, 72), f"Trang {i + 1}")
    data = pdf.tobytes()
    pdf.close()
    return data


def upload(client, *files: tuple[str, bytes]):
    return client.post("/api/reports", files=[("files", (n, d, "application/octet-stream")) for n, d in files])


@pytest.fixture
def fake_ai(monkeypatch):
    """Thay lời gọi Claude bằng câu trả lời lưu sẵn; ghi lại các lần gọi."""
    calls = []

    def fake(content):
        calls.append(content)
        if isinstance(fake.answer, Exception):
            raise fake.answer
        return copy.deepcopy(fake.answer)

    fake.answer = CT_ANSWER
    fake.calls = calls
    monkeypatch.setattr(ai, "call_claude", fake)
    return fake


def find_path(detail: dict, muc: str, row_match: list[str], col_name: str) -> list:
    """Đường dẫn tới một ô trong bảng kết quả, tìm theo mục bảng, nhãn dòng và tên cột."""
    for bi, b in enumerate(detail["doc"]["bang"]):
        if b["muc"] != muc:
            continue
        ci = next(i for i, c in enumerate(b["cot"]) if c["ten"] == col_name)
        for ri, r in enumerate(b["dong"]):
            if all(any(c["gia_tri"] == m for c in r["o"]) for m in row_match):
                return ["bang", bi, "dong", ri, "o", ci]
    raise AssertionError("không tìm thấy ô")
