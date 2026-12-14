import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { Bot, FileText, MessageCircle, RotateCcw, Send, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"
import { api, errorText, type ChatAnswer } from "./api"
import { openReport } from "./common"

type Msg = { from: "user" | "bot"; text: string; sources?: ChatAnswer["sources"]; error?: boolean; question?: string }

const WELCOME: Msg = { from: "bot", text: "Chào bạn. Tôi trả lời từ các biên bản đã xác nhận, mỗi câu trả lời kèm biên bản nguồn để bạn mở ra kiểm tra." }
const SUGGEST = ["Thiết bị nào có cảnh báo trong tháng 7?", "Biên bản nào kết luận Không đạt?", "Lịch sử thử nghiệm thiết bị 2101036"]

// Cuộc trò chuyện giữ ngoài khung chat: chuyển trang hay đóng khung chat không mất nội dung
let chat = { msgs: [WELCOME] as Msg[], busy: false }
const subs = new Set<() => void>()
const setChat = (p: Partial<typeof chat>) => { chat = { ...chat, ...p }; subs.forEach((f) => f()) }
const useChat = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => chat)
/** Xóa cuộc trò chuyện (đổi người đăng nhập thì người sau không thấy câu hỏi của người trước) */
export const resetChat = () => setChat({ msgs: [WELCOME], busy: false })

async function ask(q: string) {
  const question = q.trim()
  if (!question || chat.busy) return
  const history = [...chat.msgs.filter((m) => m !== WELCOME && !m.error), { from: "user" as const, text: question }]
  setChat({ msgs: [...chat.msgs, { from: "user", text: question }], busy: true })
  try {
    const res = await api.chat(history.slice(-12).map((m) => ({ role: m.from === "user" ? "user" : "assistant", text: m.text })))
    setChat({ msgs: [...chat.msgs, { from: "bot", text: res.text, sources: res.sources }] })
  } catch (e) {
    setChat({ msgs: [...chat.msgs, { from: "bot", text: errorText(e), error: true, question }] })
  } finally {
    setChat({ busy: false })
  }
}

/** Bong bóng chat ở góc phải dưới mọi trang */
export function ChatBubble() {
  const { msgs, busy } = useChat()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }) }, [msgs, busy, open])
  const asked = msgs.some((m) => m.from === "user")
  const send = (q: string) => { if (!busy && q.trim()) { setText(""); ask(q) } }

  return (
    <div className="fixed right-5 bottom-5 z-40 flex flex-col items-end gap-3">
      {open && (
        <Card className="flex h-[min(560px,calc(100svh-7rem))] w-[min(380px,calc(100vw-2.5rem))] flex-col gap-0 overflow-hidden py-0 shadow-xl">
          <div className="bg-primary text-primary-foreground flex items-center gap-2 px-4 py-3">
            <Bot className="size-5" />
            <div className="leading-tight">
              <div className="font-medium">Hỏi về biên bản</div>
              <div className="text-xs opacity-80">Chỉ dùng biên bản đã xác nhận</div>
            </div>
            <div className="ml-auto flex">
              {asked && (
                <Button size="icon-sm" variant="ghost" className="hover:bg-primary-foreground/15 text-inherit hover:text-inherit" disabled={busy}
                  onClick={() => setChat({ msgs: [WELCOME] })} aria-label="Bắt đầu cuộc trò chuyện mới" title="Bắt đầu cuộc trò chuyện mới"><RotateCcw /></Button>
              )}
              <Button size="icon-sm" variant="ghost" className="hover:bg-primary-foreground/15 text-inherit hover:text-inherit" onClick={() => setOpen(false)} aria-label="Đóng"><X /></Button>
            </div>
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-3">
            {msgs.map((m, i) => (
              <div key={i} className={`flex flex-col gap-1.5 ${m.from === "user" ? "items-end" : "items-start"}`}>
                <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm whitespace-pre-line ${m.from === "user" ? "bg-primary text-primary-foreground" : m.error ? "bg-red-100 text-red-800" : "bg-muted"}`}>{m.text}</div>
                {m.sources?.map((s) => (
                  <Button key={s.report_id} size="xs" variant="outline" onClick={() => openReport(s.report_id)}><FileText /> {s.so}</Button>
                ))}
                {m.error && m.question && i === msgs.length - 1 && (
                  <Button size="xs" variant="outline" disabled={busy} onClick={() => { setChat({ msgs: msgs.slice(0, -2) }); ask(m.question!) }}><RotateCcw /> Hỏi lại</Button>
                )}
              </div>
            ))}
            {busy && <div className="bg-muted text-muted-foreground inline-flex items-center gap-2 self-start rounded-2xl px-3 py-2 text-sm"><Spinner /> Đang tra cứu biên bản…</div>}
            <div ref={end} />
          </div>
          {!asked && (
            <div className="flex flex-wrap gap-1 border-t px-3 pt-2">
              {SUGGEST.map((s) => <Button key={s} size="xs" variant="secondary" onClick={() => send(s)}>{s}</Button>)}
            </div>
          )}
          <form className="p-3" onSubmit={(e) => { e.preventDefault(); send(text) }}>
            <InputGroup>
              <InputGroupInput placeholder="Ví dụ: thiết bị nào có cảnh báo trong tháng 7?" value={text} onChange={(e) => setText(e.target.value)} />
              <InputGroupAddon align="inline-end"><InputGroupButton type="submit" size="icon-xs" disabled={busy || !text.trim()} aria-label="Gửi"><Send /></InputGroupButton></InputGroupAddon>
            </InputGroup>
            <p className="text-muted-foreground mt-1.5 text-[11px]">AI có thể nhầm. Bấm biên bản nguồn để đối chiếu.</p>
          </form>
        </Card>
      )}
      <Button size="icon-lg" className="size-14 rounded-full shadow-lg" onClick={() => setOpen(!open)} aria-label={open ? "Đóng khung chat" : "Mở khung chat"}>
        {open ? <X className="size-6" /> : <MessageCircle className="size-6" />}
      </Button>
    </div>
  )
}
