"""Đọc biên bản bằng Claude: chuyển trang PDF thành ảnh, gửi kèm hướng dẫn, nhận dữ liệu theo khuôn."""
import base64
import json
import math
import os
from contextlib import contextmanager
from pathlib import Path

import anthropic
import pymupdf
from dotenv import dotenv_values, load_dotenv

from app import doc as D

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(ENV_FILE, encoding="utf-8-sig")


def reload_settings() -> None:
    """Đọc lại khóa và tên model trong .env: dán khóa mới vào là dùng được, không cần bật lại ứng dụng."""
    if not ENV_FILE.is_file():
        return
    values = dotenv_values(ENV_FILE, encoding="utf-8-sig")
    for k in ("ANTHROPIC_API_KEY", "ANTHROPIC_MODEL", "ANTHROPIC_BASE_URL"):
        if values.get(k) is not None:
            os.environ[k] = values[k]

PAGES_PER_REQUEST = 6  # biên bản dài thì gửi theo nhóm trang


class AIError(Exception):
    """Lỗi có lời báo dễ hiểu cho người dùng."""


MSG_NO_NETWORK = "Chưa đọc được biên bản vì không kết nối được dịch vụ AI. File đã được lưu, bấm Đọc lại khi có mạng."
MSG_DENIED = "Dịch vụ AI từ chối yêu cầu (hết hạn mức hoặc khóa không đúng). Báo người quản trị máy chủ."
MSG_BUSY = "Dịch vụ AI đang quá tải. File đã được lưu, bấm Đọc lại sau ít phút."
MSG_NO_KEY = "Máy chủ chưa có khóa dịch vụ AI. Báo người quản trị máy chủ dán khóa vào file .env."
MSG_BAD_MODEL = "Tên model AI trong file .env không đúng. Báo người quản trị máy chủ."
MSG_BAD_PDF = "File PDF bị hỏng hoặc có mật khẩu, không mở được."
MSG_BAD_ANSWER = "AI trả về dữ liệu không đọc được. Bấm Đọc lại để thử lần nữa."


def model_name() -> str:
    return os.getenv("ANTHROPIC_MODEL") or "claude-sonnet-5-5"


# ---------- Ảnh trang ----------
def _limits(model: str) -> tuple[int, int]:
    """Giới hạn ảnh mà model xử lý không cần thu nhỏ (cạnh dài, số ô 28×28)."""
    high_res = any(model.startswith(p) for p in (
        "claude-fable", "claude-mythos", "claude-opus-5", "claude-sonnet-5", "claude-haiku-5",
        "claude-opus-4-7", "claude-opus-4-8"))
    return (2576, 4784) if high_res else (1568, 1568)


def fit_size(width: int, height: int, max_edge: int, max_tokens: int) -> tuple[int, int]:
    """Cỡ ảnh lớn nhất (giữ tỉ lệ) mà model nhận nguyên vẹn, để tọa độ AI trả về khớp ảnh đã gửi."""
    def fits(w, h):
        return (math.ceil(w / 28) * 28 <= max_edge and math.ceil(h / 28) * 28 <= max_edge
                and math.ceil(w / 28) * math.ceil(h / 28) <= max_tokens)
    if fits(width, height):
        return width, height
    if height > width:
        h, w = fit_size(height, width, max_edge, max_tokens)
        return w, h
    aspect = width / height
    lo, hi = 1, width
    while lo + 1 < hi:
        mid = (lo + hi) // 2
        if fits(mid, max(round(mid / aspect), 1)):
            lo = mid
        else:
            hi = mid
    return lo, max(round(lo / aspect), 1)


def render_pages(pdf_path: Path, model: str) -> list[tuple[bytes, int, int]]:
    """Mỗi trang thành ảnh PNG đúng cỡ model xử lý. Trả về (ảnh, rộng, cao)."""
    max_edge, max_tokens = _limits(model)
    try:
        pdf = pymupdf.open(pdf_path)
    except Exception as e:  # file hỏng
        raise AIError(MSG_BAD_PDF) from e
    if pdf.needs_pass:
        raise AIError(MSG_BAD_PDF)
    out = []
    with pdf:
        for page in pdf:
            big_w, big_h = page.rect.width * 300 / 72, page.rect.height * 300 / 72
            w, h = fit_size(round(big_w), round(big_h), max_edge, max_tokens)
            scale = w / page.rect.width
            pix = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
            # Làm tròn có thể lệch 1 điểm ảnh: thu nhỏ thêm chút nếu vượt giới hạn
            while (pix.width, pix.height) != fit_size(pix.width, pix.height, max_edge, max_tokens):
                scale *= 0.995
                pix = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
            out.append((pix.tobytes("png"), pix.width, pix.height))
    return out


def page_count(pdf_path: Path) -> int:
    try:
        with pymupdf.open(pdf_path) as pdf:
            return pdf.page_count
    except Exception as e:
        raise AIError(MSG_BAD_PDF) from e


# ---------- Hướng dẫn cho AI ----------
SYSTEM = """Bạn đọc biên bản thử nghiệm thiết bị điện (bản scan, tiếng Việt kèm tiếng Anh) và chép lại đúng nội dung vào khuôn dữ liệu.

Nguyên tắc:
- Chép nguyên văn như trên giấy, không tính toán, không sửa, không đoán. Số giữ đúng cách ghi (ví dụ "2.11", "-0.07", "600/0.9993").
- Ô ghi "/" thì ghi "/". Ô bỏ trống thì ghi "". Không có mục nào thì để danh sách rỗng.
- Ngày ghi dạng dd/mm/yyyy (ví dụ "03/07/2024"). Khoảng ngày thử thì tách ngay_thu_tu và ngay_thu_den.
- ket_luan ghi "Đạt" hoặc "Không đạt" theo ô được đánh dấu; không rõ thì "".
- trang là số trang trong cả biên bản (ghi ở nhãn trước mỗi ảnh). khung là [x0, y0, x1, y1] tính bằng điểm ảnh trên ảnh của trang đó, gốc ở góc trên trái, bao sát chữ của giá trị.
- chac = false khi chữ mờ, bị dấu hoặc chữ ký đè, hoặc bạn không chắc đã đọc đúng.

Cách điền:
- thong_tin: mỗi mục một dòng với khoa tương ứng. loai_thiet_bi là tên thiết bị bằng tiếng Việt (ví dụ "Máy biến dòng điện"). hang là hãng sản xuất, kieu là kiểu/loại (Type).
- thiet_bi: mỗi pha (A, B, C) hoặc mỗi thiết bị có số chế tạo riêng là một dòng, kèm năm sản xuất của đúng pha đó. Thiết bị không chia pha thì pha = "".
- dac_tinh_khac: các đặc tính kỹ thuật khác chưa có chỗ trong thong_tin.
- cuon_day: bảng cuộn dây (nếu có). Cấp chính xác ghi riêng cho từng pha; ô như "0.2 (pha A, B)/5P20 (pha C)" thì tách thành A: 0.2, B: 0.2, C: 5P20; cuộn chỉ có ở một số pha thì chỉ ghi các pha đó.
- thiet_bi_thu: bảng thiết bị/chuẩn dùng để thử.
- kiem_tra_ngoai: các hạng mục kiểm tra bên ngoài, ket_qua là "Tốt" hoặc "Không" theo ô được đánh dấu.
- bang: mỗi bảng kết quả đo một mục, theo đúng thứ tự trong biên bản. muc là số mục (ví dụ "11.3"), ten là tên phép thử bằng tiếng Việt, dieu_kien là điều kiện ghi kèm (ví dụ "Nhiệt độ 27 °C"), gioi_han là câu giới hạn/tiêu chuẩn chấp nhận in kèm bảng (nguyên văn; dòng "giá trị cho phép" bỏ trống thì chép cả phần để trống).
  - cot: các cột của bảng. loai = "nhan" cho cột tên/mô tả (sơ đồ đo, cuộn dây, pha...), "gia_tri" cho cột chứa kết quả đo. Cột giá trị theo pha thì ghi pha (A/B/C). don_vi là đơn vị của cột (ví dụ "GΩ", "%", "Ω", "V", "mA"), không có thì "".
  - dong: mỗi dòng của bảng, o có đúng số ô bằng số cột. Ô gộp nhiều dòng (ví dụ cột Phase) thì chép giá trị vào từng dòng. Dòng thuộc một pha thì ghi pha của dòng.
  - Bảng kéo sang trang sau vẫn là một bảng; mỗi ô ghi đúng trang của ô đó.

Trả lời bằng đúng một đối tượng JSON theo khuôn (JSON Schema) dưới đây, đủ mọi trường, không viết gì khác ngoài JSON:
""" + json.dumps(D.AI_SCHEMA, ensure_ascii=False)


def parse_answer(text: str) -> dict:
    """Lấy đối tượng JSON trong câu trả lời (bỏ phần rào ``` nếu có) và đưa về đúng khuôn."""
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end <= start:
        raise AIError(MSG_BAD_ANSWER)
    try:
        data = json.loads(text[start:end + 1])
    except json.JSONDecodeError as e:
        raise AIError(MSG_BAD_ANSWER) from e
    if not isinstance(data, dict):
        raise AIError(MSG_BAD_ANSWER)
    return D.coerce(data)


def _content(images: list[tuple[bytes, int, int]], first_page: int, total: int) -> list[dict]:
    blocks = []
    for i, (png, w, h) in enumerate(images):
        blocks.append({"type": "text", "text": f"Trang {first_page + i}/{total} (ảnh {w}×{h} điểm ảnh):"})
        blocks.append({"type": "image", "source": {
            "type": "base64", "media_type": "image/png", "data": base64.standard_b64encode(png).decode()}})
    blocks.append({"type": "text", "text": "Chép nội dung các trang trên vào khuôn dữ liệu."})
    return blocks


def prepare_env() -> None:
    """Đọc lại .env; dòng rỗng thì dùng mặc định, không dùng giá trị rỗng."""
    reload_settings()
    for k in ("ANTHROPIC_API_KEY", "ANTHROPIC_BASE_URL"):
        if not os.getenv(k, "").strip():
            os.environ.pop(k, None)


@contextmanager
def ai_errors(no_network: str = MSG_NO_NETWORK, busy: str = MSG_BUSY, bad_request: str = "Dịch vụ AI không nhận yêu cầu này"):
    """Đổi lỗi của dịch vụ AI thành lời báo dễ hiểu (đọc biên bản và chatbot dùng chung)."""
    try:
        yield
    except anthropic.NotFoundError as e:
        raise AIError(MSG_BAD_MODEL) from e
    except (anthropic.AuthenticationError, anthropic.PermissionDeniedError, anthropic.PaymentRequiredError) as e:
        raise AIError(MSG_DENIED) from e
    except (anthropic.RateLimitError, anthropic.OverloadedError, anthropic.InternalServerError,
            anthropic.ServiceUnavailableError, anthropic.GatewayTimeoutError) as e:
        raise AIError(busy) from e
    except anthropic.BadRequestError as e:
        text = str(e).lower()
        if "credit" in text or "billing" in text or "balance" in text:
            raise AIError(MSG_DENIED) from e
        if "model" in text:
            raise AIError(MSG_BAD_MODEL) from e
        raise AIError(f"{bad_request}: {getattr(e, 'message', e)}") from e
    except anthropic.APIStatusError as e:
        raise AIError(busy if e.status_code >= 500 else MSG_DENIED) from e
    except (anthropic.APIConnectionError, anthropic.APITimeoutError) as e:
        raise AIError(no_network) from e
    except anthropic.AnthropicError as e:  # chưa có khóa
        raise AIError(MSG_NO_KEY) from e
    except TypeError as e:  # thư viện báo thiếu khóa bằng TypeError
        if "authentication" in str(e).lower():
            raise AIError(MSG_NO_KEY) from e
        raise


def call_claude(content: list[dict]) -> dict:
    """Gọi Claude một lần, trả về JSON theo AI_SCHEMA. Test thay hàm này bằng câu trả lời lưu sẵn."""
    prepare_env()
    model = model_name()
    with ai_errors(bad_request="Dịch vụ AI không nhận biên bản này"):
        client = anthropic.Anthropic(timeout=600, max_retries=2)
        params = dict(
            model=model, max_tokens=64000, system=SYSTEM,
            messages=[{"role": "user", "content": content}],
            # Khuôn dữ liệu nằm trong hướng dẫn, không ép bằng json_schema: khuôn quá lớn, dịch vụ từ chối
            output_config={"effort": "high"},
        )
        # Model đời mới: nếu bộ lọc an toàn từ chối nhầm, dịch vụ tự chuyển sang model dự phòng
        if model.startswith(("claude-sonnet-5-5", "claude-opus-5", "claude-fable-5")):
            stream = client.beta.messages.stream(**params, betas=["server-side-fallback-2026-07-01"], fallbacks="default")
        else:
            stream = client.messages.stream(**params)
        with stream as s:
            msg = s.get_final_message()

    if msg.stop_reason == "refusal":
        raise AIError("Dịch vụ AI từ chối đọc biên bản này. Hãy kiểm tra lại file hoặc nhập tay.")
    if msg.stop_reason == "max_tokens":
        raise AIError("Biên bản quá dài, AI chưa chép hết trong một lần. Báo người quản trị máy chủ.")
    text = "".join(b.text for b in msg.content if b.type == "text")
    return parse_answer(text)


def read_report(pdf_path: Path) -> tuple[dict, int]:
    """Đọc cả biên bản. Trả về (dữ liệu đã chuẩn hóa, số trang)."""
    images = render_pages(pdf_path, model_name())
    total = len(images)
    if total == 0:
        raise AIError(MSG_BAD_PDF)
    parts = []
    for start in range(0, total, PAGES_PER_REQUEST):
        chunk = images[start:start + PAGES_PER_REQUEST]
        raw = call_claude(_content(chunk, start + 1, total))
        sizes = {start + 1 + i: (w, h) for i, (_, w, h) in enumerate(chunk)}
        parts.append(D.normalize(raw, sizes))
    return D.merge(parts), total
