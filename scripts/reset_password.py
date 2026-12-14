"""Đặt lại mật khẩu khi không còn ai đăng nhập được để làm việc này trong ứng dụng.

Cách dùng (tại thư mục dự án):
    python scripts/reset_password.py <tên đăng nhập> [mật khẩu tạm]
Không ghi mật khẩu tạm thì lệnh hỏi (không hiện chữ khi gõ).
Tài khoản được mở khóa, bỏ chặn; lần đăng nhập tới phải đổi mật khẩu.
"""
import getpass
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))

from app import auth as A  # noqa: E402
from app.database import SessionLocal  # noqa: E402


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    username = sys.argv[1]
    password = sys.argv[2] if len(sys.argv) > 2 else getpass.getpass("Mật khẩu tạm: ")
    with SessionLocal() as db:
        user = A.find_user(db, username)
        if user is None:
            names = ", ".join(u.ten_dang_nhap for u in db.query(A.User).order_by(A.User.id)) or "chưa có tài khoản nào"
            print(f'Không có tài khoản "{username}". Các tài khoản hiện có: {names}')
            return 1
        try:
            A.check_new_password(password)
        except A.AuthError as e:
            print(e)
            return 1
        user.mat_khau, user.mat_khau_tam = A.hash_password(password), True
        user.khoa, user.sai_lien_tiep, user.chan_den = False, 0, None
        A.end_all_sessions(db, user)
        db.commit()
        print(f'Đã đặt mật khẩu tạm cho "{user.ten_dang_nhap}" ({user.ho_ten}). Lần đăng nhập tới phải đổi mật khẩu.')
    return 0


if __name__ == "__main__":
    sys.exit(main())
