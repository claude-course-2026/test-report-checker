# Quy ước dự án

## Công nghệ (cố định)
- Backend: FastAPI, SQLAlchemy, Alembic, SQLite (đọc `DATABASE_URL`, sau này đổi sang Postgres được).
- Giao diện: React, Vite, Tailwind, shadcn/ui, PDF.js. Build ra file tĩnh, FastAPI phục vụ. API dưới `/api`. Một tiến trình.
- Claude API chỉ gọi từ backend. Khóa nằm trong `.env`, không ghi vào mã nguồn.
- Không có đăng nhập, trừ khi đặc tả yêu cầu.
- Xây theo giai đoạn ghi trong `SPEC.md`; trạng thái ghi trong `TASKS.md`.
- Test: pytest. Không gọi Claude API thật (dùng câu trả lời lưu sẵn). Không dùng Playwright.

## Cấu trúc thư mục
- `backend/app/main.py` (đối tượng `app`), `backend/tests/`, `backend/requirements.txt`
- `frontend/` (Vite, khi phát triển chuyển `/api` sang cổng 8000)
- `data/app.db`, `data/pdfs/`; `backups/`
- `.venv/` ở thư mục gốc. Lệnh chạy từ thư mục gốc.
- Test dùng cơ sở dữ liệu tạm, không đụng `data/`.
- `scripts/dev.py` chạy cả backend và giao diện bằng một lệnh.

## Giao diện
Trước khi vẽ hoặc sửa màn hình, đọc và làm theo `DESIGN.md`. Màn hình nằm trong `frontend/src/app/`. Khung trang `src/shell/` sửa được khi yêu cầu cần; dùng lại thành phần trong `src/components/ui/`.

## Giao tiếp
Tiếng Việt, không dùng thuật ngữ kỹ thuật. Người dùng không viết mã và không gõ lệnh.
Học viên dùng Windows: lệnh in ra cho người dùng phải là PowerShell.
