# Sổ biên bản thử nghiệm

Ứng dụng web quản lý biên bản thử nghiệm thiết bị điện, dùng trong mạng nội bộ của đơn vị. Không cần đăng nhập.

## Ứng dụng làm được gì

- **Tải biên bản lên:** chọn hoặc kéo thả một hay nhiều file PDF (bản scan). AI đọc ra thông tin chung, các thiết bị và từng bảng kết quả đo.
- **Chỉ ra chỗ bất thường:** kết quả vượt giới hạn, thiếu thông tin, nội dung mâu thuẫn, biên bản nhập trùng, chỗ AI đọc không chắc. Bấm vào một cảnh báo thì bản PDF chuyển tới đúng trang và tô khung vị trí đó.
- **Duyệt rồi mới lưu:** xem lại, sửa chỗ AI đọc sai, rồi bấm **Xác nhận** để lưu chính thức. Mọi lần sửa đều được ghi vào lịch sử.
- **Danh mục thiết bị:** xem các lần thử của từng thiết bị và so sánh giá trị đo qua các lần.
- **Xuất Excel** đúng các biên bản đang hiện theo bộ lọc. File gồm 3 trang tính: Biên bản, Kết quả đo, Cảnh báo.
- **Đăng nhập:** mỗi cán bộ một tài khoản. Biên bản ghi người tải lên, người xác nhận; lịch sử ghi người sửa. Ai đăng nhập cũng thêm tài khoản, đặt lại mật khẩu tạm, khóa và mở khóa được ở trang **Tài khoản** (trình đơn tên bạn, góc dưới bên trái).
- **Chatbot** ở góc phải dưới mọi trang, ví dụ hỏi *"Thiết bị nào có cảnh báo trong tháng 7?"*. Chatbot chỉ trả lời từ biên bản đã xác nhận, và mỗi câu trả lời kèm nút mở biên bản nguồn.

Mô tả đầy đủ nằm trong [SPEC.md](SPEC.md).

## Cài đặt lần đầu (Windows)

### 1. Cài 3 chương trình

| Chương trình | Tải ở đâu | Lưu ý |
|---|---|---|
| Python 3.12 trở lên | https://www.python.org/downloads/ | Khi cài, nhớ tích ô **Add python.exe to PATH** |
| Node.js bản LTS | https://nodejs.org/ | Bấm Next đến hết |
| Git | https://git-scm.com/download/win | Bấm Next đến hết |

Cài xong, đóng rồi mở lại PowerShell.

### 2. Tải mã nguồn về và cài thư viện

Mở PowerShell, rồi dán lần lượt từng dòng:

```powershell
cd $HOME\Documents
git clone https://github.com/claude-course-2026/test-report-checker.git
cd test-report-checker
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
cd frontend; npm install; npm run build; cd ..
Copy-Item .env.example .env
```

Kho GitHub đang để riêng tư, nên tài khoản GitHub của bạn phải được cấp quyền thì mới tải được.

### 3. Dán khóa AI vào file `.env`

```powershell
notepad .env
```

Điền khóa AI sau dấu `=` ở dòng `ANTHROPIC_API_KEY=`, rồi lưu file lại. Các dòng khác để nguyên.

- Khóa này là bí mật: không gửi qua chat hay email, và không đưa lên GitHub. File `.env` đã được cài để không bao giờ bị đưa lên.
- Đổi khóa thì chỉ cần sửa file `.env` rồi lưu, không phải bật lại ứng dụng.
- Không có khóa, ứng dụng vẫn mở được, nhưng không đọc được biên bản mới và chatbot không trả lời.

### 4. Tạo cơ sở dữ liệu

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
```

Lệnh này tạo cơ sở dữ liệu trong thư mục `data\`. Mỗi lần tải bản mới của ứng dụng về, bạn chạy lại lệnh này. Dữ liệu cũ được giữ nguyên.

## Chạy ứng dụng

Tại thư mục `test-report-checker`, chạy:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000
```

Mở ứng dụng:
- Trên máy đang chạy ứng dụng: http://localhost:8000
- Từ máy khác trong cùng mạng: dùng địa chỉ do lệnh này in ra:

  ```powershell
  .\.venv\Scripts\python.exe scripts\lan_ip.py
  ```

Lần đầu mở, ứng dụng hiện mẫu **Tạo tài khoản đầu tiên**. Tạo xong, bạn thêm tài khoản cho đồng nghiệp ở trang **Tài khoản**.

Ứng dụng chỉ chạy khi cửa sổ PowerShell còn mở. Muốn dừng, bấm `Ctrl + C` trong cửa sổ đó, hoặc đóng cửa sổ.

### Cho máy khác trong mạng mở được

Việc này chỉ cần làm một lần. Mở Start, gõ **PowerShell**, chọn **Run as administrator**, rồi dán:

```powershell
New-NetFirewallRule -DisplayName "webapp 8000" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow -Profile Domain,Private
```

## Sao lưu dữ liệu

Toàn bộ dữ liệu nằm trong thư mục `data\`: cơ sở dữ liệu `app.db` và các file PDF trong `pdfs\`. Để sao lưu, chạy:

```powershell
.\.venv\Scripts\python.exe scripts\backup.py
```

Mỗi lần chạy tạo một thư mục mới trong `backups\`, đặt tên theo ngày giờ. Bạn nên chép thêm thư mục này ra ổ khác hoặc USB, phòng khi máy hỏng.

**Khôi phục từ bản sao lưu:**
1. Dừng ứng dụng.
2. Chép `app.db` và thư mục `pdfs` từ bản sao lưu vào thư mục `data\`, đè lên bản cũ.
3. Chạy lại ứng dụng.

## Cần biết khi dùng

- **Đăng nhập:** không dùng 7 ngày thì phải đăng nhập lại. Sai mật khẩu 5 lần liên tiếp thì tên đăng nhập đó bị chặn 5 phút. Tài khoản không xóa được, chỉ khóa.
- **Đăng nhập không mã hóa đường truyền:** ứng dụng chạy bằng `http://`, nên đăng nhập chỉ chặn người không có tài khoản, không chống được người nghe lén trong mạng. Không dùng lại mật khẩu quan trọng khác cho ứng dụng này.
- **Tốn phí AI:** mỗi lần AI đọc một biên bản, hoặc trả lời một câu hỏi của chatbot, đều tốn một khoản phí nhỏ.
- **AI có thể đọc nhầm:** luôn đối chiếu với bản PDF trước khi bấm Xác nhận. Biên bản chưa xác nhận không được tính vào danh mục thiết bị, không được tính vào chatbot, và không được tính vào bảng so sánh giá trị đo của thiết bị.
- **Xóa biên bản:** biên bản đã xác nhận chỉ bị ẩn đi, khôi phục được ở bộ lọc *Đã ẩn*. Biên bản chưa xác nhận thì bị xóa hẳn.
- **Xóa thiết bị:** thiết bị còn biên bản gắn vào thì không xóa được.
- **Ngưỡng cảnh báo** cho máy biến dòng sửa được ở thẻ **Thiết bị → Giới hạn kiểm tra**.

## Khi gặp sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| Biên bản báo *Đọc lỗi* | Kiểm tra mạng và khóa AI trong `.env`, rồi bấm **Đọc lại** |
| Chatbot báo không kết nối được dịch vụ AI | Kiểm tra mạng, đợi vài phút rồi bấm **Hỏi lại**. Các trang khác vẫn dùng bình thường |
| Máy khác không mở được | Kiểm tra ứng dụng còn chạy, hai máy cùng mạng, và đã mở cổng như mục *Cho máy khác trong mạng mở được* |
| Quên mật khẩu | Nhờ một đồng nghiệp đang đăng nhập vào trang **Tài khoản**, bấm **Đặt lại mật khẩu** |
| Quên mật khẩu mà không ai đăng nhập được | Trên máy chạy ứng dụng, tại thư mục `test-report-checker`, chạy `.\.venv\Scripts\python.exe scripts\reset_password.py <tên đăng nhập>` rồi gõ mật khẩu tạm. Tài khoản được mở khóa; lần đăng nhập tới phải đổi mật khẩu |
| Báo cổng 8000 đang bận | Ứng dụng đã chạy ở một cửa sổ khác. Dùng cửa sổ đó, hoặc đóng nó rồi chạy lại |

## Các thư mục chính

| Thư mục / file | Chứa gì |
|---|---|
| `backend\` | Phần máy chủ: đọc biên bản, quy tắc cảnh báo, chatbot, xuất Excel |
| `frontend\` | Phần giao diện |
| `data\` | Dữ liệu thật. Không đưa lên GitHub |
| `backups\` | Các bản sao lưu |
| `scripts\` | Các lệnh tiện ích: chạy ứng dụng khi phát triển, sao lưu, in địa chỉ trong mạng |
| `.env` | Khóa AI và cài đặt riêng của máy. Không đưa lên GitHub |
| `alembic.ini`, `backend\migrations\` | Cài đặt và các bước nâng cấp cơ sở dữ liệu |
| `SPEC.md`, `TASKS.md`, `DESIGN.md` | Đặc tả, tiến độ xây dựng, quy ước giao diện |
