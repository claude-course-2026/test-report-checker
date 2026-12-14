import { useState, type FormEvent } from "react"
import { KeyRound, Lock, LockOpen, UserPlus, Users } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { vnDateTime } from "./common"
import { ME_ID, mockAccounts, type Account } from "./mock"

const MIN = 8

export function Accounts() {
  const [list, setList] = useState<Account[]>(mockAccounts)
  const [adding, setAdding] = useState(false)
  const [reset, setReset] = useState<Account | null>(null)
  const [locking, setLocking] = useState<Account | null>(null)
  const open = list.filter((a) => !a.khoa).length

  const setLock = (a: Account, khoa: boolean) => {
    setList((l) => l.map((x) => (x.id === a.id ? { ...x, khoa } : x)))
    toast.success(khoa ? `Đã khóa tài khoản ${a.ho_ten}. Người này không đăng nhập được nữa.` : `Đã mở khóa tài khoản ${a.ho_ten}.`)
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h2 className="text-lg font-semibold">Tài khoản</h2>
          <p className="text-muted-foreground text-sm">{list.length} tài khoản, {open} đang mở. Ai đăng nhập cũng thêm, đặt lại mật khẩu, khóa và mở khóa được.</p>
        </div>
        <Button className="ml-auto" onClick={() => setAdding(true)}><UserPlus /> Thêm tài khoản</Button>
      </div>

      <Card className="py-0">
        <CardContent className="px-0">
          <Table>
            <TableHeader><TableRow>
              <TableHead className="pl-4">Họ tên</TableHead><TableHead>Tên đăng nhập</TableHead><TableHead>Trạng thái</TableHead>
              <TableHead>Đăng nhập gần nhất</TableHead><TableHead className="pr-4 text-right">Thao tác</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {list.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="pl-4 font-medium">{a.ho_ten}{a.id === ME_ID && <span className="text-muted-foreground font-normal"> (bạn)</span>}</TableCell>
                  <TableCell>{a.ten_dang_nhap}</TableCell>
                  <TableCell className="space-x-1">
                    {a.khoa ? <Badge className="bg-red-100 text-red-800">Đã khóa</Badge> : <Badge className="bg-green-100 text-green-800">Đang mở</Badge>}
                    {a.mat_khau_tam && !a.khoa && <Badge className="bg-amber-100 text-amber-900">Mật khẩu tạm</Badge>}
                  </TableCell>
                  <TableCell>{a.dang_nhap_gan_nhat ? vnDateTime(a.dang_nhap_gan_nhat) : <span className="text-muted-foreground">Chưa đăng nhập</span>}</TableCell>
                  <TableCell className="pr-4 text-right">
                    <div className="flex justify-end gap-1">
                      {a.id !== ME_ID && !a.khoa && <Button size="sm" variant="ghost" onClick={() => setReset(a)}><KeyRound /> Đặt lại mật khẩu</Button>}
                      {a.id !== ME_ID && (a.khoa
                        ? <Button size="sm" variant="ghost" onClick={() => setLock(a, false)}><LockOpen /> Mở khóa</Button>
                        : <Button size="sm" variant="ghost" onClick={() => setLocking(a)}><Lock /> Khóa</Button>)}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <p className="text-muted-foreground flex items-center gap-2 text-xs"><Users className="size-4" /> Tài khoản không xóa được, chỉ khóa, để tên người làm vẫn hiện đúng trong lịch sử biên bản. Đổi mật khẩu của chính bạn ở trình đơn tên bạn, góc dưới bên trái.</p>

      <AddDialog open={adding} onOpenChange={setAdding} taken={list.map((a) => a.ten_dang_nhap)}
        onAdd={(ho_ten, ten) => {
          setList((l) => [...l, { id: Math.max(...l.map((x) => x.id)) + 1, ho_ten, ten_dang_nhap: ten, khoa: false, mat_khau_tam: true, dang_nhap_gan_nhat: null, tao_luc: new Date().toISOString() }])
          toast.success(`Đã thêm ${ho_ten}. Báo người đó tên đăng nhập "${ten}" và mật khẩu tạm; lần đầu đăng nhập sẽ phải đổi mật khẩu.`)
        }} />
      <ResetDialog account={reset} onClose={() => setReset(null)}
        onDone={(a) => {
          setList((l) => l.map((x) => (x.id === a.id ? { ...x, mat_khau_tam: true } : x)))
          toast.success(`Đã đặt mật khẩu tạm cho ${a.ho_ten}. Lần đăng nhập tới, người này phải đổi mật khẩu.`)
        }} />
      <AlertDialog open={!!locking} onOpenChange={(o) => !o && setLocking(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Khóa tài khoản {locking?.ho_ten}?</AlertDialogTitle>
            <AlertDialogDescription>
              Người này sẽ không đăng nhập được nữa; nếu đang mở ứng dụng thì bị đưa về trang Đăng nhập ở lần bấm tiếp theo.
              Tên vẫn hiện trong lịch sử các biên bản. Mở khóa lại được bất cứ lúc nào.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Thôi</AlertDialogCancel>
            <AlertDialogAction onClick={() => locking && setLock(locking, true)}>Khóa tài khoản</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function TempPassword({ value, onChange, error }: { value: string; onChange: (v: string) => void; error: string }) {
  return (
    <Field data-invalid={!!error || undefined}>
      <FieldLabel htmlFor="tmp">Mật khẩu tạm</FieldLabel>
      <Input id="tmp" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} autoComplete="off" />
      <FieldDescription>Ít nhất {MIN} ký tự. Báo trực tiếp cho người dùng; họ sẽ phải đổi ngay ở lần đăng nhập đầu.</FieldDescription>
    </Field>
  )
}

function AddDialog({ open, onOpenChange, taken, onAdd }: { open: boolean; onOpenChange: (o: boolean) => void; taken: string[]; onAdd: (ho_ten: string, ten: string) => void }) {
  const [name, setName] = useState("")
  const [user, setUser] = useState("")
  const [pass, setPass] = useState("")
  const [error, setError] = useState("")
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const ten = user.trim().toLowerCase()
    if (!name.trim() || !ten) return setError("Cần nhập họ tên và tên đăng nhập.")
    if (taken.includes(ten)) return setError(`Tên đăng nhập "${ten}" đã có người dùng.`)
    if (pass.length < MIN) return setError(`Mật khẩu cần ít nhất ${MIN} ký tự.`)
    onAdd(name.trim(), ten); setName(""); setUser(""); setPass(""); setError(""); onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submit}>
          <DialogHeader><DialogTitle>Thêm tài khoản</DialogTitle><DialogDescription>Người mới đăng nhập bằng mật khẩu tạm rồi tự đặt mật khẩu riêng.</DialogDescription></DialogHeader>
          <FieldGroup className="py-4">
            <Field><FieldLabel htmlFor="hn">Họ tên</FieldLabel><Input id="hn" value={name} onChange={(e) => { setName(e.target.value); setError("") }} /></Field>
            <Field><FieldLabel htmlFor="tdn">Tên đăng nhập</FieldLabel><Input id="tdn" value={user} onChange={(e) => { setUser(e.target.value); setError("") }} autoComplete="off" />
              <FieldDescription>Không phân biệt chữ hoa, chữ thường.</FieldDescription></Field>
            <TempPassword value={pass} onChange={(v) => { setPass(v); setError("") }} error={error.startsWith("Mật khẩu") ? error : ""} />
            {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          </FieldGroup>
          <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Thôi</Button><Button type="submit"><UserPlus /> Thêm tài khoản</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ResetDialog({ account, onClose, onDone }: { account: Account | null; onClose: () => void; onDone: (a: Account) => void }) {
  const [pass, setPass] = useState("")
  const [error, setError] = useState("")
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (pass.length < MIN) return setError(`Mật khẩu cần ít nhất ${MIN} ký tự.`)
    if (account) onDone(account)
    setPass(""); setError(""); onClose()
  }
  return (
    <Dialog open={!!account} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={submit}>
          <DialogHeader><DialogTitle>Đặt lại mật khẩu cho {account?.ho_ten}</DialogTitle>
            <DialogDescription>Dùng khi người này quên mật khẩu. Mật khẩu cũ hết dùng được ngay.</DialogDescription></DialogHeader>
          <FieldGroup className="py-4">
            <TempPassword value={pass} onChange={(v) => { setPass(v); setError("") }} error={error.startsWith("Mật khẩu") ? error : ""} />
            {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          </FieldGroup>
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Thôi</Button><Button type="submit"><KeyRound /> Đặt mật khẩu tạm</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
