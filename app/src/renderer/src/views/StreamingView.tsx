import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Clapperboard,
  ExternalLink,
  Home,
  Lock,
  Maximize2,
  Minimize2,
  RotateCw,
  ShieldCheck,
  Star,
  Trash2,
  Volume2,
  VolumeX
} from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'
import { t } from '@renderer/i18n/translations'
import type {
  AppLanguage,
  FavoriteWebItem,
  StreamingStatePayload
} from '@shared/types'

interface Props {
  language: AppLanguage
  initialNavigateUrl: string | null
  onConsumedInitialUrl: () => void
  favoriteWebItems: FavoriteWebItem[]
  onFavoritesChanged: (items: FavoriteWebItem[]) => void
  onNotify: (message: string, kind?: 'info' | 'error') => void
}

export const StreamingView: React.FC<Props> = ({
  language,
  initialNavigateUrl,
  onConsumedInitialUrl,
  favoriteWebItems,
  onFavoritesChanged,
  onNotify
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const [streamingState, setStreamingState] = useState<StreamingStatePayload>({
    url: 'https://cinejoy.pk',
    homeUrl: 'https://cinejoy.pk',
    title: 'CineJoy — Streaming',
    isLoading: false,
    canGoBack: false,
    canGoForward: false,
    isMuted: false,
    isFullscreen: false,
    adblockCount: 0,
    ublockLoaded: true,
    loadError: undefined
  })
  const [urlInput, setUrlInput] = useState('https://cinejoy.pk')

  useEffect(() => {
    void window.edurip.embed.setSurface('streaming')
    void window.edurip.streaming.getState().then((st) => {
      if (st) {
        setStreamingState(st)
        setUrlInput(st.url)
      }
    })

    const unsub = window.edurip.streaming.onState((st) => {
      setStreamingState(st)
      setUrlInput(st.url)
    })

    return () => {
      unsub()
    }
  }, [])

  useEffect(() => {
    if (initialNavigateUrl) {
      void window.edurip.streaming.navigate(initialNavigateUrl)
      onConsumedInitialUrl()
    }
  }, [initialNavigateUrl])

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
  }, [streamingState.isFullscreen, streamingState.loadError])

  const isCurrentBookmarked = Boolean(
    streamingState.url && favoriteWebItems.some((f) => f.url === streamingState.url)
  )

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!urlInput.trim()) return
    void window.edurip.streaming.navigate(urlInput)
  }

  const handleToggleBookmark = async () => {
    if (!streamingState.url) return
    const res = await window.edurip.favorites.toggleWeb({
      title: streamingState.title || 'CineJoy',
      url: streamingState.url,
      category: 'website'
    })
    onFavoritesChanged(res.items)
  }

  const handleClearStreamingSession = async () => {
    await window.edurip.streaming.clearData()
    onNotify(
      language === 'pt-PT'
        ? 'Sessão e cache de streaming limpos.'
        : 'Cleared streaming cache and cookies.'
    )
  }

  if (streamingState.isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-black flex flex-col">
        <div className="h-[40px] shrink-0 px-3 flex items-center justify-between bg-[var(--bg-base)] border-b border-[var(--border-subtle)] text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              disabled={!streamingState.canGoBack}
              onClick={() => void window.edurip.streaming.action('back')}
              className="p-1.5 rounded-md hover:bg-[var(--bg-elevated)] disabled:opacity-35 cursor-pointer"
            >
              <ArrowLeft size={14} />
            </button>
            <button
              type="button"
              onClick={() => void window.edurip.streaming.action('reload')}
              className="p-1.5 rounded-md hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <RotateCw size={14} />
            </button>
            <span className="font-display font-semibold truncate ml-1 text-[var(--text-primary)]">
              {streamingState.title || 'CineJoy'}
            </span>
            <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--signal-ready)] border border-[var(--border-subtle)] inline-flex items-center gap-1 ml-2">
              <ShieldCheck size={11} />
              <span>
                {t(language, 'ublockActiveBadge')} • {streamingState.adblockCount}
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => void window.edurip.streaming.setFullscreen(false)}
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
      {/* Top Cinema Navigation Bar */}
      <div className="shrink-0 px-3 py-2 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => void window.edurip.streaming.action('home')}
          className="px-2.5 py-1.5 rounded-md bg-[var(--accent-soft)] border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent)] flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors shrink-0"
          title="https://cinejoy.pk"
        >
          <Clapperboard size={13} className="text-[var(--accent)]" />
          <span>{t(language, 'streamingHomeLabel')}</span>
        </button>

        <button
          type="button"
          disabled={!streamingState.canGoBack}
          onClick={() => void window.edurip.streaming.action('back')}
          className="hub-btn-secondary p-2 rounded-md disabled:opacity-35 cursor-pointer"
        >
          <ArrowLeft size={14} />
        </button>
        <button
          type="button"
          disabled={!streamingState.canGoForward}
          onClick={() => void window.edurip.streaming.action('forward')}
          className="hub-btn-secondary p-2 rounded-md disabled:opacity-35 cursor-pointer"
        >
          <ArrowRight size={14} />
        </button>
        <button
          type="button"
          onClick={() =>
            void window.edurip.streaming.action(streamingState.isLoading ? 'stop' : 'reload')
          }
          className="hub-btn-secondary p-2 rounded-md cursor-pointer"
        >
          <RotateCw size={14} className={streamingState.isLoading ? 'animate-spin' : ''} />
        </button>
        <button
          type="button"
          onClick={() => void window.edurip.streaming.action('home')}
          className="hub-btn-secondary p-2 rounded-md cursor-pointer"
          title="cinejoy.pk"
        >
          <Home size={14} />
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
            placeholder={t(language, 'streamingUrlPlaceholder')}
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

        {/* Active uBlock Origin Lite Shield Badge */}
        <div
          title="uBlock Origin Lite (MV3) + Network Ad/Popunder Blocker Active"
          className="font-mono-tech inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1.5 rounded-md bg-[var(--bg-elevated)] text-[var(--signal-ready)] border border-[var(--border-subtle)] shrink-0"
        >
          <ShieldCheck size={13} />
          <span>{t(language, 'ublockActiveBadge')}</span>
          <span className="px-1.5 py-0.2 rounded bg-[var(--bg-base)] text-[var(--text-primary)] border border-[var(--border-subtle)] text-[10px]">
            {streamingState.adblockCount}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void window.edurip.streaming.action('toggle-mute')}
          title={
            streamingState.isMuted ? t(language, 'browserMuted') : t(language, 'browserUnmuted')
          }
          className="hub-btn-secondary p-2 rounded-md cursor-pointer"
        >
          {streamingState.isMuted ? (
            <VolumeX size={14} className="text-[var(--signal-fault)]" />
          ) : (
            <Volume2 size={14} />
          )}
        </button>

        <button
          type="button"
          onClick={() => void handleClearStreamingSession()}
          title={t(language, 'streamingResetSession')}
          className="hub-btn-secondary p-2 rounded-md cursor-pointer"
        >
          <Trash2 size={14} />
        </button>

        {streamingState.url && (
          <button
            type="button"
            onClick={() => void window.edurip.dialogs.openExternal(streamingState.url)}
            title={t(language, 'browserOpenExternal')}
            className="hub-btn-secondary p-2 rounded-md cursor-pointer"
          >
            <ExternalLink size={14} />
          </button>
        )}

        <button
          type="button"
          onClick={() => void window.edurip.streaming.setFullscreen(true)}
          className="hub-btn-primary px-3 py-2 rounded-md text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <Maximize2 size={14} />
          <span className="hidden xl:inline">{t(language, 'browserFullscreen')}</span>
        </button>
      </div>

      {/* Main WebContentsView Host Area */}
      <div className="flex-1 relative overflow-hidden">
        <div ref={viewportRef} className="w-full h-full bg-[#090b0e]" />

        {streamingState.loadError && (
          <div className="absolute inset-0 bg-[var(--bg-base)] flex items-center justify-center p-6 z-10">
            <div className="hub-panel max-w-md w-full rounded-lg p-6 text-center space-y-4">
              <div className="w-10 h-10 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--signal-fault)] flex items-center justify-center mx-auto">
                <AlertTriangle size={20} />
              </div>
              <h3 className="font-display font-bold text-base">
                {language === 'pt-PT'
                  ? 'Não foi possível carregar a página de streaming'
                  : 'Unable to load streaming page'}
              </h3>
              <p className="font-mono-tech text-xs text-[var(--text-secondary)] break-all">
                {streamingState.loadError}
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void window.edurip.streaming.action('reload')}
                  className="hub-btn-primary px-4 py-2 rounded-md text-xs cursor-pointer"
                >
                  {t(language, 'retryBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => void window.edurip.streaming.action('home')}
                  className="hub-btn-secondary px-4 py-2 rounded-md text-xs cursor-pointer"
                >
                  {t(language, 'streamingHomeLabel')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
