---
status: approved
---
# Sổ biên bản thử nghiệm

## Mục tiêu
Cán bộ của đơn vị tải bản scan biên bản thử nghiệm thiết bị điện lên. AI đọc thông tin thiết bị và các bảng kết quả đo, ứng dụng chỉ ra chỗ bất thường để người xem đối chiếu với bản PDF, sửa chỗ đọc sai rồi xác nhận lưu chính thức. Dữ liệu đã xác nhận tra cứu được theo từng thiết bị, xuất được Excel và hỏi đáp được qua chatbot. Dùng trong mạng nội bộ; mỗi cán bộ đăng nhập bằng tài khoản riêng để ứng dụng ghi được ai đã sửa, ai đã xác nhận.

## Chức năng
- F1. Tải lên một hoặc nhiều file PDF biên bản (chọn file hoặc kéo thả). Mỗi file là một biên bản. File không phải PDF thì báo và bỏ qua file đó.
- F2. AI đọc biên bản (bản scan, không có chữ chọn được): thông tin chung, các thiết bị (mỗi pha một thiết bị), đặc tính kỹ thuật, kiểm tra bên ngoài, từng bảng kết quả đo, giới hạn ghi trong biên bản, kết luận. Đọc nhiều loại thiết bị (máy biến dòng, máy biến áp, máy cắt...). Mỗi giá trị đọc được ghi kèm trang và vị trí trên trang.
- F3. Màn hình duyệt: bản PDF bên trái, dữ liệu đọc được bên phải, sửa được từng ô. Biên bản đã xác nhận vẫn sửa được.
- F4. Cảnh báo bất thường theo các quy tắc R1–R5 (vượt giới hạn, thiếu thông tin, mâu thuẫn, trùng, AI đọc không chắc). Cảnh báo được tính lại mỗi lần sửa. Cảnh báo không chặn việc xác nhận; cảnh báo còn lại được lưu cùng biên bản.
- F5. Bấm vào một cảnh báo (hoặc một ô dữ liệu) thì PDF chuyển tới đúng trang và tô khung vị trí đó.
- F6. Nút Xác nhận: lưu chính thức biên bản, kết quả đo và cảnh báo; thiết bị chưa có trong danh mục thì tự thêm.
- F7. Lịch sử chỉnh sửa của từng biên bản: thời gian, mục, giá trị cũ, giá trị mới, sửa trước hay sau khi xác nhận. Lần sửa đầu tiên của một ô ghi giá trị cũ là "AI đọc: ...". Đọc lại từ đầu cũng ghi một dòng "Đọc lại".
- F8. Xóa biên bản: chưa xác nhận thì xóa hẳn (cả file PDF); đã xác nhận thì ẩn đi, xem lại và khôi phục được ở bộ lọc "Đã ẩn". Luôn hỏi lại trước khi xóa.
- F9. Danh sách biên bản có bộ lọc (trạng thái, loại thiết bị, khoảng ngày thử, có cảnh báo, tìm theo số biên bản hoặc số chế tạo) và các ô số tổng hợp bấm được để lọc.
- F10. Đọc lại: biên bản đọc lỗi, hoặc muốn đọc lại từ đầu, bấm Đọc lại (hỏi trước nếu đã có chỗ sửa tay, vì sẽ mất các chỗ sửa).
- F11. Bảng giới hạn kiểm tra sửa được: làm sẵn cho máy biến dòng; thêm, sửa, tắt từng dòng.
- F12. Danh mục thiết bị: lọc theo loại, vị trí, tìm theo số chế tạo; sửa thông tin thiết bị; xóa thiết bị bị chặn khi còn biên bản gắn vào.
- F13. Chi tiết thiết bị: thông số, danh sách các lần thử nghiệm (mỗi lần dẫn tới biên bản), bảng so sánh giá trị đo qua các lần.
- F14. Xuất Excel đúng các biên bản đang hiện theo bộ lọc (bỏ lọc là toàn bộ). File gồm 3 trang tính: Biên bản (có cột Trạng thái), Kết quả đo, Cảnh báo.
- F15. Báo lỗi dễ hiểu khi AI hoặc cơ sở dữ liệu gặp sự cố, nói rõ dữ liệu có bị mất không và nên làm gì.
- F16. Máy khác trong cùng mạng mở được ứng dụng bằng địa chỉ của máy chạy ứng dụng.
- F17. Chatbot: bong bóng ở góc phải dưới mọi trang, bấm mở khung chat. Chỉ trả lời từ dữ liệu đã xác nhận; mỗi câu trả lời kèm đường dẫn tới biên bản nguồn. Không có trang hỏi đáp riêng.
- F18. Đăng nhập: mọi trang và mọi chức năng (kể cả file PDF, xuất Excel, chatbot) chỉ dùng được sau khi đăng nhập bằng tên đăng nhập và mật khẩu. Không dùng 7 ngày thì phải đăng nhập lại. Nút Đăng xuất ở góc trên. Sai mật khẩu 5 lần liên tiếp thì tên đăng nhập đó bị chặn 5 phút. Khi chưa có tài khoản nào (lần đầu chạy), trang đăng nhập cho tạo tài khoản đầu tiên.
- F19. Tài khoản: ai đã đăng nhập cũng làm được (không chia quyền): thêm tài khoản (họ tên, tên đăng nhập, mật khẩu tạm), đặt lại mật khẩu cho người quên (mật khẩu tạm), khóa và mở khóa tài khoản. Không xóa tài khoản. Không tự khóa chính mình; luôn còn ít nhất một tài khoản đang mở. Người đăng nhập bằng mật khẩu tạm phải đổi mật khẩu ngay. Mỗi người tự đổi được mật khẩu của mình. Mật khẩu ít nhất 8 ký tự.
- F20. Ghi tên người làm: biên bản ghi người tải lên và người xác nhận; mỗi dòng lịch sử chỉnh sửa (kể cả "Đọc lại") ghi người sửa. Trang tính Biên bản trong file Excel thêm cột Người xác nhận. Dữ liệu có từ trước khi có đăng nhập ghi "Không rõ".

## Dữ liệu
| Loại thông tin | Các mục cần lưu | Bắt buộc | Ghi chú |
|---|---|---|---|
| Biên bản | Số biên bản, tên biên bản (ví dụ "Báo cáo kết quả thử nghiệm"), đơn vị thử nghiệm, khách hàng, nơi thử nghiệm, vị trí/ngăn lộ, mục đích, loại thiết bị, tiêu chuẩn áp dụng, điều kiện môi trường (nhiệt độ, độ ẩm), ngày thử từ – đến, ngày phát hành, kết luận (Đạt / Không đạt), người thử nghiệm, người ký, file PDF, số trang, trạng thái, thời điểm tải lên, người tải lên, thời điểm xác nhận, người xác nhận | Số biên bản, loại thiết bị, ngày thử, kết luận | Trạng thái: Đang đọc, Đọc lỗi, Chờ duyệt, Đã xác nhận, Đã ẩn. Mẫu: "03-07/2024/BCKQ-TPPĐN3", thử 03/07/2024 – 07/07/2024, phát hành 30/07/2024 |
| Thiết bị | Loại, hãng, kiểu (mẫu: "Mineral Oil"), số chế tạo, pha, năm sản xuất, điện áp định mức, tần số, vị trí lắp đặt (trong nhà/ngoài trời), vị trí/ngăn lộ, các đặc tính khác (tên – giá trị) | Loại, số chế tạo | Mỗi pha một thiết bị. Nhận diện bằng hãng + số chế tạo. Mẫu: 3 thiết bị Trench 2101036 (A), 2101037 (B), 1901825 (C) |
| Cuộn dây (máy biến dòng) | Tên cuộn, tỉ số, công suất, cấp chính xác — theo từng pha | | Mẫu: 2S1-2S2 cấp 0.2 ở pha A, B và 5P20 ở pha C; 5S1-5S2 chỉ có ở pha A, B |
| Thiết bị dùng để thử | Mã tài sản, tên/mã hiệu, hãng, ngày hiệu chuẩn | | Mẫu: 4 thiết bị, hiệu chuẩn 5/2024 |
| Kiểm tra bên ngoài | Hạng mục, kết quả (Tốt / Không) | | Mẫu: 6 hạng mục, đều Tốt |
| Bảng kết quả đo | Mục (ví dụ 11.2), tên phép thử, tiêu chuẩn, điều kiện (nhiệt độ, điện áp thử), giới hạn ghi trong biên bản (nguyên văn), trang | | Mẫu: 6 bảng 11.2–11.7 |
| Kết quả đo | Bảng, hạng mục (cuộn dây/sơ đồ đo), pha, đại lượng, giá trị nguyên văn, giá trị số, đơn vị, không đo ("/"), trang, vị trí trên trang, AI chắc hay không | | Mỗi giá trị một dòng. "/" là không đo, không phải bỏ trống |
| Cảnh báo | Mã quy tắc, mức (Lỗi / Cần xem), nội dung, ô liên quan, trang, vị trí | | Lưu cùng biên bản khi xác nhận |
| Lịch sử chỉnh sửa | Biên bản, thời gian, người sửa, mục, giá trị cũ, giá trị mới, trước/sau xác nhận | | Dữ liệu cũ: người sửa "Không rõ" |
| Tài khoản | Họ tên, tên đăng nhập, mật khẩu (chỉ lưu dạng mã hóa một chiều, không ai xem lại được), đang mở/đã khóa, phải đổi mật khẩu, lần đăng nhập gần nhất, thời điểm tạo | Họ tên, tên đăng nhập, mật khẩu | Tên đăng nhập không trùng, không phân biệt hoa thường. Không xóa, chỉ khóa |
| Giới hạn kiểm tra | Loại thiết bị, phép thử, đại lượng, áp dụng cho (ví dụ cấp chính xác), điều kiện so (>, ≥, <, ≤, trị tuyệt đối ≤), giá trị, đơn vị, nguồn, bật/tắt | | Làm sẵn cho máy biến dòng, xem R1 |

## Màn hình
- M1. **Biên bản** (trang chính): nút Tải biên bản lên mở hộp thoại kéo thả hoặc chọn nhiều file; 4 ô số bấm để lọc: Tất cả, Chờ duyệt, Có cảnh báo, Đọc lỗi; bộ lọc và ô tìm; bảng: số biên bản, loại thiết bị, số chế tạo, vị trí, ngày thử, kết luận, số cảnh báo (nhãn Lỗi/Cần xem), trạng thái; bấm dòng mở M2. Nút chính: Tải biên bản lên. Nút Xuất Excel theo bộ lọc. Biên bản Đọc lỗi có nút Đọc lại; biên bản Đã ẩn có nút Khôi phục.
- M2. **Duyệt biên bản** (chi tiết, mở từ M1): trái là PDF (lật trang, phóng to, khung tô vị trí); phải có các thẻ: Cảnh báo (bấm để nhảy tới vị trí), Thông tin chung, Thiết bị, Kết quả đo (mỗi bảng một khối, ô sửa được, ô có cảnh báo hiện nhãn), Lịch sử. Nút chính: Xác nhận (chưa xác nhận) hoặc Lưu thay đổi (đã xác nhận). Nút phụ: Đọc lại, Xóa/Ẩn. Báo "Có thể trùng với biên bản ..." kèm đường dẫn.
- M3. **Thiết bị**: hai thẻ. *Danh mục*: lọc theo loại, vị trí, tìm số chế tạo; bảng thiết bị; bấm mở chi tiết thiết bị (thông số, sửa thông tin, các lần thử, bảng so sánh giá trị qua các lần, nút "Xem các biên bản" mở M1 đã lọc theo thiết bị). *Giới hạn kiểm tra*: bảng giới hạn sửa được.
- Chatbot: bong bóng góc phải dưới trên M1, M2, M3 (giai đoạn 4).
- M0. **Đăng nhập**: tên đăng nhập, mật khẩu, nút Đăng nhập; báo "Sai tên đăng nhập hoặc mật khẩu" hoặc "Tạm khóa 5 phút vì nhập sai nhiều lần". Lần đầu chạy (chưa có tài khoản): thay bằng mẫu Tạo tài khoản đầu tiên (họ tên, tên đăng nhập, mật khẩu, nhập lại mật khẩu). Đăng nhập bằng mật khẩu tạm: chuyển sang mẫu Đổi mật khẩu trước khi vào ứng dụng.
- M4. **Tài khoản** (mở từ trình đơn tên người dùng ở góc trên, cùng với Đổi mật khẩu và Đăng xuất): bảng họ tên, tên đăng nhập, trạng thái (Đang mở/Đã khóa), lần đăng nhập gần nhất; nút chính Thêm tài khoản; mỗi dòng có Đặt lại mật khẩu, Khóa/Mở khóa (hỏi lại trước khi khóa).
- M2 thêm: dòng "Tải lên bởi …", "Xác nhận bởi … lúc …"; thẻ Lịch sử thêm cột Người sửa.

## Quy tắc kiểm tra
Mức **Lỗi**: R1, R3. Mức **Cần xem**: R2, R4, R5. Giá trị ghi "/" là không đo, không xét R1. Các ô cùng một dòng của bảng mắc cùng một quy tắc thì gộp thành một cảnh báo, ghi rõ các pha (ví dụ "pha A, B").

- R1 (`vuot_gioi_han`). Giá trị đo không thỏa giới hạn thì báo Lỗi, ghi rõ giá trị, giới hạn và nguồn giới hạn. Đổi về cùng đơn vị trước khi so (2,11 GΩ = 2.110 MΩ). Lấy giới hạn theo thứ tự: (1) bảng giới hạn trong ứng dụng, nếu có dòng khớp loại thiết bị và phép thử; (2) giới hạn ghi trong biên bản do AI đọc; (3) không có thì không báo vượt, chỉ hiện "chưa có giới hạn để so" trong bảng kết quả.
  Bảng làm sẵn cho máy biến dòng:
  - Điện trở cách điện cuộn thứ cấp > 2 MΩ; cuộn sơ cấp > 500 MΩ (theo dòng giới hạn in trong mẫu, QCVN QTĐ-5/BCT).
  - Sai số tỉ số biến, so theo cấp chính xác của **đúng cuộn đó ở đúng pha đó**: cấp 0.2 → |sai số| ≤ 0,2 %; cấp 0.5 → ≤ 0,5 %; cấp 5P… → ≤ 1 % (theo IEC 61869-2 in trong mẫu).
  - Cực tính khác "OK"/"Đúng" thì báo.
  - Tổn hao điện môi tgδ ≤ 0,5 % (mức tạm, xem Cần xác nhận).
  - Kiểm tra bên ngoài có hạng mục "Không" thì báo.
  - Điện trở một chiều cuộn dây: chênh lệch so với lần thử trước của cùng thiết bị, cùng cuộn > 2 % thì báo (biên bản không ghi thông số nhà chế tạo; đã xác nhận). Không so giữa các pha với nhau vì các cuộn khác cấp (mẫu: pha C cuộn 2 là 4,1989 Ω, pha A 3,2369 Ω).
- R2 (`thieu_thong_tin`).
  - Thiếu một mục bắt buộc (số biên bản, loại thiết bị, số chế tạo của từng thiết bị, ngày thử, kết luận) hoặc không đọc được bảng kết quả nào.
  - Ô giá trị bị bỏ trống (khác với "/").
  - Máy biến dòng: cuộn dây có trong bảng đặc tính của pha đó nhưng bảng điện trở cách điện, tỉ số biến hoặc điện trở cuộn dây ghi "/" ở pha đó (đã xác nhận).
  - Máy biến dòng: dòng điện trở cách điện cuộn sơ cấp ghi "/" (đã xác nhận).
  - Biên bản có dòng giới hạn hoặc "giá trị cho phép" nhưng để trống (đã xác nhận).
  - Máy biến dòng: cuộn bảo vệ (cấp 5P…) không có giá trị điểm gấp khúc Ek.
- R3 (`mau_thuan`).
  - Kết luận "Đạt" mà có R1, hoặc kết luận "Không đạt" mà không có R1 nào.
  - Ngày phát hành trước ngày thử xong; năm sản xuất sau ngày thử.
  - Nhiệt độ ghi ở bảng đo nằm ngoài khoảng điều kiện môi trường ghi ở phần đầu (mẫu: 30±3 °C, tức 27–33 °C).
  - Bảng đo có giá trị cho cuộn mà pha đó không có trong bảng đặc tính (ví dụ ghi cực tính cho cuộn không tồn tại; đã xác nhận).
  - Thiết bị dùng để thử có ngày hiệu chuẩn cách ngày thử quá 12 tháng.
  - Thông tin thiết bị (hãng, năm sản xuất, tỉ số, cấp chính xác) khác với lần thử trước của cùng số chế tạo.
- R4 (`trung_lap`). Cùng số biên bản với một biên bản khác chưa xóa, hoặc cùng số chế tạo và cùng ngày bắt đầu thử: báo "Có thể trùng với biên bản ..." kèm đường dẫn. Người dùng tự quyết xác nhận hay xóa.
- R5 (`doc_khong_chac`). AI đánh dấu không chắc (chữ mờ, bị dấu đè): báo Cần xem. Người dùng sửa hoặc bấm "Đúng rồi" trên ô đó thì hết.

## Cần xác nhận
Các giá trị dưới đây đều sửa được trong bảng Giới hạn kiểm tra hoặc bật/tắt được. Người nên xác nhận: kỹ sư thí nghiệm của đơn vị.
- Mức tgδ ≤ 0,5 % cho máy biến dòng khi biên bản để trống "giá trị cho phép" (mẫu trang 3, bảng 11.6: giá trị 0,1525–0,2826 % nên không báo vượt).
- Thiết bị dùng để thử: hiệu chuẩn quá 12 tháng thì báo. Mẫu hiệu chuẩn 5/2024, thử 7/2024: không báo.
- Điểm gấp khúc Ek chỉ bắt buộc ở cuộn bảo vệ 5P. Mẫu: cuộn cấp 0.2 ghi "/", cuộn 5P đều có giá trị: không báo.

## Dùng AI
- **Đọc biên bản** (GĐ1): đầu vào là ảnh các trang PDF. AI trả về dữ liệu có cấu trúc theo mục Dữ liệu; mỗi giá trị kèm trang, khung vị trí và mức chắc chắn. Người dùng duyệt ở M2 trước khi bấm Xác nhận; chưa xác nhận thì chưa là dữ liệu chính thức.
- AI không tự quyết đạt hay không: quy tắc R1–R5 do ứng dụng tính.
- **Chatbot** (GĐ4): chỉ đọc dữ liệu đã xác nhận, không sửa dữ liệu. Mỗi câu trả lời kèm đường dẫn tới biên bản nguồn; không tìm thấy thì nói không có, không đoán.

## Ghi chú kỹ thuật
- Đăng nhập: ứng dụng chạy bằng `http://` trong mạng nội bộ, không mã hóa đường truyền, nên mật khẩu đi qua mạng ở dạng đọc được. Đăng nhập chặn người không có tài khoản và ghi được ai làm gì, không chống được người nghe lén trong mạng. Mật khẩu không lưu nguyên văn. Ghi nhớ đăng nhập bằng phiên lưu ở máy chủ; tắt máy chủ không làm mất phiên.
- Quên mật khẩu mà không còn ai đăng nhập được (ví dụ chỉ có một tài khoản): người quản lý máy chủ chạy lệnh đặt lại mật khẩu (ghi trong README).
- File mẫu: bản scan 4 trang, khổ A4, **không có lớp chữ**, có dấu đỏ đè lên một số chữ ở mép phải. Chữ in tiếng Việt kèm tiếng Anh. Bảng có ô gộp (ví dụ cột Phase ở bảng 11.3 gộp 5 dòng). Số dùng dấu chấm thập phân ("2.11", "-0.07"); ứng dụng hiện theo kiểu Việt Nam ("2,11") nhưng vẫn giữ nguyên văn.
- Cách đọc: chuyển từng trang thành ảnh, gửi cho AI kèm hướng dẫn trả về đúng khuôn dữ liệu. Biên bản dài thì gửi theo nhóm trang. Ước tính khoảng 1 phút cho một biên bản 4 trang; trong lúc đó trạng thái là "Đang đọc", người dùng làm việc khác được.
- Ứng dụng chạy trong mạng nội bộ nhưng máy chạy ứng dụng cần ra được Internet để dùng AI. Mất mạng thì vẫn xem, sửa, xác nhận, tra cứu được; chỉ đọc mới và chatbot báo lỗi.
- Chỉ vị trí: AI trả về khung vị trí (theo tỉ lệ chiều ngang, chiều dọc trang) cho từng giá trị. Khung này là gần đúng, nên ứng dụng nới rộng khung một chút khi tô. Không có khung thì chỉ nhảy tới trang và tô cả dòng/bảng chứa giá trị nếu có.
- Giá trị ghi theo pha nhưng có ngoại lệ trong ô (ví dụ "0.2 (pha A, B)/5P20 (pha C)"): AI tách ra theo từng pha.
- "Tháng 7" trong câu hỏi chatbot hiểu theo ngày bắt đầu thử.
- Thông báo lỗi (ví dụ):
  - AI không trả lời: "Chưa đọc được biên bản vì không kết nối được dịch vụ AI. File đã được lưu, bấm Đọc lại khi có mạng."
  - AI hết hạn mức hoặc khóa sai: "Dịch vụ AI từ chối yêu cầu (hết hạn mức hoặc khóa không đúng). Báo người quản trị máy chủ."
  - Cơ sở dữ liệu lỗi khi lưu: "Chưa lưu được. Các chỗ bạn vừa sửa vẫn còn trên màn hình, hãy bấm lại sau ít phút."
  - Không tải được trang: "Không kết nối được máy chủ. Kiểm tra máy chạy ứng dụng còn bật không."

## Tiêu chí chấp nhận
Dữ liệu thử: file mẫu `samples/bien-ban-03.pdf`; các tiêu chí ghi "(dữ liệu thử)" dùng bản biên bản mẫu đã sửa giá trị trong ứng dụng hoặc dữ liệu tạo sẵn trong test.

- [ ] C1. Khi tải `bien-ban-03.pdf` lên thì biên bản hiện ở M1 với trạng thái "Đang đọc", sau đó "Chờ duyệt".
- [ ] C2. Khi tải một file .docx thì thấy báo "File không phải PDF, đã bỏ qua" và không có biên bản mới.
- [ ] C3. Khi mở biên bản mẫu thì thấy số biên bản "03-07/2024/BCKQ-TPPĐN3", loại "Máy biến dòng điện", ngày thử 03/07/2024 – 07/07/2024, ngày phát hành 30/07/2024, kết luận "Đạt", và 3 thiết bị: Trench 2101036 (pha A, 2021), 2101037 (pha B, 2021), 1901825 (pha C, 2019).
- [ ] C4. Khi mở biên bản mẫu thì thấy đủ 6 bảng kết quả 11.2–11.7; bảng 11.3 có 15 dòng tỉ số biến (pha C cuộn 5S1-5S2 ghi tỉ số "/"), pha A cuộn 1S1-1S2 sai số −0,07 %, tỉ số 600/0,9993; bảng 11.4 pha A cuộn 1 là 3,1898 Ω.
- [ ] C5. Khi mở biên bản mẫu thì **không** có cảnh báo vượt giới hạn: điện trở cách điện thấp nhất 2,01 GΩ > 2 MΩ; pha A cuộn 3S1-3S2 sai số −0,23 % không bị báo vì cuộn này cấp 5P20 (giới hạn 1 %); pha C cuộn 2S1-2S2 sai số −0,12 % so với giới hạn 1 % (cấp 5P20 ở pha C).
- [ ] C6. Khi mở biên bản mẫu thì thấy các cảnh báo Cần xem/Lỗi đúng như đã xác nhận (3 cảnh báo thiếu ở bảng 11.2 và 11.6, 1 cảnh báo mâu thuẫn ở bảng 11.3 pha C cuộn 5), và không có cảnh báo nhiệt độ (27 °C nằm trong 27–33 °C). Ngoài ra chỉ có thể có thêm cảnh báo "AI đọc không chắc".
- [ ] C7. Khi bấm cảnh báo ở bảng 11.3 pha C cuộn 5S1-5S2 thì PDF chuyển sang trang 2 và có khung tô quanh dòng đó.
- [ ] C8. Khi sửa sai số pha B cuộn 1S1-1S2 từ −0,03 thành −0,25 (dữ liệu thử) thì ngay lập tức có cảnh báo Lỗi "vượt giới hạn 0,2 % (cấp 0.2)" và cảnh báo Lỗi mâu thuẫn "kết luận Đạt nhưng có giá trị vượt giới hạn".
- [ ] C9. Khi sửa điện trở cách điện sơ cấp pha A thành "0.4" GΩ (dữ liệu thử) thì có cảnh báo vượt "400 MΩ < 500 MΩ".
- [ ] C10. Khi bấm Xác nhận thì trạng thái thành "Đã xác nhận", 3 thiết bị xuất hiện ở M3, và tab Lịch sử có dòng "AI đọc: −0,03 → −0,25" (nếu đã sửa ở C8).
- [ ] C11. Khi sửa một ô của biên bản đã xác nhận rồi bấm Lưu thay đổi thì Lịch sử có thêm dòng ghi "sau xác nhận" và cảnh báo được tính lại.
- [ ] C12. Khi tải `bien-ban-03.pdf` lần thứ hai thì bản mới có cảnh báo "Có thể trùng với biên bản 03-07/2024/BCKQ-TPPĐN3", bấm vào mở bản cũ; vẫn xác nhận được nếu muốn.
- [ ] C13. Khi xóa biên bản chưa xác nhận thì có hỏi lại, đồng ý thì biên bản biến mất khỏi mọi bộ lọc. Khi xóa biên bản đã xác nhận thì nó chỉ còn ở bộ lọc "Đã ẩn" và bấm Khôi phục thì trở lại.
- [ ] C14. Khi xóa thiết bị 2101036 đang có biên bản thì thấy báo "Không xóa được: thiết bị còn 1 biên bản".
- [ ] C15. Khi máy chạy ứng dụng mất mạng mà tải biên bản lên thì biên bản ở trạng thái "Đọc lỗi" với lời báo dễ hiểu; có mạng lại bấm Đọc lại thì đọc được.
- [ ] C16. Khi bấm ô số "Có cảnh báo" ở M1 thì bảng chỉ còn đúng những biên bản có ít nhất một cảnh báo, và số dòng bằng con số trên ô.
- [ ] C17. Khi sửa giới hạn tgδ thành ≤ 0,2 % trong Giới hạn kiểm tra thì biên bản mẫu (chưa xác nhận) có cảnh báo vượt ở B-G 0,2826 %.
- [ ] C18. Khi mở thiết bị 2101036 ở M3 thì thấy lần thử 03/07/2024 kèm đường dẫn tới biên bản, và bảng so sánh giá trị theo các lần thử.
- [ ] C19. Với 2 biên bản đã xác nhận của cùng thiết bị (dữ liệu thử), lần sau có điện trở cuộn 1 pha A là 3,2600 Ω (chênh 2,2 % so với 3,1898 Ω) thì có cảnh báo; 3,2400 Ω (chênh 1,6 %) thì không.
- [ ] C20. Khi lọc M1 theo loại "Máy biến dòng" rồi bấm Xuất Excel thì file có 3 trang tính; trang Biên bản chỉ có các biên bản đang hiện; trang Kết quả đo của biên bản mẫu có giá trị nguyên văn "-0.07" và giá trị số −0,07, đơn vị "%".
- [ ] C21. Từ một máy khác trong cùng mạng, mở địa chỉ ứng dụng thì dùng được như trên máy chủ.
- [ ] C22. Với dữ liệu thử có 3 biên bản đã xác nhận thử trong tháng 7/2024, 1 biên bản có cảnh báo: hỏi chatbot "thiết bị nào có cảnh báo trong tháng 7" thì trả lời đúng thiết bị đó kèm đường dẫn mở được biên bản nguồn; biên bản chưa xác nhận không được nhắc tới.
- [ ] C23. Khi dịch vụ AI không trả lời thì khung chat báo "Chưa trả lời được vì không kết nối được dịch vụ AI", các trang khác vẫn dùng bình thường.
- [ ] C24. Khi chưa có tài khoản nào, mở ứng dụng thì thấy mẫu Tạo tài khoản đầu tiên; tạo "Nguyễn Văn An" / `an` xong thì vào thẳng trang Biên bản, góc trên hiện "Nguyễn Văn An".
- [ ] C25. Khi chưa đăng nhập, mở thẳng địa chỉ trang Thiết bị, file PDF hoặc gọi xuất Excel thì bị đưa về trang Đăng nhập (hoặc bị từ chối), không thấy dữ liệu.
- [ ] C26. Khi nhập sai mật khẩu thì thấy "Sai tên đăng nhập hoặc mật khẩu"; sai lần thứ 5 liên tiếp thì thấy "Tạm khóa 5 phút", nhập đúng trong 5 phút đó vẫn không vào được.
- [ ] C27. Khi `an` thêm tài khoản "Trần Thị Bình" / `binh` với mật khẩu tạm thì `binh` đăng nhập xong phải đổi mật khẩu mới vào được; mật khẩu dưới 8 ký tự thì báo "Mật khẩu cần ít nhất 8 ký tự".
- [ ] C28. Khi `an` khóa `binh` thì `binh` đang mở ứng dụng ở máy khác bị đưa về trang Đăng nhập ở lần bấm tiếp theo và không đăng nhập lại được; `an` không thấy nút Khóa ở dòng của chính mình.
- [ ] C29. Khi `binh` sửa một ô rồi xác nhận biên bản thì dòng đó trong thẻ Lịch sử có người sửa "Trần Thị Bình", và biên bản hiện "Xác nhận bởi Trần Thị Bình"; xuất Excel thì trang Biên bản có cột Người xác nhận ghi "Trần Thị Bình"; biên bản và lịch sử có từ trước ghi "Không rõ".
- [ ] C30. Khi đăng nhập lần cuối cách đây hơn 7 ngày (dữ liệu thử) thì mở ứng dụng phải đăng nhập lại; khi bật lại máy chủ trong vòng 7 ngày thì không phải đăng nhập lại.

## Giai đoạn
### GĐ1. Tải lên, AI đọc, duyệt và xác nhận
- Chức năng: F1, F2, F3, F6, F7, F8, F9, F10, F15, F16
- Hoàn thành khi: C1, C2, C3, C4, C10, C11, C13, C15, C16, C21

### GĐ2. Cảnh báo và chỉ vị trí trên PDF
- Chức năng: F4, F5, F11
- Hoàn thành khi: C5, C6, C7, C8, C9, C12, C17

### GĐ3. Thiết bị và xuất Excel
- Chức năng: F12, F13, F14
- Hoàn thành khi: C14, C18, C19, C20

### GĐ4. Chatbot
- Chức năng: F17
- Hoàn thành khi: C22, C23

### GĐ5. Đăng nhập và ghi tên người làm
- Chức năng: F18, F19, F20
- Hoàn thành khi: C24, C25, C26, C27, C28, C29, C30

## Để sau
- Bảng giới hạn làm sẵn cho các loại khác (máy biến áp, máy cắt...). Hiện các loại này dùng giới hạn ghi trong biên bản.
- Lưu thông số nhà chế tạo cho từng thiết bị để so điện trở cuộn dây đúng theo tiêu chuẩn.
- Biểu đồ xu hướng giá trị đo theo thời gian.
- Nhận dạng chữ ngay trên máy để tô vị trí chính xác hơn.
- Phân quyền (ví dụ người chỉ được xem); quên mật khẩu tự lấy lại qua email; ghi người dùng chatbot.
- Nhắc lịch thử nghiệm định kỳ đến hạn.
- Các mục chung không lưu riêng: mục 10 (dạng trình bày kết quả), quy tắc quyết định ở mục 12 (ILAC G8), mục 13 (thông tin khác). Vẫn xem được trên PDF.
