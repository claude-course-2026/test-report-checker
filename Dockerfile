# Bước 1: đóng gói giao diện
FROM node:22-alpine AS ui
WORKDIR /ui
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Bước 2: máy chủ Python, phục vụ cả giao diện đã đóng gói
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 TZ=Asia/Ho_Chi_Minh
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN apt-get update && apt-get install -y --no-install-recommends tzdata && rm -rf /var/lib/apt/lists/* \
 && pip install --no-cache-dir -r backend/requirements.txt
COPY alembic.ini ./
COPY backend/ backend/
COPY scripts/ scripts/
COPY --from=ui /ui/dist frontend/dist
# Dữ liệu (cơ sở dữ liệu, file PDF) nằm ngoài gói, gắn vào từ máy chủ
VOLUME ["/app/data"]
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=4)"
# Nâng cấp cơ sở dữ liệu lên bản mới nhất rồi chạy ứng dụng
CMD ["sh", "-c", "python -m alembic upgrade head && exec python -m uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000"]
