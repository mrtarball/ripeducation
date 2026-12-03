import { spawn } from 'child_process'
import { app, BrowserWindow, dialog, ipcMain, net, protocol, shell } from 'electron'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { pathToFileURL } from 'url'
import type {
  AppSettings,
  CloudGamingPlatformId,
  CurseForgeSearchParams,
  CustomShortcut,
  DashboardSnapshot,
  EmulatorId,
  FavoriteWebItem,
  HomebrewGameHit,
  HomebrewSearchParams,
  InstallMethod,
  MinecraftInstance,
  ModrinthAssetSearchParams,
  ModrinthAssetType,
  ModrinthSearchParams,
  NavSection,
  SocialPlatformId,
  StorageUsageSummary,
  ViewBounds
} from '@shared/types'
import { CLOUD_GAMING_CONFIG, SOCIAL_PLATFORM_CONFIG } from '@shared/catalog'
import { AppManager } from './services/appManager'
import { CaptureManager } from './services/captureManager'
import { CatalogResolver } from './services/catalogResolver'
import { DirectXManager } from './services/directxManager'
import { DiscordRpcManager } from './services/discordRpcManager'
import { DownloadManager } from './services/downloadManager'
import {
  EmbeddedActiveSurface,
  EmbeddedBrowserManager,
  isSafeHttpUrl
} from './services/embeddedBrowserManager'
import { EmulatorManager } from './services/emulatorManager'
import { GameManager, parseArgString } from './services/gameManager'
import { MinecraftManager } from './services/minecraftManager'
import {
  clearDirectoryContents,
  getDirectorySizeBytes,
  PathManager,
  readBootstrapConfig,
  writeBootstrapConfig
} from './services/paths'
import { StateStore } from './services/store'
import { SystemControlManager } from './services/systemControlManager'

// Register safe custom protocol for local screenshots & portable audio files
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'edurip-local',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true
    }
  }
])

// Apply Hardware Acceleration preference before app.whenReady()
const bootstrap = readBootstrapConfig()
if (!bootstrap.hardwareAcceleration) {
  app.disableHardwareAcceleration()
}

// Direct Electron Chromium internal userData into portable directory as well
const portableChromiumDir = path.join(bootstrap.dataDir, 'browser-engine')
fs.mkdirSync(portableChromiumDir, { recursive: true })
app.setPath('userData', portableChromiumDir)

let mainWindow: BrowserWindow | null = null
let pathManager: PathManager
let store: StateStore
let resolver: CatalogResolver
let downloadManager: DownloadManager
let gameManager: GameManager
let appManager: AppManager
let directXManager: DirectXManager
let discordRpcManager: DiscordRpcManager
let minecraftManager: MinecraftManager
let emulatorManager: EmulatorManager
let captureManager: CaptureManager
let systemControlManager: SystemControlManager
let browserManager: EmbeddedBrowserManager | null = null

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })
}

function sendToRenderer(channel: string, payload?: unknown): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload)
  }
}

async function buildSnapshot(forceCatalogRefresh = false): Promise<DashboardSnapshot> {
  const [games, apps, emulators, screenshots] = await Promise.all([
    gameManager.getCatalogGames(forceCatalogRefresh),
    appManager.getCatalogApps(forceCatalogRefresh),
    emulatorManager.getCatalogEmulators(forceCatalogRefresh),
    captureManager.listScreenshots()
  ])
  const state = store.getState()
  return {
    settings: store.getSettings(),
    games,
    apps,
    emulators,
    roms: emulatorManager.getRoms(),
    minecraftInstances: minecraftManager.getInstances(),
    minecraftServers: minecraftManager.getServers(),
    minecraftAccount: minecraftManager.getAccount(),
    javaRuntimes: minecraftManager.getJavaRuntimes(),
    downloads: downloadManager.getAllItems(),
    screenshots,
    favoriteWebItems: state.favoriteWebItems,
    recentBrowserItems: state.recentBrowserItems,
    customShortcuts: state.customShortcuts,
    recentActivity: state.recentActivity
  }
}

function createMainWindow(): void {
  const preloadMjs = path.join(__dirname, '../preload/index.mjs')
  const preloadPath = fs.existsSync(preloadMjs)
    ? preloadMjs
    : path.join(__dirname, '../preload/index.js')

  const iconCandidate = path.join(__dirname, '../../build/icon.png')
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    frame: false,
    backgroundColor: '#0a0c10',
    title: 'EDU.RIP',
    icon: fs.existsSync(iconCandidate) ? iconCandidate : undefined,
    show: false,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false
    }
  })

  // Apply Screen-Share Proof protection (WDA_EXCLUDEFROMCAPTURE) immediately before first paint
  mainWindow.setContentProtection(store.getSettings().screenShareProof !== false)

  browserManager = new EmbeddedBrowserManager(mainWindow, store)
  browserManager.on('browser-state', (st) => {
    sendToRenderer('browser:state', st)
    if (discordRpcManager && st.tabs?.length) {
      const activeTab = st.tabs.find((t: { id: string }) => t.id === st.activeTabId) || st.tabs[0]
      let host = 'Web Arcade'
      try {
        if (activeTab?.url) host = new URL(activeTab.url).hostname.replace(/^www\./, '')
      } catch {
        // Ignore invalid URL
      }
      discordRpcManager.setEmbeddedContext('browser-games', activeTab?.title, host)
    }
  })
  browserManager.on('streaming-state', (st) => {
    sendToRenderer('streaming:state', st)
    if (discordRpcManager) {
      discordRpcManager.setEmbeddedContext('streaming', st.title, 'cinejoy.pk')
    }
  })
  browserManager.on('social-state', (st) => {
    sendToRenderer('social:state', st)
    if (discordRpcManager && st.activePlatform) {
      const cfg = SOCIAL_PLATFORM_CONFIG[st.activePlatform as SocialPlatformId]
      discordRpcManager.setEmbeddedContext('social', cfg?.name, cfg?.name || st.activePlatform)
    }
  })
  browserManager.on('cloud-state', (st) => {
    sendToRenderer('cloud:state', st)
    if (discordRpcManager && st.activePlatform) {
      const cfg = CLOUD_GAMING_CONFIG[st.activePlatform as CloudGamingPlatformId]
      discordRpcManager.setEmbeddedContext('cloud-gaming', cfg?.name, cfg?.name || st.activePlatform)
    }
  })
  browserManager.on('recents-updated', () => {
    sendToRenderer('store:recents-updated', {
      recentBrowserItems: store.getState().recentBrowserItems,
      favoriteWebItems: store.getState().favoriteWebItems
    })
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
    if (mainWindow && systemControlManager) {
      systemControlManager.attachWindow(mainWindow)
    }
  })

  mainWindow.on('maximize', () => sendToRenderer('window:maximized', true))
  mainWindow.on('unmaximize', () => sendToRenderer('window:maximized', false))
  mainWindow.on('closed', () => {
    browserManager?.destroyAll()
    browserManager = null
    mainWindow = null
  })

  // Strict shell navigation protection: never allow the internal React shell to navigate externally
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    const devServerUrl = process.env['ELECTRON_RENDERER_URL']
    if (devServerUrl && targetUrl.startsWith(devServerUrl)) return
    if (targetUrl.startsWith('file://')) return
    event.preventDefault()
    if (isSafeHttpUrl(targetUrl)) {
      void shell.openExternal(targetUrl)
    }
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeHttpUrl(url)) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

function registerIpcHandlers(): void {
  // Window controls
  ipcMain.handle('window:minimize', () => mainWindow?.minimize())
  ipcMain.handle('window:toggle-maximize', () => {
    if (!mainWindow) return false
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize()
      return false
    }
    mainWindow.maximize()
    return true
  })
  ipcMain.handle('window:is-maximized', () => Boolean(mainWindow?.isMaximized()))
  ipcMain.handle('window:close', () => mainWindow?.close())
  ipcMain.handle('app:relaunch', () => {
    app.relaunch()
    app.exit(0)
  })

  // Core Snapshot & Settings
  ipcMain.handle('hub:get-snapshot', async (_e, forceRefresh?: boolean) => {
    return buildSnapshot(Boolean(forceRefresh))
  })

  ipcMain.handle('settings:update', async (_e, partial: Partial<AppSettings>) => {
    if (typeof partial.dataDir === 'string' && partial.dataDir.trim()) {
      pathManager.setDataDir(partial.dataDir.trim())
    }
    if (typeof partial.downloadDir === 'string' && partial.downloadDir.trim()) {
      pathManager.setDownloadDir(partial.downloadDir.trim())
    }
    if (typeof partial.hardwareAcceleration === 'boolean') {
      writeBootstrapConfig({ hardwareAcceleration: partial.hardwareAcceleration })
    }
    if (typeof partial.launchOnStartup === 'boolean') {
      try {
        app.setLoginItemSettings({ openAtLogin: partial.launchOnStartup })
      } catch {
        // Safe ignore in unpackaged dev environment if restricted
      }
    }
    const updated = store.updateSettings(partial)
    if (discordRpcManager && partial.discordRpc) {
      discordRpcManager.applySettings(updated.discordRpc)
    }
    if (systemControlManager && partial.network) {
      await systemControlManager.applyNetworkSettings(updated.network)
    }
    if (systemControlManager && partial.bossKey) {
      systemControlManager.applyBossKeyShortcuts(updated.bossKey)
    }
    if (systemControlManager && typeof partial.screenShareProof === 'boolean') {
      systemControlManager.applyScreenShareProtection(updated.screenShareProof)
    }
    return updated
  })

  ipcMain.handle('settings:reset', () => {
    const next = store.resetSettingsOnly()
    writeBootstrapConfig({ hardwareAcceleration: true })
    if (discordRpcManager) {
      discordRpcManager.applySettings(next.discordRpc)
    }
    if (systemControlManager) {
      void systemControlManager.applyNetworkSettings(next.network)
      systemControlManager.applyBossKeyShortcuts(next.bossKey)
      systemControlManager.applyScreenShareProtection(next.screenShareProof !== false)
    }
    return next
  })

  ipcMain.handle('settings:storage-usage', async (): Promise<StorageUsageSummary> => {
    const [
      gamesBytes,
      minecraftBytes,
      runtimesBytes,
      appsBytes,
      emulatorsBytes,
      screenshotsBytes,
      downloadsBytes,
      tempBytes
    ] = await Promise.all([
      getDirectorySizeBytes(pathManager.getGamesDir()),
      getDirectorySizeBytes(pathManager.getMinecraftRootDir()),
      getDirectorySizeBytes(pathManager.getRuntimesDir()),
      getDirectorySizeBytes(pathManager.getAppsDir()),
      Promise.all([
        getDirectorySizeBytes(pathManager.getEmulatorsDir()),
        getDirectorySizeBytes(pathManager.getRomsDir()),
        getDirectorySizeBytes(pathManager.getEmulatorSavesDir())
      ]).then(([a, b, c]) => a + b + c),
      getDirectorySizeBytes(pathManager.getScreenshotsDir()),
      getDirectorySizeBytes(pathManager.getDownloadsDir()),
      getDirectorySizeBytes(pathManager.getTempDir())
    ])

    const totalBytes =
      gamesBytes +
      minecraftBytes +
      runtimesBytes +
      appsBytes +
      emulatorsBytes +
      screenshotsBytes +
      downloadsBytes +
      tempBytes
    return {
      dataDir: pathManager.getDataDir(),
      downloadDir: pathManager.getDownloadsDir(),
      usbPortableMode: pathManager.isUsbPortableMode(),
      usbDataDir: pathManager.getUsbPortableDataDir(),
      totalBytes,
      gamesBytes,
      minecraftBytes,
      runtimesBytes,
      appsBytes,
      emulatorsBytes,
      screenshotsBytes,
      downloadsBytes,
      tempBytes,
      systemTotalRamMb: Math.round(os.totalmem() / (1024 * 1024))
    }
  })

  ipcMain.handle('settings:clear-temp', async () => {
    let freed = await clearDirectoryContents(pathManager.getTempDir())
    const sandboxDir = path.join(pathManager.getDataDir(), 'sandbox')
    freed += await clearDirectoryContents(sandboxDir)
    // Also clean orphan .part files in downloadsDir
    const dlDir = pathManager.getDownloadsDir()
    if (fs.existsSync(dlDir)) {
      const files = await fs.promises.readdir(dlDir)
      for (const f of files) {
        if (f.endsWith('.part')) {
          const full = path.join(dlDir, f)
          try {
            const st = await fs.promises.stat(full)
            await fs.promises.rm(full, { force: true })
            freed += st.size
          } catch {
            // Ignore active download .part
          }
        }
      }
    }
    await appManager.sweepAllAppTraces()
    return freed
  })

  // OS Dialogs & Shell
  ipcMain.handle('dialog:pick-directory', async (_e, defaultPath?: string) => {
    if (!mainWindow) return null
    const res = await dialog.showOpenDialog(mainWindow, {
      defaultPath,
      properties: ['openDirectory', 'createDirectory']
    })
    return res.canceled || res.filePaths.length === 0 ? null : res.filePaths[0]
  })

  ipcMain.handle('dialog:pick-executable', async (_e, title?: string) => {
    if (!mainWindow) return null
    const res = await dialog.showOpenDialog(mainWindow, {
      title: title || 'Select Executable',
      filters: [{ name: 'Windows Executable', extensions: ['exe', 'bat', 'cmd'] }],
      properties: ['openFile']
    })
    return res.canceled || res.filePaths.length === 0 ? null : res.filePaths[0]
  })

  ipcMain.handle('shell:open-path', async (_e, targetPath: string) => {
    if (!targetPath || !fs.existsSync(targetPath)) {
      throw new Error(`Directory or file does not exist: ${targetPath}`)
    }
    const stat = fs.statSync(targetPath)
    if (stat.isDirectory()) {
      await shell.openPath(targetPath)
    } else {
      shell.showItemInFolder(targetPath)
    }
  })

  ipcMain.handle('shell:open-external', async (_e, url: string) => {
    if (!isSafeHttpUrl(url)) {
      throw new Error('Blocked unsafe external URL protocol')
    }
    await shell.openExternal(url)
  })

  // Games Library
  ipcMain.handle('games:list', (_e, forceRefresh?: boolean) =>
    gameManager.getCatalogGames(Boolean(forceRefresh))
  )
  ipcMain.handle('games:install', (_e, gameId: string) =>
    gameManager.installOrUpdateGame(gameId)
  )
  ipcMain.handle('games:launch', (_e, gameId: string) => gameManager.launchGame(gameId))
  ipcMain.handle('games:uninstall', (_e, gameId: string) => gameManager.uninstallGame(gameId))
  ipcMain.handle('games:toggle-favorite', (_e, gameId: string) =>
    store.toggleFavoriteGame(gameId)
  )
  ipcMain.handle('games:set-args', (_e, gameId: string, args: string) =>
    gameManager.setCustomArgs(gameId, args)
  )
  ipcMain.handle('games:relocate', (_e, gameId: string, exePath: string) =>
    gameManager.relocateExecutable(gameId, exePath)
  )
  ipcMain.handle('games:add-custom', (_e, title: string, exePath: string, args?: string) =>
    gameManager.addCustomPortableGame(title, exePath, args)
  )

  // Minecraft Java Edition
  ipcMain.handle('mc:versions', (_e, force?: boolean) =>
    minecraftManager.fetchVersions(Boolean(force))
  )
  ipcMain.handle('mc:instances', () => minecraftManager.getInstances())
  ipcMain.handle(
    'mc:create-instance',
    (
      _e,
      params: {
        name: string
        version: string
        versionType: 'release' | 'snapshot'
        gameDir?: string
        ramMb?: number
        jvmArgs?: string
        javaPath?: string
      }
    ) => minecraftManager.createInstance(params)
  )
  ipcMain.handle(
    'mc:update-instance',
    (_e, id: string, patch: Partial<MinecraftInstance>) =>
      minecraftManager.updateInstance(id, patch)
  )
  ipcMain.handle('mc:delete-instance', (_e, id: string, removeFiles?: boolean) =>
    minecraftManager.deleteInstance(id, Boolean(removeFiles))
  )
  ipcMain.handle(
    'mc:launch',
    (_e, instanceId: string, allowDemo?: boolean, serverAddress?: string) =>
      minecraftManager.prepareAndLaunchInstance(instanceId, {
        allowDemoFallback: Boolean(allowDemo),
        serverAddress
      })
  )
  ipcMain.handle('mc:login-ms', () =>
    minecraftManager.loginWithMicrosoft(mainWindow || undefined)
  )
  ipcMain.handle('mc:login-offline', (_e, username: string) =>
    minecraftManager.loginOffline(username)
  )
  ipcMain.handle('mc:logout-ms', () => minecraftManager.logoutMicrosoft())
  ipcMain.handle('mc:java-runtimes', () => minecraftManager.getJavaRuntimes())
  ipcMain.handle('mc:install-java', (_e, majorVersion: number) =>
    minecraftManager.installJavaRuntime(majorVersion)
  )
  ipcMain.handle('mc:remove-java', (_e, majorVersion: number) =>
    minecraftManager.removeJavaRuntime(majorVersion)
  )
  ipcMain.handle('mc:modrinth-search', (_e, params?: ModrinthSearchParams) =>
    minecraftManager.searchModrinthModpacks(params || {})
  )
  ipcMain.handle(
    'mc:modrinth-versions',
    (_e, projectId: string, gameVersion?: string, loader?: string) =>
      minecraftManager.getModrinthModpackVersions(projectId, gameVersion, loader)
  )
  ipcMain.handle(
    'mc:modrinth-install',
    (
      _e,
      params: {
        projectId: string
        versionId?: string
        title?: string
        iconUrl?: string
      }
    ) => minecraftManager.installModrinthModpack(params)
  )
  ipcMain.handle('mc:curseforge-search', (_e, params?: CurseForgeSearchParams) =>
    minecraftManager.searchCurseForgeModpacks(params || {})
  )
  ipcMain.handle(
    'mc:curseforge-files',
    (_e, projectId: number, gameVersion?: string, loader?: string) =>
      minecraftManager.getCurseForgeModpackFiles(projectId, gameVersion, loader)
  )
  ipcMain.handle(
    'mc:curseforge-install',
    (
      _e,
      params: {
        projectId: number
        fileId?: number
        title?: string
        iconUrl?: string
      }
    ) => minecraftManager.installCurseForgeModpack(params)
  )
  ipcMain.handle('mc:modrinth-assets-search', (_e, params: ModrinthAssetSearchParams) =>
    minecraftManager.searchModrinthAssets(params)
  )
  ipcMain.handle(
    'mc:modrinth-asset-install',
    (
      _e,
      params: {
        projectId: string
        instanceId: string
        projectType: ModrinthAssetType
        title?: string
      }
    ) => minecraftManager.installModrinthAssetToInstance(params)
  )
  ipcMain.handle('mc:servers-list', () => minecraftManager.getServers())
  ipcMain.handle(
    'mc:server-add',
    (_e, name: string, host: string, port?: number, editionNote?: string) =>
      minecraftManager.addServer(name, host, port || 25565, editionNote)
  )
  ipcMain.handle('mc:server-remove', (_e, id: string) => minecraftManager.removeServer(id))
  ipcMain.handle('mc:server-ping', (_e, host: string, port?: number) =>
    minecraftManager.pingServer(host, port || 25565)
  )
  ipcMain.handle('mc:worlds-list', (_e, instanceId: string) =>
    minecraftManager.listInstanceWorlds(instanceId)
  )
  ipcMain.handle('mc:world-export', async (_e, instanceId: string, worldFolder: string) => {
    if (!mainWindow) return null
    const res = await dialog.showSaveDialog(mainWindow, {
      title: `Export Minecraft World Backup (${worldFolder})`,
      defaultPath: `${worldFolder}-backup.zip`,
      filters: [{ name: 'ZIP World Backup', extensions: ['zip'] }]
    })
    if (res.canceled || !res.filePath) return null
    await minecraftManager.exportInstanceWorld(instanceId, worldFolder, res.filePath)
    return res.filePath
  })
  ipcMain.handle('mc:world-import', async (_e, instanceId: string) => {
    if (!mainWindow) return null
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Minecraft World Backup (.zip)',
      filters: [{ name: 'ZIP World Archive', extensions: ['zip', '7z'] }],
      properties: ['openFile']
    })
    if (res.canceled || res.filePaths.length === 0) return null
    return minecraftManager.importInstanceWorld(instanceId, res.filePaths[0])
  })

  // Retro Emulators & ROM Vault
  ipcMain.handle('emulators:list', (_e, forceRefresh?: boolean) =>
    emulatorManager.getCatalogEmulators(Boolean(forceRefresh))
  )
  ipcMain.handle('emulators:install', (_e, id: EmulatorId) =>
    emulatorManager.installEmulator(id)
  )
  ipcMain.handle('emulators:uninstall', (_e, id: EmulatorId) =>
    emulatorManager.uninstallEmulator(id)
  )
  ipcMain.handle('emulators:launch', (_e, id: EmulatorId, romId?: string) =>
    emulatorManager.launchEmulator(id, romId)
  )
  ipcMain.handle(
    'emulators:pick-and-import-roms',
    async (_e, copyToVault: boolean, overrideEmulatorId?: EmulatorId) => {
      if (!mainWindow) return []
      const res = await dialog.showOpenDialog(mainWindow, {
        title: 'Import Retro Game ROMs (from PC or USB Drive)',
        filters: [
          {
            name: 'Console ROMs, Switch & Disc Images',
            extensions: [
              'nsp',
              'xci',
              'nro',
              'nca',
              'nso',
              'gba',
              'gb',
              'gbc',
              'nds',
              'dsi',
              'sfc',
              'smc',
              'chd',
              'cue',
              'bin',
              'iso',
              'pbp',
              'm3u',
              'zip'
            ]
          },
          { name: 'All Files', extensions: ['*'] }
        ],
        properties: ['openFile', 'multiSelections']
      })
      if (res.canceled || res.filePaths.length === 0) return []
      return emulatorManager.importRoms(res.filePaths, copyToVault, overrideEmulatorId)
    }
  )
  ipcMain.handle('emulators:remove-rom', (_e, romId: string, deleteFile?: boolean) =>
    emulatorManager.removeRom(romId, Boolean(deleteFile))
  )
  ipcMain.handle('emulators:homebrew-search', (_e, params: HomebrewSearchParams) =>
    emulatorManager.searchHomebrewGames(params)
  )
  ipcMain.handle('emulators:homebrew-install', (_e, hit: HomebrewGameHit) =>
    emulatorManager.installHomebrewGame(hit)
  )

  // Screenshot & Clip Vault
  ipcMain.handle('captures:list', () => captureManager.listScreenshots())
  ipcMain.handle('captures:take-window', () => captureManager.captureWindow(mainWindow))
  ipcMain.handle('captures:take-screen', () => captureManager.captureFullScreen())
  ipcMain.handle('captures:copy', (_e, fileName: string) =>
    captureManager.copyToClipboard(fileName)
  )
  ipcMain.handle('captures:export', async (_e, fileName: string) => {
    if (!mainWindow) return null
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Screenshot PNG',
      defaultPath: fileName,
      filters: [{ name: 'PNG Image', extensions: ['png'] }]
    })
    if (res.canceled || !res.filePath) return null
    await captureManager.exportScreenshot(fileName, res.filePath)
    return res.filePath
  })
  ipcMain.handle('captures:delete', (_e, fileName: string) =>
    captureManager.deleteScreenshot(fileName)
  )
  ipcMain.handle('captures:open-dir', () => shell.openPath(captureManager.getScreenshotsDir()))

  // Audio Player Local File Picker
  ipcMain.handle('audio:pick-tracks', async () => {
    if (!mainWindow) return []
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Add Local Audio Files to Background Player',
      filters: [{ name: 'Audio Files', extensions: ['mp3', 'wav', 'ogg', 'flac', 'm4a'] }],
      properties: ['openFile', 'multiSelections']
    })
    if (res.canceled || res.filePaths.length === 0) return []
    const existing = store.getSettings().audio.localTracks || []
    const next = [...existing]
    for (const fp of res.filePaths) {
      if (next.some((t) => t.filePath.toLowerCase() === fp.toLowerCase())) continue
      next.push({
        id: `trk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: path.basename(fp, path.extname(fp)),
        filePath: fp
      })
    }
    store.updateSettings({
      audio: { ...store.getSettings().audio, localTracks: next }
    })
    return next
  })

  // System Controls: USB Portable Mode, Stealth Boss Key, Network DoH/Proxy, Full Nuke
  ipcMain.handle('system:toggle-usb-portable', (_e, enabled: boolean, migrateExisting: boolean) =>
    systemControlManager.toggleUsbPortableMode(Boolean(enabled), Boolean(migrateExisting))
  )
  ipcMain.handle('system:toggle-stealth', () => {
    const next = systemControlManager.toggleStealth()
    sendToRenderer('system:stealth-changed', next)
    return next
  })
  ipcMain.handle('system:set-stealth', (_e, active: boolean) => {
    const next = systemControlManager.setStealthActive(Boolean(active))
    sendToRenderer('system:stealth-changed', next)
    return next
  })
  ipcMain.handle('system:get-stealth', () => systemControlManager.isStealthActive())
  ipcMain.handle('system:nuke-all', () => systemControlManager.nukeAllDataAndQuit())

  // Applications
  ipcMain.handle('apps:list', (_e, forceRefresh?: boolean) =>
    appManager.getCatalogApps(Boolean(forceRefresh))
  )
  ipcMain.handle('apps:install', (_e, appId: string, method?: InstallMethod) =>
    appManager.installOrUpdateApp(appId, method)
  )
  ipcMain.handle('apps:launch', (_e, appId: string) => appManager.launchApp(appId))
  ipcMain.handle('apps:uninstall', (_e, appId: string) => appManager.uninstallApp(appId))
  ipcMain.handle('apps:set-args', (_e, appId: string, args: string) =>
    appManager.setCustomArgs(appId, args)
  )
  ipcMain.handle('apps:add-custom', (_e, name: string, exePath: string, args?: string) =>
    appManager.addCustomApp(name, exePath, args)
  )
  ipcMain.handle('apps:sweep-traces', () => appManager.sweepAllAppTraces())

  // No-Admin DirectX Portable Runtime
  ipcMain.handle('directx:status', () => directXManager.getStatus())
  ipcMain.handle('directx:install', () => directXManager.installRuntime())
  ipcMain.handle('directx:uninstall', () => directXManager.uninstallRuntime())
  ipcMain.handle(
    'directx:apply-folder',
    (_e, folderPath: string, arch?: 'auto' | 'x64' | 'x86') =>
      directXManager.applyToGameFolder(folderPath, arch || 'auto')
  )
  ipcMain.handle('directx:remove-folder', (_e, folderPath: string) =>
    directXManager.removeFromGameFolder(folderPath)
  )

  // Discord Rich Presence
  ipcMain.handle('discord-rpc:status', () => discordRpcManager.getStatus())
  ipcMain.handle('discord-rpc:set-nav', (_e, section: NavSection, subContext?: string) => {
    discordRpcManager.setNavigationContext(section, subContext)
  })
  ipcMain.handle('discord-rpc:reconnect', () => discordRpcManager.reconnect())

  // Downloads Manager
  ipcMain.handle('downloads:list', () => downloadManager.getAllItems())
  ipcMain.handle('downloads:pause', (_e, id: string) => downloadManager.pause(id))
  ipcMain.handle('downloads:resume', (_e, id: string) => downloadManager.resume(id))
  ipcMain.handle('downloads:cancel', (_e, id: string) => downloadManager.cancel(id))
  ipcMain.handle('downloads:retry', (_e, id: string) => downloadManager.retry(id))
  ipcMain.handle('downloads:clear-history', () => downloadManager.clearHistory())

  // Embedded WebContentsView (Browser Games & Social)
  ipcMain.handle('embed:set-surface', (_e, surface: EmbeddedActiveSurface) =>
    browserManager?.setSurface(surface)
  )
  ipcMain.handle('embed:set-bounds', (_e, bounds: ViewBounds) =>
    browserManager?.setViewportBounds(bounds)
  )
  ipcMain.handle('embed:set-overlay-hidden', (_e, hidden: boolean) =>
    browserManager?.setOverlayHidden(hidden)
  )

  ipcMain.handle('browser:get-state', () => browserManager?.getBrowserState())
  ipcMain.handle('browser:new-tab', (_e, url?: string) =>
    browserManager?.createBrowserTab(url)
  )
  ipcMain.handle('browser:switch-tab', (_e, tabId: string) =>
    browserManager?.switchBrowserTab(tabId)
  )
  ipcMain.handle('browser:close-tab', (_e, tabId: string) =>
    browserManager?.closeBrowserTab(tabId)
  )
  ipcMain.handle('browser:navigate', (_e, url: string) =>
    browserManager?.navigateBrowser(url)
  )
  ipcMain.handle(
    'browser:action',
    (_e, action: 'back' | 'forward' | 'reload' | 'stop' | 'toggle-mute') =>
      browserManager?.browserAction(action)
  )
  ipcMain.handle('browser:set-fullscreen', (_e, fsFlag: boolean) =>
    browserManager?.setBrowserFullscreen(fsFlag)
  )
  ipcMain.handle('browser:clear-data', () => browserManager?.clearBrowserGamesData())

  ipcMain.handle('streaming:get-state', () => browserManager?.getStreamingState())
  ipcMain.handle('streaming:navigate', (_e, url: string) =>
    browserManager?.navigateStreaming(url)
  )
  ipcMain.handle(
    'streaming:action',
    (_e, action: 'back' | 'forward' | 'reload' | 'stop' | 'home' | 'toggle-mute') =>
      browserManager?.streamingAction(action)
  )
  ipcMain.handle('streaming:set-fullscreen', (_e, fsFlag: boolean) =>
    browserManager?.setStreamingFullscreen(fsFlag)
  )
  ipcMain.handle('streaming:clear-data', () => browserManager?.clearStreamingData())

  ipcMain.handle('social:get-state', () => browserManager?.getSocialState())
  ipcMain.handle('social:select', (_e, platformId: SocialPlatformId) =>
    browserManager?.selectSocialPlatform(platformId)
  )
  ipcMain.handle(
    'social:action',
    (_e, action: 'back' | 'forward' | 'reload' | 'home' | 'toggle-mute') =>
      browserManager?.socialAction(action)
  )
  ipcMain.handle('social:set-fullscreen', (_e, fsFlag: boolean) =>
    browserManager?.setSocialFullscreen(fsFlag)
  )
  ipcMain.handle('social:clear-session', (_e, platformId: SocialPlatformId) =>
    browserManager?.clearSocialPlatformSession(platformId)
  )

  // Cloud Gaming Embedded Surface (GeForce NOW, xCloud, Amazon Luna)
  ipcMain.handle('cloud:get-state', () => browserManager?.getCloudGamingState())
  ipcMain.handle('cloud:select', (_e, platformId: CloudGamingPlatformId) =>
    browserManager?.selectCloudPlatform(platformId)
  )
  ipcMain.handle(
    'cloud:action',
    (_e, action: 'back' | 'forward' | 'reload' | 'home' | 'toggle-mute') =>
      browserManager?.cloudAction(action)
  )
  ipcMain.handle('cloud:set-fullscreen', (_e, fsFlag: boolean) =>
    browserManager?.setCloudFullscreen(fsFlag)
  )
  ipcMain.handle('cloud:clear-session', (_e, platformId: CloudGamingPlatformId) =>
    browserManager?.clearCloudSession(platformId)
  )

  // Web Favourites & Custom Shortcuts (Home Dashboard)
  ipcMain.handle(
    'favorites:toggle-web',
    (_e, item: Omit<FavoriteWebItem, 'id' | 'addedAt'>) => {
      const added = store.toggleFavoriteWeb(item)
      return { added, items: store.getState().favoriteWebItems }
    }
  )

  ipcMain.handle(
    'shortcuts:add',
    (
      _e,
      params: {
        name: string
        target: string
        args?: string
        kind: 'exe' | 'url'
        accentColor?: string
      }
    ) => {
      const shortcut: CustomShortcut = {
        id: `sc-${Date.now()}`,
        name: params.name.trim(),
        target: params.target.trim(),
        args: params.args?.trim() || '',
        kind: params.kind,
        accentColor: params.accentColor || '#6366f1',
        createdAt: new Date().toISOString()
      }
      store.getState().customShortcuts.unshift(shortcut)
      store.save()
      return store.getState().customShortcuts
    }
  )

  ipcMain.handle('shortcuts:remove', (_e, id: string) => {
    const st = store.getState()
    st.customShortcuts = st.customShortcuts.filter((s) => s.id !== id)
    store.save()
    return st.customShortcuts
  })

  ipcMain.handle('shortcuts:launch', async (_e, id: string) => {
    const st = store.getState()
    const sc = st.customShortcuts.find((s) => s.id === id)
    if (!sc) throw new Error('Shortcut not found')
    sc.lastUsedAt = new Date().toISOString()
    store.save()

    if (sc.kind === 'url') {
      if (!isSafeHttpUrl(sc.target)) throw new Error('Invalid shortcut URL')
      await shell.openExternal(sc.target)
      return { openedUrl: sc.target }
    }

    if (!fs.existsSync(sc.target)) {
      throw new Error(`Shortcut executable not found: ${sc.target}`)
    }
    const { env: scEnv } = appManager
      .getHygieneEngine()
      .prepareSandboxEnvironment('shortcut', 'per-user', sc.target)
    const child = spawn(sc.target, parseArgString(sc.args), {
      cwd: path.dirname(sc.target),
      detached: true,
      stdio: 'ignore',
      env: scEnv
    })
    child.unref()
    return { launchedExe: sc.target }
  })
}

app.whenReady().then(() => {
  // Handle safe edurip-local://file?path=... requests for screenshots & local audio tracks
  protocol.handle('edurip-local', (request) => {
    try {
      const u = new URL(request.url)
      const targetPath = u.searchParams.get('path') || ''
      if (!targetPath || !fs.existsSync(targetPath)) {
        return new Response('Not Found', { status: 404 })
      }
      const ext = path.extname(targetPath).toLowerCase()
      const allowedExts = new Set(['.png', '.jpg', '.jpeg', '.webp', '.mp3', '.wav', '.ogg', '.flac', '.m4a'])
      if (!allowedExts.has(ext)) {
        return new Response('Forbidden', { status: 403 })
      }
      return net.fetch(pathToFileURL(targetPath).toString())
    } catch {
      return new Response('Bad Request', { status: 400 })
    }
  })

  pathManager = new PathManager(bootstrap.dataDir)
  store = new StateStore(pathManager)
  resolver = new CatalogResolver()
  downloadManager = new DownloadManager(store)
  gameManager = new GameManager(pathManager, store, resolver, downloadManager)
  appManager = new AppManager(pathManager, store, resolver, downloadManager)
  directXManager = new DirectXManager(pathManager, downloadManager)
  discordRpcManager = new DiscordRpcManager(store)
  minecraftManager = new MinecraftManager(pathManager, store, resolver, downloadManager)
  emulatorManager = new EmulatorManager(
    pathManager,
    store,
    resolver,
    downloadManager,
    appManager.getHygieneEngine()
  )
  captureManager = new CaptureManager(pathManager)
  systemControlManager = new SystemControlManager({
    pathManager,
    store,
    hygiene: appManager.getHygieneEngine(),
    getBrowserManager: () => browserManager,
    onBossKeyTriggered: () => {
      const active = systemControlManager.toggleStealth()
      sendToRenderer('system:stealth-changed', active)
    },
    onScreenshotTriggered: () => {
      void captureManager
        .captureWindow(mainWindow)
        .then((item) => sendToRenderer('captures:captured', item))
        .catch(() => {})
    },
    onNukeRequested: () => {
      systemControlManager.setStealthActive(false)
      sendToRenderer('system:open-nuke-prompt')
    },
    onScreenShareProofToggled: () => {
      sendToRenderer('settings:changed', store.getSettings())
    }
  })

  // Automatically protect any child/OAuth popup BrowserWindows whenever Screen-Share Proof is active
  app.on('browser-window-created', (_e, win) => {
    try {
      win.setContentProtection(store.getSettings().screenShareProof !== false)
    } catch {
      // Ignore
    }
  })

  downloadManager.on('changed', (items) => {
    sendToRenderer('downloads:changed', items)
    discordRpcManager.updateDownloads(items)
  })
  directXManager.on('changed', (status) => sendToRenderer('directx:changed', status))
  discordRpcManager.on('status', (status) => sendToRenderer('discord-rpc:status', status))
  gameManager.on('session-start', (sess) => discordRpcManager.beginProcessSession(sess))
  gameManager.on('session-end', (id: string) => discordRpcManager.endProcessSession(id))
  appManager.on('session-start', (sess) => discordRpcManager.beginProcessSession(sess))
  appManager.on('session-end', (id: string) => discordRpcManager.endProcessSession(id))
  minecraftManager.on('session-start', (sess) => discordRpcManager.beginProcessSession(sess))
  minecraftManager.on('session-end', (id: string) => discordRpcManager.endProcessSession(id))
  emulatorManager.on('session-start', (sess) => discordRpcManager.beginProcessSession(sess))
  emulatorManager.on('session-end', (id: string) => discordRpcManager.endProcessSession(id))
  gameManager.on('changed', async () =>
    sendToRenderer('games:changed', await gameManager.getCatalogGames(false))
  )
  appManager.on('changed', async () =>
    sendToRenderer('apps:changed', await appManager.getCatalogApps(false))
  )
  emulatorManager.on('changed', async () =>
    sendToRenderer('emulators:changed', {
      emulators: await emulatorManager.getCatalogEmulators(false),
      roms: emulatorManager.getRoms()
    })
  )
  captureManager.on('changed', async () =>
    sendToRenderer('captures:changed', await captureManager.listScreenshots())
  )
  minecraftManager.on('changed', () =>
    sendToRenderer('mc:changed', {
      instances: minecraftManager.getInstances(),
      servers: minecraftManager.getServers(),
      account: minecraftManager.getAccount(),
      javaRuntimes: minecraftManager.getJavaRuntimes()
    })
  )
  minecraftManager.on('log', (evt) => sendToRenderer('mc:log', evt))

  registerIpcHandlers()
  createMainWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('before-quit', () => {
  if (systemControlManager) {
    systemControlManager.destroy()
  }
  if (discordRpcManager) {
    discordRpcManager.destroy()
  }
  if (appManager) {
    void appManager.getHygieneEngine().enforceStartupAndInstalledListBlock()
  }
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
