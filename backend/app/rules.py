"""Quy tắc kiểm tra R1–R5 (xem SPEC.md). Hàm thuần: nhận dữ liệu biên bản và bối cảnh, trả danh sách cảnh báo.

R1 vuot_gioi_han (Lỗi), R2 thieu_thong_tin (Cần xem), R3 mau_thuan (Lỗi), R4 trung_lap (Cần xem),
R5 doc_khong_chac (Cần xem). Các ô cùng một dòng mắc cùng một quy tắc thì gộp thành một cảnh báo.
"""
import re
import unicodedata
from dataclasses import dataclass, field
from datetime import date
from typing import Callable

from app import doc as D
from app.limits import NUMERIC, describe, vnum

LEVEL = {"vuot_gioi_han": "loi", "mau_thuan": "loi", "thieu_thong_tin": "can_xem", "trung_lap": "can_xem",
         "doc_khong_chac": "can_xem"}
REQUIRED = ["so_bien_ban", "loai_thiet_bi", "ngay_thu_tu", "ket_luan"]


@dataclass
class Context:
    limits: list[dict] = field(default_factory=list)
    # Biên bản khác chưa xóa: {id, so, serials, ngay_tu (date), uploaded_at (datetime)}
    others: list[dict] = field(default_factory=list)
    # Lần thử trước đã xác nhận của cùng thiết bị: (hãng, số chế tạo) -> {id, so, ngay_tu, doc} hoặc None
    previous: Callable[[str, str], dict | None] = lambda hang, serial: None


# ---------- Chữ, số, đơn vị ----------
def norm(text: str | None) -> str:
    """Chữ thường, bỏ dấu, gộp khoảng trắng; "tỷ" = "tỉ", "1 chiều" = "một chiều"."""
    t = (text or "").lower().replace("đ", "d").replace("tỷ", "tỉ")
    t = "".join(c for c in unicodedata.normalize("NFD", t) if unicodedata.category(c) != "Mn")
    t = re.sub(r"\b1 chieu\b", "mot chieu", t)
    return re.sub(r"\s+", " ", t).strip()


_PREFIX = {"G": 1e9, "M": 1e6, "k": 1e3, "": 1.0, "m": 1e-3, "µ": 1e-6, "μ": 1e-6, "u": 1e-6, "n": 1e-9,
           "p": 1e-12}
_BASES = ["VA", "Hz", "Ω", "V", "A", "W", "F", "s"]


def parse_unit(u: str | None) -> tuple[float, str] | None:
    u = (u or "").strip().replace("Ω", "Ω").replace("Ohm", "Ω").replace("ohm", "Ω")
    if not u:
        return None
    if u == "%":
        return 1.0, "%"
    for base in _BASES:
        if u.endswith(base) and u[:-len(base)] in _PREFIX:
            return _PREFIX[u[:-len(base)]], base
    return None


def _row_unit(labels: list[str]) -> str:
    """Đơn vị ghi ở cuối nhãn dòng, ví dụ "Sum second – Earth, GΩ"."""
    for label in labels:
        m = re.search(r"[,(]\s*([^\s,()]+)\s*\)?\s*$", label)
        if m and parse_unit(m.group(1)):
            return m.group(1)
    return ""


def _date_text(d: date | None) -> str:
    return d.strftime("%d/%m/%Y") if d else ""


# ---------- Cuộn dây (máy biến dòng) ----------
def core_of(labels: list[str]) -> int | None:
    for label in labels:
        m = (re.search(r"(\d+)\s*S\s*\d", label) or re.search(r"\b(\d+)\s*(?:st|nd|rd|th)\b", label, re.I)
             or re.search(r"cu[oộ]n\s*(\d+)", label, re.I))
        if m:
            return int(m.group(1))
    return None


def _cores(doc: dict) -> dict[int, dict]:
    """{số cuộn: {"ten": "1S1-1S2", "cap": {pha: cấp}, "ti_so": ...}} từ bảng đặc tính cuộn dây."""
    out = {}
    for i, c in enumerate(doc.get("cuon_day", [])):
        n = core_of([c.get("ten", "")]) or i + 1
        out[n] = {"ten": c.get("ten", "").split(",")[0].strip(), "ti_so": c.get("ti_so", ""),
                  "cap": {x["pha"].strip().upper(): x["cap"].strip() for x in c.get("cap", []) if x["cap"].strip()},
                  "index": i}
    return out


def _core_exists(cores: dict, core: int | None, pha: str) -> bool | None:
    """True/False nếu biết, None nếu không đủ thông tin để nói."""
    if core is None or core not in cores or not pha:
        return None
    caps = cores[core]["cap"]
    return True if not caps else pha in caps


def _norm_class(c: str) -> str:
    return re.sub(r"[\s…]", "", c.upper().replace(",", ".")).rstrip(".")


def _is_primary(labels: list[str]) -> bool:
    return any(re.search(r"\bpri", norm(x)) or "so cap" in norm(x) for x in labels)


def _is_ct(doc: dict) -> bool:
    return "bien dong" in norm(D.field(doc, "loai_thiet_bi"))


# ---------- Vị trí ----------
def _node(doc: dict, path: list):
    try:
        return D.get_path(doc, path)
    except (KeyError, IndexError, TypeError):
        return None


def _place(doc: dict, path: list | None) -> tuple[int | None, list | None]:
    """Trang và khung của ô: lấy ở mức sâu nhất có ghi trang."""
    page, box, node = None, None, doc
    for p in path or []:
        try:
            node = node[p]
        except (KeyError, IndexError, TypeError):
            break
        if isinstance(node, dict) and node.get("trang"):
            page, box = node["trang"], node.get("khung")
    return page, box


def _union(boxes: list[list]) -> list | None:
    boxes = [b for b in boxes if b and len(b) == 4]
    if not boxes:
        return None
    return [min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)]


def _warn(doc, rule, text, paths=(), link=None, row=None, page=None, key="") -> dict:
    """Một cảnh báo. row = (bi, ri): tô cả dòng của bảng chứa các ô liên quan."""
    paths = [list(p) for p in paths]
    first = paths[0] if paths else None
    p_page, box = _place(doc, first)
    if row is not None:
        bi, ri = row
        cells = doc["bang"][bi]["dong"][ri]["o"]
        same = [c.get("khung") for c in cells if c.get("trang") == p_page] if p_page else []
        box = _union(same) or box
    if p_page is None and row is not None:
        p_page = doc["bang"][row[0]].get("trang")
    return {"id": f"{rule}:{key or '/'.join(map(str, first or []))}", "rule": rule, "level": LEVEL[rule],
            "text": text, "page": p_page or page, "box": box, "path": first, "paths": paths, "link_report": link}


# ---------- Duyệt các ô của bảng ----------
@dataclass
class Cell:
    bi: int
    ri: int
    ci: int
    path: list
    text: str
    col: dict
    pha: str
    unit: str
    labels: list[str]
    core: int | None


def _cells(doc: dict):
    for bi, b in enumerate(doc.get("bang", [])):
        cols = b.get("cot", [])
        for ri, r in enumerate(b.get("dong", [])):
            cells = r.get("o", [])
            labels = [c["gia_tri"].strip() for c, col in zip(cells, cols)
                      if col["loai"] == "nhan" and c["gia_tri"].strip() and not re.fullmatch(r"\d+\.?", c["gia_tri"].strip())]
            core = core_of(labels)
            unit_from_row = _row_unit(labels)
            for ci, c in enumerate(cells):
                col = cols[ci] if ci < len(cols) else {"ten": f"Cột {ci + 1}", "loai": "gia_tri", "pha": "", "don_vi": ""}
                yield Cell(bi, ri, ci, ["bang", bi, "dong", ri, "o", ci], c["gia_tri"].strip(), col,
                           (col.get("pha") or r.get("pha") or "").strip().upper(),
                           col.get("don_vi") or unit_from_row, labels, core)


def _loc(doc: dict, bi: int, labels: list[str]) -> str:
    b = doc["bang"][bi]
    return f"Bảng {b.get('muc', '')}".strip() + (f", {' · '.join(labels)}" if labels else "")


def _phases(cells: list[Cell]) -> str:
    ps = sorted({c.pha for c in cells if c.pha})
    return ", ".join(ps)


def _group(cells: list[Cell]) -> dict[tuple, list[Cell]]:
    out: dict[tuple, list[Cell]] = {}
    for c in cells:
        out.setdefault((c.bi, c.ri), []).append(c)
    return out


# ---------- Giới hạn áp dụng ----------
def _type_ok(lim: dict, loai: str) -> bool:
    want = norm(lim["loai"])
    return not want or want.startswith("moi loai") or want in norm(loai)


def _table_limits(doc: dict, limits: list[dict], bi: int) -> list[dict]:
    name = norm(doc["bang"][bi].get("ten", ""))
    loai = D.field(doc, "loai_thiet_bi")
    return [x for x in limits if x["bat"] and _type_ok(x, loai) and norm(x["phep_thu"]) and norm(x["phep_thu"]) in name]


def _report_limit(b: dict) -> dict | None:
    """Giới hạn ghi trong biên bản, chỉ dùng khi câu giới hạn có đúng một điều kiện số kèm đơn vị."""
    found = re.findall(r"(≤|<=|≥|>=|<|>)\s*(\d+(?:[.,]\d+)?)\s*([GMkmµu]?Ω|%|[kmM]?V|[mµu]?A|[pnµ]F)",
                       b.get("gioi_han", ""))
    if len(found) != 1:
        return None
    op, value, unit = found[0]
    code = {"≤": "le", "<=": "le", "≥": "ge", ">=": "ge", "<": "lt", ">": "gt"}[op]
    return {"id": f"bb{b.get('muc', '')}", "loai": "", "phep_thu": b.get("ten", ""), "dai_luong": "", "ap_dung": "",
            "phep_so": code, "gia_tri": value.replace(",", "."), "don_vi": unit, "nguon": "giới hạn ghi trong biên bản",
            "bat": True, "tam": False}


def _limits_for_table(doc: dict, limits: list[dict], bi: int) -> tuple[list[dict], str]:
    """(các dòng giới hạn dùng cho bảng, nguồn): bảng trong ứng dụng trước, rồi giới hạn ghi trong biên bản."""
    own = _table_limits(doc, limits, bi)
    if any(x["phep_so"] != "bat_buoc" for x in own):
        return own, "app"
    from_report = _report_limit(doc["bang"][bi])
    return own + ([from_report] if from_report else []), ("report" if from_report else "none")


def table_notes(doc: dict | None, limits: list[dict]) -> dict[int, str]:
    """Dòng chú thích dưới tên bảng: đang so với giới hạn nào."""
    out = {}
    for bi, _ in enumerate((doc or {}).get("bang", [])):
        lims, source = _limits_for_table(doc, limits, bi)
        checks = [x for x in lims if x["phep_so"] != "bat_buoc"]
        must = [x for x in lims if x["phep_so"] == "bat_buoc"]
        if source == "none":
            out[bi] = "Chưa có giới hạn để so" + "".join(
                f" · {describe(x).lower()}" + (f" ở {x['ap_dung'][0].lower()}{x['ap_dung'][1:]}" if x["ap_dung"] else "")
                for x in must)
        elif source == "report":
            out[bi] = f"Đang so với giới hạn ghi trong biên bản: {describe(checks[0])}"
        else:
            parts = [describe(x) + (f" ({x['ap_dung'][0].lower()}{x['ap_dung'][1:]})" if x["ap_dung"] else "")
                     for x in checks]
            out[bi] = "Đang so với bảng giới hạn: " + "; ".join(parts)
    return out


def _col_ok(lim: dict, c: Cell) -> bool:
    if c.col.get("loai") != "gia_tri":
        return False
    if lim["dai_luong"]:
        return norm(lim["dai_luong"]) in norm(c.col.get("ten"))
    if lim["phep_so"] in NUMERIC and parse_unit(lim["don_vi"]):
        cu = parse_unit(c.unit)
        return cu is not None and cu[1] == parse_unit(lim["don_vi"])[1]
    return bool(c.pha) and bool(c.col.get("pha") or c.labels)


def _row_ok(lim: dict, c: Cell, cores: dict) -> bool:
    ap = norm(lim["ap_dung"])
    if ap.startswith("cap "):
        cls = cores.get(c.core, {}).get("cap", {}).get(c.pha) if c.core else None
        return bool(cls) and _norm_class(cls).startswith(_norm_class(lim["ap_dung"][4:]))
    if "so cap" in ap:
        return _is_primary(c.labels)
    if "thu cap" in ap:
        return not _is_primary(c.labels) and bool(c.labels)
    return True


def _num(text: str) -> float | None:
    try:
        return float(text.replace(",", "."))
    except ValueError:
        return None


def _scaled(value: float, unit: str, lim: dict) -> tuple[float, str]:
    cu, lu = parse_unit(unit), parse_unit(lim["don_vi"])
    if cu and lu and cu[1] == lu[1]:
        return value * cu[0] / lu[0], lim["don_vi"]
    return value, unit or lim["don_vi"]


def _passes(op: str, v: float, lim: float) -> bool:
    return {"gt": v > lim, "ge": v >= lim, "lt": v < lim, "le": v <= lim, "abs_le": abs(v) <= lim}[op]


def _suffix(lim: dict) -> str:
    ap = lim["ap_dung"]
    extra = f" ({ap[0].lower()}{ap[1:]})" if ap and norm(ap).startswith("cap ") else ""
    return extra + (f", theo {lim['nguon']}" if lim["nguon"] else "")


def _prev_cell(prev_doc: dict, lim: dict, c: Cell) -> tuple[float, str] | None:
    """Giá trị cùng bảng, cùng dòng (cùng cuộn), cùng pha ở lần thử trước."""
    want = norm(lim["phep_thu"])
    row_key = norm(" ".join(c.labels))
    for pc in _cells(prev_doc):
        if (want in norm(prev_doc["bang"][pc.bi].get("ten", "")) and pc.pha == c.pha
                and norm(" ".join(pc.labels)) == row_key and pc.col.get("loai") == "gia_tri"):
            v = D.parse_number(pc.text)
            if v is not None:
                return v, pc.unit
    return None


def _device_for(doc: dict, pha: str) -> tuple[str, str] | None:
    devs = [t for t in doc.get("thiet_bi", []) if t["so_che_tao"]["gia_tri"].strip()]
    match = [t for t in devs if (t.get("pha") or "").strip().upper() == pha] or (devs if len(devs) == 1 else [])
    if not match:
        return None
    return D.field(doc, "hang"), match[0]["so_che_tao"]["gia_tri"].strip()


# ---------- R1 và các quy tắc theo bảng giới hạn ----------
def _check_limits(doc: dict, ctx: Context, cores: dict) -> list[dict]:
    out = []
    cells = list(_cells(doc))
    for bi, _ in enumerate(doc.get("bang", [])):
        lims, _source = _limits_for_table(doc, ctx.limits, bi)
        for lim in lims:
            fails: list[tuple[Cell, str]] = []
            for c in cells:
                if c.bi != bi or not _col_ok(lim, c) or not _row_ok(lim, c, cores):
                    continue
                op = lim["phep_so"]
                if op == "bat_buoc":
                    if c.text in ("", "/"):
                        fails.append((c, f"pha {c.pha}" if c.pha else c.col.get("ten", "")))
                    continue
                if c.text in ("", "/"):
                    continue
                if op == "bang_chu":
                    allowed = [norm(x) for x in re.split(r",|/|;|\bhoặc\b", lim["gia_tri"]) if x.strip()]
                    if norm(c.text) not in allowed:
                        fails.append((c, f"{('pha ' + c.pha + ' ') if c.pha else ''}ghi \"{c.text}\""))
                    continue
                v = D.parse_number(c.text)
                if v is None:
                    continue
                if op == "chenh_le":
                    dev = _device_for(doc, c.pha)
                    prev = ctx.previous(*dev) if dev else None
                    found = _prev_cell(prev["doc"], lim, c) if prev and prev.get("doc") else None
                    limit = _num(lim["gia_tri"])
                    if found and found[0] and limit is not None:
                        diff = abs(v - found[0]) / abs(found[0]) * 100
                        if diff > limit:
                            u = f" {c.unit}" if c.unit else ""
                            fails.append((c, f"pha {c.pha}: {vnum(v)}{u}, chênh {vnum(round(diff, 1))} % so với "
                                             f"{vnum(found[0])}{u} ở lần thử trước (biên bản {prev['so'] or prev['id']}"
                                             f"{', ' + _date_text(prev['ngay_tu']) if prev.get('ngay_tu') else ''})"))
                    continue
                limit = _num(lim["gia_tri"])
                if limit is None or op not in NUMERIC:
                    continue
                sv, su = _scaled(v, c.unit, lim)
                if _passes(op, sv, limit):
                    continue
                u = f" {su}" if su else ""
                who = f"pha {c.pha}: " if c.pha else ""
                if op in ("gt", "ge"):
                    rel = "<" if sv < limit else "="
                    fails.append((c, f"{who}{vnum(sv)}{u} {rel} {vnum(limit)}{u}"))
                else:
                    fails.append((c, f"{who}{vnum(v)}{' ' + c.unit if c.unit else ''} vượt giới hạn {vnum(limit)}{u}"))
            for (b_i, r_i), group in _group([c for c, _ in fails]).items():
                notes = [n for c, n in fails if (c.bi, c.ri) == (b_i, r_i)]
                first = group[0]
                loc = _loc(doc, b_i, first.labels)
                col = first.col.get("ten", "") if lim["dai_luong"] else ""
                key = f"{lim['id']}/{b_i}/{r_i}"
                if lim["phep_so"] == "bat_buoc":
                    text = f"{loc}: chưa có giá trị {lim['phep_thu'].lower()} ở {', '.join(notes)}."
                    out.append(_warn(doc, "thieu_thong_tin", text, [c.path for c in group], row=(b_i, r_i), key=key))
                    continue
                head = f"{loc}{', ' + col if col else ''}: "
                if lim["phep_so"] in ("gt", "ge"):
                    text = head + "; ".join(notes) + f" (giới hạn {describe(lim)}{_suffix(lim)})."
                elif lim["phep_so"] == "bang_chu":
                    text = head + "; ".join(notes) + f", yêu cầu {describe(lim).lower()}{_suffix(lim)}."
                else:
                    text = head + "; ".join(notes) + f"{_suffix(lim)}."
                out.append(_warn(doc, "vuot_gioi_han", text, [c.path for c in group], row=(b_i, r_i), key=key))
    return out


def _check_external(doc: dict, ctx: Context) -> list[dict]:
    out = []
    loai = D.field(doc, "loai_thiet_bi")
    for lim in ctx.limits:
        if not lim["bat"] or not _type_ok(lim, loai):
            continue
        name = norm(lim["phep_thu"])
        if "kiem tra ben ngoai" in name and lim["phep_so"] == "bang_chu":
            allowed = [norm(x) for x in re.split(r",|/|;|\bhoặc\b", lim["gia_tri"]) if x.strip()]
            for i, k in enumerate(doc.get("kiem_tra_ngoai", [])):
                v = k.get("ket_qua", "").strip()
                if v and v != "/" and norm(v) not in allowed:
                    out.append(_warn(doc, "vuot_gioi_han", f"Kiểm tra bên ngoài, {k.get('hang_muc', '')}: ghi \"{v}\".",
                                     [["kiem_tra_ngoai", i, "ket_qua"]], key=f"{lim['id']}/{i}"))
        if "hieu chuan" in name and lim["phep_so"] == "thang_le":
            months = _num(lim["gia_tri"])
            test = D.parse_date(D.field(doc, "ngay_thu_tu"))
            if months is None or not test:
                continue
            for i, e in enumerate(doc.get("thiet_bi_thu", [])):
                cal = _month(e.get("hieu_chuan", ""))
                if not cal:
                    continue
                gap = (test.year * 12 + test.month) - (cal[0] * 12 + cal[1])
                if gap > months:
                    out.append(_warn(doc, "mau_thuan",
                                     f"Thiết bị dùng để thử {e.get('ma') or e.get('ten', '')}: hiệu chuẩn {e['hieu_chuan']}, "
                                     f"cách ngày thử {gap} tháng (quá {vnum(months)} tháng).",
                                     [["thiet_bi_thu", i, "hieu_chuan"]], key=f"{lim['id']}/{i}"))
    return out


def _month(text: str) -> tuple[int, int] | None:
    m = re.search(r"(?:(\d{1,2})[/.-])?(\d{1,2})[/.-](\d{4})", text)
    if not m:
        return None
    return int(m.group(3)), int(m.group(2))


# ---------- R2 thiếu thông tin ----------
def _check_missing(doc: dict, labels: dict, cores: dict, is_ct: bool) -> list[dict]:
    out = []
    for k in REQUIRED:
        if not D.field(doc, k):
            out.append(_warn(doc, "thieu_thong_tin", f"Thiếu {labels[k].lower()}.", [["fields", k]], page=1))
    devs = doc.get("thiet_bi", [])
    if not devs:
        out.append(_warn(doc, "thieu_thong_tin", "Không thấy số chế tạo của thiết bị nào.", page=1, key="thiet_bi"))
    for i, t in enumerate(devs):
        if not t["so_che_tao"]["gia_tri"].strip():
            who = f" pha {t['pha']}" if t.get("pha") else f" thiết bị thứ {i + 1}"
            out.append(_warn(doc, "thieu_thong_tin", f"Thiếu số chế tạo{who}.", [["thiet_bi", i, "so_che_tao"]]))
    if not doc.get("bang"):
        out.append(_warn(doc, "thieu_thong_tin", "Không đọc được bảng kết quả nào.", page=1, key="bang"))

    cells = list(_cells(doc))
    empty = [c for c in cells if c.col.get("loai") == "gia_tri" and c.text == ""]
    for (bi, ri), group in _group(empty).items():
        names = ", ".join(dict.fromkeys(c.col.get("ten", "") for c in group))
        out.append(_warn(doc, "thieu_thong_tin", f"{_loc(doc, bi, group[0].labels)}: ô {names} bị bỏ trống.",
                         [c.path for c in group], row=(bi, ri), key=f"trong/{bi}/{ri}"))

    for bi, b in enumerate(doc.get("bang", [])):
        g = b.get("gioi_han", "").strip()
        if g.endswith(":"):
            out.append(_warn(doc, "thieu_thong_tin", f"Bảng {b.get('muc', '')}: dòng \"{g}\" để trống.",
                             page=b.get("trang"), key=f"gioi_han/{bi}"))

    if is_ct:
        kinds = ("dien tro cach dien", "ti so bien", "dien tro mot chieu")
        slash = [c for c in cells if c.col.get("loai") == "gia_tri" and c.text == "/" and c.pha
                 and any(k in norm(doc["bang"][c.bi].get("ten", "")) for k in kinds)]
        primary = [c for c in slash if _is_primary(c.labels) and "cach dien" in norm(doc["bang"][c.bi].get("ten", ""))]
        for (bi, ri), group in _group(primary).items():
            out.append(_warn(doc, "thieu_thong_tin",
                             f"{_loc(doc, bi, group[0].labels)}: cuộn sơ cấp không có giá trị (ghi \"/\") ở pha "
                             f"{_phases(group)}.", [c.path for c in group], row=(bi, ri), key=f"so_cap/{bi}/{ri}"))
        has_core = [c for c in slash if not _is_primary(c.labels) and _core_exists(cores, c.core, c.pha)]
        for (bi, ri), group in _group(has_core).items():
            name = cores[group[0].core]["ten"]
            out.append(_warn(doc, "thieu_thong_tin",
                             f"{_loc(doc, bi, group[0].labels)}: không có giá trị (ghi \"/\") ở pha {_phases(group)} "
                             f"dù pha {_phases(group)} có cuộn {name}.", [c.path for c in group], row=(bi, ri),
                             key=f"cuon/{bi}/{ri}"))
    return out


# ---------- R3 mâu thuẫn ----------
def _temp_range(text: str) -> tuple[float, float] | None:
    m = re.search(r"(\d+(?:[.,]\d+)?)\s*±\s*(\d+(?:[.,]\d+)?)\s*°?\s*C", text or "")
    if m:
        a, d = float(m.group(1).replace(",", ".")), float(m.group(2).replace(",", "."))
        return a - d, a + d
    m = re.search(r"(\d+(?:[.,]\d+)?)\s*(?:-|–|÷|đến)\s*(\d+(?:[.,]\d+)?)\s*°\s*C", text or "")
    if m:
        return float(m.group(1).replace(",", ".")), float(m.group(2).replace(",", "."))
    return None


def _check_conflicts(doc: dict, cores: dict, is_ct: bool, has_r1: bool) -> list[dict]:
    out = []
    kl = D.normalize_conclusion(D.field(doc, "ket_luan"))
    if kl == "Đạt" and has_r1:
        out.append(_warn(doc, "mau_thuan", "Kết luận \"Đạt\" nhưng có giá trị vượt giới hạn.", [["fields", "ket_luan"]]))
    if kl == "Không đạt" and not has_r1:
        out.append(_warn(doc, "mau_thuan", "Kết luận \"Không đạt\" nhưng không có giá trị nào vượt giới hạn.",
                         [["fields", "ket_luan"]]))

    done = D.parse_date(D.field(doc, "ngay_thu_den")) or D.parse_date(D.field(doc, "ngay_thu_tu"))
    issued = D.parse_date(D.field(doc, "ngay_phat_hanh"))
    if done and issued and issued < done:
        out.append(_warn(doc, "mau_thuan", f"Ngày phát hành {_date_text(issued)} trước ngày thử xong {_date_text(done)}.",
                         [["fields", "ngay_phat_hanh"]]))
    start = D.parse_date(D.field(doc, "ngay_thu_tu"))
    for i, t in enumerate(doc.get("thiet_bi", [])):
        y = t["nam_san_xuat"]["gia_tri"].strip()
        if start and re.fullmatch(r"\d{4}", y) and int(y) > start.year:
            who = f"pha {t['pha']}" if t.get("pha") else t["so_che_tao"]["gia_tri"]
            out.append(_warn(doc, "mau_thuan", f"Năm sản xuất {who} là {y}, sau ngày thử {_date_text(start)}.",
                             [["thiet_bi", i, "nam_san_xuat"]]))

    env = _temp_range(D.field(doc, "moi_truong"))
    if env:
        for bi, b in enumerate(doc.get("bang", [])):
            m = re.search(r"(-?\d+(?:[.,]\d+)?)\s*°\s*C", b.get("dieu_kien", ""))
            if m and "±" not in b.get("dieu_kien", ""):
                t = float(m.group(1).replace(",", "."))
                if not env[0] <= t <= env[1]:
                    out.append(_warn(doc, "mau_thuan",
                                     f"Bảng {b.get('muc', '')}: nhiệt độ {vnum(t)} °C nằm ngoài điều kiện môi trường "
                                     f"{vnum(env[0])}–{vnum(env[1])} °C ghi ở phần đầu.", page=b.get("trang"),
                                     key=f"nhiet_do/{bi}"))

    if is_ct and cores:
        extra = [c for c in _cells(doc) if c.col.get("loai") == "gia_tri" and c.text not in ("", "/")
                 and _core_exists(cores, c.core, c.pha) is False]
        for (bi, ri), group in _group(extra).items():
            core = cores[group[0].core]
            has = ", ".join(sorted(core["cap"]))
            vals = ", ".join(f"{c.col.get('ten', '')} \"{c.text}\"" for c in group)
            out.append(_warn(doc, "mau_thuan",
                             f"{_loc(doc, bi, group[0].labels)}: có giá trị ở pha {_phases(group)} ({vals}) nhưng "
                             f"bảng đặc tính ghi cuộn {core['ten']} chỉ có ở pha {has}.", [c.path for c in group],
                             row=(bi, ri), key=f"cuon_thua/{bi}/{ri}"))
    return out


def _check_previous(doc: dict, ctx: Context, cores: dict) -> list[dict]:
    """Thông tin thiết bị khác với lần thử trước của cùng số chế tạo."""
    out = []
    hang = D.field(doc, "hang")
    for i, t in enumerate(doc.get("thiet_bi", [])):
        serial = t["so_che_tao"]["gia_tri"].strip()
        prev = ctx.previous(hang, serial) if serial else None
        if not prev or not prev.get("doc"):
            continue
        p_doc = prev["doc"]
        ref = f"biên bản {prev['so'] or prev['id']}" + (f", {_date_text(prev['ngay_tu'])}" if prev.get("ngay_tu") else "")
        pha = (t.get("pha") or "").strip().upper()
        who = f"Pha {pha} (số chế tạo {serial})" if pha else f"Thiết bị {serial}"
        diffs = []
        p_hang = D.field(p_doc, "hang")
        if hang and p_hang and norm(hang) != norm(p_hang):
            diffs.append((["fields", "hang"], f"hãng \"{hang}\", lần thử trước ghi \"{p_hang}\""))
        p_dev = next((x for x in p_doc.get("thiet_bi", []) if x["so_che_tao"]["gia_tri"].strip() == serial), None)
        y, py = t["nam_san_xuat"]["gia_tri"].strip(), (p_dev or {}).get("nam_san_xuat", {}).get("gia_tri", "").strip()
        if y and py and y != py:
            diffs.append((["thiet_bi", i, "nam_san_xuat"], f"năm sản xuất {y}, lần thử trước ghi {py}"))
        p_cores = _cores(p_doc)
        for n, c in cores.items():
            pc = p_cores.get(n)
            if not pc:
                continue
            if c["ti_so"] and pc["ti_so"] and norm(c["ti_so"]) != norm(pc["ti_so"]):
                diffs.append((["cuon_day", c["index"], "ti_so"],
                              f"tỉ số cuộn {c['ten']} \"{c['ti_so']}\", lần thử trước ghi \"{pc['ti_so']}\""))
            a, b = c["cap"].get(pha), pc["cap"].get(pha)
            if pha and a and b and _norm_class(a) != _norm_class(b):
                diffs.append((["cuon_day", c["index"], "cap"], f"cấp cuộn {c['ten']} là {a}, lần thử trước ghi {b}"))
        if diffs:
            out.append(_warn(doc, "mau_thuan", f"{who}: " + "; ".join(d for _, d in diffs) + f" ({ref}).",
                             [p for p, _ in diffs], link=prev["id"], key=f"truoc/{i}"))
    return out


# ---------- R4 trùng, R5 không chắc ----------
def _check_duplicates(doc: dict, ctx: Context) -> list[dict]:
    out = []
    so = norm(D.field(doc, "so_bien_ban"))
    start = D.parse_date(D.field(doc, "ngay_thu_tu"))
    serials = {s for s in (t["so_che_tao"]["gia_tri"].strip() for t in doc.get("thiet_bi", [])) if s}
    for o in ctx.others:
        why = ""
        if so and norm(o.get("so")) == so:
            why = "cùng số biên bản"
        else:
            same = serials & set(o.get("serials") or [])
            if same and start and o.get("ngay_tu") == start:
                why = f"cùng số chế tạo {', '.join(sorted(same))} và ngày bắt đầu thử"
        if why:
            up = o["uploaded_at"].strftime("%d/%m/%Y") if o.get("uploaded_at") else ""
            out.append(_warn(doc, "trung_lap",
                             f"Có thể trùng với biên bản {o.get('so') or o.get('file_name', '')} tải lên ngày {up} ({why}).",
                             [["fields", "so_bien_ban"]], link=o["id"], key=f"trung/{o['id']}"))
    return out


def _check_unsure(doc: dict, labels: dict) -> list[dict]:
    out = []
    for k, v in doc.get("fields", {}).items():
        if not v.get("chac", True):
            out.append(_warn(doc, "doc_khong_chac", f"{labels.get(k, k)}: AI đọc không chắc \"{v['gia_tri']}\".",
                             [["fields", k]]))
    for i, t in enumerate(doc.get("thiet_bi", [])):
        for k, name in (("so_che_tao", "số chế tạo"), ("nam_san_xuat", "năm sản xuất")):
            if not t[k].get("chac", True):
                who = f" pha {t['pha']}" if t.get("pha") else ""
                out.append(_warn(doc, "doc_khong_chac", f"Thiết bị{who}, {name}: AI đọc không chắc \"{t[k]['gia_tri']}\".",
                                 [["thiet_bi", i, k]]))
    for i, x in enumerate(doc.get("dac_tinh_khac", [])):
        if not x["gia_tri"].get("chac", True):
            out.append(_warn(doc, "doc_khong_chac", f"{x['ten']}: AI đọc không chắc \"{x['gia_tri']['gia_tri']}\".",
                             [["dac_tinh_khac", i, "gia_tri"]]))
    unsure = [c for c in _cells(doc) if not _node(doc, c.path).get("chac", True)]
    for (bi, ri), group in _group(unsure).items():
        vals = ", ".join(f"{c.col.get('ten', '')}{' pha ' + c.pha if c.col.get('pha') else ''} \"{c.text}\""
                         for c in group)
        out.append(_warn(doc, "doc_khong_chac", f"{_loc(doc, bi, group[0].labels)}: AI đọc không chắc {vals}.",
                         [c.path for c in group], key=f"khong_chac/{bi}/{ri}"))
    return out


# ---------- Tổng hợp ----------
def check(doc: dict | None, ctx: Context) -> list[dict]:
    """Mọi cảnh báo của một biên bản; Lỗi trước, rồi theo trang."""
    if not doc:
        return []
    labels = D.FIELD_LABELS
    cores = _cores(doc)
    is_ct = _is_ct(doc)
    limit_warnings = _check_limits(doc, ctx, cores) + _check_external(doc, ctx)
    has_r1 = any(w["rule"] == "vuot_gioi_han" for w in limit_warnings)
    out = (limit_warnings + _check_missing(doc, labels, cores, is_ct) + _check_conflicts(doc, cores, is_ct, has_r1)
           + _check_previous(doc, ctx, cores) + _check_duplicates(doc, ctx) + _check_unsure(doc, labels))
    seen, unique = set(), []
    for w in out:
        if w["id"] not in seen:
            seen.add(w["id"])
            unique.append(w)
    return sorted(unique, key=lambda w: (w["level"] != "loi", w["page"] or 99))
