import { useState, type FormEvent } from "react"
import { ChevronsUpDown, KeyRound, LogOut, Users } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { go } from "@/shell/types"
import { ME_ID, mockAccounts } from "./mock"

const initials = (name: string) => name.split(" ").filter(Boolean).slice(-2).map((w) => w[0]).join("").toUpperCase()

// Trình đơn tên người dùng ở chân menu trái: Tài khoản, Đổi mật khẩu, Đăng xuất
export function UserMenu() {
  const me = mockAccounts.find((a) => a.id === ME_ID)!
  const [changing, setChanging] = useState(false)
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-auto w-full justify-start gap-2 px-2 py-1.5">
            <Avatar className="size-8"><AvatarFallback className="bg-primary text-primary-foreground text-xs">{initials(me.ho_ten)}</AvatarFallback></Avatar>
            <div className="min-w-0 text-left leading-tight"><div className="truncate text-sm font-medium">{me.ho_ten}</div><div className="text-muted-foreground truncate text-xs">{me.ten_dang_nhap}</div></div>
            <ChevronsUpDown className="ml-auto size-4 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-56">
          <DropdownMenuLabel>{me.ho_ten}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => go("accounts")}><Users /> Tài khoản</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setChanging(true)}><KeyRound /> Đổi mật khẩu</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => go("login")}><LogOut /> Đăng xuất</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ChangePassword open={changing} onOpenChange={setChanging} />
    </>
  )
}

function ChangePassword({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [old, setOld] = useState("")
  const [p1, setP1] = useState("")
  const [p2, setP2] = useState("")
  const [error, setError] = useState("")
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (old !== "matkhau123") return setError("Mật khẩu hiện tại không đúng.")
    if (p1.length < 8) return setError("Mật khẩu cần ít nhất 8 ký tự.")
    if (p1 !== p2) return setError("Hai lần nhập mật khẩu mới không giống nhau.")
    setOld(""); setP1(""); setP2(""); setError(""); onOpenChange(false)
    toast.success("Đã đổi mật khẩu.")
  }
  const clear = () => setError("")
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submit}>
          <DialogHeader><DialogTitle>Đổi mật khẩu</DialogTitle><DialogDescription>Minh họa: mật khẩu hiện tại là "matkhau123".</DialogDescription></DialogHeader>
          <FieldGroup className="py-4">
            <Field><FieldLabel htmlFor="old">Mật khẩu hiện tại</FieldLabel><Input id="old" type="password" autoComplete="current-password" value={old} onChange={(e) => { setOld(e.target.value); clear() }} /></Field>
            <Field><FieldLabel htmlFor="n1">Mật khẩu mới</FieldLabel><Input id="n1" type="password" autoComplete="new-password" value={p1} onChange={(e) => { setP1(e.target.value); clear() }} /><FieldDescription>Ít nhất 8 ký tự.</FieldDescription></Field>
            <Field><FieldLabel htmlFor="n2">Nhập lại mật khẩu mới</FieldLabel><Input id="n2" type="password" autoComplete="new-password" value={p2} onChange={(e) => { setP2(e.target.value); clear() }} /></Field>
            {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          </FieldGroup>
          <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Thôi</Button><Button type="submit">Đổi mật khẩu</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
