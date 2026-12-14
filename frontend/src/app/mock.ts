// Dữ liệu giả cho giao diện mẫu phần đăng nhập và tài khoản (GĐ5). Khi xây thật sẽ thay bằng lệnh gọi máy chủ.
export type Account = {
  id: number; ho_ten: string; ten_dang_nhap: string; khoa: boolean; mat_khau_tam: boolean
  dang_nhap_gan_nhat: string | null; tao_luc: string
}

export const ME_ID = 1

export const mockAccounts: Account[] = [
  { id: 1, ho_ten: "Nguyễn Văn An", ten_dang_nhap: "an", khoa: false, mat_khau_tam: false, dang_nhap_gan_nhat: "2026-12-14T08:02:00", tao_luc: "2026-12-14T08:00:00" },
  { id: 2, ho_ten: "Trần Thị Bình", ten_dang_nhap: "binh", khoa: false, mat_khau_tam: true, dang_nhap_gan_nhat: null, tao_luc: "2026-12-14T08:10:00" },
  { id: 3, ho_ten: "Phạm Minh Châu", ten_dang_nhap: "chau", khoa: false, mat_khau_tam: false, dang_nhap_gan_nhat: "2026-12-12T15:40:00", tao_luc: "2026-12-14T08:11:00" },
  { id: 4, ho_ten: "Lê Hoàng Cường", ten_dang_nhap: "cuong", khoa: true, mat_khau_tam: false, dang_nhap_gan_nhat: "2026-11-28T10:15:00", tao_luc: "2026-12-14T08:12:00" },
]

// Biên bản mẫu 03-07/2024/BCKQ-TPPĐN3: phần thông tin người làm và lịch sử có cột người sửa
export const mockReport = {
  so: "03-07/2024/BCKQ-TPPĐN3",
  file_name: "bien-ban-03.pdf",
  tai_len_boi: "Nguyễn Văn An", tai_len_luc: "2026-12-14T09:12:00",
  xac_nhan_boi: "Trần Thị Bình", xac_nhan_luc: "2026-12-14T10:05:00",
}

export const mockHistory = [
  { at: "2026-12-14T10:20:00", nguoi: "Phạm Minh Châu", item: "Bảng 11.6 · pha B-G · tgδ", old: "0.2826", new: "0.2862", after: true },
  { at: "2026-12-14T10:01:00", nguoi: "Trần Thị Bình", item: "Bảng 11.3 · pha B · 1S1-1S2 · sai số", old: "AI đọc: -0.03", new: "-0.25", after: false },
  { at: "2026-12-14T09:40:00", nguoi: "Nguyễn Văn An", item: "Đọc lại", old: "", new: "", after: false },
  { at: "2024-08-02T14:30:00", nguoi: null, item: "Thông tin chung · nơi thử nghiệm", old: "AI đọc: TBA 220kV", new: "TBA 220kV Đà Nẵng", after: false },
]
