import { useEffect, useSyncExternalStore } from "react"
import { Badge } from "@/components/ui/badge"
import { go } from "@/shell/types"
import { api, errorText, STATUS_LABEL, type Level, type ReportItem, type Status, type Warning } from "./api"

// ---------- Danh sách biên bản dùng chung giữa các màn hình ----------
type State = {
  reports: ReportItem[]; loaded: boolean; error: string; reportId: number; deviceId: number
  /** Bộ lọc đặt sẵn khi mở danh sách biên bản từ màn hình khác (ví dụ "Xem các biên bản" của một thiết bị) */
  preset: { q: string } | null
}
let state: State = {
  reports: [], loaded: false, error: "", reportId: Number(sessionStorage.getItem("reportId")) || 0,
  deviceId: Number(sessionStorage.getItem("deviceId")) || 0, preset: null,
}
const listeners = new Set<() => void>()
export const setState = (p: Partial<State>) => { state = { ...state, ...p }; listeners.forEach((l) => l()) }
export const useStore = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)

/** Tải lại danh sách biên bản từ máy chủ */
export async function loadReports() {
  try {
    setState({ reports: await api.reports(), loaded: true, error: "" })
  } catch (e) {
    setState({ loaded: true, error: errorText(e) })
  }
}

/** Tự cập nhật danh sách mỗi vài giây khi còn biên bản đang đọc */
export function useReportsPolling() {
  const { reports } = useStore()
  const reading = reports.some((r) => r.status === "dang_doc")
  useEffect(() => { loadReports() }, [])
  useEffect(() => {
    if (!reading) return
    const t = setInterval(loadReports, 3000)
    return () => clearInterval(t)
  }, [reading])
}

// Biên bản đang mở ở màn hình Duyệt; giữ qua lần tải lại trang
export const openReport = (id: number) => { sessionStorage.setItem("reportId", String(id)); setState({ reportId: id }); go("review") }

// Thiết bị đang mở ở màn hình Chi tiết thiết bị
export const openDevice = (id: number) => { sessionStorage.setItem("deviceId", String(id)); setState({ deviceId: id }); go("device") }
/** Mở danh sách biên bản đã lọc sẵn theo chữ tìm (ví dụ số chế tạo) */
export const showReports = (q: string) => { setState({ preset: { q } }); go("reports") }

// ---------- Định dạng ----------
/** "2.11" -> "2,11", "-0.03" -> "−0,03"; giữ nguyên chữ */
export const vn = (s: string) => (/^-?\d+(\.\d+)?$/.test(s.trim()) ? s.trim().replace("-", "−").replace(".", ",") : s)
export const vnDate = (iso: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "")
export const vnDateTime = (iso: string | null) => (iso ? `${vnDate(iso)} ${iso.slice(11, 16)}` : "")
export const testDates = (r: ReportItem) =>
  r.ngay_tu ? (!r.ngay_den || r.ngay_tu === r.ngay_den ? vnDate(r.ngay_tu) : `${vnDate(r.ngay_tu)} – ${vnDate(r.ngay_den)}`) : ""

// ---------- Nhãn ----------
const tone = { ok: "bg-green-100 text-green-800", warn: "bg-amber-100 text-amber-900", err: "bg-red-100 text-red-800" }
export function StatusBadge({ s }: { s: Status }) {
  const cls = s === "da_xac_nhan" ? tone.ok : s === "doc_loi" ? tone.err : s === "cho_duyet" ? tone.warn : ""
  return <Badge variant={cls ? "default" : "secondary"} className={cls}>{STATUS_LABEL[s]}</Badge>
}
export function LevelBadge({ l, n }: { l: Level; n?: number }) {
  return <Badge className={l === "loi" ? tone.err : tone.warn}>{n !== undefined ? `${n} ` : ""}{l === "loi" ? "Lỗi" : "Cần xem"}</Badge>
}
export function WarningCounts({ w, c }: { w?: Warning[]; c?: { loi: number; can_xem: number } }) {
  const loi = c ? c.loi : (w ?? []).filter((x) => x.level === "loi").length
  const xem = c ? c.can_xem : (w ?? []).length - loi
  if (!loi && !xem) return null
  return <span className="inline-flex flex-wrap gap-1">{loi > 0 && <LevelBadge l="loi" n={loi} />}{xem > 0 && <LevelBadge l="can_xem" n={xem} />}</span>
}
export function ConclusionBadge({ k }: { k: string | null }) {
  if (!k) return null
  return <Badge className={k === "Đạt" ? tone.ok : tone.err}>{k}</Badge>
}

// ---------- Lọc danh sách biên bản ----------
export type StatTab = "all" | "cho_duyet" | "co_canh_bao" | "doc_loi"
export const STAT_TABS: { id: StatTab; label: string }[] = [
  { id: "all", label: "Tất cả" }, { id: "cho_duyet", label: "Chờ duyệt" },
  { id: "co_canh_bao", label: "Có cảnh báo" }, { id: "doc_loi", label: "Đọc lỗi" },
]
export type Filters = { stat: StatTab; q: string; loai: string; status: "" | Status; from: string; to: string }
export const emptyFilters: Filters = { stat: "all", q: "", loai: "", status: "", from: "", to: "" }

export function applyFilters(list: ReportItem[], f: Filters) {
  return list.filter((r) => {
    if (f.status === "da_an") { if (r.status !== "da_an") return false } else if (r.status === "da_an") return false
    if (f.status && f.status !== "da_an" && r.status !== f.status) return false
    if (f.stat === "cho_duyet" && r.status !== "cho_duyet") return false
    if (f.stat === "co_canh_bao" && r.warnings.length === 0) return false
    if (f.stat === "doc_loi" && r.status !== "doc_loi") return false
    if (f.loai && r.loai !== f.loai) return false
    if (f.from && (!r.ngay_tu || r.ngay_tu < f.from)) return false
    if (f.to && (!r.ngay_tu || r.ngay_tu > f.to)) return false
    const q = f.q.trim().toLowerCase()
    if (q && !((r.so ?? "").toLowerCase().includes(q) || r.file_name.toLowerCase().includes(q) || r.serials.some((s) => s.toLowerCase().includes(q)))) return false
    return true
  })
}
export const statCount = (list: ReportItem[], f: Filters, id: StatTab) => applyFilters(list, { ...f, stat: id }).length
