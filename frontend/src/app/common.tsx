import { useSyncExternalStore } from "react"
import { Badge } from "@/components/ui/badge"
import { initialLimits, initialReports, STATUS_LABEL, type Level, type Limit, type Report, type Status, type Warning } from "./mock"

// ---------- Trạng thái dùng chung giữa các màn hình (giao diện mẫu) ----------
type Preset = { serial?: string; stat?: StatTab }
type State = { reports: Report[]; selectedId: string; deviceId: string; preset: Preset | null; limits: Limit[] }
let state: State = { reports: initialReports, selectedId: "r1", deviceId: "d1", preset: null, limits: initialLimits }
const listeners = new Set<() => void>()
export const setState = (p: Partial<State>) => { state = { ...state, ...p }; listeners.forEach((l) => l()) }
export const useStore = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)
export const updateReport = (id: string, p: Partial<Report>) =>
  setState({ reports: state.reports.map((r) => (r.id === id ? { ...r, ...p } : r)) })
export const removeReport = (id: string) => setState({ reports: state.reports.filter((r) => r.id !== id) })

// ---------- Định dạng ----------
/** "2.11" -> "2,11"; giữ nguyên "/" và chữ */
export const vn = (s: string) => (/^-?\d+(\.\d+)?$/.test(s) ? s.replace("-", "−").replace(".", ",") : s)
export const vnDate = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "")
export const testDates = (r: Report) => (r.ngayTu ? (r.ngayTu === r.ngayDen ? vnDate(r.ngayTu) : `${vnDate(r.ngayTu)} – ${vnDate(r.ngayDen)}`) : "")

// ---------- Nhãn ----------
const tone = { ok: "bg-green-100 text-green-800", warn: "bg-amber-100 text-amber-900", err: "bg-red-100 text-red-800" }
export function StatusBadge({ s }: { s: Status }) {
  const cls = s === "da_xac_nhan" ? tone.ok : s === "doc_loi" ? tone.err : s === "cho_duyet" ? tone.warn : ""
  return <Badge variant={cls ? "default" : "secondary"} className={cls}>{STATUS_LABEL[s]}</Badge>
}
export function LevelBadge({ l, n }: { l: Level; n?: number }) {
  return <Badge className={l === "loi" ? tone.err : tone.warn}>{n !== undefined ? `${n} ` : ""}{l === "loi" ? "Lỗi" : "Cần xem"}</Badge>
}
export function ConclusionBadge({ k }: { k: string }) {
  if (!k) return null
  return <Badge className={k === "Đạt" ? tone.ok : tone.err}>{k}</Badge>
}
export function WarningCounts({ w }: { w: Warning[] }) {
  const loi = w.filter((x) => x.level === "loi").length
  const xem = w.length - loi
  if (!w.length) return null
  return <span className="inline-flex flex-wrap gap-1">{loi > 0 && <LevelBadge l="loi" n={loi} />}{xem > 0 && <LevelBadge l="can_xem" n={xem} />}</span>
}

// ---------- Lọc danh sách biên bản ----------
export type StatTab = "all" | "cho_duyet" | "co_canh_bao" | "doc_loi"
export const STAT_TABS: { id: StatTab; label: string }[] = [
  { id: "all", label: "Tất cả" }, { id: "cho_duyet", label: "Chờ duyệt" },
  { id: "co_canh_bao", label: "Có cảnh báo" }, { id: "doc_loi", label: "Đọc lỗi" },
]
export type Filters = { stat: StatTab; q: string; loai: string; status: "" | Status; from: string; to: string }
export const emptyFilters: Filters = { stat: "all", q: "", loai: "", status: "", from: "", to: "" }

export function applyFilters(list: Report[], f: Filters, ignoreStat = false) {
  return list.filter((r) => {
    if (f.status === "da_an") { if (r.status !== "da_an") return false } else if (r.status === "da_an") return false
    if (f.status && f.status !== "da_an" && r.status !== f.status) return false
    if (!ignoreStat) {
      if (f.stat === "cho_duyet" && r.status !== "cho_duyet") return false
      if (f.stat === "co_canh_bao" && r.warnings.length === 0) return false
      if (f.stat === "doc_loi" && r.status !== "doc_loi") return false
    }
    if (f.loai && r.loai !== f.loai) return false
    if (f.from && (!r.ngayTu || r.ngayTu < f.from)) return false
    if (f.to && (!r.ngayTu || r.ngayTu > f.to)) return false
    const q = f.q.trim().toLowerCase()
    if (q && !(r.so.toLowerCase().includes(q) || r.file.toLowerCase().includes(q) || r.serials.some((s) => s.toLowerCase().includes(q)))) return false
    return true
  })
}
export function statCount(list: Report[], f: Filters, id: StatTab) {
  return applyFilters(list, { ...f, stat: id }).length
}
