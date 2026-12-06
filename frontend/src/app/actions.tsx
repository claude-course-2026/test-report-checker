import { useState, type ReactNode } from "react"
import { toast } from "sonner"
import { FileSpreadsheet, FileUp, RotateCcw, Upload } from "lucide-react"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { api, errorText, type ReportItem } from "./api"
import { loadReports } from "./common"

const isPdf = (f: File) => /\.pdf$/i.test(f.name)

/** Nút chính "Tải biên bản lên": mở hộp thoại chọn hoặc kéo thả nhiều file */
export function UploadButton() {
  const [open, setOpen] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const pdfs = files.filter(isPdf)
  const pick = (list: FileList | null) => setFiles(Array.from(list ?? []))

  const submit = async () => {
    setBusy(true)
    try {
      const res = await api.upload(files)
      const n = res.created.length
      if (n) toast.success(`Đã tải lên ${n} biên bản, AI đang đọc.`, { description: "Thường mất khoảng 1 phút mỗi biên bản. Bạn có thể làm việc khác trong lúc chờ." })
      res.skipped.forEach((s) => toast.warning(`${s.file}: ${s.reason}`))
      setFiles([]); setOpen(false)
      loadReports()
    } catch (e) {
      toast.error("Chưa tải lên được", { description: errorText(e) })
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!busy) setOpen(v) }}>
      <DialogTrigger asChild><Button><Upload /> Tải biên bản lên</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tải biên bản lên</DialogTitle>
          <DialogDescription>Chọn một hoặc nhiều file PDF. Mỗi file là một biên bản. AI đọc mất khoảng 1 phút mỗi biên bản.</DialogDescription>
        </DialogHeader>
        <label
          className="hover:bg-muted flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed p-8 text-center"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files) }}
        >
          <FileUp className="text-muted-foreground size-8" />
          <span className="font-medium">Kéo thả file vào đây hoặc bấm để chọn</span>
          <span className="text-muted-foreground text-xs">Chỉ nhận file PDF</span>
          <input type="file" multiple className="hidden" onChange={(e) => pick(e.target.files)} />
        </label>
        {files.length > 0 && (
          <ul className="flex max-h-40 flex-col gap-1 overflow-auto text-sm">
            {files.map((f, i) => (
              <li key={i} className="flex items-center justify-between gap-2">
                <span className="truncate">{f.name}</span>
                {!isPdf(f) && <Badge className="bg-red-100 text-red-800">Không phải PDF, sẽ bỏ qua</Badge>}
              </li>
            ))}
          </ul>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>Hủy</Button>
          <Button disabled={files.length === 0 || busy} onClick={submit}>
            {busy ? <Spinner /> : <Upload />} {busy ? "Đang tải lên…" : `Tải lên và đọc${pdfs.length > 0 ? ` (${pdfs.length})` : ""}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Xóa hẳn (chưa xác nhận) hoặc ẩn (đã xác nhận), luôn hỏi lại */
export function DeleteDialog({ report, open, onOpenChange, onDone }: { report: ReportItem; open: boolean; onOpenChange: (v: boolean) => void; onDone?: () => void }) {
  const hide = report.status === "da_xac_nhan"
  const name = report.so || report.file_name
  const run = async () => {
    try {
      await api.remove(report.id)
      toast.success(hide ? "Đã ẩn biên bản" : "Đã xóa biên bản")
      await loadReports()
      onDone?.()
    } catch (e) {
      toast.error(hide ? "Chưa ẩn được biên bản" : "Chưa xóa được biên bản", { description: errorText(e) })
    }
  }
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{hide ? "Ẩn biên bản này?" : "Xóa hẳn biên bản này?"}</AlertDialogTitle>
          <AlertDialogDescription>
            {hide
              ? `Biên bản ${name} sẽ không còn trong danh sách và tra cứu. Bạn xem lại và khôi phục được ở bộ lọc "Đã ẩn".`
              : `Biên bản ${name} và file PDF sẽ bị xóa, không khôi phục được.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Thôi</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={run}>{hide ? "Ẩn" : "Xóa hẳn"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Đọc lại: hỏi trước vì mất các chỗ sửa tay */
export function RereadDialog({ report, open, onOpenChange, onDone }: { report: ReportItem; open: boolean; onOpenChange: (v: boolean) => void; onDone?: () => void }) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Đọc lại biên bản từ đầu?</AlertDialogTitle>
          <AlertDialogDescription>AI sẽ đọc lại file {report.file_name}. Các chỗ bạn đã sửa tay sẽ mất; lịch sử vẫn giữ.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Thôi</AlertDialogCancel>
          <AlertDialogAction onClick={() => reread(report).then(onDone)}><RotateCcw /> Đọc lại</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export async function reread(report: ReportItem) {
  try {
    await api.reread(report.id)
    toast("AI đang đọc lại biên bản", { description: "Thường mất khoảng 1 phút." })
    await loadReports()
  } catch (e) {
    toast.error("Chưa đọc lại được", { description: errorText(e) })
  }
}

export async function restore(report: ReportItem) {
  try {
    await api.restore(report.id)
    toast.success("Đã khôi phục biên bản")
    await loadReports()
  } catch (e) {
    toast.error("Chưa khôi phục được", { description: errorText(e) })
  }
}

export function PageTitle({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="min-w-0">
        <h2 className="text-xl font-semibold">{title}</h2>
        {sub && <div className="text-muted-foreground text-sm">{sub}</div>}
      </div>
      <div className="ml-auto flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

/** Xuất Excel đúng các biên bản đang hiện theo bộ lọc */
export function ExportButton({ rows }: { rows: ReportItem[] }) {
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      await api.exportExcel(rows.map((r) => r.id))
      toast.success(`Đã xuất ${rows.length} biên bản ra Excel`, { description: "File gồm 3 trang tính: Biên bản, Kết quả đo, Cảnh báo." })
    } catch (e) {
      toast.error("Chưa xuất được Excel", { description: errorText(e) })
    } finally {
      setBusy(false)
    }
  }
  return (
    <Button variant="outline" disabled={busy || !rows.length} onClick={run} title={rows.length ? `Xuất ${rows.length} biên bản đang hiện` : "Không có biên bản nào đang hiện"}>
      {busy ? <Spinner /> : <FileSpreadsheet />} Xuất Excel
    </Button>
  )
}
