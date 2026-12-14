import { useState, type FormEvent, type ReactNode } from "react"
import { FileCheck2, LogIn, LogOut } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { api, errorText } from "./api"
import { loadSession, signedIn, signOut, useSession } from "./session"

export const MIN_PASSWORD = 8

// Trang Đăng nhập (M0): đăng nhập; lần đầu chạy thì tạo tài khoản đầu tiên; mật khẩu tạm thì đổi mật khẩu
export function Login() {
  const s = useSession()
  let body: ReactNode
  if (s.error) body = <ServerDown message={s.error} />
  else if (!s.hasUsers) body = <FirstAccount />
  else if (s.user?.mat_khau_tam) body = <ChangeTemp name={s.user.ho_ten} />
  else body = <LoginForm />
  return (
    <div className="bg-muted/40 flex min-h-svh flex-col items-center justify-center gap-6 p-4">
      <div className="flex items-center gap-2.5">
        <div className="bg-primary text-primary-foreground flex size-10 items-center justify-center rounded-lg"><FileCheck2 className="size-5" /></div>
        <div className="leading-tight"><div className="text-lg font-semibold">Sổ biên bản thử nghiệm</div><div className="text-muted-foreground text-xs">Thiết bị điện</div></div>
      </div>
      {body}
    </div>
  )
}

function ServerDown({ message }: { message: string }) {
  const [busy, setBusy] = useState(false)
  return (
    <Card className="w-full max-w-sm">
      <CardHeader><CardTitle>Chưa mở được ứng dụng</CardTitle></CardHeader>
      <CardContent>
        <FieldGroup>
          <Alert variant="destructive"><AlertDescription>{message}</AlertDescription></Alert>
          <Button disabled={busy} onClick={async () => { setBusy(true); await loadSession(); setBusy(false) }}>{busy && <Spinner />} Thử lại</Button>
        </FieldGroup>
      </CardContent>
    </Card>
  )
}

function LoginForm() {
  const [user, setUser] = useState("")
  const [pass, setPass] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError("")
    try {
      signedIn((await api.login(user, pass)).user)
    } catch (err) {
      setError(errorText(err)); setPass("")
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card className="w-full max-w-sm">
      <CardHeader><CardTitle>Đăng nhập</CardTitle><CardDescription>Dùng tài khoản được cấp trong đơn vị.</CardDescription></CardHeader>
      <CardContent>
        <form onSubmit={submit}>
          <FieldGroup>
            {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
            <Field><FieldLabel htmlFor="user">Tên đăng nhập</FieldLabel><Input id="user" autoComplete="username" autoFocus value={user} onChange={(e) => setUser(e.target.value)} required /></Field>
            <Field><FieldLabel htmlFor="pass">Mật khẩu</FieldLabel><Input id="pass" type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} required /></Field>
            <Button type="submit" disabled={busy}>{busy ? <Spinner /> : <LogIn />} Đăng nhập</Button>
            <FieldDescription className="text-center">Quên mật khẩu? Nhờ một đồng nghiệp đang dùng ứng dụng đặt lại mật khẩu tạm ở trang Tài khoản.</FieldDescription>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}

/** Nhập mật khẩu hai lần; kiểm tra độ dài và hai lần giống nhau trước khi gửi */
function PasswordPair({ onSubmit, button, label = "Mật khẩu mới", before }: {
  onSubmit: (password: string) => Promise<void>; button: string; label?: string; before?: ReactNode
}) {
  const [p1, setP1] = useState("")
  const [p2, setP2] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (p1.length < MIN_PASSWORD) return setError(`Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự.`)
    if (p1 !== p2) return setError("Hai lần nhập mật khẩu không giống nhau.")
    setBusy(true); setError("")
    try {
      await onSubmit(p1)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }
  const pwError = error.startsWith("Mật khẩu") || error.startsWith("Hai lần")
  return (
    <form onSubmit={submit}>
      <FieldGroup>
        {before}
        <Field data-invalid={pwError || undefined}>
          <FieldLabel htmlFor="p1">{label}</FieldLabel>
          <Input id="p1" type="password" autoComplete="new-password" value={p1} onChange={(e) => { setP1(e.target.value); setError("") }} aria-invalid={pwError} required />
          <FieldDescription>Ít nhất {MIN_PASSWORD} ký tự.</FieldDescription>
        </Field>
        <Field data-invalid={pwError || undefined}>
          <FieldLabel htmlFor="p2">Nhập lại {label.toLowerCase()}</FieldLabel>
          <Input id="p2" type="password" autoComplete="new-password" value={p2} onChange={(e) => { setP2(e.target.value); setError("") }} aria-invalid={pwError} required />
        </Field>
        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        <Button type="submit" disabled={busy}>{busy && <Spinner />} {button}</Button>
      </FieldGroup>
    </form>
  )
}

function FirstAccount() {
  const [name, setName] = useState("")
  const [user, setUser] = useState("")
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Tạo tài khoản đầu tiên</CardTitle>
        <CardDescription>Ứng dụng chưa có tài khoản nào. Tài khoản này dùng để đăng nhập và thêm tài khoản cho đồng nghiệp.</CardDescription>
      </CardHeader>
      <CardContent>
        <PasswordPair label="Mật khẩu" button="Tạo tài khoản và vào ứng dụng"
          onSubmit={async (p) => {
            if (!name.trim() || !user.trim()) throw new Error("Cần nhập họ tên và tên đăng nhập.")
            signedIn((await api.setup(name, user, p)).user)
          }}
          before={<>
            <Field><FieldLabel htmlFor="name">Họ tên</FieldLabel><Input id="name" autoFocus value={name} onChange={(e) => setName(e.target.value)} required /></Field>
            <Field><FieldLabel htmlFor="u">Tên đăng nhập</FieldLabel><Input id="u" autoComplete="username" value={user} onChange={(e) => setUser(e.target.value)} required />
              <FieldDescription>Không phân biệt chữ hoa, chữ thường.</FieldDescription></Field>
          </>} />
      </CardContent>
    </Card>
  )
}

function ChangeTemp({ name }: { name: string }) {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Đổi mật khẩu</CardTitle>
        <CardDescription>Chào {name}. Bạn đang dùng mật khẩu tạm do đồng nghiệp đặt; hãy đặt mật khẩu của riêng bạn trước khi vào ứng dụng.</CardDescription>
      </CardHeader>
      <CardContent>
        <PasswordPair button="Đổi mật khẩu và vào ứng dụng" onSubmit={async (p) => signedIn((await api.changePassword(p)).user)} />
        <Button variant="ghost" className="mt-2 w-full" onClick={signOut}><LogOut /> Đăng xuất</Button>
      </CardContent>
    </Card>
  )
}
