from datetime import date, datetime

from sqlalchemy import JSON, Boolean, Date, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

# Trạng thái biên bản
DANG_DOC = "dang_doc"
DOC_LOI = "doc_loi"
CHO_DUYET = "cho_duyet"
DA_XAC_NHAN = "da_xac_nhan"
DA_AN = "da_an"


class Report(Base):
    """Một biên bản (một file PDF)."""

    __tablename__ = "reports"

    id: Mapped[int] = mapped_column(primary_key=True)
    file_name: Mapped[str] = mapped_column(String(255))
    file_path: Mapped[str] = mapped_column(String(255))  # tên file trong PDF_DIR
    sha256: Mapped[str] = mapped_column(String(64), index=True)
    pages: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(20), default=DANG_DOC, index=True)
    error: Mapped[str | None] = mapped_column(Text)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime)
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime)

    # Dữ liệu đang dùng (người dùng sửa được) và bản AI đọc ra lúc đầu
    doc: Mapped[dict | None] = mapped_column(JSON)
    ai_doc: Mapped[dict | None] = mapped_column(JSON)

    # Các cột rút ra từ doc để lọc, tìm nhanh
    so: Mapped[str | None] = mapped_column(String(255), index=True)
    loai: Mapped[str | None] = mapped_column(String(255))
    vi_tri: Mapped[str | None] = mapped_column(String(255))
    hang: Mapped[str | None] = mapped_column(String(255))
    serials: Mapped[list] = mapped_column(JSON, default=list)
    ngay_tu: Mapped[date | None] = mapped_column(Date)
    ngay_den: Mapped[date | None] = mapped_column(Date)
    ket_luan: Mapped[str | None] = mapped_column(String(50))
    # Cảnh báo theo quy tắc R1–R5: tính lại mỗi lần sửa; lúc xác nhận thì lưu cùng biên bản
    warnings: Mapped[list] = mapped_column(JSON, default=list)

    # Người tải lên, người xác nhận (trống: làm trước khi ứng dụng có đăng nhập)
    uploaded_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    confirmed_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    uploaded_by: Mapped["User | None"] = relationship(foreign_keys=[uploaded_by_id], lazy="joined")
    confirmed_by: Mapped["User | None"] = relationship(foreign_keys=[confirmed_by_id], lazy="joined")

    history: Mapped[list["EditHistory"]] = relationship(
        back_populates="report", cascade="all, delete-orphan", order_by="EditHistory.id.desc()")
    measurements: Mapped[list["Measurement"]] = relationship(cascade="all, delete-orphan")
    device_links: Mapped[list["ReportDevice"]] = relationship(cascade="all, delete-orphan")


class Device(Base):
    """Một thiết bị (mỗi pha một thiết bị), nhận diện bằng hãng + số chế tạo."""

    __tablename__ = "devices"
    __table_args__ = (UniqueConstraint("hang", "serial"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    serial: Mapped[str] = mapped_column(String(255), index=True)
    hang: Mapped[str] = mapped_column(String(255), default="")
    loai: Mapped[str | None] = mapped_column(String(255))
    pha: Mapped[str | None] = mapped_column(String(20))
    vi_tri: Mapped[str | None] = mapped_column(String(255))
    nam: Mapped[str | None] = mapped_column(String(20))
    kieu: Mapped[str | None] = mapped_column(String(255))
    dien_ap: Mapped[str | None] = mapped_column(String(100))
    tan_so: Mapped[str | None] = mapped_column(String(50))
    lap_dat: Mapped[str | None] = mapped_column(String(100))  # trong nhà / ngoài trời
    dac_tinh: Mapped[list] = mapped_column(JSON, default=list)  # các đặc tính khác: [{ten, gia_tri}]

    report_links: Mapped[list["ReportDevice"]] = relationship(back_populates="device")


class ReportDevice(Base):
    __tablename__ = "report_devices"

    report_id: Mapped[int] = mapped_column(ForeignKey("reports.id", ondelete="CASCADE"), primary_key=True)
    device_id: Mapped[int] = mapped_column(ForeignKey("devices.id", ondelete="CASCADE"), primary_key=True)

    device: Mapped[Device] = relationship(back_populates="report_links")
    report: Mapped[Report] = relationship(overlaps="device_links")


class Measurement(Base):
    """Một giá trị đo (mỗi ô kết quả một dòng), tạo lại mỗi khi lưu chính thức."""

    __tablename__ = "measurements"

    id: Mapped[int] = mapped_column(primary_key=True)
    report_id: Mapped[int] = mapped_column(ForeignKey("reports.id", ondelete="CASCADE"), index=True)
    bang_muc: Mapped[str] = mapped_column(String(50), default="")
    bang_ten: Mapped[str] = mapped_column(String(255), default="")
    hang_muc: Mapped[str] = mapped_column(String(255), default="")
    pha: Mapped[str] = mapped_column(String(20), default="")
    dai_luong: Mapped[str] = mapped_column(String(255), default="")
    don_vi: Mapped[str] = mapped_column(String(50), default="")
    text: Mapped[str] = mapped_column(String(255), default="")
    so: Mapped[float | None] = mapped_column(Float)
    khong_do: Mapped[bool] = mapped_column(Boolean, default=False)
    trang: Mapped[int | None] = mapped_column(Integer)


class EditHistory(Base):
    __tablename__ = "edit_history"

    id: Mapped[int] = mapped_column(primary_key=True)
    report_id: Mapped[int] = mapped_column(ForeignKey("reports.id", ondelete="CASCADE"), index=True)
    at: Mapped[datetime] = mapped_column(DateTime)
    path: Mapped[list | None] = mapped_column(JSON)
    item: Mapped[str] = mapped_column(String(500))
    old: Mapped[str] = mapped_column(Text, default="")
    new: Mapped[str] = mapped_column(Text, default="")
    after_confirm: Mapped[bool] = mapped_column(Boolean, default=False)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))  # người sửa; trống: trước khi có đăng nhập

    report: Mapped[Report] = relationship(back_populates="history")
    user: Mapped["User | None"] = relationship(lazy="joined")


class Limit(Base):
    """Một dòng trong bảng Giới hạn kiểm tra (sửa được, tắt được, không xóa)."""

    __tablename__ = "limits"

    id: Mapped[int] = mapped_column(primary_key=True)
    loai: Mapped[str] = mapped_column(String(255), default="")  # loại thiết bị; trống = mọi loại
    phep_thu: Mapped[str] = mapped_column(String(255))  # so với tên bảng kết quả trong biên bản
    dai_luong: Mapped[str] = mapped_column(String(255), default="")  # so với tên cột; trống = theo đơn vị
    ap_dung: Mapped[str] = mapped_column(String(255), default="")  # ví dụ "Cấp 0.2", "Cuộn sơ cấp"
    phep_so: Mapped[str] = mapped_column(String(20))  # gt, ge, lt, le, abs_le, bang_chu, chenh_le, thang_le, bat_buoc
    gia_tri: Mapped[str] = mapped_column(String(255), default="")
    don_vi: Mapped[str] = mapped_column(String(50), default="")
    nguon: Mapped[str] = mapped_column(String(255), default="")
    bat: Mapped[bool] = mapped_column(Boolean, default=True)
    tam: Mapped[bool] = mapped_column(Boolean, default=False)  # mức đề xuất, cần kỹ sư xác nhận
    thu_tu: Mapped[int] = mapped_column(Integer, default=0)


class User(Base):
    """Tài khoản đăng nhập. Không xóa, chỉ khóa, để tên người làm vẫn hiện đúng trong lịch sử."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    ho_ten: Mapped[str] = mapped_column(String(255))
    ten_dang_nhap: Mapped[str] = mapped_column(String(100), unique=True)  # luôn viết thường
    mat_khau: Mapped[str] = mapped_column(String(255))  # mã hóa một chiều, không lưu nguyên văn
    khoa: Mapped[bool] = mapped_column(Boolean, default=False)
    mat_khau_tam: Mapped[bool] = mapped_column(Boolean, default=False)  # phải đổi ở lần đăng nhập tới
    sai_lien_tiep: Mapped[int] = mapped_column(Integer, default=0)
    chan_den: Mapped[datetime | None] = mapped_column(DateTime)  # sai 5 lần: chặn đăng nhập đến lúc này
    dang_nhap_gan_nhat: Mapped[datetime | None] = mapped_column(DateTime)
    tao_luc: Mapped[datetime] = mapped_column(DateTime)


class LoginSession(Base):
    """Phiên đăng nhập. Lưu ở máy chủ nên bật lại máy chủ không phải đăng nhập lại."""

    __tablename__ = "sessions"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)  # chỉ lưu mã băm của khóa phiên
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    tao_luc: Mapped[datetime] = mapped_column(DateTime)
    dung_gan_nhat: Mapped[datetime] = mapped_column(DateTime)

    user: Mapped[User] = relationship(lazy="joined")
