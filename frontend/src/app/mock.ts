// Dữ liệu giả cho giao diện mẫu. Số liệu biên bản 03-07/2024 lấy theo file mẫu samples/bien-ban-03.pdf.

export type Status = "dang_doc" | "doc_loi" | "cho_duyet" | "da_xac_nhan" | "da_an"
export type Level = "loi" | "can_xem"
export type Rule = "vuot_gioi_han" | "thieu_thong_tin" | "mau_thuan" | "trung_lap" | "doc_khong_chac"

export type Warning = {
  id: string
  rule: Rule
  level: Level
  text: string
  page: number
  /** Khóa dòng trên trang PDF và trong bảng dữ liệu */
  target?: string
  /** Biên bản liên quan (cảnh báo trùng) */
  linkReport?: string
}

export type Report = {
  id: string
  so: string
  file: string
  loai: string
  viTri: string
  serials: string[]
  hang: string
  ngayTu: string
  ngayDen: string
  ngayPhatHanh: string
  ketLuan: "Đạt" | "Không đạt" | ""
  status: Status
  warnings: Warning[]
  uploaded: string
  confirmed?: string
  error?: string
  pages: number
}

export const STATUS_LABEL: Record<Status, string> = {
  dang_doc: "Đang đọc",
  doc_loi: "Đọc lỗi",
  cho_duyet: "Chờ duyệt",
  da_xac_nhan: "Đã xác nhận",
  da_an: "Đã ẩn",
}

export const RULE_LABEL: Record<Rule, string> = {
  vuot_gioi_han: "Vượt giới hạn",
  thieu_thong_tin: "Thiếu thông tin",
  mau_thuan: "Mâu thuẫn",
  trung_lap: "Có thể trùng",
  doc_khong_chac: "AI đọc không chắc",
}

export const LOAI_TB = ["Máy biến dòng điện", "Máy biến điện áp", "Máy biến áp lực", "Máy cắt"]

const sampleWarnings: Warning[] = [
  { id: "w1", rule: "mau_thuan", level: "loi", page: 2, target: "t113-C-5",
    text: "Bảng 11.3, pha C cuộn 5S1-5S2: ghi cực tính \"OK\" nhưng trang 1 ghi cuộn 5 chỉ có ở pha A, B." },
  { id: "w2", rule: "thieu_thong_tin", level: "can_xem", page: 2, target: "t112-pri",
    text: "Bảng 11.2, cuộn sơ cấp: không có giá trị (ghi \"/\") ở pha A, B, C." },
  { id: "w3", rule: "thieu_thong_tin", level: "can_xem", page: 2, target: "t112-s5",
    text: "Bảng 11.2, cuộn 5: không có giá trị ở pha A, B dù pha A, B có cuộn 5S1-5S2." },
  { id: "w4", rule: "thieu_thong_tin", level: "can_xem", page: 3, target: "t116-limit",
    text: "Bảng 11.6: dòng \"Giá trị cho phép theo nhà chế tạo\" để trống. Đang so tạm với tgδ ≤ 0,5 %." },
  { id: "w5", rule: "doc_khong_chac", level: "can_xem", page: 2, target: "t113-C-1",
    text: "Bảng 11.3, pha C cuộn 1S1-1S2: tỉ số \"600/1.0006\" bị dấu đè, AI đọc không chắc." },
]

export const initialReports: Report[] = [
  { id: "r1", so: "03-07/2024/BCKQ-TPPĐN3", file: "bien-ban-03.pdf", loai: "Máy biến dòng điện", viTri: "TI271",
    serials: ["2101036", "2101037", "1901825"], hang: "Trench", ngayTu: "2024-07-03", ngayDen: "2024-07-07",
    ngayPhatHanh: "2024-07-30", ketLuan: "Đạt", status: "cho_duyet", warnings: sampleWarnings, uploaded: "01/08/2024 09:12", pages: 4 },
  { id: "r2", so: "03-07/2024/BCKQ-TPPĐN3", file: "bien-ban-03 (1).pdf", loai: "Máy biến dòng điện", viTri: "TI271",
    serials: ["2101036", "2101037", "1901825"], hang: "Trench", ngayTu: "2024-07-03", ngayDen: "2024-07-07",
    ngayPhatHanh: "2024-07-30", ketLuan: "Đạt", status: "cho_duyet", uploaded: "02/08/2024 14:40", pages: 4,
    warnings: [{ id: "w9", rule: "trung_lap", level: "can_xem", page: 1, target: "info-so", linkReport: "r1",
      text: "Có thể trùng với biên bản 03-07/2024/BCKQ-TPPĐN3 tải lên ngày 01/08/2024 (cùng số biên bản)." }, ...sampleWarnings] },
  { id: "r3", so: "05-07/2024/BCKQ-TPPĐN3", file: "bien-ban-05.pdf", loai: "Máy biến dòng điện", viTri: "TI272",
    serials: ["2101040", "2101041", "2101042"], hang: "Trench", ngayTu: "2024-07-09", ngayDen: "2024-07-11",
    ngayPhatHanh: "2024-07-30", ketLuan: "Đạt", status: "da_xac_nhan", warnings: [], uploaded: "01/08/2024 09:15",
    confirmed: "01/08/2024 10:02", pages: 4 },
  { id: "r4", so: "11-07/2024/BCKQ-TPPĐN3", file: "mba-t1-2024.pdf", loai: "Máy biến áp lực", viTri: "T1",
    serials: ["1ZVN-240117"], hang: "ABB", ngayTu: "2024-07-15", ngayDen: "2024-07-18", ngayPhatHanh: "2024-07-31",
    ketLuan: "Không đạt", status: "da_xac_nhan", uploaded: "05/08/2024 08:30", confirmed: "05/08/2024 09:10", pages: 9,
    warnings: [{ id: "w10", rule: "vuot_gioi_han", level: "loi", page: 6, target: "t116-B-G",
      text: "Tổn hao điện môi cuộn cao áp: tgδ 0,72 % vượt giới hạn ≤ 0,5 % (ghi trong biên bản, trang 6)." }] },
  { id: "r5", so: "02-08/2024/BCKQ-TPPĐN3", file: "may-cat-271.pdf", loai: "Máy cắt", viTri: "271",
    serials: ["35118457"], hang: "Siemens", ngayTu: "2024-08-06", ngayDen: "2024-08-06", ngayPhatHanh: "2024-08-12",
    ketLuan: "Đạt", status: "da_xac_nhan", uploaded: "13/08/2024 10:05", confirmed: "13/08/2024 10:40", pages: 5,
    warnings: [{ id: "w11", rule: "thieu_thong_tin", level: "can_xem", page: 1, target: "info-nam",
      text: "Thiếu năm sản xuất của thiết bị 35118457." }] },
  { id: "r6", so: "", file: "bien-ban-07.pdf", loai: "", viTri: "", serials: [], hang: "", ngayTu: "", ngayDen: "",
    ngayPhatHanh: "", ketLuan: "", status: "dang_doc", warnings: [], uploaded: "14/08/2024 08:01", pages: 6 },
  { id: "r7", so: "", file: "bien-ban-08.pdf", loai: "", viTri: "", serials: [], hang: "", ngayTu: "", ngayDen: "",
    ngayPhatHanh: "", ketLuan: "", status: "doc_loi", warnings: [], uploaded: "14/08/2024 08:01", pages: 3,
    error: "Chưa đọc được biên bản vì không kết nối được dịch vụ AI. File đã được lưu, bấm Đọc lại khi có mạng." },
  { id: "r8", so: "05-06/2023/BCKQ-TPPĐN3", file: "ti271-2023.pdf", loai: "Máy biến dòng điện", viTri: "TI271",
    serials: ["2101036", "2101037", "1901825"], hang: "Trench", ngayTu: "2023-06-12", ngayDen: "2023-06-14",
    ngayPhatHanh: "2023-06-28", ketLuan: "Đạt", status: "da_xac_nhan", warnings: [], uploaded: "03/07/2023 15:20",
    confirmed: "03/07/2023 15:48", pages: 4 },
  { id: "r9", so: "09-06/2024/BCKQ-TPPĐN3", file: "tu271.pdf", loai: "Máy biến điện áp", viTri: "TU271",
    serials: ["V-220418"], hang: "Arteche", ngayTu: "2024-06-20", ngayDen: "2024-06-21", ngayPhatHanh: "2024-06-28",
    ketLuan: "Đạt", status: "da_an", warnings: [], uploaded: "02/07/2024 09:00", confirmed: "02/07/2024 09:30", pages: 4 },
]

// ---------- Nội dung chi tiết biên bản mẫu ----------
export type Field = { key: string; label: string; value: string; page: number }

export const infoFields: Field[] = [
  { key: "info-so", label: "Số biên bản", value: "03-07/2024/BCKQ-TPPĐN3", page: 1 },
  { key: "info-ten", label: "Tên biên bản", value: "Báo cáo kết quả thử nghiệm", page: 1 },
  { key: "info-loai", label: "Loại thiết bị", value: "Máy biến dòng điện", page: 1 },
  { key: "info-dv", label: "Đơn vị thử nghiệm", value: "Phòng thí nghiệm Điện hóa – Công ty Thủy điện Đồng Nai", page: 1 },
  { key: "info-vt", label: "Vị trí / ngăn lộ", value: "TI271", page: 1 },
  { key: "info-md", label: "Mục đích", value: "tiểu tu TC C21", page: 1 },
  { key: "info-kh", label: "Khách hàng", value: "Công ty Thủy điện Đồng Nai", page: 1 },
  { key: "info-noi", label: "Nơi thử nghiệm", value: "Trạm 230kV Nhà máy thủy điện Đồng Nai 3", page: 1 },
  { key: "info-tc", label: "Tiêu chuẩn", value: "TCVN 11845-1-2017 (IEC 61869-1:2007), TCVN 11845-2-2017 (IEC 61869-2:2012)", page: 1 },
  { key: "info-mt", label: "Môi trường thử", value: "30±3 °C, độ ẩm 55±2 %RH", page: 1 },
  { key: "info-ngay", label: "Ngày thử", value: "03/07/2024 – 07/07/2024", page: 1 },
  { key: "info-ph", label: "Ngày phát hành", value: "30/07/2024", page: 1 },
  { key: "info-kl", label: "Kết luận", value: "Đạt", page: 4 },
  { key: "info-tnv", label: "Thử nghiệm viên", value: "Trần Văn An, Lê Minh Bảo", page: 4 },
  { key: "info-ky", label: "Người ký", value: "Phạm Quốc Cường (Phó giám đốc), Đỗ Thanh Dũng", page: 1 },
]

export const deviceCommon: Field[] = [
  { key: "dev-hang", label: "Hãng", value: "Trench", page: 1 },
  { key: "dev-kieu", label: "Kiểu", value: "Mineral Oil", page: 1 },
  { key: "dev-u", label: "Điện áp định mức", value: "245 kV", page: 1 },
  { key: "dev-f", label: "Tần số", value: "50 Hz", page: 1 },
  { key: "dev-lap", label: "Lắp đặt", value: "Ngoài trời", page: 1 },
]

export const phases = [
  { pha: "A", serial: "2101036", nam: "2021" },
  { pha: "B", serial: "2101037", nam: "2021" },
  { pha: "C", serial: "1901825", nam: "2019" },
]

export const cores = [
  { key: "core-1", cuon: "1S1-1S2", tiSo: "600/1", congSuat: "30", cap: { A: "0.2", B: "0.2", C: "0.2" } },
  { key: "core-2", cuon: "2S1-2S2", tiSo: "600/1", congSuat: "30", cap: { A: "0.2", B: "0.2", C: "5P20" } },
  { key: "core-3", cuon: "3S1-3S2", tiSo: "600/1", congSuat: "30", cap: { A: "5P20", B: "5P20", C: "5P20" } },
  { key: "core-4", cuon: "4S1-4S2", tiSo: "600/1", congSuat: "30", cap: { A: "5P20", B: "5P20", C: "5P20" } },
  { key: "core-5", cuon: "5S1-5S2", tiSo: "600/1", congSuat: "30", cap: { A: "5P20", B: "5P20", C: "" } },
] as { key: string; cuon: string; tiSo: string; congSuat: string; cap: Record<"A" | "B" | "C", string> }[]

export const testEquipment = [
  { ma: "TĐĐN/PTN/TB/18", ten: "CA846 Temperature and humidity meter", hang: "Chauvin / France", hc: "5/2024" },
  { ma: "TĐĐN/PTN/TB/22", ten: "Insulation resistance meter C.A 6547", hang: "Chauvin / France", hc: "5/2024" },
  { ma: "TN-0003-TNĐ", ten: "Multimeter Fluke 87V", hang: "Fluke / USA", hc: "5/2024" },
  { ma: "TĐĐN/TB/08B", ten: "Equipment multi measuring CPC100", hang: "Omicron / Austria", hc: "5/2024" },
]

export const externalChecks = [
  ["Các phần cách điện", "Tốt"], ["Ký hiệu tên pha", "Tốt"], ["Thân máy", "Tốt"],
  ["Tiếp địa vỏ máy", "Tốt"], ["Bảng thông số máy", "Tốt"], ["Chỉ thị mức dầu", "Tốt"],
]

export type Row = { key: string; cells: string[] }
export type ResultTable = {
  id: string; name: string; page: number; condition?: string; limit: string; limitKey?: string
  columns: string[]; firstEditable: number; rows: Row[]
  /** Độ rộng cột trên màn hình duyệt */
  widths?: string[]
}

export const tables: ResultTable[] = [
  { id: "11.2", name: "Điện trở cách điện", page: 2, condition: "Nhiệt độ 27 °C",
    limit: "Sơ cấp > 500 MΩ ở 30 °C, thứ cấp > 2 MΩ (QCVN QTĐ-5/BCT)",
    columns: ["Sơ đồ đo", "Điện áp thử, V", "Pha A, GΩ", "Pha B, GΩ", "Pha C, GΩ"], firstEditable: 1, widths: ["w-36"],
    rows: [
      { key: "t112-pri", cells: ["Sơ cấp – Σ + đất", "2500", "/", "/", "/"] },
      { key: "t112-sum", cells: ["Tổng thứ cấp – đất", "500", "2.11", "2.23", "2.33"] },
      { key: "t112-s1", cells: ["Cuộn 1 – Σ + đất", "500", "2.12", "2.24", "2.54"] },
      { key: "t112-s2", cells: ["Cuộn 2 – Σ + đất", "500", "2.15", "2.01", "2.31"] },
      { key: "t112-s3", cells: ["Cuộn 3 – Σ + đất", "500", "2.17", "2.05", "2.16"] },
      { key: "t112-s4", cells: ["Cuộn 4 – Σ + đất", "500", "2.21", "2.06", "2.05"] },
      { key: "t112-s5", cells: ["Cuộn 5 – Σ + đất", "500", "/", "/", "/"] },
    ] },
  { id: "11.3", name: "Tỉ số biến và cực tính", page: 2,
    limit: "Sai số ≤ 1 % cuộn 5P20, ≤ 0,5 % cuộn 0.5, ≤ 0,2 % cuộn 0.2 tại Iđm (IEC 61869-2)",
    columns: ["Pha", "Cuộn", "Cực tính", "Sai số, %", "Tỉ số"], firstEditable: 2, widths: ["w-12", "w-20", "", "", "w-28"],
    rows: (["A", "B", "C"] as const).flatMap((p) => {
      const d: Record<string, string[][]> = {
        A: [["-0.07", "600/0.9993"], ["-0.08", "600/0.9992"], ["-0.23", "600/0.9977"], ["-0.22", "600/0.9978"], ["-0.28", "600/0.9977"]],
        B: [["-0.03", "600/0.9997"], ["-0.03", "600/0.9997"], ["-0.09", "600/0.9991"], ["-0.08", "600/0.9992"], ["-0.10", "600/0.9990"]],
        C: [["0.06", "600/1.0006"], ["-0.12", "600/0.9988"], ["-0.10", "600/0.9990"], ["-0.11", "600/0.9989"], ["/", "/"]],
      }
      return d[p].map((v, i) => ({ key: `t113-${p}-${i + 1}`, cells: [p, `${i + 1}S1-${i + 1}S2`, "OK", v[0], v[1]] }))
    }) },
  { id: "11.4", name: "Điện trở một chiều cuộn dây", page: 3, condition: "Nhiệt độ 27 °C",
    limit: "Chênh lệch so với thông số nhà chế tạo < 2 % (TĐĐN/QTTN/03:2024)",
    columns: ["Cuộn", "Pha A, Ω", "Pha B, Ω", "Pha C, Ω"], firstEditable: 1, widths: ["w-20"],
    rows: [
      ["3.1898", "3.1889", "3.1684"], ["3.2369", "3.2040", "4.1989"], ["4.2848", "4.2349", "4.1916"],
      ["4.3077", "4.2374", "4.2164"], ["4.2690", "4.2414", "/"],
    ].map((v, i) => ({ key: `t114-${i + 1}`, cells: [`Cuộn ${i + 1}`, ...v] })) },
  { id: "11.5", name: "Điểm gấp khúc Ek và dòng kích từ", page: 3, limit: "Biên bản không ghi giới hạn",
    columns: ["Cuộn", "Đại lượng", "Pha A", "Pha B", "Pha C"], firstEditable: 2, widths: ["w-20", "w-24"],
    rows: [
      ["1S1-1S2", "/", "/", "/", "/", "/", "/"], ["2S1-2S2", "/", "/", "649.96", "/", "/", "17.94"],
      ["3S1-3S2", "651.72", "647.46", "645.27", "22.65", "18.72", "14.47"],
      ["4S1-4S2", "661.32", "652.61", "654.63", "21.24", "22.17", "17.57"],
      ["5S1-5S2", "641.5", "671.92", "/", "19.17", "48.17", "/"],
    ].flatMap((r, i) => [
      { key: `t115-${i + 1}-v`, cells: [r[0], "V knee, V", r[1], r[2], r[3]] },
      { key: `t115-${i + 1}-i`, cells: [r[0], "I knee, mA", r[4], r[5], r[6]] },
    ]) },
  { id: "11.6", name: "Tổn hao điện môi (tgδ) và điện dung", page: 3, condition: "Nhiệt độ 27 °C",
    limit: "Giá trị cho phép theo nhà chế tạo: (để trống)", limitKey: "t116-limit",
    columns: ["Pha", "Sơ đồ", "Điện áp, kV", "tgδ, %", "C, pF"], firstEditable: 2, widths: ["w-28", "w-20"],
    rows: [
      ["A-G", "GST A+B", "12", "0.1525", "891.860"], ["A-CT Terminal", "UST A", "12", "0.1903", "229.096"],
      ["B-G", "GST A+B", "12", "0.2826", "913.3711"], ["B-CT Terminal", "UST A", "12", "0.1947", "230.137"],
      ["C-G", "GST A+B", "12", "0.1950", "898.108"], ["C-CT Terminal", "UST A", "12", "0.1901", "229.587"],
    ].map((c) => ({ key: `t116-${c[0]}`, cells: c })) },
  { id: "11.7", name: "Chịu điện áp tần số công nghiệp", page: 3,
    limit: "Đạt khi không sụt áp, không phóng điện đánh thủng (IEC 60060-1)",
    columns: ["Cuộn", "Điện áp, kV", "Thời gian, s", "Dòng rò, mA"], firstEditable: 1, widths: ["w-36"],
    rows: [
      ["Sơ cấp – Σ + đất", "38"], ["Tổng thứ cấp – đất", "3"], ["Cuộn 1 – Σ + đất", "3"], ["Cuộn 2 – Σ + đất", "3"],
      ["Cuộn 3 – Σ + đất", "3"], ["Cuộn 4 – Σ + đất", "3"], ["Cuộn 5 – Σ + đất", "3"],
    ].map((c, i) => ({ key: `t117-${i + 1}`, cells: [c[0], c[1], "60", "/"] })) },
]

export type HistoryEntry = { time: string; item: string; from: string; to: string; after: boolean }
export const initialHistory: HistoryEntry[] = [
  { time: "01/08/2024 09:20", item: "Thông tin chung · Mục đích", from: "AI đọc: tiểu tu TC C2l", to: "tiểu tu TC C21", after: false },
  { time: "01/08/2024 09:22", item: "Bảng 11.4 · Cuộn 3 · Pha B", from: "AI đọc: 4.2849", to: "4.2349", after: false },
]

// ---------- Thiết bị ----------
export type Device = {
  id: string; serial: string; hang: string; loai: string; pha: string; viTri: string; nam: string
  kieu: string; dienAp: string; tests: { date: string; reportId: string; so: string; ketLuan: string; warnings: number; level?: Level }[]
}

const ti271Tests = [
  { date: "12/06/2023", reportId: "r8", so: "05-06/2023/BCKQ-TPPĐN3", ketLuan: "Đạt", warnings: 0 },
  { date: "14/06/2022", reportId: "r8", so: "02-06/2022/BCKQ-TPPĐN3", ketLuan: "Đạt", warnings: 0 },
]

export const devices: Device[] = [
  { id: "d1", serial: "2101036", hang: "Trench", loai: "Máy biến dòng điện", pha: "A", viTri: "TI271", nam: "2021", kieu: "Mineral Oil", dienAp: "245 kV", tests: ti271Tests },
  { id: "d2", serial: "2101037", hang: "Trench", loai: "Máy biến dòng điện", pha: "B", viTri: "TI271", nam: "2021", kieu: "Mineral Oil", dienAp: "245 kV", tests: ti271Tests },
  { id: "d3", serial: "1901825", hang: "Trench", loai: "Máy biến dòng điện", pha: "C", viTri: "TI271", nam: "2019", kieu: "Mineral Oil", dienAp: "245 kV", tests: ti271Tests },
  ...["2101040", "2101041", "2101042"].map((s, i) => ({
    id: `d${4 + i}`, serial: s, hang: "Trench", loai: "Máy biến dòng điện", pha: "ABC"[i], viTri: "TI272", nam: "2021", kieu: "Mineral Oil", dienAp: "245 kV",
    tests: [{ date: "09/07/2024", reportId: "r3", so: "05-07/2024/BCKQ-TPPĐN3", ketLuan: "Đạt", warnings: 0 }],
  })),
  { id: "d7", serial: "1ZVN-240117", hang: "ABB", loai: "Máy biến áp lực", pha: "", viTri: "T1", nam: "2016", kieu: "ONAN/ONAF", dienAp: "230/115 kV",
    tests: [{ date: "15/07/2024", reportId: "r4", so: "11-07/2024/BCKQ-TPPĐN3", ketLuan: "Không đạt", warnings: 1, level: "loi" }] },
  { id: "d8", serial: "35118457", hang: "Siemens", loai: "Máy cắt", pha: "", viTri: "271", nam: "", kieu: "3AP1 FG", dienAp: "245 kV",
    tests: [{ date: "06/08/2024", reportId: "r5", so: "02-08/2024/BCKQ-TPPĐN3", ketLuan: "Đạt", warnings: 1, level: "can_xem" }] },
]

/** So sánh giá trị đo qua các lần thử của thiết bị 2101036 (pha A) */
export const compareRows = [
  { item: "Điện trở cách điện cuộn 1", unit: "GΩ", values: ["2.40", "2.31"] },
  { item: "Sai số tỉ số cuộn 1 (cấp 0.2)", unit: "%", values: ["-0.05", "-0.06"] },
  { item: "Sai số tỉ số cuộn 3 (cấp 5P20)", unit: "%", values: ["-0.20", "-0.21"] },
  { item: "Điện trở một chiều cuộn 1", unit: "Ω", values: ["3.1702", "3.1754"] },
  { item: "Ek cuộn 3", unit: "V", values: ["655.10", "653.84"] },
  { item: "tgδ A-G", unit: "%", values: ["0.1480", "0.1502"] },
]
export const compareDates = ["14/06/2022", "12/06/2023"]

// ---------- Giới hạn kiểm tra ----------
export type Limit = { id: string; loai: string; phepThu: string; apDung: string; dieuKien: string; nguon: string; on: boolean; tam?: boolean }
export const initialLimits: Limit[] = [
  { id: "l1", loai: "Máy biến dòng điện", phepThu: "Điện trở cách điện", apDung: "Cuộn sơ cấp", dieuKien: "> 500 MΩ", nguon: "QCVN QTĐ-5/BCT", on: true },
  { id: "l2", loai: "Máy biến dòng điện", phepThu: "Điện trở cách điện", apDung: "Cuộn thứ cấp", dieuKien: "> 2 MΩ", nguon: "QCVN QTĐ-5/BCT", on: true },
  { id: "l3", loai: "Máy biến dòng điện", phepThu: "Sai số tỉ số biến", apDung: "Cấp 0.2", dieuKien: "Trị tuyệt đối ≤ 0,2 %", nguon: "IEC 61869-2", on: true },
  { id: "l4", loai: "Máy biến dòng điện", phepThu: "Sai số tỉ số biến", apDung: "Cấp 0.5", dieuKien: "Trị tuyệt đối ≤ 0,5 %", nguon: "IEC 61869-2", on: true },
  { id: "l5", loai: "Máy biến dòng điện", phepThu: "Sai số tỉ số biến", apDung: "Cấp 5P…", dieuKien: "Trị tuyệt đối ≤ 1 %", nguon: "IEC 61869-2", on: true },
  { id: "l6", loai: "Máy biến dòng điện", phepThu: "Cực tính", apDung: "Mọi cuộn", dieuKien: "Bằng \"OK\" hoặc \"Đúng\"", nguon: "Mặc định", on: true },
  { id: "l7", loai: "Máy biến dòng điện", phepThu: "Tổn hao điện môi tgδ", apDung: "Mọi sơ đồ", dieuKien: "≤ 0,5 %", nguon: "Đề xuất, cần xác nhận", on: true, tam: true },
  { id: "l8", loai: "Máy biến dòng điện", phepThu: "Điện trở một chiều cuộn dây", apDung: "So với lần thử trước", dieuKien: "Chênh lệch ≤ 2 %", nguon: "Đơn vị xác nhận", on: true },
  { id: "l9", loai: "Mọi loại", phepThu: "Hiệu chuẩn thiết bị thử", apDung: "Ngày hiệu chuẩn đến ngày thử", dieuKien: "≤ 12 tháng", nguon: "Đề xuất, cần xác nhận", on: true, tam: true },
]

// ---------- Chatbot ----------
export type ChatMsg = { from: "user" | "bot"; text: string; sources?: { label: string; reportId: string }[]; error?: boolean }
export const initialChat: ChatMsg[] = [
  { from: "user", text: "Thiết bị nào có cảnh báo trong tháng 7?" },
  { from: "bot", text: "Trong các biên bản đã xác nhận thử trong tháng 7/2024, có 1 thiết bị có cảnh báo: máy biến áp lực T1 (số chế tạo 1ZVN-240117), tgδ cuộn cao áp 0,72 % vượt giới hạn ≤ 0,5 % ghi trong biên bản.",
    sources: [{ label: "11-07/2024/BCKQ-TPPĐN3", reportId: "r4" }] },
]
