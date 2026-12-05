import { createRoot } from "react-dom/client"
import { Cpu, FileCheck2, FileText, ScanSearch } from "lucide-react"
import { TooltipProvider } from "@/components/ui/tooltip"
import type { AppConfig } from "@/shell/types"
import { ChatBubble } from "./Chat"
import { DeviceDetail } from "./DeviceDetail"
import { Devices } from "./Devices"
import { Reports } from "./Reports"
import { Review } from "./Review"

export const config: AppConfig = {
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
const chatRoot = document.createElement("div")
document.body.appendChild(chatRoot)
createRoot(chatRoot).render(<TooltipProvider><ChatBubble /></TooltipProvider>)
