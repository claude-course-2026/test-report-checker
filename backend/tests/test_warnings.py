"""Cảnh báo R1–R5 (F4), vị trí trên PDF (F5), bảng giới hạn (F11). Dữ liệu: câu trả lời AI lưu sẵn theo biên bản mẫu."""
import copy

import pytest

from tests.helpers import CT_ANSWER, fake_ai, find_path, make_pdf, upload  # noqa: F401


def _new(client, name="bien-ban-03.pdf") -> dict:
    rid = upload(client, (name, make_pdf(4))).json()["created"][0]
    return client.get(f"/api/reports/{rid}").json()


def _edit(client, rid, path, value) -> dict:
    res = client.patch(f"/api/reports/{rid}", json={"changes": [{"path": path, "value": value}]})
    assert res.status_code == 200, res.text
    return res.json()


def _rules(d):
    return [w["rule"] for w in d["warnings"]]


def _limit(client, phep_thu, ap_dung=""):
    rows = client.get("/api/limits").json()["limits"]
    return next(x for x in rows if x["phep_thu"] == phep_thu and (not ap_dung or x["ap_dung"] == ap_dung))


# ---------- Biên bản mẫu: C5, C6 ----------
def test_sample_has_expected_warnings_only(client, fake_ai):
    d = _new(client)
    rules = _rules(d)
    assert "vuot_gioi_han" not in rules  # C5: 2,01 GΩ > 2 MΩ; 3S1 pha A cấp 5P20; 2S1 pha C cấp 5P20
    assert rules.count("thieu_thong_tin") == 3 and rules.count("mau_thuan") == 1  # C6
    assert set(rules) <= {"thieu_thong_tin", "mau_thuan", "doc_khong_chac"}
    texts = " | ".join(w["text"] for w in d["warnings"])
    assert "cuộn sơ cấp không có giá trị" in texts
    assert "ở pha A, B dù pha A, B có cuộn 5S1-5S2" in texts
    assert "Bảng 11.6: dòng \"Giá trị cho phép theo nhà chế tạo:\" để trống" in texts
    assert "nhiệt độ" not in texts  # 27 °C nằm trong 27–33 °C


def test_warning_points_to_row_on_pdf(client, fake_ai):
    """C7: cảnh báo bảng 11.3 pha C cuộn 5S1-5S2 ở trang 2, khung bao cả dòng."""
    d = _new(client)
    w = next(w for w in d["warnings"] if w["rule"] == "mau_thuan")
    assert w["level"] == "loi" and w["page"] == 2
    assert "Bảng 11.3, C · 5S1-5S2" in w["text"] and "chỉ có ở pha A, B" in w["text"]
    row = d["doc"]["bang"][1]["dong"][14]["o"]
    assert w["box"][0] == min(c["khung"][0] for c in row) and w["box"][2] == max(c["khung"][2] for c in row)
    assert w["path"] == ["bang", 1, "dong", 14, "o", 2]


def test_errors_listed_first(client, fake_ai):
    d = _new(client)
    levels = [w["level"] for w in d["warnings"]]
    assert levels == sorted(levels, key=lambda x: x != "loi")


def test_table_notes_tell_which_limit_is_used(client, fake_ai):
    notes = _new(client)["table_notes"]
    assert "> 500 MΩ (cuộn sơ cấp)" in notes["0"] and "Trị tuyệt đối ≤ 0,2 % (cấp 0.2)" in notes["1"]
    assert "≤ 0,5 %" in notes["3"]


# ---------- R1 vượt giới hạn: C8, C9 ----------
def test_ratio_error_over_class_limit_and_conclusion_conflict(client, fake_ai):
    d = _new(client)
    d = _edit(client, d["id"], find_path(d, "11.3", ["B", "1S1-1S2"], "Sai số"), "-0.25")
    over = [w for w in d["warnings"] if w["rule"] == "vuot_gioi_han"]
    assert len(over) == 1 and over[0]["level"] == "loi"
    assert "vượt giới hạn 0,2 % (cấp 0.2)" in over[0]["text"] and "−0,25 %" in over[0]["text"]
    conflict = [w["text"] for w in d["warnings"] if w["rule"] == "mau_thuan"]
    assert "Kết luận \"Đạt\" nhưng có giá trị vượt giới hạn." in conflict


def test_class_is_taken_per_phase(client, fake_ai):
    """Cuộn 2S1-2S2: cấp 0.2 ở pha A, 5P20 ở pha C. −0,3 % ở pha C không vượt, ở pha A thì vượt."""
    d = _new(client)
    d = _edit(client, d["id"], find_path(d, "11.3", ["C", "2S1-2S2"], "Sai số"), "-0.3")
    assert "vuot_gioi_han" not in _rules(d)
    d = _edit(client, d["id"], find_path(d, "11.3", ["A", "2S1-2S2"], "Sai số"), "-0.3")
    assert _rules(d).count("vuot_gioi_han") == 1


def test_insulation_converted_to_same_unit(client, fake_ai):
    """C9: 0,4 GΩ ở cuộn sơ cấp = 400 MΩ < 500 MΩ."""
    d = _new(client)
    d = _edit(client, d["id"], find_path(d, "11.2", ["Pri – Σ + Earth"], 'Pha A R60"'), "0.4")
    w = next(w for w in d["warnings"] if w["rule"] == "vuot_gioi_han")
    assert "400 MΩ < 500 MΩ" in w["text"] and "QCVN" in w["text"]


def test_same_row_cells_grouped(client, fake_ai):
    d = _new(client)
    path = find_path(d, "11.2", ["Sum second – Earth"], 'Pha A R60"')
    d = _edit(client, d["id"], path, "0.001")
    path_b = path[:-1] + [path[-1] + 1]
    d = _edit(client, d["id"], path_b, "0.0015")
    over = [w for w in d["warnings"] if w["rule"] == "vuot_gioi_han"]
    assert len(over) == 1
    assert "pha A: 1 MΩ < 2 MΩ; pha B: 1,5 MΩ < 2 MΩ" in over[0]["text"] and len(over[0]["paths"]) == 2


def test_slash_is_not_measured(client, fake_ai):
    d = _new(client)
    d = _edit(client, d["id"], find_path(d, "11.6", ["A-G"], "Tag"), "/")
    assert "vuot_gioi_han" not in _rules(d)


def test_wrong_polarity_and_external_check(client, fake_ai):
    d = _new(client)
    d = _edit(client, d["id"], find_path(d, "11.3", ["A", "1S1-1S2"], "Cực tính"), "Sai")
    d = _edit(client, d["id"], ["kiem_tra_ngoai", 0, "ket_qua"], "Không")
    texts = [w["text"] for w in d["warnings"] if w["rule"] == "vuot_gioi_han"]
    assert any("ghi \"Sai\"" in t for t in texts) and any("Kiểm tra bên ngoài" in t for t in texts)


def test_not_passed_without_any_over_limit_is_conflict(client, fake_ai):
    d = _new(client)
    d = _edit(client, d["id"], ["fields", "ket_luan"], "Không đạt")
    assert any("Không đạt" in w["text"] for w in d["warnings"] if w["rule"] == "mau_thuan")


# ---------- Bảng giới hạn: C17, F11 ----------
def test_editing_limit_recalculates_pending(client, fake_ai):
    """C17: tgδ ≤ 0,2 % thì B-G 0,2826 % vượt."""
    d = _new(client)
    lim = _limit(client, "Tổn hao điện môi")
    assert lim["tam"] and lim["gia_tri"] == "0.5"
    res = client.patch(f"/api/limits/{lim['id']}", json={"gia_tri": "0,2"})
    assert res.json()["gia_tri"] == "0.2" and res.json()["tam"] is False  # đã sửa thì không còn là mức tạm
    d = client.get(f"/api/reports/{d['id']}").json()
    over = [w for w in d["warnings"] if w["rule"] == "vuot_gioi_han"]
    assert len(over) == 1 and "B-G" in over[0]["text"] and "0,2826 % vượt giới hạn 0,2 %" in over[0]["text"]
    assert "≤ 0,2 %" in d["table_notes"]["3"]


def test_turning_limit_off(client, fake_ai):
    d = _new(client)
    d = _edit(client, d["id"], find_path(d, "11.3", ["B", "1S1-1S2"], "Sai số"), "-0.25")
    lim = _limit(client, "Tỉ số biến", "Cấp 0.2")
    res = client.patch(f"/api/limits/{lim['id']}", json={"bat": False})
    assert res.json()["bat"] is False
    d = client.get(f"/api/reports/{d['id']}").json()
    assert "vuot_gioi_han" not in _rules(d)


def test_add_limit_and_validation(client, fake_ai):
    d = _new(client)
    res = client.post("/api/limits", json={"loai": "Máy biến dòng điện", "phep_thu": "Điện trở 1 chiều",
                                            "ap_dung": "Mọi cuộn", "phep_so": "le", "gia_tri": "4,3", "don_vi": "Ω",
                                            "nguon": "Thử"})
    assert res.status_code == 200
    d = client.get(f"/api/reports/{d['id']}").json()
    over = [w["text"] for w in d["warnings"] if w["rule"] == "vuot_gioi_han"]
    assert len(over) == 1 and "4,3077 Ω vượt giới hạn 4,3 Ω" in over[0]  # chỉ cuộn 4 pha A
    bad = client.post("/api/limits", json={"phep_thu": "X", "phep_so": "le", "gia_tri": "nhiều"})
    assert bad.status_code == 400 and "con số" in bad.json()["detail"]
    assert client.post("/api/limits", json={"phep_thu": " ", "phep_so": "le", "gia_tri": "1"}).status_code == 400


def test_confirmed_report_keeps_saved_warnings_until_edited(client, fake_ai):
    d = _new(client)
    d = _edit(client, d["id"], find_path(d, "11.3", ["B", "1S1-1S2"], "Sai số"), "-0.25")
    d = client.post(f"/api/reports/{d['id']}/confirm").json()
    assert "vuot_gioi_han" in _rules(d)  # cảnh báo còn lại được lưu cùng biên bản
    lim = _limit(client, "Tỉ số biến", "Cấp 0.2")
    client.patch(f"/api/limits/{lim['id']}", json={"bat": False})
    assert "vuot_gioi_han" in _rules(client.get(f"/api/reports/{d['id']}").json())
    # C11: sửa sau xác nhận thì tính lại
    d = _edit(client, d["id"], find_path(d, "11.3", ["B", "1S1-1S2"], "Sai số"), "-0.03")
    assert "vuot_gioi_han" not in _rules(d)
    assert client.get("/api/reports").json()[0]["warnings"] == d["warnings"]


# ---------- R2, R3 ----------
def test_missing_required_info(client, fake_ai):
    d = _new(client)
    d = _edit(client, d["id"], ["fields", "so_bien_ban"], "")
    d = _edit(client, d["id"], ["thiet_bi", 1, "so_che_tao"], "")
    texts = [w["text"] for w in d["warnings"] if w["rule"] == "thieu_thong_tin"]
    assert "Thiếu số biên bản." in texts and "Thiếu số chế tạo pha B." in texts


def test_empty_cell_differs_from_slash(client, fake_ai):
    d = _new(client)
    d = _edit(client, d["id"], find_path(d, "11.4", ["2nd second"], "Phase B"), "")
    assert any("bị bỏ trống" in w["text"] for w in d["warnings"])


def test_dates_and_temperature_conflicts(client, fake_ai):
    d = _new(client)
    d = _edit(client, d["id"], ["fields", "ngay_phat_hanh"], "01/07/2024")
    d = _edit(client, d["id"], ["thiet_bi", 0, "nam_san_xuat"], "2025")
    d = _edit(client, d["id"], ["bang", 0, "dieu_kien"], "Nhiệt độ môi trường 35 °C")
    texts = " | ".join(w["text"] for w in d["warnings"] if w["rule"] == "mau_thuan")
    assert "Ngày phát hành 01/07/2024 trước ngày thử xong 07/07/2024" in texts
    assert "Năm sản xuất pha A là 2025" in texts
    assert "nhiệt độ 35 °C nằm ngoài điều kiện môi trường 27–33 °C" in texts


def test_calibration_too_old(client, fake_ai):
    d = _new(client)
    d = _edit(client, d["id"], ["thiet_bi_thu", 0, "hieu_chuan"], "5/2023")
    assert any("cách ngày thử 14 tháng (quá 12 tháng)" in w["text"] for w in d["warnings"])


def test_protection_core_needs_knee_point(client, fake_ai):
    answer = copy.deepcopy(CT_ANSWER)
    cells = lambda v: [{"gia_tri": x, "trang": 3, "khung": [100, 100, 200, 120], "chac": True} for x in v]  # noqa: E731
    answer["bang"].append({"muc": "11.5", "ten": "Phép thử sức điện động Ek tại điểm gấp khúc", "trang": 3,
                           "dieu_kien": "", "gioi_han": "",
                           "cot": [{"ten": "Cuộn dây", "loai": "nhan", "pha": "", "don_vi": ""},
                                   *[{"ten": f"Phase {p}", "loai": "gia_tri", "pha": p, "don_vi": "V"} for p in "ABC"]],
                           "dong": [{"pha": "", "o": cells(["1S1-1S2", "/", "/", "/"])},
                                    {"pha": "", "o": cells(["3S1-3S2", "651.72", "/", "645.27"])}]})
    fake_ai.answer = answer
    d = _new(client)
    w = [w for w in d["warnings"] if "điểm gấp khúc" in w["text"]]
    assert len(w) == 1 and "pha B" in w[0]["text"] and w[0]["rule"] == "thieu_thong_tin"  # cuộn 1 cấp 0.2: không cần


# ---------- R4 trùng: C12 ----------
def test_duplicate_report_links_to_old_one(client, fake_ai):
    old = _new(client, "bien-ban-03.pdf")
    new = _new(client, "bien-ban-03 (1).pdf")
    w = next(w for w in new["warnings"] if w["rule"] == "trung_lap")
    assert w["link_report"] == old["id"] and "Có thể trùng với biên bản 03-07/2024/BCKQ-TPPĐN3" in w["text"]
    old = client.get(f"/api/reports/{old['id']}").json()
    assert any(w["link_report"] == new["id"] for w in old["warnings"])  # cả hai đều được báo
    assert client.post(f"/api/reports/{new['id']}/confirm").json()["status"] == "da_xac_nhan"  # vẫn xác nhận được
    client.delete(f"/api/reports/{new['id']}")  # ẩn bản mới thì bản cũ hết báo trùng
    assert "trung_lap" not in _rules(client.get(f"/api/reports/{old['id']}").json())


# ---------- R5 AI đọc không chắc ----------
def test_unsure_value_cleared_by_accept_or_edit(client, fake_ai):
    d = _new(client)
    w = next(w for w in d["warnings"] if w["rule"] == "doc_khong_chac")
    assert "600/1.0006" in w["text"]
    res = client.post(f"/api/reports/{d['id']}/accept", json={"paths": w["paths"]})
    assert "doc_khong_chac" not in _rules(res.json())
    assert res.json()["history"] == []  # bấm "Đúng rồi" không phải là sửa


# ---------- So với lần thử trước: R1 điện trở một chiều, R3 thông tin thiết bị ----------
@pytest.mark.parametrize("value, warns", [("3.2600", True), ("3.2400", False)])
def test_winding_resistance_compared_with_previous_test(client, fake_ai, value, warns):
    """C19: lần trước 3,1898 Ω; 3,2600 Ω chênh 2,2 % thì báo, 3,2400 Ω chênh 1,6 % thì không."""
    first = _new(client)
    client.post(f"/api/reports/{first['id']}/confirm")
    later = copy.deepcopy(CT_ANSWER)
    for f in later["thong_tin"]:
        if f["khoa"] == "so_bien_ban":
            f["gia_tri"] = "10-07/2025/BCKQ-TPPĐN3"
        if f["khoa"] in ("ngay_thu_tu", "ngay_thu_den"):
            f["gia_tri"] = f["gia_tri"].replace("2024", "2025")
        if f["khoa"] == "ngay_phat_hanh":
            f["gia_tri"] = "30/07/2025"
    later["bang"][2]["dong"][0]["o"][1]["gia_tri"] = value
    fake_ai.answer = later
    d = _new(client, "bien-ban-10.pdf")
    over = [w for w in d["warnings"] if w["rule"] == "vuot_gioi_han"]
    if warns:
        assert len(over) == 1 and "chênh 2,2 % so với 3,1898 Ω ở lần thử trước" in over[0]["text"]
    else:
        assert over == []
    assert "trung_lap" not in _rules(d)


def test_device_info_differs_from_previous_test(client, fake_ai):
    first = _new(client)
    client.post(f"/api/reports/{first['id']}/confirm")
    later = copy.deepcopy(CT_ANSWER)
    for f in later["thong_tin"]:
        if f["khoa"] == "so_bien_ban":
            f["gia_tri"] = "10-07/2025/BCKQ-TPPĐN3"
        if f["khoa"] in ("ngay_thu_tu", "ngay_thu_den", "ngay_phat_hanh"):
            f["gia_tri"] = f["gia_tri"].replace("2024", "2025")
    later["thiet_bi"][0]["nam_san_xuat"]["gia_tri"] = "2020"
    fake_ai.answer = later
    d = _new(client, "bien-ban-10.pdf")
    w = next(w for w in d["warnings"] if w["rule"] == "mau_thuan" and "lần thử trước" in w["text"])
    assert "Pha A (số chế tạo 2101036): năm sản xuất 2020, lần thử trước ghi 2021" in w["text"]
    assert w["link_report"] == first["id"]


# ---------- Loại thiết bị chưa có trong bảng giới hạn: dùng giới hạn ghi trong biên bản ----------
def test_other_device_type_uses_limit_written_in_report(client, fake_ai):
    answer = copy.deepcopy(CT_ANSWER)
    for f in answer["thong_tin"]:
        if f["khoa"] == "loai_thiet_bi":
            f["gia_tri"] = "Máy biến áp lực"
    answer["bang"][3]["gioi_han"] = "Giá trị cho phép theo nhà chế tạo: tgδ ≤ 0,2 %"
    fake_ai.answer = answer
    d = _new(client)
    over = [w for w in d["warnings"] if w["rule"] == "vuot_gioi_han"]
    assert len(over) == 1 and "giới hạn ghi trong biên bản" in over[0]["text"]
    assert d["table_notes"]["0"] == "Chưa có giới hạn để so"  # 2 điều kiện trong câu giới hạn: không đoán
    assert "thieu_thong_tin" not in [w["rule"] for w in d["warnings"] if "cuộn" in w["text"]]
