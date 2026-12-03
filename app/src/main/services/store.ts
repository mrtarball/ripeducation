import fs from 'fs'
import path from 'path'
import type {
  AppSettings,
  CustomShortcut,
  DownloadItem,
  FavoriteWebItem,
  InstalledAppRecord,
  InstalledEmulatorRecord,
  InstalledGameRecord,
  MinecraftInstance,
  MinecraftServerEntry,
  RecentActivityItem,
  RecentBrowserItem,
  RomEntry
} from '@shared/types'
import { DEFAULT_MINECRAFT_SERVERS } from '@shared/catalog'
import { DEFAULT_DISCORD_RPC_CLIENT_ID } from '@shared/types'
import { PathManager, readBootstrapConfig } from './paths'

export interface PersistentState {
  settings: AppSettings
  installedGames: Record<string, InstalledGameRecord>
  favoriteGameIds: string[]
  minecraftInstances: MinecraftInstance[]
  minecraftServers: MinecraftServerEntry[]
  installedApps: Record<string, InstalledAppRecord>
  installedEmulators: Record<string, InstalledEmulatorRecord>
  roms: RomEntry[]
  appCustomArgs: Record<string, string>
  gameCustomArgs: Record<string, string>
  favoriteWebItems: FavoriteWebItem[]
  recentBrowserItems: RecentBrowserItem[]
  customShortcuts: CustomShortcut[]
  recentActivity: RecentActivityItem[]
  downloadHistory: DownloadItem[]
}

export class StateStore {
  private state: PersistentState
  private pathManager: PathManager

  constructor(pathManager: PathManager) {
    this.pathManager = pathManager
    this.state = this.loadFromDisk()
    this.pathManager.setDownloadDir(this.state.settings.downloadDir)
  }

  public getDefaultSettings(): AppSettings {
    const bootstrap = readBootstrapConfig()
    const dataDir = this.pathManager.getDataDir()
    return {
      language: 'pt-PT',
      languageConfigured: false,
      askLanguageOnStartup: true,
      theme: 'obsidian',
      animatedBackground: 'orbs',
      usbPortableMode: bootstrap.usbPortableMode,
      dataDir,
      downloadDir: path.join(dataDir, 'downloads'),
      launchOnStartup: false,
      startupSection: 'home',
      hardwareAcceleration: bootstrap.hardwareAcceleration,
      screenShareProof: true,
      browser: {
        homeUrl: 'https://poki.com',
        muteByDefault: false,
        blockPopupsToExternal: true
      },
      minecraft: {
        defaultRamMb: 4096,
        defaultJvmArgs: '-XX:+UnlockExperimentalVMOptions -XX:+UseG1GC -XX:G1NewSizePercent=20 -XX:G1ReservePercent=20 -XX:MaxGCPauseMillis=50 -XX:G1HeapRegionSize=32M',
        customJavaPath: '',
        showSnapshots: false
      },
      discordRpc: {
        enabled: true,
        clientId: (process.env.EDURIP_DISCORD_CLIENT_ID || DEFAULT_DISCORD_RPC_CLIENT_ID).trim(),
        showElapsedTime: true,
        showDetailedActivity: true
      },
      network: {
        dohProvider: 'off',
        dohCustomUrl: '',
        proxyMode: 'system',
        proxyUrl: ''
      },
      bossKey: {
        enabled: true,
        shortcut: 'CommandOrControl+Shift+Q',
        mode: 'camouflage',
        muteAudio: true,
        screenshotShortcut: 'CommandOrControl+Shift+S'
      },
      audio: {
        volume: 0.55,
        lastStationId: 'groovesalad',
        localTracks: []
      }
    }
  }

  private getInitialState(): PersistentState {
    return {
      settings: this.getDefaultSettings(),
      installedGames: {},
      favoriteGameIds: [],
      minecraftInstances: [],
      minecraftServers: [...DEFAULT_MINECRAFT_SERVERS],
      installedApps: {},
      installedEmulators: {},
      roms: [],
      appCustomArgs: {},
      gameCustomArgs: {},
      favoriteWebItems: [],
      recentBrowserItems: [],
      customShortcuts: [],
      recentActivity: [],
      downloadHistory: []
    }
  }

  private loadFromDisk(): PersistentState {
    const fallback = this.getInitialState()
    const file = this.pathManager.getStoreFilePath()
    try {
      if (fs.existsSync(file)) {
        const raw = JSON.parse(fs.readFileSync(file, 'utf-8'))
        const mergedSettings: AppSettings = {
          ...fallback.settings,
          ...(raw.settings || {}),
          usbPortableMode: readBootstrapConfig().usbPortableMode,
          dataDir: this.pathManager.getDataDir(),
          screenShareProof:
            typeof raw.settings?.screenShareProof === 'boolean'
              ? raw.settings.screenShareProof
              : true,
          browser: {
            ...fallback.settings.browser,
            ...(raw.settings?.browser || {})
          },
          minecraft: {
            ...fallback.settings.minecraft,
            ...(raw.settings?.minecraft || {})
          },
          discordRpc: {
            ...fallback.settings.discordRpc,
            ...(raw.settings?.discordRpc || {}),
            clientId:
              (raw.settings?.discordRpc?.clientId || '').trim() ||
              fallback.settings.discordRpc.clientId
          },
          network: {
            ...fallback.settings.network,
            ...(raw.settings?.network || {})
          },
          bossKey: {
            ...fallback.settings.bossKey,
            ...(raw.settings?.bossKey || {})
          },
          audio: {
            ...fallback.settings.audio,
            ...(raw.settings?.audio || {})
          }
        }
        return {
          ...fallback,
          ...raw,
          minecraftServers:
            Array.isArray(raw.minecraftServers) && raw.minecraftServers.length > 0
              ? raw.minecraftServers
              : [...DEFAULT_MINECRAFT_SERVERS],
          installedEmulators: raw.installedEmulators || {},
          roms: Array.isArray(raw.roms) ? raw.roms : [],
          settings: mergedSettings
        }
      }
    } catch {
      // Recover safely from corrupted state file
    }
    return fallback
  }

  public save(): void {
    const file = this.pathManager.getStoreFilePath()
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const tmpFile = `${file}.tmp`
    fs.writeFileSync(tmpFile, JSON.stringify(this.state, null, 2), 'utf-8')
    fs.renameSync(tmpFile, file)
  }

  public getState(): PersistentState {
    return this.state
  }

  public getSettings(): AppSettings {
    return this.state.settings
  }

  public updateSettings(partial: Partial<AppSettings>): AppSettings {
    this.state.settings = {
      ...this.state.settings,
      ...partial,
      browser: {
        ...this.state.settings.browser,
        ...(partial.browser || {})
      },
      minecraft: {
        ...this.state.settings.minecraft,
        ...(partial.minecraft || {})
      },
      discordRpc: {
        ...this.state.settings.discordRpc,
        ...(partial.discordRpc || {}),
        clientId:
          ((partial.discordRpc?.clientId ?? this.state.settings.discordRpc.clientId) || '').trim() ||
          DEFAULT_DISCORD_RPC_CLIENT_ID
      },
      network: {
        ...this.state.settings.network,
        ...(partial.network || {})
      },
      bossKey: {
        ...this.state.settings.bossKey,
        ...(partial.bossKey || {})
      },
      audio: {
        ...this.state.settings.audio,
        ...(partial.audio || {})
      }
    }
    this.save()
    return this.state.settings
  }

  public resetSettingsOnly(): AppSettings {
    const fresh = this.getDefaultSettings()
    // Keep chosen dataDir unless user explicitly changes it, or reset to default portable dir
    this.state.settings = {
      ...fresh,
      language: this.state.settings.language,
      languageConfigured: true
    }
    this.pathManager.setDownloadDir(this.state.settings.downloadDir)
    this.save()
    return this.state.settings
  }

  public recordActivity(item: Omit<RecentActivityItem, 'id' | 'timestamp'>): void {
    const entry: RecentActivityItem = {
      ...item,
      id: `${item.kind}-${item.targetId}-${Date.now()}`,
      timestamp: new Date().toISOString()
    }
    this.state.recentActivity = [
      entry,
      ...this.state.recentActivity.filter(
        (existing) => !(existing.kind === item.kind && existing.targetId === item.targetId)
      )
    ].slice(0, 24)
    this.save()
  }

  public recordBrowserVisit(title: string, url: string, siteName: string): void {
    if (!url.startsWith('http://') && !url.startsWith('https://')) return
    const entry: RecentBrowserItem = {
      id: `visit-${Date.now()}`,
      title: title || url,
      url,
      siteName,
      visitedAt: new Date().toISOString()
    }
    this.state.recentBrowserItems = [
      entry,
      ...this.state.recentBrowserItems.filter((item) => item.url !== url)
    ].slice(0, 30)
    this.save()
  }

  public toggleFavoriteGame(gameId: string): boolean {
    const idx = this.state.favoriteGameIds.indexOf(gameId)
    let isFav = false
    if (idx >= 0) {
      this.state.favoriteGameIds.splice(idx, 1)
    } else {
      this.state.favoriteGameIds.push(gameId)
      isFav = true
    }
    this.save()
    return isFav
  }

  public toggleFavoriteWeb(item: Omit<FavoriteWebItem, 'id' | 'addedAt'>): boolean {
    const existingIdx = this.state.favoriteWebItems.findIndex((f) => f.url === item.url)
    if (existingIdx >= 0) {
      this.state.favoriteWebItems.splice(existingIdx, 1)
      this.save()
      return false
    }
    this.state.favoriteWebItems.unshift({
      ...item,
      id: `favweb-${Date.now()}`,
      addedAt: new Date().toISOString()
    })
    this.save()
    return true
  }

  public upsertDownloadHistory(item: DownloadItem): void {
    const idx = this.state.downloadHistory.findIndex((d) => d.id === item.id)
    if (idx >= 0) {
      this.state.downloadHistory[idx] = item
    } else {
      this.state.downloadHistory.unshift(item)
    }
    this.state.downloadHistory = this.state.downloadHistory.slice(0, 100)
    this.save()
  }

  public clearDownloadHistory(): void {
    this.state.downloadHistory = []
    this.save()
  }
}
