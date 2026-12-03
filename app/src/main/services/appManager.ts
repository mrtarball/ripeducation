import { spawn } from 'child_process'
import { EventEmitter } from 'events'
import fs from 'fs'
import path from 'path'
import { Readable } from 'stream'
import { APPLICATIONS_MANIFEST, type AppManifestDefinition } from '@shared/catalog'
import type { AppLanguage, CatalogApp, DownloadItem, InstallMethod } from '@shared/types'
import { CatalogResolver, type ResolvedReleaseInfo } from './catalogResolver'
import { DownloadManager, findExecutableInDir, getUnpacked7zaPath } from './downloadManager'
import { parseArgString } from './gameManager'
import { extractMsiZeroAdmin } from './msiExtractor'
import { PathManager } from './paths'
import { HygieneSweepResult, PortableHygieneEngine } from './portableHygiene'
import { StateStore } from './store'

function getPerUserDiscordPaths(): {
  installDir: string
  updateExe: string
  detectedVersion: string | null
} | null {
  const localAppData = process.env.LOCALAPPDATA
  if (!localAppData) return null
  const discordDir = path.join(localAppData, 'Discord')
  const updateExe = path.join(discordDir, 'Update.exe')
  if (!fs.existsSync(updateExe)) return null

  try {
    const entries = fs.readdirSync(discordDir, { withFileTypes: true })
    const appDirs = entries
      .filter((e) => e.isDirectory() && e.name.startsWith('app-'))
      .map((e) => e.name)
      .sort()
      .reverse()
    for (const dirName of appDirs) {
      const candidateExe = path.join(discordDir, dirName, 'Discord.exe')
      if (fs.existsSync(candidateExe)) {
        return {
          installDir: discordDir,
          updateExe,
          detectedVersion: dirName.replace(/^app-/, '')
        }
      }
    }
  } catch {
    // Ignore read error
  }
  return null
}

function getLocalAppDataSteamPaths(appsDir: string): {
  installDir: string
  executablePath: string
} | null {
  const candidates = [path.join(appsDir, 'steam', 'steam.exe')]
  if (process.env.LOCALAPPDATA) {
    candidates.push(path.join(process.env.LOCALAPPDATA, 'Steam', 'steam.exe'))
  }
  for (const exePath of candidates) {
    if (fs.existsSync(exePath)) {
      return {
        installDir: path.dirname(exePath),
        executablePath: exePath
      }
    }
  }
  return null
}

export function isWindowsPermissionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const e = err as NodeJS.ErrnoException
  const msg = String(e.message || '')
  return (
    e.code === 'EACCES' ||
    e.code === 'EPERM' ||
    e.code === 'UNKNOWN' ||
    e.errno === -4092 ||
    e.errno === -4048 ||
    e.errno === 740 ||
    /740|elevation|administrator|permission|access is denied|acesso negado/i.test(msg)
  )
}

function formatSteamPermissionMessage(
  lang: AppLanguage,
  phase: 'install' | 'launch',
  rawDetail?: string
): string {
  const suffix = rawDetail ? ` (${rawDetail})` : ''
  if (phase === 'install') {
    return lang === 'pt-PT'
      ? `A instalação ou atualização da Steam em %LOCALAPPDATA% falhou por falta de permissões de administrador no Windows${suffix}. O instalador oficial da Steam exige elevação (UAC) e o EDU.RIP nunca pede acesso de administrador silenciosamente.`
      : `Steam installation or update in %LOCALAPPDATA% failed due to Windows administrator permissions${suffix}. The official Steam installer requires elevation (UAC), and EDU.RIP never silently requests administrator access.`
  }
  return lang === 'pt-PT'
    ? `Não foi possível iniciar ou atualizar a Steam sem permissões de administrador${suffix}. O EDU.RIP nunca pede acesso de administrador silenciosamente.`
    : `Steam could not launch or update without administrator permissions${suffix}. EDU.RIP never silently requests administrator access.`
}

export class AppManager extends EventEmitter {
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
    this.syncDetectedPerUserApps()
    void this.hygiene.enforceStartupAndInstalledListBlock()
  }

  public getHygieneEngine(): PortableHygieneEngine {
    return this.hygiene
  }

  public async sweepAllAppTraces(): Promise<HygieneSweepResult> {
    const installedIds = Object.keys(this.store.getState().installedApps)
    return this.hygiene.sweepAllTraces(installedIds)
  }

  public syncDetectedPerUserApps(): void {
    const state = this.store.getState()
    const discordInfo = getPerUserDiscordPaths()
    if (discordInfo && !state.installedApps['discord']) {
      state.installedApps['discord'] = {
        id: 'discord',
        name: 'Discord',
        version: discordInfo.detectedVersion || 'Installed',
        installMethod: 'per-user',
        installDir: discordInfo.installDir,
        executablePath: discordInfo.updateExe,
        uninstallerPath: discordInfo.updateExe,
        customArgs: state.appCustomArgs['discord'] || '',
        installedAt: new Date().toISOString()
      }
      this.store.save()
    } else if (discordInfo && state.installedApps['discord'] && discordInfo.detectedVersion) {
      state.installedApps['discord'].version = discordInfo.detectedVersion
    }

    const steamInfo = getLocalAppDataSteamPaths(this.pathManager.getAppsDir())
    if (steamInfo && !state.installedApps['steam']) {
      state.installedApps['steam'] = {
        id: 'steam',
        name: 'Steam',
        version: 'Official',
        installMethod: 'per-user',
        installDir: steamInfo.installDir,
        executablePath: steamInfo.executablePath,
        customArgs: state.appCustomArgs['steam'] || '',
        installedAt: new Date().toISOString()
      }
      this.store.save()
    }
  }

  public async getCatalogApps(forceRefresh = false): Promise<CatalogApp[]> {
    this.syncDetectedPerUserApps()
    const state = this.store.getState()

    const list = await Promise.all(
      APPLICATIONS_MANIFEST.map(async (manifest) => {
        const release = await this.resolver.resolveApp(manifest, forceRefresh)
        const rec = state.installedApps[manifest.id]
        const exeExists = rec ? fs.existsSync(rec.executablePath) : false

        const appItem: CatalogApp = {
          id: manifest.id,
          name: manifest.name,
          publisher: manifest.publisher,
          website: manifest.website,
          license: manifest.license,
          category: manifest.category,
          description: manifest.description,
          accentColor: manifest.accentColor,
          iconKey: manifest.iconKey,
          supportedMethods: manifest.supportedMethods,
          preferredMethod: manifest.preferredMethod,
          latestVersion: release?.version || rec?.version || null,
          installed: Boolean(rec),
          installedVersion: rec?.version,
          installMethod: rec?.installMethod || manifest.preferredMethod,
          installDir: rec?.installDir,
          executablePath: rec?.executablePath,
          executableMissing: rec ? !exeExists : false,
          uninstallerPath: rec?.uninstallerPath,
          customArgs:
            state.appCustomArgs[manifest.id] ?? rec?.customArgs ?? manifest.defaultArgs ?? '',
          installedAt: rec?.installedAt,
          lastOpenedAt: rec?.lastOpenedAt
        }
        return appItem
      })
    )

    // Append custom user-registered apps
    for (const [id, rec] of Object.entries(state.installedApps)) {
      if (!rec.isCustom) continue
      const exeExists = fs.existsSync(rec.executablePath)
      list.push({
        id,
        name: rec.name,
        publisher: rec.publisher || 'User Application',
        website: '',
        license: 'Custom',
        category: 'Custom',
        description: rec.description || {
          en: 'User-configured Windows application.',
          'pt-PT': 'Aplicação Windows configurada pelo utilizador.'
        },
        accentColor: '#ff6b2b',
        iconKey: 'app',
        supportedMethods: [rec.installMethod],
        preferredMethod: rec.installMethod,
        latestVersion: rec.version,
        installed: true,
        installedVersion: rec.version,
        installMethod: rec.installMethod,
        installDir: rec.installDir,
        executablePath: rec.executablePath,
        executableMissing: !exeExists,
        customArgs: state.appCustomArgs[id] ?? rec.customArgs ?? '',
        installedAt: rec.installedAt,
        lastOpenedAt: rec.lastOpenedAt,
        isCustom: true
      })
    }

    return list
  }

  public async installOrUpdateApp(
    appId: string,
    requestedMethod?: InstallMethod
  ): Promise<DownloadItem> {
    const manifest = APPLICATIONS_MANIFEST.find((a) => a.id === appId)
    if (!manifest) {
      throw new Error(`Unknown application manifest: ${appId}`)
    }

    const method =
      requestedMethod && manifest.supportedMethods.includes(requestedMethod)
        ? requestedMethod
        : manifest.preferredMethod

    const release = await this.resolver.resolveApp(manifest, true)
    if (!release) {
      throw new Error(
        `Could not resolve official download package for ${manifest.name}. Please verify your connection.`
      )
    }

    const destPath = path.join(this.pathManager.getDownloadsDir(), release.fileName)

    if (manifest.id === 'epic-games') {
      return this.installEpicGamesPortable(manifest, release)
    }

    if (method === 'portable') {
      const extractDir = path.join(this.pathManager.getAppsDir(), manifest.id)
      return this.downloads.enqueue({
        title: `${manifest.name} (${release.version} Portable)`,
        url: release.downloadUrl,
        destinationPath: destPath,
        extractDir,
        extractArchive: true,
        category: 'app',
        targetId: manifest.id,
        version: release.version,
        expectedSha256: release.expectedSha256,
        onComplete: async () => {
          const exePath = await findExecutableInDir(extractDir, manifest.exeCandidates)
          if (!exePath) {
            throw new Error(
              `Extracted ${manifest.name} into ${extractDir}, but executable was not found.`
            )
          }
          // Configure true portable markers for OBS Studio and VSCodium
          if (manifest.id === 'obs-studio') {
            try {
              const obsRoot = path.dirname(path.dirname(path.dirname(exePath)))
              const markerRoot = fs.existsSync(path.join(obsRoot, 'bin')) ? obsRoot : extractDir
              await fs.promises.writeFile(
                path.join(markerRoot, 'portable_mode.txt'),
                'EDU.RIP Zero-Trace Portable Mode\n',
                'utf-8'
              )
            } catch {
              // Ignore
            }
          } else if (manifest.id === 'vscodium') {
            try {
              await fs.promises.mkdir(path.join(path.dirname(exePath), 'data'), { recursive: true })
            } catch {
              // Ignore
            }
          }
          const state = this.store.getState()
          state.installedApps[manifest.id] = {
            id: manifest.id,
            name: manifest.name,
            version: release.version,
            installMethod: 'portable',
            installDir: extractDir,
            executablePath: exePath,
            customArgs: state.appCustomArgs[manifest.id] || '',
            installedAt: new Date().toISOString(),
            lastOpenedAt: state.installedApps[manifest.id]?.lastOpenedAt
          }
          this.store.save()
          // Remove installer archive & block startup / installed-apps registration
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

    // Official Steam installer targeting a user-writable directory inside %LOCALAPPDATA%
    // without requesting elevation, and detecting permission failures honestly.
    if (manifest.id === 'steam') {
      const steamInstallDir = path.join(this.pathManager.getAppsDir(), 'steam')
      return this.downloads.enqueue({
        title: `${manifest.name} (Official Setup -> %LOCALAPPDATA%)`,
        url: release.downloadUrl,
        destinationPath: destPath,
        extractArchive: false,
        category: 'app',
        targetId: manifest.id,
        version: release.version,
        expectedSha256: release.expectedSha256,
        onComplete: async () => {
          const lang = this.store.getState().settings.language
          await fs.promises.mkdir(steamInstallDir, { recursive: true })
          const { env: sandboxEnv } = this.hygiene.prepareSandboxEnvironment('steam', 'per-user')

          try {
            await new Promise<void>((resolve, reject) => {
              // Run SteamSetup.exe in standard user mode (RunAsInvoker) targeting %LOCALAPPDATA%
              // with windowsVerbatimArguments so NSIS /D=<path> is never quoted even with spaces.
              const setupProc = spawn(destPath, ['/S', `/D=${steamInstallDir}`], {
                cwd: steamInstallDir,
                windowsHide: true,
                windowsVerbatimArguments: true,
                stdio: 'ignore',
                env: sandboxEnv
              })
              setupProc.on('error', (err) => reject(err))
              setupProc.on('exit', (code) => {
                if (code === 0 || code === null) resolve()
                else reject(new Error(`Exit code ${code}`))
              })
            })
          } catch (err) {
            if (isWindowsPermissionError(err)) {
              const code = (err as NodeJS.ErrnoException).code || 'EACCES'
              throw new Error(formatSteamPermissionMessage(lang, 'install', code))
            }
            const msg = err instanceof Error ? err.message : String(err)
            throw new Error(formatSteamPermissionMessage(lang, 'install', msg))
          }

          const steamExeCandidate =
            (await findExecutableInDir(steamInstallDir, ['Steam.exe', 'steam.exe'])) ||
            path.join(steamInstallDir, 'Steam.exe')
          if (!fs.existsSync(steamExeCandidate)) {
            throw new Error(
              formatSteamPermissionMessage(lang, 'install', 'Steam.exe not written')
            )
          }

          const state = this.store.getState()
          state.installedApps['steam'] = {
            id: 'steam',
            name: manifest.name,
            version: release.version,
            installMethod: 'per-user',
            installDir: steamInstallDir,
            executablePath: steamExeCandidate,
            customArgs: state.appCustomArgs['steam'] || '',
            installedAt: new Date().toISOString(),
            lastOpenedAt: state.installedApps['steam']?.lastOpenedAt
          }
          this.store.save()
          // Remove setup binary and strip Uninstall / Startup / Desktop shortcut entries
          try {
            if (fs.existsSync(destPath)) await fs.promises.rm(destPath, { force: true })
          } catch {
            // Ignore
          }
          await this.hygiene.enforceStartupAndInstalledListBlock('steam')
          this.emit('changed')
        }
      })
    }

    // Per-user installation (e.g., Discord official Squirrel per-user setup in %LOCALAPPDATA%)
    return this.downloads.enqueue({
      title: `${manifest.name} (${release.version} Per-User Setup)`,
      url: release.downloadUrl,
      destinationPath: destPath,
      extractArchive: false,
      category: 'app',
      targetId: manifest.id,
      version: release.version,
      expectedSha256: release.expectedSha256,
      onComplete: async () => {
        const { env: sandboxEnv } = this.hygiene.prepareSandboxEnvironment(manifest.id, 'per-user')
        await new Promise<void>((resolve, reject) => {
          const setupProc = spawn(destPath, ['-s'], {
            cwd: path.dirname(destPath),
            windowsHide: true,
            env: sandboxEnv
          })
          setupProc.on('error', (err) => reject(err))
          setupProc.on('close', (code) => {
            if (code === 0 || code === null) resolve()
            else reject(new Error(`Per-user installer exited with code ${code}`))
          })
        })

        // Poll briefly for Squirrel %LOCALAPPDATA%\Discord\Update.exe completion
        let discordInfo = getPerUserDiscordPaths()
        for (let attempt = 0; attempt < 15 && !discordInfo; attempt++) {
          await new Promise((r) => setTimeout(r, 1000))
          discordInfo = getPerUserDiscordPaths()
        }

        if (!discordInfo) {
          throw new Error(
            'Per-user installation finished, but executable was not found in %LOCALAPPDATA%.'
          )
        }

        const state = this.store.getState()
        state.installedApps[manifest.id] = {
          id: manifest.id,
          name: manifest.name,
          version: discordInfo.detectedVersion || release.version,
          installMethod: 'per-user',
          installDir: discordInfo.installDir,
          executablePath: discordInfo.updateExe,
          uninstallerPath: discordInfo.updateExe,
          customArgs: state.appCustomArgs[manifest.id] || '',
          installedAt: new Date().toISOString(),
          lastOpenedAt: state.installedApps[manifest.id]?.lastOpenedAt
        }
        this.store.save()
        // Delete setup binary & strip Uninstall / Startup / Desktop shortcuts created by Squirrel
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

  /**
   * Downloads the official Epic Games Launcher MSI and extracts it cleanly WITHOUT admin rights,
   * WITHOUT msiexec, and WITHOUT Windows Installer registry entries. Side-loads bundled VC++ 64-bit
   * runtime DLLs and bundled DirectX x64 CAB DLLs directly beside EpicGamesLauncher.exe.
   */
  private async installEpicGamesPortable(
    manifest: AppManifestDefinition,
    release: ResolvedReleaseInfo
  ): Promise<DownloadItem> {
    const extractDir = path.join(this.pathManager.getAppsDir(), manifest.id)
    const tempDir = path.join(this.pathManager.getTempDir(), `epic-install-${Date.now()}`)
    const msiDestPath = path.join(tempDir, release.fileName)
    const taskId = `dl-epic-${Date.now()}`

    const initialItem: Omit<DownloadItem, 'createdAt'> = {
      id: taskId,
      title: `${manifest.name} (${release.version} Portable MSI)`,
      url: release.downloadUrl,
      destinationPath: msiDestPath,
      extractDir,
      category: 'app',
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
        await fs.promises.mkdir(tempDir, { recursive: true })

        const res = await fetch(release.downloadUrl, {
          headers: { 'User-Agent': 'EDU.RIP-Desktop-Hub/1.0 (Windows NT 10.0; Win64; x64)' }
        })
        if (!res.ok || !res.body) {
          throw new Error(`Epic Games MSI download returned HTTP ${res.status}`)
        }

        const totalBytes = parseInt(res.headers.get('content-length') || '0', 10) || 264237056
        let bytesDownloaded = 0
        managed.update({ totalBytes, status: 'downloading', progressPercent: 1 })

        const fileStream = fs.createWriteStream(msiDestPath)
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

        // Stage 2: Extract MSI directly via read-only msi.dll + 7za (zero admin / zero msiexec)
        managed.update({
          status: 'extracting',
          progressPercent: 100,
          extractionPercent: 5,
          speedBytesPerSec: 0,
          etaSeconds: null
        })

        const msiWorkDir = path.join(tempDir, 'msi-work')
        await extractMsiZeroAdmin(msiDestPath, extractDir, msiWorkDir, (p) => {
          managed.update({ extractionPercent: Math.min(92, p.percent) })
        })

        const exePath = await findExecutableInDir(extractDir, manifest.exeCandidates)
        if (!exePath) {
          throw new Error(
            `Epic Games MSI extracted to ${extractDir}, but EpicGamesLauncher.exe was not found.`
          )
        }

        // Stage 3: Side-load bundled VC++ 64-bit DLLs and bundled DirectX x64 CAB DLLs into Win64
        const win64Dir = path.dirname(exePath)
        const engineWin64Dir = path.join(
          extractDir,
          'Epic Games',
          'Launcher',
          'Engine',
          'Binaries',
          'Win64'
        )
        const vcSourceDirs = [
          path.join(extractDir, 'System64'),
          path.join(extractDir, 'Win', 'System64')
        ]
        for (const vcDir of vcSourceDirs) {
          if (!fs.existsSync(vcDir)) continue
          const dlls = (await fs.promises.readdir(vcDir)).filter((f) =>
            f.toLowerCase().endsWith('.dll')
          )
          for (const dll of dlls) {
            const src = path.join(vcDir, dll)
            for (const targetBin of [win64Dir, engineWin64Dir]) {
              if (!fs.existsSync(targetBin)) continue
              const dst = path.join(targetBin, dll)
              if (!fs.existsSync(dst)) {
                await fs.promises.copyFile(src, dst).catch(() => {})
              }
            }
          }
        }

        // Extract bundled DirectXRedist *_x64.cab DLLs directly beside EpicGamesLauncher.exe (zero UAC)
        const bundledDxDir = path.join(extractDir, 'Epic Games', 'DirectXRedist')
        const sevenZa = getUnpacked7zaPath()
        if (fs.existsSync(bundledDxDir) && fs.existsSync(sevenZa)) {
          const dxCabs = (await fs.promises.readdir(bundledDxDir)).filter((f) =>
            /_x64\.cab$/i.test(f)
          )
          for (const cab of dxCabs) {
            await new Promise<void>((resolve) => {
              const p = spawn(
                sevenZa,
                ['e', path.join(bundledDxDir, cab), `-o${win64Dir}`, '*.dll', '-aos', '-y'],
                { windowsHide: true }
              )
              p.on('error', () => resolve())
              p.on('close', () => resolve())
            })
          }
          // Remove admin-requiring DXSETUP.exe & redist folder now that x64 DLLs are side-loaded
          await fs.promises.rm(bundledDxDir, { recursive: true, force: true }).catch(() => {})
        }

        // Remove admin-requiring GameInputRedist & raw System/Win staging folders to save space
        for (const cleanupRel of [
          path.join('Epic Games', 'GameInputRedist'),
          'System',
          'System64',
          'Win'
        ]) {
          await fs.promises
            .rm(path.join(extractDir, cleanupRel), { recursive: true, force: true })
            .catch(() => {})
        }

        const state = this.store.getState()
        const defaultArgs =
          state.appCustomArgs[manifest.id] || manifest.defaultArgs || '-SkipBuildPatchPrereq'
        state.appCustomArgs[manifest.id] = defaultArgs
        state.installedApps[manifest.id] = {
          id: manifest.id,
          name: manifest.name,
          version: release.version,
          installMethod: 'portable',
          installDir: extractDir,
          executablePath: exePath,
          customArgs: defaultArgs,
          installedAt: new Date().toISOString(),
          lastOpenedAt: state.installedApps[manifest.id]?.lastOpenedAt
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
      } finally {
        await fs.promises.rm(tempDir, { recursive: true, force: true }).catch(() => {})
      }
    })()

    return {
      ...initialItem,
      createdAt: new Date().toISOString()
    }
  }

  public async launchApp(appId: string): Promise<void> {
    const state = this.store.getState()
    const lang = state.settings.language
    const rec = state.installedApps[appId]
    if (!rec) {
      throw new Error('Application is not installed.')
    }
    if (!fs.existsSync(rec.executablePath)) {
      throw new Error(
        `Executable missing at "${rec.executablePath}". Please repair or reinstall the application.`
      )
    }

    const rawArgs =
      state.appCustomArgs[appId] ??
      rec.customArgs ??
      (appId === 'epic-games' ? '-SkipBuildPatchPrereq' : '')
    const customArgs = parseArgString(rawArgs)
    if (appId === 'epic-games' && customArgs.length === 0) {
      customArgs.push('-SkipBuildPatchPrereq')
    }
    const { env: sandboxEnv } = this.hygiene.prepareSandboxEnvironment(
      appId,
      rec.installMethod,
      rec.executablePath
    )

    // Pre-launch sweep so startup/uninstall entries are blocked before child starts
    void this.hygiene.enforceStartupAndInstalledListBlock(appId)

    const sessionId = `app-${appId}-${Date.now()}`
    const spawnAndVerify = async (exe: string, args: string[], cwd: string) => {
      await new Promise<void>((resolve, reject) => {
        // Launch in standard user mode (RunAsInvoker) with sandboxed TEMP/APPDATA
        const child = spawn(exe, args, {
          cwd,
          detached: true,
          stdio: 'ignore',
          env: sandboxEnv
        })
        child.once('error', (err) => {
          if (appId === 'steam' && isWindowsPermissionError(err)) {
            const code = (err as NodeJS.ErrnoException).code || 'EACCES'
            reject(new Error(formatSteamPermissionMessage(lang, 'launch', code)))
          } else {
            reject(err)
          }
        })
        child.once('close', () => {
          this.emit('session-end', sessionId)
          // Scrub any Startup (Run) or Installed Apps (Uninstall) keys written during session
          void this.hygiene.enforceStartupAndInstalledListBlock(appId)
        })
        child.once('spawn', () => {
          this.emit('session-start', {
            id: sessionId,
            kind: 'app' as const,
            title: rec.name,
            subtitle: `${rec.installMethod === 'portable' ? 'Portable' : 'Per-User'} • v${rec.version}`
          })
          child.unref()
          // Also scrub 4s and 12s after launch in case child re-registers Startup on boot
          setTimeout(() => {
            void this.hygiene.enforceStartupAndInstalledListBlock(appId)
          }, 4000)
          setTimeout(() => {
            void this.hygiene.enforceStartupAndInstalledListBlock(appId)
          }, 12000)
          resolve()
        })
      })
    }

    if (
      appId === 'discord' &&
      path.basename(rec.executablePath).toLowerCase() === 'update.exe'
    ) {
      const args = ['--processStart', 'Discord.exe']
      if (customArgs.length > 0) {
        args.push('--process-start-args', customArgs.join(' '))
      }
      await spawnAndVerify(rec.executablePath, args, rec.installDir)
    } else {
      await spawnAndVerify(
        rec.executablePath,
        customArgs,
        path.dirname(rec.executablePath)
      )
    }

    rec.lastOpenedAt = new Date().toISOString()
    this.store.recordActivity({
      kind: 'app',
      targetId: rec.id,
      title: rec.name,
      subtitle: `${rec.installMethod === 'portable' ? 'Portable' : 'Per-User'} • v${rec.version}`
    })
    this.store.save()
    this.emit('changed')
  }

  public async uninstallApp(appId: string): Promise<void> {
    const state = this.store.getState()
    const rec = state.installedApps[appId]
    if (!rec) return

    if (!rec.isCustom) {
      if (rec.installMethod === 'per-user' && appId === 'discord') {
        if (rec.uninstallerPath && fs.existsSync(rec.uninstallerPath)) {
          await new Promise<void>((resolve) => {
            const proc = spawn(rec.uninstallerPath!, ['--uninstall', '-s'], {
              cwd: rec.installDir,
              windowsHide: true
            })
            proc.on('error', () => resolve())
            proc.on('close', () => resolve())
          })
        }
      }

      // Perform complete zero-trace wipe (processes, directories, sandbox, registry keys,
      // Uninstall list, Startup Run keys, shortcuts, AppCompatFlags, MuiCache, Recent & Prefetch)
      await this.hygiene.wipeTargetTraces(appId, {
        installDir: rec.installDir,
        executablePath: rec.executablePath,
        killProcesses: true
      })
    } else {
      await this.hygiene.wipeTargetTraces(appId, {
        executablePath: rec.executablePath,
        killProcesses: false
      })
    }

    delete state.installedApps[appId]
    state.recentActivity = state.recentActivity.filter(
      (a) => !(a.kind === 'app' && a.targetId === appId)
    )
    this.store.save()
    this.emit('changed')
  }

  public setCustomArgs(appId: string, customArgs: string): void {
    const state = this.store.getState()
    state.appCustomArgs[appId] = customArgs
    if (state.installedApps[appId]) {
      state.installedApps[appId].customArgs = customArgs
    }
    this.store.save()
    this.emit('changed')
  }

  public addCustomApp(name: string, executablePath: string, customArgs = ''): void {
    if (!fs.existsSync(executablePath)) {
      throw new Error('Selected executable file does not exist.')
    }
    const id = `custom-app-${Date.now()}`
    const state = this.store.getState()
    state.installedApps[id] = {
      id,
      name: name.trim() || path.basename(executablePath, '.exe'),
      version: 'Local',
      installMethod: 'portable',
      installDir: path.dirname(executablePath),
      executablePath,
      customArgs,
      installedAt: new Date().toISOString(),
      isCustom: true
    }
    if (customArgs) {
      state.appCustomArgs[id] = customArgs
    }
    this.store.save()
    this.emit('changed')
  }
}
