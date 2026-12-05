"""Chuyển trang thành ảnh, quy đổi khung, và lời báo khi dịch vụ AI lỗi (F2, F15)."""
import json
import math
from types import SimpleNamespace

import anthropic
import httpx2
import pymupdf
import pytest

from app import ai, doc as D
from tests.helpers import make_pdf


def _tokens(w, h):
    return math.ceil(w / 28) * math.ceil(h / 28)


def test_page_images_fit_model_limits(tmp_path):
    p = tmp_path / "a.pdf"
    p.write_bytes(make_pdf(2))
    imgs = ai.render_pages(p, "claude-sonnet-5-5")
    assert len(imgs) == 2
    for png, w, h in imgs:
        assert png.startswith(b"\x89PNG")
        assert max(w, h) <= 2576 and _tokens(w, h) <= 4784
        assert h > w  # trang dọc A4
        assert _tokens(w, h) > 4500  # dùng gần hết độ phân giải cho phép, chữ nhỏ vẫn đọc được


def test_older_models_get_smaller_images(tmp_path):
    p = tmp_path / "a.pdf"
    p.write_bytes(make_pdf(1))
    _, w, h = ai.render_pages(p, "claude-haiku-4-5")[0]
    assert max(w, h) <= 1568 and _tokens(w, h) <= 1568


def test_password_pdf_is_reported(tmp_path):
    pdf = pymupdf.open()
    pdf.new_page()
    p = tmp_path / "khoa.pdf"
    pdf.save(p, encryption=pymupdf.PDF_ENCRYPT_AES_256, owner_pw="a", user_pw="b")
    with pytest.raises(ai.AIError, match="mật khẩu"):
        ai.render_pages(p, "claude-sonnet-5-5")


def test_normalize_converts_pixels_to_fractions():
    raw = {"thong_tin": [{"khoa": "so_bien_ban", "gia_tri": "01", "trang": 2, "khung": [100, 200, 300, 260], "chac": True}],
           "thiet_bi": [], "dac_tinh_khac": [], "cuon_day": [], "thiet_bi_thu": [], "kiem_tra_ngoai": [], "bang": []}
    out = D.normalize(raw, {2: (1000, 2000)})
    assert out["fields"]["so_bien_ban"]["khung"] == [0.1, 0.1, 0.3, 0.13]


def test_bad_box_becomes_none():
    assert D._frac_box([10, 10, 10, 50], (100, 100)) is None
    assert D._frac_box([], (100, 100)) is None
    assert D._frac_box([50, 50, 999, 999], (100, 100)) == [0.5, 0.5, 1.0, 1.0]  # cắt vào trong trang


# ---------- Lời báo khi gọi dịch vụ AI lỗi ----------
REQ = httpx2.Request("POST", "https://api.anthropic.com/v1/messages")


def _status_error(cls, code, message="lỗi"):
    return cls(message, response=httpx2.Response(code, request=REQ), body=None)


class FakeStream:
    def __init__(self, result):
        self.result = result

    def __enter__(self):
        if isinstance(self.result, Exception):
            raise self.result
        return self

    def __exit__(self, *a):
        return False

    def get_final_message(self):
        return self.result


def _fake_client(monkeypatch, result, seen=None):
    def stream(**kw):
        if seen is not None:
            seen.update(kw)
        return FakeStream(result)
    client = SimpleNamespace(messages=SimpleNamespace(stream=stream), beta=SimpleNamespace(messages=SimpleNamespace(stream=stream)))
    monkeypatch.setattr(anthropic, "Anthropic", lambda **kw: client)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test")


@pytest.mark.parametrize("error, message", [
    (anthropic.APIConnectionError(request=REQ), ai.MSG_NO_NETWORK),
    (anthropic.APITimeoutError(request=REQ), ai.MSG_NO_NETWORK),
    (_status_error(anthropic.AuthenticationError, 401), ai.MSG_DENIED),
    (_status_error(anthropic.BadRequestError, 400, "Your credit balance is too low"), ai.MSG_DENIED),
    (_status_error(anthropic.RateLimitError, 429), ai.MSG_BUSY),
    (_status_error(anthropic.InternalServerError, 500), ai.MSG_BUSY),
    (_status_error(anthropic.NotFoundError, 404, "model: claude-x"), ai.MSG_BAD_MODEL),
    (TypeError("Could not resolve authentication method."), ai.MSG_NO_KEY),
])
def test_api_errors_become_clear_messages(monkeypatch, error, message):
    _fake_client(monkeypatch, error)
    with pytest.raises(ai.AIError) as e:
        ai.call_claude([{"type": "text", "text": "x"}])
    assert str(e.value) == message


def _message(text, stop="end_turn"):
    return SimpleNamespace(stop_reason=stop, content=[SimpleNamespace(type="text", text=text)])


def test_refusal_and_truncation_are_reported(monkeypatch):
    _fake_client(monkeypatch, _message("", "refusal"))
    with pytest.raises(ai.AIError, match="từ chối"):
        ai.call_claude([])
    _fake_client(monkeypatch, _message("{", "max_tokens"))
    with pytest.raises(ai.AIError, match="quá dài"):
        ai.call_claude([])


def test_request_uses_model_from_env_and_schema(monkeypatch):
    seen = {}
    _fake_client(monkeypatch, _message(json.dumps({"ok": 1})), seen)
    monkeypatch.setenv("ANTHROPIC_MODEL", "claude-sonnet-5-5")
    assert ai.call_claude([{"type": "text", "text": "x"}])["bang"] == []
    assert seen["model"] == "claude-sonnet-5-5"
    assert "format" not in seen["output_config"]  # khuôn quá lớn để dịch vụ ép, nên mô tả trong hướng dẫn
    assert json.dumps(D.AI_SCHEMA, ensure_ascii=False) in seen["system"]
    assert seen["fallbacks"] == "default"


def test_new_key_in_env_file_is_used_without_restart(monkeypatch, tmp_path):
    env = tmp_path / ".env"
    env.write_text("ANTHROPIC_API_KEY=khoa-moi\nANTHROPIC_MODEL=claude-sonnet-5-5\n", encoding="utf-8")
    monkeypatch.setattr(ai, "ENV_FILE", env)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "khoa-cu")
    _fake_client(monkeypatch, _message(json.dumps({"ok": 1})))
    monkeypatch.setenv("ANTHROPIC_API_KEY", "khoa-cu")
    ai.call_claude([])
    import os
    assert os.environ["ANTHROPIC_API_KEY"] == "khoa-moi"


def test_answer_in_code_fence_is_read(monkeypatch):
    from tests.helpers import CT_ANSWER
    text = "Kết quả:\n```json\n" + json.dumps(CT_ANSWER, ensure_ascii=False) + "\n```"
    _fake_client(monkeypatch, _message(text))
    assert ai.call_claude([]) == CT_ANSWER  # câu trả lời đúng khuôn giữ nguyên


def test_answer_is_fitted_to_layout():
    out = ai.parse_answer(json.dumps({
        "thong_tin": [{"khoa": "so_bien_ban", "gia_tri": 12, "trang": "2", "khung": [1.6, "x", 3, 4]}],
        "bang": [{"muc": "11.2", "cot": [{"ten": "Pha A", "loai": "so"}], "dong": [{"o": [{"gia_tri": None}]}]}],
        "thua": "bỏ",
    }))
    f = out["thong_tin"][0]
    assert f == {"khoa": "so_bien_ban", "gia_tri": "12", "trang": 2, "khung": [2, 3, 4], "chac": True}
    assert out["thiet_bi"] == [] and "thua" not in out
    b = out["bang"][0]
    assert b["cot"][0]["loai"] == "gia_tri" and b["dong"][0]["o"][0]["gia_tri"] == "" and b["dong"][0]["pha"] == ""


def test_unreadable_answer_gives_clear_message():
    with pytest.raises(ai.AIError, match="Đọc lại"):
        ai.parse_answer("Xin lỗi, tôi không đọc được.")
    with pytest.raises(ai.AIError, match="Đọc lại"):
        ai.parse_answer('{"thong_tin": [')
