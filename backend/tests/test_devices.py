"""Danh mục thiết bị (F12), chi tiết thiết bị và so sánh qua các lần thử (F13), xuất Excel (F14)."""
import copy
import io

from openpyxl import load_workbook

from app.database import SessionLocal
from app.models import Device
from tests.helpers import CT_ANSWER, fake_ai, find_path, make_pdf, upload  # noqa: F401


def _new(client, name="bien-ban-03.pdf") -> dict:
    rid = upload(client, (name, make_pdf(4))).json()["created"][0]
    return client.get(f"/api/reports/{rid}").json()


def _confirmed(client) -> dict:
    d = _new(client)
    return client.post(f"/api/reports/{d['id']}/confirm").json()


def _device(client, serial: str) -> dict:
    return next(x for x in client.get("/api/devices").json() if x["serial"] == serial)


def _later_answer(winding_a1: str) -> dict:
    """Lần thử năm 2025 của cùng 3 thiết bị (dữ liệu thử)."""
    later = copy.deepcopy(CT_ANSWER)
    for f in later["thong_tin"]:
        if f["khoa"] == "so_bien_ban":
            f["gia_tri"] = "10-07/2025/BCKQ-TPPĐN3"
        if f["khoa"] in ("ngay_thu_tu", "ngay_thu_den", "ngay_phat_hanh"):
            f["gia_tri"] = f["gia_tri"].replace("2024", "2025")
    later["bang"][2]["dong"][0]["o"][1]["gia_tri"] = winding_a1
    return later


# ---------- Danh mục, sửa, xóa ----------
def test_catalog_has_full_device_info(client, fake_ai):
    _confirmed(client)
    d = _device(client, "2101036")
    assert (d["hang"], d["pha"], d["nam"], d["vi_tri"]) == ("Trench", "A", "2021", "TI271")
    assert d["tests"] == 1 and d["last_ket_luan"] == "Đạt" and d["last_date"] == "2024-07-03"
    assert d["last_warnings"]["loi"] == 1  # mâu thuẫn ở bảng 11.3 pha C cuộn 5
    detail = client.get(f"/api/devices/{d['id']}").json()
    assert detail["tan_so"] and detail["lap_dat"]
    assert any(x["ten"] and x["gia_tri"] for x in detail["dac_tinh"]) or CT_ANSWER["dac_tinh_khac"] == []


def test_delete_device_with_report_is_blocked(client, fake_ai):
    """C14: thiết bị 2101036 còn 1 biên bản thì không xóa được."""
    _confirmed(client)
    d = _device(client, "2101036")
    r = client.delete(f"/api/devices/{d['id']}")
    assert r.status_code == 409
    assert r.json()["detail"].startswith("Không xóa được: thiết bị còn 1 biên bản")
    assert _device(client, "2101036")


def test_delete_blocked_also_by_hidden_report(client, fake_ai):
    rep = _confirmed(client)
    dev_id = _device(client, "2101036")["id"]
    client.delete(f"/api/reports/{rep['id']}")  # ẩn
    r = client.delete(f"/api/devices/{dev_id}")
    assert r.status_code == 409 and "có 1 biên bản đã ẩn" in r.json()["detail"]


def test_device_without_reports_can_be_deleted(client, fake_ai):
    with SessionLocal() as db:
        dev = Device(serial="X1", hang="ABB", loai="Máy cắt")
        db.add(dev)
        db.commit()
        dev_id = dev.id
    assert client.delete(f"/api/devices/{dev_id}").json() == {"deleted": True}
    assert client.get(f"/api/devices/{dev_id}").status_code == 404


def test_edit_device_info_kept_after_new_confirm(client, fake_ai):
    _confirmed(client)
    d = _device(client, "2101036")
    r = client.patch(f"/api/devices/{d['id']}", json={"vi_tri": "Ngăn 271", "kieu": "IOSK 245"})
    assert r.status_code == 200 and r.json()["vi_tri"] == "Ngăn 271"
    fake_ai.answer = _later_answer("3.2000")
    later = _new(client, "bien-ban-10.pdf")
    client.post(f"/api/reports/{later['id']}/confirm")
    d = _device(client, "2101036")
    assert (d["vi_tri"], d["kieu"], d["tests"]) == ("Ngăn 271", "IOSK 245", 2)


def test_serial_is_edited_in_report_not_catalog(client, fake_ai):
    _confirmed(client)
    d = _device(client, "2101036")
    r = client.patch(f"/api/devices/{d['id']}", json={"serial": "2101099"})
    assert r.status_code == 400 and "sửa trong biên bản" in r.json()["detail"]


def test_correcting_serial_in_report_removes_old_device(client, fake_ai):
    rep = _confirmed(client)
    client.patch(f"/api/reports/{rep['id']}", json={"changes": [{"path": ["thiet_bi", 0, "so_che_tao"], "value": "2101099"}]})
    with SessionLocal() as db:
        serials = {x.serial for x in db.query(Device)}
    assert "2101099" in serials and "2101036" not in serials


# ---------- Chi tiết thiết bị: các lần thử, so sánh (C18) ----------
def test_device_detail_lists_tests_and_compare_table(client, fake_ai):
    """C18: thiết bị 2101036 có lần thử 03/07/2024 kèm biên bản, và bảng so sánh theo các lần thử."""
    rep = _confirmed(client)
    d = client.get(f"/api/devices/{_device(client, '2101036')['id']}").json()
    assert d["test_list"][0]["ngay_tu"] == "2024-07-03" and d["test_list"][0]["report_id"] == rep["id"]
    assert d["test_list"][0]["so"] == "03-07/2024/BCKQ-TPPĐN3"
    cmp = d["compare"]
    assert [t["report_id"] for t in cmp["tests"]] == [rep["id"]]
    items = {r["item"]: r for r in cmp["rows"]}
    sai_so = next(r for k, r in items.items() if "1S1-1S2" in k and "Sai số" in k)
    assert sai_so["values"] == ["-0.07"] and sai_so["unit"] == "%"


def test_compare_two_tests_only_own_phase(client, fake_ai):
    first = _confirmed(client)
    fake_ai.answer = _later_answer("3.2400")
    later = _new(client, "bien-ban-10.pdf")
    client.post(f"/api/reports/{later['id']}/confirm")

    a = client.get(f"/api/devices/{_device(client, '2101036')['id']}").json()
    assert [t["report_id"] for t in a["compare"]["tests"]] == [later["id"], first["id"]]  # mới nhất trước
    winding = [r for r in a["compare"]["rows"] if r["unit"] == "Ω" and "3.1898" in r["values"]]
    assert len(winding) == 1 and winding[0]["values"] == ["3.2400", "3.1898"]

    b = client.get(f"/api/devices/{_device(client, '2101037')['id']}").json()
    assert not any("3.1898" in r["values"] for r in b["compare"]["rows"])  # giá trị pha A không lẫn sang pha B
    assert len(b["test_list"]) == 2


def test_hidden_report_not_in_device_history(client, fake_ai):
    first = _confirmed(client)
    fake_ai.answer = _later_answer("3.2400")
    later = _new(client, "bien-ban-10.pdf")
    client.post(f"/api/reports/{later['id']}/confirm")
    client.delete(f"/api/reports/{first['id']}")
    d = client.get(f"/api/devices/{_device(client, '2101036')['id']}").json()
    assert [t["report_id"] for t in d["test_list"]] == [later["id"]] and d["hidden_reports"] == 1


# ---------- Xuất Excel (C20) ----------
def _xlsx(client, ids):
    r = client.post("/api/export", json={"ids": ids})
    assert r.status_code == 200 and "spreadsheetml" in r.headers["content-type"]
    assert ".xlsx" in r.headers["content-disposition"]
    return load_workbook(io.BytesIO(r.content))


def test_export_three_sheets_only_shown_reports(client, fake_ai):
    """C20: 3 trang tính; trang Biên bản chỉ có biên bản đang hiện; -0.07 nguyên văn và số −0,07, đơn vị %."""
    first = _confirmed(client)
    fake_ai.answer = _later_answer("3.2400")
    other = _new(client, "bien-ban-10.pdf")

    wb = _xlsx(client, [first["id"]])
    assert wb.sheetnames == ["Biên bản", "Kết quả đo", "Cảnh báo"]
    rows = list(wb["Biên bản"].values)
    head = rows[0]
    assert len(rows) == 2 and rows[1][head.index("Số biên bản")] == "03-07/2024/BCKQ-TPPĐN3"
    assert rows[1][head.index("Trạng thái")] == "Đã xác nhận"
    assert rows[1][head.index("Ngày thử từ")].date().isoformat() == "2024-07-03"

    res = list(wb["Kết quả đo"].values)
    h = res[0]
    cell = next(r for r in res[1:] if r[h.index("Mục")] == "11.3" and "1S1-1S2" in r[h.index("Hạng mục")]
                and r[h.index("Pha")] == "A" and "Sai số" in r[h.index("Đại lượng")])
    assert cell[h.index("Giá trị nguyên văn")] == "-0.07"
    assert cell[h.index("Giá trị số")] == -0.07 and cell[h.index("Đơn vị")] == "%"
    assert all(r[0] == "03-07/2024/BCKQ-TPPĐN3" for r in res[1:])
    slash = next(r for r in res[1:] if r[h.index("Giá trị nguyên văn")] == "/")
    assert slash[h.index("Không đo")] == "Có" and slash[h.index("Giá trị số")] is None

    warn = list(wb["Cảnh báo"].values)
    assert len(warn) - 1 == len(first["warnings"]) and warn[1][1] == "Lỗi"
    assert other["so"] not in {r[0] for r in warn[1:]}


def test_export_keeps_order_and_ignores_unknown(client, fake_ai):
    first = _confirmed(client)
    fake_ai.answer = _later_answer("3.2400")
    other = _new(client, "bien-ban-10.pdf")
    rows = list(_xlsx(client, [other["id"], 999, first["id"]])["Biên bản"].values)
    assert [r[0] for r in rows[1:]] == ["10-07/2025/BCKQ-TPPĐN3", "03-07/2024/BCKQ-TPPĐN3"]
    assert rows[1][rows[0].index("Trạng thái")] == "Chờ duyệt"


def test_export_nothing_shown_gives_empty_sheets(client, fake_ai):
    wb = _xlsx(client, [])
    assert [len(list(wb[s].values)) for s in wb.sheetnames] == [1, 1, 1]
