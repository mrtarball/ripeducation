import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Clock,
  ExternalLink,
  Globe,
  Lock,
  Maximize2,
  Minimize2,
  Plus,
  RotateCw,
  ShieldCheck,
  Star,
  Volume2,
  VolumeX,
  X
} from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'
import { t } from '@renderer/i18n/translations'
import { formatRelativeTime } from '@renderer/utils/format'
import { BROWSER_PORTAL_SITES } from '@shared/catalog'
import type {
  AppLanguage,
  BrowserStatePayload,
  FavoriteWebItem,
  RecentBrowserItem
} from '@shared/types'

interface Props {
  language: AppLanguage
  initialNavigateUrl: string | null
  onConsumedInitialUrl: () => void
  favoriteWebItems: FavoriteWebItem[]
  recentBrowserItems: RecentBrowserItem[]
  onFavoritesChanged: (items: FavoriteWebItem[]) => void
}

export const BrowserGamesView: React.FC<Props> = ({
  language,
  initialNavigateUrl,
  onConsumedInitialUrl,
  favoriteWebItems,
  recentBrowserItems,
  onFavoritesChanged
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const [browserState, setBrowserState] = useState<BrowserStatePayload>({
    tabs: [],
    activeTabId: null,
    isFullscreen: false
  })
  const [urlInput, setUrlInput] = useState('')
  const [showDrawer, setShowDrawer] = useState(false)

  const activeTab =
    browserState.tabs.find((tab) => tab.id === browserState.activeTabId) || null

  useEffect(() => {
    void window.edurip.embed.setSurface('browser-games')
    void window.edurip.browser.getState().then((st) => {
      if (st) setBrowserState(st)
    })

    const unsub = window.edurip.browser.onState((st) => {
      setBrowserState(st)
    })

    return () => {
      unsub()
    }
  }, [])

  useEffect(() => {
    if (activeTab) {
      setUrlInput(activeTab.url)
    }
  }, [activeTab?.id, activeTab?.url])

  useEffect(() => {
    if (initialNavigateUrl) {
      void window.edurip.browser.navigate(initialNavigateUrl)
      onConsumedInitialUrl()
    }
  }, [initialNavigateUrl])

  useEffect(() => {
    void window.edurip.embed.setOverlayHidden(showDrawer)
    return () => {
      void window.edurip.embed.setOverlayHidden(false)
    }
  }, [showDrawer])

  // Report viewport pixel bounds to Electron WebContentsView
  useEffect(() => {
    const updateBounds = () => {
      const el = viewportRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      void window.edurip.embed.setBounds({
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height
      })
    }

    updateBounds()
    const observer = new ResizeObserver(updateBounds)
    if (viewportRef.current) {
      observer.observe(viewportRef.current)
    }
    window.addEventListener('resize', updateBounds)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', updateBounds)
    }
  }, [browserState.isFullscreen, activeTab?.loadError])

  const isCurrentBookmarked = Boolean(
    activeTab && favoriteWebItems.some((f) => f.url === activeTab.url)
  )

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!urlInput.trim()) return
    void window.edurip.browser.navigate(urlInput)
  }

  const handleToggleBookmark = async () => {
    if (!activeTab) return
    const res = await window.edurip.favorites.toggleWeb({
      title: activeTab.title || activeTab.url,
      url: activeTab.url,
      category: 'browser-game'
    })
    onFavoritesChanged(res.items)
  }

  if (browserState.isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-black flex flex-col">
        <div className="h-[40px] shrink-0 px-3 flex items-center justify-between bg-[var(--bg-base)] border-b border-[var(--border-subtle)] text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              disabled={!activeTab?.canGoBack}
              onClick={() => void window.edurip.browser.action('back')}
              className="p-1.5 rounded-md hover:bg-[var(--bg-elevated)] disabled:opacity-35 cursor-pointer"
            >
              <ArrowLeft size={14} />
            </button>
            <button
              type="button"
              onClick={() => void window.edurip.browser.action('reload')}
              className="p-1.5 rounded-md hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <RotateCw size={14} />
            </button>
            <span className="font-display font-semibold truncate ml-1 text-[var(--text-primary)]">
              {activeTab?.title || 'EDU.RIP Web Arcade'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => void window.edurip.browser.setFullscreen(false)}
            className="hub-btn-primary px-3 py-1 rounded-md text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Minimize2 size={13} />
            <span>{t(language, 'browserExitFullscreen')}</span>
          </button>
        </div>
        <div ref={viewportRef} className="flex-1 w-full bg-black" />
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col overflow-hidden relative">
      {/* Multi-Tab Bar */}
      <div className="h-10 shrink-0 flex items-center gap-1 px-2.5 bg-[var(--bg-base)] border-b border-[var(--border-subtle)] overflow-x-auto">
        {browserState.tabs.map((tab) => {
          const isCurrent = tab.id === browserState.activeTabId
          return (
            <div
              key={tab.id}
              onClick={() => void window.edurip.browser.switchTab(tab.id)}
              className={`group max-w-[215px] min-w-[125px] h-8 px-2.5 rounded-md flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors border relative overflow-hidden ${
                isCurrent
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-strong)]'
                  : 'bg-transparent text-[var(--text-secondary)] border-transparent hover:bg-[var(--bg-elevated)]'
              }`}
            >
              {isCurrent && (
                <span className="absolute top-0 left-0 right-0 h-[2px] bg-[var(--accent)]" />
              )}
              <div className="flex items-center gap-2 min-w-0">
                {tab.isLoading ? (
                  <RotateCw size={12} className="animate-spin text-[var(--accent)] shrink-0" />
                ) : tab.favicon ? (
                  <img src={tab.favicon} alt="" className="w-3.5 h-3.5 rounded-sm shrink-0" />
                ) : (
                  <Globe size={12} className="shrink-0 text-[var(--text-muted)]" />
                )}
                <span className="truncate font-medium">{tab.title || 'New Tab'}</span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  void window.edurip.browser.closeTab(tab.id)
                }}
                className="p-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
              >
                <X size={12} />
              </button>
            </div>
          )
        })}

        <button
          type="button"
          onClick={() => void window.edurip.browser.newTab()}
          title={t(language, 'browserNewTab')}
          className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
        >
          <Plus size={15} />
        </button>
      </div>

      {/* Navigation Controls + URL Bar */}
      <div className="shrink-0 px-3 py-2 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] flex items-center gap-1.5">
        <button
          type="button"
          disabled={!activeTab?.canGoBack}
          onClick={() => void window.edurip.browser.action('back')}
          className="hub-btn-secondary p-2 rounded-md disabled:opacity-35 cursor-pointer"
        >
          <ArrowLeft size={14} />
        </button>
        <button
          type="button"
          disabled={!activeTab?.canGoForward}
          onClick={() => void window.edurip.browser.action('forward')}
          className="hub-btn-secondary p-2 rounded-md disabled:opacity-35 cursor-pointer"
        >
          <ArrowRight size={14} />
        </button>
        <button
          type="button"
          onClick={() =>
            void window.edurip.browser.action(activeTab?.isLoading ? 'stop' : 'reload')
          }
          className="hub-btn-secondary p-2 rounded-md cursor-pointer"
        >
          <RotateCw size={14} className={activeTab?.isLoading ? 'animate-spin' : ''} />
        </button>

        <form onSubmit={handleUrlSubmit} className="flex-1 flex items-center relative mx-1">
          <Lock
            size={12}
            className="absolute left-3 text-[var(--signal-ready)] pointer-events-none"
          />
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder={t(language, 'browserUrlPlaceholder')}
            className="hub-recessed font-mono-tech w-full pl-8 pr-9 py-1.5 rounded-md text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            type="button"
            onClick={() => void handleToggleBookmark()}
            title={
              isCurrentBookmarked
                ? t(language, 'browserUnstarPage')
                : t(language, 'browserStarPage')
            }
            className={`absolute right-2.5 p-1 rounded cursor-pointer ${
              isCurrentBookmarked ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
            }`}
          >
            <Star size={14} fill={isCurrentBookmarked ? 'currentColor' : 'none'} />
          </button>
        </form>

        <div
          title="uBlock Origin Lite (MV3) + Network Ad/Popunder Blocker Active"
          className="font-mono-tech inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1.5 rounded-md bg-[var(--bg-elevated)] text-[var(--signal-ready)] border border-[var(--border-subtle)] shrink-0"
        >
          <ShieldCheck size={13} />
          <span>{t(language, 'ublockActiveBadge')}</span>
          {typeof browserState.adblockCount === 'number' && (
            <span className="px-1.5 py-0.2 rounded bg-[var(--bg-base)] text-[var(--text-primary)] border border-[var(--border-subtle)] text-[10px]">
              {browserState.adblockCount}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => void window.edurip.browser.action('toggle-mute')}
          title={
            activeTab?.isMuted ? t(language, 'browserMuted') : t(language, 'browserUnmuted')
          }
          className="hub-btn-secondary p-2 rounded-md cursor-pointer"
        >
          {activeTab?.isMuted ? (
            <VolumeX size={14} className="text-[var(--signal-fault)]" />
          ) : (
            <Volume2 size={14} />
          )}
        </button>

        <button
          type="button"
          onClick={() => setShowDrawer(!showDrawer)}
          title={t(language, 'browserFavoritesAndHistory')}
          className={`hub-btn-secondary px-2.5 py-2 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
            showDrawer ? 'border-[var(--accent)] text-[var(--accent)]' : ''
          }`}
        >
          <Bookmark size={14} />
        </button>

        {activeTab?.url && (
          <button
            type="button"
            onClick={() => void window.edurip.dialogs.openExternal(activeTab.url)}
            title={t(language, 'browserOpenExternal')}
            className="hub-btn-secondary p-2 rounded-md cursor-pointer"
          >
            <ExternalLink size={14} />
          </button>
        )}

        <button
          type="button"
          onClick={() => void window.edurip.browser.setFullscreen(true)}
          className="hub-btn-primary px-3 py-2 rounded-md text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <Maximize2 size={14} />
          <span className="hidden xl:inline">{t(language, 'browserFullscreen')}</span>
        </button>
      </div>

      {/* Quick Portal Launch Strip */}
      <div className="shrink-0 px-3 py-1.5 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] flex items-center gap-2 overflow-x-auto text-xs">
        <span className="font-mono-tech text-[11px] text-[var(--text-muted)] shrink-0">
          {t(language, 'browserPortalsLabel')}
        </span>
        {BROWSER_PORTAL_SITES.map((portal) => (
          <button
            key={portal.id}
            type="button"
            onClick={() => void window.edurip.browser.navigate(portal.url)}
            className="px-2.5 py-1 rounded-md bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] flex items-center gap-1.5 text-xs font-medium shrink-0 cursor-pointer transition-colors"
          >
            <span
              className="w-2 h-2 rounded-sm"
              style={{ backgroundColor: portal.accentColor }}
            />
            <span>{portal.name}</span>
          </button>
        ))}
      </div>

      {/* Load Error Banner if a website restricts or fails */}
      {activeTab?.loadError && (
        <div className="shrink-0 px-4 py-2.5 bg-[var(--accent-soft)] border-b border-[var(--border-strong)] flex items-center justify-between text-xs text-[var(--text-primary)]">
          <span>{activeTab.loadError}</span>
          <button
            type="button"
            onClick={() => void window.edurip.dialogs.openExternal(activeTab.url)}
            className="hub-btn-secondary px-3 py-1 rounded-md text-xs font-medium cursor-pointer shrink-0 ml-3"
          >
            {t(language, 'browserOpenExternal')}
          </button>
        </div>
      )}

      {/* Embedded Chromium WebContentsView Target Container */}
      <div ref={viewportRef} className="flex-1 w-full bg-[#0c0e11]" />

      {/* Favourites & Recently Visited Slide-over Drawer */}
      {showDrawer && (
        <div className="absolute inset-0 z-30 bg-black/75 backdrop-blur-sm flex justify-end">
          <div className="hub-surface w-full max-w-md h-full p-5 overflow-y-auto space-y-6 rounded-none border-l border-[var(--border-strong)]">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <h3 className="font-display font-bold text-sm text-[var(--text-primary)]">
                {t(language, 'browserFavoritesAndHistory')}
              </h3>
              <button
                type="button"
                onClick={() => setShowDrawer(false)}
                className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            <div>
              <h4 className="font-display text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 mb-2.5">
                <Star size={13} className="text-[var(--accent)]" />
                <span>{t(language, 'favoritesSection')}</span>
              </h4>
              {favoriteWebItems.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  {t(language, 'noFavoritesYet')}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {favoriteWebItems.map((fav) => (
                    <button
                      key={fav.id}
                      type="button"
                      onClick={() => {
                        void window.edurip.browser.navigate(fav.url)
                        setShowDrawer(false)
                      }}
                      className="w-full text-left p-2.5 rounded-md bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] cursor-pointer transition-colors"
                    >
                      <div className="text-xs font-semibold truncate text-[var(--text-primary)]">
                        {fav.title}
                      </div>
                      <div className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                        {fav.url}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="font-display text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 mb-2.5">
                <Clock size={13} className="text-[var(--text-muted)]" />
                <span>{t(language, 'recentBrowserGames')}</span>
              </h4>
              {recentBrowserItems.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  {t(language, 'noRecentBrowser')}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {recentBrowserItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        void window.edurip.browser.navigate(item.url)
                        setShowDrawer(false)
                      }}
                      className="w-full text-left p-2.5 rounded-md bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] cursor-pointer transition-colors"
                    >
                      <div className="text-xs font-semibold truncate text-[var(--text-primary)]">
                        {item.title}
                      </div>
                      <div className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                        {item.siteName} · {formatRelativeTime(item.visitedAt, language)}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
