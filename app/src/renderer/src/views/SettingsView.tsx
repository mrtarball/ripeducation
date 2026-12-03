import {
  AlertTriangle,
  Ban,
  CircleDot,
  Download,
  ExternalLink,
  EyeOff,
  FolderOpen,
  Globe,
  Grid3X3,
  Orbit,
  Radio,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  Usb,
  Waves
} from 'lucide-react'
import React, { useEffect, useState } from 'react'
import { EduRipMark } from '@renderer/components/BrandIcon'
import { t, type TranslationKey } from '@renderer/i18n/translations'
import { formatBytes } from '@renderer/utils/format'
import { SOCIAL_PLATFORM_CONFIG } from '@shared/catalog'
import type {
  AnimatedBackgroundId,
  AppLanguage,
  AppSettings,
  DiscordRpcStatus,
  DownloadItem,
  JavaRuntimeInfo,
  NavSection,
  SocialPlatformId,
  StorageUsageSummary,
  ThemeId
} from '@shared/types'
import { DEFAULT_DISCORD_RPC_CLIENT_ID } from '@shared/types'

interface Props {
  settings: AppSettings
  javaRuntimes: JavaRuntimeInfo[]
  downloads: DownloadItem[]
  rpcStatus?: DiscordRpcStatus | null
  onUpdateSettings: (partial: Partial<AppSettings>) => Promise<void>
  onResetSettings: () => Promise<void>
  onNotify: (message: string, kind?: 'info' | 'error') => void
}

const GLASS_THEMES: Array<{
  id: ThemeId
  label: string
  subtitle: string
  swatchBg: string
  glow: string
}> = [
  {
    id: 'glass-deck',
    label: 'Glass Deck',
    subtitle: 'Sapphire iOS',
    swatchBg: 'linear-gradient(135deg, #0a84ff 0%, #64d2ff 52%, #bf5af2 100%)',
    glow: 'rgba(100, 210, 255, 0.55)'
  },
  {
    id: 'glass-sunset',
    label: 'Solar Glass',
    subtitle: 'Coral Dusk',
    swatchBg: 'linear-gradient(135deg, #ff6b4a 0%, #ff9f0a 52%, #ff375f 100%)',
    glow: 'rgba(255, 107, 74, 0.55)'
  },
  {
    id: 'glass-aurora',
    label: 'Aurora Glass',
    subtitle: 'Polar Mint',
    swatchBg: 'linear-gradient(135deg, #00e5c8 0%, #30d158 55%, #38bdf8 100%)',
    glow: 'rgba(0, 229, 200, 0.52)'
  },
  {
    id: 'glass-sakura',
    label: 'Sakura Frost',
    subtitle: 'Rose Quartz',
    swatchBg: 'linear-gradient(135deg, #ff4d8d 0%, #fda4af 50%, #c084fc 100%)',
    glow: 'rgba(255, 77, 141, 0.52)'
  },
  {
    id: 'glass-frost',
    label: 'Arctic Frosted',
    subtitle: 'Daylight Crystal',
    swatchBg: 'linear-gradient(135deg, #ffffff 0%, #93c5fd 52%, #ddd6fe 100%)',
    glow: 'rgba(147, 197, 253, 0.65)'
  },
  {
    id: 'glass-cyber',
    label: 'Prism Noir',
    subtitle: 'Smoked Titanium',
    swatchBg: 'linear-gradient(135deg, #0f172a 0%, #00e5ff 55%, #8b5cf6 100%)',
    glow: 'rgba(0, 229, 255, 0.52)'
  }
]

const CLASSIC_THEMES: Array<{ id: ThemeId; label: string; color: string }> = [
  { id: 'obsidian', label: 'Obsidian Glass', color: '#f4f6f9' },
  { id: 'midnight', label: 'Cobalt Frost', color: '#38bdf8' },
  { id: 'emerald', label: 'Emerald Quartz', color: '#34d399' },
  { id: 'crimson', label: 'Rose Smoked', color: '#fb7185' },
  { id: 'light', label: 'Daylight Frosted', color: '#cbd5e1' }
]

const ANIMATED_BACKGROUNDS: Array<{
  id: AnimatedBackgroundId
  labelKey: TranslationKey
  icon: React.FC<{ size?: number; className?: string }>
}> = [
  { id: 'orbs', labelKey: 'bgOrbs', icon: CircleDot },
  { id: 'aurora', labelKey: 'bgAurora', icon: Waves },
  { id: 'mesh', labelKey: 'bgMesh', icon: Orbit },
  { id: 'starfield', labelKey: 'bgStarfield', icon: Sparkles },
  { id: 'particles', labelKey: 'bgParticles', icon: Radio },
  { id: 'grid', labelKey: 'bgGrid', icon: Grid3X3 },
  { id: 'none', labelKey: 'bgNone', icon: Ban }
]

export const SettingsView: React.FC<Props> = ({
  settings,
  javaRuntimes,
  downloads,
  rpcStatus,
  onUpdateSettings,
  onResetSettings,
  onNotify
}) => {
  const lang: AppLanguage = settings.language
  const [storage, setStorage] = useState<StorageUsageSummary | null>(null)
  const [hwChanged, setHwChanged] = useState(false)
  const [browserHomeDraft, setBrowserHomeDraft] = useState(settings.browser.homeUrl)
  const [jvmDraft, setJvmDraft] = useState(settings.minecraft.defaultJvmArgs)
  const [rpcClientIdDraft, setRpcClientIdDraft] = useState(
    settings.discordRpc?.clientId || DEFAULT_DISCORD_RPC_CLIENT_ID
  )
  const [dohCustomDraft, setDohCustomDraft] = useState(settings.network?.dohCustomUrl || '')
  const [proxyUrlDraft, setProxyUrlDraft] = useState(settings.network?.proxyUrl || '')
  const [bossShortcutDraft, setBossShortcutDraft] = useState(
    settings.bossKey?.shortcut || 'CommandOrControl+Shift+Q'
  )
  const [shotShortcutDraft, setShotShortcutDraft] = useState(
    settings.bossKey?.screenshotShortcut || 'CommandOrControl+Shift+S'
  )
  const [usbMigrateData, setUsbMigrateData] = useState(true)
  const [usbSwitching, setUsbSwitching] = useState(false)
  const [nukeArming, setNukeArming] = useState(false)
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000))

  useEffect(() => {
    const id = setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    setRpcClientIdDraft(settings.discordRpc?.clientId || DEFAULT_DISCORD_RPC_CLIENT_ID)
  }, [settings.discordRpc?.clientId])

  const formatElapsed = (startTs?: number) => {
    if (!startTs) return null
    const diff = Math.max(0, nowSec - startTs)
    const hrs = Math.floor(diff / 3600)
    const mins = Math.floor((diff % 3600) / 60)
    const secs = diff % 60
    const pad = (n: number) => String(n).padStart(2, '0')
    return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)} elapsed` : `${pad(mins)}:${pad(secs)} elapsed`
  }

  const refreshStorage = async () => {
    const summary = await window.edurip.settings.getStorageUsage()
    setStorage(summary)
  }

  useEffect(() => {
    void refreshStorage()
  }, [])

  useEffect(() => {
    setBrowserHomeDraft(settings.browser.homeUrl)
    setJvmDraft(settings.minecraft.defaultJvmArgs)
  }, [settings.browser.homeUrl, settings.minecraft.defaultJvmArgs])

  const maxRam = storage?.systemTotalRamMb
    ? Math.max(2048, Math.min(32768, storage.systemTotalRamMb - 1024))
    : 16384

  const isJavaDownloading = (major: number) =>
    downloads.some(
      (d) =>
        d.targetId === `java-${major}` &&
        (d.status === 'downloading' ||
          d.status === 'extracting' ||
          d.status === 'verifying' ||
          d.status === 'queued')
    )

  return (
    <div className="h-full overflow-y-auto p-6 animate-view-in">
      <div className="max-w-[1360px] mx-auto space-y-5">
      <div>
        <h1 className="font-display font-extrabold text-2xl">
          {t(lang, 'settingsTitle')}
        </h1>
        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
          {t(lang, 'settingsSubtitle')}
        </p>
      </div>

      {/* Language & Chassis Finish */}
      <section className="hub-surface rounded-xl p-5 space-y-4">
        <h2 className="font-display font-bold text-sm">
          {t(lang, 'secLanguageAndTheme')}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-2">
              {t(lang, 'labelLanguage')}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void onUpdateSettings({ language: 'pt-PT' })}
                className={`p-2.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  settings.language === 'pt-PT'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                }`}
              >
                Português (Portugal)
              </button>
              <button
                type="button"
                onClick={() => void onUpdateSettings({ language: 'en' })}
                className={`p-2.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  settings.language === 'en'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                }`}
              >
                English
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] mt-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.askLanguageOnStartup}
                onChange={(e) =>
                  void onUpdateSettings({ askLanguageOnStartup: e.target.checked })
                }
                className="accent-[var(--accent)]"
              />
              <span>{t(lang, 'askEveryStartup')}</span>
            </label>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  {t(lang, 'labelGlassThemes')}
                </label>
                <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--text-primary)] border border-[var(--border-subtle)]">
                  LIQUID GLASS
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {GLASS_THEMES.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => void onUpdateSettings({ theme: th.id })}
                    className={`p-2 rounded-xl text-left text-xs border flex items-center gap-2.5 cursor-pointer transition-all ${
                      settings.theme === th.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full shrink-0 border border-white/40"
                      style={{
                        background: th.swatchBg,
                        boxShadow: `0 0 12px ${th.glow}`
                      }}
                    />
                    <div className="min-w-0">
                      <div className="truncate leading-tight">{th.label}</div>
                      <div className="font-mono-tech text-[9px] text-[var(--text-muted)] truncate">
                        {th.subtitle}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-2">
                {t(lang, 'labelClassicThemes')}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {CLASSIC_THEMES.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => void onUpdateSettings({ theme: th.id })}
                    className={`p-2 rounded-lg text-xs font-medium border flex items-center gap-2 cursor-pointer ${
                      settings.theme === th.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: th.color }}
                    />
                    <span className="truncate">{th.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Animated Background Selector */}
        <div className="pt-3 border-t border-[var(--border-subtle)]">
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-2">
            {t(lang, 'labelAnimatedBg')}
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {ANIMATED_BACKGROUNDS.map((bg) => {
              const Icon = bg.icon
              const active = (settings.animatedBackground || 'orbs') === bg.id
              return (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => void onUpdateSettings({ animatedBackground: bg.id })}
                  className={`px-2.5 py-2 rounded-xl text-xs font-medium border flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon size={13} className="shrink-0" />
                  <span className="truncate">{t(lang, bg.labelKey)}</span>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
      {/* Portable Folders */}
      <section className="hub-surface rounded-xl p-5 space-y-3.5 h-full">
        <h2 className="font-display font-bold text-sm">
          {t(lang, 'secDirectories')}
        </h2>

        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
            {t(lang, 'labelDataDir')}
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={settings.dataDir}
              className="flex-1 px-3 py-1.5 rounded-lg text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
            />
            <button
              type="button"
              onClick={async () => {
                const picked = await window.edurip.dialogs.pickDirectory(
                  settings.dataDir
                )
                if (picked) {
                  await onUpdateSettings({ dataDir: picked })
                  await refreshStorage()
                  onNotify(t(lang, 'savedToast'))
                }
              }}
              className="hub-btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
            >
              {t(lang, 'changeDirBtn')}
            </button>
            <button
              type="button"
              onClick={() => void window.edurip.dialogs.openPath(settings.dataDir)}
              className="hub-btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
            >
              {t(lang, 'btnOpenFolder')}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
            {t(lang, 'labelDownloadDir')}
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={settings.downloadDir}
              className="flex-1 px-3 py-1.5 rounded-lg text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
            />
            <button
              type="button"
              onClick={async () => {
                const picked = await window.edurip.dialogs.pickDirectory(
                  settings.downloadDir
                )
                if (picked) {
                  await onUpdateSettings({ downloadDir: picked })
                  await refreshStorage()
                  onNotify(t(lang, 'savedToast'))
                }
              }}
              className="hub-btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
            >
              {t(lang, 'changeDirBtn')}
            </button>
            <button
              type="button"
              onClick={() => void window.edurip.dialogs.openPath(settings.downloadDir)}
              className="hub-btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
            >
              {t(lang, 'btnOpenFolder')}
            </button>
          </div>
        </div>
      </section>

      {/* Startup & Graphics */}
      <section className="hub-surface rounded-xl p-5 space-y-3 h-full">
        <h2 className="font-display font-bold text-sm">
          {t(lang, 'secSystemStartup')}
        </h2>

        <div className="space-y-2.5 text-xs">
          <label className="flex items-center justify-between p-3 rounded-lg hub-recessed cursor-pointer">
            <span>{t(lang, 'labelLaunchOnBoot')}</span>
            <input
              type="checkbox"
              checked={settings.launchOnStartup}
              onChange={(e) =>
                void onUpdateSettings({ launchOnStartup: e.target.checked })
              }
              className="accent-[var(--accent)] w-4 h-4"
            />
          </label>

          <div className="flex items-center justify-between p-3 rounded-lg hub-recessed">
            <span>{t(lang, 'labelStartupPage')}</span>
            <select
              value={settings.startupSection}
              onChange={(e) =>
                void onUpdateSettings({
                  startupSection: e.target.value as NavSection
                })
              }
              className="px-2.5 py-1 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs"
            >
              <option value="home">{t(lang, 'navHome')}</option>
              <option value="games">{t(lang, 'navGames')}</option>
              <option value="browser-games">{t(lang, 'navBrowserGames')}</option>
              <option value="streaming">{t(lang, 'navStreaming')}</option>
              <option value="applications">{t(lang, 'navApplications')}</option>
              <option value="social">{t(lang, 'navSocial')}</option>
            </select>
          </div>

          <label className="flex items-center justify-between p-3 rounded-lg hub-recessed cursor-pointer">
            <span>{t(lang, 'labelHwAccel')}</span>
            <input
              type="checkbox"
              checked={settings.hardwareAcceleration}
              onChange={(e) => {
                setHwChanged(true)
                void onUpdateSettings({ hardwareAcceleration: e.target.checked })
              }}
              className="accent-[var(--accent)] w-4 h-4"
            />
          </label>

          {hwChanged && (
            <div className="p-3 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-between text-amber-200">
              <span>{t(lang, 'hwAccelRestartHint')}</span>
              <button
                type="button"
                onClick={() => void window.edurip.windowControls.relaunchApp()}
                className="hub-btn-primary px-3 py-1.5 rounded-md text-xs cursor-pointer"
              >
                {t(lang, 'relaunchNow')}
              </button>
            </div>
          )}
        </div>
      </section>
      </div>

      {/* Discord Rich Presence */}
      <section className="hub-surface rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Radio size={15} style={{ color: '#5865F2' }} />
            <h2 className="font-display font-bold text-sm">
              {t(lang, 'secDiscordRpc')}
            </h2>
            {rpcStatus && (
              <span
                className="font-mono-tech text-[10px] px-2 py-0.5 rounded border"
                style={
                  rpcStatus.connectionState === 'connected'
                    ? {
                        backgroundColor: 'rgba(34, 197, 94, 0.12)',
                        borderColor: 'rgba(34, 197, 94, 0.3)',
                        color: '#4ade80'
                      }
                    : rpcStatus.connectionState === 'error'
                      ? {
                          backgroundColor: 'rgba(244, 63, 94, 0.12)',
                          borderColor: 'rgba(244, 63, 94, 0.3)',
                          color: '#fb7185'
                        }
                      : rpcStatus.connectionState === 'disabled'
                        ? {
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-muted)'
                          }
                        : {
                            backgroundColor: 'rgba(88, 101, 242, 0.14)',
                            borderColor: 'rgba(88, 101, 242, 0.32)',
                            color: '#93a0ff'
                          }
                }
              >
                {rpcStatus.connectionState === 'connected'
                  ? `Connected • ${rpcStatus.connectedUser || 'Discord'}`
                  : rpcStatus.connectionState === 'needs-client-id'
                    ? lang === 'pt-PT'
                      ? 'Application ID necessário'
                      : 'Application ID required'
                    : rpcStatus.connectionState === 'waiting-for-discord'
                      ? lang === 'pt-PT'
                        ? 'A aguardar Discord Desktop...'
                        : 'Waiting for Discord Desktop...'
                      : rpcStatus.connectionState === 'connecting'
                        ? 'Connecting...'
                        : rpcStatus.connectionState === 'error'
                          ? 'Connection error'
                          : lang === 'pt-PT'
                            ? 'Desativado'
                            : 'Disabled'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void window.edurip.dialogs.openExternal(
                  'https://discord.com/developers/applications'
                )
              }
              className="hub-btn-secondary px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink size={12} />
              <span>{t(lang, 'discordDevPortalBtn')}</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await window.edurip.discordRpc.reconnect()
                onNotify(
                  lang === 'pt-PT'
                    ? 'A tentar reconectar ao Discord Desktop...'
                    : 'Reconnecting to Discord Desktop IPC...'
                )
              }}
              className="hub-btn-secondary px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={12} />
              <span>{t(lang, 'discordReconnectBtn')}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 space-y-2.5 text-xs">
            <label className="flex items-center justify-between p-3 rounded-lg hub-recessed cursor-pointer">
              <span>{t(lang, 'labelDiscordRpcEnable')}</span>
              <input
                type="checkbox"
                checked={settings.discordRpc.enabled}
                onChange={(e) =>
                  void onUpdateSettings({
                    discordRpc: { ...settings.discordRpc, enabled: e.target.checked }
                  })
                }
                className="accent-[#5865F2] w-4 h-4"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-lg hub-recessed cursor-pointer">
              <span>{t(lang, 'labelDiscordRpcDetailed')}</span>
              <input
                type="checkbox"
                checked={settings.discordRpc.showDetailedActivity}
                onChange={(e) =>
                  void onUpdateSettings({
                    discordRpc: {
                      ...settings.discordRpc,
                      showDetailedActivity: e.target.checked
                    }
                  })
                }
                className="accent-[#5865F2] w-4 h-4"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-lg hub-recessed cursor-pointer">
              <span>{t(lang, 'labelDiscordRpcElapsed')}</span>
              <input
                type="checkbox"
                checked={settings.discordRpc.showElapsedTime}
                onChange={(e) =>
                  void onUpdateSettings({
                    discordRpc: {
                      ...settings.discordRpc,
                      showElapsedTime: e.target.checked
                    }
                  })
                }
                className="accent-[#5865F2] w-4 h-4"
              />
            </label>

            <div className="pt-1">
              <label className="block text-[var(--text-secondary)] mb-1">
                {t(lang, 'labelDiscordClientId')}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={rpcClientIdDraft}
                  onChange={(e) => setRpcClientIdDraft(e.target.value)}
                  placeholder={DEFAULT_DISCORD_RPC_CLIENT_ID}
                  className="flex-1 px-3 py-1.5 rounded-lg font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateSettings({
                      discordRpc: {
                        ...settings.discordRpc,
                        clientId: rpcClientIdDraft.trim()
                      }
                    })
                    onNotify(t(lang, 'savedToast'))
                  }}
                  className="hub-btn-primary px-3.5 py-1.5 rounded-lg text-xs cursor-pointer"
                >
                  {t(lang, 'saveBtn')}
                </button>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] mt-1">
                {t(lang, 'discordClientIdHint')}
              </p>
              {rpcStatus?.lastError && (
                <div className="mt-2 p-2 rounded-md bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-200 font-mono-tech">
                  {rpcStatus.lastError}
                </div>
              )}
            </div>
          </div>

          {/* Authentic Discord Profile Activity Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-xl p-4 border border-[#5865F2]/25 bg-[#111214] text-zinc-100 space-y-3 shadow-lg">
              <div className="flex items-center justify-between font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">
                <span>{t(lang, 'discordPreviewLabel')}</span>
                <span className="text-[#93a0ff]">PLAYING A GAME</span>
              </div>
              <div className="flex items-center gap-3.5">
                <div className="relative shrink-0">
                  <div className="w-14 h-14 rounded-xl bg-[#1e1f22] border border-white/10 flex items-center justify-center">
                    <EduRipMark size={38} />
                  </div>
                  <span
                    className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-[#111214]"
                    style={{
                      backgroundColor:
                        rpcStatus?.connectionState === 'connected' ? '#23a55a' : '#5865F2'
                    }}
                  />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="font-display font-bold text-sm text-white truncate">
                    EDU.RIP
                  </div>
                  <div className="text-xs text-zinc-200 truncate">
                    {rpcStatus?.activity.details || 'Configuring EDU.RIP'}
                  </div>
                  <div className="text-xs text-zinc-400 truncate">
                    {rpcStatus?.activity.state || 'Portable Zero-Admin Desktop Hub'}
                  </div>
                  {settings.discordRpc.showElapsedTime &&
                    rpcStatus?.activity.startTimestamp && (
                      <div className="font-mono-tech text-[11px] text-zinc-400">
                        {formatElapsed(rpcStatus.activity.startTimestamp)}
                      </div>
                    )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* USB-Relative True Portable Mode */}
      <section className="hub-surface rounded-xl p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Usb size={15} style={{ color: 'var(--signal-ready)' }} />
            <h2 className="font-display font-bold text-sm">
              {lang === 'pt-PT'
                ? 'Modo Pen USB Portátil (Caminho Relativo)'
                : 'USB-Relative True Portable Mode'}
            </h2>
          </div>
          <span
            className="font-mono-tech text-[10px] px-2 py-0.5 rounded border"
            style={
              settings.usbPortableMode
                ? {
                    backgroundColor: 'rgba(34, 197, 94, 0.14)',
                    borderColor: 'rgba(34, 197, 94, 0.35)',
                    color: 'var(--signal-ready)'
                  }
                : {
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-muted)'
                  }
            }
          >
            {settings.usbPortableMode ? 'USB ACTIVE (.\\EDU.RIP-Data)' : 'STANDARD (%LOCALAPPDATA%)'}
          </span>
        </div>

        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {lang === 'pt-PT'
            ? 'Guarda todos os jogos, instâncias de Minecraft, emuladores, ROMs, gravações e capturas em .\\EDU.RIP-Data ao lado do executável — ligue a pen USB a qualquer PC e tudo arranca pronto sem deixar jogos no disco local.'
            : 'Stores all games, Minecraft instances, emulators, ROMs, saves, and captures inside .\\EDU.RIP-Data right next to EDU.RIP-Portable.exe — plug your USB drive into any PC and everything travels with you automatically.'}
        </p>

        <div className="hub-recessed rounded-lg p-3 text-xs font-mono-tech space-y-1 border border-[var(--border-subtle)]">
          <div className="text-[var(--text-secondary)] truncate">
            Active Vault: <span className="text-[var(--text-primary)]">{storage?.dataDir || settings.dataDir}</span>
          </div>
          {storage?.usbDataDir && (
            <div className="text-[var(--text-muted)] truncate">
              USB Target: {storage.usbDataDir}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={usbMigrateData}
              onChange={(e) => setUsbMigrateData(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            <span>
              {lang === 'pt-PT'
                ? 'Copiar jogos, mundos e gravações existentes ao alternar'
                : 'Copy existing games, Minecraft worlds & saves when switching'}
            </span>
          </label>

          <button
            type="button"
            disabled={usbSwitching}
            onClick={async () => {
              setUsbSwitching(true)
              try {
                const nextMode = !settings.usbPortableMode
                const res = await window.edurip.system.toggleUsbPortable(nextMode, usbMigrateData)
                onNotify(
                  nextMode
                    ? `USB Portable Mode enabled (${res.dataDir}). Relaunching...`
                    : `Switched back to %LOCALAPPDATA% (${res.dataDir}). Relaunching...`
                )
                setTimeout(() => void window.edurip.windowControls.relaunchApp(), 900)
              } catch (err) {
                onNotify(err instanceof Error ? err.message : String(err), 'error')
                setUsbSwitching(false)
              }
            }}
            className="hub-btn-primary px-4 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Usb size={13} />
            <span>
              {usbSwitching
                ? 'Migrating...'
                : settings.usbPortableMode
                  ? lang === 'pt-PT'
                    ? 'Mudar para %LOCALAPPDATA% & Reiniciar'
                    : 'Switch to %LOCALAPPDATA% & Relaunch'
                  : lang === 'pt-PT'
                    ? 'Ativar Modo Pen USB & Reiniciar'
                    : 'Enable USB Portable Mode & Relaunch'}
            </span>
          </button>
        </div>
      </section>

      {/* Network Privacy — DNS-over-HTTPS (DoH) & Proxy */}
      <section className="hub-surface rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Globe size={15} style={{ color: 'var(--signal-transfer)' }} />
            <h2 className="font-display font-bold text-sm">
              {lang === 'pt-PT'
                ? 'Privacidade de Rede — DNS-over-HTTPS (DoH) & Proxy'
                : 'Network Privacy — DNS-over-HTTPS (DoH) & Proxy'}
            </h2>
          </div>
          <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
            DOH: {(settings.network?.dohProvider || 'off').toUpperCase()} • PROXY:{' '}
            {(settings.network?.proxyMode || 'system').toUpperCase()}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="space-y-2.5">
            <label className="block font-medium text-[var(--text-secondary)]">
              {lang === 'pt-PT' ? 'Servidor DNS-over-HTTPS (Encriptado)' : 'Encrypted DNS-over-HTTPS (DoH)'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'off', label: 'Off (OS DNS)' },
                  { id: 'cloudflare', label: 'Cloudflare 1.1.1.1' },
                  { id: 'google', label: 'Google 8.8.8.8' },
                  { id: 'quad9', label: 'Quad9 9.9.9.9' },
                  { id: 'custom', label: 'Custom DoH' }
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={async () => {
                    await onUpdateSettings({
                      network: { ...settings.network, dohProvider: opt.id }
                    })
                    onNotify(`DNS-over-HTTPS updated: ${opt.label}`)
                  }}
                  className={`px-2.5 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                    (settings.network?.dohProvider || 'off') === opt.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {settings.network?.dohProvider === 'custom' && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={dohCustomDraft}
                  onChange={(e) => setDohCustomDraft(e.target.value)}
                  placeholder="https://dns.nextdns.io/..."
                  className="flex-1 px-3 py-1.5 rounded-lg font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateSettings({
                      network: { ...settings.network, dohCustomUrl: dohCustomDraft.trim() }
                    })
                    onNotify(t(lang, 'savedToast'))
                  }}
                  className="hub-btn-primary px-3 py-1.5 rounded-lg cursor-pointer"
                >
                  {t(lang, 'saveBtn')}
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <label className="block font-medium text-[var(--text-secondary)]">
              {lang === 'pt-PT'
                ? 'Proxy de Sessão (SOCKS5 / HTTP)'
                : 'Session Proxy Routing (SOCKS5 / HTTP)'}
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'system', label: 'System Default' },
                  { id: 'direct', label: 'Direct (Bypass)' },
                  { id: 'custom', label: 'Custom Proxy' }
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={async () => {
                    await onUpdateSettings({
                      network: { ...settings.network, proxyMode: opt.id }
                    })
                    onNotify(`Proxy routing: ${opt.label}`)
                  }}
                  className={`px-2.5 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                    (settings.network?.proxyMode || 'system') === opt.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {settings.network?.proxyMode === 'custom' && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={proxyUrlDraft}
                  onChange={(e) => setProxyUrlDraft(e.target.value)}
                  placeholder="socks5://127.0.0.1:1080 or http://host:8080"
                  className="flex-1 px-3 py-1.5 rounded-lg font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateSettings({
                      network: { ...settings.network, proxyUrl: proxyUrlDraft.trim() }
                    })
                    onNotify('Custom proxy applied across all sessions.')
                  }}
                  className="hub-btn-primary px-3 py-1.5 rounded-lg cursor-pointer"
                >
                  {t(lang, 'saveBtn')}
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Stealth / Boss Key, Screen-Share Proof & Global Hotkeys */}
      <section className="hub-surface rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <EyeOff size={15} className="text-amber-400" />
            <h2 className="font-display font-bold text-sm">
              {lang === 'pt-PT'
                ? 'Proteção contra Partilha de Ecrã, Boss Key & Atalhos'
                : 'Screen-Share Proof, Stealth Boss Key & Global Hotkeys'}
            </h2>
            <span
              className="font-mono-tech text-[10px] px-2 py-0.5 rounded border"
              style={
                settings.screenShareProof !== false
                  ? {
                      backgroundColor: 'rgba(34, 197, 94, 0.14)',
                      borderColor: 'rgba(34, 197, 94, 0.35)',
                      color: 'var(--signal-ready)'
                    }
                  : {
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)'
                    }
              }
            >
              {settings.screenShareProof !== false
                ? lang === 'pt-PT'
                  ? 'OCULTO EM PARTILHAS DE ECRÃ'
                  : 'HIDDEN FROM SCREENSHARES'
                : lang === 'pt-PT'
                  ? 'VISÍVEL EM PARTILHAS'
                  : 'VISIBLE IN SCREENSHARES'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => void window.edurip.system.toggleStealth()}
            className="hub-btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Shield size={12} />
            <span>{lang === 'pt-PT' ? 'Testar Boss Key Agora' : 'Test Boss Key Now'}</span>
          </button>
        </div>

        {/* Screen-Share Proof Mode (Enabled by Default) */}
        <label className="flex items-start justify-between gap-4 p-3.5 rounded-xl hub-recessed border border-[var(--border-subtle)] cursor-pointer">
          <div className="space-y-0.5 text-xs">
            <div className="font-display font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Shield
                size={14}
                style={{
                  color:
                    settings.screenShareProof !== false
                      ? 'var(--signal-ready)'
                      : 'var(--text-muted)'
                }}
              />
              <span>
                {lang === 'pt-PT'
                  ? 'Modo Anti-Partilha de Ecrã (Screen-Share Proof)'
                  : 'Screen-Share Proof Mode (Invisible in Transmissions)'}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
              {lang === 'pt-PT'
                ? 'Ativado por defeito. Usa a proteção nativa do Windows (WDA_EXCLUDEFROMCAPTURE) para que apenas você veja o EDU.RIP no seu monitor — fica totalmente invisível em partilhas de ecrã no Discord, Zoom, Teams, Google Meet ou gravações OBS. Desative se quiser mostrar a janela em transmissões.'
                : 'Enabled by default. Uses native Windows display capture exclusion (WDA_EXCLUDEFROMCAPTURE) so only you can see EDU.RIP on your monitor — completely invisible in Discord, Zoom, Teams, Google Meet, and OBS display captures. Turn off anytime to make the window visible again.'}
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.screenShareProof !== false}
            onChange={async (e) => {
              const enabled = e.target.checked
              await onUpdateSettings({ screenShareProof: enabled })
              onNotify(
                enabled
                  ? lang === 'pt-PT'
                    ? 'Proteção anti-partilha ativada — EDU.RIP invisível em transmissões.'
                    : 'Screen-Share Proof enabled — EDU.RIP is now hidden from screen captures & streams.'
                  : lang === 'pt-PT'
                    ? 'Proteção anti-partilha desativada — EDU.RIP visível em partilhas de ecrã.'
                    : 'Screen-Share Proof disabled — EDU.RIP is now visible in screen shares.'
              )
            }}
            className="accent-[var(--accent)] w-4 h-4 mt-1 shrink-0"
          />
        </label>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="space-y-2.5">
            <label className="flex items-center justify-between p-3 rounded-lg hub-recessed cursor-pointer">
              <span>
                {lang === 'pt-PT'
                  ? 'Ativar atalho global de Boss Key'
                  : 'Enable global Boss Key hotkey'}
              </span>
              <input
                type="checkbox"
                checked={settings.bossKey?.enabled ?? true}
                onChange={(e) =>
                  void onUpdateSettings({
                    bossKey: { ...settings.bossKey, enabled: e.target.checked }
                  })
                }
                className="accent-[var(--accent)] w-4 h-4"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-lg hub-recessed cursor-pointer">
              <span>
                {lang === 'pt-PT'
                  ? 'Silenciar instantaneamente todo o áudio e rádio'
                  : 'Instantly mute all embedded webviews & radio audio'}
              </span>
              <input
                type="checkbox"
                checked={settings.bossKey?.muteAudio ?? true}
                onChange={(e) =>
                  void onUpdateSettings({
                    bossKey: { ...settings.bossKey, muteAudio: e.target.checked }
                  })
                }
                className="accent-[var(--accent)] w-4 h-4"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  void onUpdateSettings({
                    bossKey: { ...settings.bossKey, mode: 'camouflage' }
                  })
                }
                className={`p-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                  (settings.bossKey?.mode || 'camouflage') === 'camouflage'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                }`}
              >
                {lang === 'pt-PT' ? 'Camuflagem (Notas de Estudo)' : 'Camouflage (Study Notes)'}
              </button>
              <button
                type="button"
                onClick={() =>
                  void onUpdateSettings({
                    bossKey: { ...settings.bossKey, mode: 'hide' }
                  })
                }
                className={`p-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                  settings.bossKey?.mode === 'hide'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                }`}
              >
                {lang === 'pt-PT' ? 'Ocultar para Bandeja (Tray)' : 'Hide Window to Tray'}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-[var(--text-secondary)] mb-1">
                {lang === 'pt-PT' ? 'Atalho Boss Key (Electron Accelerator)' : 'Boss Key Hotkey'}
              </label>
              <input
                type="text"
                value={bossShortcutDraft}
                onChange={(e) => setBossShortcutDraft(e.target.value)}
                placeholder="CommandOrControl+Shift+Q"
                className="w-full px-3 py-1.5 rounded-lg font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              />
            </div>

            <div>
              <label className="block text-[var(--text-secondary)] mb-1">
                {lang === 'pt-PT' ? 'Atalho de Captura Rápida de Ecrã' : 'Quick Screenshot Hotkey'}
              </label>
              <input
                type="text"
                value={shotShortcutDraft}
                onChange={(e) => setShotShortcutDraft(e.target.value)}
                placeholder="CommandOrControl+Shift+S"
                className="w-full px-3 py-1.5 rounded-lg font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              />
            </div>

            <button
              type="button"
              onClick={async () => {
                await onUpdateSettings({
                  bossKey: {
                    ...settings.bossKey,
                    shortcut: bossShortcutDraft.trim() || 'CommandOrControl+Shift+Q',
                    screenshotShortcut: shotShortcutDraft.trim() || 'CommandOrControl+Shift+S'
                  }
                })
                onNotify(t(lang, 'savedToast'))
              }}
              className="hub-btn-primary px-4 py-1.5 rounded-lg text-xs cursor-pointer"
            >
              {lang === 'pt-PT' ? 'Guardar Atalhos Globais' : 'Save Global Hotkeys'}
            </button>
          </div>
        </div>
      </section>

      {/* Browser & Isolated Sessions */}
      <section className="hub-surface rounded-xl p-5 space-y-3.5">
        <h2 className="font-display font-bold text-sm">
          {t(lang, 'secBrowserPrivacy')}
        </h2>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-[var(--text-secondary)] mb-1">
              {t(lang, 'labelBrowserHome')}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={browserHomeDraft}
                onChange={(e) => setBrowserHomeDraft(e.target.value)}
                className="flex-1 px-3 py-1.5 rounded-lg font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              />
              <button
                type="button"
                onClick={async () => {
                  await onUpdateSettings({
                    browser: { ...settings.browser, homeUrl: browserHomeDraft }
                  })
                  onNotify(t(lang, 'savedToast'))
                }}
                className="hub-btn-secondary px-3.5 py-1.5 rounded-lg font-medium cursor-pointer"
              >
                {t(lang, 'saveBtn')}
              </button>
            </div>
          </div>

          <label className="flex items-center justify-between p-3 rounded-lg hub-recessed cursor-pointer">
            <span>{t(lang, 'labelMuteDefault')}</span>
            <input
              type="checkbox"
              checked={settings.browser.muteByDefault}
              onChange={(e) =>
                void onUpdateSettings({
                  browser: { ...settings.browser, muteByDefault: e.target.checked }
                })
              }
              className="accent-[var(--accent)] w-4 h-4"
            />
          </label>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={async () => {
                await window.edurip.browser.clearData()
                onNotify(t(lang, 'savedToast'))
              }}
              className="hub-btn-secondary px-3 py-1.5 rounded-md font-medium cursor-pointer"
            >
              {t(lang, 'clearBrowserCacheBtn')}
            </button>

            <button
              type="button"
              onClick={async () => {
                await window.edurip.streaming.clearData()
                onNotify(t(lang, 'savedToast'))
              }}
              className="hub-btn-secondary px-3 py-1.5 rounded-md font-medium cursor-pointer"
            >
              {t(lang, 'clearStreamingCacheBtn')}
            </button>

            {(Object.keys(SOCIAL_PLATFORM_CONFIG) as SocialPlatformId[]).map((pid) => (
              <button
                key={pid}
                type="button"
                onClick={async () => {
                  await window.edurip.social.clearSession(pid)
                  onNotify(`${SOCIAL_PLATFORM_CONFIG[pid].name}: ${t(lang, 'savedToast')}`)
                }}
                className="hub-btn-secondary px-2.5 py-1.5 rounded-md font-medium cursor-pointer"
              >
                {lang === 'pt-PT' ? 'Limpar' : 'Clear'}{' '}
                {SOCIAL_PLATFORM_CONFIG[pid].name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Minecraft & Portable Java Runtimes */}
      <section className="hub-surface rounded-xl p-5 space-y-4">
        <h2 className="font-display font-bold text-sm">
          {t(lang, 'secMinecraftJava')}
        </h2>

        <div className="space-y-4 text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-[var(--text-secondary)]">
                {t(lang, 'labelDefaultRam')}
              </span>
              <span className="font-mono-tech font-semibold">
                {settings.minecraft.defaultRamMb} MB
              </span>
            </div>
            <input
              type="range"
              min={1024}
              max={maxRam}
              step={512}
              value={settings.minecraft.defaultRamMb}
              onChange={(e) =>
                void onUpdateSettings({
                  minecraft: {
                    ...settings.minecraft,
                    defaultRamMb: Number(e.target.value)
                  }
                })
              }
              className="w-full accent-[var(--accent)] cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-[var(--text-secondary)] mb-1">
              {t(lang, 'labelDefaultJvmArgs')}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={jvmDraft}
                onChange={(e) => setJvmDraft(e.target.value)}
                className="flex-1 px-3 py-1.5 rounded-lg font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              />
              <button
                type="button"
                onClick={async () => {
                  await onUpdateSettings({
                    minecraft: { ...settings.minecraft, defaultJvmArgs: jvmDraft }
                  })
                  onNotify(t(lang, 'savedToast'))
                }}
                className="hub-btn-secondary px-3.5 py-1.5 rounded-lg font-medium cursor-pointer"
              >
                {t(lang, 'saveBtn')}
              </button>
            </div>
          </div>

          <div>
            <div className="font-medium text-[var(--text-secondary)] mb-2">
              {t(lang, 'labelManagedJava')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {javaRuntimes.map((rt) => {
                const downloading = isJavaDownloading(rt.majorVersion)
                return (
                  <div
                    key={rt.majorVersion}
                    className="hub-recessed rounded-lg p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-display font-bold text-xs">
                        Java {rt.majorVersion} (x64 JRE)
                      </div>
                      <div className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate">
                        {rt.installed ? rt.versionLabel : t(lang, 'statusNotInstalled')}
                      </div>
                    </div>

                    {rt.installed ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            void window.edurip.dialogs.openPath(rt.installDir)
                          }
                          className="hub-btn-secondary p-1.5 rounded-md cursor-pointer"
                        >
                          <FolderOpen size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void window.edurip.minecraft.removeJavaRuntime(
                              rt.majorVersion
                            )
                          }
                          className="hub-btn-secondary p-1.5 rounded-md hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={downloading}
                        onClick={() =>
                          void window.edurip.minecraft
                            .installJavaRuntime(rt.majorVersion)
                            .catch((err) =>
                              onNotify(
                                err instanceof Error ? err.message : String(err),
                                'error'
                              )
                            )
                        }
                        className="hub-btn-primary px-3 py-1 rounded-md text-xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Download size={12} />
                        <span>{downloading ? '...' : t(lang, 'btnInstall')}</span>
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Disk Usage & Cleanup */}
      <section className="hub-surface rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-sm">
            {t(lang, 'secStorage')}
          </h2>
          <button
            type="button"
            onClick={() => void refreshStorage()}
            className="hub-btn-secondary p-1.5 rounded-md cursor-pointer"
          >
            <RefreshCw size={13} />
          </button>
        </div>

        {storage && (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 text-xs">
            {[
              { label: t(lang, 'navGames'), bytes: storage.gamesBytes },
              { label: 'Minecraft', bytes: storage.minecraftBytes },
              { label: 'Emulators', bytes: storage.emulatorsBytes || 0 },
              { label: 'Captures', bytes: storage.screenshotsBytes || 0 },
              { label: 'Java JREs', bytes: storage.runtimesBytes },
              { label: t(lang, 'navApplications'), bytes: storage.appsBytes },
              { label: t(lang, 'navDownloads'), bytes: storage.downloadsBytes },
              { label: 'Temp', bytes: storage.tempBytes }
            ].map((seg) => (
              <div key={seg.label} className="hub-recessed rounded-lg p-3">
                <div className="text-[11px] text-[var(--text-muted)] truncate">
                  {seg.label}
                </div>
                <div className="font-mono-tech font-semibold text-sm mt-0.5">
                  {formatBytes(seg.bytes)}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={async () => {
              const freed = await window.edurip.settings.clearTempFiles()
              await refreshStorage()
              onNotify(`${t(lang, 'freedToast')} (${formatBytes(freed)})`)
            }}
            className="hub-btn-secondary px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 size={13} />
            <span>{t(lang, 'clearTempBtn')}</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              await onResetSettings()
              onNotify(t(lang, 'settingsResetToast'))
            }}
            className="hub-btn-secondary px-3.5 py-2 rounded-lg text-xs font-medium hover:text-rose-400 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>{t(lang, 'resetSettingsBtn')}</span>
          </button>
        </div>

        {/* Danger Zone: One-Click Full Nuke / Self-Destruct */}
        <div className="mt-3 p-4 rounded-xl bg-rose-500/8 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <AlertTriangle size={16} className="text-rose-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-display font-bold text-rose-400">
                {lang === 'pt-PT'
                  ? 'Autodestruição / Limpeza Total num Clique (Nuke)'
                  : 'One-Click Full Nuke / Zero-Trace Self-Destruct'}
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                {lang === 'pt-PT'
                  ? 'Fecha todos os jogos e apps, limpa o Registo, Startup e Prefetch do Windows, elimina toda a pasta de dados do EDU.RIP e encerra.'
                  : 'Kills all running managed apps/games, scrubs Windows Registry, Startup & Prefetch traces, permanently deletes the EDU.RIP vault folder, and exits.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!nukeArming ? (
              <button
                type="button"
                onClick={() => setNukeArming(true)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/40 cursor-pointer"
              >
                {lang === 'pt-PT' ? 'Limpar Tudo (Nuke)...' : 'Nuke All Data...'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setNukeArming(false)}
                  className="hub-btn-secondary px-3 py-2 rounded-lg text-xs cursor-pointer"
                >
                  {t(lang, 'cancelBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => void window.edurip.system.nukeAllAndQuit()}
                  className="px-3.5 py-2 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                >
                  {lang === 'pt-PT' ? 'CONFIRMAR WIPE & SAIR' : 'CONFIRM WIPE & QUIT'}
                </button>
              </>
            )}
          </div>
        </div>
      </section>
      </div>
    </div>
  )
}
