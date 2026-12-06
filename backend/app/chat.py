"""Chatbot hỏi đáp (F17): AI tra cứu qua các công cụ chỉ đọc biên bản đã xác nhận, trả lời kèm biên bản nguồn."""
import json
import re
from datetime import date

import anthropic
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import ai, doc as D
from app.devices import _belongs
from app.models import DA_XAC_NHAN, Device, Measurement, Report
from app.rules import norm

MSG_NO_NETWORK = ("Chưa trả lời được vì không kết nối được dịch vụ AI. Các trang khác vẫn dùng bình thường, "
                  "bạn hỏi lại sau ít phút.")
MSG_BUSY = "Dịch vụ AI đang quá tải nên chưa trả lời được. Bạn hỏi lại sau ít phút."
MSG_REFUSED = "AI không trả lời câu hỏi này. Bạn thử hỏi cách khác."
MSG_TOO_LONG = "Câu hỏi cần tra cứu quá nhiều. Bạn hỏi cụ thể hơn, ví dụ ghi rõ tháng, năm hoặc số chế tạo."
MAX_STEPS = 8
MAX_HISTORY = 12
LEVEL = {"loi": "Lỗi", "can_xem": "Cần xem"}
RULE = {"vuot_gioi_han": "Vượt giới hạn", "thieu_thong_tin": "Thiếu thông tin", "mau_thuan": "Mâu thuẫn",
        "trung_lap": "Có thể trùng", "doc_khong_chac": "AI đọc không chắc"}

SYSTEM = """Bạn là trợ lý tra cứu sổ biên bản thử nghiệm thiết bị điện của một đơn vị điện lực.
Người hỏi là cán bộ kỹ thuật, không phải người lập trình.

Quy tắc:
- Chỉ trả lời từ dữ liệu lấy được qua các công cụ. Các công cụ chỉ chứa biên bản đã xác nhận. Không đoán, không dùng hiểu biết bên ngoài để nêu số liệu. Không tìm thấy thì nói rõ là không có trong các biên bản đã xác nhận.
- Hôm nay là {today}. "Tháng 7" hay một tháng bất kỳ hiểu theo ngày bắt đầu thử. Người hỏi không ghi năm thì tìm tháng đó ở mọi năm (chỉ truyền "thang") và nói rõ năm trong câu trả lời.
- Cảnh báo gắn với từng biên bản. Khi nói thiết bị nào có cảnh báo, nêu thiết bị (hãng, số chế tạo, pha) mà cảnh báo nói tới, nội dung chính của cảnh báo và mức (Lỗi hoặc Cần xem).
- Mỗi lần nhắc tới một biên bản hoặc số liệu lấy từ biên bản, ghi ngay sau đó mã nguồn dạng [[bb:ID]], ID là số "id" công cụ trả về. Câu trả lời có số liệu thì phải có ít nhất một mã nguồn.
- Trả lời bằng tiếng Việt, ngắn gọn, đời thường. Số theo kiểu Việt Nam (2,11; −0,07), ngày dd/mm/yyyy. Không dùng bảng hay định dạng phức tạp; liệt kê thì dùng dòng bắt đầu bằng "- ".
- Bạn không sửa được dữ liệu. Người hỏi muốn sửa thì hướng dẫn mở biên bản trong ứng dụng."""

_DATE = {"type": "string", "description": "Ngày dạng YYYY-MM-DD, so với ngày bắt đầu thử"}
TOOLS = [
    {
        "name": "tim_bien_ban",
        "description": "Tìm biên bản đã xác nhận theo ngày thử, tháng, loại thiết bị, vị trí, số chế tạo, kết luận, cảnh báo. "
                       "Trả về tổng số và tối đa 40 biên bản, mỗi biên bản kèm thiết bị và các cảnh báo.",
        "input_schema": {"type": "object", "properties": {
            "tu_ngay": _DATE, "den_ngay": _DATE,
            "thang": {"type": "integer", "description": "Tháng bắt đầu thử, 1–12"},
            "nam": {"type": "integer", "description": "Năm bắt đầu thử"},
            "loai_thiet_bi": {"type": "string", "description": "Một phần tên loại, ví dụ 'biến dòng'"},
            "vi_tri": {"type": "string", "description": "Một phần vị trí / ngăn lộ"},
            "so_che_tao": {"type": "string"},
            "ket_luan": {"type": "string", "enum": ["Đạt", "Không đạt"]},
            "co_canh_bao": {"type": "boolean", "description": "true: chỉ biên bản có cảnh báo; false: chỉ biên bản không có"},
            "muc_canh_bao": {"type": "string", "enum": ["loi", "can_xem"], "description": "Chỉ biên bản có cảnh báo mức này"},
            "tu_khoa": {"type": "string", "description": "Tìm trong số biên bản, khách hàng, nơi thử nghiệm, nội dung cảnh báo"},
        }},
    },
    {
        "name": "xem_bien_ban",
        "description": "Xem đầy đủ một biên bản đã xác nhận: thông tin chung, thiết bị, cuộn dây, thiết bị dùng để thử, "
                       "kiểm tra bên ngoài, mọi giá trị đo và cảnh báo.",
        "input_schema": {"type": "object", "properties": {"id": {"type": "integer"}}, "required": ["id"]},
    },
    {
        "name": "tim_ket_qua_do",
        "description": "Tìm giá trị đo trong các biên bản đã xác nhận. Lọc theo từ khóa (tên phép thử, hạng mục như cuộn dây "
                       "hoặc sơ đồ đo, đại lượng), số chế tạo (chỉ lấy giá trị của đúng thiết bị đó), pha, ngày thử, loại thiết bị. "
                       "Trả về tối đa 300 giá trị.",
        "input_schema": {"type": "object", "properties": {
            "tu_khoa": {"type": "string", "description": "Các từ đều phải có, ví dụ 'cách điện' hoặc '1S1-1S2 sai số'"},
            "so_che_tao": {"type": "string"}, "pha": {"type": "string"},
            "tu_ngay": _DATE, "den_ngay": _DATE,
            "loai_thiet_bi": {"type": "string"},
        }},
    },
    {
        "name": "danh_sach_thiet_bi",
        "description": "Danh mục thiết bị (mỗi pha một thiết bị) có biên bản đã xác nhận, kèm các lần thử. "
                       "Lọc theo loại, vị trí, số chế tạo.",
        "input_schema": {"type": "object", "properties": {
            "loai_thiet_bi": {"type": "string"}, "vi_tri": {"type": "string"}, "so_che_tao": {"type": "string"},
        }},
    },
]


class ToolError(Exception):
    pass


# ---------- Công cụ tra cứu (chỉ đọc, chỉ biên bản đã xác nhận) ----------
def _has(text: str | None, part: str | None) -> bool:
    return not part or norm(part) in norm(text)


def _day(x: str | None, name: str) -> date | None:
    if not x:
        return None
    try:
        return date.fromisoformat(x)
    except ValueError as e:
        raise ToolError(f"{name} phải có dạng YYYY-MM-DD") from e


def _confirmed(db: Session):
    return db.scalars(select(Report).where(Report.status == DA_XAC_NHAN).order_by(Report.ngay_tu, Report.id))


def _in_dates(r: Report, a: dict) -> bool:
    tu, den = _day(a.get("tu_ngay"), "tu_ngay"), _day(a.get("den_ngay"), "den_ngay")
    try:
        thang, nam = int(a.get("thang") or 0), int(a.get("nam") or 0)
    except (TypeError, ValueError) as e:
        raise ToolError("thang và nam phải là số") from e
    d = r.ngay_tu
    if (tu or den or thang or nam) and d is None:
        return False
    return not ((tu and d < tu) or (den and d > den) or (thang and d.month != thang) or (nam and d.year != nam))


def _warnings(r: Report) -> list[dict]:
    return [{"muc": LEVEL.get(w.get("level"), w.get("level")), "loai": RULE.get(w.get("rule"), w.get("rule")),
             "noi_dung": w.get("text"), "trang": w.get("page")} for w in r.warnings or []]


def _devices_of(r: Report) -> list[dict]:
    return [{"pha": t.get("pha", ""), "so_che_tao": t["so_che_tao"]["gia_tri"], "nam_san_xuat": t["nam_san_xuat"]["gia_tri"]}
            for t in (r.doc or {}).get("thiet_bi", [])]


def _brief(r: Report) -> dict:
    return {"id": r.id, "so": r.so, "ngay_thu_tu": r.ngay_tu and r.ngay_tu.isoformat(),
            "ngay_thu_den": r.ngay_den and r.ngay_den.isoformat(), "loai": r.loai, "vi_tri": r.vi_tri, "hang": r.hang,
            "thiet_bi": _devices_of(r), "ket_luan": r.ket_luan, "canh_bao": _warnings(r)}


def tim_bien_ban(db: Session, a: dict) -> dict:
    out = []
    for r in _confirmed(db):
        if not _in_dates(r, a) or not _has(r.loai, a.get("loai_thiet_bi")) or not _has(r.vi_tri, a.get("vi_tri")):
            continue
        if a.get("so_che_tao") and not any(_has(s, a["so_che_tao"]) for s in r.serials or []):
            continue
        if a.get("ket_luan") and norm(r.ket_luan) != norm(a["ket_luan"]):
            continue
        w = r.warnings or []
        if a.get("co_canh_bao") is not None and bool(w) != a["co_canh_bao"]:
            continue
        if a.get("muc_canh_bao") and not any(x.get("level") == a["muc_canh_bao"] for x in w):
            continue
        if a.get("tu_khoa"):
            hay = " ".join([r.so or "", D.field(r.doc, "khach_hang"), D.field(r.doc, "noi_thu_nghiem"),
                            *[x.get("text", "") for x in w]])
            if not _has(hay, a["tu_khoa"]):
                continue
        out.append(_brief(r))
    return {"tong": len(out), "bien_ban": out[:40]}


def xem_bien_ban(db: Session, a: dict) -> dict:
    r = db.get(Report, a.get("id") or 0)
    if r is None or r.status != DA_XAC_NHAN:
        raise ToolError("Không có biên bản đã xác nhận với id này.")
    doc = r.doc or {}
    return {
        **_brief(r),
        "thong_tin": {D.FIELD_LABELS[k]: v["gia_tri"] for k, v in doc.get("fields", {}).items()
                      if k in D.FIELD_LABELS and v.get("gia_tri")},
        "dac_tinh_khac": {x["ten"]: x["gia_tri"]["gia_tri"] for x in doc.get("dac_tinh_khac", [])},
        "cuon_day": [{"ten": c["ten"], "ti_so": c["ti_so"], "cong_suat": c["cong_suat"],
                      "cap": {x["pha"] or "mọi pha": x["cap"] for x in c["cap"]}} for c in doc.get("cuon_day", [])],
        "thiet_bi_dung_de_thu": [{k: t[k] for k in ("ma", "ten", "hang", "hieu_chuan")} for t in doc.get("thiet_bi_thu", [])],
        "kiem_tra_ben_ngoai": {x["hang_muc"]: x["ket_qua"] for x in doc.get("kiem_tra_ngoai", [])},
        "bang_ket_qua": [{"muc": b["muc"], "ten": b["ten"], "dieu_kien": b["dieu_kien"], "gioi_han_ghi_trong_bien_ban": b["gioi_han"]}
                         for b in doc.get("bang", [])],
        "gia_tri_do": [_value_row(m) for m in D.measurements(doc)],
    }


def _value_row(m: dict) -> str:
    return " | ".join(x for x in (f"{m['bang_muc']} {m['bang_ten']}".strip(), m["hang_muc"], m["pha"] and f"pha {m['pha']}",
                                  m["dai_luong"], f"{m['text']} {m['don_vi']}".strip()) if x)


def tim_ket_qua_do(db: Session, a: dict) -> dict:
    words = [w for w in norm(a.get("tu_khoa")).split() if w]
    serial = (a.get("so_che_tao") or "").strip()
    devices = list(db.scalars(select(Device))) if serial else []
    devices = [d for d in devices if _has(d.serial, serial)]
    if serial and not devices:
        return {"tong": 0, "gia_tri": [], "ghi_chu": "Không có thiết bị với số chế tạo này."}
    out = []
    for r in _confirmed(db):
        if not _in_dates(r, a) or not _has(r.loai, a.get("loai_thiet_bi")):
            continue
        mine = [d for d in devices if any(l.report_id == r.id for l in d.report_links)]
        if serial and not mine:
            continue
        single = len(r.device_links) <= 1
        for m in r.measurements:
            if mine and not any(_belongs(m, d, single) for d in mine):
                continue
            if a.get("pha") and norm(m.pha) != norm(a["pha"]):
                continue
            hay = norm(" ".join([m.bang_muc, m.bang_ten, m.hang_muc, m.dai_luong]))
            if any(w not in hay for w in words):
                continue
            out.append({"bien_ban_id": r.id, "so": r.so, "ngay_thu": r.ngay_tu and r.ngay_tu.isoformat(),
                        "bang": f"{m.bang_muc} {m.bang_ten}".strip(), "hang_muc": m.hang_muc, "pha": m.pha,
                        "dai_luong": m.dai_luong, "gia_tri": m.text, "don_vi": m.don_vi})
    return {"tong": len(out), "gia_tri": out[:300]}


def danh_sach_thiet_bi(db: Session, a: dict) -> dict:
    out = []
    for d in db.scalars(select(Device).order_by(Device.vi_tri, Device.serial)):
        if not (_has(d.loai, a.get("loai_thiet_bi")) and _has(d.vi_tri, a.get("vi_tri")) and _has(d.serial, a.get("so_che_tao"))):
            continue
        tests = sorted((l.report for l in d.report_links if l.report.status == DA_XAC_NHAN),
                       key=lambda r: r.ngay_tu or date.min)
        if tests:
            out.append({"hang": d.hang, "so_che_tao": d.serial, "loai": d.loai, "pha": d.pha, "vi_tri": d.vi_tri,
                        "nam_san_xuat": d.nam, "kieu": d.kieu, "dien_ap": d.dien_ap,
                        "lan_thu": [{"id": r.id, "so": r.so, "ngay_thu": r.ngay_tu and r.ngay_tu.isoformat(),
                                     "ket_luan": r.ket_luan, "so_canh_bao": len(r.warnings or [])} for r in tests]})
    return {"tong": len(out), "thiet_bi": out[:100]}


HANDLERS = {"tim_bien_ban": tim_bien_ban, "xem_bien_ban": xem_bien_ban,
            "tim_ket_qua_do": tim_ket_qua_do, "danh_sach_thiet_bi": danh_sach_thiet_bi}


def run_tool(db: Session, name: str, args: dict) -> tuple[str, bool]:
    """Chạy một công cụ; trả về (kết quả JSON, có lỗi không)."""
    fn = HANDLERS.get(name)
    if fn is None:
        return f"Không có công cụ {name}.", True
    try:
        return json.dumps(fn(db, args or {}), ensure_ascii=False), False
    except ToolError as e:
        return str(e), True


# ---------- Gọi AI ----------
def _block(b) -> dict | None:
    """Khối nội dung AI trả về, ở dạng gửi lại được trong lượt sau."""
    t = b.type
    if t == "text":
        return {"type": "text", "text": b.text}
    if t == "tool_use":
        return {"type": "tool_use", "id": b.id, "name": b.name, "input": b.input}
    if t == "thinking":
        return {"type": "thinking", "thinking": b.thinking, "signature": b.signature}
    if t == "redacted_thinking":
        return {"type": "redacted_thinking", "data": b.data}
    return None


def call_chat(system: str, messages: list[dict]) -> dict:
    """Một lượt gọi Claude. Trả về {"stop_reason", "content": [khối]}. Test thay hàm này bằng câu trả lời lưu sẵn."""
    ai.prepare_env()
    with ai.ai_errors(no_network=MSG_NO_NETWORK, busy=MSG_BUSY, bad_request="Dịch vụ AI không nhận câu hỏi này"):
        client = anthropic.Anthropic(timeout=180, max_retries=2)
        msg = client.messages.create(model=ai.model_name(), max_tokens=16000, system=system, tools=TOOLS,
                                     messages=messages, thinking={"type": "adaptive"},
                                     output_config={"effort": "medium"})
    return {"stop_reason": msg.stop_reason, "content": [x for x in map(_block, msg.content) if x]}


# ---------- Hỏi đáp ----------
_MARK = re.compile(r"\s*\[\[\s*bb\s*:\s*(\d+)\s*\]\]", re.IGNORECASE)


def _sources(db: Session, text: str, seen: set[int]) -> tuple[str, list[dict]]:
    """Bỏ mã nguồn khỏi câu trả lời; chỉ giữ biên bản có thật và đã xác nhận."""
    ids = list(dict.fromkeys(int(x) for x in _MARK.findall(text)))
    clean = _MARK.sub("", text).strip()
    rows = {r.id: r for r in db.scalars(select(Report).where(Report.status == DA_XAC_NHAN))}
    keep = [i for i in ids if i in rows]
    if not keep:  # AI quên ghi mã nguồn: tìm số biên bản đã tra được có nhắc trong câu trả lời
        keep = [i for i in sorted(seen) if i in rows and rows[i].so and rows[i].so in clean]
    return clean, [{"report_id": i, "so": rows[i].so or rows[i].file_name} for i in keep]


def _ids_in(result: str) -> set[int]:
    return {int(x) for x in re.findall(r'"(?:id|bien_ban_id)": (\d+)', result)}


def ask(db: Session, history: list[dict]) -> dict:
    """history: [{role: user|assistant, text}], câu cuối là câu hỏi mới."""
    msgs = [{"role": m["role"], "content": m["text"]} for m in history[-MAX_HISTORY:]
            if m.get("role") in ("user", "assistant") and (m.get("text") or "").strip()]
    while msgs and msgs[0]["role"] != "user":
        msgs.pop(0)
    if not msgs or msgs[-1]["role"] != "user":
        raise ai.AIError("Bạn hãy nhập câu hỏi.")
    system = SYSTEM.format(today=date.today().strftime("%d/%m/%Y"))
    seen: set[int] = set()
    for _ in range(MAX_STEPS):
        res = call_chat(system, msgs)
        stop, content = res["stop_reason"], res["content"]
        if stop == "refusal":
            raise ai.AIError(MSG_REFUSED)
        calls = [b for b in content if b["type"] == "tool_use"]
        if stop != "tool_use" or not calls:
            text = "\n".join(b["text"] for b in content if b["type"] == "text").strip()
            if not text:
                raise ai.AIError(MSG_REFUSED)
            text, sources = _sources(db, text, seen)
            return {"text": text, "sources": sources}
        msgs.append({"role": "assistant", "content": content})
        results = []
        for b in calls:
            out, err = run_tool(db, b["name"], b.get("input") or {})
            seen |= _ids_in(out)
            results.append({"type": "tool_result", "tool_use_id": b["id"], "content": out, **({"is_error": True} if err else {})})
        msgs.append({"role": "user", "content": results})
    raise ai.AIError(MSG_TOO_LONG)
