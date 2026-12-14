"""Đăng nhập, phiên đăng nhập và tài khoản. Không chia quyền: ai đăng nhập cũng làm được mọi việc."""
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import LoginSession, User

COOKIE = "sbb_phien"
SESSION_DAYS = 7  # không dùng 7 ngày thì phải đăng nhập lại
MAX_WRONG = 5  # sai liên tiếp từng này lần thì chặn
BLOCK_MINUTES = 5
MIN_PASSWORD = 8
UNKNOWN = "Không rõ"  # người làm trước khi ứng dụng có đăng nhập

MSG_WRONG = "Sai tên đăng nhập hoặc mật khẩu."
MSG_BLOCKED = "Tạm khóa 5 phút vì nhập sai nhiều lần. Thử lại sau 5 phút hoặc nhờ đồng nghiệp đặt lại mật khẩu."
MSG_LOCKED = "Tài khoản này đã bị khóa. Nhờ đồng nghiệp mở khóa ở trang Tài khoản."


class AuthError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


def now() -> datetime:
    return datetime.now().replace(microsecond=0)


# ---------- Mật khẩu: mã hóa một chiều bằng scrypt, có muối ----------
def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return f"scrypt${salt.hex()}${digest.hex()}"


def check_password(password: str, stored: str) -> bool:
    try:
        _, salt, digest = stored.split("$")
        got = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=2**14, r=8, p=1)
    except ValueError:
        return False
    return hmac.compare_digest(got.hex(), digest)


def check_new_password(password: str) -> None:
    if len(password) < MIN_PASSWORD:
        raise AuthError(f"Mật khẩu cần ít nhất {MIN_PASSWORD} ký tự.")


def norm_username(name: str) -> str:
    return name.strip().lower()


# ---------- Phiên đăng nhập ----------
def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def start_session(db: Session, user: User) -> str:
    token = secrets.token_urlsafe(32)
    t = now()
    db.add(LoginSession(token_hash=_token_hash(token), user_id=user.id, tao_luc=t, dung_gan_nhat=t))
    user.dang_nhap_gan_nhat = t
    return token


def session_user(db: Session, token: str | None) -> User | None:
    """Người đang đăng nhập theo khóa phiên; phiên quá 7 ngày không dùng, hoặc tài khoản bị khóa, thì hết hiệu lực."""
    if not token:
        return None
    s = db.get(LoginSession, _token_hash(token))
    if s is None:
        return None
    t = now()
    if s.dung_gan_nhat < t - timedelta(days=SESSION_DAYS) or s.user.khoa:
        db.delete(s)
        db.commit()
        return None
    if t - s.dung_gan_nhat > timedelta(minutes=1):  # ghi lần dùng gần nhất, không ghi mỗi lần bấm
        s.dung_gan_nhat = t
        db.commit()
    return s.user


def end_session(db: Session, token: str | None) -> None:
    if token and (s := db.get(LoginSession, _token_hash(token))):
        db.delete(s)


def end_all_sessions(db: Session, user: User) -> None:
    for s in db.scalars(select(LoginSession).where(LoginSession.user_id == user.id)):
        db.delete(s)


# ---------- Đăng nhập ----------
def has_users(db: Session) -> bool:
    return (db.scalar(select(func.count()).select_from(User)) or 0) > 0


def find_user(db: Session, username: str) -> User | None:
    return db.scalar(select(User).where(User.ten_dang_nhap == norm_username(username)))


def login(db: Session, username: str, password: str) -> User:
    user = find_user(db, username)
    if user is None:
        raise AuthError(MSG_WRONG, 401)
    t = now()
    if user.chan_den and user.chan_den > t:
        raise AuthError(MSG_BLOCKED, 429)
    if not check_password(password, user.mat_khau):
        user.sai_lien_tiep += 1
        if user.sai_lien_tiep >= MAX_WRONG:
            user.sai_lien_tiep, user.chan_den = 0, t + timedelta(minutes=BLOCK_MINUTES)
            db.commit()
            raise AuthError(MSG_BLOCKED, 429)
        db.commit()
        raise AuthError(MSG_WRONG, 401)
    if user.khoa:
        raise AuthError(MSG_LOCKED, 403)
    user.sai_lien_tiep, user.chan_den = 0, None
    return user


# ---------- Tài khoản ----------
def create_user(db: Session, ho_ten: str, username: str, password: str, temporary: bool) -> User:
    ho_ten, username = ho_ten.strip(), norm_username(username)
    if not ho_ten or not username:
        raise AuthError("Cần nhập họ tên và tên đăng nhập.")
    if find_user(db, username):
        raise AuthError(f'Tên đăng nhập "{username}" đã có người dùng.')
    check_new_password(password)
    user = User(ho_ten=ho_ten, ten_dang_nhap=username, mat_khau=hash_password(password), khoa=False,
                mat_khau_tam=temporary, sai_lien_tiep=0, tao_luc=now())
    db.add(user)
    db.flush()
    return user


def change_password(db: Session, user: User, old: str | None, new: str) -> None:
    if not user.mat_khau_tam and not check_password(old or "", user.mat_khau):
        raise AuthError("Mật khẩu hiện tại không đúng.")
    check_new_password(new)
    user.mat_khau, user.mat_khau_tam = hash_password(new), False


def reset_password(db: Session, me: User, user: User, password: str) -> None:
    if user.id == me.id:
        raise AuthError("Đổi mật khẩu của chính bạn ở trình đơn tên bạn.")
    if user.khoa:
        raise AuthError("Tài khoản đang bị khóa. Mở khóa trước rồi đặt lại mật khẩu.")
    check_new_password(password)
    user.mat_khau, user.mat_khau_tam = hash_password(password), True
    user.sai_lien_tiep, user.chan_den = 0, None
    end_all_sessions(db, user)  # mật khẩu cũ và các phiên cũ hết dùng được ngay


def set_locked(db: Session, me: User, user: User, locked: bool) -> None:
    if user.id == me.id:
        raise AuthError("Không tự khóa được tài khoản của chính bạn.")
    user.khoa = locked
    if locked:
        end_all_sessions(db, user)


def user_dict(u: User) -> dict:
    return {"id": u.id, "ho_ten": u.ho_ten, "ten_dang_nhap": u.ten_dang_nhap, "khoa": u.khoa,
            "mat_khau_tam": u.mat_khau_tam, "dang_nhap_gan_nhat": u.dang_nhap_gan_nhat and u.dang_nhap_gan_nhat.isoformat(),
            "tao_luc": u.tao_luc.isoformat()}


def name_of(u: User | None) -> str:
    return u.ho_ten if u else UNKNOWN
