import fs from 'fs'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'edurip-portable-download-bridge',
      configureServer(server) {
        server.middlewares.use('/downloads/EDU.RIP-Portable-1.0.0.exe', (_req, res, next) => {
          const exePath = path.resolve(import.meta.dirname, '../app/dist/EDU.RIP-Portable-1.0.0.exe')
          if (!fs.existsSync(exePath)) {
            next()
            return
          }
          const stat = fs.statSync(exePath)
          res.setHeader('Content-Type', 'application/vnd.microsoft.portable-executable')
          res.setHeader(
            'Content-Disposition',
            'attachment; filename="EDU.RIP-Portable-1.0.0.exe"'
          )
          res.setHeader('Content-Length', String(stat.size))
          fs.createReadStream(exePath).pipe(res)
        })
      },
      closeBundle() {
        try {
          const exePath = path.resolve(import.meta.dirname, '../app/dist/EDU.RIP-Portable-1.0.0.exe')
          const outDownloads = path.resolve(import.meta.dirname, 'dist/downloads')
          const targetExe = path.join(outDownloads, 'EDU.RIP-Portable-1.0.0.exe')
          if (fs.existsSync(exePath)) {
            fs.mkdirSync(outDownloads, { recursive: true })
            if (fs.existsSync(targetExe)) {
              fs.rmSync(targetExe, { force: true })
            }
            try {
              fs.linkSync(exePath, targetExe)
            } catch {
              fs.copyFileSync(exePath, targetExe)
            }
          }
        } catch {
          // Safe fallback if built without app/dist present
        }
      }
    }
  ],
  server: {
    port: 5173,
    strictPort: false
  }
})
