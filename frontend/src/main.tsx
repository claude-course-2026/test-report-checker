import { createRoot } from "react-dom/client"
import "./index.css"
import "./theme.css"
import { config } from "./app/config"
import { AppShell } from "./shell/AppShell"

createRoot(document.getElementById("root")!).render(<AppShell config={config} />)
