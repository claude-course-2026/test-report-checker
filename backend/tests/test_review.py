"""Sửa ô, lịch sử (F3, F7), xác nhận và thiết bị (F6), xóa/ẩn/khôi phục (F8), đọc lại (F10), lỗi CSDL (F15)."""
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import Measurement
from tests.helpers import fake_ai, find_path, make_pdf, upload  # noqa: F401


def _new(client) -> dict:
    rid = upload(client, ("bien-ban-03.pdf", make_pdf(4))).json()["created"][0]
    return client.get(f"/api/reports/{rid}").json()


def _edit(client, rid, path, value):
    return client.patch(f"/api/reports/{rid}", json={"changes": [{"path": path, "value": value}]})


def test_edit_cell_records_history_with_ai_value(client, fake_ai):
    d = _new(client)
    path = find_path(d, "11.3", ["B", "1S1-1S2"], "Sai số")
    d = _edit(client, d["id"], path, "-0.25").json()
    assert d["doc"]["bang"][1]["dong"][5]["o"][3]["gia_tri"] == "-0.25"
    h = d["history"][0]
    assert h["item"] == "Bảng 11.3 · B · 1S1-1S2 · Sai số"
    assert h["old"] == "AI đọc: -0.03" and h["new"] == "-0.25" and h["after_confirm"] is False

    d = _edit(client, d["id"], path, "-0.04").json()
    assert d["history"][0]["old"] == "-0.25"  # lần sửa thứ hai không còn ghi "AI đọc"
    assert len(d["history"]) == 2


def test_same_value_is_not_recorded(client, fake_ai):
    d = _new(client)
    d = _edit(client, d["id"], ["fields", "vi_tri"], "TI271").json()
    assert d["history"] == []


def test_editing_info_updates_list_columns(client, fake_ai):
    d = _new(client)
    _edit(client, d["id"], ["fields", "ngay_thu_tu"], "05/07/2024")
    _edit(client, d["id"], ["fields", "so_bien_ban"], "04-07/2024/BCKQ")
    item = client.get("/api/reports").json()[0]
    assert item["ngay_tu"] == "2024-07-05" and item["so"] == "04-07/2024/BCKQ"


def test_missing_field_can_be_filled(client, fake_ai):
    d = _new(client)
    d = _edit(client, d["id"], ["fields", "nguoi_ky"], "").json()
    d = _edit(client, d["id"], ["fields", "nguoi_ky"], "Nguyễn Văn A").json()
    assert d["doc"]["fields"]["nguoi_ky"]["gia_tri"] == "Nguyễn Văn A"


def test_bad_path_is_rejected(client, fake_ai):
    d = _new(client)
    res = _edit(client, d["id"], ["bang", 99, "dong", 0, "o", 0], "x")
    assert res.status_code == 400 and "tải lại" in res.json()["detail"]


def test_confirm_adds_devices_and_measurements(client, fake_ai):
    d = _new(client)
    path = find_path(d, "11.3", ["B", "1S1-1S2"], "Sai số")
    d = client.post(f"/api/reports/{d['id']}/confirm", json={"changes": [{"path": path, "value": "-0.25"}]}).json()
    assert d["status"] == "da_xac_nhan" and d["confirmed_at"]
    assert d["history"][0]["old"] == "AI đọc: -0.03" and d["history"][0]["after_confirm"] is False

    devices = client.get("/api/devices").json()
    assert [(x["serial"], x["pha"], x["nam"], x["hang"]) for x in devices] == [
        ("1901825", "C", "2019", "Trench"), ("2101036", "A", "2021", "Trench"), ("2101037", "B", "2021", "Trench")]
    assert devices[0]["tests"] == 1 and devices[0]["last_date"] == "2024-07-03" and devices[0]["vi_tri"] == "TI271"

    with SessionLocal() as db:
        rows = db.query(Measurement).filter_by(report_id=d["id"]).all()
        m = next(r for r in rows if r.bang_muc == "11.3" and r.hang_muc == "B · 1S1-1S2" and r.dai_luong == "Sai số")
        assert m.text == "-0.25" and m.so == -0.25 and m.pha == "B" and m.don_vi == "%"
        m = next(r for r in rows if r.bang_muc == "11.2" and r.hang_muc.startswith("Pri") and r.pha == "A")
        assert m.khong_do and m.so is None and m.don_vi == "GΩ"
        assert len(rows) == 7 * 3 + 15 * 3 + 5 * 3 + 6 * 2


def test_edit_after_confirm_is_marked_and_resynced(client, fake_ai):
    d = _new(client)
    client.post(f"/api/reports/{d['id']}/confirm")
    path = find_path(d, "11.4", ["1st second"], "Phase A")
    d = _edit(client, d["id"], path, "3.2600").json()
    assert d["status"] == "da_xac_nhan"
    assert d["history"][0]["after_confirm"] is True and d["history"][0]["old"] == "AI đọc: 3.1898"
    with SessionLocal() as db:
        m = db.query(Measurement).filter_by(report_id=d["id"], bang_muc="11.4", pha="A", hang_muc="1st second").one()
        assert m.so == 3.26

    # đổi số chế tạo sau xác nhận: thiết bị mới vào danh mục, thiết bị cũ không còn biên bản nào
    path = ["thiet_bi", 0, "so_che_tao"]
    _edit(client, d["id"], path, "2101099")
    serials = [x["serial"] for x in client.get("/api/devices").json()]
    assert "2101099" in serials and "2101036" not in serials


def test_confirm_only_pending(client, fake_ai):
    d = _new(client)
    client.post(f"/api/reports/{d['id']}/confirm")
    res = client.post(f"/api/reports/{d['id']}/confirm")
    assert res.status_code == 400


def test_second_report_of_same_device_reuses_device(client, fake_ai):
    a, b = _new(client), _new(client)
    client.post(f"/api/reports/{a['id']}/confirm")
    client.post(f"/api/reports/{b['id']}/confirm")
    devices = client.get("/api/devices").json()
    assert len(devices) == 3 and all(x["tests"] == 2 for x in devices)


def test_delete_pending_removes_everything(client, fake_ai):
    d = _new(client)
    assert client.delete(f"/api/reports/{d['id']}").json() == {"deleted": True}
    assert client.get("/api/reports").json() == []
    assert client.get(f"/api/reports/{d['id']}/pdf").status_code == 404


def test_delete_confirmed_hides_and_restore(client, fake_ai):
    d = _new(client)
    client.post(f"/api/reports/{d['id']}/confirm")
    assert client.delete(f"/api/reports/{d['id']}").json() == {"hidden": True}
    assert client.get("/api/reports").json()[0]["status"] == "da_an"
    assert client.get("/api/devices").json() == []  # biên bản ẩn không tính vào lịch sử thiết bị
    assert client.post(f"/api/reports/{d['id']}/restore").json()["status"] == "da_xac_nhan"
    assert len(client.get("/api/devices").json()) == 3


def test_cannot_edit_hidden_or_reread_confirmed(client, fake_ai):
    d = _new(client)
    client.post(f"/api/reports/{d['id']}/confirm")
    assert client.post(f"/api/reports/{d['id']}/reread").status_code == 400
    client.delete(f"/api/reports/{d['id']}")
    assert _edit(client, d["id"], ["fields", "vi_tri"], "X").status_code == 400


def test_reread_resets_data_and_keeps_history(client, fake_ai):
    d = _new(client)
    _edit(client, d["id"], ["fields", "vi_tri"], "TI999")
    client.post(f"/api/reports/{d['id']}/reread")
    d = client.get(f"/api/reports/{d['id']}").json()
    assert d["status"] == "cho_duyet" and d["vi_tri"] == "TI271"
    assert [h["item"] for h in d["history"]] == ["Đọc lại từ đầu", "Thông tin chung · Vị trí / ngăn lộ"]
    # sửa sau khi đọc lại vẫn ghi giá trị AI mới
    d = _edit(client, d["id"], ["fields", "vi_tri"], "TI272").json()
    assert d["history"][0]["old"] == "TI271"


def test_database_error_gives_clear_message(client, fake_ai, monkeypatch):
    d = _new(client)

    def broken(self):
        raise OperationalError("UPDATE", {}, Exception("database is locked"))
    monkeypatch.setattr(Session, "commit", broken)
    res = _edit(client, d["id"], ["fields", "vi_tri"], "X")
    assert res.status_code == 503
    assert "Cơ sở dữ liệu đang gặp sự cố" in res.json()["detail"]


def test_interrupted_reading_becomes_error(client, fake_ai):
    from app.models import Report
    from app.reports import mark_interrupted
    d = _new(client)
    with SessionLocal() as db:
        db.get(Report, d["id"]).status = "dang_doc"
        db.commit()
        mark_interrupted(db)
    assert "gián đoạn" in client.get(f"/api/reports/{d['id']}").json()["error"]


def test_other_parts_can_be_edited_with_readable_names(client, fake_ai):
    d = _new(client)
    rid = d["id"]
    _edit(client, rid, ["cuon_day", 0, "ti_so"], "600/5")
    _edit(client, rid, ["cuon_day", 0, "cap", 2, "cap"], "0.5")
    _edit(client, rid, ["thiet_bi_thu", 0, "hieu_chuan"], "6/2024")
    _edit(client, rid, ["kiem_tra_ngoai", 1, "ket_qua"], "Không tốt")
    d = client.get(f"/api/reports/{rid}").json()
    assert d["doc"]["cuon_day"][0]["ti_so"] == "600/5"
    assert [h["item"] for h in d["history"]] == [
        "Kiểm tra bên ngoài · Ký hiệu tên pha",
        "Thiết bị dùng để thử TĐĐN/PTN/TB/18 · Hiệu chuẩn",
        "Cuộn dây 1S1-1S2 · Cấp pha C",
        "Cuộn dây 1S1-1S2 · Tỉ số",
    ]
    assert d["history"][0]["old"] == "AI đọc: Tốt"
