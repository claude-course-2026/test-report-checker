import { useEffect } from "react"
import { createRoot } from "react-dom/client"
import { Cpu, FileCheck2, FileText, LogIn, ScanSearch, Users } from "lucide-react"
import type { AppConfig } from "@/shell/types"
import { Accounts } from "./Accounts"
import { ChatBubble, resetChat } from "./Chat"
import { DeviceDetail } from "./DeviceDetail"
import { Devices } from "./Devices"
import { Login } from "./Login"
import { Reports } from "./Reports"
import { Review } from "./Review"
import { UserMenu } from "./UserMenu"
import { useGuard, useSession } from "./session"

export const config: AppConfig = {
  name: "Sổ biên bản thử nghiệm",
  subtitle: "Thiết bị điện",
  icon: FileCheck2,
  screens: [
    { id: "reports", label: "Biên bản", icon: FileText, component: Reports },
    { id: "review", label: "Duyệt biên bản", icon: ScanSearch, component: Review, parent: "reports" },
    { id: "devices", label: "Thiết bị", icon: Cpu, component: Devices },
    { id: "device", label: "Chi tiết thiết bị", icon: Cpu, component: DeviceDetail, parent: "devices" },
    { id: "accounts", label: "Tài khoản", icon: Users, component: Accounts, hidden: true },
    { id: "login", label: "Đăng nhập", icon: LogIn, component: Login, bare: true, hidden: true },
  ],
  variants: [
    { id: "a", label: "Bảng tra cứu", layout: "sidebar" },
  ],
  userMenu: UserMenu,
  useGuard,
}

// Bong bóng chat dùng chung, đặt ngoài màn hình để chuyển trang không mất nội dung chat
// Chỉ hiện khi đã đăng nhập; đổi người đăng nhập thì bắt đầu cuộc trò chuyện mới
function Chat() {
  const s = useSession()
  const uid = s.user?.id
  useEffect(() => { resetChat() }, [uid])
  return s.user && !s.user.mat_khau_tam ? <ChatBubble /> : null
}
const chatRoot = document.createElement("div")
document.body.appendChild(chatRoot)
createRoot(chatRoot).render(<Chat />)
