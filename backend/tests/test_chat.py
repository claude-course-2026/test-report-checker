"""Chatbot (F17): chỉ dùng biên bản đã xác nhận, câu trả lời kèm biên bản nguồn, báo lỗi dễ hiểu (C22, C23)."""
import copy
import json

import anthropic
import httpx
import pytest

from app import chat
from app.database import SessionLocal
from app.models import Report
from tests.helpers import CT_ANSWER, FIXTURES, fake_ai, make_pdf, upload  # noqa: F401


def _answer(so: str, ngay: str, serials: list[str] | None = None) -> dict:
    a = copy.deepcopy(CT_ANSWER)
    for f in a["thong_tin"]:
        if f["khoa"] == "so_bien_ban":
            f["gia_tri"] = so
        if f["khoa"] in ("ngay_thu_tu", "ngay_thu_den"):
            f["gia_tri"] = ngay
    for t, s in zip(a["thiet_bi"], serials or []):
        t["so_che_tao"]["gia_tri"] = s
    return a


def _report(client, fake_ai, so, ngay, serials=None, confirm=True, warnings=None) -> int:
    fake_ai.answer = _answer(so, ngay, serials)
    rid = upload(client, (f"{so.split('/')[0]}.pdf", make_pdf(4) + so.encode())).json()["created"][0]
    if confirm:
        client.post(f"/api/reports/{rid}/confirm")
    if warnings is not None:  # dữ liệu thử: biên bản không có cảnh báo
        with SessionLocal() as db:
            db.get(Report, rid).warnings = warnings
            db.commit()
    return rid


@pytest.fixture
def july(client, fake_ai):
    """3 biên bản đã xác nhận thử tháng 7/2024 (1 có cảnh báo), 1 biên bản chờ duyệt tháng 7, 1 biên bản tháng 8."""
    ids = {
        "co_canh_bao": _report(client, fake_ai, "03-07/2024/BCKQ-TPPĐN3", "03/07/2024"),
        "khong_1": _report(client, fake_ai, "05-07/2024/BCKQ-TPPĐN3", "09/07/2024", ["T1", "T2", "T3"], warnings=[]),
        "khong_2": _report(client, fake_ai, "08-07/2024/BCKQ-TPPĐN3", "15/07/2024", ["U1", "U2", "U3"], warnings=[]),
        "cho_duyet": _report(client, fake_ai, "12-07/2024/BCKQ-TPPĐN3", "20/07/2024", ["V1", "V2", "V3"], confirm=False),
        "thang_8": _report(client, fake_ai, "02-08/2024/BCKQ-TPPĐN3", "06/08/2024", ["W1", "W2", "W3"]),
    }
    with SessionLocal() as db:
        assert db.get(Report, ids["cho_duyet"]).status == "cho_duyet" and db.get(Report, ids["cho_duyet"]).warnings
    return ids


def _scripted(monkeypatch, turns: list[dict]):
    """Thay lời gọi Claude bằng các lượt trả lời lưu sẵn; ghi lại tin nhắn gửi đi."""
    sent = []

    def fake(system, messages):
        sent.append(copy.deepcopy(messages))
        return copy.deepcopy(turns[len(sent) - 1])

    monkeypatch.setattr(chat, "call_chat", fake)
    return sent


def test_july_warnings_answer_with_source(client, july, monkeypatch):
    """C22: hỏi 'thiết bị nào có cảnh báo trong tháng 7' thì trả lời đúng thiết bị, kèm biên bản nguồn đã xác nhận."""
    text = (FIXTURES / "chat_thang7.json").read_text(encoding="utf-8")
    text = text.replace("{CO_CANH_BAO}", str(july["co_canh_bao"])).replace("{CHO_DUYET}", str(july["cho_duyet"]))
    sent = _scripted(monkeypatch, json.loads(text))

    r = client.post("/api/chat", json={"messages": [{"role": "user", "text": "thiết bị nào có cảnh báo trong tháng 7"}]})
    assert r.status_code == 200
    body = r.json()
    assert "1901825" in body["text"] and "[[" not in body["text"]
    # Chỉ biên bản đã xác nhận được làm nguồn; biên bản chờ duyệt và id không có bị bỏ
    assert body["sources"] == [{"report_id": july["co_canh_bao"], "so": "03-07/2024/BCKQ-TPPĐN3"}]

    # Kết quả tra cứu gửi cho AI: đúng 1 biên bản tháng 7 có cảnh báo, không có biên bản chờ duyệt
    result = json.loads(sent[1][-1]["content"][0]["content"])
    assert result["tong"] == 1 and result["bien_ban"][0]["id"] == july["co_canh_bao"]
    found = result["bien_ban"][0]
    assert any(t["so_che_tao"] == "1901825" and t["pha"] == "C" for t in found["thiet_bi"])
    assert any(w["muc"] == "Lỗi" and "5S1-5S2" in w["noi_dung"] for w in found["canh_bao"])
    # Lượt AI trước (kể cả phần suy nghĩ) được gửi lại nguyên vẹn
    assert sent[1][1]["role"] == "assistant" and sent[1][1]["content"][0]["type"] == "thinking"


def test_tools_never_show_unconfirmed_reports(client, july):
    with SessionLocal() as db:
        all_july = chat.tim_bien_ban(db, {"thang": 7, "nam": 2024})
        assert {x["id"] for x in all_july["bien_ban"]} == {july["co_canh_bao"], july["khong_1"], july["khong_2"]}
        assert chat.tim_bien_ban(db, {"thang": 7, "co_canh_bao": False})["tong"] == 2
        assert chat.tim_bien_ban(db, {"tu_khoa": "12-07/2024"})["tong"] == 0
        out, err = chat.run_tool(db, "xem_bien_ban", {"id": july["cho_duyet"]})
        assert err and "Không có biên bản đã xác nhận" in out
        values = chat.tim_ket_qua_do(db, {"tu_khoa": "sai số"})
        assert values["tong"] and july["cho_duyet"] not in {v["bien_ban_id"] for v in values["gia_tri"]}
        devices = chat.danh_sach_thiet_bi(db, {"so_che_tao": "V1"})
        assert devices["tong"] == 0


def test_measurements_by_serial_only_that_phase(client, july):
    with SessionLocal() as db:
        out = chat.tim_ket_qua_do(db, {"so_che_tao": "2101036", "tu_khoa": "1S1-1S2 sai số"})
    assert [(v["pha"], v["gia_tri"]) for v in out["gia_tri"]] == [("A", "-0.07")]


def test_view_confirmed_report_has_values_and_warnings(client, july):
    with SessionLocal() as db:
        d = chat.xem_bien_ban(db, {"id": july["co_canh_bao"]})
    assert d["so"] == "03-07/2024/BCKQ-TPPĐN3" and d["ket_luan"] == "Đạt"
    assert any("1S1-1S2" in v and "-0.07 %" in v for v in d["gia_tri_do"])
    assert d["canh_bao"] and d["thong_tin"]["Số biên bản"] == "03-07/2024/BCKQ-TPPĐN3"


def test_source_found_by_report_number_when_ai_forgets_mark(client, july, monkeypatch):
    _scripted(monkeypatch, [
        {"stop_reason": "tool_use", "content": [{"type": "tool_use", "id": "t1", "name": "tim_bien_ban", "input": {"so_che_tao": "T1"}}]},
        {"stop_reason": "end_turn", "content": [{"type": "text", "text": "Thiết bị T1 thử ngày 09/07/2024, biên bản 05-07/2024/BCKQ-TPPĐN3."}]},
    ])
    body = client.post("/api/chat", json={"messages": [{"role": "user", "text": "T1 thử khi nào?"}]}).json()
    assert body["sources"] == [{"report_id": july["khong_1"], "so": "05-07/2024/BCKQ-TPPĐN3"}]


def test_history_is_sent_and_nothing_found_has_no_source(client, july, monkeypatch):
    sent = _scripted(monkeypatch, [{"stop_reason": "end_turn", "content": [
        {"type": "text", "text": "Không có biên bản đã xác nhận nào kết luận Không đạt."}]}])
    history = [{"role": "assistant", "text": "Xin chào"}, {"role": "user", "text": "Biên bản nào Đạt?"},
               {"role": "assistant", "text": "Có 4 biên bản."}, {"role": "user", "text": "Còn Không đạt?"}]
    body = client.post("/api/chat", json={"messages": history}).json()
    assert body == {"text": "Không có biên bản đã xác nhận nào kết luận Không đạt.", "sources": []}
    assert [m["role"] for m in sent[0]] == ["user", "assistant", "user"]  # bỏ lời chào đầu của trợ lý


def test_bad_tool_input_is_reported_to_ai(client, july, monkeypatch):
    sent = _scripted(monkeypatch, [
        {"stop_reason": "tool_use", "content": [{"type": "tool_use", "id": "t1", "name": "tim_bien_ban", "input": {"tu_ngay": "7/2024"}}]},
        {"stop_reason": "end_turn", "content": [{"type": "text", "text": "Bạn ghi rõ ngày giúp tôi."}]},
    ])
    client.post("/api/chat", json={"messages": [{"role": "user", "text": "tháng 7"}]})
    res = sent[1][-1]["content"][0]
    assert res["is_error"] is True and "YYYY-MM-DD" in res["content"]


def test_too_many_lookups_gives_clear_message(client, july, monkeypatch):
    loop = {"stop_reason": "tool_use", "content": [{"type": "tool_use", "id": "t", "name": "danh_sach_thiet_bi", "input": {}}]}
    _scripted(monkeypatch, [loop] * chat.MAX_STEPS)
    r = client.post("/api/chat", json={"messages": [{"role": "user", "text": "tất cả"}]})
    assert r.status_code == 503 and "hỏi cụ thể hơn" in r.json()["detail"]


def test_empty_question_rejected(client):
    r = client.post("/api/chat", json={"messages": [{"role": "user", "text": "  "}]})
    assert r.status_code == 400 and r.json()["detail"] == "Bạn hãy nhập câu hỏi."


def test_no_ai_connection_message_and_app_still_works(client, july, monkeypatch):
    """C23: dịch vụ AI không trả lời thì báo rõ, các trang khác vẫn dùng bình thường."""
    class Down:
        def __init__(self, **_):
            self.messages = self

        def create(self, **_):
            raise anthropic.APIConnectionError(request=httpx.Request("POST", "https://api.anthropic.com/v1/messages"))

    monkeypatch.setattr(anthropic, "Anthropic", Down)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-test")
    r = client.post("/api/chat", json={"messages": [{"role": "user", "text": "thiết bị nào có cảnh báo trong tháng 7"}]})
    assert r.status_code == 503
    assert r.json()["detail"].startswith("Chưa trả lời được vì không kết nối được dịch vụ AI")
    assert client.get("/api/reports").status_code == 200 and client.get("/api/devices").status_code == 200


def test_refusal_and_auth_errors(client, july, monkeypatch):
    _scripted(monkeypatch, [{"stop_reason": "refusal", "content": []}])
    r = client.post("/api/chat", json={"messages": [{"role": "user", "text": "?"}]})
    assert r.status_code == 503 and r.json()["detail"] == chat.MSG_REFUSED
