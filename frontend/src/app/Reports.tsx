import { useEffect, useState } from "react"
import { CircleAlert, EllipsisVertical, FileText, ListFilter, RotateCcw, Search, X } from "lucide-react"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { STATUS_LABEL, type ReportItem, type Status } from "./api"
import { DeleteDialog, ExportButton, PageTitle, RereadDialog, UploadButton, reread, restore } from "./actions"
import { setState, applyFilters, ConclusionBadge, emptyFilters, loadReports, openReport, STAT_TABS, statCount, StatusBadge, testDates, useReportsPolling, useStore, vnDateTime, WarningCounts, type Filters } from "./common"

export function Reports() {
  useReportsPolling()
  const { reports, loaded, error, preset } = useStore()
  const [f, setF] = useState<Filters>(() => (preset ? { ...emptyFilters, q: preset.q } : emptyFilters))
  useEffect(() => {
    if (preset) { setF({ ...emptyFilters, q: preset.q }); setState({ preset: null }) }
  }, [preset])
  const rows = applyFilters(reports, f)
  const set = (p: Partial<Filters>) => setF({ ...f, ...p })
  const types = [...new Set(reports.map((r) => r.loai).filter(Boolean) as string[])].sort()

  return (
    <>
      <PageTitle title="Biên bản" sub="Tải bản scan lên, AI đọc, bạn xem lại và xác nhận">
        <ExportButton rows={rows} />
        <UploadButton />
      </PageTitle>
      {error && (
        <Alert variant="destructive"><CircleAlert /><AlertTitle>Chưa tải được danh sách biên bản</AlertTitle><AlertDescription>{error}</AlertDescription>
          <AlertAction><Button size="sm" variant="outline" onClick={loadReports}>Thử lại</Button></AlertAction></Alert>
      )}
      <div className="grid grid-cols-2 gap-3 @3xl/main:grid-cols-4">
        {STAT_TABS.map((t) => (
          <button key={t.id} onClick={() => set({ stat: t.id })} className="text-left">
            <Card className={`py-4 transition-colors hover:border-primary ${f.stat === t.id ? "border-primary ring-primary ring-1" : ""}`}>
              <CardContent className="px-4">
                <div className="text-muted-foreground text-sm">{t.label}</div>
                <div className="text-2xl font-semibold">{loaded ? statCount(reports, f, t.id) : "–"}</div>
              </CardContent>
            </Card>
          </button>
        ))}
      </div>
      <FilterBar f={f} set={set} reset={() => setF(emptyFilters)} types={types} />
      {!loaded ? <Skeleton className="h-48 w-full" /> : <ReportTable rows={rows} any={reports.length > 0} />}
      <div className="h-16" />
    </>
  )
}

function FilterBar({ f, set, reset, types }: { f: Filters; set: (p: Partial<Filters>) => void; reset: () => void; types: string[] }) {
  const extra = [f.status, f.from, f.to].filter(Boolean).length
  const any = extra > 0 || f.q || f.loai || f.stat !== "all"
  return (
    <div className="flex flex-wrap items-center gap-2">
      <InputGroup className="w-72">
        <InputGroupAddon><Search /></InputGroupAddon>
        <InputGroupInput placeholder="Số biên bản, số chế tạo, tên file" value={f.q} onChange={(e) => set({ q: e.target.value })} />
      </InputGroup>
      <NativeSelect value={f.loai} onChange={(e) => set({ loai: e.target.value })}>
        <NativeSelectOption value="">Mọi loại thiết bị</NativeSelectOption>
        {types.map((l) => <NativeSelectOption key={l} value={l}>{l}</NativeSelectOption>)}
      </NativeSelect>
      <Popover>
        <PopoverTrigger asChild><Button variant="outline"><ListFilter /> Bộ lọc{extra > 0 && ` (${extra})`}</Button></PopoverTrigger>
        <PopoverContent className="flex w-72 flex-col gap-3">
          <Field>
            <FieldLabel>Trạng thái</FieldLabel>
            <NativeSelect value={f.status} onChange={(e) => set({ status: e.target.value as "" | Status })} className="w-full">
              <NativeSelectOption value="">Mọi trạng thái (trừ Đã ẩn)</NativeSelectOption>
              {(Object.keys(STATUS_LABEL) as Status[]).map((s) => <NativeSelectOption key={s} value={s}>{STATUS_LABEL[s]}</NativeSelectOption>)}
            </NativeSelect>
          </Field>
          <Field><FieldLabel>Ngày thử từ</FieldLabel><Input type="date" value={f.from} onChange={(e) => set({ from: e.target.value })} /></Field>
          <Field><FieldLabel>Đến</FieldLabel><Input type="date" value={f.to} onChange={(e) => set({ to: e.target.value })} /></Field>
        </PopoverContent>
      </Popover>
      {any && <Button variant="ghost" onClick={reset}><X /> Bỏ lọc</Button>}
    </div>
  )
}

function RowActions({ r }: { r: ReportItem }) {
  const [del, setDel] = useState(false)
  const [re, setRe] = useState(false)
  const canReread = r.status === "cho_duyet" || r.status === "doc_loi"
  return (
    <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
      {r.status === "doc_loi" && <Button size="sm" variant="outline" onClick={() => reread(r)}><RotateCcw /> Đọc lại</Button>}
      {r.status === "da_an" && <Button size="sm" variant="outline" onClick={() => restore(r)}>Khôi phục</Button>}
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label="Thao tác khác"><EllipsisVertical /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => openReport(r.id)}>Mở</DropdownMenuItem>
          {canReread && <DropdownMenuItem onClick={() => (r.status === "doc_loi" ? reread(r) : setRe(true))}>Đọc lại</DropdownMenuItem>}
          {r.status !== "da_an" && r.status !== "dang_doc" && <DropdownMenuItem variant="destructive" onClick={() => setDel(true)}>{r.status === "da_xac_nhan" ? "Ẩn" : "Xóa"}</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      <DeleteDialog report={r} open={del} onOpenChange={setDel} />
      <RereadDialog report={r} open={re} onOpenChange={setRe} />
    </div>
  )
}

function ReportName({ r }: { r: ReportItem }) {
  return (
    <div className="min-w-0">
      <div className="font-medium break-words whitespace-normal">{r.so || r.file_name}</div>
      <div className="text-muted-foreground truncate text-xs">{r.so ? r.file_name : `Tải lên ${vnDateTime(r.uploaded_at)}`}</div>
    </div>
  )
}

function DeviceCell({ r }: { r: ReportItem }) {
  if (r.status === "dang_doc") return <span className="text-muted-foreground inline-flex items-center gap-2 text-sm"><Spinner /> AI đang đọc…</span>
  if (r.status === "doc_loi") return <span className="text-sm whitespace-normal text-red-800">{r.error || "Chưa đọc được biên bản"}</span>
  return (
    <div className="min-w-0">
      <div className="whitespace-normal">{r.loai}{r.vi_tri && ` · ${r.vi_tri}`}</div>
      <div className="text-muted-foreground text-xs whitespace-normal">{r.hang} {r.serials.join(", ")}</div>
    </div>
  )
}

function ReportTable({ rows, any }: { rows: ReportItem[]; any: boolean }) {
  if (!rows.length) return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon"><FileText /></EmptyMedia>
        <EmptyTitle>{any ? "Không có biên bản nào khớp bộ lọc" : "Chưa có biên bản nào"}</EmptyTitle>
        <EmptyDescription>{any ? "Thử bỏ bớt bộ lọc." : "Bấm Tải biên bản lên để bắt đầu."}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
  return (
    <div className="rounded-lg border bg-card">
      <Table className="table-fixed">
        <TableHeader>
          <TableRow>
            <TableHead className="w-[20%]">Biên bản</TableHead>
            <TableHead className="w-[10%]">Xác nhận lúc</TableHead>
            <TableHead className="w-[15%]">Thiết bị</TableHead>
            <TableHead className="w-[11%]">Ngày thử</TableHead>
            <TableHead className="w-[8%]">Kết luận</TableHead>
            <TableHead className="w-[9%]">Cảnh báo</TableHead>
            <TableHead className="w-[10%]">Tải lên lúc</TableHead>
            <TableHead className="w-[11%]">Trạng thái</TableHead>
            <TableHead className="w-32" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id} className="cursor-pointer" onClick={() => openReport(r.id)}>
              <TableCell><ReportName r={r} /></TableCell>
              <TableCell className="text-sm whitespace-normal">{vnDateTime(r.confirmed_at)}</TableCell>
              <TableCell><DeviceCell r={r} /></TableCell>
              <TableCell className="text-sm whitespace-normal">{testDates(r)}</TableCell>
              <TableCell><ConclusionBadge k={r.ket_luan} /></TableCell>
              <TableCell><WarningCounts w={r.warnings} /></TableCell>
              <TableCell className="text-sm whitespace-normal">{vnDateTime(r.uploaded_at)}</TableCell>
              <TableCell><StatusBadge s={r.status} /></TableCell>
              <TableCell><RowActions r={r} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
