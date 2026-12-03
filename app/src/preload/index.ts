import { contextBridge, ipcRenderer } from 'electron'
import type {
  AppSettings,
  BrowserStatePayload,
  CatalogApp,
  CatalogEmulator,
  CatalogGame,
  CloudGamingPlatformId,
  CloudGamingStatePayload,
  CurseForgeModpackFile,
  CurseForgeSearchParams,
  CurseForgeSearchResponse,
  CustomShortcut,
  DashboardSnapshot,
  DirectXApplyResult,
  DirectXRuntimeStatus,
  DiscordRpcStatus,
  DownloadItem,
  EmulatorId,
  FavoriteWebItem,
  HomebrewGameHit,
  HomebrewSearchParams,
  HomebrewSearchResponse,
  InstallMethod,
  JavaRuntimeInfo,
  LocalAudioTrack,
  MinecraftAccount,
  MinecraftInstance,
  MinecraftLogEvent,
  MinecraftServerEntry,
  MinecraftServerPingResult,
  MinecraftVersionItem,
  MinecraftWorldInfo,
  ModrinthAssetSearchParams,
  ModrinthAssetType,
  ModrinthModpackVersion,
  ModrinthSearchParams,
  ModrinthSearchResponse,
  NavSection,
  RecentBrowserItem,
  RomEntry,
  ScreenshotItem,
  SocialPlatformId,
  SocialStatePayload,
  StorageUsageSummary,
  StreamingStatePayload,
  ViewBounds
} from '@shared/types'

function subscribe<T>(channel: string, listener: (payload: T) => void): () => void {
  const handler = (_event: Electron.IpcRendererEvent, payload: T): void => {
    listener(payload)
  }
  ipcRenderer.on(channel, handler)
  return () => {
    ipcRenderer.removeListener(channel, handler)
  }
}

export const eduripApi = {
  windowControls: {
    minimize: (): Promise<void> => ipcRenderer.invoke('window:minimize'),
    toggleMaximize: (): Promise<boolean> => ipcRenderer.invoke('window:toggle-maximize'),
    isMaximized: (): Promise<boolean> => ipcRenderer.invoke('window:is-maximized'),
    close: (): Promise<void> => ipcRenderer.invoke('window:close'),
    relaunchApp: (): Promise<void> => ipcRenderer.invoke('app:relaunch'),
    onMaximizedChange: (cb: (maximized: boolean) => void) =>
      subscribe<boolean>('window:maximized', cb)
  },

  hub: {
    getSnapshot: (forceRefresh?: boolean): Promise<DashboardSnapshot> =>
      ipcRenderer.invoke('hub:get-snapshot', forceRefresh),
    onRecentsUpdated: (
      cb: (data: {
        recentBrowserItems: RecentBrowserItem[]
        favoriteWebItems: FavoriteWebItem[]
      }) => void
    ) => subscribe('store:recents-updated', cb)
  },

  settings: {
    update: (partial: Partial<AppSettings>): Promise<AppSettings> =>
      ipcRenderer.invoke('settings:update', partial),
    reset: (): Promise<AppSettings> => ipcRenderer.invoke('settings:reset'),
    getStorageUsage: (): Promise<StorageUsageSummary> =>
      ipcRenderer.invoke('settings:storage-usage'),
    clearTempFiles: (): Promise<number> => ipcRenderer.invoke('settings:clear-temp'),
    onChanged: (cb: (settings: AppSettings) => void) =>
      subscribe<AppSettings>('settings:changed', cb)
  },

  dialogs: {
    pickDirectory: (defaultPath?: string): Promise<string | null> =>
      ipcRenderer.invoke('dialog:pick-directory', defaultPath),
    pickExecutable: (title?: string): Promise<string | null> =>
      ipcRenderer.invoke('dialog:pick-executable', title),
    openPath: (targetPath: string): Promise<void> =>
      ipcRenderer.invoke('shell:open-path', targetPath),
    openExternal: (url: string): Promise<void> =>
      ipcRenderer.invoke('shell:open-external', url)
  },

  games: {
    list: (forceRefresh?: boolean): Promise<CatalogGame[]> =>
      ipcRenderer.invoke('games:list', forceRefresh),
    install: (gameId: string): Promise<DownloadItem> =>
      ipcRenderer.invoke('games:install', gameId),
    launch: (gameId: string): Promise<void> => ipcRenderer.invoke('games:launch', gameId),
    uninstall: (gameId: string): Promise<void> =>
      ipcRenderer.invoke('games:uninstall', gameId),
    toggleFavorite: (gameId: string): Promise<boolean> =>
      ipcRenderer.invoke('games:toggle-favorite', gameId),
    setCustomArgs: (gameId: string, args: string): Promise<void> =>
      ipcRenderer.invoke('games:set-args', gameId, args),
    relocate: (gameId: string, exePath: string): Promise<void> =>
      ipcRenderer.invoke('games:relocate', gameId, exePath),
    addCustom: (title: string, exePath: string, args?: string): Promise<void> =>
      ipcRenderer.invoke('games:add-custom', title, exePath, args),
    onChanged: (cb: (games: CatalogGame[]) => void) =>
      subscribe<CatalogGame[]>('games:changed', cb)
  },

  minecraft: {
    getVersions: (
      force?: boolean
    ): Promise<{
      latestRelease: string
      latestSnapshot: string
      versions: MinecraftVersionItem[]
    }> => ipcRenderer.invoke('mc:versions', force),
    getInstances: (): Promise<MinecraftInstance[]> => ipcRenderer.invoke('mc:instances'),
    createInstance: (params: {
      name: string
      version: string
      versionType: 'release' | 'snapshot'
      gameDir?: string
      ramMb?: number
      jvmArgs?: string
      javaPath?: string
    }): Promise<MinecraftInstance> => ipcRenderer.invoke('mc:create-instance', params),
    updateInstance: (
      id: string,
      patch: Partial<MinecraftInstance>
    ): Promise<MinecraftInstance> => ipcRenderer.invoke('mc:update-instance', id, patch),
    deleteInstance: (id: string, removeFiles?: boolean): Promise<void> =>
      ipcRenderer.invoke('mc:delete-instance', id, removeFiles),
    launch: (instanceId: string, allowDemo?: boolean, serverAddress?: string): Promise<void> =>
      ipcRenderer.invoke('mc:launch', instanceId, allowDemo, serverAddress),
    loginMicrosoft: (): Promise<MinecraftAccount> => ipcRenderer.invoke('mc:login-ms'),
    loginOffline: (username: string): Promise<MinecraftAccount> =>
      ipcRenderer.invoke('mc:login-offline', username),
    logoutMicrosoft: (): Promise<void> => ipcRenderer.invoke('mc:logout-ms'),
    getJavaRuntimes: (): Promise<JavaRuntimeInfo[]> => ipcRenderer.invoke('mc:java-runtimes'),
    installJavaRuntime: (majorVersion: number): Promise<DownloadItem> =>
      ipcRenderer.invoke('mc:install-java', majorVersion),
    removeJavaRuntime: (majorVersion: number): Promise<void> =>
      ipcRenderer.invoke('mc:remove-java', majorVersion),
    searchModrinthModpacks: (params?: ModrinthSearchParams): Promise<ModrinthSearchResponse> =>
      ipcRenderer.invoke('mc:modrinth-search', params),
    getModrinthVersions: (
      projectId: string,
      gameVersion?: string,
      loader?: string
    ): Promise<ModrinthModpackVersion[]> =>
      ipcRenderer.invoke('mc:modrinth-versions', projectId, gameVersion, loader),
    installModrinthModpack: (params: {
      projectId: string
      versionId?: string
      title?: string
      iconUrl?: string
    }): Promise<MinecraftInstance> => ipcRenderer.invoke('mc:modrinth-install', params),
    searchCurseForgeModpacks: (
      params?: CurseForgeSearchParams
    ): Promise<CurseForgeSearchResponse> => ipcRenderer.invoke('mc:curseforge-search', params),
    getCurseForgeFiles: (
      projectId: number,
      gameVersion?: string,
      loader?: string
    ): Promise<CurseForgeModpackFile[]> =>
      ipcRenderer.invoke('mc:curseforge-files', projectId, gameVersion, loader),
    installCurseForgeModpack: (params: {
      projectId: number
      fileId?: number
      title?: string
      iconUrl?: string
    }): Promise<MinecraftInstance> => ipcRenderer.invoke('mc:curseforge-install', params),
    searchModrinthAssets: (params: ModrinthAssetSearchParams): Promise<ModrinthSearchResponse> =>
      ipcRenderer.invoke('mc:modrinth-assets-search', params),
    installModrinthAsset: (params: {
      projectId: string
      instanceId: string
      projectType: ModrinthAssetType
      title?: string
    }): Promise<{ fileName: string; destPath: string }> =>
      ipcRenderer.invoke('mc:modrinth-asset-install', params),
    getServers: (): Promise<MinecraftServerEntry[]> => ipcRenderer.invoke('mc:servers-list'),
    addServer: (
      name: string,
      host: string,
      port?: number,
      editionNote?: string
    ): Promise<MinecraftServerEntry> =>
      ipcRenderer.invoke('mc:server-add', name, host, port, editionNote),
    removeServer: (id: string): Promise<void> => ipcRenderer.invoke('mc:server-remove', id),
    pingServer: (host: string, port?: number): Promise<MinecraftServerPingResult> =>
      ipcRenderer.invoke('mc:server-ping', host, port),
    listWorlds: (instanceId: string): Promise<MinecraftWorldInfo[]> =>
      ipcRenderer.invoke('mc:worlds-list', instanceId),
    exportWorld: (instanceId: string, worldFolder: string): Promise<string | null> =>
      ipcRenderer.invoke('mc:world-export', instanceId, worldFolder),
    importWorld: (instanceId: string): Promise<string | null> =>
      ipcRenderer.invoke('mc:world-import', instanceId),
    onChanged: (
      cb: (payload: {
        instances: MinecraftInstance[]
        servers?: MinecraftServerEntry[]
        account: MinecraftAccount | null
        javaRuntimes: JavaRuntimeInfo[]
      }) => void
    ) => subscribe('mc:changed', cb),
    onLog: (cb: (evt: MinecraftLogEvent) => void) => subscribe<MinecraftLogEvent>('mc:log', cb)
  },

  emulators: {
    list: (forceRefresh?: boolean): Promise<CatalogEmulator[]> =>
      ipcRenderer.invoke('emulators:list', forceRefresh),
    install: (id: EmulatorId): Promise<DownloadItem> =>
      ipcRenderer.invoke('emulators:install', id),
    uninstall: (id: EmulatorId): Promise<void> => ipcRenderer.invoke('emulators:uninstall', id),
    launch: (id: EmulatorId, romId?: string): Promise<void> =>
      ipcRenderer.invoke('emulators:launch', id, romId),
    pickAndImportRoms: (
      copyToVault: boolean,
      overrideEmulatorId?: EmulatorId
    ): Promise<RomEntry[]> =>
      ipcRenderer.invoke('emulators:pick-and-import-roms', copyToVault, overrideEmulatorId),
    removeRom: (romId: string, deleteFile?: boolean): Promise<void> =>
      ipcRenderer.invoke('emulators:remove-rom', romId, deleteFile),
    searchHomebrew: (params: HomebrewSearchParams): Promise<HomebrewSearchResponse> =>
      ipcRenderer.invoke('emulators:homebrew-search', params),
    installHomebrew: (hit: HomebrewGameHit): Promise<RomEntry> =>
      ipcRenderer.invoke('emulators:homebrew-install', hit),
    onChanged: (cb: (payload: { emulators: CatalogEmulator[]; roms: RomEntry[] }) => void) =>
      subscribe('emulators:changed', cb)
  },

  captures: {
    list: (): Promise<ScreenshotItem[]> => ipcRenderer.invoke('captures:list'),
    takeWindow: (): Promise<ScreenshotItem> => ipcRenderer.invoke('captures:take-window'),
    takeScreen: (): Promise<ScreenshotItem> => ipcRenderer.invoke('captures:take-screen'),
    copyToClipboard: (fileName: string): Promise<void> =>
      ipcRenderer.invoke('captures:copy', fileName),
    exportPng: (fileName: string): Promise<string | null> =>
      ipcRenderer.invoke('captures:export', fileName),
    delete: (fileName: string): Promise<void> => ipcRenderer.invoke('captures:delete', fileName),
    openFolder: (): Promise<string> => ipcRenderer.invoke('captures:open-dir'),
    onChanged: (cb: (items: ScreenshotItem[]) => void) =>
      subscribe<ScreenshotItem[]>('captures:changed', cb),
    onCaptured: (cb: (item: ScreenshotItem) => void) =>
      subscribe<ScreenshotItem>('captures:captured', cb)
  },

  audio: {
    pickLocalTracks: (): Promise<LocalAudioTrack[]> => ipcRenderer.invoke('audio:pick-tracks')
  },

  system: {
    toggleUsbPortable: (
      enabled: boolean,
      migrateExisting: boolean
    ): Promise<{ dataDir: string; usbPortableMode: boolean; migratedFiles: number }> =>
      ipcRenderer.invoke('system:toggle-usb-portable', enabled, migrateExisting),
    toggleStealth: (): Promise<boolean> => ipcRenderer.invoke('system:toggle-stealth'),
    setStealth: (active: boolean): Promise<boolean> =>
      ipcRenderer.invoke('system:set-stealth', active),
    getStealth: (): Promise<boolean> => ipcRenderer.invoke('system:get-stealth'),
    nukeAllAndQuit: (): Promise<void> => ipcRenderer.invoke('system:nuke-all'),
    onStealthChanged: (cb: (active: boolean) => void) =>
      subscribe<boolean>('system:stealth-changed', cb),
    onOpenNukePrompt: (cb: () => void) => subscribe<void>('system:open-nuke-prompt', cb)
  },

  apps: {
    list: (forceRefresh?: boolean): Promise<CatalogApp[]> =>
      ipcRenderer.invoke('apps:list', forceRefresh),
    install: (appId: string, method?: InstallMethod): Promise<DownloadItem> =>
      ipcRenderer.invoke('apps:install', appId, method),
    launch: (appId: string): Promise<void> => ipcRenderer.invoke('apps:launch', appId),
    uninstall: (appId: string): Promise<void> => ipcRenderer.invoke('apps:uninstall', appId),
    setCustomArgs: (appId: string, args: string): Promise<void> =>
      ipcRenderer.invoke('apps:set-args', appId, args),
    addCustom: (name: string, exePath: string, args?: string): Promise<void> =>
      ipcRenderer.invoke('apps:add-custom', name, exePath, args),
    sweepTraces: (): Promise<{
      removedRegistryKeys: number
      removedRegistryValues: number
      removedShortcuts: number
      removedDirectories: number
      removedFiles: number
    }> => ipcRenderer.invoke('apps:sweep-traces'),
    onChanged: (cb: (apps: CatalogApp[]) => void) =>
      subscribe<CatalogApp[]>('apps:changed', cb)
  },

  directx: {
    getStatus: (): Promise<DirectXRuntimeStatus> => ipcRenderer.invoke('directx:status'),
    install: (): Promise<DownloadItem> => ipcRenderer.invoke('directx:install'),
    uninstall: (): Promise<void> => ipcRenderer.invoke('directx:uninstall'),
    applyToFolder: (
      folderPath: string,
      arch?: 'auto' | 'x64' | 'x86'
    ): Promise<DirectXApplyResult> =>
      ipcRenderer.invoke('directx:apply-folder', folderPath, arch),
    removeFromFolder: (folderPath: string): Promise<number> =>
      ipcRenderer.invoke('directx:remove-folder', folderPath),
    onChanged: (cb: (status: DirectXRuntimeStatus) => void) =>
      subscribe<DirectXRuntimeStatus>('directx:changed', cb)
  },

  discordRpc: {
    getStatus: (): Promise<DiscordRpcStatus> => ipcRenderer.invoke('discord-rpc:status'),
    setNavigation: (section: NavSection, subContext?: string): Promise<void> =>
      ipcRenderer.invoke('discord-rpc:set-nav', section, subContext),
    reconnect: (): Promise<DiscordRpcStatus> => ipcRenderer.invoke('discord-rpc:reconnect'),
    onStatus: (cb: (status: DiscordRpcStatus) => void) =>
      subscribe<DiscordRpcStatus>('discord-rpc:status', cb)
  },

  downloads: {
    list: (): Promise<DownloadItem[]> => ipcRenderer.invoke('downloads:list'),
    pause: (id: string): Promise<boolean> => ipcRenderer.invoke('downloads:pause', id),
    resume: (id: string): Promise<boolean> => ipcRenderer.invoke('downloads:resume', id),
    cancel: (id: string): Promise<boolean> => ipcRenderer.invoke('downloads:cancel', id),
    retry: (id: string): Promise<boolean> => ipcRenderer.invoke('downloads:retry', id),
    clearHistory: (): Promise<void> => ipcRenderer.invoke('downloads:clear-history'),
    onChanged: (cb: (items: DownloadItem[]) => void) =>
      subscribe<DownloadItem[]>('downloads:changed', cb)
  },

  embed: {
    setSurface: (
      surface: 'none' | 'browser-games' | 'streaming' | 'social' | 'cloud-gaming'
    ): Promise<void> => ipcRenderer.invoke('embed:set-surface', surface),
    setBounds: (bounds: ViewBounds): Promise<void> =>
      ipcRenderer.invoke('embed:set-bounds', bounds),
    setOverlayHidden: (hidden: boolean): Promise<void> =>
      ipcRenderer.invoke('embed:set-overlay-hidden', hidden)
  },

  browser: {
    getState: (): Promise<BrowserStatePayload> => ipcRenderer.invoke('browser:get-state'),
    newTab: (url?: string): Promise<BrowserStatePayload> =>
      ipcRenderer.invoke('browser:new-tab', url),
    switchTab: (tabId: string): Promise<BrowserStatePayload> =>
      ipcRenderer.invoke('browser:switch-tab', tabId),
    closeTab: (tabId: string): Promise<BrowserStatePayload> =>
      ipcRenderer.invoke('browser:close-tab', tabId),
    navigate: (url: string): Promise<void> => ipcRenderer.invoke('browser:navigate', url),
    action: (
      action: 'back' | 'forward' | 'reload' | 'stop' | 'toggle-mute'
    ): Promise<void> => ipcRenderer.invoke('browser:action', action),
    setFullscreen: (fs: boolean): Promise<BrowserStatePayload> =>
      ipcRenderer.invoke('browser:set-fullscreen', fs),
    clearData: (): Promise<void> => ipcRenderer.invoke('browser:clear-data'),
    onState: (cb: (st: BrowserStatePayload) => void) =>
      subscribe<BrowserStatePayload>('browser:state', cb)
  },

  streaming: {
    getState: (): Promise<StreamingStatePayload> => ipcRenderer.invoke('streaming:get-state'),
    navigate: (url: string): Promise<void> => ipcRenderer.invoke('streaming:navigate', url),
    action: (
      action: 'back' | 'forward' | 'reload' | 'stop' | 'home' | 'toggle-mute'
    ): Promise<void> => ipcRenderer.invoke('streaming:action', action),
    setFullscreen: (fs: boolean): Promise<StreamingStatePayload> =>
      ipcRenderer.invoke('streaming:set-fullscreen', fs),
    clearData: (): Promise<void> => ipcRenderer.invoke('streaming:clear-data'),
    onState: (cb: (st: StreamingStatePayload) => void) =>
      subscribe<StreamingStatePayload>('streaming:state', cb)
  },

  social: {
    getState: (): Promise<SocialStatePayload> => ipcRenderer.invoke('social:get-state'),
    selectPlatform: (id: SocialPlatformId): Promise<SocialStatePayload> =>
      ipcRenderer.invoke('social:select', id),
    action: (
      action: 'back' | 'forward' | 'reload' | 'home' | 'toggle-mute'
    ): Promise<void> => ipcRenderer.invoke('social:action', action),
    setFullscreen: (fs: boolean): Promise<SocialStatePayload> =>
      ipcRenderer.invoke('social:set-fullscreen', fs),
    clearSession: (id: SocialPlatformId): Promise<void> =>
      ipcRenderer.invoke('social:clear-session', id),
    onState: (cb: (st: SocialStatePayload) => void) =>
      subscribe<SocialStatePayload>('social:state', cb)
  },

  cloudGaming: {
    getState: (): Promise<CloudGamingStatePayload> => ipcRenderer.invoke('cloud:get-state'),
    selectPlatform: (id: CloudGamingPlatformId): Promise<CloudGamingStatePayload> =>
      ipcRenderer.invoke('cloud:select', id),
    action: (
      action: 'back' | 'forward' | 'reload' | 'home' | 'toggle-mute'
    ): Promise<void> => ipcRenderer.invoke('cloud:action', action),
    setFullscreen: (fs: boolean): Promise<CloudGamingStatePayload> =>
      ipcRenderer.invoke('cloud:set-fullscreen', fs),
    clearSession: (id: CloudGamingPlatformId): Promise<void> =>
      ipcRenderer.invoke('cloud:clear-session', id),
    onState: (cb: (st: CloudGamingStatePayload) => void) =>
      subscribe<CloudGamingStatePayload>('cloud:state', cb)
  },

  favorites: {
    toggleWeb: (
      item: Omit<FavoriteWebItem, 'id' | 'addedAt'>
    ): Promise<{ added: boolean; items: FavoriteWebItem[] }> =>
      ipcRenderer.invoke('favorites:toggle-web', item)
  },

  shortcuts: {
    add: (params: {
      name: string
      target: string
      args?: string
      kind: 'exe' | 'url'
      accentColor?: string
    }): Promise<CustomShortcut[]> => ipcRenderer.invoke('shortcuts:add', params),
    remove: (id: string): Promise<CustomShortcut[]> =>
      ipcRenderer.invoke('shortcuts:remove', id),
    launch: (id: string): Promise<{ openedUrl?: string; launchedExe?: string }> =>
      ipcRenderer.invoke('shortcuts:launch', id)
  }
}

export type EduRipBridge = typeof eduripApi

contextBridge.exposeInMainWorld('edurip', eduripApi)
