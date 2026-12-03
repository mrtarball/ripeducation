import { spawn } from 'child_process'
import { EventEmitter } from 'events'
import fs from 'fs'
import path from 'path'
import { Readable } from 'stream'
import type {
  DirectXApplyResult,
  DirectXRuntimeStatus,
  DownloadItem
} from '@shared/types'
import { DownloadManager, getUnpacked7zaPath } from './downloadManager'
import { PathManager } from './paths'

const DIRECTX_JUN2010_URL =
  'https://download.microsoft.com/download/8/4/A/84A35BF1-DAFE-4AE8-82AF-AD2AE20B6B14/directx_Jun2010_redist.exe'
const DIRECTX_VERSION_LABEL = 'June 2010 (9.29.1974)'
const FOLDER_MANIFEST_NAME = '.edurip-directx.json'

interface DirectXManifestFile {
  version: string
  installedAt: string
  x64Count: number
  x86Count: number
  appliedFolders: Array<{
    folderPath: string
    arch: 'x64' | 'x86' | 'mixed'
    dllCount: number
    appliedAt: string
  }>
}

interface FolderDirectXManifest {
  appliedAt: string
  version: string
  files: string[]
}

/**
 * Inspects a Windows PE executable header to determine whether it is 64-bit ('x64')
 * or 32-bit ('x86') without spawning any process or requiring external tools.
 */
export function detectPeArchitecture(exePath: string): 'x64' | 'x86' | null {
  try {
    if (!exePath || !fs.existsSync(exePath)) return null
    const fd = fs.openSync(exePath, 'r')
    try {
      const dosBuf = Buffer.alloc(64)
      if (fs.readSync(fd, dosBuf, 0, 64, 0) < 64) return null
      // MZ signature
      if (dosBuf.readUInt16LE(0) !== 0x5a4d) return null
      const peOffset = dosBuf.readUInt32LE(0x3c)
      const peBuf = Buffer.alloc(6)
      if (fs.readSync(fd, peBuf, 0, 6, peOffset) < 6) return null
      // PE\0\0 signature
      if (peBuf.readUInt32LE(0) !== 0x00004550) return null
      const machine = peBuf.readUInt16LE(4)
      if (machine === 0x8664 || machine === 0xaa64) return 'x64'
      if (machine === 0x014c) return 'x86'
      return null
    } finally {
      fs.closeSync(fd)
    }
  } catch {
    return null
  }
}

function run7za(args: string[]): Promise<void> {
  const sevenZa = getUnpacked7zaPath()
  return new Promise((resolve, reject) => {
    const proc = spawn(sevenZa, args, { windowsHide: true })
    let stderr = ''
    proc.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString()
    })
    proc.on('error', reject)
    proc.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`7za failed (${code}): ${stderr.trim()}`))
    })
  })
}

export class DirectXManager extends EventEmitter {
  private pathManager: PathManager
  private downloads: DownloadManager

  constructor(pathManager: PathManager, downloads: DownloadManager) {
    super()
    this.pathManager = pathManager
    this.downloads = downloads
  }

  public getRuntimeRoot(): string {
    return path.join(this.pathManager.getRuntimesDir(), 'directx')
  }

  public getArchDir(arch: 'x64' | 'x86'): string {
    return path.join(this.getRuntimeRoot(), arch)
  }

  private getManifestPath(): string {
    return path.join(this.getRuntimeRoot(), 'directx-manifest.json')
  }

  private readManifest(): DirectXManifestFile | null {
    try {
      const mPath = this.getManifestPath()
      if (!fs.existsSync(mPath)) return null
      return JSON.parse(fs.readFileSync(mPath, 'utf8')) as DirectXManifestFile
    } catch {
      return null
    }
  }

  private writeManifest(data: DirectXManifestFile): void {
    fs.mkdirSync(this.getRuntimeRoot(), { recursive: true })
    fs.writeFileSync(this.getManifestPath(), JSON.stringify(data, null, 2), 'utf8')
  }

  private countDlls(dir: string): number {
    try {
      if (!fs.existsSync(dir)) return 0
      return fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.dll')).length
    } catch {
      return 0
    }
  }

  public getStatus(): DirectXRuntimeStatus {
    const x64Dir = this.getArchDir('x64')
    const x86Dir = this.getArchDir('x86')
    const x64Count = this.countDlls(x64Dir)
    const x86Count = this.countDlls(x86Dir)
    const installed =
      x64Count >= 20 &&
      x86Count >= 20 &&
      fs.existsSync(path.join(x64Dir, 'd3dx9_43.dll')) &&
      fs.existsSync(path.join(x86Dir, 'd3dx9_43.dll'))

    const manifest = this.readManifest()
    const validFolders = (manifest?.appliedFolders || []).filter((f) =>
      fs.existsSync(f.folderPath)
    )

    return {
      installed,
      version: installed ? manifest?.version || DIRECTX_VERSION_LABEL : DIRECTX_VERSION_LABEL,
      installDir: this.getRuntimeRoot(),
      x64Dir,
      x86Dir,
      x64Count,
      x86Count,
      installedAt: installed ? manifest?.installedAt : undefined,
      appliedFolders: validFolders
    }
  }

  /**
   * Downloads Microsoft's official DirectX End-User Runtimes (June 2010) redistributable
   * and unpacks all x64 and x86 DLL cabinets directly into %LOCALAPPDATA%\EDU.RIP\runtimes\directx
   * using 7za.exe — ZERO admin permissions and ZERO DXSETUP.exe UAC prompts.
   */
  public async installRuntime(): Promise<DownloadItem> {
    const taskId = `dl-directx-${Date.now()}`
    const runtimeRoot = this.getRuntimeRoot()
    const tempDir = path.join(this.pathManager.getTempDir(), `directx-install-${Date.now()}`)
    const redistExePath = path.join(tempDir, 'directx_Jun2010_redist.exe')

    const initialItem: Omit<DownloadItem, 'createdAt'> = {
      id: taskId,
      title: `DirectX Runtime ${DIRECTX_VERSION_LABEL} (No-Admin Portable)`,
      url: DIRECTX_JUN2010_URL,
      destinationPath: redistExePath,
      extractDir: runtimeRoot,
      category: 'other',
      targetId: 'directx-runtime',
      version: DIRECTX_VERSION_LABEL,
      status: 'downloading',
      bytesDownloaded: 0,
      totalBytes: 0,
      speedBytesPerSec: 0,
      etaSeconds: null,
      progressPercent: 0,
      extractionPercent: 0,
      supportsResume: false
    }

    const managed = this.downloads.registerManagedTask(initialItem)

    void (async () => {
      const startTime = Date.now()
      try {
        await fs.promises.mkdir(tempDir, { recursive: true })

        const res = await fetch(DIRECTX_JUN2010_URL, {
          headers: { 'User-Agent': 'EDU.RIP-Desktop-Hub/1.0 (Windows NT 10.0; Win64; x64)' }
        })
        if (!res.ok || !res.body) {
          throw new Error(`Microsoft DirectX download returned HTTP ${res.status}`)
        }

        const totalBytes = parseInt(res.headers.get('content-length') || '0', 10) || 100275120
        let bytesDownloaded = 0
        managed.update({ totalBytes, status: 'downloading', progressPercent: 1 })

        const fileStream = fs.createWriteStream(redistExePath)
        const nodeReadable = Readable.fromWeb(res.body as never)

        await new Promise<void>((resolve, reject) => {
          nodeReadable.on('data', (chunk: Buffer) => {
            if (managed.isCancelled()) {
              nodeReadable.destroy(new Error('CANCELLED'))
              return
            }
            bytesDownloaded += chunk.length
            const elapsedSec = Math.max(0.2, (Date.now() - startTime) / 1000)
            const speed = Math.round(bytesDownloaded / elapsedSec)
            const pct = Math.min(99, Math.round((bytesDownloaded / totalBytes) * 100))
            managed.update({
              bytesDownloaded,
              speedBytesPerSec: speed,
              etaSeconds:
                speed > 0 ? Math.max(0, Math.round((totalBytes - bytesDownloaded) / speed)) : null,
              progressPercent: pct
            })
          })
          nodeReadable.pipe(fileStream)
          nodeReadable.on('error', reject)
          fileStream.on('error', reject)
          fileStream.on('finish', () => resolve())
        })

        if (managed.isCancelled()) throw new Error('CANCELLED')

        // Stage 2: Extract outer redistributable into CAB directory
        managed.update({
          status: 'extracting',
          progressPercent: 100,
          extractionPercent: 5,
          speedBytesPerSec: 0,
          etaSeconds: null
        })

        const cabsDir = path.join(tempDir, 'cabs')
        await fs.promises.mkdir(cabsDir, { recursive: true })
        await run7za(['x', redistExePath, `-o${cabsDir}`, '-y'])

        const allCabs = (await fs.promises.readdir(cabsDir)).filter((f) =>
          f.toLowerCase().endsWith('.cab')
        )
        const x64Cabs = allCabs.filter((f) => /_x64\.cab$/i.test(f)).sort()
        const x86Cabs = allCabs.filter((f) => /_x86\.cab$/i.test(f)).sort()

        if (x64Cabs.length === 0 || x86Cabs.length === 0) {
          throw new Error('Extracted DirectX redistributable did not contain expected x64/x86 CAB files.')
        }

        const x64Dir = this.getArchDir('x64')
        const x86Dir = this.getArchDir('x86')
        const existingApplied = this.readManifest()?.appliedFolders || []

        await fs.promises.rm(x64Dir, { recursive: true, force: true })
        await fs.promises.rm(x86Dir, { recursive: true, force: true })
        await fs.promises.mkdir(x64Dir, { recursive: true })
        await fs.promises.mkdir(x86Dir, { recursive: true })

        const totalCabs = x64Cabs.length + x86Cabs.length
        let processedCabs = 0

        for (const cab of x64Cabs) {
          if (managed.isCancelled()) throw new Error('CANCELLED')
          await run7za(['e', path.join(cabsDir, cab), `-o${x64Dir}`, '*.dll', '-aoa', '-y'])
          processedCabs++
          const pct = Math.min(98, 10 + Math.round((processedCabs / totalCabs) * 88))
          managed.update({ extractionPercent: pct })
        }

        for (const cab of x86Cabs) {
          if (managed.isCancelled()) throw new Error('CANCELLED')
          await run7za(['e', path.join(cabsDir, cab), `-o${x86Dir}`, '*.dll', '-aoa', '-y'])
          processedCabs++
          const pct = Math.min(98, 10 + Math.round((processedCabs / totalCabs) * 88))
          managed.update({ extractionPercent: pct })
        }

        const x64Count = this.countDlls(x64Dir)
        const x86Count = this.countDlls(x86Dir)
        if (x64Count < 20 || x86Count < 20) {
          throw new Error(`DirectX extraction incomplete (x64=${x64Count}, x86=${x86Count}).`)
        }

        this.writeManifest({
          version: DIRECTX_VERSION_LABEL,
          installedAt: new Date().toISOString(),
          x64Count,
          x86Count,
          appliedFolders: existingApplied
        })

        managed.update({
          status: 'completed',
          progressPercent: 100,
          extractionPercent: 100
        })
        this.emit('changed', this.getStatus())
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        if (msg === 'CANCELLED' || managed.isCancelled()) {
          managed.update({ status: 'cancelled', speedBytesPerSec: 0, etaSeconds: null })
        } else {
          managed.update({
            status: 'failed',
            error: msg,
            speedBytesPerSec: 0,
            etaSeconds: null
          })
        }
      } finally {
        await fs.promises.rm(tempDir, { recursive: true, force: true }).catch(() => {})
      }
    })()

    return {
      ...initialItem,
      createdAt: new Date().toISOString()
    }
  }

  /**
   * Side-loads the exact PE-matched DirectX runtime DLLs directly beside game executables
   * inside `folderPath` (supporting Unreal/Epic Games `Binaries\Win64` & `Binaries\Win32` layouts),
   * never overwriting a game's own existing DLLs, and records a `.edurip-directx.json` manifest
   * for zero-trace removal later.
   */
  public async applyToGameFolder(
    folderPath: string,
    requestedArch: 'auto' | 'x64' | 'x86' = 'auto'
  ): Promise<DirectXApplyResult> {
    const status = this.getStatus()
    if (!status.installed) {
      throw new Error('Install the No-Admin DirectX Runtime first before applying DLLs to a game folder.')
    }
    if (!folderPath || !fs.existsSync(folderPath)) {
      throw new Error('Selected game folder does not exist.')
    }

    // Discover target directories containing executables (up to depth 4, skipping redistributables)
    const targetDirs = new Map<string, 'x64' | 'x86'>()

    const scan = (dir: string, depth: number) => {
      if (depth > 4) return
      let entries: fs.Dirent[]
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true })
      } catch {
        return
      }
      for (const entry of entries) {
        const full = path.join(dir, entry.name)
        if (entry.isFile() && entry.name.toLowerCase().endsWith('.exe')) {
          if (/unins|dxsetup|vcredist|redist|crashreport|prereq|helper|updater|easyanticheat/i.test(entry.name)) {
            continue
          }
          const detected =
            requestedArch === 'auto' ? detectPeArchitecture(full) || 'x64' : requestedArch
          if (!targetDirs.has(dir)) {
            targetDirs.set(dir, detected)
          }
        } else if (entry.isDirectory()) {
          if (/redist|_commonredist|directx|logs|saved|content|assets|pak/i.test(entry.name)) {
            continue
          }
          scan(full, depth + 1)
        }
      }
    }

    if (requestedArch === 'auto') {
      scan(folderPath, 0)
    }

    if (targetDirs.size === 0) {
      targetDirs.set(folderPath, requestedArch === 'x86' ? 'x86' : 'x64')
    }

    let copiedCount = 0
    const archesUsed = new Set<'x64' | 'x86'>()
    const injectedFiles: string[] = []

    for (const [dir, arch] of targetDirs.entries()) {
      archesUsed.add(arch)
      const srcDir = this.getArchDir(arch)
      const dlls = (await fs.promises.readdir(srcDir)).filter((f) =>
        f.toLowerCase().endsWith('.dll')
      )

      for (const dll of dlls) {
        const destFile = path.join(dir, dll)
        if (fs.existsSync(destFile)) continue
        await fs.promises.copyFile(path.join(srcDir, dll), destFile)
        injectedFiles.push(path.relative(folderPath, destFile))
        copiedCount++
      }
    }

    // Merge into folder's reversible manifest
    const folderManifestPath = path.join(folderPath, FOLDER_MANIFEST_NAME)
    let existingFiles: string[] = []
    if (fs.existsSync(folderManifestPath)) {
      try {
        const prev = JSON.parse(
          fs.readFileSync(folderManifestPath, 'utf8')
        ) as FolderDirectXManifest
        existingFiles = prev.files || []
      } catch {
        existingFiles = []
      }
    }
    const mergedFiles = Array.from(new Set([...existingFiles, ...injectedFiles]))
    const folderManifest: FolderDirectXManifest = {
      appliedAt: new Date().toISOString(),
      version: status.version,
      files: mergedFiles
    }
    await fs.promises.writeFile(
      folderManifestPath,
      JSON.stringify(folderManifest, null, 2),
      'utf8'
    )

    const archSummary: 'x64' | 'x86' | 'mixed' =
      archesUsed.size > 1 ? 'mixed' : archesUsed.has('x86') ? 'x86' : 'x64'

    const manifest = this.readManifest() || {
      version: status.version,
      installedAt: status.installedAt || new Date().toISOString(),
      x64Count: status.x64Count,
      x86Count: status.x86Count,
      appliedFolders: []
    }
    manifest.appliedFolders = [
      {
        folderPath,
        arch: archSummary,
        dllCount: mergedFiles.length,
        appliedAt: folderManifest.appliedAt
      },
      ...manifest.appliedFolders.filter(
        (f) => f.folderPath.toLowerCase() !== folderPath.toLowerCase()
      )
    ]
    this.writeManifest(manifest)
    this.emit('changed', this.getStatus())

    return {
      folderPath,
      arch: archSummary,
      targetDirectories: Array.from(targetDirs.keys()),
      dllCount: copiedCount
    }
  }

  /**
   * Cleanly removes only the DirectX DLLs that EDU.RIP previously placed into `folderPath`.
   */
  public async removeFromGameFolder(folderPath: string): Promise<number> {
    let removed = 0
    const folderManifestPath = path.join(folderPath, FOLDER_MANIFEST_NAME)
    if (fs.existsSync(folderManifestPath)) {
      try {
        const parsed = JSON.parse(
          fs.readFileSync(folderManifestPath, 'utf8')
        ) as FolderDirectXManifest
        for (const rel of parsed.files || []) {
          const target = path.join(folderPath, rel)
          if (fs.existsSync(target)) {
            await fs.promises.rm(target, { force: true }).catch(() => {})
            removed++
          }
        }
        await fs.promises.rm(folderManifestPath, { force: true }).catch(() => {})
      } catch {
        // Ignore malformed manifest
      }
    }

    const manifest = this.readManifest()
    if (manifest) {
      manifest.appliedFolders = manifest.appliedFolders.filter(
        (f) => f.folderPath.toLowerCase() !== folderPath.toLowerCase()
      )
      this.writeManifest(manifest)
    }
    this.emit('changed', this.getStatus())
    return removed
  }

  public async uninstallRuntime(): Promise<void> {
    const manifest = this.readManifest()
    if (manifest) {
      for (const folder of manifest.appliedFolders) {
        await this.removeFromGameFolder(folder.folderPath).catch(() => {})
      }
    }
    await fs.promises.rm(this.getRuntimeRoot(), { recursive: true, force: true }).catch(() => {})
    this.emit('changed', this.getStatus())
  }
}
