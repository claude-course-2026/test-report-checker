import { useState } from "react"
import { ArrowLeft, FileText, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { go } from "@/shell/types"
import { ConclusionBadge, LevelBadge, setState, useStore, vn } from "./common"
import { DeviceEditDialog } from "./Devices"
import { compareDates, compareRows, devices } from "./mock"

export function DeviceDetail() {
  const { deviceId } = useStore()
  const d = devices.find((x) => x.id === deviceId) ?? devices[0]
  const [edit, setEdit] = useState(false)
  const info: [string, string][] = [["Loại", d.loai], ["Hãng", d.hang], ["Kiểu", d.kieu], ["Số chế tạo", d.serial], ["Pha", d.pha], ["Vị trí", d.viTri], ["Năm sản xuất", d.nam], ["Điện áp định mức", d.dienAp]]
  const openReport = (id: string) => { setState({ selectedId: id }); go("review") }

  const head = (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="ghost" size="sm" onClick={() => go("devices")}><ArrowLeft /> Thiết bị</Button>
      <div className="min-w-0">
        <h2 className="text-lg font-semibold">{d.hang} {d.serial}</h2>
        <div className="text-muted-foreground text-sm">{d.loai}{d.pha && ` · pha ${d.pha}`} · vị trí {d.viTri}</div>
      </div>
      <div className="ml-auto flex gap-2">
        <Button variant="outline" onClick={() => { setState({ preset: { serial: d.serial } }); go("reports") }}><FileText /> Xem các biên bản</Button>
        <Button onClick={() => setEdit(true)}><Pencil /> Sửa thông tin</Button>
      </div>
      <DeviceEditDialog d={d} open={edit} onOpenChange={setEdit} />
    </div>
  )

  const infoBlock = (
    <dl className="grid grid-cols-[9rem_1fr] gap-y-1.5 text-sm">
      {info.filter(([, v]) => v).map(([l, v]) => <div key={l} className="contents"><dt className="text-muted-foreground">{l}</dt><dd>{v}</dd></div>)}
    </dl>
  )
  const tests = (
    <Table>
      <TableHeader><TableRow><TableHead>Ngày thử</TableHead><TableHead>Biên bản</TableHead><TableHead>Kết luận</TableHead><TableHead>Cảnh báo</TableHead></TableRow></TableHeader>
      <TableBody>
        {d.tests.map((t) => (
          <TableRow key={t.so}>
            <TableCell>{t.date}</TableCell>
            <TableCell><Button variant="link" className="h-auto p-0" onClick={() => openReport(t.reportId)}>{t.so}</Button></TableCell>
            <TableCell><ConclusionBadge k={t.ketLuan} /></TableCell>
            <TableCell>{t.warnings > 0 && <LevelBadge l={t.level ?? "loi"} n={t.warnings} />}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
  const compare = d.tests.length < 2 ? <p className="text-muted-foreground text-sm">Cần ít nhất 2 lần thử đã xác nhận để so sánh.</p> : (
    <Table>
      <TableHeader><TableRow><TableHead>Phép đo</TableHead><TableHead>Đơn vị</TableHead>{[...compareDates].reverse().map((x) => <TableHead key={x} className="text-right">{x}</TableHead>)}</TableRow></TableHeader>
      <TableBody>
        {compareRows.map((r) => (
          <TableRow key={r.item}>
            <TableCell>{r.item}</TableCell><TableCell>{r.unit}</TableCell>
            {[...r.values].reverse().map((v, i) => <TableCell key={i} className="text-right tabular-nums">{vn(v)}</TableCell>)}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
  const note = <p className="text-muted-foreground text-xs">Chỉ gồm biên bản đã xác nhận.</p>

  return (
    <>
      {head}
      <div className="grid gap-4 @4xl/main:grid-cols-2">
        <Card><CardHeader><CardTitle>Thông số</CardTitle></CardHeader><CardContent>{infoBlock}</CardContent></Card>
        <Card><CardHeader><CardTitle>Các lần thử</CardTitle></CardHeader><CardContent className="flex flex-col gap-2">{tests}{note}</CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>So sánh giá trị qua các lần thử</CardTitle></CardHeader><CardContent>{compare}</CardContent></Card>
    </>
  )
}
