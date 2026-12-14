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
}
export type AppConfig = { name: string; subtitle?: string; icon: LucideIcon; screens: Screen[]; variants: Variant[] }

/** Chuyển màn hình từ bất kỳ đâu */
export const go = (screenId: string) => { location.hash = screenId }
