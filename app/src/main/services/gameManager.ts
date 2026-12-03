import { spawn } from 'child_process'
import { EventEmitter } from 'events'
import fs from 'fs'
import path from 'path'
import { Readable } from 'stream'
import { PORTABLE_GAMES_MANIFEST, type GameManifestDefinition } from '@shared/catalog'
import type { CatalogGame, DownloadItem } from '@shared/types'
import { CatalogResolver, type ResolvedReleaseInfo } from './catalogResolver'
import {
  computeFileMd5,
  DownloadManager,
  extractZipIntoDirectory,
  findExecutableInDir
} from './downloadManager'
import { PathManager } from './paths'
import { PortableHygieneEngine } from './portableHygiene'
import { StateStore } from './store'

const ROBLOX_PACKAGE_DIRECTORIES: Record<string, string> = {
  'RobloxApp.zip': '',
  'WebView2.zip': '',
  'redist.zip': '',
  'shaders.zip': 'shaders',
  'ssl.zip': 'ssl',
  'content-avatar.zip': 'content/avatar',
  'content-configs.zip': 'content/configs',
  'content-fonts.zip': 'content/fonts',
  'content-sky.zip': 'content/sky',
  'content-sounds.zip': 'content/sounds',
  'content-textures2.zip': 'content/textures',
  'content-models.zip': 'content/models',
  'content-textures3.zip': 'PlatformContent/pc/textures',
  'content-terrain.zip': 'PlatformContent/pc/terrain',
  'content-platform-fonts.zip': 'PlatformContent/pc/fonts',
  'content-platform-dictionaries.zip': 'PlatformContent/pc/shared_compression_dictionaries',
  'extracontent-luapackages.zip': 'ExtraContent/LuaPackages',
  'extracontent-translations.zip': 'ExtraContent/translations',
  'extracontent-models.zip': 'ExtraContent/models',
  'extracontent-textures.zip': 'ExtraContent/textures',
  'extracontent-places.zip': 'ExtraContent/places'
}

function resolveRobloxPackageSubdir(pkgName: string): string | null {
  if (pkgName === 'WebView2RuntimeInstaller.zip' || !pkgName.toLowerCase().endsWith('.zip')) {
    return null
  }
  if (pkgName in ROBLOX_PACKAGE_DIRECTORIES) {
    return ROBLOX_PACKAGE_DIRECTORIES[pkgName]
  }
  if (pkgName.startsWith('content-platform-')) {
    return `PlatformContent/pc/${pkgName.replace(/^content-platform-|\.zip$/gi, '')}`
  }
  if (pkgName.startsWith('content-')) {
    return `content/${pkgName.replace(/^content-|\.zip$/gi, '')}`
  }
  if (pkgName.startsWith('extracontent-')) {
    return `ExtraContent/${pkgName.replace(/^extracontent-|\.zip$/gi, '')}`
  }
  return ''
}

export function parseArgString(input: string): string[] {
  const args: string[] = []
  const regex = /[^\s"]+|"([^"]*)"/gi
  let match: RegExpExecArray | null
  while ((match = regex.exec(input)) !== null) {
    args.push(match[1] !== undefined ? match[1] : match[0])
  }
  return args
}

export class GameManager extends EventEmitter {
  private pathManager: PathManager
  private store: StateStore
  private resolver: CatalogResolver
  private downloads: DownloadManager
  private hygiene: PortableHygieneEngine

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

  public async getCatalogGames(forceRefresh = false): Promise<CatalogGame[]> {
    const state = this.store.getState()
    const resolvedList = await Promise.all(
      PORTABLE_GAMES_MANIFEST.map(async (manifest) => {
        const release = await this.resolver.resolveGame(manifest, forceRefresh)
        const installedRec = state.installedGames[manifest.id]
        const exeExists = installedRec ? fs.existsSync(installedRec.executablePath) : false

        const item: CatalogGame = {
          id: manifest.id,
          title: manifest.title,
          developer: manifest.developer,
          license: manifest.license,
          website: manifest.website,
          description: manifest.description,
          tags: manifest.tags,
          accentColor: manifest.accentColor,
          iconKey: manifest.iconKey,
          approxSizeLabel: manifest.approxSizeLabel,
          latestVersion: release?.version || installedRec?.version || null,
          downloadUrl: release?.downloadUrl,
          expectedSha256: release?.expectedSha256,
          installed: Boolean(installedRec),
          installedVersion: installedRec?.version,
          installDir: installedRec?.installDir,
          executablePath: installedRec?.executablePath,
          executableMissing: installedRec ? !exeExists : false,
          customArgs:
            state.gameCustomArgs[manifest.id] ??
            installedRec?.customArgs ??
            manifest.defaultArgs ??
            '',
          favorite: state.favoriteGameIds.includes(manifest.id),
          lastPlayedAt: installedRec?.lastPlayedAt
        }
        return item
      })
    )

    // Append custom portable games added by user
    for (const [id, rec] of Object.entries(state.installedGames)) {
      if (!rec.isCustom) continue
      const exeExists = fs.existsSync(rec.executablePath)
      resolvedList.push({
        id,
        title: rec.title,
        developer: rec.developer || 'Custom Portable',
        license: 'User Provided',
        website: '',
        description: rec.description || {
          en: 'User-imported portable Windows executable.',
          'pt-PT': 'Executável portátil Windows importado pelo utilizador.'
        },
        tags: ['Custom', 'Portable'],
        accentColor: '#6366f1',
        iconKey: 'gamepad',
        approxSizeLabel: 'Local',
        latestVersion: rec.version,
        installed: true,
        installedVersion: rec.version,
        installDir: rec.installDir,
        executablePath: rec.executablePath,
        executableMissing: !exeExists,
        customArgs: state.gameCustomArgs[id] ?? rec.customArgs ?? '',
        favorite: state.favoriteGameIds.includes(id),
        lastPlayedAt: rec.lastPlayedAt,
        isCustom: true
      })
    }

    return resolvedList
  }

  public async installOrUpdateGame(gameId: string): Promise<DownloadItem> {
    const manifest = PORTABLE_GAMES_MANIFEST.find((g) => g.id === gameId)
    if (!manifest) {
      throw new Error(`Unknown game manifest: ${gameId}`)
    }
    const release = await this.resolver.resolveGame(manifest, true)
    if (!release) {
      throw new Error(
        `Unable to resolve official download release for ${manifest.title}. Check your internet connection.`
      )
    }

    if (manifest.resolverType === 'roblox-cdn') {
      return this.installRobloxPortable(manifest, release)
    }

    const archiveDest = path.join(this.pathManager.getDownloadsDir(), release.fileName)
    const extractDir = path.join(this.pathManager.getGamesDir(), manifest.id)

    return this.downloads.enqueue({
      title: `${manifest.title} (${release.version})`,
      url: release.downloadUrl,
      destinationPath: archiveDest,
      extractDir,
      extractArchive: true,
      category: 'game',
      targetId: manifest.id,
      version: release.version,
      expectedSha256: release.expectedSha256,
      onComplete: async () => {
        const exePath = await findExecutableInDir(extractDir, manifest.exeCandidates)
        if (!exePath) {
          throw new Error(
            `Archive extracted to ${extractDir}, but executable (${manifest.exeCandidates.join(', ')}) was not found.`
          )
        }
        const state = this.store.getState()
        state.installedGames[manifest.id] = {
          id: manifest.id,
          title: manifest.title,
          version: release.version,
          installDir: extractDir,
          executablePath: exePath,
          customArgs: state.gameCustomArgs[manifest.id] || '',
          installedAt: new Date().toISOString(),
          lastPlayedAt: state.installedGames[manifest.id]?.lastPlayedAt
        }
        this.store.save()
        try {
          if (fs.existsSync(archiveDest)) await fs.promises.rm(archiveDest, { force: true })
        } catch {
          // Ignore
        }
        await this.hygiene.enforceStartupAndInstalledListBlock(manifest.id)
        this.emit('changed')
      }
    })
  }

  private async installRobloxPortable(
    manifest: GameManifestDefinition,
    release: ResolvedReleaseInfo
  ): Promise<DownloadItem> {
    const extractDir = path.join(this.pathManager.getGamesDir(), manifest.id)
    const taskId = `dl-roblox-${Date.now()}`

    const initialItem: Omit<DownloadItem, 'createdAt'> = {
      id: taskId,
      title: `${manifest.title} (${release.version})`,
      url: release.downloadUrl,
      destinationPath: extractDir,
      extractDir,
      category: 'game',
      targetId: manifest.id,
      version: release.version,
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
        const versionInfo = await this.resolver.resolveRoblox()
        const clientVersionUpload = versionInfo.clientVersionUpload
        const manifestUrl = `https://setup.rbxcdn.com/${clientVersionUpload}-rbxPkgManifest.txt`

        const manifestRes = await fetch(manifestUrl)
        if (!manifestRes.ok) {
          throw new Error(`Failed to fetch Roblox package manifest (HTTP ${manifestRes.status})`)
        }
        const manifestText = await manifestRes.text()
        const lines = manifestText
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)

        interface RobloxPackageEntry {
          name: string
          md5: string
          compressedSize: number
          uncompressedSize: number
          targetSubdir: string
        }

        const packages: RobloxPackageEntry[] = []
        // Line 0 is "v0", followed by 4-line blocks
        for (let i = 1; i + 3 < lines.length; i += 4) {
          const name = lines[i]
          const md5 = lines[i + 1].toLowerCase()
          const compressedSize = parseInt(lines[i + 2], 10) || 0
          const uncompressedSize = parseInt(lines[i + 3], 10) || 0
          const targetSubdir = resolveRobloxPackageSubdir(name)
          if (targetSubdir !== null) {
            packages.push({ name, md5, compressedSize, uncompressedSize, targetSubdir })
          }
        }

        if (packages.length === 0) {
          throw new Error('Roblox package manifest did not contain any extractable client packages.')
        }

        const totalBytes = packages.reduce((acc, p) => acc + p.compressedSize, 0)
        let bytesDownloaded = 0
        managed.update({ totalBytes, status: 'downloading', progressPercent: 1 })

        const tempPkgDir = path.join(
          this.pathManager.getTempDir(),
          'roblox-pkgs',
          clientVersionUpload
        )
        await fs.promises.mkdir(tempPkgDir, { recursive: true })

        // Download packages with 6 concurrent workers
        let pkgIndex = 0
        const concurrency = 6
        const workers = Array.from({ length: concurrency }, async () => {
          while (pkgIndex < packages.length) {
            if (managed.isCancelled()) throw new Error('CANCELLED')
            const current = packages[pkgIndex++]
            const pkgPath = path.join(tempPkgDir, current.name)

            // Reuse if already downloaded & MD5 matches
            if (fs.existsSync(pkgPath)) {
              try {
                const existingMd5 = (await computeFileMd5(pkgPath)).toLowerCase()
                if (existingMd5 === current.md5) {
                  bytesDownloaded += current.compressedSize
                  const elapsedSec = Math.max(0.2, (Date.now() - startTime) / 1000)
                  const speed = Math.round(bytesDownloaded / elapsedSec)
                  const pct = totalBytes > 0 ? Math.min(99, Math.round((bytesDownloaded / totalBytes) * 100)) : 50
                  managed.update({
                    bytesDownloaded,
                    speedBytesPerSec: speed,
                    etaSeconds: speed > 0 ? Math.max(0, Math.round((totalBytes - bytesDownloaded) / speed)) : null,
                    progressPercent: pct
                  })
                  continue
                }
              } catch {
                // Redownload
              }
            }

            const pkgUrl = `https://setup.rbxcdn.com/${clientVersionUpload}-${current.name}`
            const res = await fetch(pkgUrl)
            if (!res.ok || !res.body) {
              throw new Error(`Failed to download ${current.name} (HTTP ${res.status})`)
            }

            const fileStream = fs.createWriteStream(pkgPath)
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
                const pct =
                  totalBytes > 0
                    ? Math.min(99, Math.round((bytesDownloaded / totalBytes) * 100))
                    : 50
                managed.update({
                  bytesDownloaded,
                  speedBytesPerSec: speed,
                  etaSeconds:
                    speed > 0
                      ? Math.max(0, Math.round((totalBytes - bytesDownloaded) / speed))
                      : null,
                  progressPercent: pct
                })
              })
              nodeReadable.pipe(fileStream)
              nodeReadable.on('error', reject)
              fileStream.on('error', reject)
              fileStream.on('finish', () => resolve())
            })

            const actualMd5 = (await computeFileMd5(pkgPath)).toLowerCase()
            if (actualMd5 !== current.md5) {
              throw new Error(
                `MD5 checksum mismatch on ${current.name} (expected ${current.md5}, got ${actualMd5})`
              )
            }
          }
        })

        await Promise.all(workers)

        if (managed.isCancelled()) throw new Error('CANCELLED')

        // Prepare clean target portable directory
        managed.update({
          status: 'extracting',
          progressPercent: 100,
          extractionPercent: 2,
          speedBytesPerSec: 0,
          etaSeconds: null
        })

        await fs.promises.rm(extractDir, { recursive: true, force: true })
        await fs.promises.mkdir(extractDir, { recursive: true })

        for (let i = 0; i < packages.length; i++) {
          if (managed.isCancelled()) throw new Error('CANCELLED')
          const pkg = packages[i]
          const zipPath = path.join(tempPkgDir, pkg.name)
          const destSubdir = pkg.targetSubdir
            ? path.join(extractDir, ...pkg.targetSubdir.split('/'))
            : extractDir
          await extractZipIntoDirectory(zipPath, destSubdir)
          const extractPct = Math.min(99, Math.round(((i + 1) / packages.length) * 100))
          managed.update({ extractionPercent: extractPct })
        }

        // Write portable AppSettings.xml required by RobloxPlayerBeta.exe
        const appSettingsXml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<Settings>',
          '\t<ContentFolder>content</ContentFolder>',
          '\t<BaseUrl>http://www.roblox.com</BaseUrl>',
          '</Settings>',
          ''
        ].join('\r\n')
        await fs.promises.writeFile(
          path.join(extractDir, 'AppSettings.xml'),
          appSettingsXml,
          'utf8'
        )

        // Remove any Launcher/Installer executables if bundled inside RobloxApp.zip so only portable player remains
        for (const unwantedExe of ['RobloxPlayerInstaller.exe', 'RobloxPlayerLauncher.exe']) {
          const unwantedPath = path.join(extractDir, unwantedExe)
          if (fs.existsSync(unwantedPath)) {
            await fs.promises.rm(unwantedPath, { force: true }).catch(() => {})
          }
        }

        // Cleanup temporary downloaded zips
        await fs.promises.rm(tempPkgDir, { recursive: true, force: true }).catch(() => {})

        const exePath = await findExecutableInDir(extractDir, manifest.exeCandidates)
        if (!exePath) {
          throw new Error(
            `Roblox packages extracted to ${extractDir}, but RobloxPlayerBeta.exe was not found.`
          )
        }

        const state = this.store.getState()
        const defaultArgs = state.gameCustomArgs[manifest.id] || manifest.defaultArgs || '--app'
        state.gameCustomArgs[manifest.id] = defaultArgs
        state.installedGames[manifest.id] = {
          id: manifest.id,
          title: manifest.title,
          version: versionInfo.version,
          installDir: extractDir,
          executablePath: exePath,
          customArgs: defaultArgs,
          installedAt: new Date().toISOString(),
          lastPlayedAt: state.installedGames[manifest.id]?.lastPlayedAt
        }
        this.store.save()

        await this.hygiene.enforceStartupAndInstalledListBlock(manifest.id)
        managed.update({
          status: 'completed',
          progressPercent: 100,
          extractionPercent: 100
        })
        this.emit('changed')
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
      }
    })()

    return {
      ...initialItem,
      createdAt: new Date().toISOString()
    }
  }

  public async launchGame(gameId: string): Promise<void> {
    const state = this.store.getState()
    const rec = state.installedGames[gameId]
    if (!rec) {
      throw new Error('Game is not installed.')
    }
    if (!fs.existsSync(rec.executablePath)) {
      throw new Error(
        `Executable not found at "${rec.executablePath}". Please reinstall or locate the executable.`
      )
    }

    const rawArgs = state.gameCustomArgs[gameId] ?? rec.customArgs ?? (gameId === 'roblox' ? '--app' : '')
    const extraArgs = parseArgString(rawArgs)
    if (gameId === 'roblox' && extraArgs.length === 0) {
      extraArgs.push('--app')
    }
    const { env: sandboxEnv } = this.hygiene.prepareSandboxEnvironment(
      gameId,
      'portable',
      rec.executablePath
    )

    const sessionId = `game-${gameId}-${Date.now()}`
    const child = spawn(rec.executablePath, extraArgs, {
      cwd: path.dirname(rec.executablePath),
      detached: true,
      stdio: 'ignore',
      windowsHide: false,
      env: sandboxEnv
    })
    this.emit('session-start', {
      id: sessionId,
      kind: 'game' as const,
      title: rec.title,
      subtitle: rec.version ? `v${rec.version} • Zero-Trace Sandbox` : 'Zero-Trace Sandbox'
    })
    child.once('close', () => {
      this.emit('session-end', sessionId)
      void this.hygiene.enforceStartupAndInstalledListBlock(gameId)
    })
    child.unref()

    rec.lastPlayedAt = new Date().toISOString()
    this.store.recordActivity({
      kind: 'game',
      targetId: rec.id,
      title: rec.title,
      subtitle: `v${rec.version}`
    })
    this.store.save()
    this.emit('changed')
  }

  public async uninstallGame(gameId: string): Promise<void> {
    const state = this.store.getState()
    const rec = state.installedGames[gameId]
    if (!rec) return

    await this.hygiene.wipeTargetTraces(gameId, {
      installDir: rec.isCustom ? undefined : rec.installDir,
      executablePath: rec.executablePath,
      killProcesses: true
    })

    delete state.installedGames[gameId]
    state.recentActivity = state.recentActivity.filter(
      (a) => !(a.kind === 'game' && a.targetId === gameId)
    )
    this.store.save()
    this.emit('changed')
  }

  public setCustomArgs(gameId: string, customArgs: string): void {
    const state = this.store.getState()
    state.gameCustomArgs[gameId] = customArgs
    if (state.installedGames[gameId]) {
      state.installedGames[gameId].customArgs = customArgs
    }
    this.store.save()
    this.emit('changed')
  }

  public relocateExecutable(gameId: string, exePath: string): void {
    const state = this.store.getState()
    const rec = state.installedGames[gameId]
    if (!rec) throw new Error('Game record not found')
    if (!fs.existsSync(exePath)) throw new Error('Selected executable does not exist')
    rec.executablePath = exePath
    rec.installDir = path.dirname(exePath)
    this.store.save()
    this.emit('changed')
  }

  public addCustomPortableGame(title: string, executablePath: string, customArgs = ''): void {
    if (!fs.existsSync(executablePath)) {
      throw new Error('Selected executable file was not found.')
    }
    const id = `custom-game-${Date.now()}`
    const state = this.store.getState()
    state.installedGames[id] = {
      id,
      title: title.trim() || path.basename(executablePath, '.exe'),
      version: 'Portable',
      installDir: path.dirname(executablePath),
      executablePath,
      customArgs,
      installedAt: new Date().toISOString(),
      isCustom: true
    }
    if (customArgs) {
      state.gameCustomArgs[id] = customArgs
    }
    this.store.save()
    this.emit('changed')
  }
}
