import { ArrowLeft, Info } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { vnDateTime } from "./common"
import { mockHistory, mockReport as r } from "./mock"

// Giao diện mẫu: phần thay đổi trên màn hình Duyệt biên bản (dòng người tải lên, người xác nhận và cột Người sửa trong thẻ Lịch sử)
export function ReviewNames() {
  return (
    <>
      <div className="text-muted-foreground flex items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-xs">
        <Info className="size-4" /> Minh họa phần thay đổi trên màn hình Duyệt biên bản. PDF và các thẻ khác giữ nguyên như hiện nay.
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm"><ArrowLeft /> Biên bản</Button>
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold">{r.so}</h2>
          <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
            <span>{r.file_name} · tải lên bởi {r.tai_len_boi} lúc {vnDateTime(r.tai_len_luc)} · xác nhận bởi {r.xac_nhan_boi} lúc {vnDateTime(r.xac_nhan_luc)}</span>
            <Badge className="bg-green-100 text-green-800">Đã xác nhận</Badge><Badge className="bg-green-100 text-green-800">Đạt</Badge>
          </div>
        </div>
      </div>
      <Card>
        <CardHeader><CardTitle className="text-base">Lịch sử ({mockHistory.length})</CardTitle></CardHeader>
        <CardContent>
          <Table className="table-fixed">
            <TableHeader><TableRow>
              <TableHead className="w-32">Thời gian</TableHead><TableHead className="w-40">Người sửa</TableHead><TableHead>Mục</TableHead><TableHead>Cũ → mới</TableHead><TableHead className="w-28">Lúc sửa</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {mockHistory.map((h, i) => (
                <TableRow key={i}>
                  <TableCell className="text-xs">{vnDateTime(h.at)}</TableCell>
                  <TableCell className="text-sm">{h.nguoi ?? <span className="text-muted-foreground">Không rõ</span>}</TableCell>
                  <TableCell className="text-sm whitespace-normal">{h.item}</TableCell>
                  <TableCell className="text-sm whitespace-normal">{h.old || h.new ? <><span className="text-muted-foreground">{h.old || "trống"}</span> → {h.new || "trống"}</> : null}</TableCell>
                  <TableCell><Badge variant="secondary">{h.after ? "Sau xác nhận" : "Trước xác nhận"}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="text-muted-foreground mt-3 text-xs">Dòng "Không rõ": sửa trước khi ứng dụng có đăng nhập.</p>
        </CardContent>
      </Card>
    </>
  )
}
