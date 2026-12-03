import { spawn } from 'child_process'
import crypto from 'crypto'
import { EventEmitter } from 'events'
import fs from 'fs'
import path from 'path'
import { EMULATORS_MANIFEST, type EmulatorManifestDefinition } from '@shared/catalog'
import type {
  CatalogEmulator,
  DownloadItem,
  EmulatorId,
  HomebrewGameHit,
  HomebrewSearchParams,
  HomebrewSearchResponse,
  RomEntry
} from '@shared/types'
import { CatalogResolver } from './catalogResolver'
import { DownloadManager, findExecutableInDir, getUnpacked7zaPath } from './downloadManager'
import { PathManager } from './paths'
import { PortableHygieneEngine } from './portableHygiene'
import { StateStore } from './store'

const USER_AGENT = 'EDU.RIP-Desktop-Hub/1.0 (Windows NT 10.0; Win64; x64)'
const SWITCH_HB_REPO_URL = 'https://switch.cdn.fortheusers.org/repo.json'
const SWITCH_HB_BASE = 'https://switch.cdn.fortheusers.org'
const HH3_API_BASE = 'https://hh3.gbdev.io'

interface SwitchHbRawPackage {
  name: string
  title?: string
  description?: string
  author?: string
  version?: string
  license?: string
  url?: string
  category?: string
  binary?: string
  filesize?: number
  sha256?: string
  app_dls?: number
}

function detectEmulatorFromExtension(filePath: string): EmulatorId {
  const ext = path.extname(filePath).toLowerCase()
  if (ext === '.nsp' || ext === '.xci' || ext === '.nro' || ext === '.nca' || ext === '.nso') {
    return 'eden'
  }
  if (ext === '.gba' || ext === '.gb' || ext === '.gbc') return 'mgba'
  if (ext === '.nds' || ext === '.dsi' || ext === '.ids') return 'melonds'
  if (ext === '.sfc' || ext === '.smc' || ext === '.fig' || ext === '.swc') return 'snes9x'
  if (ext === '.chd' || ext === '.cue' || ext === '.bin' || ext === '.iso' || ext === '.pbp' || ext === '.m3u') {
    return 'duckstation'
  }
  return 'mgba'
}

function cleanRomTitle(fileName: string): string {
  const base = path.basename(fileName, path.extname(fileName))
  const stripped = base
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s*\[[^\]]*\]/g, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return stripped || base
}

export class EmulatorManager extends EventEmitter {
  private pathManager: PathManager
  private store: StateStore
  private resolver: CatalogResolver
  private downloads: DownloadManager
  private hygiene: PortableHygieneEngine
  private switchHbCache: { packages: SwitchHbRawPackage[]; expiresAt: number } | null = null

  constructor(
    pathManager: PathManager,
    store: StateStore,
    resolver: CatalogResolver,
    downloads: DownloadManager,
    hygiene?: PortableHygieneEngine
  ) {
    super()
    this.pathManager = pathManager
    this.store = store
    this.resolver = resolver
    this.downloads = downloads
    this.hygiene = hygiene || new PortableHygieneEngine(pathManager)
  }

  public getSavesDir(id: EmulatorId): string {
    if (id === 'eden') {
      const rec = this.store.getState().installedEmulators['eden']
      if (rec?.executablePath && fs.existsSync(rec.executablePath)) {
        const userDir = path.join(path.dirname(rec.executablePath), 'user')
        fs.mkdirSync(userDir, { recursive: true })
        return userDir
      }
    }
    const dir = path.join(this.pathManager.getEmulatorSavesDir(), id)
    fs.mkdirSync(dir, { recursive: true })
    return dir
  }

  public async getCatalogEmulators(forceRefresh = false): Promise<CatalogEmulator[]> {
    const state = this.store.getState()
    const resolvedList = await Promise.all(
      EMULATORS_MANIFEST.map(async (m) => ({
        manifest: m,
        release: await this.resolver.resolveEmulator(m, forceRefresh)
      }))
    )

    return resolvedList.map(({ manifest, release }) => {
      const rec = state.installedEmulators[manifest.id]
      const exeExists = Boolean(rec && fs.existsSync(rec.executablePath))
      return {
        id: manifest.id,
        name: manifest.name,
        consoleName: manifest.consoleName,
        consoleShort: manifest.consoleShort,
        developer: manifest.developer,
        license: manifest.license,
        website: manifest.website,
        description: manifest.description,
        extensions: manifest.extensions,
        accentColor: manifest.accentColor,
        approxSizeLabel: manifest.approxSizeLabel,
        latestVersion: release?.version || null,
        installed: Boolean(rec && exeExists),
        installedVersion: rec?.version,
        installDir: rec?.installDir,
        executablePath: rec?.executablePath,
        savesDir: this.getSavesDir(manifest.id)
      }
    })
  }

  public async installEmulator(id: EmulatorId): Promise<DownloadItem> {
    const manifest: EmulatorManifestDefinition | undefined = EMULATORS_MANIFEST.find(
      (m) => m.id === id
    )
    if (!manifest) {
      throw new Error(`Unknown emulator: ${id}`)
    }

    const release = await this.resolver.resolveEmulator(manifest, true)
    if (!release) {
      throw new Error(`Could not resolve latest release for ${manifest.name} from GitHub.`)
    }

    const destPath = path.join(this.pathManager.getDownloadsDir(), release.fileName)
    const extractDir = path.join(this.pathManager.getEmulatorsDir(), manifest.id)
    const savesDir = this.getSavesDir(manifest.id)

    return this.downloads.enqueue({
      title: `${manifest.name} (${manifest.consoleShort} Emulator v${release.version})`,
      url: release.downloadUrl,
      destinationPath: destPath,
      extractDir,
      extractArchive: true,
      category: 'emulator',
      targetId: `emu-${manifest.id}`,
      version: release.version,
      expectedSha256: release.expectedSha256,
      onComplete: async () => {
        const exePath = await findExecutableInDir(extractDir, manifest.exeCandidates)
        if (!exePath) {
          throw new Error(
            `Extracted ${manifest.name} into ${extractDir}, but executable was not found.`
          )
        }

        const exeDir = path.dirname(exePath)
        if (manifest.portableUserDir) {
          try {
            // Eden / yuzu-derived emulators automatically run 100% portably when a 'user/' folder exists next to eden.exe
            const userDir = path.join(exeDir, 'user')
            await fs.promises.mkdir(path.join(userDir, 'keys'), { recursive: true })
            await fs.promises.mkdir(path.join(userDir, 'nand'), { recursive: true })
            await fs.promises.mkdir(path.join(userDir, 'sdmc'), { recursive: true })
          } catch {
            // Ignore folder creation error
          }
        }
        if (manifest.portableMarkerFile) {
          try {
            const markerPath = path.join(exeDir, manifest.portableMarkerFile)
            if (manifest.id === 'mgba') {
              const iniContent = `[ports.qt]\nsavegamePath=${savesDir.replace(/\\/g, '/')}\nsavestatePath=${savesDir.replace(/\\/g, '/')}\n`
              await fs.promises.writeFile(markerPath, iniContent, 'utf-8')
            } else {
              await fs.promises.writeFile(markerPath, 'EDU.RIP Portable Mode\n', 'utf-8')
            }
          } catch {
            // Ignore marker write error
          }
        }

        const state = this.store.getState()
        state.installedEmulators[manifest.id] = {
          id: manifest.id,
          name: manifest.name,
          version: release.version,
          installDir: extractDir,
          executablePath: exePath,
          installedAt: new Date().toISOString(),
          lastPlayedAt: state.installedEmulators[manifest.id]?.lastPlayedAt
        }
        this.store.save()

        try {
          if (fs.existsSync(destPath)) await fs.promises.rm(destPath, { force: true })
        } catch {
          // Ignore
        }
        await this.hygiene.enforceStartupAndInstalledListBlock(manifest.id)
        this.emit('changed')
      }
    })
  }

  public async uninstallEmulator(id: EmulatorId): Promise<void> {
    const state = this.store.getState()
    const rec = state.installedEmulators[id]
    if (rec?.installDir && fs.existsSync(rec.installDir)) {
      await this.hygiene.wipeTargetTraces(id, {
        installDir: rec.installDir,
        executablePath: rec.executablePath,
        killProcesses: true
      })
    }
    delete state.installedEmulators[id]
    this.store.save()
    this.emit('changed')
  }

  public getRoms(): RomEntry[] {
    const state = this.store.getState()
    return state.roms.filter((r) => fs.existsSync(r.filePath))
  }

  public async importRoms(
    filePaths: string[],
    copyToVault = true,
    overrideEmulatorId?: EmulatorId
  ): Promise<RomEntry[]> {
    const state = this.store.getState()
    const added: RomEntry[] = []

    for (const srcPath of filePaths) {
      if (!srcPath || !fs.existsSync(srcPath)) continue
      const stat = await fs.promises.stat(srcPath)
      if (!stat.isFile()) continue

      const emulatorId = overrideEmulatorId || detectEmulatorFromExtension(srcPath)
      const manifest = EMULATORS_MANIFEST.find((m) => m.id === emulatorId) || EMULATORS_MANIFEST[0]
      const fileName = path.basename(srcPath)

      let finalPath = srcPath
      if (copyToVault) {
        const consoleDir = path.join(this.pathManager.getRomsDir(), emulatorId)
        await fs.promises.mkdir(consoleDir, { recursive: true })
        finalPath = path.join(consoleDir, fileName)
        if (path.resolve(srcPath) !== path.resolve(finalPath)) {
          await fs.promises.copyFile(srcPath, finalPath)
        }
      }

      const existing = state.roms.find(
        (r) => path.resolve(r.filePath).toLowerCase() === path.resolve(finalPath).toLowerCase()
      )
      if (existing) {
        existing.emulatorId = emulatorId
        existing.consoleShort = manifest.consoleShort
        existing.sizeBytes = stat.size
        added.push(existing)
        continue
      }

      const entry: RomEntry = {
        id: `rom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: cleanRomTitle(fileName),
        emulatorId,
        consoleShort: manifest.consoleShort,
        filePath: finalPath,
        fileName,
        sizeBytes: stat.size,
        copiedToVault: copyToVault,
        addedAt: new Date().toISOString()
      }
      state.roms.unshift(entry)
      added.push(entry)
    }

    this.store.save()
    this.emit('changed')
    return added
  }

  public async removeRom(romId: string, deleteFile = false): Promise<void> {
    const state = this.store.getState()
    const idx = state.roms.findIndex((r) => r.id === romId)
    if (idx < 0) return
    const [removed] = state.roms.splice(idx, 1)
    if (deleteFile && removed.copiedToVault && fs.existsSync(removed.filePath)) {
      try {
        await fs.promises.rm(removed.filePath, { force: true })
      } catch {
        // Ignore
      }
    }
    this.store.save()
    this.emit('changed')
  }

  public async launchEmulator(id: EmulatorId, romId?: string): Promise<void> {
    const state = this.store.getState()
    const rec = state.installedEmulators[id]
    if (!rec || !fs.existsSync(rec.executablePath)) {
      const manifest = EMULATORS_MANIFEST.find((m) => m.id === id)
      throw new Error(
        `${manifest?.name || id} is not installed yet. Click Install first to bootstrap it portably.`
      )
    }

    let rom: RomEntry | undefined
    const args: string[] = []
    if (romId) {
      rom = state.roms.find((r) => r.id === romId)
      if (!rom || !fs.existsSync(rom.filePath)) {
        throw new Error('ROM file not found on disk (if stored on USB, check drive connection).')
      }
      if (id === 'duckstation') {
        args.push('-batch', '--', rom.filePath)
      } else {
        args.push(rom.filePath)
      }
    }

    const { env: sandboxEnv } = this.hygiene.prepareSandboxEnvironment(
      id,
      'portable',
      rec.executablePath
    )
    const child = spawn(rec.executablePath, args, {
      cwd: path.dirname(rec.executablePath),
      env: sandboxEnv,
      detached: true,
      stdio: 'ignore'
    })

    const sessionId = `emu-${id}-${Date.now()}`
    const title = rom ? rom.title : rec.name
    const subtitle = rom ? `${rec.name} (${rom.consoleShort}) • Portable` : `Retro Emulator • Portable`

    this.emit('session-start', {
      id: sessionId,
      kind: 'game' as const,
      title,
      subtitle
    })

    child.once('exit', () => {
      this.emit('session-end', sessionId)
      void this.hygiene.enforceStartupAndInstalledListBlock(id)
    })
    child.once('error', () => {
      this.emit('session-end', sessionId)
    })
    child.unref()

    const now = new Date().toISOString()
    rec.lastPlayedAt = now
    if (rom) rom.lastPlayedAt = now
    this.store.recordActivity({
      targetId: rom ? rom.id : id,
      title,
      kind: 'game',
      subtitle
    })
    this.store.save()
    this.emit('changed')
  }

  // ==================== CLIENT-SIDE LEGAL HOMEBREW GAME LIBRARY FETCHER ====================

  public async searchHomebrewGames(
    params: HomebrewSearchParams
  ): Promise<HomebrewSearchResponse> {
    const query = (params.query || '').trim().toLowerCase()
    const limit = Math.min(Math.max(params.limit || 18, 1), 36)
    const page = Math.max(params.page || 1, 1)

    if (params.platform === 'switch') {
      const pkgs = await this.fetchSwitchHomebrewCatalog()
      const filtered = pkgs.filter((p) => {
        if ((p.category || '').toLowerCase() !== 'game') return false
        if (!p.name) return false
        if (!query) return true
        const hay = `${p.title || ''} ${p.name} ${p.author || ''} ${p.description || ''}`.toLowerCase()
        return hay.includes(query)
      })
      filtered.sort((a, b) => (b.app_dls || 0) - (a.app_dls || 0))
      const slice = filtered.slice((page - 1) * limit, page * limit)

      const hits: HomebrewGameHit[] = slice.map((p) => ({
        id: `switch-hb:${p.name}`,
        title: (p.title || p.name).trim(),
        author: p.author || 'Switch Homebrew Community',
        description: p.description || 'Open-source Nintendo Switch homebrew game (.nro)',
        platform: 'switch',
        consoleShort: 'NSW',
        emulatorId: 'eden',
        license: p.license || 'Open Source',
        version: p.version || '1.0',
        downloadUrl: `${SWITCH_HB_BASE}/zips/${encodeURIComponent(p.name)}.zip`,
        fileName: `${p.name}.zip`,
        isZip: true,
        binaryHint: p.binary,
        iconUrl: `${SWITCH_HB_BASE}/packages/${encodeURIComponent(p.name)}/icon.png`,
        sizeBytes: p.filesize ? p.filesize * 1024 : undefined,
        sha256: p.sha256?.toLowerCase(),
        sourceName: 'Switch Homebrew App Store (ForTheUsers)',
        websiteUrl: p.url || `https://apps.fortheusers.org/switch/${encodeURIComponent(p.name)}`
      }))

      return {
        hits,
        totalHits: filtered.length,
        sourceName: 'Switch Homebrew App Store (ForTheUsers)'
      }
    }

    // GBA / GBC / GB — Homebrew Hub v3 (hh3.gbdev.io, official open-source gbdev database)
    const platformParam = params.platform.toUpperCase()
    const url = new URL(`${HH3_API_BASE}/api/search`)
    url.searchParams.set('platform', platformParam)
    url.searchParams.set('typetag', 'game')
    url.searchParams.set('results', String(limit))
    url.searchParams.set('page', String(page))
    if (query) url.searchParams.set('q', query)

    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' }
    })
    if (!res.ok) {
      throw new Error(`Homebrew Hub API returned HTTP ${res.status}`)
    }
    const json = (await res.json()) as {
      results?: number
      entries?: Array<{
        slug: string
        title?: string
        developer?: string | { name?: string } | Array<{ name?: string }>
        description?: string
        platform?: string
        commercial?: boolean
        gameLicense?: string
        date?: string
        repository?: string
        basepath?: string
        screenshots?: string[]
        files?: Array<{ default?: boolean; filename?: string; playable?: boolean }>
      }>
    }

    const hits: HomebrewGameHit[] = []
    for (const e of json.entries || []) {
      if (e.commercial) continue
      const playableFile =
        e.files?.find((f) => f.default && f.playable && f.filename) ||
        e.files?.find((f) => f.playable && f.filename) ||
        e.files?.find((f) => f.filename && /\.(gba|gbc|gb)$/i.test(f.filename))
      if (!playableFile?.filename || !e.basepath || !e.slug) continue

      const devName =
        typeof e.developer === 'string'
          ? e.developer
          : Array.isArray(e.developer)
            ? e.developer.map((d) => d.name).filter(Boolean).join(', ')
            : e.developer?.name || 'Indie Homebrew Dev'

      const baseStatic = `${HH3_API_BASE}/static/${e.basepath}/entries/${encodeURIComponent(e.slug)}`
      const shot = e.screenshots?.[0]
      hits.push({
        id: `hh3:${e.slug}`,
        title: (e.title || e.slug).trim(),
        author: devName,
        description: e.description || `Free open-source ${platformParam} homebrew game.`,
        platform: params.platform,
        consoleShort: platformParam,
        emulatorId: 'mgba',
        license: e.gameLicense || 'Free Homebrew',
        version: e.date || 'Release',
        downloadUrl: `${baseStatic}/${encodeURIComponent(playableFile.filename)}`,
        fileName: playableFile.filename,
        isZip: playableFile.filename.toLowerCase().endsWith('.zip'),
        iconUrl: shot ? `${baseStatic}/${encodeURIComponent(shot)}` : null,
        sourceName: 'Homebrew Hub (gbdev.io)',
        websiteUrl: e.repository || `https://hh.gbdev.io/game/${encodeURIComponent(e.slug)}`
      })
    }

    return {
      hits,
      totalHits: json.results || hits.length,
      sourceName: 'Homebrew Hub (gbdev.io)'
    }
  }

  private async fetchSwitchHomebrewCatalog(): Promise<SwitchHbRawPackage[]> {
    if (this.switchHbCache && this.switchHbCache.expiresAt > Date.now()) {
      return this.switchHbCache.packages
    }
    const res = await fetch(SWITCH_HB_REPO_URL, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' }
    })
    if (!res.ok) {
      throw new Error(`Switch Homebrew App Store returned HTTP ${res.status}`)
    }
    const json = (await res.json()) as { packages?: SwitchHbRawPackage[] }
    const packages = Array.isArray(json.packages) ? json.packages : []
    this.switchHbCache = { packages, expiresAt: Date.now() + 10 * 60 * 1000 }
    return packages
  }

  public async installHomebrewGame(hit: HomebrewGameHit): Promise<RomEntry> {
    // Strictly allow downloads only from verified official open-source homebrew hosts
    const allowed =
      hit.downloadUrl.startsWith(`${SWITCH_HB_BASE}/`) ||
      hit.downloadUrl.startsWith(`${HH3_API_BASE}/static/`)
    if (!allowed) {
      throw new Error('Blocked unsupported game source URL.')
    }

    const res = await fetch(hit.downloadUrl, {
      headers: { 'User-Agent': USER_AGENT }
    })
    if (!res.ok) {
      throw new Error(`Failed to fetch "${hit.title}" (HTTP ${res.status})`)
    }
    const buf = Buffer.from(await res.arrayBuffer())

    if (hit.sha256) {
      const actual = crypto.createHash('sha256').update(buf).digest('hex').toLowerCase()
      if (actual !== hit.sha256.toLowerCase()) {
        throw new Error(`SHA-256 verification failed for "${hit.title}".`)
      }
    }

    const consoleDir = path.join(this.pathManager.getRomsDir(), hit.emulatorId)
    await fs.promises.mkdir(consoleDir, { recursive: true })

    let finalRomPath = ''
    let finalFileName = path.basename(hit.fileName)

    if (hit.isZip) {
      const safeSlug = hit.id.replace(/[^a-zA-Z0-9_-]/g, '_')
      const extractDir = path.join(consoleDir, safeSlug)
      await fs.promises.mkdir(extractDir, { recursive: true })
      const tempZip = path.join(this.pathManager.getTempDir(), `${safeSlug}-${Date.now()}.zip`)
      await fs.promises.writeFile(tempZip, buf)
      try {
        await extractZipWith7za(tempZip, extractDir)
      } finally {
        await fs.promises.rm(tempZip, { force: true }).catch(() => {})
      }

      // Locate playable binary (.nro for Switch, or .gba/.gbc/.gb)
      const expectedExts =
        hit.emulatorId === 'eden' ? ['.nro', '.nsp', '.xci', '.nso'] : ['.gba', '.gbc', '.gb']
      const found = await findFirstFileWithExtensions(extractDir, expectedExts, hit.binaryHint)
      if (!found) {
        throw new Error(
          `Downloaded "${hit.title}", but no playable ${expectedExts.join('/')} file was found inside archive.`
        )
      }
      finalRomPath = found
      finalFileName = path.basename(found)
    } else {
      finalRomPath = path.join(consoleDir, finalFileName)
      await fs.promises.writeFile(finalRomPath, buf)
    }

    const stat = await fs.promises.stat(finalRomPath)
    const state = this.store.getState()
    const existing = state.roms.find(
      (r) => path.resolve(r.filePath).toLowerCase() === path.resolve(finalRomPath).toLowerCase()
    )
    if (existing) {
      existing.title = hit.title
      existing.sizeBytes = stat.size
      this.store.save()
      this.emit('changed')
      return existing
    }

    const entry: RomEntry = {
      id: `rom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: hit.title,
      emulatorId: hit.emulatorId,
      consoleShort: hit.consoleShort,
      filePath: finalRomPath,
      fileName: finalFileName,
      sizeBytes: stat.size,
      copiedToVault: true,
      addedAt: new Date().toISOString()
    }
    state.roms.unshift(entry)
    this.store.save()
    this.emit('changed')
    return entry
  }
}

async function extractZipWith7za(archivePath: string, extractDir: string): Promise<void> {
  const sevenZip = getUnpacked7zaPath()
  if (!fs.existsSync(sevenZip)) {
    throw new Error('Portable 7-Zip extractor (7za.exe) was not found.')
  }
  await new Promise<void>((resolve, reject) => {
    const proc = spawn(sevenZip, ['x', archivePath, `-o${extractDir}`, '-y'], {
      windowsHide: true
    })
    let stderr = ''
    proc.stderr?.on('data', (c: Buffer) => {
      stderr += c.toString()
    })
    proc.on('error', reject)
    proc.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`7za extraction exited with code ${code}: ${stderr.trim()}`))
    })
  })
}

async function findFirstFileWithExtensions(
  rootDir: string,
  extensions: string[],
  binaryHint?: string
): Promise<string | null> {
  if (binaryHint) {
    const cleanRel = binaryHint.replace(/^[/\\]+/, '')
    const direct = path.join(rootDir, cleanRel)
    if (fs.existsSync(direct)) return direct
  }
  const queue = [rootDir]
  while (queue.length > 0) {
    const cur = queue.shift()!
    let entries: fs.Dirent[] = []
    try {
      entries = await fs.promises.readdir(cur, { withFileTypes: true })
    } catch {
      continue
    }
    for (const e of entries) {
      const full = path.join(cur, e.name)
      if (e.isDirectory()) {
        queue.push(full)
      } else if (e.isFile()) {
        const ext = path.extname(e.name).toLowerCase()
        if (extensions.includes(ext)) return full
      }
    }
  }
  return null
}
