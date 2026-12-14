import { useEffect, useState } from "react"
import { Toaster } from "sonner"
import { Button } from "@/components/ui/button"
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TooltipProvider } from "@/components/ui/tooltip"
import { go, type AppConfig } from "./types"

const noGuard = () => ({ wait: false, redirect: null })

// Khung trang dùng chung: không chứa nghiệp vụ. Nội dung khai báo trong src/app/config.tsx
export function AppShell({ config }: { config: AppConfig }) {
  const asked = new URLSearchParams(location.search).get("v")
  const [variantId, setVariantId] = useState(asked ?? config.variants[0].id)
  const [hash, setHash] = useState(location.hash.slice(1))
  const variant = config.variants.find((v) => v.id === variantId) ?? config.variants[0]
  const screen = config.screens.find((s) => s.id === hash) ?? config.screens[0]
  const guard = (config.useGuard ?? noGuard)(screen.id)

  const menu = config.screens.filter((s) => !s.hidden && !s.parent)
  const activeId = screen.parent ?? screen.id

  useEffect(() => {
    const onHash = () => setHash(location.hash.slice(1))
    window.addEventListener("hashchange", onHash)
    return () => window.removeEventListener("hashchange", onHash)
  }, [])
  useEffect(() => {
    document.body.dataset.style = variant.id
    document.body.classList.toggle("dark", getComputedStyle(document.body).colorScheme === "dark")
    document.title = config.name
  }, [variant.id, config.name])

  const brand = (
    <div className="flex items-center gap-2.5">
      <div className="bg-primary text-primary-foreground flex size-9 items-center justify-center rounded-lg"><config.icon className="size-5" /></div>
      <div className="leading-tight">
        <div className="font-semibold">{config.name}</div>
        {config.subtitle && <div className="text-muted-foreground text-xs">{config.subtitle}</div>}
      </div>
    </div>
  )
  const body = <main className="@container/main flex min-w-0 flex-1 flex-col gap-6 p-4 lg:p-6"><screen.component variant={variant} /></main>

  // Nút đổi phong cách nằm trên đầu trang để không che nội dung
  const switcher = config.variants.length > 1 && (
    <div className="ml-auto flex flex-wrap items-center gap-1 rounded-lg border border-dashed px-2 py-1 text-xs">
      <span className="text-muted-foreground">Chọn phong cách:</span>
      {config.variants.map((v) => (
        <Button key={v.id} size="sm" variant={v.id === variant.id ? "default" : "ghost"} onClick={() => setVariantId(v.id)}>{v.label}</Button>
      ))}
    </div>
  )

  useEffect(() => { if (guard.redirect) go(guard.redirect) }, [guard.redirect])
  if (guard.wait || guard.redirect) return (
    <div className="text-muted-foreground flex min-h-svh items-center justify-center gap-2 text-sm"><Spinner /> Đang mở…</div>
  )
  if (screen.bare) return (
    <TooltipProvider>
      <screen.component variant={variant} />
      <Toaster richColors position="top-center" />
    </TooltipProvider>
  )
  const UserMenu = config.userMenu

  return (
    <TooltipProvider>
      {variant.layout === "sidebar" ? (
        <SidebarProvider>
          <Sidebar variant="inset">
            <SidebarHeader className="p-3">{brand}</SidebarHeader>
            <SidebarContent>
              <SidebarGroup><SidebarGroupContent><SidebarMenu>
                {menu.map((s) => (
                  <SidebarMenuItem key={s.id}><SidebarMenuButton isActive={s.id === activeId} onClick={() => go(s.id)}><s.icon /><span>{s.label}</span></SidebarMenuButton></SidebarMenuItem>
                ))}
              </SidebarMenu></SidebarGroupContent></SidebarGroup>
            </SidebarContent>
            {UserMenu && <SidebarFooter className="p-2"><UserMenu /></SidebarFooter>}
          </Sidebar>
          <SidebarInset>
            <header className="flex min-h-14 flex-wrap items-center gap-3 border-b px-4 py-2 lg:px-6"><SidebarTrigger /><h1 className="font-medium">{screen.label}</h1>{switcher}</header>
            {body}
          </SidebarInset>
        </SidebarProvider>
      ) : (
        <div className="bg-background min-h-svh">
          <header className="bg-card flex flex-wrap items-center gap-x-8 gap-y-3 border-b px-4 py-3 lg:px-8">
            {brand}
            {variant.layout === "topbar" && (
              <nav className="flex flex-wrap gap-1">
                {menu.map((s) => (
                  <Button key={s.id} variant={s.id === activeId ? "default" : "ghost"} onClick={() => go(s.id)}><s.icon /> {s.label}</Button>
                ))}
              </nav>
            )}
            {switcher}
            {UserMenu && <div className="ml-auto"><UserMenu /></div>}
          </header>
          <div className="mx-auto flex max-w-7xl flex-col">
            {variant.layout === "tabs" && (
              <Tabs value={activeId} onValueChange={go} className="bg-card border-b px-4 py-2 lg:px-6">
                <TabsList variant="line">{menu.map((s) => <TabsTrigger key={s.id} value={s.id}><s.icon /> {s.label}</TabsTrigger>)}</TabsList>
              </Tabs>
            )}
            {body}
          </div>
        </div>
      )}
      <Toaster richColors position="top-center" />
    </TooltipProvider>
  )
}
