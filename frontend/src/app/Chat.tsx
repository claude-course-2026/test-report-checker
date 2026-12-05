import { useEffect, useRef, useState } from "react"
import { Bot, FileText, MessageCircle, Send, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { go } from "@/shell/types"
import { setState } from "./common"
import { initialChat, type ChatMsg } from "./mock"

const SUGGEST = ["Biên bản nào kết luận Không đạt?", "Lịch sử thử nghiệm thiết bị 2101036", "Thử báo lỗi mất kết nối AI"]

/** Bong bóng chat ở góc phải dưới mọi trang (giai đoạn 4). Câu trả lời ở bản mẫu là minh họa. */
export function ChatBubble() {
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<ChatMsg[]>(initialChat)
  const [text, setText] = useState("")
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => end.current?.scrollIntoView({ block: "end" }), [msgs, open])

  const ask = (q: string) => {
    if (!q.trim()) return
    const reply: ChatMsg = /lỗi/i.test(q)
      ? { from: "bot", error: true, text: "Chưa trả lời được vì không kết nối được dịch vụ AI. Các trang khác vẫn dùng bình thường, bạn hỏi lại sau ít phút." }
      : /không đạt/i.test(q)
        ? { from: "bot", text: "Có 1 biên bản đã xác nhận kết luận Không đạt: máy biến áp lực T1 (số chế tạo 1ZVN-240117), thử 15/07/2024.", sources: [{ label: "11-07/2024/BCKQ-TPPĐN3", reportId: "r4" }] }
        : { from: "bot", text: "Thiết bị 2101036 (Trench, pha A, TI271) có 2 lần thử đã xác nhận: 14/06/2022 và 12/06/2023, đều Đạt, không có cảnh báo.", sources: [{ label: "05-06/2023/BCKQ-TPPĐN3", reportId: "r8" }] }
    setMsgs([...msgs, { from: "user", text: q }, reply])
    setText("")
  }
  const openSrc = (id: string) => { setState({ selectedId: id }); go("review") }

  return (
    <div className="fixed right-5 bottom-5 z-40 flex flex-col items-end gap-3">
      {open && (
        <Card className="flex h-[min(560px,calc(100svh-7rem))] w-[380px] flex-col gap-0 overflow-hidden py-0 shadow-xl">
          <div className="bg-primary text-primary-foreground flex items-center gap-2 px-4 py-3">
            <Bot className="size-5" />
            <div className="leading-tight">
              <div className="font-medium">Hỏi về biên bản</div>
              <div className="text-xs opacity-80">Chỉ dùng biên bản đã xác nhận</div>
            </div>
            <Button size="icon-sm" variant="ghost" className="hover:bg-primary-foreground/15 ml-auto text-inherit hover:text-inherit" onClick={() => setOpen(false)} aria-label="Đóng"><X /></Button>
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-3">
            {msgs.map((m, i) => (
              <div key={i} className={`flex flex-col gap-1.5 ${m.from === "user" ? "items-end" : "items-start"}`}>
                <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.from === "user" ? "bg-primary text-primary-foreground" : m.error ? "bg-red-100 text-red-800" : "bg-muted"}`}>{m.text}</div>
                {m.sources?.map((s) => (
                  <Button key={s.label} size="xs" variant="outline" onClick={() => openSrc(s.reportId)}><FileText /> {s.label}</Button>
                ))}
              </div>
            ))}
            <div ref={end} />
          </div>
          <div className="flex flex-wrap gap-1 border-t px-3 pt-2">
            {SUGGEST.map((s) => <Button key={s} size="xs" variant="secondary" onClick={() => ask(s)}>{s}</Button>)}
          </div>
          <form className="p-3" onSubmit={(e) => { e.preventDefault(); ask(text) }}>
            <InputGroup>
              <InputGroupInput placeholder="Ví dụ: thiết bị nào có cảnh báo trong tháng 7?" value={text} onChange={(e) => setText(e.target.value)} />
              <InputGroupAddon align="inline-end"><InputGroupButton type="submit" size="icon-xs" aria-label="Gửi"><Send /></InputGroupButton></InputGroupAddon>
            </InputGroup>
            <p className="text-muted-foreground mt-1.5 text-[11px]">Minh họa: câu trả lời ở bản mẫu được soạn sẵn.</p>
          </form>
        </Card>
      )}
      <Button size="icon-lg" className="size-14 rounded-full shadow-lg" onClick={() => setOpen(!open)} aria-label={open ? "Đóng khung chat" : "Mở khung chat"}>
        {open ? <X className="size-6" /> : <MessageCircle className="size-6" />}
      </Button>
    </div>
  )
}
