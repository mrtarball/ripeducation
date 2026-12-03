import {
  ArrowUpRight,
  Download,
  ExternalLink,
  Play,
  Plus,
  Settings2,
  Star,
  Trash2,
  X
} from 'lucide-react'
import React, { useState } from 'react'
import { ItemBadgeIcon } from '@renderer/components/BrandIcon'
import { MinecraftAuthSwitchboard } from '@renderer/components/MinecraftAuthSwitchboard'
import { t } from '@renderer/i18n/translations'
import {
  formatBytes,
  formatEta,
  formatRelativeTime,
  formatSpeed
} from '@renderer/utils/format'
import { BROWSER_PORTAL_SITES } from '@shared/catalog'
import type {
  AppLanguage,
  CatalogApp,
  CatalogGame,
  CustomShortcut,
  DownloadItem,
  FavoriteWebItem,
  MinecraftAccount,
  MinecraftInstance,
  NavSection,
  RecentActivityItem,
  RecentBrowserItem
} from '@shared/types'

interface Props {
  language: AppLanguage
  games: CatalogGame[]
  apps: CatalogApp[]
  minecraftInstances: MinecraftInstance[]
  minecraftAccount: MinecraftAccount | null
  downloads: DownloadItem[]
  favoriteWebItems: FavoriteWebItem[]
  recentBrowserItems: RecentBrowserItem[]
  customShortcuts: CustomShortcut[]
  recentActivity: RecentActivityItem[]
  onNavigate: (section: NavSection) => void
  onOpenUrlInBrowserGames: (url: string) => void
  onShortcutsChanged: (shortcuts: CustomShortcut[]) => void
  onNotify: (message: string, kind?: 'info' | 'error') => void
}

export const HomeView: React.FC<Props> = ({
  language,
  games,
  apps,
  minecraftInstances,
  minecraftAccount,
  downloads,
  favoriteWebItems,
  recentBrowserItems,
  customShortcuts,
  recentActivity,
  onNavigate,
  onOpenUrlInBrowserGames,
  onShortcutsChanged,
  onNotify
}) => {
  const [selectedMcId, setSelectedMcId] = useState<string>(
    minecraftInstances[0]?.id || ''
  )
  const [launchingMc, setLaunchingMc] = useState(false)

  const [showAddShortcut, setShowAddShortcut] = useState(false)
  const [scName, setScName] = useState('')
  const [scKind, setScKind] = useState<'exe' | 'url'>('exe')
  const [scTarget, setScTarget] = useState('')
  const [scArgs, setScArgs] = useState('')

  const activeInstance =
    minecraftInstances.find((m) => m.id === selectedMcId) || minecraftInstances[0]

  const canPlayFullMc = Boolean(
    minecraftAccount &&
      (minecraftAccount.mode === 'offline' || minecraftAccount.ownsMinecraft)
  )

  const activeDownloads = downloads.filter(
    (d) =>
      d.status === 'downloading' ||
      d.status === 'extracting' ||
      d.status === 'verifying' ||
      d.status === 'installing' ||
      d.status === 'queued'
  )

  const favoriteGames = games.filter((g) => g.favorite)
  const recentGames = recentActivity.filter(
    (r) => r.kind === 'game' || r.kind === 'minecraft'
  )
  const recentApps = recentActivity.filter((r) => r.kind === 'app')

  const handleLaunchDeckMinecraft = async (allowDemo: boolean) => {
    if (!activeInstance) return
    setLaunchingMc(true)
    try {
      await window.edurip.minecraft.launch(activeInstance.id, allowDemo)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      onNotify(msg.replace(/^AUTH_REQUIRED:\s*/, ''), 'error')
    } finally {
      setLaunchingMc(false)
    }
  }

  const handleBrowseExe = async () => {
    const picked = await window.edurip.dialogs.pickExecutable(
      t(language, 'shortcutModalTitle')
    )
    if (picked) {
      setScTarget(picked)
      if (!scName.trim()) {
        const base =
          picked.split(/[/\\]/).pop()?.replace(/\.exe$/i, '') || 'Shortcut'
        setScName(base)
      }
    }
  }

  const handleCreateShortcut = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!scName.trim() || !scTarget.trim()) return
    try {
      const target =
        scKind === 'url' && !/^https?:\/\//i.test(scTarget.trim())
          ? `https://${scTarget.trim()}`
          : scTarget.trim()
      const updated = await window.edurip.shortcuts.add({
        name: scName,
        target,
        args: scArgs,
        kind: scKind,
        accentColor: scKind === 'exe' ? '#ff6b2b' : '#38bdf8'
      })
      onShortcutsChanged(updated)
      setScName('')
      setScTarget('')
      setScArgs('')
      setShowAddShortcut(false)
      onNotify(t(language, 'savedToast'))
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    }
  }

  const handleLaunchShortcut = async (sc: CustomShortcut) => {
    if (sc.kind === 'url') {
      onOpenUrlInBrowserGames(sc.target)
      return
    }
    try {
      await window.edurip.shortcuts.launch(sc.id)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    }
  }

  const handleRemoveShortcut = async (id: string) => {
    const updated = await window.edurip.shortcuts.remove(id)
    onShortcutsChanged(updated)
  }

  const handleQuickPlayRecent = async (item: RecentActivityItem) => {
    try {
      if (item.kind === 'game') {
        await window.edurip.games.launch(item.targetId)
      } else if (item.kind === 'minecraft') {
        await window.edurip.minecraft.launch(item.targetId, !canPlayFullMc)
      } else if (item.kind === 'app') {
        await window.edurip.apps.launch(item.targetId)
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    }
  }

  return (
    <div className="h-full overflow-y-auto p-6 space-y-5 animate-view-in">
      {/* ==================== SIGNATURE ELEMENT: QUICK LAUNCH GLASS BAY ==================== */}
      <section
        aria-label="Quick launch bay"
        className="hub-surface rounded-2xl p-5"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Bay: Active Minecraft Instance Slot */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-2 font-mono-tech text-[11px] text-[var(--text-secondary)]">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: 'var(--signal-ready)' }}
                  />
                  <span>{t(language, 'deckSlotLabel')}</span>
                </span>

                {activeInstance && (
                  <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                    {/^\d/.test(activeInstance.version)
                      ? `v${activeInstance.version}`
                      : activeInstance.version}{' '}
                    • {activeInstance.ramMb} MB RAM
                  </span>
                )}
              </div>

              <h1 className="font-display font-bold text-2xl tracking-tight">
                Minecraft: Java Edition
              </h1>
              <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed max-w-xl">
                {t(language, 'mcBannerDesc')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              {minecraftInstances.length > 1 && (
                <select
                  aria-label={t(language, 'deckSwitchInstance')}
                  value={activeInstance?.id || ''}
                  onChange={(e) => setSelectedMcId(e.target.value)}
                  className="px-3 py-2 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] cursor-pointer"
                >
                  {minecraftInstances.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.name} ({inst.version})
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                disabled={launchingMc || !activeInstance}
                onClick={() => void handleLaunchDeckMinecraft(!canPlayFullMc)}
                className="hub-btn-primary px-5 py-2.5 rounded-lg text-xs font-display font-bold tracking-wide flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Play size={14} fill="currentColor" />
                <span>
                  {launchingMc
                    ? '...'
                    : canPlayFullMc
                      ? t(language, 'mcPlay')
                      : t(language, 'mcPlayDemo')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('games')}
                className="hub-btn-secondary px-3.5 py-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Settings2 size={14} />
                <span>{t(language, 'mcConfigure')}</span>
              </button>
            </div>
          </div>

          {/* Right Bay: Live Offline / Microsoft Identity Switchboard */}
          <div className="lg:col-span-5 flex flex-col justify-center">
            <MinecraftAuthSwitchboard
              language={language}
              account={minecraftAccount}
              onNotify={onNotify}
            />
          </div>
        </div>
      </section>

      {/* Active Download Telemetry Bar */}
      {activeDownloads.length > 0 && (
        <section className="hub-surface rounded-xl p-4">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Download size={14} style={{ color: 'var(--signal-transfer)' }} />
              <span>
                {t(language, 'activeDownloadsTitle')} ({activeDownloads.length})
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('downloads')}
              className="font-mono-tech text-xs hover:underline cursor-pointer"
              style={{ color: 'var(--signal-transfer)' }}
            >
              {t(language, 'viewAllDownloads')}
            </button>
          </div>

          <div className="space-y-2">
            {activeDownloads.slice(0, 2).map((dl) => {
              const pct =
                dl.status === 'extracting' ? dl.extractionPercent : dl.progressPercent
              return (
                <div key={dl.id} className="hub-recessed rounded-lg p-2.5">
                  <div className="flex items-center justify-between text-xs mb-1.5 gap-3">
                    <span className="font-medium truncate">{dl.title}</span>
                    <span className="font-mono-tech text-[11px] text-[var(--text-secondary)] shrink-0">
                      {dl.status === 'extracting'
                        ? `${t(language, 'statusExtracting')} ${pct}%`
                        : `${formatBytes(dl.bytesDownloaded)} / ${formatBytes(dl.totalBytes)} • ${formatSpeed(dl.speedBytesPerSec)} • ${formatEta(dl.etaSeconds, language)}`}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-sm bg-black/35 overflow-hidden">
                    <div
                      className="h-full transition-all duration-200"
                      style={{
                        width: `${Math.max(3, pct)}%`,
                        backgroundColor: 'var(--signal-transfer)'
                      }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Web Arcades & Streaming Direct Strip */}
      <section aria-label={t(language, 'browserArcadeStrip')}>
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-display font-bold text-sm text-[var(--text-secondary)]">
            {t(language, 'browserArcadeStrip')} & {t(language, 'navStreaming')}
          </h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('streaming')}
            className="hub-card rounded-xl p-3.5 text-left flex items-center justify-between gap-2 cursor-pointer group border-[var(--border-strong)]"
          >
            <div className="min-w-0 flex items-center gap-2.5">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: '#f43f5e' }}
              />
              <div className="min-w-0">
                <div className="font-display font-bold text-xs truncate">
                  CineJoy
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                  {language === 'pt-PT' ? 'Streaming • Sem anúncios' : 'Streaming • Ad-free'}
                </div>
              </div>
            </div>
            <ArrowUpRight
              size={14}
              className="text-[var(--text-muted)] group-hover:text-[var(--text-primary)] shrink-0 transition-colors"
            />
          </button>

          {BROWSER_PORTAL_SITES.map((site) => (
            <button
              key={site.id}
              type="button"
              onClick={() => onOpenUrlInBrowserGames(site.url)}
              className="hub-card rounded-xl p-3.5 text-left flex items-center justify-between gap-2 cursor-pointer group"
            >
              <div className="min-w-0 flex items-center gap-2.5">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: site.accentColor }}
                />
                <div className="min-w-0">
                  <div className="font-display font-bold text-xs truncate">
                    {site.name}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                    {site.tagline[language]}
                  </div>
                </div>
              </div>
              <ArrowUpRight
                size={14}
                className="text-[var(--text-muted)] group-hover:text-[var(--text-primary)] shrink-0 transition-colors"
              />
            </button>
          ))}
        </div>
      </section>

      {/* Asymmetric 7 / 5 Lower Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 7 Cols: Pinned Shortcuts, Starred Games & Recent Game Sessions */}
        <div className="lg:col-span-7 space-y-5">
          {/* Pinned Shortcuts & Favourites */}
          <section className="hub-surface rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-bold text-sm flex items-center gap-2">
                <Star size={14} className="text-[var(--accent)]" />
                <span>{t(language, 'favoritesSection')}</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowAddShortcut(true)}
                className="hub-btn-secondary px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer"
              >
                <Plus size={13} />
                <span>{t(language, 'addShortcut')}</span>
              </button>
            </div>

            {customShortcuts.length === 0 &&
            favoriteGames.length === 0 &&
            favoriteWebItems.length === 0 ? (
              <div className="hub-recessed rounded-lg p-4 text-xs text-[var(--text-secondary)]">
                {t(language, 'noShortcutsYet')}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {customShortcuts.map((sc) => (
                  <div
                    key={sc.id}
                    className="hub-recessed rounded-lg p-2.5 flex items-center justify-between gap-2 group"
                  >
                    <button
                      type="button"
                      onClick={() => void handleLaunchShortcut(sc)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <ItemBadgeIcon
                        iconKey={sc.kind === 'url' ? 'web' : 'gamepad'}
                        accentColor={sc.accentColor}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{sc.name}</div>
                        <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate">
                          {sc.target}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemoveShortcut(sc.id)}
                      title="Remove"
                      className="p-1.5 rounded text-[var(--text-muted)] hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}

                {favoriteGames.map((g) => (
                  <div
                    key={g.id}
                    className="hub-recessed rounded-lg p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ItemBadgeIcon
                        iconKey={g.iconKey}
                        accentColor={g.accentColor}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{g.title}</div>
                        <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                          {g.installed
                            ? `v${g.installedVersion}`
                            : t(language, 'statusNotInstalled')}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (g.installed && !g.executableMissing) {
                          void window.edurip.games
                            .launch(g.id)
                            .catch((err) =>
                              onNotify(
                                err instanceof Error ? err.message : String(err),
                                'error'
                              )
                            )
                        } else {
                          onNavigate('games')
                        }
                      }}
                      className="hub-btn-secondary px-2.5 py-1 rounded text-xs font-medium cursor-pointer shrink-0"
                    >
                      {g.installed ? t(language, 'btnLaunch') : t(language, 'btnDownload')}
                    </button>
                  </div>
                ))}

                {favoriteWebItems.map((fav) => (
                  <div
                    key={fav.id}
                    className="hub-recessed rounded-lg p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{fav.title}</div>
                      <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate">
                        {fav.url}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenUrlInBrowserGames(fav.url)}
                      className="hub-btn-secondary px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <ExternalLink size={11} />
                      <span>{t(language, 'openInBrowserTab')}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recent Game Sessions */}
          <section className="hub-surface rounded-xl p-4">
            <h2 className="font-display font-bold text-sm mb-3">
              {t(language, 'recentlyPlayedGames')}
            </h2>

            {recentGames.length === 0 ? (
              <div className="hub-recessed rounded-lg p-4 text-xs text-[var(--text-secondary)]">
                {t(language, 'noRecentGames')}
              </div>
            ) : (
              <div className="space-y-2">
                {recentGames.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="hub-recessed rounded-lg px-3 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{item.title}</div>
                      <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                        {item.subtitle ? `${item.subtitle} • ` : ''}
                        {formatRelativeTime(item.timestamp, language)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleQuickPlayRecent(item)}
                      className="hub-btn-secondary px-3 py-1 rounded text-xs font-medium cursor-pointer shrink-0"
                    >
                      {t(language, 'btnLaunch')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right 5 Cols: Recent Applications & Browser Sessions */}
        <div className="lg:col-span-5 space-y-5">
          <section className="hub-surface rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-bold text-sm">
                {t(language, 'recentlyOpenedApps')}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('applications')}
                className="font-mono-tech text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {t(language, 'navApplications')} →
              </button>
            </div>

            {recentApps.length === 0 && apps.filter((a) => a.installed).length === 0 ? (
              <div className="hub-recessed rounded-lg p-4 text-xs text-[var(--text-secondary)]">
                {t(language, 'noRecentApps')}
              </div>
            ) : (
              <div className="space-y-2">
                {(recentApps.length > 0
                  ? recentApps.slice(0, 5)
                  : apps
                      .filter((a) => a.installed)
                      .map((a) => ({
                        id: a.id,
                        targetId: a.id,
                        title: a.name,
                        kind: 'app' as const,
                        subtitle: `v${a.installedVersion}`,
                        timestamp: a.installedAt || ''
                      }))
                ).map((item) => (
                  <div
                    key={item.id}
                    className="hub-recessed rounded-lg px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{item.title}</div>
                      <div className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate">
                        {item.subtitle}
                        {item.timestamp
                          ? ` • ${formatRelativeTime(item.timestamp, language)}`
                          : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleQuickPlayRecent(item)}
                      className="hub-btn-secondary px-2.5 py-1 rounded text-xs font-medium cursor-pointer shrink-0"
                    >
                      {t(language, 'btnLaunch')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="hub-surface rounded-xl p-4">
            <h2 className="font-display font-bold text-sm mb-3">
              {t(language, 'recentBrowserGames')}
            </h2>

            {recentBrowserItems.length === 0 ? (
              <div className="hub-recessed rounded-lg p-4 text-xs text-[var(--text-secondary)]">
                {t(language, 'noRecentBrowser')}
              </div>
            ) : (
              <div className="space-y-2">
                {recentBrowserItems.slice(0, 5).map((visit) => (
                  <div
                    key={visit.id}
                    className="hub-recessed rounded-lg px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{visit.title}</div>
                      <div className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate">
                        {visit.siteName} • {formatRelativeTime(visit.visitedAt, language)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenUrlInBrowserGames(visit.url)}
                      className="hub-btn-secondary px-2.5 py-1 rounded text-xs font-medium cursor-pointer shrink-0"
                    >
                      {t(language, 'openInBrowserTab')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Add Shortcut Modal */}
      {showAddShortcut && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <form
            onSubmit={handleCreateShortcut}
            className="hub-surface w-full max-w-md rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                {t(language, 'shortcutModalTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddShortcut(false)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setScKind('exe')}
                className={`py-2 px-3 rounded-lg text-xs font-medium border cursor-pointer ${
                  scKind === 'exe'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                {t(language, 'shortcutTypeExe')}
              </button>
              <button
                type="button"
                onClick={() => setScKind('url')}
                className={`py-2 px-3 rounded-lg text-xs font-medium border cursor-pointer ${
                  scKind === 'url'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                {t(language, 'shortcutTypeUrl')}
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {t(language, 'shortcutName')}
              </label>
              <input
                type="text"
                required
                value={scName}
                onChange={(e) => setScName(e.target.value)}
                placeholder={scKind === 'exe' ? 'RetroArch' : 'Chess.com'}
                className="w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {t(language, 'shortcutTarget')}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={scTarget}
                  onChange={(e) => setScTarget(e.target.value)}
                  placeholder={scKind === 'exe' ? 'C:\\...\\app.exe' : 'https://...'}
                  className="flex-1 px-3 py-2 rounded-lg text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                />
                {scKind === 'exe' && (
                  <button
                    type="button"
                    onClick={() => void handleBrowseExe()}
                    className="hub-btn-secondary px-3 py-2 rounded-lg text-xs font-medium cursor-pointer"
                  >
                    {t(language, 'browseBtn')}
                  </button>
                )}
              </div>
            </div>

            {scKind === 'exe' && (
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  {t(language, 'shortcutArgs')}
                </label>
                <input
                  type="text"
                  value={scArgs}
                  onChange={(e) => setScArgs(e.target.value)}
                  placeholder="--fullscreen"
                  className="w-full px-3 py-2 rounded-lg text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddShortcut(false)}
                className="hub-btn-secondary px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
              >
                {t(language, 'cancelBtn')}
              </button>
              <button
                type="submit"
                className="hub-btn-primary px-4 py-2 rounded-lg text-xs cursor-pointer"
              >
                {t(language, 'saveBtn')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
