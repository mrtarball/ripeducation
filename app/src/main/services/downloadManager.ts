import { path7za } from '7zip-bin'
import { spawn } from 'child_process'
import crypto from 'crypto'
import { EventEmitter } from 'events'
import fs from 'fs'
import path from 'path'
import { Readable } from 'stream'
import type { DownloadCategory, DownloadItem } from '@shared/types'
import { StateStore } from './store'

export interface EnqueueDownloadOptions {
  title: string
  url: string
  destinationPath: string
  extractDir?: string
  extractArchive?: boolean
  category: DownloadCategory
  targetId?: string
  version?: string
  expectedSha256?: string
  onComplete?: (item: DownloadItem) => Promise<void> | void
}

interface ActiveTaskHandle {
  item: DownloadItem
  options: EnqueueDownloadOptions
  abortController: AbortController | null
  childProc?: ReturnType<typeof spawn>
  pauseRequested?: boolean
  cancelRequested?: boolean
}

export function getUnpacked7zaPath(): string {
  return path7za.replace('app.asar', 'app.asar.unpacked')
}

export async function extractZipIntoDirectory(
  archivePath: string,
  targetDir: string
): Promise<void> {
  await fs.promises.mkdir(targetDir, { recursive: true })
  const sevenZipExe = getUnpacked7zaPath()
  if (fs.existsSync(sevenZipExe)) {
    await new Promise<void>((resolve, reject) => {
      const proc = spawn(sevenZipExe, ['x', archivePath, `-o${targetDir}`, '-y'], {
        windowsHide: true
      })
      let stderrText = ''
      proc.stderr?.on('data', (chunk: Buffer) => {
        stderrText += chunk.toString()
      })
      proc.on('error', reject)
      proc.on('close', (code) => {
        if (code === 0) resolve()
        else reject(new Error(`7za extraction failed (${code}): ${stderrText.trim()}`))
      })
    })
  } else {
    await new Promise<void>((resolve, reject) => {
      const proc = spawn('tar.exe', ['-xf', archivePath, '-C', targetDir], {
        windowsHide: true
      })
      proc.on('error', reject)
      proc.on('close', (code) => {
        if (code === 0) resolve()
        else reject(new Error(`tar extraction failed (${code})`))
      })
    })
  }
}

export class DownloadManager extends EventEmitter {
  private tasks = new Map<string, ActiveTaskHandle>()
  private store: StateStore

  constructor(store: StateStore) {
    super()
    this.store = store
    // Restore previous completed/failed/cancelled items into memory view
    for (const hist of this.store.getState().downloadHistory) {
      const normalized: DownloadItem =
        hist.status === 'downloading' ||
        hist.status === 'queued' ||
        hist.status === 'extracting' ||
        hist.status === 'verifying' ||
        hist.status === 'installing'
          ? {
              ...hist,
              status: 'failed',
              speedBytesPerSec: 0,
              etaSeconds: null,
              error: 'Interrupted by application exit'
            }
          : hist

      this.tasks.set(normalized.id, {
        item: normalized,
        options: {
          title: normalized.title,
          url: normalized.url,
          destinationPath: normalized.destinationPath,
          extractDir: normalized.extractDir,
          extractArchive: Boolean(normalized.extractDir),
          category: normalized.category,
          targetId: normalized.targetId,
          version: normalized.version,
          expectedSha256: normalized.expectedSha256
        },
        abortController: null
      })
    }
  }

  public getAllItems(): DownloadItem[] {
    return Array.from(this.tasks.values())
      .map((t) => t.item)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
  }

  public registerManagedTask(initial: Omit<DownloadItem, 'createdAt'>): {
    id: string
    update: (patch: Partial<DownloadItem>) => void
    isCancelled: () => boolean
  } {
    const item: DownloadItem = {
      ...initial,
      createdAt: new Date().toISOString()
    }
    const handle: ActiveTaskHandle = {
      item,
      options: {
        title: item.title,
        url: item.url,
        destinationPath: item.destinationPath,
        category: item.category,
        targetId: item.targetId,
        version: item.version
      },
      abortController: new AbortController()
    }
    this.tasks.set(item.id, handle)
    this.emitUpdate(item, false)

    return {
      id: item.id,
      update: (patch) => {
        Object.assign(handle.item, patch)
        const persist =
          handle.item.status === 'completed' ||
          handle.item.status === 'failed' ||
          handle.item.status === 'cancelled'
        if (persist && !handle.item.completedAt) {
          handle.item.completedAt = new Date().toISOString()
        }
        this.emitUpdate(handle.item, persist)
      },
      isCancelled: () => Boolean(handle.cancelRequested)
    }
  }

  public enqueue(options: EnqueueDownloadOptions): DownloadItem {
    const id = `dl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const item: DownloadItem = {
      id,
      title: options.title,
      url: options.url,
      destinationPath: options.destinationPath,
      extractDir: options.extractDir,
      category: options.category,
      targetId: options.targetId,
      version: options.version,
      status: 'queued',
      bytesDownloaded: 0,
      totalBytes: 0,
      speedBytesPerSec: 0,
      etaSeconds: null,
      progressPercent: 0,
      extractionPercent: 0,
      supportsResume: false,
      expectedSha256: options.expectedSha256,
      createdAt: new Date().toISOString()
    }

    const handle: ActiveTaskHandle = {
      item,
      options,
      abortController: null
    }
    this.tasks.set(id, handle)
    this.emitUpdate(item, true)
    void this.startTask(handle, false)
    return item
  }

  public pause(id: string): boolean {
    const handle = this.tasks.get(id)
    if (!handle || handle.item.status !== 'downloading') return false
    handle.pauseRequested = true
    handle.abortController?.abort()
    return true
  }

  public resume(id: string): boolean {
    const handle = this.tasks.get(id)
    if (!handle || handle.item.status !== 'paused') return false
    handle.pauseRequested = false
    handle.cancelRequested = false
    void this.startTask(handle, true)
    return true
  }

  public cancel(id: string): boolean {
    const handle = this.tasks.get(id)
    if (!handle) return false
    handle.cancelRequested = true
    handle.pauseRequested = false
    handle.abortController?.abort()
    if (handle.childProc && !handle.childProc.killed) {
      handle.childProc.kill()
    }
    handle.item.status = 'cancelled'
    handle.item.speedBytesPerSec = 0
    handle.item.etaSeconds = null
    handle.item.completedAt = new Date().toISOString()

    const partFile = `${handle.item.destinationPath}.part`
    try {
      if (fs.existsSync(partFile)) fs.unlinkSync(partFile)
    } catch {
      // Ignore locked cleanup
    }
    this.emitUpdate(handle.item, true)
    return true
  }

  public retry(id: string, onCompleteOverride?: (item: DownloadItem) => Promise<void> | void): boolean {
    const handle = this.tasks.get(id)
    if (!handle) return false
    if (
      handle.item.status !== 'failed' &&
      handle.item.status !== 'cancelled'
    ) {
      return false
    }
    if (onCompleteOverride) {
      handle.options.onComplete = onCompleteOverride
    }
    handle.pauseRequested = false
    handle.cancelRequested = false
    handle.item.error = undefined
    handle.item.completedAt = undefined
    handle.item.bytesDownloaded = 0
    handle.item.progressPercent = 0
    handle.item.extractionPercent = 0
    handle.item.status = 'queued'

    const partFile = `${handle.item.destinationPath}.part`
    try {
      if (fs.existsSync(partFile)) fs.unlinkSync(partFile)
    } catch {
      // Ignore
    }

    this.emitUpdate(handle.item, true)
    void this.startTask(handle, false)
    return true
  }

  public clearHistory(): void {
    for (const [id, handle] of this.tasks.entries()) {
      if (
        handle.item.status === 'completed' ||
        handle.item.status === 'failed' ||
        handle.item.status === 'cancelled'
      ) {
        this.tasks.delete(id)
      }
    }
    this.store.clearDownloadHistory()
    this.emit('changed', this.getAllItems())
  }

  private async startTask(handle: ActiveTaskHandle, resuming: boolean): Promise<void> {
    const { item, options } = handle
    const partPath = `${item.destinationPath}.part`
    fs.mkdirSync(path.dirname(item.destinationPath), { recursive: true })

    let startByte = 0
    if (resuming && fs.existsSync(partPath)) {
      try {
        startByte = fs.statSync(partPath).size
      } catch {
        startByte = 0
      }
    } else if (!resuming && fs.existsSync(partPath)) {
      try {
        fs.unlinkSync(partPath)
      } catch {
        // Ignore
      }
    }

    const controller = new AbortController()
    handle.abortController = controller
    item.status = 'downloading'
    item.error = undefined
    this.emitUpdate(item, false)

    try {
      const headers: Record<string, string> = {
        'User-Agent': 'EDU.RIP-Desktop-Hub/1.0 (Windows NT 10.0; Win64; x64)'
      }
      if (startByte > 0) {
        headers['Range'] = `bytes=${startByte}-`
      }

      const res = await fetch(item.url, {
        headers,
        signal: controller.signal,
        redirect: 'follow'
      })

      if (!res.ok && res.status !== 206) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`)
      }
      if (!res.body) {
        throw new Error('Empty response body from download source')
      }

      const isPartial = res.status === 206
      const acceptRanges = (res.headers.get('accept-ranges') || '').toLowerCase()
      item.supportsResume = isPartial || acceptRanges.includes('bytes')

      const contentLength = Number(res.headers.get('content-length') || '0')
      if (isPartial) {
        item.bytesDownloaded = startByte
        item.totalBytes = contentLength > 0 ? startByte + contentLength : item.totalBytes
      } else {
        startByte = 0
        item.bytesDownloaded = 0
        item.totalBytes = contentLength
      }

      const fileStream = fs.createWriteStream(partPath, {
        flags: isPartial ? 'a' : 'w'
      })

      const nodeStream = Readable.fromWeb(res.body as unknown as import('stream/web').ReadableStream)

      let lastTickTime = Date.now()
      let lastTickBytes = item.bytesDownloaded
      let smoothedSpeed = 0

      await new Promise<void>((resolve, reject) => {
        nodeStream.on('data', (chunk: Buffer) => {
          item.bytesDownloaded += chunk.length
          const now = Date.now()
          const elapsedMs = now - lastTickTime
          if (elapsedMs >= 250) {
            const deltaBytes = item.bytesDownloaded - lastTickBytes
            const instantSpeed = (deltaBytes * 1000) / elapsedMs
            smoothedSpeed =
              smoothedSpeed === 0 ? instantSpeed : smoothedSpeed * 0.65 + instantSpeed * 0.35
            item.speedBytesPerSec = Math.round(smoothedSpeed)
            if (item.totalBytes > 0) {
              item.progressPercent = Math.min(
                100,
                Math.round((item.bytesDownloaded / item.totalBytes) * 100)
              )
              const remaining = Math.max(0, item.totalBytes - item.bytesDownloaded)
              item.etaSeconds =
                item.speedBytesPerSec > 0 ? Math.ceil(remaining / item.speedBytesPerSec) : null
            }
            lastTickTime = now
            lastTickBytes = item.bytesDownloaded
            this.emitUpdate(item, false)
          }
        })

        nodeStream.on('error', (err) => {
          fileStream.destroy()
          reject(err)
        })

        fileStream.on('error', (err) => {
          nodeStream.destroy()
          reject(err)
        })

        fileStream.on('finish', () => resolve())
        nodeStream.pipe(fileStream)
      })

      if (handle.cancelRequested) return
      if (handle.pauseRequested) {
        item.status = 'paused'
        item.speedBytesPerSec = 0
        item.etaSeconds = null
        this.emitUpdate(item, true)
        return
      }

      // Move completed .part to destinationPath
      if (fs.existsSync(item.destinationPath)) {
        await fs.promises.rm(item.destinationPath, { force: true })
      }
      await fs.promises.rename(partPath, item.destinationPath)

      item.progressPercent = 100
      item.speedBytesPerSec = 0
      item.etaSeconds = 0

      // Verify SHA-256 checksum when available
      if (item.expectedSha256) {
        item.status = 'verifying'
        this.emitUpdate(item, false)
        const computed = await computeFileSha256(item.destinationPath)
        if (computed.toLowerCase() !== item.expectedSha256.toLowerCase()) {
          throw new Error(
            `SHA-256 checksum mismatch (expected ${item.expectedSha256.slice(0, 12)}..., got ${computed.slice(0, 12)}...)`
          )
        }
        item.checksumVerified = true
      }

      // Extract archive if requested
      if (options.extractArchive && options.extractDir) {
        item.status = 'extracting'
        item.extractionPercent = 0
        this.emitUpdate(item, false)

        await this.extractArchiveWithProgress(
          handle,
          item.destinationPath,
          options.extractDir
        )
        item.extractionPercent = 100
      }

      if (options.onComplete) {
        item.status = 'installing'
        this.emitUpdate(item, false)
        await options.onComplete(item)
      }

      item.status = 'completed'
      item.completedAt = new Date().toISOString()
      this.emitUpdate(item, true)
    } catch (err: unknown) {
      if (handle.cancelRequested) return
      if (handle.pauseRequested) {
        item.status = 'paused'
        item.speedBytesPerSec = 0
        item.etaSeconds = null
        this.emitUpdate(item, true)
        return
      }
      const message = err instanceof Error ? err.message : String(err)
      item.status = 'failed'
      item.speedBytesPerSec = 0
      item.etaSeconds = null
      item.error = message
      item.completedAt = new Date().toISOString()
      this.emitUpdate(item, true)
    }
  }

  public async extractArchiveWithProgress(
    handle: ActiveTaskHandle | null,
    archivePath: string,
    extractDir: string
  ): Promise<void> {
    await fs.promises.rm(extractDir, { recursive: true, force: true })
    await fs.promises.mkdir(extractDir, { recursive: true })

    const sevenZipExe = getUnpacked7zaPath()
    if (fs.existsSync(sevenZipExe)) {
      await new Promise<void>((resolve, reject) => {
        const proc = spawn(
          sevenZipExe,
          ['x', archivePath, `-o${extractDir}`, '-y', '-bsp1'],
          { windowsHide: true }
        )
        if (handle) {
          handle.childProc = proc
        }
        let stderrText = ''

        proc.stdout?.on('data', (chunk: Buffer) => {
          const text = chunk.toString()
          const matches = text.match(/(\d{1,3})%/g)
          if (matches && matches.length > 0 && handle) {
            const lastPct = parseInt(matches[matches.length - 1], 10)
            if (!Number.isNaN(lastPct)) {
              handle.item.extractionPercent = Math.min(100, lastPct)
              this.emitUpdate(handle.item, false)
            }
          }
        })

        proc.stderr?.on('data', (chunk: Buffer) => {
          stderrText += chunk.toString()
        })

        proc.on('error', (err) => reject(err))
        proc.on('close', (code) => {
          if (code === 0) resolve()
          else reject(new Error(`Archive extraction exited with code ${code}: ${stderrText.trim()}`))
        })
      })
    } else {
      // Fallback to Windows 10/11 built-in bsdtar
      await new Promise<void>((resolve, reject) => {
        const proc = spawn('tar.exe', ['-xf', archivePath, '-C', extractDir], {
          windowsHide: true
        })
        if (handle) handle.childProc = proc
        proc.on('error', reject)
        proc.on('close', (code) => {
          if (code === 0) resolve()
          else reject(new Error(`tar extraction exited with code ${code}`))
        })
      })
    }

    // Flatten redundant single root folder if archive wrapped everything inside one folder
    await flattenSingleSubdirectory(extractDir)
  }

  private emitUpdate(item: DownloadItem, persistToStore: boolean): void {
    if (persistToStore) {
      this.store.upsertDownloadHistory({ ...item })
    }
    this.emit('updated', { ...item })
    this.emit('changed', this.getAllItems())
  }
}

export async function computeFileSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256')
    const stream = fs.createReadStream(filePath)
    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('error', reject)
    stream.on('end', () => resolve(hash.digest('hex')))
  })
}

export async function computeFileSha1(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha1')
    const stream = fs.createReadStream(filePath)
    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('error', reject)
    stream.on('end', () => resolve(hash.digest('hex')))
  })
}

export async function computeFileMd5(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('md5')
    const stream = fs.createReadStream(filePath)
    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('error', reject)
    stream.on('end', () => resolve(hash.digest('hex')))
  })
}

async function flattenSingleSubdirectory(targetDir: string): Promise<void> {
  try {
    const entries = await fs.promises.readdir(targetDir, { withFileTypes: true })
    if (entries.length === 1 && entries[0].isDirectory()) {
      const nestedDir = path.join(targetDir, entries[0].name)
      const nestedEntries = await fs.promises.readdir(nestedDir)
      for (const child of nestedEntries) {
        await fs.promises.rename(path.join(nestedDir, child), path.join(targetDir, child))
      }
      await fs.promises.rmdir(nestedDir)
    }
  } catch {
    // Safe no-op if rename collides or locked
  }
}

export async function findExecutableInDir(
  rootDir: string,
  candidates: string[]
): Promise<string | null> {
  for (const rel of candidates) {
    const candidatePath = path.join(rootDir, ...rel.split('/'))
    if (fs.existsSync(candidatePath)) return candidatePath
  }
  // Shallow recursive search up to depth 3 for candidate basenames or any .exe
  const candidateNames = new Set(candidates.map((c) => path.basename(c).toLowerCase()))
  let fallbackExe: string | null = null

  async function walk(dir: string, depth: number): Promise<string | null> {
    if (depth > 3 || !fs.existsSync(dir)) return null
    const items = await fs.promises.readdir(dir, { withFileTypes: true })
    for (const item of items) {
      const full = path.join(dir, item.name)
      if (item.isFile() && item.name.toLowerCase().endsWith('.exe')) {
        if (candidateNames.has(item.name.toLowerCase())) {
          return full
        }
        if (
          !fallbackExe &&
          !/unins|crash|helper|setup|update/i.test(item.name)
        ) {
          fallbackExe = full
        }
      }
    }
    for (const item of items) {
      if (item.isDirectory()) {
        const found = await walk(path.join(dir, item.name), depth + 1)
        if (found) return found
      }
    }
    return null
  }

  const matched = await walk(rootDir, 0)
  return matched || fallbackExe
}
