// Gọi máy chủ (/api) và kiểu dữ liệu trả về. Lỗi luôn đổi thành câu tiếng Việt dễ hiểu.

export type Status = "dang_doc" | "doc_loi" | "cho_duyet" | "da_xac_nhan" | "da_an"

export const STATUS_LABEL: Record<Status, string> = {
  dang_doc: "Đang đọc",
  doc_loi: "Đọc lỗi",
  cho_duyet: "Chờ duyệt",
  da_xac_nhan: "Đã xác nhận",
  da_an: "Đã ẩn",
}

/** Một giá trị AI đọc được: chữ nguyên văn, trang, khung vị trí (tỉ lệ 0..1 của trang), AI có chắc không */
export type Value = { gia_tri: string; trang: number | null; khung: number[] | null; chac: boolean }
export type Column = { ten: string; loai: "nhan" | "gia_tri"; pha: string; don_vi: string }
export type ResultTable = {
  muc: string; ten: string; trang: number | null; dieu_kien: string; gioi_han: string
  cot: Column[]; dong: { pha: string; o: Value[] }[]
}
export type Doc = {
  fields: Record<string, Value>
  thiet_bi: { pha: string; so_che_tao: Value; nam_san_xuat: Value }[]
  dac_tinh_khac: { ten: string; gia_tri: Value }[]
  cuon_day: { ten: string; ti_so: string; cong_suat: string; cap: { pha: string; cap: string }[]; trang: number | null; khung: number[] | null }[]
  thiet_bi_thu: { ma: string; ten: string; hang: string; hieu_chuan: string; trang: number | null; khung: number[] | null }[]
  kiem_tra_ngoai: { hang_muc: string; ket_qua: string; trang: number | null; khung: number[] | null }[]
  bang: ResultTable[]
}

export type Level = "loi" | "can_xem"
export type Rule = "vuot_gioi_han" | "thieu_thong_tin" | "mau_thuan" | "trung_lap" | "doc_khong_chac"
export const RULE_LABEL: Record<Rule, string> = {
  vuot_gioi_han: "Vượt giới hạn",
  thieu_thong_tin: "Thiếu thông tin",
  mau_thuan: "Mâu thuẫn",
  trung_lap: "Có thể trùng",
  doc_khong_chac: "AI đọc không chắc",
}
/** Cảnh báo: trang, khung (tỉ lệ 0..1 của trang), các ô liên quan, biên bản liên quan (trùng, lần thử trước) */
export type Warning = {
  id: string; rule: Rule; level: Level; text: string; page: number | null; box: number[] | null
  path: Path | null; paths: Path[]; link_report: number | null
}
export type Limit = {
  id: number; loai: string; phep_thu: string; dai_luong: string; ap_dung: string; phep_so: string
  gia_tri: string; don_vi: string; nguon: string; bat: boolean; tam: boolean; thu_tu: number
}
export type LimitInput = Omit<Limit, "id" | "tam" | "thu_tu">

export type ReportItem = {
  id: number; file_name: string; so: string | null; loai: string | null; vi_tri: string | null; hang: string | null
  serials: string[]; ngay_tu: string | null; ngay_den: string | null; ket_luan: string | null; status: Status
  error: string | null; pages: number | null; uploaded_at: string; confirmed_at: string | null; warnings: Warning[]
  /** Họ tên người tải lên, người xác nhận; "Không rõ" nếu làm trước khi có đăng nhập */
  uploaded_by: string; confirmed_by: string | null
}
export type HistoryEntry = { at: string; item: string; old: string; new: string; after_confirm: boolean; nguoi: string }
/** Tài khoản đăng nhập */
export type Account = {
  id: number; ho_ten: string; ten_dang_nhap: string; khoa: boolean; mat_khau_tam: boolean
  dang_nhap_gan_nhat: string | null; tao_luc: string
}
export type AuthState = { has_users: boolean; user: Account | null }
export type ReportDetail = ReportItem & {
  doc: Doc | null; table_notes: Record<string, string>; field_labels: Record<string, string>; info_fields: string[]; device_fields: string[]; history: HistoryEntry[]
}
export type Counts = { loi: number; can_xem: number }
export type Device = {
  id: number; serial: string; hang: string | null; loai: string | null; pha: string | null; vi_tri: string | null
  nam: string | null; kieu: string | null; dien_ap: string | null; tan_so: string | null; lap_dat: string | null
  dac_tinh: { ten: string; gia_tri: string }[]; tests: number
  last_date: string | null; last_ket_luan: string | null; last_report_id: number | null; last_warnings: Counts
}
/** Mục sửa được ở danh mục (hãng và số chế tạo sửa trong biên bản) */
export type DeviceInput = Partial<Pick<Device, "loai" | "pha" | "vi_tri" | "nam" | "kieu" | "dien_ap" | "tan_so" | "lap_dat">>
export type DeviceTest = { report_id: number; so: string | null; ngay_tu: string | null; ngay_den: string | null; ket_luan: string | null; warnings: Counts }
export type DeviceDetail = Device & {
  hidden_reports: number; test_list: DeviceTest[]
  compare: { tests: { report_id: number; so: string | null; ngay_tu: string | null }[]; rows: { item: string; unit: string; values: (string | null)[] }[] }
}
/** Câu trả lời của chatbot: chữ và các biên bản nguồn (đã xác nhận) */
export type ChatAnswer = { text: string; sources: { report_id: number; so: string }[] }
export type Path = (string | number)[]
export type Change = { path: Path; value: string }

const NO_SERVER = "Không kết nối được máy chủ ứng dụng. Kiểm tra máy chạy ứng dụng còn bật và cùng mạng, rồi thử lại."
const SERVER_ERROR = "Máy chủ ứng dụng gặp lỗi. Các chỗ bạn vừa sửa vẫn còn trên màn hình, hãy thử lại sau ít phút."

/** Máy chủ báo hết đăng nhập (401) hoặc phải đổi mật khẩu tạm (403): trang Đăng nhập lắng nghe để đưa người dùng về */
type AuthLost = "login" | "temp_password"
const authListeners = new Set<(why: AuthLost) => void>()
export const onAuthLost = (fn: (why: AuthLost) => void) => { authListeners.add(fn); return () => { authListeners.delete(fn) } }
const checkAuth = (status: number, code: unknown) => {
  if ((status === 401 && code === "login") || (status === 403 && code === "temp_password")) authListeners.forEach((l) => l(code))
}

async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, {
      method,
      ...(body instanceof FormData ? { body } : body !== undefined ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } } : {}),
    })
  } catch {
    throw new Error(NO_SERVER)
  }
  if (!res.ok) {
    let detail = ""
    let code: unknown
    try { const j = await res.json(); code = j.code; if (typeof j.detail === "string") detail = j.detail } catch { /* không phải JSON */ }
    checkAuth(res.status, code)
    throw new Error(detail || SERVER_ERROR)
  }
  return res.json()
}

export const api = {
  reports: () => call<ReportItem[]>("GET", "/api/reports"),
  report: (id: number) => call<ReportDetail>("GET", `/api/reports/${id}`),
  pdfUrl: (id: number) => `/api/reports/${id}/pdf`,
  upload: (files: File[]) => {
    const fd = new FormData()
    files.forEach((f) => fd.append("files", f))
    return call<{ created: number[]; skipped: { file: string; reason: string }[] }>("POST", "/api/reports", fd)
  },
  edit: (id: number, changes: Change[]) => call<ReportDetail>("PATCH", `/api/reports/${id}`, { changes }),
  confirm: (id: number, changes: Change[]) => call<ReportDetail>("POST", `/api/reports/${id}/confirm`, { changes }),
  reread: (id: number) => call<ReportItem>("POST", `/api/reports/${id}/reread`),
  restore: (id: number) => call<ReportItem>("POST", `/api/reports/${id}/restore`),
  remove: (id: number) => call<{ deleted?: boolean; hidden?: boolean }>("DELETE", `/api/reports/${id}`),
  accept: (id: number, paths: Path[]) => call<ReportDetail>("POST", `/api/reports/${id}/accept`, { paths }),
  chat: (messages: { role: "user" | "assistant"; text: string }[]) => call<ChatAnswer>("POST", "/api/chat", { messages }),
  devices: () => call<Device[]>("GET", "/api/devices"),
  device: (id: number) => call<DeviceDetail>("GET", `/api/devices/${id}`),
  editDevice: (id: number, x: DeviceInput) => call<DeviceDetail>("PATCH", `/api/devices/${id}`, x),
  removeDevice: (id: number) => call<{ deleted: boolean }>("DELETE", `/api/devices/${id}`),
  /** Tải file Excel của các biên bản đang hiện về máy */
  exportExcel: async (ids: number[]) => {
    let res: Response
    try {
      res = await fetch("/api/export", { method: "POST", body: JSON.stringify({ ids }), headers: { "Content-Type": "application/json" } })
    } catch {
      throw new Error(NO_SERVER)
    }
    if (!res.ok) {
      let detail = ""
      try { const j = await res.json(); checkAuth(res.status, j.code); detail = typeof j.detail === "string" ? j.detail : "" } catch { /* không phải JSON */ }
      throw new Error(detail || SERVER_ERROR)
    }
    const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "bien-ban.xlsx"
    const url = URL.createObjectURL(await res.blob())
    const a = document.createElement("a")
    a.href = url; a.download = name; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  },
  limits: () => call<{ limits: Limit[]; ops: Record<string, string> }>("GET", "/api/limits"),
  addLimit: (x: LimitInput) => call<Limit>("POST", "/api/limits", x),
  editLimit: (id: number, x: Partial<LimitInput>) => call<Limit>("PATCH", `/api/limits/${id}`, x),
  // Đăng nhập và tài khoản
  authState: () => call<AuthState>("GET", "/api/auth/state"),
  login: (ten_dang_nhap: string, mat_khau: string) => call<{ user: Account }>("POST", "/api/auth/login", { ten_dang_nhap, mat_khau }),
  setup: (ho_ten: string, ten_dang_nhap: string, mat_khau: string) => call<{ user: Account }>("POST", "/api/auth/setup", { ho_ten, ten_dang_nhap, mat_khau }),
  logout: () => call<{ ok: boolean }>("POST", "/api/auth/logout"),
  changePassword: (mat_khau_moi: string, mat_khau_cu?: string) => call<{ user: Account }>("POST", "/api/auth/password", { mat_khau_cu, mat_khau_moi }),
  accounts: () => call<Account[]>("GET", "/api/accounts"),
  addAccount: (ho_ten: string, ten_dang_nhap: string, mat_khau: string) => call<Account>("POST", "/api/accounts", { ho_ten, ten_dang_nhap, mat_khau }),
  resetAccount: (id: number, mat_khau: string) => call<Account>("POST", `/api/accounts/${id}/reset`, { mat_khau }),
  lockAccount: (id: number, khoa: boolean) => call<Account>("POST", `/api/accounts/${id}/lock`, { khoa }),
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : SERVER_ERROR)
