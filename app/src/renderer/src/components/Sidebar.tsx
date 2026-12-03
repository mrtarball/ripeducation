import {
  AppWindow,
  Camera,
  Cloud,
  Download,
  Gamepad2,
  Globe,
  Headphones,
  Home,
  MessageCircle,
  Settings,
  Tv
} from 'lucide-react'
import React from 'react'
import { t, TranslationKey } from '@renderer/i18n/translations'
import type { AppLanguage, DiscordRpcStatus, DownloadItem, NavSection } from '@shared/types'

interface Props {
  activeSection: NavSection
  language: AppLanguage
  downloads: DownloadItem[]
  rpcStatus?: DiscordRpcStatus | null
  usbPortableMode?: boolean
  audioState?: { isPlaying: boolean; label: string }
  onOpenAudioDeck?: () => void
  onSelect: (section: NavSection) => void
}

const NAV_ITEMS: Array<{
  id: NavSection
  labelKey: TranslationKey
  icon: React.FC<{ size?: number; className?: string }>
}> = [
  { id: 'home', labelKey: 'navHome', icon: Home },
  { id: 'games', labelKey: 'navGames', icon: Gamepad2 },
  { id: 'cloud-gaming', labelKey: 'navCloudGaming', icon: Cloud },
  { id: 'browser-games', labelKey: 'navBrowserGames', icon: Globe },
  { id: 'streaming', labelKey: 'navStreaming', icon: Tv },
  { id: 'applications', labelKey: 'navApplications', icon: AppWindow },
  { id: 'captures', labelKey: 'navCaptures', icon: Camera },
  { id: 'social', labelKey: 'navSocial', icon: MessageCircle },
  { id: 'downloads', labelKey: 'navDownloads', icon: Download },
  { id: 'settings', labelKey: 'navSettings', icon: Settings }
]

export const Sidebar: React.FC<Props> = ({
  activeSection,
  language,
  downloads,
  rpcStatus,
  usbPortableMode,
  audioState,
  onOpenAudioDeck,
  onSelect
}) => {
  const activeCount = downloads.filter(
    (d) =>
      d.status === 'downloading' ||
      d.status === 'extracting' ||
      d.status === 'verifying' ||
      d.status === 'installing' ||
      d.status === 'queued'
  ).length

  return (
    <aside className="w-[214px] shrink-0 h-full flex flex-col justify-between bg-[var(--bg-surface)] backdrop-blur-xl border-r border-[var(--border-subtle)] py-3.5 px-3 select-none">
      <nav className="space-y-1" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const isActive = activeSection === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`relative w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] transition-all duration-100 cursor-pointer ${
                isActive
                  ? 'hub-elevated text-[var(--text-primary)] font-semibold border-[var(--border-strong)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/55 hover:text-[var(--text-primary)] border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  size={16}
                  className={
                    isActive
                      ? 'text-[var(--signal-transfer)]'
                      : 'text-[var(--text-secondary)] opacity-80'
                  }
                />
                <span className="truncate">{t(language, item.labelKey)}</span>
              </span>
              {item.id === 'downloads' && activeCount > 0 ? (
                <span
                  className="font-mono-tech text-[11px] font-semibold px-1.5 py-0.2 rounded bg-[var(--bg-recessed)] border border-[var(--border-subtle)]"
                  style={{ color: 'var(--signal-transfer)' }}
                >
                  {activeCount}
                </span>
              ) : isActive ? (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--signal-transfer)' }}
                />
              ) : null}
            </button>
          )
        })}
      </nav>

      <div className="space-y-2">
        {onOpenAudioDeck && (
          <button
            type="button"
            onClick={onOpenAudioDeck}
            className="w-full text-left px-3 py-2 rounded-xl hub-recessed border border-[var(--border-subtle)] hover:border-[var(--accent)]/60 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-1.5 font-mono-tech text-[10px]">
              <span className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)] truncate">
                <Headphones
                  size={12}
                  style={{
                    color: audioState?.isPlaying ? 'var(--signal-ready)' : 'var(--signal-transfer)'
                  }}
                />
                <span>{language === 'pt-PT' ? 'Áudio & Rádio' : 'Audio Deck'}</span>
              </span>
              <span className="text-[9px] text-[var(--text-muted)] uppercase shrink-0">
                {audioState?.isPlaying ? 'ON AIR' : 'PLAY'}
              </span>
            </div>
            <div className="font-mono-tech text-[10px] text-[var(--text-secondary)] mt-0.5 truncate">
              {audioState?.label || 'Groove Salad • Lo-Fi'}
            </div>
          </button>
        )}

        {rpcStatus && rpcStatus.enabled && (
          <button
            type="button"
            onClick={() => onSelect('settings')}
            title={`Discord Rich Presence: ${rpcStatus.activity.details}`}
            className="w-full text-left px-3 py-2 rounded-xl hub-recessed border border-[var(--border-subtle)] hover:border-[#5865F2]/50 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-1.5 font-mono-tech text-[10px]">
              <span className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)] truncate">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{
                    backgroundColor:
                      rpcStatus.connectionState === 'connected'
                        ? '#22c55e'
                        : rpcStatus.connectionState === 'error'
                          ? '#f43f5e'
                          : '#5865F2'
                  }}
                />
                <span>Discord RPC</span>
              </span>
              <span className="text-[9px] text-[var(--text-muted)] uppercase shrink-0">
                {rpcStatus.connectionState === 'connected'
                  ? 'LIVE'
                  : rpcStatus.connectionState === 'needs-client-id'
                    ? 'SETUP'
                    : 'WAIT'}
              </span>
            </div>
            <div className="font-mono-tech text-[10px] text-[var(--text-secondary)] mt-0.5 truncate">
              {rpcStatus.activity.details}
            </div>
          </button>
        )}

        <div className="px-3 py-2.5 rounded-xl hub-recessed">
          <div className="flex items-center gap-2 font-mono-tech text-[11px] font-medium text-[var(--text-primary)]">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--signal-ready)' }}
            />
            <span className="truncate">
              {usbPortableMode
                ? language === 'pt-PT'
                  ? 'Modo USB Portátil'
                  : 'USB Portable Mode'
                : t(language, 'portableBadge')}
            </span>
          </div>
          <div className="font-mono-tech text-[10px] text-[var(--text-muted)] mt-0.5 truncate">
            {usbPortableMode ? '.\\EDU.RIP-Data' : t(language, 'noAdminRequired')}
          </div>
        </div>
      </div>
    </aside>
  )
}
