import type { ComponentType } from "react"
import type { LucideIcon } from "lucide-react"

export type Layout = "sidebar" | "topbar" | "tabs"
export type Variant = { id: "a" | "b" | "c"; label: string; layout: Layout }
export type ScreenProps = { variant: Variant }
export type Screen = {
  id: string; label: string; icon: LucideIcon; component: ComponentType<ScreenProps>
  /** Màn hình con (chi tiết, thêm, sửa): không lên menu, menu vẫn sáng ở màn hình cha */
  parent?: string
  /** Không lên menu (ví dụ đăng nhập) */
  hidden?: boolean
  /** Hiện cả trang, không có menu và đầu trang (ví dụ đăng nhập) */
  bare?: boolean
}
export type AppConfig = {
  name: string; subtitle?: string; icon: LucideIcon; screens: Screen[]; variants: Variant[]
  /** Trình đơn người dùng ở chân menu trái hoặc cuối đầu trang */
  userMenu?: ComponentType
  /** Kiểm tra trước khi mở màn hình (ví dụ chưa đăng nhập thì chuyển về trang Đăng nhập) */
  useGuard?: (screenId: string) => { wait: boolean; redirect: string | null }
}

/** Chuyển màn hình từ bất kỳ đâu */
export const go = (screenId: string) => { location.hash = screenId }
