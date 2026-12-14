import { useState, type FormEvent } from "react"
import { FileCheck2, LogIn } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { go } from "@/shell/types"

// Giao diện mẫu: mật khẩu đúng là "matkhau123"; "binh" dùng mật khẩu tạm "tam12345" thì phải đổi mật khẩu
type Mode = "login" | "first" | "change"
const MIN = 8
// Đăng nhập xong thì vào trang chính (giao diện mẫu chỉ có các trang của phần đăng nhập)
const HOME = import.meta.env.MODE === "mockup" ? "names" : "reports"

export function Login() {
  const [mode, setMode] = useState<Mode>("login")
  return (
    <div className="bg-muted/40 flex min-h-svh flex-col items-center justify-center gap-6 p-4">
      <div className="flex items-center gap-2.5">
        <div className="bg-primary text-primary-foreground flex size-10 items-center justify-center rounded-lg"><FileCheck2 className="size-5" /></div>
        <div className="leading-tight"><div className="text-lg font-semibold">Sổ biên bản thử nghiệm</div><div className="text-muted-foreground text-xs">Thiết bị điện</div></div>
      </div>
      {mode === "login" && <LoginForm onTemp={() => setMode("change")} />}
      {mode === "first" && <FirstAccount />}
      {mode === "change" && <ChangeTemp />}
      <div className="text-muted-foreground flex flex-wrap items-center justify-center gap-1 rounded-lg border border-dashed px-3 py-1.5 text-xs">
        <span>Minh họa các trường hợp:</span>
        <Button size="sm" variant={mode === "login" ? "secondary" : "ghost"} onClick={() => setMode("login")}>Đăng nhập</Button>
        <Button size="sm" variant={mode === "first" ? "secondary" : "ghost"} onClick={() => setMode("first")}>Lần đầu chạy</Button>
        <Button size="sm" variant={mode === "change" ? "secondary" : "ghost"} onClick={() => setMode("change")}>Đăng nhập bằng mật khẩu tạm</Button>
      </div>
    </div>
  )
}

function LoginForm({ onTemp }: { onTemp: () => void }) {
  const [user, setUser] = useState("")
  const [pass, setPass] = useState("")
  const [wrong, setWrong] = useState(0)
  const locked = wrong >= 5
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (locked) return
    if (user.trim().toLowerCase() === "binh" && pass === "tam12345") return onTemp()
    if (pass === "matkhau123") return go(HOME)
    setWrong((n) => n + 1)
  }
  return (
    <Card className="w-full max-w-sm">
      <CardHeader><CardTitle>Đăng nhập</CardTitle><CardDescription>Dùng tài khoản được cấp trong đơn vị.</CardDescription></CardHeader>
      <CardContent>
        <form onSubmit={submit}>
          <FieldGroup>
            {wrong > 0 && (
              <Alert variant="destructive"><AlertDescription>
                {locked ? "Tạm khóa 5 phút vì nhập sai nhiều lần. Thử lại sau 5 phút hoặc nhờ đồng nghiệp đặt lại mật khẩu." : "Sai tên đăng nhập hoặc mật khẩu."}
              </AlertDescription></Alert>
            )}
            <Field><FieldLabel htmlFor="user">Tên đăng nhập</FieldLabel><Input id="user" autoComplete="username" value={user} onChange={(e) => setUser(e.target.value)} required /></Field>
            <Field><FieldLabel htmlFor="pass">Mật khẩu</FieldLabel><Input id="pass" type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} required /></Field>
            <Button type="submit" disabled={locked}><LogIn /> Đăng nhập</Button>
            <FieldDescription className="text-center">Quên mật khẩu? Nhờ một đồng nghiệp đang dùng ứng dụng đặt lại mật khẩu tạm ở trang Tài khoản.</FieldDescription>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}

function PasswordPair({ onDone, button, label = "Mật khẩu mới" }: { onDone: () => void; button: string; label?: string }) {
  const [p1, setP1] = useState("")
  const [p2, setP2] = useState("")
  const [error, setError] = useState("")
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (p1.length < MIN) return setError(`Mật khẩu cần ít nhất ${MIN} ký tự.`)
    if (p1 !== p2) return setError("Hai lần nhập mật khẩu không giống nhau.")
    onDone()
  }
  return (
    <form onSubmit={submit}>
      <FieldGroup>
        <Field data-invalid={!!error || undefined}>
          <FieldLabel htmlFor="p1">{label}</FieldLabel>
          <Input id="p1" type="password" autoComplete="new-password" value={p1} onChange={(e) => { setP1(e.target.value); setError("") }} aria-invalid={!!error} required />
          <FieldDescription>Ít nhất {MIN} ký tự.</FieldDescription>
        </Field>
        <Field data-invalid={!!error || undefined}>
          <FieldLabel htmlFor="p2">Nhập lại {label.toLowerCase()}</FieldLabel>
          <Input id="p2" type="password" autoComplete="new-password" value={p2} onChange={(e) => { setP2(e.target.value); setError("") }} aria-invalid={!!error} required />
        </Field>
        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        <Button type="submit">{button}</Button>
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
        <FieldGroup>
          <Field><FieldLabel htmlFor="name">Họ tên</FieldLabel><Input id="name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field><FieldLabel htmlFor="u">Tên đăng nhập</FieldLabel><Input id="u" value={user} onChange={(e) => setUser(e.target.value)} /></Field>
          <PasswordPair label="Mật khẩu" button="Tạo tài khoản và vào ứng dụng" onDone={() => go(HOME)} />
        </FieldGroup>
      </CardContent>
    </Card>
  )
}

function ChangeTemp() {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Đổi mật khẩu</CardTitle>
        <CardDescription>Chào Trần Thị Bình. Bạn đang dùng mật khẩu tạm do đồng nghiệp đặt; hãy đặt mật khẩu của riêng bạn trước khi vào ứng dụng.</CardDescription>
      </CardHeader>
      <CardContent><PasswordPair button="Đổi mật khẩu và vào ứng dụng" onDone={() => go(HOME)} /></CardContent>
    </Card>
  )
}
