import { useState } from "react"
import { toast } from "sonner"
import { Cpu, EllipsisVertical, Pencil, Plus, Search } from "lucide-react"
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { go } from "@/shell/types"
import { PageTitle } from "./actions"
import { ConclusionBadge, LevelBadge, setState, useStore } from "./common"
import { devices, LOAI_TB, type Device, type Limit } from "./mock"

const openDevice = (d: Device) => { setState({ deviceId: d.id }); go("device") }

export function Devices() {
  const [tab, setTab] = useState("list")
  return (
    <Tabs value={tab} onValueChange={setTab} className="gap-4">
      <PageTitle title="Thiết bị" sub="Thiết bị tự thêm vào danh mục khi biên bản được xác nhận">
        {tab === "limits" && <LimitEditButton />}
      </PageTitle>
      <TabsList>
        <TabsTrigger value="list">Danh mục</TabsTrigger>
        <TabsTrigger value="limits">Giới hạn kiểm tra</TabsTrigger>
      </TabsList>
      <TabsContent value="list" className="flex flex-col gap-4"><Catalog /></TabsContent>
      <TabsContent value="limits"><Limits /></TabsContent>
    </Tabs>
  )
}

function Catalog() {
  const [q, setQ] = useState("")
  const [loai, setLoai] = useState("")
  const [viTri, setViTri] = useState("")
  const rows = devices.filter((d) => (!q || d.serial.toLowerCase().includes(q.toLowerCase())) && (!loai || d.loai === loai) && (!viTri || d.viTri === viTri))
  const places = [...new Set(devices.map((d) => d.viTri))]
  const filters = (
    <div className="flex flex-wrap gap-2">
      <InputGroup className="w-64"><InputGroupAddon><Search /></InputGroupAddon><InputGroupInput placeholder="Tìm số chế tạo" value={q} onChange={(e) => setQ(e.target.value)} /></InputGroup>
      <NativeSelect value={loai} onChange={(e) => setLoai(e.target.value)}>
        <NativeSelectOption value="">Mọi loại thiết bị</NativeSelectOption>
        {LOAI_TB.map((l) => <NativeSelectOption key={l} value={l}>{l}</NativeSelectOption>)}
      </NativeSelect>
      <NativeSelect value={viTri} onChange={(e) => setViTri(e.target.value)}>
        <NativeSelectOption value="">Mọi vị trí</NativeSelectOption>
        {places.map((l) => <NativeSelectOption key={l} value={l}>{l}</NativeSelectOption>)}
      </NativeSelect>
    </div>
  )
  if (!rows.length) return <>{filters}<Empty className="border"><EmptyHeader><EmptyMedia variant="icon"><Cpu /></EmptyMedia><EmptyTitle>Không có thiết bị nào khớp bộ lọc</EmptyTitle></EmptyHeader></Empty></>

  return (
    <>
      {filters}
      <div className="bg-card rounded-lg border">
        <Table className="table-fixed">
          <TableHeader><TableRow>
            <TableHead className="w-[26%]">Thiết bị</TableHead><TableHead>Pha</TableHead><TableHead>Vị trí</TableHead><TableHead>Năm SX</TableHead>
            <TableHead className="w-[20%]">Lần thử</TableHead><TableHead className="w-[18%]">Lần gần nhất</TableHead><TableHead className="w-12" />
          </TableRow></TableHeader>
          <TableBody>
            {rows.map((d) => (
              <TableRow key={d.id} className="cursor-pointer" onClick={() => openDevice(d)}>
                <TableCell><div className="truncate font-medium">{d.hang} {d.serial}</div><div className="text-muted-foreground truncate text-xs">{d.loai}</div></TableCell>
                <TableCell>{d.pha}</TableCell><TableCell>{d.viTri}</TableCell><TableCell>{d.nam}</TableCell>
                <TableCell>{d.tests.length} lần<div className="text-muted-foreground text-xs">gần nhất {d.tests[0].date}</div></TableCell>
                <TableCell><Latest d={d} /></TableCell>
                <TableCell><DeviceMenu d={d} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="h-16" />
    </>
  )
}

function Latest({ d }: { d: Device }) {
  const t = d.tests[0]
  return <span className="inline-flex flex-wrap gap-1"><ConclusionBadge k={t.ketLuan} />{t.warnings > 0 && <LevelBadge l={t.level ?? "loi"} n={t.warnings} />}</span>
}

export function DeviceMenu({ d }: { d: Device }) {
  const [edit, setEdit] = useState(false)
  const [blocked, setBlocked] = useState(false)
  return (
    <div onClick={(e) => e.stopPropagation()}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label="Thao tác khác"><EllipsisVertical /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setEdit(true)}>Sửa thông tin</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => setBlocked(true)}>Xóa</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DeviceEditDialog d={d} open={edit} onOpenChange={setEdit} />
      <AlertDialog open={blocked} onOpenChange={setBlocked}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Không xóa được thiết bị {d.serial}</AlertDialogTitle>
            <AlertDialogDescription>Thiết bị còn {d.tests.length} biên bản gắn vào. Hãy xóa hoặc ẩn các biên bản đó trước.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter><AlertDialogAction>Đã hiểu</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export function DeviceEditDialog({ d, open, onOpenChange }: { d: Device; open: boolean; onOpenChange: (v: boolean) => void }) {
  const fields: [string, string][] = [["Hãng", d.hang], ["Số chế tạo", d.serial], ["Kiểu", d.kieu], ["Pha", d.pha], ["Vị trí", d.viTri], ["Năm sản xuất", d.nam], ["Điện áp định mức", d.dienAp]]
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Sửa thông tin thiết bị</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          {fields.map(([l, v]) => <Field key={l}><FieldLabel>{l}</FieldLabel><Input defaultValue={v} /></Field>)}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Hủy</Button>
          <Button onClick={() => { onOpenChange(false); toast.success("Đã lưu thông tin thiết bị") }}>Lưu</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ---------- Giới hạn kiểm tra ----------
function Limits() {
  const { limits } = useStore()
  const toggle = (l: Limit) => setState({ limits: limits.map((x) => (x.id === l.id ? { ...x, on: !x.on } : x)) })
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-sm">Ứng dụng so kết quả đo với bảng này trước. Loại thiết bị chưa có trong bảng thì dùng giới hạn ghi trong biên bản.</p>
      <div className="bg-card rounded-lg border">
        <Table className="table-fixed">
          <TableHeader><TableRow>
            <TableHead className="w-[17%]">Loại thiết bị</TableHead><TableHead className="w-[20%]">Phép thử</TableHead><TableHead className="w-[17%]">Áp dụng cho</TableHead>
            <TableHead className="w-[17%]">Điều kiện đạt</TableHead><TableHead>Nguồn</TableHead><TableHead className="w-14">Bật</TableHead><TableHead className="w-12" />
          </TableRow></TableHeader>
          <TableBody>
            {limits.map((l) => (
              <TableRow key={l.id}>
                <TableCell className="whitespace-normal">{l.loai}</TableCell>
                <TableCell className="whitespace-normal">{l.phepThu}</TableCell>
                <TableCell className="whitespace-normal">{l.apDung}</TableCell>
                <TableCell className="font-medium whitespace-normal">{l.dieuKien}</TableCell>
                <TableCell className="whitespace-normal">{l.tam ? <Badge className="bg-amber-100 text-amber-900">Cần xác nhận</Badge> : <span className="text-sm">{l.nguon}</span>}</TableCell>
                <TableCell><Switch checked={l.on} onCheckedChange={() => toggle(l)} aria-label="Bật giới hạn" /></TableCell>
                <TableCell><LimitEditButton limit={l} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function LimitEditButton({ limit }: { limit?: Limit }) {
  const { limits } = useStore()
  const [open, setOpen] = useState(false)
  const [v, setV] = useState<Limit>(limit ?? { id: "", loai: "Máy biến dòng điện", phepThu: "", apDung: "", dieuKien: "", nguon: "", on: true })
  const save = () => {
    setState({ limits: limit ? limits.map((x) => (x.id === limit.id ? { ...v, tam: false } : x)) : [...limits, { ...v, id: `l${Date.now()}` }] })
    setOpen(false); toast.success("Đã lưu giới hạn", { description: "Cảnh báo của các biên bản chưa xác nhận được tính lại." })
  }
  const f = (k: keyof Limit, label: string, ph = "") => (
    <Field><FieldLabel>{label}</FieldLabel><Input placeholder={ph} value={String(v[k])} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>
  )
  return (
    <>
      {limit
        ? <Button size="icon-sm" variant="ghost" aria-label="Sửa giới hạn" onClick={() => { setV(limit); setOpen(true) }}><Pencil /></Button>
        : <Button onClick={() => setOpen(true)}><Plus /> Thêm giới hạn</Button>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{limit ? "Sửa giới hạn" : "Thêm giới hạn"}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <Field><FieldLabel>Loại thiết bị</FieldLabel>
              <NativeSelect value={v.loai} onChange={(e) => setV({ ...v, loai: e.target.value })} className="w-full">
                {["Mọi loại", ...LOAI_TB].map((l) => <NativeSelectOption key={l} value={l}>{l}</NativeSelectOption>)}
              </NativeSelect></Field>
            {f("phepThu", "Phép thử", "Ví dụ: Tổn hao điện môi tgδ")}
            {f("apDung", "Áp dụng cho", "Ví dụ: Cấp 0.2")}
            {f("dieuKien", "Điều kiện đạt", "Ví dụ: ≤ 0,5 %")}
            {f("nguon", "Nguồn", "Ví dụ: IEC 61869-2")}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
            <Button onClick={save}>Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
