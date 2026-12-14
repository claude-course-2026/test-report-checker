// Ai đang đăng nhập. Chưa đăng nhập, hết phiên hoặc phải đổi mật khẩu tạm thì đưa về trang Đăng nhập.
import { useSyncExternalStore } from "react"
import { go } from "@/shell/types"
import { api, onAuthLost, type Account } from "./api"

type Session = { checked: boolean; hasUsers: boolean; user: Account | null; error: string }
let state: Session = { checked: false, hasUsers: true, user: null, error: "" }
const listeners = new Set<() => void>()
const set = (p: Partial<Session>) => { state = { ...state, ...p }; listeners.forEach((l) => l()) }
export const useSession = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)

export async function loadSession() {
  try {
    const s = await api.authState()
    set({ checked: true, hasUsers: s.has_users, user: s.user, error: "" })
  } catch (e) {
    set({ checked: true, error: e instanceof Error ? e.message : String(e) })
  }
}

export const signedIn = (user: Account) => { set({ user, hasUsers: true }); go("reports") }

export async function signOut() {
  try { await api.logout() } catch { /* vẫn đưa về trang Đăng nhập */ }
  set({ user: null })
  go("login")
}

onAuthLost((why) => {
  if (why === "login") set({ user: null })
  else if (state.user) set({ user: { ...state.user, mat_khau_tam: true } })
  go("login")
})

/** Màn hình nào được mở: chưa biết ai đăng nhập thì chờ; chưa đăng nhập thì về trang Đăng nhập */
export function useGuard(screenId: string): { wait: boolean; redirect: string | null } {
  const s = useSession()
  if (!s.checked) return { wait: true, redirect: null }
  if (s.error) return { wait: false, redirect: screenId === "login" ? null : "login" }
  const ok = !!s.user && !s.user.mat_khau_tam
  if (screenId === "login") return { wait: false, redirect: ok ? "reports" : null }
  return { wait: false, redirect: ok ? null : "login" }
}

loadSession()
