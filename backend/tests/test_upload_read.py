"""Tải lên (F1), AI đọc (F2), báo lỗi khi AI lỗi (F15), đọc lại (F10)."""
from app import ai
from tests.helpers import CT_ANSWER, fake_ai, make_pdf, upload  # noqa: F401


def test_upload_reads_report(client, fake_ai):
    res = upload(client, ("bien-ban-03.pdf", make_pdf(4))).json()
    assert len(res["created"]) == 1 and res["skipped"] == []
    rid = res["created"][0]

    d = client.get(f"/api/reports/{rid}").json()
    assert d["status"] == "cho_duyet"
    assert d["so"] == "03-07/2024/BCKQ-TPPĐN3"
    assert d["loai"] == "Máy biến dòng điện đo lường"
    assert d["ngay_tu"] == "2024-07-03" and d["ngay_den"] == "2024-07-07"
    assert d["ket_luan"] == "Đạt"
    assert d["serials"] == ["2101036", "2101037", "1901825"]
    assert d["pages"] == 4
    assert [b["muc"] for b in d["doc"]["bang"]] == ["11.2", "11.3", "11.4", "11.6"]
    assert len(d["doc"]["bang"][1]["dong"]) == 15


def test_ai_gets_all_pages_with_page_labels(client, fake_ai):
    upload(client, ("a.pdf", make_pdf(4)))
    content = fake_ai.calls[0]
    assert sum(1 for b in content if b["type"] == "image") == 4
    assert content[0]["text"].startswith("Trang 1/4")


def test_long_report_is_read_in_page_groups(client, fake_ai):
    upload(client, ("dai.pdf", make_pdf(8)))
    assert len(fake_ai.calls) == 2  # 6 trang + 2 trang
    assert fake_ai.calls[1][0]["text"].startswith("Trang 7/8")


def test_boxes_are_stored_as_page_fractions(client, fake_ai):
    rid = upload(client, ("a.pdf", make_pdf(4))).json()["created"][0]
    cell = client.get(f"/api/reports/{rid}").json()["doc"]["bang"][0]["dong"][1]["o"][2]
    assert cell["trang"] == 2
    assert all(0 <= x <= 1 for x in cell["khung"])
    assert cell["khung"][0] < cell["khung"][2] and cell["khung"][1] < cell["khung"][3]


def test_non_pdf_is_skipped(client, fake_ai):
    res = upload(client, ("bien-ban.docx", b"PK\x03\x04 not a pdf")).json()
    assert res["created"] == []
    assert res["skipped"] == [{"file": "bien-ban.docx", "reason": "File không phải PDF, đã bỏ qua"}]
    assert client.get("/api/reports").json() == []


def test_broken_pdf_is_skipped(client, fake_ai):
    res = upload(client, ("hong.pdf", b"%PDF-1.4 rac")).json()
    assert res["created"] == [] and "hỏng" in res["skipped"][0]["reason"]


def test_upload_many_files_at_once(client, fake_ai):
    res = upload(client, ("a.pdf", make_pdf(1)), ("b.pdf", make_pdf(2)), ("c.txt", b"hello")).json()
    assert len(res["created"]) == 2 and len(res["skipped"]) == 1
    names = {r["file_name"] for r in client.get("/api/reports").json()}
    assert names == {"a.pdf", "b.pdf"}


def test_ai_offline_gives_clear_error_then_reread_works(client, fake_ai):
    fake_ai.answer = ai.AIError(ai.MSG_NO_NETWORK)
    rid = upload(client, ("a.pdf", make_pdf(4))).json()["created"][0]
    d = client.get(f"/api/reports/{rid}").json()
    assert d["status"] == "doc_loi"
    assert d["error"] == ai.MSG_NO_NETWORK
    assert client.get(f"/api/reports/{rid}/pdf").status_code == 200  # file vẫn còn trên máy chủ

    fake_ai.answer = CT_ANSWER
    d = client.post(f"/api/reports/{rid}/reread").json()
    assert client.get(f"/api/reports/{rid}").json()["status"] == "cho_duyet"
    assert d["id"] == rid


def test_unexpected_error_still_reported(client, fake_ai):
    fake_ai.answer = ValueError("bất ngờ")
    rid = upload(client, ("a.pdf", make_pdf(1))).json()["created"][0]
    d = client.get(f"/api/reports/{rid}").json()
    assert d["status"] == "doc_loi" and "Đọc lại" in d["error"]


def test_pdf_file_is_served(client, fake_ai):
    data = make_pdf(2)
    rid = upload(client, ("a.pdf", data)).json()["created"][0]
    res = client.get(f"/api/reports/{rid}/pdf")
    assert res.status_code == 200 and res.content == data


def test_missing_report_is_404_in_vietnamese(client):
    res = client.get("/api/reports/999")
    assert res.status_code == 404 and "Không tìm thấy" in res.json()["detail"]
