import { useEffect, useState } from "react"
import { CircleAlert, Cpu } from "lucide-react"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api, errorText, type Device } from "./api"
import { PageTitle } from "./actions"
import { ConclusionBadge, openReport, vnDate } from "./common"

export function Devices() {
  const [rows, setRows] = useState<Device[] | null>(null)
  const [error, setError] = useState("")
  const load = async () => {
    try { setRows(await api.devices()); setError("") } catch (e) { setError(errorText(e)) }
  }
  useEffect(() => { load() }, [])

  return (
    <>
      <PageTitle title="Thiết bị" sub="Thiết bị tự thêm vào danh mục khi biên bản được xác nhận" />
      {error && (
        <Alert variant="destructive"><CircleAlert /><AlertTitle>Chưa tải được danh mục thiết bị</AlertTitle><AlertDescription>{error}</AlertDescription>
          <AlertAction><Button size="sm" variant="outline" onClick={load}>Thử lại</Button></AlertAction></Alert>
      )}
      {!rows ? (!error && <Skeleton className="h-48 w-full" />) : !rows.length ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Cpu /></EmptyMedia>
            <EmptyTitle>Chưa có thiết bị nào</EmptyTitle>
            <EmptyDescription>Thiết bị sẽ hiện ở đây sau khi bạn xác nhận biên bản đầu tiên.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="bg-card rounded-lg border">
          <Table className="table-fixed">
            <TableHeader><TableRow>
              <TableHead className="w-[28%]">Thiết bị</TableHead><TableHead>Pha</TableHead><TableHead>Vị trí</TableHead><TableHead>Năm SX</TableHead>
              <TableHead className="w-[16%]">Lần thử</TableHead><TableHead className="w-[20%]">Lần gần nhất</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {rows.map((d) => (
                <TableRow key={d.id} className="cursor-pointer" title="Mở biên bản gần nhất" onClick={() => openReport(d.last_report_id)}>
                  <TableCell><div className="truncate font-medium">{d.hang} {d.serial}</div><div className="text-muted-foreground truncate text-xs">{d.loai}</div></TableCell>
                  <TableCell>{d.pha}</TableCell><TableCell>{d.vi_tri}</TableCell><TableCell>{d.nam}</TableCell>
                  <TableCell>{d.tests} lần</TableCell>
                  <TableCell><span className="inline-flex flex-wrap items-center gap-2 text-sm">{vnDate(d.last_date)}<ConclusionBadge k={d.last_ket_luan} /></span></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <div className="h-16" />
    </>
  )
}
