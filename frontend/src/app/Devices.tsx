import { useEffect, useState } from "react"
import { toast } from "sonner"
import { CircleAlert, Cpu, EllipsisVertical, Pencil, Plus, Search, X } from "lucide-react"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api, errorText, type Device, type DeviceInput, type Limit, type LimitInput } from "./api"
import { PageTitle } from "./actions"
import { ConclusionBadge, openDevice, useStore, vn, vnDate, WarningCounts } from "./common"

export function Devices() {
  const [tab, setTab] = useState("list")
  const [adding, setAdding] = useState(false)
  return (
    <Tabs value={tab} onValueChange={setTab} className="gap-4">
      <PageTitle title="Thiết bị" sub="Thiết bị tự thêm vào danh mục khi biên bản được xác nhận">
        {tab === "limits" && <Button onClick={() => setAdding(true)}><Plus /> Thêm giới hạn</Button>}
      </PageTitle>
      <TabsList>
        <TabsTrigger value="list">Danh mục</TabsTrigger>
        <TabsTrigger value="limits">Giới hạn kiểm tra</TabsTrigger>
      </TabsList>
      <TabsContent value="list" className="flex flex-col gap-4"><Catalog /></TabsContent>
      <TabsContent value="limits"><Limits adding={adding} setAdding={setAdding} /></TabsContent>
    </Tabs>
  )
}

function Catalog() {
  const [rows, setRows] = useState<Device[] | null>(null)
  const [error, setError] = useState("")
  const [q, setQ] = useState("")
  const [loai, setLoai] = useState("")
  const [viTri, setViTri] = useState("")
  const load = async () => {
    try { setRows(await api.devices()); setError("") } catch (e) { setError(errorText(e)) }
  }
  useEffect(() => { load() }, [])

  const all = rows ?? []
  const types = [...new Set(all.map((d) => d.loai).filter(Boolean) as string[])].sort()
  const places = [...new Set(all.map((d) => d.vi_tri).filter(Boolean) as string[])].sort()
  const query = q.trim().toLowerCase()
  const shown = all.filter((d) => (!query || d.serial.toLowerCase().includes(query)) && (!loai || d.loai === loai) && (!viTri || d.vi_tri === viTri))
  const filtered = !!(query || loai || viTri)

  return (
    <>
      {error && (
        <Alert variant="destructive"><CircleAlert /><AlertTitle>Chưa tải được danh mục thiết bị</AlertTitle><AlertDescription>{error}</AlertDescription>
          <AlertAction><Button size="sm" variant="outline" onClick={load}>Thử lại</Button></AlertAction></Alert>
      )}
      {!!all.length && (
        <div className="flex flex-wrap items-center gap-2">
          <InputGroup className="w-64"><InputGroupAddon><Search /></InputGroupAddon><InputGroupInput placeholder="Tìm số chế tạo" value={q} onChange={(e) => setQ(e.target.value)} /></InputGroup>
          <NativeSelect value={loai} onChange={(e) => setLoai(e.target.value)}>
            <NativeSelectOption value="">Mọi loại thiết bị</NativeSelectOption>
            {types.map((l) => <NativeSelectOption key={l} value={l}>{l}</NativeSelectOption>)}
          </NativeSelect>
          <NativeSelect value={viTri} onChange={(e) => setViTri(e.target.value)}>
            <NativeSelectOption value="">Mọi vị trí</NativeSelectOption>
            {places.map((l) => <NativeSelectOption key={l} value={l}>{l}</NativeSelectOption>)}
          </NativeSelect>
          {filtered && <Button variant="ghost" onClick={() => { setQ(""); setLoai(""); setViTri("") }}><X /> Bỏ lọc</Button>}
        </div>
      )}
      {!rows ? (!error && <Skeleton className="h-48 w-full" />) : !shown.length ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Cpu /></EmptyMedia>
            <EmptyTitle>{filtered ? "Không có thiết bị nào khớp bộ lọc" : "Chưa có thiết bị nào"}</EmptyTitle>
            <EmptyDescription>{filtered ? "Thử bỏ bớt bộ lọc." : "Thiết bị sẽ hiện ở đây sau khi bạn xác nhận biên bản đầu tiên."}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="bg-card rounded-lg border">
          <Table className="table-fixed">
            <TableHeader><TableRow>
              <TableHead className="w-[28%]">Thiết bị</TableHead><TableHead>Pha</TableHead><TableHead>Vị trí</TableHead><TableHead>Năm SX</TableHead>
              <TableHead className="w-[16%]">Lần thử</TableHead><TableHead className="w-[20%]">Lần gần nhất</TableHead><TableHead className="w-12" />
            </TableRow></TableHeader>
            <TableBody>
              {shown.map((d) => (
                <TableRow key={d.id} className="cursor-pointer" onClick={() => openDevice(d.id)}>
                  <TableCell><div className="truncate font-medium">{d.hang} {d.serial}</div><div className="text-muted-foreground truncate text-xs">{d.loai}</div></TableCell>
                  <TableCell>{d.pha}</TableCell><TableCell className="whitespace-normal">{d.vi_tri}</TableCell><TableCell>{d.nam}</TableCell>
                  <TableCell>{d.tests} lần<div className="text-muted-foreground text-xs">gần nhất {vnDate(d.last_date)}</div></TableCell>
                  <TableCell><span className="inline-flex flex-wrap gap-1"><ConclusionBadge k={d.last_ket_luan} /><WarningCounts c={d.last_warnings} /></span></TableCell>
                  <TableCell><DeviceMenu d={d} onChanged={load} /></TableCell>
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

function DeviceMenu({ d, onChanged }: { d: Device; onChanged: () => void }) {
  const [edit, setEdit] = useState(false)
  const [del, setDel] = useState(false)
  return (
    <div onClick={(e) => e.stopPropagation()}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label="Thao tác khác"><EllipsisVertical /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => openDevice(d.id)}>Mở</DropdownMenuItem>
          <DropdownMenuItem onClick={() => setEdit(true)}>Sửa thông tin</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => setDel(true)}>Xóa</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DeviceEditDialog key={String(edit)} d={d} open={edit} onOpenChange={setEdit} onSaved={onChanged} />
      <DeleteDeviceDialog d={d} open={del} onOpenChange={setDel} onDeleted={onChanged} />
    </div>
  )
}

const EDIT_FIELDS: [keyof DeviceInput, string, string][] = [
  ["loai", "Loại thiết bị", "Ví dụ: Máy biến dòng điện"], ["kieu", "Kiểu", "Ví dụ: Mineral Oil"], ["pha", "Pha", "A, B hoặc C"],
  ["vi_tri", "Vị trí / ngăn lộ", "Ví dụ: TI271"], ["nam", "Năm sản xuất", "Ví dụ: 2021"], ["dien_ap", "Điện áp định mức", "Ví dụ: 245 kV"],
  ["tan_so", "Tần số", "Ví dụ: 50 Hz"], ["lap_dat", "Lắp đặt", "Trong nhà hoặc ngoài trời"],
]

export function DeviceEditDialog({ d, open, onOpenChange, onSaved }: { d: Device; open: boolean; onOpenChange: (v: boolean) => void; onSaved: () => void }) {
  const [v, setV] = useState<DeviceInput>(() => Object.fromEntries(EDIT_FIELDS.map(([k]) => [k, d[k] ?? ""])))
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    try {
      await api.editDevice(d.id, v)
      toast.success("Đã lưu thông tin thiết bị")
      onOpenChange(false); onSaved()
    } catch (e) {
      toast.error("Chưa lưu được thông tin thiết bị", { description: errorText(e) })
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Sửa thông tin thiết bị</DialogTitle>
          <DialogDescription>Hãng và số chế tạo sửa trong biên bản (thẻ Thiết bị), vì ứng dụng nhận ra thiết bị theo hai mục này.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field><FieldLabel>Hãng</FieldLabel><Input value={d.hang ?? ""} disabled /></Field>
          <Field><FieldLabel>Số chế tạo</FieldLabel><Input value={d.serial} disabled /></Field>
          {EDIT_FIELDS.map(([k, label, ph]) => (
            <Field key={k}><FieldLabel>{label}</FieldLabel><Input placeholder={ph} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Hủy</Button>
          <Button disabled={busy} onClick={save}>Lưu</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Hỏi lại trước khi xóa; thiết bị còn biên bản thì máy chủ chặn và báo lý do */
function DeleteDeviceDialog({ d, open, onOpenChange, onDeleted }: { d: Device; open: boolean; onOpenChange: (v: boolean) => void; onDeleted: () => void }) {
  const [blocked, setBlocked] = useState("")
  const [busy, setBusy] = useState(false)
  const close = (o: boolean) => { if (!busy) { onOpenChange(o); if (!o) setBlocked("") } }
  const run = async () => {
    setBusy(true)
    try {
      await api.removeDevice(d.id)
      toast.success(`Đã xóa thiết bị ${d.serial}`)
      setBusy(false); close(false); onDeleted()
    } catch (e) {
      setBlocked(errorText(e)); setBusy(false)
    }
  }
  return (
    <AlertDialog open={open} onOpenChange={close}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{blocked ? `Không xóa được thiết bị ${d.serial}` : `Xóa thiết bị ${d.hang ?? ""} ${d.serial}?`}</AlertDialogTitle>
          <AlertDialogDescription>{blocked || "Thiết bị sẽ bị bỏ khỏi danh mục. Thiết bị còn biên bản gắn vào thì không xóa được."}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {blocked ? <AlertDialogAction onClick={() => close(false)}>Đã hiểu</AlertDialogAction> : <>
            <AlertDialogCancel disabled={busy}>Hủy</AlertDialogCancel>
            <Button variant="destructive" disabled={busy} onClick={run}>Xóa</Button>
          </>}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

// ---------- Giới hạn kiểm tra ----------
const EMPTY: LimitInput = { loai: "Máy biến dòng điện", phep_thu: "", dai_luong: "", ap_dung: "", phep_so: "le", gia_tri: "", don_vi: "", nguon: "", bat: true }
const NEED_NUMBER = ["gt", "ge", "lt", "le", "abs_le", "chenh_le", "thang_le"]

/** Điều kiện đạt bằng lời, ví dụ "> 500 MΩ", "Trị tuyệt đối ≤ 0,2 %" */
function condition(l: LimitInput, ops: Record<string, string>) {
  const unit = l.don_vi ? ` ${l.don_vi}` : ""
  if (l.phep_so === "bang_chu") return "Bằng " + l.gia_tri.split(/[,;/]/).map((x) => `"${x.trim()}"`).filter((x) => x !== '""').join(" hoặc ")
  if (l.phep_so === "thang_le") return `Không quá ${l.gia_tri} tháng`
  if (l.phep_so === "bat_buoc") return "Phải có giá trị"
  if (!l.gia_tri.trim()) return "Chưa nhập giá trị"
  return `${ops[l.phep_so] ?? l.phep_so} ${vn(l.gia_tri)}${unit}`
}

function Limits({ adding, setAdding }: { adding: boolean; setAdding: (v: boolean) => void }) {
  const [rows, setRows] = useState<Limit[] | null>(null)
  const [ops, setOps] = useState<Record<string, string>>({})
  const [error, setError] = useState("")
  const [editing, setEditing] = useState<Limit | null>(null)
  const load = async () => {
    try { const r = await api.limits(); setRows(r.limits); setOps(r.ops); setError("") } catch (e) { setError(errorText(e)) }
  }
  useEffect(() => { load() }, [])

  const toggle = async (l: Limit) => {
    setRows((rs) => rs && rs.map((x) => (x.id === l.id ? { ...x, bat: !l.bat } : x)))
    try {
      await api.editLimit(l.id, { bat: !l.bat })
      toast.success(l.bat ? "Đã tắt giới hạn" : "Đã bật giới hạn", { description: "Cảnh báo của các biên bản chờ duyệt đã được tính lại." })
    } catch (e) {
      toast.error("Chưa lưu được", { description: errorText(e) }); load()
    }
  }

  if (error) return (
    <Alert variant="destructive"><CircleAlert /><AlertTitle>Chưa tải được bảng giới hạn</AlertTitle><AlertDescription>{error}</AlertDescription>
      <AlertAction><Button size="sm" variant="outline" onClick={load}>Thử lại</Button></AlertAction></Alert>
  )
  if (!rows) return <Skeleton className="h-48 w-full" />
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-sm">
        Ứng dụng so kết quả đo với bảng này trước. Loại thiết bị chưa có trong bảng thì dùng giới hạn ghi trong biên bản.
        Sửa hoặc bật, tắt một dòng thì cảnh báo của các biên bản chờ duyệt được tính lại; biên bản đã xác nhận giữ cảnh báo đã lưu.
      </p>
      <div className="bg-card rounded-lg border">
        <Table className="table-fixed">
          <TableHeader><TableRow>
            <TableHead className="w-[16%]">Loại thiết bị</TableHead><TableHead className="w-[18%]">Phép thử</TableHead>
            <TableHead className="w-[17%]">Áp dụng cho</TableHead><TableHead className="w-[20%]">Điều kiện đạt</TableHead>
            <TableHead>Nguồn</TableHead><TableHead className="w-14">Bật</TableHead><TableHead className="w-12" />
          </TableRow></TableHeader>
          <TableBody>
            {rows.map((l) => (
              <TableRow key={l.id} className={l.bat ? "" : "text-muted-foreground"}>
                <TableCell className="whitespace-normal">{l.loai || "Mọi loại"}</TableCell>
                <TableCell className="whitespace-normal">{l.phep_thu}{l.dai_luong && l.dai_luong !== l.phep_thu && <div className="text-muted-foreground text-xs">Cột: {l.dai_luong}</div>}</TableCell>
                <TableCell className="whitespace-normal">{l.ap_dung}</TableCell>
                <TableCell className="font-medium whitespace-normal">{condition(l, ops)}</TableCell>
                <TableCell className="whitespace-normal">
                  {l.tam ? <Badge className="bg-amber-100 text-amber-900">Cần xác nhận</Badge> : <span className="text-sm">{l.nguon}</span>}
                </TableCell>
                <TableCell><Switch checked={l.bat} onCheckedChange={() => toggle(l)} aria-label="Bật giới hạn" /></TableCell>
                <TableCell><Button size="icon-sm" variant="ghost" aria-label="Sửa giới hạn" onClick={() => setEditing(l)}><Pencil /></Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="h-16" />
      <LimitDialog key={editing?.id ?? (adding ? "new" : "none")} limit={editing} open={adding || !!editing} ops={ops}
        onClose={() => { setEditing(null); setAdding(false) }} onSaved={load} />
    </div>
  )
}

function LimitDialog({ limit, open, ops, onClose, onSaved }: {
  limit: Limit | null; open: boolean; ops: Record<string, string>; onClose: () => void; onSaved: () => void
}) {
  const { reports } = useStore()
  const [v, setV] = useState<LimitInput>(limit ?? EMPTY)
  const [busy, setBusy] = useState(false)
  const types = [...new Set(["Mọi loại", "Máy biến dòng điện", ...reports.map((r) => r.loai).filter(Boolean) as string[]])]
  const set = (p: Partial<LimitInput>) => setV({ ...v, ...p })
  const save = async () => {
    setBusy(true)
    try {
      const body = { ...v, loai: v.loai === "Mọi loại" ? "" : v.loai }
      if (limit) await api.editLimit(limit.id, body); else await api.addLimit(body)
      toast.success("Đã lưu giới hạn", { description: "Cảnh báo của các biên bản chờ duyệt đã được tính lại." })
      onClose(); onSaved()
    } catch (e) {
      toast.error("Chưa lưu được giới hạn", { description: errorText(e) })
    } finally {
      setBusy(false)
    }
  }
  const text = (k: keyof LimitInput, label: string, ph: string, help?: string) => (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Input placeholder={ph} value={String(v[k])} onChange={(e) => set({ [k]: e.target.value })} />
      {help && <FieldDescription>{help}</FieldDescription>}
    </Field>
  )
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !busy) onClose() }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{limit ? "Sửa giới hạn" : "Thêm giới hạn"}</DialogTitle>
          <DialogDescription>Ứng dụng tìm bảng kết quả có tên chứa "Phép thử", rồi so các ô theo điều kiện dưới đây.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field>
            <FieldLabel>Loại thiết bị</FieldLabel>
            <Input list="limit-types" value={v.loai || "Mọi loại"} onChange={(e) => set({ loai: e.target.value })} />
            <datalist id="limit-types">{types.map((t) => <option key={t} value={t} />)}</datalist>
          </Field>
          {text("phep_thu", "Phép thử", "Ví dụ: Tổn hao điện môi", "Một phần tên bảng trong biên bản")}
          {text("ap_dung", "Áp dụng cho", "Ví dụ: Cấp 0.2, Cuộn sơ cấp", "\"Cấp …\" so theo cấp của cuộn ở từng pha")}
          {text("dai_luong", "Cột", "Ví dụ: Sai số", "Để trống thì chọn cột theo đơn vị")}
          <Field>
            <FieldLabel>Cách so</FieldLabel>
            <NativeSelect value={v.phep_so} onChange={(e) => set({ phep_so: e.target.value })} className="w-full">
              {Object.entries(ops).map(([k, label]) => <NativeSelectOption key={k} value={k}>{label}</NativeSelectOption>)}
            </NativeSelect>
          </Field>
          {v.phep_so !== "bat_buoc" && text("gia_tri", v.phep_so === "bang_chu" ? "Chữ cần có" : "Giá trị",
            v.phep_so === "bang_chu" ? "Ví dụ: OK, Đúng" : "Ví dụ: 0,5", NEED_NUMBER.includes(v.phep_so) ? "Một con số" : undefined)}
          {NEED_NUMBER.includes(v.phep_so) && v.phep_so !== "thang_le" && text("don_vi", "Đơn vị", "Ví dụ: %, MΩ, Ω")}
          {text("nguon", "Nguồn", "Ví dụ: IEC 61869-2")}
        </div>
        <p className="text-sm">Điều kiện đạt: <span className="font-medium">{condition(v, ops)}</span></p>
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={onClose}>Hủy</Button>
          <Button disabled={busy} onClick={save}>Lưu</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
