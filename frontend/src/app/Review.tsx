import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { ArrowLeft, Check, CircleAlert, Copy, History, RotateCcw, Save, Trash2 } from "lucide-react"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"
import { useSidebar } from "@/components/ui/sidebar"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { go } from "@/shell/types"
import { DeleteDialog, RereadDialog, reread } from "./actions"
import { ConclusionBadge, LevelBadge, setState, StatusBadge, updateReport, useStore, vn } from "./common"
import { cores, deviceCommon, externalChecks, infoFields, initialHistory, phases, RULE_LABEL, tables, testEquipment, type HistoryEntry, type Report, type Warning } from "./mock"
import { PdfMock } from "./PdfMock"

const now = () => new Date().toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(",", "")
const num = (s: string) => (/^[−-]?\d+([.,]\d+)?$/.test(s.trim()) ? parseFloat(s.trim().replace("−", "-").replace(",", ".")) : NaN)
const limitOf = (cap: string) => (cap === "0.2" ? 0.2 : cap === "0.5" ? 0.5 : cap.startsWith("5P") ? 1 : NaN)

/** Thu menu trái để PDF và dữ liệu có đủ chỗ (phương án A) */
function CollapseSidebar() {
  const { setOpen } = useSidebar()
  useEffect(() => { setOpen(false); return () => setOpen(true) }, [setOpen])
  return null
}

type Vals = Record<string, string[]>
const initVals = (): Vals => Object.fromEntries([
  ...tables.flatMap((t) => t.rows.map((r) => [r.key, r.cells.map(vn)])),
  ...infoFields.map((f) => [f.key, [f.value]]),
  ...deviceCommon.map((f) => [f.key, [f.value]]),
  ...phases.map((p) => [`ph-${p.pha}`, [p.serial, p.nam]]),
])
const ORIG = initVals()

export function Review() {
  const { reports, selectedId, limits } = useStore()
  const report = reports.find((r) => r.id === selectedId) ?? reports[0]
  const [page, setPage] = useState(1)
  const [hl, setHl] = useState<string>()
  const [vals, setVals] = useState<Vals>(initVals)
  const [history, setHistory] = useState<HistoryEntry[]>(initialHistory)
  const [okR5, setOkR5] = useState<string[]>([])
  const [tab, setTab] = useState("warn")
  const [del, setDel] = useState(false)
  const [re, setRe] = useState(false)
  const confirmed = report?.status === "da_xac_nhan"

  const tgLimit = num((limits.find((l) => l.id === "l7")?.dieuKien ?? "0,5").replace(/[^\d,.]/g, "")) || 0.5
  const warnings = useMemo(() => computeWarnings(report, vals, okR5, tgLimit), [report, vals, okR5, tgLimit])
  const byTarget = (k: string) => warnings.filter((w) => w.target === k)

  if (!report) return null
  const pick = (target: string | undefined, p: number) => { setPage(p); setHl(target) }

  const edit = (key: string, i: number, v: string, label: string) => {
    const prev = vals[key][i]
    if (prev === v) return
    setVals({ ...vals, [key]: vals[key].map((x, j) => (j === i ? v : x)) })
    const first = !history.some((h) => h.item === label)
    setHistory([{ time: now(), item: label, from: first && ORIG[key]?.[i] === prev ? `AI đọc: ${prev}` : prev, to: v, after: confirmed }, ...history])
  }

  const header = (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="ghost" size="sm" onClick={() => go("reports")}><ArrowLeft /> Biên bản</Button>
      <div className="min-w-0">
        <h2 className="truncate text-lg font-semibold">{report.so || report.file}</h2>
        <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
          <span>{report.file} · tải lên {report.uploaded}</span><StatusBadge s={report.status} /><ConclusionBadge k={report.ketLuan} />
        </div>
      </div>
      <div className="ml-auto flex flex-wrap gap-2">
        {report.status !== "dang_doc" && report.status !== "da_an" && (
          <>
            <Button variant="ghost" className="text-destructive" onClick={() => setDel(true)}><Trash2 /> {confirmed ? "Ẩn" : "Xóa"}</Button>
            <Button variant="outline" onClick={() => (report.status === "doc_loi" ? reread(report) : setRe(true))}><RotateCcw /> Đọc lại</Button>
          </>
        )}
        {(report.status === "cho_duyet" || confirmed) && (confirmed
          ? <Button onClick={() => toast.success("Đã lưu thay đổi", { description: "Lịch sử đã ghi các chỗ sửa sau xác nhận. Cảnh báo được tính lại." })}><Save /> Lưu thay đổi</Button>
          : <Button onClick={() => { updateReport(report.id, { status: "da_xac_nhan", confirmed: now(), warnings }); toast.success("Đã xác nhận, biên bản được lưu chính thức", { description: `${warnings.length} cảnh báo được lưu kèm. 3 thiết bị đã có trong danh mục.` }) }}><Check /> Xác nhận</Button>)}
      </div>
      <DeleteDialog report={report} open={del} onOpenChange={setDel} onDone={() => go("reports")} />
      <RereadDialog report={report} open={re} onOpenChange={setRe} />
    </div>
  )

  if (report.status === "dang_doc") return (
    <>{header}
      <Empty className="border"><EmptyHeader><EmptyMedia variant="icon"><Spinner /></EmptyMedia><EmptyTitle>AI đang đọc biên bản</EmptyTitle>
        <EmptyDescription>Thường mất khoảng 1 phút. Bạn có thể quay lại danh sách và làm việc khác.</EmptyDescription></EmptyHeader></Empty>
    </>
  )
  if (report.status === "doc_loi") return (
    <>{header}
      <Alert variant="destructive"><CircleAlert /><AlertTitle>Chưa đọc được biên bản</AlertTitle><AlertDescription>{report.error}</AlertDescription>
        <AlertAction><Button size="sm" variant="outline" onClick={() => reread(report)}><RotateCcw /> Đọc lại</Button></AlertAction></Alert>
    </>
  )

  const dup = warnings.find((w) => w.rule === "trung_lap")
  const dupAlert = dup && (
    <Alert><Copy /><AlertTitle>Có thể đã nhập rồi</AlertTitle><AlertDescription>{dup.text} Bạn vẫn xác nhận được nếu đây là biên bản khác.</AlertDescription>
      <AlertAction><Button size="sm" variant="outline" onClick={() => setState({ selectedId: dup.linkReport! })}>Mở biên bản cũ</Button></AlertAction></Alert>
  )

  const S = {
    warn: <WarningsList warnings={warnings} pick={pick} okR5={(id) => setOkR5([...okR5, id])} hl={hl} />,
    info: <InfoSection vals={vals} edit={edit} pick={pick} byTarget={byTarget} />,
    dev: <DeviceSection vals={vals} edit={edit} pick={pick} />,
    res: <ResultsSection vals={vals} edit={edit} pick={pick} byTarget={byTarget} hl={hl} tgLimit={tgLimit} />,
    hist: <HistoryList history={history} />,
  }
  const titles = { warn: `Cảnh báo (${warnings.length})`, info: "Thông tin chung", dev: "Thiết bị", res: "Kết quả đo", hist: "Lịch sử" }
  const keys = Object.keys(S) as (keyof typeof S)[]
  const pdf = (cls: string) => <PdfMock page={page} setPage={setPage} highlight={hl} total={report.pages || 4} className={cls} />

  return (
    <>
      <CollapseSidebar />
      {header}{dupAlert}
      <ResizablePanelGroup orientation="horizontal" className="h-[calc(100svh-10rem)] min-h-[560px] rounded-lg border">
        <ResizablePanel defaultSize="45" minSize="30">{pdf("h-full rounded-none border-0")}</ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize="55" minSize="35">
          <Tabs value={tab} onValueChange={setTab} className="bg-card flex h-full flex-col">
            <div className="border-b px-3 pt-2"><TabsList variant="line">{keys.map((k) => <TabsTrigger key={k} value={k}>{titles[k]}</TabsTrigger>)}</TabsList></div>
            {keys.map((k) => <TabsContent key={k} value={k} className="min-h-0 flex-1 overflow-auto p-4">{S[k]}</TabsContent>)}
          </Tabs>
        </ResizablePanel>
      </ResizablePanelGroup>
    </>
  )
}

// ---------- Tính cảnh báo (minh họa một phần quy tắc R1, R2, R3, R5) ----------
function computeWarnings(report: Report | undefined, vals: Vals, okR5: string[], tgLimit: number): Warning[] {
  if (!report) return []
  const changed = (k: string) => JSON.stringify(vals[k]) !== JSON.stringify(ORIG[k])
  const out: Warning[] = report.warnings.filter((w) => {
    if (w.id.startsWith("live-")) return false
    if (w.rule === "doc_khong_chac") return !okR5.includes(w.id) && !(w.target && changed(w.target))
    if (w.rule === "thieu_thong_tin" && w.target?.startsWith("t112")) return vals[w.target].slice(2).some((c) => c === "/")
    return true
  })
  if (report.id !== "r1" && report.id !== "r2") return out
  let over = 0
  for (const r of tables[1].rows) {
    const [pha, cuon] = vals[r.key]
    const cap = cores[Number(cuon[0]) - 1]?.cap[pha as "A" | "B" | "C"] ?? ""
    const v = num(vals[r.key][3]); const lim = limitOf(cap)
    if (!isNaN(v) && !isNaN(lim) && Math.abs(v) > lim) {
      over++
      out.push({ id: `live-${r.key}`, rule: "vuot_gioi_han", level: "loi", page: 2, target: r.key,
        text: `Bảng 11.3, pha ${pha} cuộn ${cuon}: sai số ${vals[r.key][3]} % vượt giới hạn ${vn(String(lim))} % (cấp ${cap}).` })
    }
  }
  for (const r of tables[0].rows) {
    vals[r.key].slice(2).forEach((c, i) => {
      const v = num(c); const minG = r.key === "t112-pri" ? 0.5 : 0.002
      if (!isNaN(v) && v <= minG) {
        over++
        out.push({ id: `live-${r.key}-${i}`, rule: "vuot_gioi_han", level: "loi", page: 2, target: r.key,
          text: `Bảng 11.2, ${vals[r.key][0]}, pha ${"ABC"[i]}: ${vn(String(Math.round(v * 1000)))} MΩ không lớn hơn ${r.key === "t112-pri" ? "500" : "2"} MΩ.` })
      }
    })
  }
  for (const r of tables[4].rows) {
    const v = num(vals[r.key][3])
    if (!isNaN(v) && v > tgLimit) {
      over++
      out.push({ id: `live-${r.key}`, rule: "vuot_gioi_han", level: "loi", page: 3, target: r.key,
        text: `Bảng 11.6, ${vals[r.key][0]}: tgδ ${vals[r.key][3]} % vượt giới hạn ${vn(String(tgLimit))} %.` })
    }
  }
  if (over && vals["info-kl"][0] === "Đạt") out.push({ id: "live-kl", rule: "mau_thuan", level: "loi", page: 4, target: "info-kl", text: "Kết luận \"Đạt\" nhưng có giá trị vượt giới hạn." })
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === "loi" ? -1 : 1))
}

// ---------- Các khối ----------
type EditFn = (key: string, i: number, v: string, label: string) => void
type PickFn = (target: string | undefined, page: number) => void

function WarningsList({ warnings, pick, okR5, hl }: { warnings: Warning[]; pick: PickFn; okR5: (id: string) => void; hl?: string }) {
  if (!warnings.length) return <p className="text-muted-foreground text-sm">Không có cảnh báo.</p>
  return (
    <ul className="flex flex-col gap-1.5">
      {warnings.map((w) => (
        <li key={w.id}>
          <div role="button" tabIndex={0} onClick={() => pick(w.target, w.page)}
            className={`hover:bg-muted flex cursor-pointer items-start gap-2 rounded-md border p-2 text-sm ${hl && hl === w.target ? "border-primary" : ""}`}>
            <LevelBadge l={w.level} />
            <div className="min-w-0 flex-1">
              <div><span className="font-medium">{RULE_LABEL[w.rule]}.</span> {w.text}</div>
              <div className="text-muted-foreground text-xs">Trang {w.page} · bấm để xem trên PDF</div>
            </div>
            {w.rule === "doc_khong_chac" && <Button size="xs" variant="outline" onClick={(e) => { e.stopPropagation(); okR5(w.id) }}>Đúng rồi</Button>}
          </div>
        </li>
      ))}
    </ul>
  )
}

function Cell({ k, i, vals, edit, label, onFocus, className = "" }: { k: string; i: number; vals: Vals; edit: EditFn; label: string; onFocus: () => void; className?: string }) {
  const [v, setV] = useState(vals[k][i])
  useEffect(() => setV(vals[k][i]), [vals, k, i])
  return <Input value={v} onChange={(e) => setV(e.target.value)} onFocus={onFocus} onBlur={() => edit(k, i, v, label)} className={`h-7 px-1.5 text-sm tabular-nums ${className}`} />
}

function InfoSection({ vals, edit, pick, byTarget }: { vals: Vals; edit: EditFn; pick: PickFn; byTarget: (k: string) => Warning[] }) {
  return (
    <div className="grid gap-3 @xl:grid-cols-2">
      {infoFields.map((f) => (
        <Field key={f.key} className={f.key === "info-tc" || f.key === "info-dv" ? "@xl:col-span-2" : ""}>
          <FieldLabel className="flex items-center gap-2">{f.label}{byTarget(f.key).map((w) => <LevelBadge key={w.id} l={w.level} />)}</FieldLabel>
          <Cell k={f.key} i={0} vals={vals} edit={edit} label={`Thông tin chung · ${f.label}`} onFocus={() => pick(f.key, f.page)} />
        </Field>
      ))}
    </div>
  )
}

function DeviceSection({ vals, edit, pick }: { vals: Vals; edit: EditFn; pick: PickFn }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 @xl:grid-cols-3">
        {deviceCommon.map((f) => (
          <Field key={f.key}><FieldLabel>{f.label}</FieldLabel>
            <Cell k={f.key} i={0} vals={vals} edit={edit} label={`Thiết bị · ${f.label}`} onFocus={() => pick(f.key, 1)} /></Field>
        ))}
      </div>
      <Table>
        <TableHeader><TableRow><TableHead>Pha</TableHead><TableHead>Số chế tạo</TableHead><TableHead>Năm sản xuất</TableHead><TableHead>Danh mục</TableHead></TableRow></TableHeader>
        <TableBody>
          {phases.map((p) => (
            <TableRow key={p.pha}>
              <TableCell>{p.pha}</TableCell>
              <TableCell><Cell k={`ph-${p.pha}`} i={0} vals={vals} edit={edit} label={`Thiết bị · Pha ${p.pha} · Số chế tạo`} onFocus={() => pick("info-nam", 1)} /></TableCell>
              <TableCell><Cell k={`ph-${p.pha}`} i={1} vals={vals} edit={edit} label={`Thiết bị · Pha ${p.pha} · Năm sản xuất`} onFocus={() => pick("info-nam", 1)} /></TableCell>
              <TableCell><Badge variant="secondary">Đã có</Badge></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div>
        <div className="mb-1 text-sm font-medium">Cuộn dây</div>
        <Table>
          <TableHeader><TableRow><TableHead>Cuộn</TableHead><TableHead>Tỉ số</TableHead><TableHead>Công suất</TableHead><TableHead>Cấp A</TableHead><TableHead>Cấp B</TableHead><TableHead>Cấp C</TableHead></TableRow></TableHeader>
          <TableBody>
            {cores.map((c) => (
              <TableRow key={c.key} className="cursor-pointer" onClick={() => pick(c.key, 1)}>
                <TableCell>{c.cuon}</TableCell><TableCell>{c.tiSo}</TableCell><TableCell>{c.congSuat}</TableCell>
                <TableCell>{c.cap.A}</TableCell><TableCell>{c.cap.B}</TableCell><TableCell>{c.cap.C}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div>
        <div className="mb-1 text-sm font-medium">Thiết bị dùng để thử</div>
        <Table>
          <TableHeader><TableRow><TableHead>Mã tài sản</TableHead><TableHead>Tên</TableHead><TableHead>Hiệu chuẩn</TableHead></TableRow></TableHeader>
          <TableBody>{testEquipment.map((e) => <TableRow key={e.ma}><TableCell>{e.ma}</TableCell><TableCell className="whitespace-normal">{e.ten}<div className="text-muted-foreground text-xs">{e.hang}</div></TableCell><TableCell>{e.hc}</TableCell></TableRow>)}</TableBody>
        </Table>
      </div>
      <div>
        <div className="mb-1 text-sm font-medium">Kiểm tra bên ngoài (trang 2)</div>
        <div className="grid gap-1 text-sm @xl:grid-cols-2">
          {externalChecks.map(([a, b]) => <div key={a} className="flex items-center justify-between gap-2 rounded-md border px-2 py-1">{a}<Badge className="bg-green-100 text-green-800">{b}</Badge></div>)}
        </div>
      </div>
    </div>
  )
}

function ResultsSection({ vals, edit, pick, byTarget, hl, tgLimit }: { vals: Vals; edit: EditFn; pick: PickFn; byTarget: (k: string) => Warning[]; hl?: string; tgLimit: number }) {
  return (
    <div className="flex flex-col gap-6">
      {tables.map((t) => (
        <div key={t.id} className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-medium">{t.id} {t.name}</span>
            <span className="text-muted-foreground text-xs">Trang {t.page}{t.condition && ` · ${t.condition}`}</span>
          </div>
          <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
            <span>Giới hạn ghi trong biên bản: {t.limit}</span>
            {t.limitKey && byTarget(t.limitKey).map((w) => <LevelBadge key={w.id} l={w.level} />)}
            {t.id === "11.6" && <span>· Đang so với bảng giới hạn: tgδ ≤ {vn(String(tgLimit))} %</span>}
            {t.id === "11.4" && <span>· Đang so với lần thử trước của cùng thiết bị (chênh ≤ 2 %)</span>}
            {t.id === "11.5" && <span>· Chưa có giới hạn để so</span>}
          </div>
          <Table className="table-fixed">
            <TableHeader>
              <TableRow>
                {t.columns.map((c, i) => <TableHead key={c} className={`h-8 text-xs whitespace-normal ${t.widths?.[i] ?? ""}`}>{c}</TableHead>)}
                {t.id === "11.3" && <TableHead className="h-8 w-24 text-xs whitespace-normal">Cấp, giới hạn</TableHead>}
                <TableHead className="h-8 w-20 text-xs">Kiểm tra</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {t.rows.map((r) => {
                const w = byTarget(r.key)
                const lvl = w.some((x) => x.level === "loi") ? "loi" : w.length ? "can_xem" : null
                const v = vals[r.key]
                const cap = t.id === "11.3" ? cores[Number(v[1][0]) - 1]?.cap[v[0] as "A" | "B" | "C"] : ""
                return (
                  <TableRow key={r.key} className={hl === r.key ? "bg-muted" : ""} onClick={() => pick(r.key, t.page)}>
                    {v.map((c, i) => (
                      <TableCell key={i} className="py-1 whitespace-normal">
                        {i < t.firstEditable ? <span className="text-sm whitespace-normal">{c}</span>
                          : <Cell k={r.key} i={i} vals={vals} edit={edit} label={`Bảng ${t.id} · ${v.slice(0, t.firstEditable).join(" · ")} · ${t.columns[i]}`} onFocus={() => pick(r.key, t.page)} />}
                      </TableCell>
                    ))}
                    {t.id === "11.3" && <TableCell className="py-1 text-xs">{cap ? `${cap} · ≤ ${vn(String(limitOf(cap)))} %` : "Không có cuộn"}</TableCell>}
                    <TableCell className="py-1">{lvl && <LevelBadge l={lvl} />}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      ))}
    </div>
  )
}

function HistoryList({ history }: { history: HistoryEntry[] }) {
  if (!history.length) return (
    <Empty><EmptyHeader><EmptyMedia variant="icon"><History /></EmptyMedia><EmptyTitle>Chưa có chỉnh sửa</EmptyTitle></EmptyHeader></Empty>
  )
  return (
    <Table className="table-fixed">
      <TableHeader><TableRow><TableHead className="w-32">Thời gian</TableHead><TableHead>Mục</TableHead><TableHead>Cũ → mới</TableHead><TableHead className="w-28">Lúc sửa</TableHead></TableRow></TableHeader>
      <TableBody>
        {history.map((h, i) => (
          <TableRow key={i}>
            <TableCell className="text-xs">{h.time}</TableCell>
            <TableCell className="text-sm whitespace-normal">{h.item}</TableCell>
            <TableCell className="text-sm whitespace-normal"><span className="text-muted-foreground">{h.from}</span> → {h.to}</TableCell>
            <TableCell><Badge variant="secondary">{h.after ? "Sau xác nhận" : "Trước xác nhận"}</Badge></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
