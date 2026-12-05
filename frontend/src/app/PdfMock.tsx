import { useEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cores, externalChecks, infoFields, phases, tables, testEquipment, type ResultTable } from "./mock"

/**
 * Giao diện mẫu: vẽ lại trang biên bản bằng chữ để minh họa việc nhảy trang và tô vị trí.
 * Ứng dụng thật hiển thị đúng bản scan PDF.
 */
export function PdfMock({ page, setPage, highlight, total = 4, className = "" }: {
  page: number; setPage: (p: number) => void; highlight?: string; total?: number; className?: string
}) {
  const [zoom, setZoom] = useState(1)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!highlight) return
    const c = box.current
    const el = c?.querySelector<HTMLElement>(`[data-k="${highlight}"]`)
    if (c && el) c.scrollTo({ top: el.offsetTop - c.clientHeight / 2, behavior: "smooth" })
  }, [highlight, page])

  return (
    <div className={`bg-muted flex min-h-0 flex-col overflow-hidden rounded-lg border ${className}`}>
      <div className="bg-card flex items-center gap-1 border-b px-2 py-1.5 text-sm">
        <Button size="icon-sm" variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Trang trước"><ChevronLeft /></Button>
        <span className="tabular-nums">Trang {page}/{total}</span>
        <Button size="icon-sm" variant="ghost" disabled={page >= total} onClick={() => setPage(page + 1)} aria-label="Trang sau"><ChevronRight /></Button>
        <span className="text-muted-foreground ml-2 truncate text-xs">Minh họa bản PDF</span>
        <div className="ml-auto flex items-center">
          <Button size="icon-sm" variant="ghost" onClick={() => setZoom(Math.max(0.8, zoom - 0.2))} aria-label="Thu nhỏ"><ZoomOut /></Button>
          <span className="w-10 text-center text-xs tabular-nums">{Math.round(zoom * 100)}%</span>
          <Button size="icon-sm" variant="ghost" onClick={() => setZoom(Math.min(1.8, zoom + 0.2))} aria-label="Phóng to"><ZoomIn /></Button>
        </div>
      </div>
      <div ref={box} className="relative min-h-0 flex-1 overflow-auto p-3">
        <div className="mx-auto bg-white text-[10px] leading-snug text-neutral-800 shadow-sm" style={{ width: `${zoom * 100}%`, aspectRatio: "595 / 842", padding: "4%" }}>
          <div className="mb-2 border border-neutral-400 p-1.5 text-center">
            <div className="font-bold">CÔNG TY THỦY ĐIỆN ĐỒNG NAI</div>
            <div className="font-bold">PHÒNG THÍ NGHIỆM ĐIỆN HÓA</div>
          </div>
          <PageBody page={page} hl={highlight} />
          <div className="mt-3 flex justify-between text-neutral-500"><span>TĐĐN/QTTN/03: PL2</span><span>Trang/Tổng số trang {page}/{total}</span></div>
        </div>
      </div>
    </div>
  )
}

const Mark = ({ k, hl, children, className = "" }: { k: string; hl?: string; children: React.ReactNode; className?: string }) => (
  <div data-k={k} className={`${className} ${hl === k ? "rounded-sm bg-yellow-200/70 outline-2 outline-offset-1 outline-amber-500" : ""}`}>{children}</div>
)

function PageBody({ page, hl }: { page: number; hl?: string }) {
  if (page === 1) return (
    <div className="flex flex-col gap-0.5">
      <div className="text-center text-[13px] font-bold">BÁO CÁO KẾT QUẢ THỬ NGHIỆM</div>
      {infoFields.filter((f) => f.page === 1).map((f) => <Mark key={f.key} k={f.key} hl={hl}><b>{f.label}:</b> {f.value}</Mark>)}
      <Mark k="info-nam" hl={hl}><b>Số chế tạo / năm SX:</b> {phases.map((p) => `${p.pha}: ${p.serial} (${p.nam})`).join("; ")}</Mark>
      <div className="mt-1 border-t border-l border-neutral-400">
        {cores.map((c) => (
          <Mark key={c.key} k={c.key} hl={hl} className="grid grid-cols-4 border-b border-neutral-400">
            <div className="border-r border-neutral-400 px-0.5">{c.cuon}</div>
            <div className="border-r border-neutral-400 px-0.5">{c.tiSo}</div>
            <div className="border-r border-neutral-400 px-0.5">{c.congSuat}</div>
            <div className="border-r border-neutral-400 px-0.5">{`A: ${c.cap.A} · B: ${c.cap.B}${c.cap.C ? ` · C: ${c.cap.C}` : ""}`}</div>
          </Mark>
        ))}
      </div>
      <div className="mt-1 font-bold">Thiết bị thử nghiệm</div>
      {testEquipment.map((e) => <div key={e.ma}>{e.ma} · {e.ten} · {e.hang} · {e.hc}</div>)}
    </div>
  )
  if (page === 2) return (
    <div>
      <div className="font-bold">11.1 Kiểm tra bên ngoài</div>
      <div className="grid grid-cols-2">{externalChecks.map(([a, b]) => <div key={a}>{a}: {b}</div>)}</div>
      {tables.filter((t) => t.page === 2).map((t) => <SimpleTbl key={t.id} t={t} hl={hl} />)}
    </div>
  )
  if (page === 3) return <div>{tables.filter((t) => t.page === 3).map((t) => <SimpleTbl key={t.id} t={t} hl={hl} />)}</div>
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">12. Kết luận chung</div>
      <Mark k="info-kl" hl={hl}>Các hạng mục được thí nghiệm đạt tiêu chuẩn kỹ thuật: <b>Đạt ☑</b> · Không đạt ☐</Mark>
      <div className="font-bold">13. Thông tin khác</div>
      <div>13.1 Các kết quả chỉ có giá trị đối với mẫu được thử nghiệm nêu trên.</div>
      <Mark k="info-tnv" hl={hl} className="mt-4 text-right">Thử nghiệm viên: Trần Văn An, Lê Minh Bảo</Mark>
    </div>
  )
}

function SimpleTbl({ t, hl }: { t: ResultTable; hl?: string }) {
  const cols = { gridTemplateColumns: `repeat(${t.columns.length}, minmax(0,1fr))` }
  return (
    <div className="mt-2">
      <div className="font-bold">{t.id} {t.name}</div>
      {t.condition && <div>{t.condition}</div>}
      {t.limitKey && <Mark k={t.limitKey} hl={hl}>{t.limit}</Mark>}
      <div className="mt-0.5 border-t border-l border-neutral-400">
        <div className="grid border-b border-neutral-400 bg-neutral-100 font-bold" style={cols}>
          {t.columns.map((c) => <div key={c} className="border-r border-neutral-400 px-0.5">{c}</div>)}
        </div>
        {t.rows.map((r) => (
          <div key={r.key} data-k={r.key} className={`grid border-b border-neutral-400 ${hl === r.key ? "bg-yellow-200/70 outline-2 outline-offset-1 outline-amber-500" : ""}`} style={cols}>
            {r.cells.map((c, i) => <div key={i} className="border-r border-neutral-400 px-0.5">{c}</div>)}
          </div>
        ))}
      </div>
      {!t.limitKey && <div className="mt-0.5 italic">{t.limit}</div>}
    </div>
  )
}

