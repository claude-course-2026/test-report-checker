import { useState, type ReactNode } from "react"
import { toast } from "sonner"
import { FileSpreadsheet, FileUp, RotateCcw, Upload } from "lucide-react"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { removeReport, setState, updateReport, useStore } from "./common"
import type { Report } from "./mock"

/** Nút chính "Tải biên bản lên": mở hộp thoại chọn nhiều file */
export function UploadButton() {
  const { reports } = useStore()
  const [open, setOpen] = useState(false)
  const [files, setFiles] = useState<{ name: string; pdf: boolean }[]>([])
  const pdfs = files.filter((f) => f.pdf)
  const pick = (list: FileList | null) => setFiles(Array.from(list ?? []).map((f) => ({ name: f.name, pdf: /\.pdf$/i.test(f.name) })))
  const submit = () => {
    const added: Report[] = pdfs.map((f, i) => ({
      id: `new${Date.now()}${i}`, so: "", file: f.name, loai: "", viTri: "", serials: [], hang: "", ngayTu: "", ngayDen: "",
      ngayPhatHanh: "", ketLuan: "", status: "dang_doc", warnings: [], uploaded: "Vừa xong", pages: 0,
    }))
    setState({ reports: [...added, ...reports] })
    const skipped = files.length - pdfs.length
    toast.success(`Đã tải lên ${pdfs.length} biên bản, AI đang đọc.`, { description: skipped ? `${skipped} file không phải PDF, đã bỏ qua.` : "Minh họa: bản mẫu chưa đọc file thật." })
    setFiles([]); setOpen(false)
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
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
            {files.map((f) => (
              <li key={f.name} className="flex items-center justify-between gap-2">
                <span className="truncate">{f.name}</span>
                {!f.pdf && <Badge className="bg-red-100 text-red-800">Không phải PDF, sẽ bỏ qua</Badge>}
              </li>
            ))}
          </ul>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
          <Button disabled={pdfs.length === 0} onClick={submit}><Upload /> Tải lên và đọc {pdfs.length > 0 && `(${pdfs.length})`}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ExportButton({ count }: { count: number }) {
  return (
    <Button variant="outline" onClick={() => toast.success(`Đã xuất ${count} biên bản ra Excel`, { description: "Minh họa. File gồm 3 trang tính: Biên bản, Kết quả đo, Cảnh báo." })}>
      <FileSpreadsheet /> Xuất Excel
    </Button>
  )
}

/** Xóa hẳn (chưa xác nhận) hoặc ẩn (đã xác nhận), luôn hỏi lại */
export function DeleteDialog({ report, open, onOpenChange, onDone }: { report: Report; open: boolean; onOpenChange: (v: boolean) => void; onDone?: () => void }) {
  const hide = report.status === "da_xac_nhan"
  const name = report.so || report.file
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
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              if (hide) updateReport(report.id, { status: "da_an" }); else removeReport(report.id)
              toast.success(hide ? "Đã ẩn biên bản" : "Đã xóa biên bản")
              onDone?.()
            }}
          >{hide ? "Ẩn" : "Xóa hẳn"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Đọc lại: hỏi trước vì mất các chỗ sửa tay */
export function RereadDialog({ report, open, onOpenChange }: { report: Report; open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Đọc lại biên bản từ đầu?</AlertDialogTitle>
          <AlertDialogDescription>AI sẽ đọc lại file {report.file}. Các chỗ bạn đã sửa tay sẽ mất; lịch sử vẫn giữ.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Thôi</AlertDialogCancel>
          <AlertDialogAction onClick={() => { reread(report) }}><RotateCcw /> Đọc lại</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function reread(report: Report) {
  updateReport(report.id, { status: "dang_doc", error: undefined })
  toast("Đang đọc lại", { description: "Minh họa: AI đang đọc biên bản." })
}

export function restore(report: Report) {
  updateReport(report.id, { status: "da_xac_nhan" })
  toast.success("Đã khôi phục biên bản")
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
