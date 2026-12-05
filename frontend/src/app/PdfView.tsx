import { useEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, CircleAlert, ZoomIn, ZoomOut } from "lucide-react"
import * as pdfjs from "pdfjs-dist"
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
/** Khung AI trả về là gần đúng nên nới rộng một chút khi tô (tỉ lệ trang) */
const PAD = 0.004

/** Bản scan PDF: lật trang, phóng to, tô khung (tỉ lệ 0..1 của trang) quanh chỗ đang xem */
export function PdfView({ url, page, setPage, box, className = "" }: {
  url: string; page: number; setPage: (p: number) => void; box?: number[] | null; className?: string
}) {
  const [pdf, setPdf] = useState<pdfjs.PDFDocumentProxy | null>(null)
  const [error, setError] = useState("")
  const [zoom, setZoom] = useState(1)
  const [width, setWidth] = useState(0)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const mark = useRef<HTMLDivElement>(null)
  const total = pdf?.numPages ?? 0

  useEffect(() => {
    setPdf(null); setError("")
    const task = pdfjs.getDocument({ url })
    task.promise.then(setPdf, () => setError("Không mở được file PDF. Kiểm tra kết nối tới máy chủ rồi tải lại trang."))
    return () => { task.destroy() }
  }, [url])

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (!pdf || !width || !canvas.current || page < 1 || page > pdf.numPages) return
    let cancelled = false
    let render: ReturnType<pdfjs.PDFPageProxy["render"]> | null = null
    pdf.getPage(page).then((p) => {
      if (cancelled || !canvas.current) return
      const base = p.getViewport({ scale: 1 })
      const cssScale = ((width - 24) * zoom) / base.width
      const dpr = window.devicePixelRatio || 1
      const vp = p.getViewport({ scale: cssScale * dpr })
      const c = canvas.current
      c.width = Math.floor(vp.width); c.height = Math.floor(vp.height)
      setSize({ w: vp.width / dpr, h: vp.height / dpr })
      render = p.render({ canvas: c, viewport: vp })
      render.promise.catch(() => { /* bị hủy khi đổi trang */ })
    })
    return () => { cancelled = true; render?.cancel() }
  }, [pdf, page, width, zoom])

  // Cuộn tới khung đang tô
  useEffect(() => {
    const m = mark.current, sc = scroller.current, page = m?.parentElement
    if (!box || !size || !m || !sc || !page) return
    // chỉ cuộn trong khung PDF, không kéo cả trang
    sc.scrollTo({
      top: page.offsetTop + m.offsetTop + m.offsetHeight / 2 - sc.clientHeight / 2,
      left: page.offsetLeft + m.offsetLeft + m.offsetWidth / 2 - sc.clientWidth / 2,
      behavior: "smooth",
    })
  }, [box, size])

  return (
    <div className={`bg-muted flex min-h-0 flex-col overflow-hidden rounded-lg border ${className}`}>
      <div className="bg-card flex items-center gap-1 border-b px-2 py-1.5 text-sm">
        <Button size="icon-sm" variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Trang trước"><ChevronLeft /></Button>
        <span className="tabular-nums">Trang {page}/{total || "…"}</span>
        <Button size="icon-sm" variant="ghost" disabled={!total || page >= total} onClick={() => setPage(page + 1)} aria-label="Trang sau"><ChevronRight /></Button>
        <div className="ml-auto flex items-center">
          <Button size="icon-sm" variant="ghost" onClick={() => setZoom(Math.max(0.6, zoom - 0.2))} aria-label="Thu nhỏ"><ZoomOut /></Button>
          <span className="w-10 text-center text-xs tabular-nums">{Math.round(zoom * 100)}%</span>
          <Button size="icon-sm" variant="ghost" onClick={() => setZoom(Math.min(3, zoom + 0.2))} aria-label="Phóng to"><ZoomIn /></Button>
        </div>
      </div>
      <div ref={scroller} className="relative min-h-0 flex-1 overflow-auto p-3">
        {error ? (
          <div className="text-destructive flex items-center gap-2 p-4 text-sm"><CircleAlert className="size-4" /> {error}</div>
        ) : (
          <>
            {!pdf && <div className="text-muted-foreground flex items-center gap-2 p-4 text-sm"><Spinner /> Đang mở bản PDF…</div>}
            <div className="relative mx-auto bg-white shadow-sm" style={size ? { width: size.w, height: size.h } : { display: "none" }}>
              <canvas ref={canvas} className="block size-full" />
              {box && box.length === 4 && (
                <div
                  ref={mark}
                  className="pointer-events-none absolute rounded-sm bg-yellow-300/30 outline-2 outline-offset-2 outline-amber-500"
                  style={{ left: `${(box[0] - PAD) * 100}%`, top: `${(box[1] - PAD) * 100}%`, width: `${(box[2] - box[0] + 2 * PAD) * 100}%`, height: `${(box[3] - box[1] + 2 * PAD) * 100}%` }}
                />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
