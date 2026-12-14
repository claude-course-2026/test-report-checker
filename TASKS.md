# Tiến độ

## GĐ1. Tải lên, AI đọc, duyệt và xác nhận — xong
- [x] Dựng khung backend, cơ sở dữ liệu, migration, test mẫu (F16)
- [x] Bảng dữ liệu: biên bản, thiết bị, kết quả đo, lịch sử sửa (F2, F6, F7)
- [x] API tải lên nhiều PDF, bỏ qua file không phải PDF, lưu file (F1)
- [x] AI đọc biên bản: chuyển trang thành ảnh, gọi Claude, lưu dữ liệu có trang và vị trí, đọc nền (F2)
- [x] Thử đọc thật file mẫu, chỉnh hướng dẫn cho AI (F2)
- [x] API danh sách, chi tiết, file PDF, sửa ô kèm lịch sử, xác nhận, lưu thay đổi sau xác nhận (F3, F6, F7)
- [x] API xóa / ẩn / khôi phục, đọc lại (F8, F10)
- [x] Báo lỗi dễ hiểu khi AI hoặc cơ sở dữ liệu lỗi (F15)
- [x] Giao diện M1 Biên bản nối API: tải lên, ô số, bộ lọc, Đọc lại, Xóa/Ẩn, Khôi phục (F1, F8, F9, F10)
- [x] Giao diện M2 Duyệt nối API: xem PDF thật, sửa ô, Xác nhận, Lưu thay đổi, Lịch sử (F3, F6, F7)
- [x] Giao diện M3: danh sách thiết bị đã xác nhận (chỉ xem; lọc, sửa, chi tiết làm ở GĐ3)
- [x] Build, chạy cả ứng dụng, mở được từ máy khác trong mạng (F16)

## GĐ2. Cảnh báo và chỉ vị trí trên PDF — xong
- [x] Bảng giới hạn kiểm tra trong cơ sở dữ liệu, làm sẵn cho máy biến dòng; cột cảnh báo của biên bản; migration (F11, F4)
- [x] Bộ kiểm tra quy tắc R1–R5, gộp theo dòng, kèm trang và khung vị trí (F4, F5)
- [x] Tính lại cảnh báo khi đọc xong, sửa, xác nhận, đổi giới hạn; nút "Đúng rồi"; API giới hạn (F4, F11)
- [x] Giao diện M1: cột và ô số cảnh báo (F4)
- [x] Giao diện M2: thẻ Cảnh báo, bấm để nhảy tới vị trí, nhãn trên ô, báo trùng kèm đường dẫn (F4, F5)
- [x] Giao diện M3: thẻ Giới hạn kiểm tra, thêm, sửa, tắt (F11)
- [x] Thử thật với file mẫu: đúng các cảnh báo C5, C6 (F4)

## GĐ3. Thiết bị và xuất Excel — xong
- [x] Thiết bị lưu thêm tần số, lắp đặt, đặc tính khác; API xem chi tiết, sửa, xóa (chặn khi còn biên bản) (F12, F13)
- [x] Chi tiết thiết bị: các lần thử và bảng so sánh giá trị đo qua các lần (F13)
- [x] Xuất Excel 3 trang tính Biên bản, Kết quả đo, Cảnh báo theo đúng các biên bản đang hiện (F14)
- [x] Giao diện M3: lọc danh mục, sửa, xóa, màn hình chi tiết thiết bị, nút "Xem các biên bản" (F12, F13)
- [x] Giao diện M1: nút Xuất Excel theo bộ lọc (F14)

## GĐ4. Chatbot — xong
- [x] Máy chủ: hỏi đáp với AI qua các cách tra cứu chỉ đọc biên bản đã xác nhận; câu trả lời kèm biên bản nguồn; báo lỗi dễ hiểu (F17)
- [x] Giao diện: bong bóng chat góc phải dưới mọi trang, khung chat, bấm mở biên bản nguồn (F17)
- [x] Thử thật một câu hỏi với dịch vụ AI (F17)

## GĐ5. Đăng nhập và ghi tên người làm — đang làm
- [x] Bảng tài khoản và phiên đăng nhập; người tải lên, người xác nhận, người sửa; migration (F18, F19, F20)
- [x] Đăng nhập, tạo tài khoản đầu tiên, đăng xuất, đổi mật khẩu, chặn 5 phút khi sai 5 lần, hết hạn sau 7 ngày không dùng; mọi chức năng cần đăng nhập (F18)
- [x] API tài khoản: thêm, đặt lại mật khẩu tạm, khóa và mở khóa (F19)
- [x] Ghi tên người tải lên, xác nhận, sửa; cột Người xác nhận trong Excel; lệnh đặt lại mật khẩu trên máy chủ (F20)
- [ ] Giao diện: trang Đăng nhập, trang Tài khoản, trình đơn người dùng, tên người làm ở màn hình Duyệt (F18, F19, F20)
