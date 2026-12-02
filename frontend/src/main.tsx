import { createRoot } from "react-dom/client"
import "@fontsource/instrument-sans/400.css"
import "@fontsource/instrument-sans/500.css"
import "@fontsource/instrument-sans/600.css"
import "@fontsource/instrument-sans/700.css"
import "@fontsource/jetbrains-mono/400.css"
import "@fontsource/jetbrains-mono/500.css"
import "@fontsource/jetbrains-mono/700.css"
// Tailwind CLI output of src/index.css (bun run build:css).
import "../generated/tailwind.css"
import App from "./App.tsx"
import { applyAppConfig } from "./app-config.ts"

document.documentElement.classList.add("dark")
document.documentElement.style.colorScheme = "dark"

void applyAppConfig().finally(() => {
  createRoot(document.getElementById("root")!).render(<App />)
})
