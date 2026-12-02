import index from "./index.html"

const server = Bun.serve({
  hostname: process.env.DIFFX_DEV_HOST ?? "127.0.0.1",
  port: Number(process.env.DIFFX_DEV_PORT ?? 5173),
  routes: {
    // Probed by `diffx --dev` to tell this server apart from anything else on the port.
    "/__diffx_dev": new Response("diffx-dev"),
    "/*": index,
  },
  development: { hmr: true, console: true },
})

console.log(`diffx frontend dev server: ${server.url.href}`)
