import { createRoot } from "react-dom/client"
import { Cpu, FileCheck2, FileText, LogIn, ScanSearch, Users } from "lucide-react"
import type { AppConfig } from "@/shell/types"
import { Accounts } from "./Accounts"
import { ChatBubble } from "./Chat"
import { DeviceDetail } from "./DeviceDetail"
import { Devices } from "./Devices"
import { Login } from "./Login"
import { Reports } from "./Reports"
import { Review } from "./Review"
import { ReviewNames } from "./ReviewNames"
import { UserMenu } from "./UserMenu"

// Giao diện mẫu (npm run mockup) chỉ gồm phần đăng nhập và tài khoản đang chờ duyệt (GĐ5), chạy dữ liệu giả
const mockup = import.meta.env.MODE === "mockup"

export const config: AppConfig = mockup ? {
  name: "Sổ biên bản thử nghiệm",
  subtitle: "Thiết bị điện",
  icon: FileCheck2,
  screens: [
    { id: "login", label: "Đăng nhập", icon: LogIn, component: Login, bare: true, hidden: true },
    { id: "names", label: "Duyệt biên bản (ghi tên)", icon: ScanSearch, component: ReviewNames },
    { id: "accounts", label: "Tài khoản", icon: Users, component: Accounts },
  ],
  variants: [
    { id: "a", label: "Bảng tra cứu", layout: "sidebar" },
  ],
  userMenu: UserMenu,
} : {
  name: "Sổ biên bản thử nghiệm",
  subtitle: "Thiết bị điện",
  icon: FileCheck2,
  screens: [
    { id: "reports", label: "Biên bản", icon: FileText, component: Reports },
    { id: "review", label: "Duyệt biên bản", icon: ScanSearch, component: Review, parent: "reports" },
    { id: "devices", label: "Thiết bị", icon: Cpu, component: Devices },
    { id: "device", label: "Chi tiết thiết bị", icon: Cpu, component: DeviceDetail, parent: "devices" },
  ],
  variants: [
    { id: "a", label: "Bảng tra cứu", layout: "sidebar" },
  ],
}

// Bong bóng chat dùng chung, đặt ngoài màn hình để chuyển trang không mất nội dung chat
if (!mockup) {
  const chatRoot = document.createElement("div")
  document.body.appendChild(chatRoot)
  createRoot(chatRoot).render(<ChatBubble />)
}
