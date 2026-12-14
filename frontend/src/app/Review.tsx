import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { ArrowLeft, Check, CircleAlert, Copy, History, RotateCcw, Save, Trash2 } from "lucide-react"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"
import { useSidebar } from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { go } from "@/shell/types"
import { api, errorText, RULE_LABEL, type Change, type Doc, type HistoryEntry, type Level, type Path, type ReportDetail, type Warning } from "./api"
import { DeleteDialog, RereadDialog, reread, restore } from "./actions"
import { ConclusionBadge, LevelBadge, loadReports, openReport, StatusBadge, useStore, vn, vnDate, vnDateTime } from "./common"
import { PdfView } from "./PdfView"

/** Thu menu trái để PDF và dữ liệu có đủ chỗ */
function CollapseSidebar() {
  const { setOpen } = useSidebar()
  useEffect(() => { setOpen(false); return () => setOpen(true) }, [setOpen])
  return null
}

const keyOf = (p: Path) => JSON.stringify(p)

/** Giá trị chữ tại một đường dẫn trong dữ liệu đọc được */
function valueAt(doc: Doc, path: Path): string {
  let node: unknown = doc
  for (const p of path) {
    if (node == null || typeof node !== "object") return ""
    node = (node as Record<string | number, unknown>)[p]
  }
  if (typeof node === "string") return node
  if (node && typeof node === "object" && "gia_tri" in node) return String((node as { gia_tri: string }).gia_tri ?? "")
  return ""
}

/** Trang và khung của ô: lấy ở mức sâu nhất có ghi trang */
function locate(doc: Doc, path: Path): { trang: number; khung: number[] | null } | null {
  let node: unknown = doc
  let found: { trang: number; khung: number[] | null } | null = null
  for (const p of path) {
    if (node == null || typeof node !== "object") break
    node = (node as Record<string | number, unknown>)[p]
    const n = node as { trang?: number | null; khung?: number[] | null } | null
    if (n && typeof n === "object" && typeof n.trang === "number" && n.trang > 0) found = { trang: n.trang, khung: n.khung ?? null }
  }
  return found
}

type Ctx = {
  val: (p: Path) => string; edit: (p: Path, v: string) => void; focus: (p: Path) => void; isPending: (p: Path) => boolean
  readOnly: boolean; active: string
  /** Mức cảnh báo nặng nhất của một ô (hoặc của các ô bắt đầu bằng đường dẫn này) */
  level: (p: Path, prefix?: boolean) => Level | null
  notes: Record<string, string>
}
const EditCtx = createContext<Ctx>(null as unknown as Ctx)

export function Review() {
  const { reportId } = useStore()
  return <ReviewReport key={reportId} id={reportId} />
}

function ReviewReport({ id }: { id: number }) {
  const [d, setD] = useState<ReportDetail | null>(null)
  const [loadError, setLoadError] = useState("")
  const [pending, setPendingState] = useState<Record<string, Change>>({})
  const pendingRef = useRef<Record<string, Change>>({})
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const [saving, setSaving] = useState(false)
  const [page, setPage] = useState(1)
  const [mark, setMark] = useState<{ page: number; box: number[] | null; key: string } | null>(null)
  const [tab, setTab] = useState("")
  const [del, setDel] = useState(false)
  const [re, setRe] = useState(false)

  const setPending = (fn: (p: Record<string, Change>) => Record<string, Change>) => {
    pendingRef.current = fn(pendingRef.current)
    setPendingState(pendingRef.current)
  }

  const load = useCallback(async () => {
    if (!id) return
    try { setD(await api.report(id)); setLoadError("") } catch (e) { setLoadError(errorText(e)) }
  }, [id])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (d?.status !== "dang_doc") return
    const t = setInterval(load, 3000)
    return () => clearInterval(t)
  }, [d?.status, load])

  const confirmed = d?.status === "da_xac_nhan"
  const unsaved = Object.keys(pending).length
  // Đã xác nhận mà còn chỗ sửa chưa lưu: hỏi trước khi rời trang
  useEffect(() => {
    if (!confirmed || !unsaved) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [confirmed, unsaved])

  /** Gửi các chỗ sửa còn chờ lên máy chủ, lần lượt từng đợt */
  const flush = (okMessage?: string) => {
    const run = async () => {
      const sent = { ...pendingRef.current }
      if (!Object.keys(sent).length) return true
      setSaving(true)
      try {
        setD(await api.edit(id, Object.values(sent)))
        setPending((p) => Object.fromEntries(Object.entries(p).filter(([k, c]) => sent[k]?.value !== c.value)))
        if (okMessage) toast.success(okMessage)
        return true
      } catch (e) {
        toast.error("Chưa lưu được chỗ vừa sửa", { description: errorText(e) })
        return false
      } finally {
        setSaving(false)
      }
    }
    const next = queue.current.then(run)
    queue.current = next.catch(() => false)
    return next
  }

  if (!id) return (
    <Empty className="border"><EmptyHeader><EmptyTitle>Chưa chọn biên bản</EmptyTitle><EmptyDescription>Mở một biên bản từ danh sách.</EmptyDescription></EmptyHeader>
      <EmptyContent><Button onClick={() => go("reports")}><ArrowLeft /> Về danh sách biên bản</Button></EmptyContent></Empty>
  )
  if (!d) return loadError ? (
    <Alert variant="destructive"><CircleAlert /><AlertTitle>Chưa mở được biên bản</AlertTitle><AlertDescription>{loadError}</AlertDescription>
      <AlertAction><Button size="sm" variant="outline" onClick={load}>Thử lại</Button></AlertAction></Alert>
  ) : <Skeleton className="h-[60vh] w-full" />

  const doc = d.doc
  const levels = new Map<string, Level>()
  for (const w of d.warnings) for (const p of w.paths) {
    const k = keyOf(p)
    if (levels.get(k) !== "loi") levels.set(k, w.level)
  }
  const pick = (w: Warning) => {
    if (!w.page) return
    setPage(w.page)
    setMark({ page: w.page, box: w.box, key: w.path ? keyOf(w.path) : w.id })
  }
  const acceptWarning = async (w: Warning) => {
    try { setD(await api.accept(d.id, w.paths)); loadReports() } catch (e) { toast.error("Chưa lưu được", { description: errorText(e) }) }
  }
  const ctx: Ctx = {
    notes: d.table_notes ?? {},
    level: (p, prefix) => {
      if (!prefix) return levels.get(keyOf(p)) ?? null
      const head = keyOf(p).slice(0, -1) + ","
      let out: Level | null = null
      for (const [k, l] of levels) if (k.startsWith(head)) { if (l === "loi") return l; out = l }
      return out
    },
    val: (p) => pending[keyOf(p)]?.value ?? (doc ? valueAt(doc, p) : ""),
    isPending: (p) => keyOf(p) in pending,
    readOnly: d.status !== "cho_duyet" && d.status !== "da_xac_nhan",
    active: mark?.key ?? "",
    focus: (p) => {
      const loc = doc && locate(doc, p)
      if (loc) { setPage(loc.trang); setMark({ page: loc.trang, box: loc.khung, key: keyOf(p) }) } else setMark(null)
    },
    edit: (p, v) => {
      const k = keyOf(p)
      const orig = doc ? valueAt(doc, p) : ""
      if ((pendingRef.current[k]?.value ?? orig) === v) return
      setPending((cur) => {
        const next = { ...cur }
        if (v === orig) delete next[k]; else next[k] = { path: p, value: v }
        return next
      })
      if (d.status === "cho_duyet") flush()  // chưa xác nhận: lưu ngay từng ô
    },
  }

  const confirm = async () => {
    await queue.current
    setSaving(true)
    try {
      const nd = await api.confirm(id, Object.values(pendingRef.current))
      setD(nd); setPending(() => ({}))
      const n = nd.doc?.thiet_bi.filter((t) => t.so_che_tao?.gia_tri).length ?? 0
      toast.success("Đã xác nhận, biên bản được lưu chính thức", { description: n ? `${n} thiết bị đã có trong danh mục.` : undefined })
      loadReports()
    } catch (e) {
      toast.error("Chưa xác nhận được", { description: errorText(e) })
    } finally {
      setSaving(false)
    }
  }
  const back = () => {
    if (confirmed && unsaved && !window.confirm("Còn chỗ sửa chưa lưu. Rời trang thì các chỗ đó sẽ mất. Vẫn rời trang?")) return
    go("reports")
  }

  const header = (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="ghost" size="sm" onClick={back}><ArrowLeft /> Biên bản</Button>
      <div className="min-w-0">
        <h2 className="truncate text-lg font-semibold">{d.so || d.file_name}</h2>
        <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
          <span>{d.file_name} · tải lên bởi {d.uploaded_by} lúc {vnDateTime(d.uploaded_at)}{d.confirmed_at && ` · xác nhận bởi ${d.confirmed_by ?? "Không rõ"} lúc ${vnDateTime(d.confirmed_at)}`}</span>
          <StatusBadge s={d.status} /><ConclusionBadge k={d.ket_luan} />
          {saving ? <span className="inline-flex items-center gap-1"><Spinner className="size-3" /> Đang lưu…</span>
            : d.status === "cho_duyet" && unsaved > 0 ? <span className="text-red-800">Còn {unsaved} chỗ chưa lưu được</span> : null}
        </div>
      </div>
      <div className="ml-auto flex flex-wrap gap-2">
        {d.status !== "dang_doc" && d.status !== "da_an" && (
          <Button variant="ghost" className="text-destructive" onClick={() => setDel(true)}><Trash2 /> {confirmed ? "Ẩn" : "Xóa"}</Button>
        )}
        {(d.status === "cho_duyet" || d.status === "doc_loi") && (
          <Button variant="outline" onClick={() => (d.status === "doc_loi" ? reread(d).then(load) : setRe(true))}><RotateCcw /> Đọc lại</Button>
        )}
        {d.status === "da_an" && <Button variant="outline" onClick={() => restore(d).then(load)}>Khôi phục</Button>}
        {d.status === "cho_duyet" && <Button disabled={saving} onClick={confirm}><Check /> Xác nhận</Button>}
        {confirmed && <Button disabled={saving || !unsaved} onClick={() => flush("Đã lưu thay đổi")}><Save /> Lưu thay đổi{unsaved > 0 && ` (${unsaved})`}</Button>}
      </div>
      <DeleteDialog report={d} open={del} onOpenChange={setDel} onDone={() => (confirmed ? load() : go("reports"))} />
      <RereadDialog report={d} open={re} onOpenChange={setRe} onDone={() => { setPending(() => ({})); load() }} />
    </div>
  )

  if (d.status === "dang_doc") return (
    <>{header}
      <Empty className="border"><EmptyHeader><EmptyMedia variant="icon"><Spinner /></EmptyMedia><EmptyTitle>AI đang đọc biên bản</EmptyTitle>
        <EmptyDescription>Thường mất khoảng 1 phút. Bạn có thể quay lại danh sách và làm việc khác.</EmptyDescription></EmptyHeader></Empty>
    </>
  )
  if (d.status === "doc_loi" || !doc) return (
    <>{header}
      <Alert variant="destructive"><CircleAlert /><AlertTitle>Chưa đọc được biên bản</AlertTitle>
        <AlertDescription>{d.error || "AI chưa đọc xong biên bản này."} File PDF vẫn được giữ trên máy chủ, không cần tải lên lại.</AlertDescription>
        <AlertAction><Button size="sm" variant="outline" onClick={() => reread(d).then(load)}><RotateCcw /> Đọc lại</Button></AlertAction></Alert>
    </>
  )

  const dup = d.warnings.find((w) => w.rule === "trung_lap" && w.link_report)
  const dupAlert = dup && (
    <Alert><Copy /><AlertTitle>Có thể đã nhập rồi</AlertTitle>
      <AlertDescription>{dup.text} Bạn vẫn xác nhận được nếu đây là biên bản khác.</AlertDescription>
      <AlertAction><Button size="sm" variant="outline" onClick={() => openReport(dup.link_report!)}>Mở biên bản cũ</Button></AlertAction></Alert>
  )
  const S = {
    warn: <WarningsList warnings={d.warnings} pick={pick} active={mark?.key} accept={ctx.readOnly ? undefined : acceptWarning} />,
    info: <InfoSection d={d} />,
    dev: <DeviceSection d={d} doc={doc} />,
    res: <ResultsSection doc={doc} />,
    hist: <HistoryList history={d.history} />,
  }
  const titles = { warn: `Cảnh báo (${d.warnings.length})`, info: "Thông tin chung", dev: "Thiết bị", res: "Kết quả đo", hist: `Lịch sử (${d.history.length})` }
  const keys = Object.keys(S) as (keyof typeof S)[]

  return (
    <EditCtx.Provider value={ctx}>
      <CollapseSidebar />
      {header}
      {dupAlert}
      {confirmed && unsaved > 0 && <p className="text-muted-foreground -mt-3 text-xs">Cảnh báo được tính lại sau khi bấm Lưu thay đổi.</p>}
      {d.status === "da_an" && <Alert><CircleAlert /><AlertTitle>Biên bản đang ẩn</AlertTitle><AlertDescription>Bấm Khôi phục để đưa trở lại danh sách và sửa được.</AlertDescription></Alert>}
      {/* Bộ chia tự đặt chiều cao 100% khung ngoài, nên khung ngoài phải có chiều cao cố định thì PDF mới cuộn bên trong */}
      <div className="h-[calc(100svh-12.5rem)] min-h-[520px] overflow-hidden rounded-lg border">
      <ResizablePanelGroup orientation="horizontal">
        <ResizablePanel defaultSize="45" minSize="30">
          <PdfView url={api.pdfUrl(d.id)} page={page} setPage={setPage} box={mark && mark.page === page ? mark.box : null} className="h-full rounded-none border-0" />
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize="55" minSize="35">
          <Tabs value={tab || (d.warnings.length ? "warn" : "info")} onValueChange={setTab} className="bg-card flex h-full flex-col">
            <div className="border-b px-3 pt-2"><TabsList variant="line">{keys.map((k) => <TabsTrigger key={k} value={k}>{titles[k]}</TabsTrigger>)}</TabsList></div>
            {keys.map((k) => <TabsContent key={k} value={k} className="@container min-h-0 flex-1 overflow-auto p-4">{S[k]}</TabsContent>)}
          </Tabs>
        </ResizablePanel>
      </ResizablePanelGroup>
      </div>
    </EditCtx.Provider>
  )
}

// ---------- Ô sửa được ----------
function Cell({ path, className = "" }: { path: Path; className?: string }) {
  const c = useContext(EditCtx)
  const shown = c.val(path)
  const [v, setV] = useState(shown)
  useEffect(() => setV(shown), [shown])
  const active = c.active === keyOf(path)
  const lvl = c.level(path)
  const tone = c.isPending(path) ? "border-amber-500 bg-amber-50" : lvl === "loi" ? "border-red-400 bg-red-50" : lvl === "can_xem" ? "border-amber-400 bg-amber-50/60" : ""
  return (
    <Input
      value={v}
      readOnly={c.readOnly}
      placeholder="Trống"
      onChange={(e) => setV(e.target.value)}
      onFocus={() => c.focus(path)}
      onBlur={() => { if (!c.readOnly) c.edit(path, v) }}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur() }}
      className={`h-7 px-1.5 text-sm tabular-nums ${tone} ${active ? "ring-primary ring-1" : ""} ${className}`}
    />
  )
}

function Block({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline gap-x-2"><span className="font-medium">{title}</span>{sub && <span className="text-muted-foreground text-xs">{sub}</span>}</div>
      {children}
    </div>
  )
}

function FieldLevel({ path }: { path: Path }) {
  const l = useContext(EditCtx).level(path)
  return l ? <LevelBadge l={l} /> : null
}

// ---------- Cảnh báo ----------
function WarningsList({ warnings, pick, active, accept }: {
  warnings: Warning[]; pick: (w: Warning) => void; active?: string; accept?: (w: Warning) => void
}) {
  if (!warnings.length) return <p className="text-muted-foreground text-sm">Không có cảnh báo.</p>
  return (
    <ul className="flex flex-col gap-1.5">
      {warnings.map((w) => {
        const on = active && (active === w.id || (w.path && active === keyOf(w.path)))
        return (
          <li key={w.id}>
            <div role="button" tabIndex={0} onClick={() => pick(w)} onKeyDown={(e) => { if (e.key === "Enter") pick(w) }}
              className={`hover:bg-muted flex cursor-pointer items-start gap-2 rounded-md border p-2 text-sm ${on ? "border-primary bg-muted" : ""}`}>
              <LevelBadge l={w.level} />
              <div className="min-w-0 flex-1">
                <div><span className="font-medium">{RULE_LABEL[w.rule]}.</span> {w.text}</div>
                <div className="text-muted-foreground text-xs">{w.page ? `Trang ${w.page} · bấm để xem trên PDF` : "Không có vị trí trên PDF"}</div>
              </div>
              <div className="flex shrink-0 flex-col gap-1">
                {w.rule === "doc_khong_chac" && accept && (
                  <Button size="xs" variant="outline" onClick={(e) => { e.stopPropagation(); accept(w) }}>Đúng rồi</Button>
                )}
                {w.link_report && w.rule !== "trung_lap" && (
                  <Button size="xs" variant="ghost" onClick={(e) => { e.stopPropagation(); openReport(w.link_report!) }}>Mở lần thử trước</Button>
                )}
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

// ---------- Các khối dữ liệu ----------
function InfoSection({ d }: { d: ReportDetail }) {
  const wide = new Set(["ten_bien_ban", "don_vi_thu_nghiem", "tieu_chuan", "noi_thu_nghiem", "khach_hang", "muc_dich"])
  return (
    <div className="grid grid-flow-row-dense gap-3 @xl:grid-cols-2">
      {d.info_fields.map((k) => (
        <Field key={k} className={wide.has(k) ? "@xl:col-span-2" : ""}>
          <FieldLabel className="flex items-center gap-2">{d.field_labels[k] ?? k}<FieldLevel path={["fields", k]} /></FieldLabel>
          <Cell path={["fields", k]} />
        </Field>
      ))}
    </div>
  )
}

function DeviceSection({ d, doc }: { d: ReportDetail; doc: Doc }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-3 @xl:grid-cols-3">
        {d.device_fields.map((k) => (
          <Field key={k}><FieldLabel>{d.field_labels[k] ?? k}</FieldLabel><Cell path={["fields", k]} /></Field>
        ))}
        {doc.dac_tinh_khac.map((x, i) => (
          <Field key={`dt${i}`}><FieldLabel>{x.ten}</FieldLabel><Cell path={["dac_tinh_khac", i, "gia_tri"]} /></Field>
        ))}
      </div>

      <Block title="Các thiết bị (mỗi pha một thiết bị)" sub="Khi xác nhận, thiết bị chưa có sẽ tự thêm vào danh mục">
        {doc.thiet_bi.length ? (
          <Table>
            <TableHeader><TableRow><TableHead className="w-16">Pha</TableHead><TableHead>Số chế tạo</TableHead><TableHead>Năm sản xuất</TableHead></TableRow></TableHeader>
            <TableBody>
              {doc.thiet_bi.map((t, i) => (
                <TableRow key={i}>
                  <TableCell>{t.pha || i + 1}</TableCell>
                  <TableCell><Cell path={["thiet_bi", i, "so_che_tao"]} /></TableCell>
                  <TableCell><Cell path={["thiet_bi", i, "nam_san_xuat"]} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : <p className="text-muted-foreground text-sm">AI không thấy số chế tạo nào trong biên bản.</p>}
      </Block>

      {doc.cuon_day.length > 0 && (
        <Block title="Cuộn dây">
          <Table>
            <TableHeader><TableRow><TableHead>Cuộn</TableHead><TableHead>Tỉ số</TableHead><TableHead>Công suất</TableHead><TableHead>Cấp chính xác theo pha</TableHead></TableRow></TableHeader>
            <TableBody>
              {doc.cuon_day.map((c, i) => (
                <TableRow key={i}>
                  <TableCell><Cell path={["cuon_day", i, "ten"]} /></TableCell>
                  <TableCell><Cell path={["cuon_day", i, "ti_so"]} /></TableCell>
                  <TableCell><Cell path={["cuon_day", i, "cong_suat"]} /></TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-2">
                      {c.cap.map((x, j) => (
                        <label key={j} className="flex items-center gap-1 text-xs">{x.pha}<Cell path={["cuon_day", i, "cap", j, "cap"]} className="w-16" /></label>
                      ))}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Block>
      )}

      {doc.thiet_bi_thu.length > 0 && (
        <Block title="Thiết bị dùng để thử">
          <Table className="table-fixed">
            <TableHeader><TableRow><TableHead className="w-[22%]">Mã tài sản</TableHead><TableHead>Tên</TableHead><TableHead className="w-[22%]">Hãng</TableHead><TableHead className="w-[16%]">Hiệu chuẩn</TableHead></TableRow></TableHeader>
            <TableBody>
              {doc.thiet_bi_thu.map((_, i) => (
                <TableRow key={i}>
                  {(["ma", "ten", "hang", "hieu_chuan"] as const).map((k) => <TableCell key={k}><Cell path={["thiet_bi_thu", i, k]} /></TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Block>
      )}

      {doc.kiem_tra_ngoai.length > 0 && (
        <Block title="Kiểm tra bên ngoài">
          <div className="grid gap-2 @xl:grid-cols-2">
            {doc.kiem_tra_ngoai.map((x, i) => (
              <label key={i} className="flex items-center justify-between gap-2 rounded-md border px-2 py-1 text-sm">
                <span className="min-w-0">{x.hang_muc}</span><Cell path={["kiem_tra_ngoai", i, "ket_qua"]} className="w-32" />
              </label>
            ))}
          </div>
        </Block>
      )}
    </div>
  )
}

function ResultsSection({ doc }: { doc: Doc }) {
  const c = useContext(EditCtx)
  if (!doc.bang.length) return <p className="text-muted-foreground text-sm">AI không thấy bảng kết quả đo nào trong biên bản.</p>
  return (
    <div className="flex flex-col gap-6">
      {doc.bang.map((b, bi) => (
        <Block key={bi} title={`${b.muc} ${b.ten}`.trim()} sub={[b.trang && `Trang ${b.trang}`, b.dieu_kien].filter(Boolean).join(" · ")}>
          <div className="text-muted-foreground text-xs">Giới hạn ghi trong biên bản: {b.gioi_han || "không ghi"}</div>
          {c.notes[String(bi)] && <div className="text-muted-foreground text-xs">{c.notes[String(bi)]}</div>}
          <div className="overflow-x-auto">
            <Table className="min-w-full">
              <TableHeader>
                <TableRow>
                  {b.cot.map((col, i) => (
                    <TableHead key={i} className="h-8 min-w-20 text-xs whitespace-normal">{col.ten}{col.don_vi && ` (${col.don_vi})`}</TableHead>
                  ))}
                  <TableHead className="h-8 w-20 text-xs">Kiểm tra</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {b.dong.map((r, ri) => {
                  const rowActive = c.active.startsWith(keyOf(["bang", bi, "dong", ri]).slice(0, -1) + ",")
                  const lvl = c.level(["bang", bi, "dong", ri], true)
                  return (
                    <TableRow key={ri} className={rowActive ? "bg-muted" : ""}>
                      {r.o.map((_, ci) => (
                        <TableCell key={ci} className="py-1"><Cell path={["bang", bi, "dong", ri, "o", ci]} className={b.cot[ci]?.loai === "nhan" ? "font-medium" : ""} /></TableCell>
                      ))}
                      <TableCell className="py-1">{lvl && <LevelBadge l={lvl} />}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </Block>
      ))}
    </div>
  )
}

/** "AI đọc: -0.03" -> "AI đọc: −0,03" */
const showValue = (s: string) => {
  const m = s.match(/^(AI đọc: )(.*)$/)
  return m ? m[1] + vn(m[2]) : vn(s)
}

function HistoryList({ history }: { history: HistoryEntry[] }) {
  if (!history.length) return (
    <Empty><EmptyHeader><EmptyMedia variant="icon"><History /></EmptyMedia><EmptyTitle>Chưa có chỉnh sửa</EmptyTitle>
      <EmptyDescription>Mỗi lần sửa một ô sẽ ghi lại ở đây.</EmptyDescription></EmptyHeader></Empty>
  )
  return (
    <Table className="table-fixed">
      <TableHeader><TableRow><TableHead className="w-32">Thời gian</TableHead><TableHead className="w-36">Người sửa</TableHead><TableHead>Mục</TableHead><TableHead>Cũ → mới</TableHead><TableHead className="w-28">Lúc sửa</TableHead></TableRow></TableHeader>
      <TableBody>
        {history.map((h, i) => (
          <TableRow key={i}>
            <TableCell className="text-xs">{vnDate(h.at)} {h.at.slice(11, 16)}</TableCell>
            <TableCell className="text-sm whitespace-normal">{h.nguoi === "Không rõ" ? <span className="text-muted-foreground">Không rõ</span> : h.nguoi}</TableCell>
            <TableCell className="text-sm whitespace-normal">{h.item}</TableCell>
            <TableCell className="text-sm whitespace-normal">
              {h.old || h.new ? <><span className="text-muted-foreground">{showValue(h.old) || "trống"}</span> → {showValue(h.new) || "trống"}</> : null}
            </TableCell>
            <TableCell><Badge variant="secondary">{h.after_confirm ? "Sau xác nhận" : "Trước xác nhận"}</Badge></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
