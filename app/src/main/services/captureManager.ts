import { BrowserWindow, clipboard, desktopCapturer, nativeImage } from 'electron'
import { EventEmitter } from 'events'
import fs from 'fs'
import path from 'path'
import type { ScreenshotItem } from '@shared/types'
import { PathManager } from './paths'

export class CaptureManager extends EventEmitter {
  private pathManager: PathManager

  constructor(pathManager: PathManager) {
    super()
    this.pathManager = pathManager
  }

  public getScreenshotsDir(): string {
    const dir = this.pathManager.getScreenshotsDir()
    fs.mkdirSync(dir, { recursive: true })
    return dir
  }

  public async listScreenshots(): Promise<ScreenshotItem[]> {
    const dir = this.getScreenshotsDir()
    let entries: fs.Dirent[] = []
    try {
      entries = await fs.promises.readdir(dir, { withFileTypes: true })
    } catch {
      return []
    }

    const items: ScreenshotItem[] = []
    for (const e of entries) {
      if (!e.isFile()) continue
      if (!/\.(png|jpg|jpeg|webp)$/i.test(e.name)) continue
      const fullPath = path.join(dir, e.name)
      try {
        const st = await fs.promises.stat(fullPath)
        items.push({
          id: e.name,
          fileName: e.name,
          filePath: fullPath,
          sizeBytes: st.size,
          createdAt: st.mtime.toISOString(),
          source: e.name.includes('-screen-') ? 'screen' : 'window',
          dataUrl: `edurip-local://file?path=${encodeURIComponent(fullPath)}`
        })
      } catch {
        // Skip unreadable file
      }
    }

    return items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
  }

  public async captureWindow(win: BrowserWindow | null): Promise<ScreenshotItem> {
    if (!win || win.isDestroyed()) {
      throw new Error('Main window is not available for capture.')
    }
    const image = await win.webContents.capturePage()
    const pngBuf = image.toPNG()
    const dir = this.getScreenshotsDir()
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    const fileName = `edurip-window-${stamp}.png`
    const filePath = path.join(dir, fileName)
    await fs.promises.writeFile(filePath, pngBuf)

    const item: ScreenshotItem = {
      id: fileName,
      fileName,
      filePath,
      sizeBytes: pngBuf.length,
      createdAt: new Date().toISOString(),
      source: 'window',
      dataUrl: `edurip-local://file?path=${encodeURIComponent(filePath)}`
    }
    this.emit('changed')
    return item
  }

  public async captureFullScreen(): Promise<ScreenshotItem> {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1920, height: 1080 }
    })
    const primary = sources[0]
    if (!primary || primary.thumbnail.isEmpty()) {
      throw new Error('Could not capture desktop screen.')
    }
    const pngBuf = primary.thumbnail.toPNG()
    const dir = this.getScreenshotsDir()
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    const fileName = `edurip-screen-${stamp}.png`
    const filePath = path.join(dir, fileName)
    await fs.promises.writeFile(filePath, pngBuf)

    const item: ScreenshotItem = {
      id: fileName,
      fileName,
      filePath,
      sizeBytes: pngBuf.length,
      createdAt: new Date().toISOString(),
      source: 'screen',
      dataUrl: `edurip-local://file?path=${encodeURIComponent(filePath)}`
    }
    this.emit('changed')
    return item
  }

  public copyToClipboard(fileName: string): void {
    const safeName = path.basename(fileName)
    const filePath = path.join(this.getScreenshotsDir(), safeName)
    if (!fs.existsSync(filePath)) {
      throw new Error('Screenshot file not found.')
    }
    const img = nativeImage.createFromPath(filePath)
    if (img.isEmpty()) throw new Error('Failed to read screenshot image.')
    clipboard.writeImage(img)
  }

  public async exportScreenshot(fileName: string, destPath: string): Promise<void> {
    const safeName = path.basename(fileName)
    const srcPath = path.join(this.getScreenshotsDir(), safeName)
    if (!fs.existsSync(srcPath)) throw new Error('Screenshot file not found.')
    await fs.promises.copyFile(srcPath, destPath)
  }

  public async deleteScreenshot(fileName: string): Promise<void> {
    const safeName = path.basename(fileName)
    const filePath = path.join(this.getScreenshotsDir(), safeName)
    if (fs.existsSync(filePath)) {
      await fs.promises.rm(filePath, { force: true })
    }
    this.emit('changed')
  }
}
