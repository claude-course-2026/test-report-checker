import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { viteSingleFile } from "vite-plugin-singlefile"

// `npm run mockup` xuất giao diện mẫu thành một file HTML mở bằng bấm đúp
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), ...(mode === "mockup" ? [viteSingleFile()] : [])],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  server: { proxy: { "/api": "http://127.0.0.1:8000" } },
  build: mode === "mockup" ? { outDir: "../mockup", emptyOutDir: true, assetsInlineLimit: 100000000 } : {},
}))
