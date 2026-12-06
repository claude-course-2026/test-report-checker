import { useEffect, useState } from "react"
import { ArrowLeft, CircleAlert, FileText, Pencil } from "lucide-react"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { go } from "@/shell/types"
import { api, errorText, type DeviceDetail as Detail } from "./api"
import { ConclusionBadge, openReport, showReports, useStore, vn, vnDate, WarningCounts } from "./common"
import { DeviceEditDialog } from "./Devices"

export function DeviceDetail() {
  const { deviceId } = useStore()
  return <DeviceView key={deviceId} id={deviceId} />
}

function DeviceView({ id }: { id: number }) {
  const [d, setD] = useState<Detail | null>(null)
  const [error, setError] = useState("")
  const [edit, setEdit] = useState(false)
  const load = async () => {
    try { setD(await api.device(id)); setError("") } catch (e) { setError(errorText(e)) }
  }
  useEffect(() => { load() }, [])

  const back = <Button variant="ghost" size="sm" onClick={() => go("devices")}><ArrowLeft /> Thiết bị</Button>
  if (error) return (
    <>
      <div>{back}</div>
      <Alert variant="destructive"><CircleAlert /><AlertTitle>Chưa mở được thiết bị</AlertTitle><AlertDescription>{error}</AlertDescription>
        <AlertAction><Button size="sm" variant="outline" onClick={load}>Thử lại</Button></AlertAction></Alert>
    </>
  )
  if (!d) return <><div>{back}</div><Skeleton className="h-64 w-full" /></>

  const info: [string, string | null][] = [
    ["Loại", d.loai], ["Hãng", d.hang], ["Kiểu", d.kieu], ["Số chế tạo", d.serial], ["Pha", d.pha], ["Vị trí / ngăn lộ", d.vi_tri],
    ["Năm sản xuất", d.nam], ["Điện áp định mức", d.dien_ap], ["Tần số", d.tan_so], ["Lắp đặt", d.lap_dat],
    ...d.dac_tinh.map((x): [string, string] => [x.ten, x.gia_tri]),
  ]
  const head = (
    <div className="flex flex-wrap items-center gap-3">
      {back}
      <div className="min-w-0">
        <h2 className="text-lg font-semibold">{d.hang} {d.serial}</h2>
        <div className="text-muted-foreground text-sm">{[d.loai, d.pha && `pha ${d.pha}`, d.vi_tri && `vị trí ${d.vi_tri}`].filter(Boolean).join(" · ")}</div>
      </div>
      <div className="ml-auto flex gap-2">
        <Button variant="outline" onClick={() => showReports(d.serial)}><FileText /> Xem các biên bản</Button>
        <Button onClick={() => setEdit(true)}><Pencil /> Sửa thông tin</Button>
      </div>
      <DeviceEditDialog key={String(edit)} d={d} open={edit} onOpenChange={setEdit} onSaved={load} />
    </div>
  )

  const tests = (
    <Table>
      <TableHeader><TableRow><TableHead>Ngày thử</TableHead><TableHead>Biên bản</TableHead><TableHead>Kết luận</TableHead><TableHead>Cảnh báo</TableHead></TableRow></TableHeader>
      <TableBody>
        {d.test_list.map((t) => (
          <TableRow key={t.report_id}>
            <TableCell>{vnDate(t.ngay_tu)}</TableCell>
            <TableCell className="whitespace-normal"><Button variant="link" className="h-auto p-0 text-left whitespace-normal" onClick={() => openReport(t.report_id)}>{t.so || "Mở biên bản"}</Button></TableCell>
            <TableCell><ConclusionBadge k={t.ket_luan} /></TableCell>
            <TableCell><WarningCounts c={t.warnings} /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
  const note = (
    <p className="text-muted-foreground text-xs">
      Chỉ gồm biên bản đã xác nhận.{d.hidden_reports > 0 && ` Có ${d.hidden_reports} biên bản đã ẩn không được tính.`}
    </p>
  )

  const cmp = d.compare
  const compare = !cmp.rows.length ? <p className="text-muted-foreground text-sm">Chưa có giá trị đo nào của thiết bị này.</p> : (
    <div className="flex flex-col gap-2">
      {cmp.tests.length < 2 && <p className="text-muted-foreground text-sm">Mới có 1 lần thử đã xác nhận. Khi có thêm lần thử, giá trị các lần sẽ nằm cạnh nhau để so sánh.</p>}
      <div className="overflow-x-auto">
        <Table className="min-w-[36rem]">
          <TableHeader><TableRow>
            <TableHead className="min-w-64">Phép đo</TableHead><TableHead>Đơn vị</TableHead>
            {cmp.tests.map((t) => (
              <TableHead key={t.report_id} className="text-right">
                <Button variant="link" className="h-auto p-0" title={t.so ?? ""} onClick={() => openReport(t.report_id)}>{vnDate(t.ngay_tu) || t.so}</Button>
              </TableHead>
            ))}
          </TableRow></TableHeader>
          <TableBody>
            {cmp.rows.map((r) => (
              <TableRow key={r.item + r.unit}>
                <TableCell className="whitespace-normal">{r.item}</TableCell><TableCell>{r.unit}</TableCell>
                {r.values.map((v, i) => <TableCell key={i} className="text-right tabular-nums">{v === null ? "" : vn(v)}</TableCell>)}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )

  return (
    <>
      {head}
      <div className="grid gap-4 @4xl/main:grid-cols-2">
        <Card><CardHeader><CardTitle>Thông số</CardTitle></CardHeader><CardContent>
          <dl className="grid grid-cols-[10rem_1fr] gap-y-1.5 text-sm">
            {info.filter(([, v]) => v).map(([l, v]) => <div key={l} className="contents"><dt className="text-muted-foreground">{l}</dt><dd>{v}</dd></div>)}
          </dl>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Các lần thử</CardTitle></CardHeader><CardContent className="flex flex-col gap-2">{tests}{note}</CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>So sánh giá trị qua các lần thử</CardTitle></CardHeader><CardContent>{compare}</CardContent></Card>
      <div className="h-16" />
    </>
  )
}
