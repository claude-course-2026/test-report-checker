import { useCallback, useEffect, useState, type FormEvent } from "react"
import { KeyRound, Lock, LockOpen, RefreshCw, UserPlus, Users } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { vnDateTime } from "./common"
import { api, errorText, type Account } from "./api"
import { MIN_PASSWORD as MIN } from "./Login"
import { useSession } from "./session"

// Trang Tài khoản (M4): ai đăng nhập cũng thêm, đặt lại mật khẩu tạm, khóa và mở khóa được
export function Accounts() {
  const ME_ID = useSession().user?.id
  const [list, setList] = useState<Account[] | null>(null)
  const [loadError, setLoadError] = useState("")
  const [adding, setAdding] = useState(false)
  const [reset, setReset] = useState<Account | null>(null)
  const [locking, setLocking] = useState<Account | null>(null)

  const load = useCallback(async () => {
    setLoadError("")
    try { setList(await api.accounts()) } catch (e) { setLoadError(errorText(e)) }
  }, [])
  useEffect(() => { load() }, [load])

  const replace = (a: Account) => setList((l) => (l ?? []).map((x) => (x.id === a.id ? a : x)))
  const setLock = async (a: Account, khoa: boolean) => {
    try {
      replace(await api.lockAccount(a.id, khoa))
      toast.success(khoa ? `Đã khóa tài khoản ${a.ho_ten}. Người này không đăng nhập được nữa.` : `Đã mở khóa tài khoản ${a.ho_ten}.`)
    } catch (e) {
      toast.error(errorText(e))
    }
  }

  if (loadError) return (
    <Alert variant="destructive"><AlertDescription className="flex flex-wrap items-center gap-3">{loadError}
      <Button size="sm" variant="outline" onClick={load}><RefreshCw /> Thử lại</Button></AlertDescription></Alert>
  )
  if (!list) return <div className="space-y-3"><Skeleton className="h-10 w-64" /><Skeleton className="h-48 w-full" /></div>
  const open = list.filter((a) => !a.khoa).length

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

      <AddDialog open={adding} onOpenChange={setAdding}
        onAdd={(a) => {
          setList((l) => [...(l ?? []), a])
          toast.success(`Đã thêm ${a.ho_ten}. Báo người đó tên đăng nhập "${a.ten_dang_nhap}" và mật khẩu tạm; lần đầu đăng nhập sẽ phải đổi mật khẩu.`)
        }} />
      <ResetDialog account={reset} onClose={() => setReset(null)}
        onDone={(a) => {
          replace(a)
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

function AddDialog({ open, onOpenChange, onAdd }: { open: boolean; onOpenChange: (o: boolean) => void; onAdd: (a: Account) => void }) {
  const [name, setName] = useState("")
  const [user, setUser] = useState("")
  const [pass, setPass] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !user.trim()) return setError("Cần nhập họ tên và tên đăng nhập.")
    if (pass.length < MIN) return setError(`Mật khẩu cần ít nhất ${MIN} ký tự.`)
    setBusy(true)
    try {
      onAdd(await api.addAccount(name, user, pass))
      setName(""); setUser(""); setPass(""); setError(""); onOpenChange(false)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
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
          <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Thôi</Button><Button type="submit" disabled={busy}>{busy ? <Spinner /> : <UserPlus />} Thêm tài khoản</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ResetDialog({ account, onClose, onDone }: { account: Account | null; onClose: () => void; onDone: (a: Account) => void }) {
  const [pass, setPass] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (pass.length < MIN) return setError(`Mật khẩu cần ít nhất ${MIN} ký tự.`)
    if (!account) return
    setBusy(true)
    try {
      onDone(await api.resetAccount(account.id, pass))
      setPass(""); setError(""); onClose()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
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
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Thôi</Button><Button type="submit" disabled={busy}>{busy ? <Spinner /> : <KeyRound />} Đặt mật khẩu tạm</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
