"""Dữ liệu của một biên bản: khuôn AI trả về, chuẩn hóa, đọc/sửa theo đường dẫn, rút ra cột, kết quả đo."""
import copy
import re
from datetime import date

# ---------- Khuôn dữ liệu AI phải trả về (structured outputs) ----------
FIELD_LABELS = {
    "so_bien_ban": "Số biên bản",
    "ten_bien_ban": "Tên biên bản",
    "loai_thiet_bi": "Loại thiết bị",
    "don_vi_thu_nghiem": "Đơn vị thử nghiệm",
    "vi_tri": "Vị trí / ngăn lộ",
    "muc_dich": "Mục đích",
    "khach_hang": "Khách hàng",
    "noi_thu_nghiem": "Nơi thử nghiệm",
    "tieu_chuan": "Tiêu chuẩn",
    "moi_truong": "Môi trường thử",
    "ngay_thu_tu": "Ngày thử từ",
    "ngay_thu_den": "Ngày thử đến",
    "ngay_phat_hanh": "Ngày phát hành",
    "ket_luan": "Kết luận",
    "nguoi_thu_nghiem": "Thử nghiệm viên",
    "nguoi_ky": "Người ký",
    # Thông tin chung của thiết bị
    "hang": "Hãng",
    "kieu": "Kiểu",
    "dien_ap_dinh_muc": "Điện áp định mức",
    "tan_so": "Tần số",
    "lap_dat": "Lắp đặt",
}
DEVICE_FIELDS = ["hang", "kieu", "dien_ap_dinh_muc", "tan_so", "lap_dat"]
INFO_FIELDS = [k for k in FIELD_LABELS if k not in DEVICE_FIELDS]

_BOX = {"type": "array", "items": {"type": "integer"}, "description": "[x0, y0, x1, y1] theo điểm ảnh của ảnh trang"}


def _obj(props: dict) -> dict:
    return {"type": "object", "properties": props, "required": list(props), "additionalProperties": False}


_VALUE = _obj({
    "gia_tri": {"type": "string"},
    "trang": {"type": "integer"},
    "khung": _BOX,
    "chac": {"type": "boolean"},
})

AI_SCHEMA = _obj({
    "thong_tin": {"type": "array", "items": _obj({
        "khoa": {"type": "string", "enum": list(FIELD_LABELS)},
        "gia_tri": {"type": "string"}, "trang": {"type": "integer"}, "khung": _BOX, "chac": {"type": "boolean"},
    })},
    "thiet_bi": {"type": "array", "items": _obj({
        "pha": {"type": "string"}, "so_che_tao": _VALUE, "nam_san_xuat": _VALUE,
    })},
    "dac_tinh_khac": {"type": "array", "items": _obj({"ten": {"type": "string"}, "gia_tri": _VALUE})},
    "cuon_day": {"type": "array", "items": _obj({
        "ten": {"type": "string"}, "ti_so": {"type": "string"}, "cong_suat": {"type": "string"},
        "cap": {"type": "array", "items": _obj({"pha": {"type": "string"}, "cap": {"type": "string"}})},
        "trang": {"type": "integer"}, "khung": _BOX,
    })},
    "thiet_bi_thu": {"type": "array", "items": _obj({
        "ma": {"type": "string"}, "ten": {"type": "string"}, "hang": {"type": "string"},
        "hieu_chuan": {"type": "string"}, "trang": {"type": "integer"}, "khung": _BOX,
    })},
    "kiem_tra_ngoai": {"type": "array", "items": _obj({
        "hang_muc": {"type": "string"}, "ket_qua": {"type": "string"}, "trang": {"type": "integer"}, "khung": _BOX,
    })},
    "bang": {"type": "array", "items": _obj({
        "muc": {"type": "string"}, "ten": {"type": "string"}, "trang": {"type": "integer"},
        "dieu_kien": {"type": "string"}, "gioi_han": {"type": "string"},
        "cot": {"type": "array", "items": _obj({
            "ten": {"type": "string"}, "loai": {"type": "string", "enum": ["nhan", "gia_tri"]},
            "pha": {"type": "string"}, "don_vi": {"type": "string"},
        })},
        "dong": {"type": "array", "items": _obj({"pha": {"type": "string"}, "o": {"type": "array", "items": _VALUE}})},
    })},
})


# ---------- Chuẩn hóa kết quả AI ----------
def _frac_box(box, size) -> list[float] | None:
    """Đổi khung điểm ảnh sang tỉ lệ 0..1 của trang (để vẽ trên PDF ở mọi cỡ)."""
    if not box or len(box) != 4 or not size:
        return None
    w, h = size
    x0, y0, x1, y1 = box
    x0, x1 = sorted((max(0, min(x0, w)), max(0, min(x1, w))))
    y0, y1 = sorted((max(0, min(y0, h)), max(0, min(y1, h))))
    if x1 - x0 < 1 or y1 - y0 < 1:
        return None
    return [round(x0 / w, 4), round(y0 / h, 4), round(x1 / w, 4), round(y1 / h, 4)]


def coerce(value, schema: dict = None):
    """Đưa câu trả lời của AI về đúng khuôn AI_SCHEMA: thiếu thì điền mặc định, sai kiểu thì bỏ."""
    schema = schema or AI_SCHEMA
    t = schema.get("type")
    if t == "object":
        value = value if isinstance(value, dict) else {}
        return {k: coerce(value.get(k), s) for k, s in schema["properties"].items()}
    if t == "array":
        if not isinstance(value, list):
            return []
        items = [coerce(v, schema["items"]) for v in value]
        if schema["items"].get("type") == "integer":
            items = [v for v in items if v is not None]
        return items
    if t == "integer":
        if isinstance(value, bool):
            return None
        if isinstance(value, (int, float)):
            return int(round(value))
        if isinstance(value, str) and re.fullmatch(r"\s*-?\d+(\.\d+)?\s*", value):
            return int(round(float(value)))
        return None
    if t == "boolean":
        return value if isinstance(value, bool) else True
    # chuỗi
    if value is None:
        text = ""
    elif isinstance(value, (dict, list)):
        text = ""
    else:
        text = str(value)
    enum = schema.get("enum")
    if enum and text not in enum and "nhan" in enum:
        text = "gia_tri"
    return text


def normalize(raw: dict, image_sizes: dict[int, tuple[int, int]]) -> dict:
    """Biến kết quả AI (khung theo điểm ảnh) thành dữ liệu lưu trữ (khung theo tỉ lệ trang)."""
    raw = copy.deepcopy(raw)

    def walk(node):
        if isinstance(node, dict):
            if "khung" in node:
                node["khung"] = _frac_box(node.get("khung"), image_sizes.get(node.get("trang")))
            for v in node.values():
                walk(v)
        elif isinstance(node, list):
            for v in node:
                walk(v)

    walk(raw)
    fields = {}
    for f in raw.get("thong_tin", []):
        k = f.pop("khoa")
        if k in FIELD_LABELS and (k not in fields or not fields[k]["gia_tri"]):
            fields[k] = f
    raw.pop("thong_tin", None)
    return {"fields": fields, **{k: raw.get(k, []) for k in
            ("thiet_bi", "dac_tinh_khac", "cuon_day", "thiet_bi_thu", "kiem_tra_ngoai", "bang")}}


def merge(parts: list[dict]) -> dict:
    """Gộp kết quả đọc nhiều nhóm trang của cùng một biên bản."""
    out = {"fields": {}, "thiet_bi": [], "dac_tinh_khac": [], "cuon_day": [], "thiet_bi_thu": [],
           "kiem_tra_ngoai": [], "bang": []}
    for p in parts:
        for k, v in p["fields"].items():
            if k not in out["fields"] or not out["fields"][k]["gia_tri"]:
                out["fields"][k] = v
        for k in out:
            if k != "fields":
                out[k].extend(p.get(k, []))
    return out


# ---------- Đọc, sửa theo đường dẫn ----------
def get_path(doc: dict, path: list):
    node = doc
    for p in path:
        node = node[p]
    return node


def value_at(doc: dict | None, path: list) -> str | None:
    """Giá trị chữ tại đường dẫn; None nếu không có."""
    try:
        node = get_path(doc, path)
    except (KeyError, IndexError, TypeError):
        return None
    if isinstance(node, dict):
        return node.get("gia_tri")
    return node if isinstance(node, str) else None


def set_path(doc: dict, path: list, value: str) -> str:
    """Đặt giá trị mới, trả lại giá trị cũ. Ô thông tin chưa có thì tạo mới."""
    if len(path) == 2 and path[0] == "fields" and path[1] in FIELD_LABELS and path[1] not in doc["fields"]:
        doc["fields"][path[1]] = {"gia_tri": "", "trang": None, "khung": None, "chac": True}
    parent = get_path(doc, path[:-1])
    key = path[-1]
    node = parent[key]
    if isinstance(node, dict):
        old = node.get("gia_tri", "")
        node["gia_tri"] = value
        node["chac"] = True  # người dùng đã xem và sửa
    elif isinstance(node, str):
        old = node
        parent[key] = value
    else:
        raise KeyError(path)
    return old


def label_for(doc: dict, path: list) -> str:
    """Tên dễ đọc của một ô, dùng trong lịch sử chỉnh sửa."""
    try:
        if path[0] == "fields":
            group = "Thiết bị" if path[1] in DEVICE_FIELDS else "Thông tin chung"
            return f"{group} · {FIELD_LABELS.get(path[1], path[1])}"
        if path[0] == "thiet_bi":
            tb = doc["thiet_bi"][path[1]]
            name = {"so_che_tao": "Số chế tạo", "nam_san_xuat": "Năm sản xuất"}.get(path[2], path[2])
            return f"Thiết bị · Pha {tb.get('pha') or path[1] + 1} · {name}"
        if path[0] == "bang":
            b = doc["bang"][path[1]]
            if path[2] == "dong":
                row = b["dong"][path[3]]
                labels = [c["gia_tri"] for c, col in zip(row["o"], b["cot"]) if col["loai"] == "nhan" and c["gia_tri"]]
                col = b["cot"][path[5]]["ten"] if path[5] < len(b["cot"]) else f"Cột {path[5] + 1}"
                return " · ".join([f"Bảng {b['muc']}".strip(), *labels, col])
            return f"Bảng {b['muc']} · {path[2]}"
        if path[0] == "dac_tinh_khac":
            return f"Thiết bị · {doc['dac_tinh_khac'][path[1]]['ten']}"
        if path[0] == "cuon_day":
            c = doc["cuon_day"][path[1]]
            if path[2] == "cap":
                return f"Cuộn dây {c['ten']} · Cấp pha {c['cap'][path[3]]['pha']}"
            name = {"ten": "Tên", "ti_so": "Tỉ số", "cong_suat": "Công suất"}.get(path[2], path[2])
            return f"Cuộn dây {c['ten']} · {name}"
        if path[0] == "thiet_bi_thu":
            e = doc["thiet_bi_thu"][path[1]]
            name = {"ma": "Mã", "ten": "Tên", "hang": "Hãng", "hieu_chuan": "Hiệu chuẩn"}.get(path[2], path[2])
            return f"Thiết bị dùng để thử {e['ma'] or path[1] + 1} · {name}"
        if path[0] == "kiem_tra_ngoai":
            return f"Kiểm tra bên ngoài · {doc['kiem_tra_ngoai'][path[1]]['hang_muc']}"
    except (KeyError, IndexError, TypeError):
        pass
    return " · ".join(str(p) for p in path)


# ---------- Cột rút ra để lọc ----------
_DATE = re.compile(r"(\d{1,2})\s*/\s*(\d{1,2})\s*/\s*(\d{4})")


def parse_date(text: str | None) -> date | None:
    m = _DATE.search(text or "")
    if not m:
        return None
    try:
        return date(int(m[3]), int(m[2]), int(m[1]))
    except ValueError:
        return None


def field(doc: dict | None, key: str) -> str:
    return ((doc or {}).get("fields", {}).get(key) or {}).get("gia_tri", "").strip()


def normalize_conclusion(text: str) -> str:
    t = text.strip().lower()
    if not t:
        return ""
    if "không" in t or "khong" in t or "not" in t:
        return "Không đạt"
    if "đạt" in t or "dat" in t or "pass" in t:
        return "Đạt"
    return text.strip()


def summary_columns(doc: dict | None) -> dict:
    tu = parse_date(field(doc, "ngay_thu_tu"))
    den = parse_date(field(doc, "ngay_thu_den")) or tu
    return {
        "so": field(doc, "so_bien_ban") or None,
        "loai": field(doc, "loai_thiet_bi") or None,
        "vi_tri": field(doc, "vi_tri") or None,
        "hang": field(doc, "hang") or None,
        "serials": [s for s in (t["so_che_tao"]["gia_tri"].strip() for t in (doc or {}).get("thiet_bi", [])) if s],
        "ngay_tu": tu,
        "ngay_den": den,
        "ket_luan": normalize_conclusion(field(doc, "ket_luan")) or None,
    }


# ---------- Kết quả đo: mỗi ô giá trị một dòng ----------
_NUM = re.compile(r"^[−-]?\d+(?:[.,]\d+)?$")


def parse_number(text: str) -> float | None:
    t = text.strip().replace("−", "-").replace(" ", "")
    if not _NUM.match(t):
        return None
    return float(t.replace(",", "."))


def measurements(doc: dict | None) -> list[dict]:
    rows = []
    for b in (doc or {}).get("bang", []):
        cols = b.get("cot", [])
        for r in b.get("dong", []):
            cells = r.get("o", [])
            labels = [c["gia_tri"].strip() for c, col in zip(cells, cols) if col["loai"] == "nhan" and c["gia_tri"].strip()]
            for c, col in zip(cells, cols):
                if col["loai"] != "gia_tri":
                    continue
                text = c["gia_tri"].strip()
                rows.append({
                    "bang_muc": b.get("muc", ""), "bang_ten": b.get("ten", ""),
                    "hang_muc": " · ".join(labels), "pha": col.get("pha") or r.get("pha") or "",
                    "dai_luong": col.get("ten", ""), "don_vi": col.get("don_vi", ""),
                    "text": text, "so": parse_number(text), "khong_do": text == "/",
                    "trang": c.get("trang") or b.get("trang"), "chac": c.get("chac", True),
                })
    return rows


def devices(doc: dict | None) -> list[dict]:
    """Các thiết bị trong biên bản (mỗi pha một thiết bị) để thêm vào danh mục."""
    common = {
        "hang": field(doc, "hang"), "loai": field(doc, "loai_thiet_bi") or None,
        "vi_tri": field(doc, "vi_tri") or None, "kieu": field(doc, "kieu") or None,
        "dien_ap": field(doc, "dien_ap_dinh_muc") or None,
        "tan_so": field(doc, "tan_so") or None, "lap_dat": field(doc, "lap_dat") or None,
        "dac_tinh": [{"ten": x.get("ten", "").strip(), "gia_tri": x["gia_tri"]["gia_tri"].strip()}
                     for x in (doc or {}).get("dac_tinh_khac", []) if x.get("ten", "").strip()],
    }
    out = []
    for t in (doc or {}).get("thiet_bi", []):
        serial = t["so_che_tao"]["gia_tri"].strip()
        if serial:
            out.append({**common, "serial": serial, "pha": t.get("pha") or None,
                        "nam": t["nam_san_xuat"]["gia_tri"].strip() or None})
    return out
