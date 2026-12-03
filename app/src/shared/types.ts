export type AppLanguage = 'en' | 'pt-PT'

export type ThemeId =
  | 'obsidian'
  | 'emerald'
  | 'crimson'
  | 'midnight'
  | 'light'
  | 'glass-deck'
  | 'glass-sunset'
  | 'glass-aurora'
  | 'glass-sakura'
  | 'glass-frost'
  | 'glass-cyber'

export type AnimatedBackgroundId =
  | 'orbs'
  | 'aurora'
  | 'mesh'
  | 'starfield'
  | 'particles'
  | 'grid'
  | 'none'

export type NavSection =
  | 'home'
  | 'games'
  | 'cloud-gaming'
  | 'browser-games'
  | 'streaming'
  | 'applications'
  | 'captures'
  | 'social'
  | 'downloads'
  | 'settings'

export type DohProviderId = 'off' | 'cloudflare' | 'google' | 'quad9' | 'custom'
export type ProxyMode = 'system' | 'direct' | 'custom'

export interface NetworkPrivacySettings {
  dohProvider: DohProviderId
  dohCustomUrl: string
  proxyMode: ProxyMode
  proxyUrl: string
}

export type BossKeyMode = 'camouflage' | 'hide'

export interface BossKeySettings {
  enabled: boolean
  shortcut: string
  mode: BossKeyMode
  muteAudio: boolean
  screenshotShortcut: string
}

export interface LocalAudioTrack {
  id: string
  title: string
  filePath: string
}

export interface AudioPlayerSettings {
  volume: number
  lastStationId: string
  localTracks: LocalAudioTrack[]
}

export interface BrowserSettings {
  homeUrl: string
  muteByDefault: boolean
  blockPopupsToExternal: boolean
}

export interface MinecraftDefaultSettings {
  defaultRamMb: number
  defaultJvmArgs: string
  customJavaPath: string
  showSnapshots: boolean
}

export const DEFAULT_DISCORD_RPC_CLIENT_ID = '1577038559200935996'

export interface DiscordRpcSettings {
  enabled: boolean
  clientId: string
  showElapsedTime: boolean
  showDetailedActivity: boolean
}

export type DiscordRpcConnectionState =
  | 'disabled'
  | 'needs-client-id'
  | 'connecting'
  | 'connected'
  | 'waiting-for-discord'
  | 'error'

export interface DiscordRpcActivityPreview {
  details: string
  state: string
  largeImageKey: string
  largeImageText: string
  smallImageKey?: string
  smallImageText?: string
  startTimestamp?: number
  sourceKind: 'game' | 'minecraft' | 'app' | 'download' | 'section'
}

export interface DiscordRpcStatus {
  connectionState: DiscordRpcConnectionState
  enabled: boolean
  clientIdConfigured: boolean
  connectedUser?: string
  pipeName?: string
  lastError?: string
  activity: DiscordRpcActivityPreview
}

export interface AppSettings {
  language: AppLanguage
  languageConfigured: boolean
  askLanguageOnStartup: boolean
  theme: ThemeId
  animatedBackground: AnimatedBackgroundId
  usbPortableMode: boolean
  dataDir: string
  downloadDir: string
  launchOnStartup: boolean
  startupSection: NavSection
  hardwareAcceleration: boolean
  screenShareProof: boolean
  browser: BrowserSettings
  minecraft: MinecraftDefaultSettings
  discordRpc: DiscordRpcSettings
  network: NetworkPrivacySettings
  bossKey: BossKeySettings
  audio: AudioPlayerSettings
}

export type DownloadStatus =
  | 'queued'
  | 'downloading'
  | 'paused'
  | 'verifying'
  | 'extracting'
  | 'installing'
  | 'completed'
  | 'failed'
  | 'cancelled'

export type DownloadCategory =
  | 'game'
  | 'app'
  | 'minecraft'
  | 'java-runtime'
  | 'emulator'
  | 'other'

export interface DownloadItem {
  id: string
  title: string
  url: string
  destinationPath: string
  extractDir?: string
  category: DownloadCategory
  targetId?: string
  version?: string
  status: DownloadStatus
  bytesDownloaded: number
  totalBytes: number
  speedBytesPerSec: number
  etaSeconds: number | null
  progressPercent: number
  extractionPercent: number
  supportsResume: boolean
  expectedSha256?: string
  checksumVerified?: boolean
  error?: string
  createdAt: string
  completedAt?: string
}

export interface LocalizedText {
  en: string
  'pt-PT': string
}

export interface CatalogGame {
  id: string
  title: string
  developer: string
  license: string
  website: string
  description: LocalizedText
  tags: string[]
  accentColor: string
  iconKey: string
  approxSizeLabel: string
  latestVersion: string | null
  downloadUrl?: string
  expectedSha256?: string
  installed: boolean
  installedVersion?: string
  installDir?: string
  executablePath?: string
  executableMissing?: boolean
  customArgs?: string
  favorite: boolean
  lastPlayedAt?: string
  isCustom?: boolean
}

export interface InstalledGameRecord {
  id: string
  title: string
  version: string
  installDir: string
  executablePath: string
  customArgs: string
  installedAt: string
  lastPlayedAt?: string
  isCustom?: boolean
  developer?: string
  description?: LocalizedText
}

export interface MinecraftVersionItem {
  id: string
  type: 'release' | 'snapshot' | 'old_beta' | 'old_alpha'
  url: string
  releaseTime: string
}

export type MinecraftModLoader = 'vanilla' | 'fabric' | 'quilt' | 'forge' | 'neoforge'

export interface MinecraftInstance {
  id: string
  name: string
  version: string
  versionType: 'release' | 'snapshot'
  gameDir: string
  ramMb: number
  jvmArgs: string
  javaPath: string // empty means auto-managed portable runtime
  createdAt: string
  lastPlayedAt?: string
  favorite: boolean
  ready?: boolean
  loader?: MinecraftModLoader
  loaderVersion?: string
  modpack?: {
    source?: 'modrinth' | 'curseforge'
    projectId: string
    versionId: string
    versionNumber: string
    title: string
    iconUrl?: string
  }
}

export type CurseForgeSortField =
  | 'downloads'
  | 'popularity'
  | 'featured'
  | 'updated'
  | 'name'

export interface CurseForgeSearchParams {
  query?: string
  gameVersion?: string
  loader?: string
  sort?: CurseForgeSortField
  limit?: number
  offset?: number
}

export interface CurseForgeModpackHit {
  projectId: number
  slug: string
  title: string
  description: string
  author: string
  iconUrl: string | null
  downloads: number
  categories: string[]
  gameVersions: string[]
  loaders: string[]
  latestFileId: number | null
  websiteUrl: string
  dateModified: string
}

export interface CurseForgeSearchResponse {
  hits: CurseForgeModpackHit[]
  offset: number
  limit: number
  totalHits: number
}

export interface CurseForgeModpackFile {
  id: number
  projectId: number
  displayName: string
  fileName: string
  releaseType: 'release' | 'beta' | 'alpha'
  gameVersions: string[]
  loaders: string[]
  fileDate: string
  downloadCount: number
  fileLength: number
  downloadUrl: string | null
  sha1?: string
}

export type ModrinthSortIndex =
  | 'downloads'
  | 'relevance'
  | 'follows'
  | 'updated'
  | 'newest'

export interface ModrinthSearchParams {
  query?: string
  gameVersion?: string
  loader?: string
  sort?: ModrinthSortIndex
  limit?: number
  offset?: number
}

export interface ModrinthModpackHit {
  projectId: string
  slug: string
  title: string
  description: string
  author: string
  iconUrl: string | null
  downloads: number
  follows: number
  categories: string[]
  versions: string[]
  latestVersion: string
  dateModified: string
}

export interface ModrinthSearchResponse {
  hits: ModrinthModpackHit[]
  offset: number
  limit: number
  totalHits: number
}

export interface ModrinthModpackVersion {
  id: string
  projectId: string
  name: string
  versionNumber: string
  versionType: 'release' | 'beta' | 'alpha'
  loaders: string[]
  gameVersions: string[]
  datePublished: string
  downloads: number
  fileName: string
  fileUrl: string
  fileSize: number
  sha1?: string
}

export type MinecraftAuthMode = 'microsoft' | 'offline'

export interface MinecraftAccount {
  mode: MinecraftAuthMode
  uuid: string
  username: string
  ownsMinecraft: boolean
  authenticatedAt: string
  expiresAt: number
}

export interface JavaRuntimeInfo {
  majorVersion: number
  versionLabel: string
  installDir: string
  javaExecutable: string
  installed: boolean
}

export interface DirectXAppliedFolder {
  folderPath: string
  arch: 'x64' | 'x86' | 'mixed'
  dllCount: number
  appliedAt: string
}

export interface DirectXRuntimeStatus {
  installed: boolean
  version: string
  installDir: string
  x64Dir: string
  x86Dir: string
  x64Count: number
  x86Count: number
  installedAt?: string
  appliedFolders: DirectXAppliedFolder[]
}

export interface DirectXApplyResult {
  folderPath: string
  arch: 'x64' | 'x86' | 'mixed'
  targetDirectories: string[]
  dllCount: number
}

export type InstallMethod = 'portable' | 'per-user'

export interface CatalogApp {
  id: string
  name: string
  publisher: string
  website: string
  license: string
  category: string
  description: LocalizedText
  accentColor: string
  iconKey: string
  supportedMethods: InstallMethod[]
  preferredMethod: InstallMethod
  latestVersion: string | null
  installed: boolean
  installedVersion?: string
  installMethod?: InstallMethod
  installDir?: string
  executablePath?: string
  executableMissing?: boolean
  uninstallerPath?: string
  customArgs: string
  installedAt?: string
  lastOpenedAt?: string
  isCustom?: boolean
}

export interface InstalledAppRecord {
  id: string
  name: string
  version: string
  installMethod: InstallMethod
  installDir: string
  executablePath: string
  uninstallerPath?: string
  customArgs: string
  installedAt: string
  lastOpenedAt?: string
  isCustom?: boolean
  publisher?: string
  description?: LocalizedText
}

export interface BrowserPortalSite {
  id: string
  name: string
  url: string
  accentColor: string
  tagline: LocalizedText
}

export interface BrowserTabState {
  id: string
  title: string
  url: string
  isLoading: boolean
  canGoBack: boolean
  canGoForward: boolean
  isMuted: boolean
  favicon?: string
  loadError?: string
}

export interface BrowserStatePayload {
  tabs: BrowserTabState[]
  activeTabId: string | null
  isFullscreen: boolean
  adblockCount?: number
  ublockLoaded?: boolean
}

export interface StreamingStatePayload {
  url: string
  homeUrl: string
  title: string
  isLoading: boolean
  canGoBack: boolean
  canGoForward: boolean
  isMuted: boolean
  isFullscreen: boolean
  adblockCount: number
  ublockLoaded: boolean
  loadError?: string
}

export type SocialPlatformId = 'discord' | 'instagram' | 'facebook' | 'youtube'

export interface SocialPlatformState {
  id: SocialPlatformId
  name: string
  homeUrl: string
  currentUrl: string
  title: string
  partition: string
  isLoading: boolean
  canGoBack: boolean
  canGoForward: boolean
  isMuted: boolean
  blockedReason?: string
}

export interface SocialStatePayload {
  platforms: Record<SocialPlatformId, SocialPlatformState>
  activePlatform: SocialPlatformId
  isFullscreen: boolean
  adblockCount?: number
  ublockLoaded?: boolean
}

export interface ViewBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface FavoriteWebItem {
  id: string
  title: string
  url: string
  category: 'browser-game' | 'website'
  addedAt: string
}

export interface RecentBrowserItem {
  id: string
  title: string
  url: string
  siteName: string
  visitedAt: string
}

export interface CustomShortcut {
  id: string
  name: string
  target: string
  args: string
  kind: 'exe' | 'url'
  accentColor: string
  createdAt: string
  lastUsedAt?: string
}

export interface RecentActivityItem {
  id: string
  targetId: string
  title: string
  kind: 'game' | 'minecraft' | 'app'
  subtitle?: string
  timestamp: string
}

export interface StorageUsageSummary {
  dataDir: string
  downloadDir: string
  usbPortableMode: boolean
  usbDataDir: string
  totalBytes: number
  gamesBytes: number
  minecraftBytes: number
  runtimesBytes: number
  appsBytes: number
  emulatorsBytes: number
  screenshotsBytes: number
  downloadsBytes: number
  tempBytes: number
  systemTotalRamMb: number
}

export type EmulatorId = 'eden' | 'mgba' | 'melonds' | 'snes9x' | 'duckstation'

export type HomebrewPlatform = 'switch' | 'gba' | 'gbc' | 'gb'

export interface HomebrewGameHit {
  id: string
  title: string
  author: string
  description: string
  platform: HomebrewPlatform
  consoleShort: string
  emulatorId: EmulatorId
  license: string
  version: string
  downloadUrl: string
  fileName: string
  isZip: boolean
  binaryHint?: string
  iconUrl: string | null
  sizeBytes?: number
  sha256?: string
  sourceName: string
  websiteUrl?: string
}

export interface HomebrewSearchParams {
  platform: HomebrewPlatform
  query?: string
  page?: number
  limit?: number
}

export interface HomebrewSearchResponse {
  hits: HomebrewGameHit[]
  totalHits: number
  sourceName: string
}

export interface CatalogEmulator {
  id: EmulatorId
  name: string
  consoleName: string
  consoleShort: string
  developer: string
  license: string
  website: string
  description: LocalizedText
  extensions: string[]
  accentColor: string
  approxSizeLabel: string
  latestVersion: string | null
  installed: boolean
  installedVersion?: string
  installDir?: string
  executablePath?: string
  savesDir: string
}

export interface InstalledEmulatorRecord {
  id: EmulatorId
  name: string
  version: string
  installDir: string
  executablePath: string
  installedAt: string
  lastPlayedAt?: string
}

export interface RomEntry {
  id: string
  title: string
  emulatorId: EmulatorId
  consoleShort: string
  filePath: string
  fileName: string
  sizeBytes: number
  copiedToVault: boolean
  addedAt: string
  lastPlayedAt?: string
}

export type CloudGamingPlatformId = 'geforcenow' | 'xcloud' | 'luna'

export interface CloudGamingPlatformState {
  id: CloudGamingPlatformId
  name: string
  homeUrl: string
  currentUrl: string
  title: string
  partition: string
  isLoading: boolean
  canGoBack: boolean
  canGoForward: boolean
  isMuted: boolean
}

export interface CloudGamingStatePayload {
  platforms: Record<CloudGamingPlatformId, CloudGamingPlatformState>
  activePlatform: CloudGamingPlatformId
  isFullscreen: boolean
  adblockCount?: number
}

export type ModrinthAssetType = 'shader' | 'resourcepack'

export interface ModrinthAssetSearchParams {
  projectType: ModrinthAssetType
  query?: string
  gameVersion?: string
  loader?: string
  sort?: ModrinthSortIndex
  limit?: number
  offset?: number
}

export interface MinecraftServerEntry {
  id: string
  name: string
  host: string
  port: number
  editionNote?: string
  addedAt: string
}

export interface MinecraftServerPingResult {
  online: boolean
  latencyMs: number | null
  playersOnline?: number
  playersMax?: number
  versionName?: string
  motd?: string
  error?: string
}

export interface MinecraftWorldInfo {
  folderName: string
  worldPath: string
  sizeBytes: number
  lastPlayedAt: string
}

export interface ScreenshotItem {
  id: string
  fileName: string
  filePath: string
  sizeBytes: number
  createdAt: string
  source: 'window' | 'screen'
  dataUrl?: string
}

export interface MinecraftLogEvent {
  instanceId: string
  line: string
  level: 'info' | 'warn' | 'error'
  timestamp: string
}

export interface DashboardSnapshot {
  settings: AppSettings
  games: CatalogGame[]
  apps: CatalogApp[]
  emulators: CatalogEmulator[]
  roms: RomEntry[]
  minecraftInstances: MinecraftInstance[]
  minecraftServers: MinecraftServerEntry[]
  minecraftAccount: MinecraftAccount | null
  javaRuntimes: JavaRuntimeInfo[]
  downloads: DownloadItem[]
  screenshots: ScreenshotItem[]
  favoriteWebItems: FavoriteWebItem[]
  recentBrowserItems: RecentBrowserItem[]
  customShortcuts: CustomShortcut[]
  recentActivity: RecentActivityItem[]
}
