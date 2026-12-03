import { app } from 'electron'
import fs from 'fs'
import path from 'path'

export interface BootstrapConfig {
  dataDir: string
  hardwareAcceleration: boolean
  usbPortableMode: boolean
}

export function getExecutableHostDir(): string {
  const portableDir = (process.env.PORTABLE_EXECUTABLE_DIR || '').trim()
  if (portableDir && fs.existsSync(portableDir)) {
    return portableDir
  }
  return path.dirname(app.getPath('exe'))
}

export function getUsbPortableDataDir(): string {
  return path.join(getExecutableHostDir(), 'EDU.RIP-Data')
}

function getDefaultBaseRoot(): string {
  const localAppData = process.env.LOCALAPPDATA || app.getPath('userData')
  return path.join(localAppData, 'EDU.RIP')
}

export function getBootstrapFilePath(): string {
  const localAppData = process.env.LOCALAPPDATA || app.getPath('userData')
  return path.join(localAppData, 'EDU.RIP-bootstrap.json')
}

export function readBootstrapConfig(): BootstrapConfig {
  const usbDir = getUsbPortableDataDir()
  const usbMarkerExists = fs.existsSync(path.join(usbDir, 'portable.marker'))

  const fallback: BootstrapConfig = {
    dataDir: usbMarkerExists ? usbDir : getDefaultBaseRoot(),
    hardwareAcceleration: true,
    usbPortableMode: usbMarkerExists
  }

  // True plug-and-play USB detection: if portable.marker sits beside the .exe, prioritize USB mode
  if (usbMarkerExists) {
    try {
      const usbBootFile = path.join(usbDir, 'bootstrap.json')
      if (fs.existsSync(usbBootFile)) {
        const parsed = JSON.parse(fs.readFileSync(usbBootFile, 'utf-8'))
        return {
          dataDir: usbDir,
          hardwareAcceleration:
            typeof parsed.hardwareAcceleration === 'boolean' ? parsed.hardwareAcceleration : true,
          usbPortableMode: true
        }
      }
    } catch {
      // Fall through to USB default
    }
    return fallback
  }

  try {
    const file = getBootstrapFilePath()
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf-8'))
      const usbMode = Boolean(parsed.usbPortableMode)
      return {
        dataDir: usbMode
          ? usbDir
          : typeof parsed.dataDir === 'string' && parsed.dataDir.trim()
            ? parsed.dataDir.trim()
            : fallback.dataDir,
        hardwareAcceleration:
          typeof parsed.hardwareAcceleration === 'boolean'
            ? parsed.hardwareAcceleration
            : true,
        usbPortableMode: usbMode
      }
    }
  } catch {
    // Ignore malformed bootstrap file and use safe portable defaults
  }
  return fallback
}

export function writeBootstrapConfig(next: Partial<BootstrapConfig>): BootstrapConfig {
  const current = readBootstrapConfig()
  const merged: BootstrapConfig = {
    ...current,
    ...next
  }
  const usbDir = getUsbPortableDataDir()
  const markerPath = path.join(usbDir, 'portable.marker')

  if (merged.usbPortableMode) {
    merged.dataDir = usbDir
    fs.mkdirSync(usbDir, { recursive: true })
    fs.writeFileSync(markerPath, `EDU.RIP USB Portable Mode\nCreated: ${new Date().toISOString()}\n`, 'utf-8')
    fs.writeFileSync(path.join(usbDir, 'bootstrap.json'), JSON.stringify(merged, null, 2), 'utf-8')
  } else {
    try {
      if (fs.existsSync(markerPath)) fs.unlinkSync(markerPath)
    } catch {
      // Ignore if USB drive is read-only/unplugged
    }
  }

  try {
    const file = getBootstrapFilePath()
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify(merged, null, 2), 'utf-8')
  } catch {
    // Safe ignore if LOCALAPPDATA is unavailable
  }
  return merged
}

export class PathManager {
  private dataDir: string
  private customDownloadDir: string | null = null

  constructor(initialDataDir?: string) {
    this.dataDir = initialDataDir || readBootstrapConfig().dataDir
    this.ensureStructure()
  }

  public setDataDir(newDataDir: string): void {
    this.dataDir = newDataDir
    writeBootstrapConfig({ dataDir: newDataDir })
    this.ensureStructure()
  }

  public setDownloadDir(dir: string | null): void {
    this.customDownloadDir = dir
    if (dir) {
      fs.mkdirSync(dir, { recursive: true })
    }
  }

  public getDataDir(): string {
    return this.dataDir
  }

  public getDefaultDataDir(): string {
    return getDefaultBaseRoot()
  }

  public getDownloadsDir(): string {
    return this.customDownloadDir || path.join(this.dataDir, 'downloads')
  }

  public getGamesDir(): string {
    return path.join(this.dataDir, 'games')
  }

  public getAppsDir(): string {
    return path.join(this.dataDir, 'apps')
  }

  public getEmulatorsDir(): string {
    return path.join(this.dataDir, 'emulators')
  }

  public getRomsDir(): string {
    return path.join(this.dataDir, 'roms')
  }

  public getEmulatorSavesDir(): string {
    return path.join(this.dataDir, 'saves')
  }

  public getScreenshotsDir(): string {
    return path.join(this.dataDir, 'screenshots')
  }

  public getUsbPortableDataDir(): string {
    return getUsbPortableDataDir()
  }

  public isUsbPortableMode(): boolean {
    return readBootstrapConfig().usbPortableMode
  }

  public getMinecraftRootDir(): string {
    return path.join(this.dataDir, 'minecraft')
  }

  public getMinecraftInstancesDir(): string {
    return path.join(this.getMinecraftRootDir(), 'instances')
  }

  public getMinecraftLibrariesDir(): string {
    return path.join(this.getMinecraftRootDir(), 'libraries')
  }

  public getMinecraftAssetsDir(): string {
    return path.join(this.getMinecraftRootDir(), 'assets')
  }

  public getMinecraftVersionsDir(): string {
    return path.join(this.getMinecraftRootDir(), 'versions')
  }

  public getRuntimesDir(): string {
    return path.join(this.dataDir, 'runtimes')
  }

  public getTempDir(): string {
    return path.join(this.dataDir, 'temp')
  }

  public getStateDir(): string {
    return path.join(this.dataDir, 'state')
  }

  public getStoreFilePath(): string {
    return path.join(this.getStateDir(), 'edurip-store.json')
  }

  public getAuthFilePath(): string {
    return path.join(this.getStateDir(), 'mc-auth.json')
  }

  public ensureStructure(): void {
    const dirs = [
      this.dataDir,
      this.getDownloadsDir(),
      this.getGamesDir(),
      this.getAppsDir(),
      this.getEmulatorsDir(),
      this.getRomsDir(),
      this.getEmulatorSavesDir(),
      this.getScreenshotsDir(),
      this.getMinecraftRootDir(),
      this.getMinecraftInstancesDir(),
      this.getMinecraftLibrariesDir(),
      this.getMinecraftAssetsDir(),
      this.getMinecraftVersionsDir(),
      this.getRuntimesDir(),
      this.getTempDir(),
      this.getStateDir()
    ]
    for (const dir of dirs) {
      fs.mkdirSync(dir, { recursive: true })
    }
  }
}

export async function getDirectorySizeBytes(targetDir: string): Promise<number> {
  try {
    if (!fs.existsSync(targetDir)) return 0
    const stat = await fs.promises.stat(targetDir)
    if (!stat.isDirectory()) return stat.size

    let total = 0
    const entries = await fs.promises.readdir(targetDir, { withFileTypes: true })
    for (const entry of entries) {
      const fullPath = path.join(targetDir, entry.name)
      if (entry.isSymbolicLink()) continue
      if (entry.isDirectory()) {
        total += await getDirectorySizeBytes(fullPath)
      } else if (entry.isFile()) {
        try {
          const fStat = await fs.promises.stat(fullPath)
          total += fStat.size
        } catch {
          // Ignore locked transient files
        }
      }
    }
    return total
  } catch {
    return 0
  }
}

export async function clearDirectoryContents(targetDir: string): Promise<number> {
  const before = await getDirectorySizeBytes(targetDir)
  try {
    if (fs.existsSync(targetDir)) {
      const entries = await fs.promises.readdir(targetDir)
      for (const entry of entries) {
        const fullPath = path.join(targetDir, entry)
        try {
          await fs.promises.rm(fullPath, { recursive: true, force: true })
        } catch {
          // Skip actively locked file
        }
      }
    }
  } catch {
    // Ignore errors
  }
  const after = await getDirectorySizeBytes(targetDir)
  return Math.max(0, before - after)
}
