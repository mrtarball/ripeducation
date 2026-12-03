import {
  ArrowLeft,
  ArrowRight,
  Cloud,
  ExternalLink,
  Gamepad2,
  Home,
  LogOut,
  Maximize2,
  Minimize2,
  RotateCw,
  ShieldCheck,
  Volume2,
  VolumeX
} from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'
import { t } from '@renderer/i18n/translations'
import { CLOUD_GAMING_CONFIG } from '@shared/catalog'
import type {
  AppLanguage,
  CloudGamingPlatformId,
  CloudGamingStatePayload
} from '@shared/types'

interface Props {
  language: AppLanguage
  onNotify: (message: string, kind?: 'info' | 'error') => void
}

const CLOUD_ORDER: CloudGamingPlatformId[] = ['geforcenow', 'xcloud', 'luna']

export const CloudGamingView: React.FC<Props> = ({ language, onNotify }) => {
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const [cloudState, setCloudState] = useState<CloudGamingStatePayload | null>(null)

  const activePlatformId = cloudState?.activePlatform || 'geforcenow'
  const activeInfo = cloudState?.platforms[activePlatformId]
  const activeCfg = CLOUD_GAMING_CONFIG[activePlatformId]

  useEffect(() => {
    void window.edurip.embed.setSurface('cloud-gaming')
    void window.edurip.cloudGaming.getState().then((st) => {
      if (st) setCloudState(st)
    })
    const unsub = window.edurip.cloudGaming.onState((st) => {
      setCloudState(st)
    })
    return () => {
      unsub()
    }
  }, [])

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
  }, [cloudState?.isFullscreen])

  const handleClearSession = async () => {
    await window.edurip.cloudGaming.clearSession(activePlatformId)
    onNotify(
      language === 'pt-PT'
        ? `Sessão isolada de ${activeCfg.name} limpa.`
        : `Cleared isolated session for ${activeCfg.name}.`
    )
  }

  if (cloudState?.isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-black flex flex-col">
        <div className="h-[40px] shrink-0 px-3 flex items-center justify-between bg-[var(--bg-base)] border-b border-[var(--border-subtle)] text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              disabled={!activeInfo?.canGoBack}
              onClick={() => void window.edurip.cloudGaming.action('back')}
              className="p-1.5 rounded-md hover:bg-[var(--bg-elevated)] disabled:opacity-35 cursor-pointer"
            >
              <ArrowLeft size={14} />
            </button>
            <button
              type="button"
              onClick={() => void window.edurip.cloudGaming.action('reload')}
              className="p-1.5 rounded-md hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <RotateCw size={14} />
            </button>
            <span className="font-display font-semibold truncate ml-1 text-[var(--text-primary)]">
              {activeInfo?.title || activeCfg.name}
            </span>
          </div>

          <button
            type="button"
            onClick={() => void window.edurip.cloudGaming.setFullscreen(false)}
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
    <div className="h-full flex flex-col overflow-hidden">
      {/* Platform Switcher & Controls Bar */}
      <div className="shrink-0 px-3 py-2 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          {CLOUD_ORDER.map((pid) => {
            const cfg = CLOUD_GAMING_CONFIG[pid]
            const isCurrent = pid === activePlatformId
            return (
              <button
                key={pid}
                type="button"
                onClick={() => void window.edurip.cloudGaming.selectPlatform(pid)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-2 cursor-pointer transition-all ${
                  isCurrent
                    ? 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-sm'
                    : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60 hover:text-[var(--text-primary)]'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: cfg.accentColor }}
                />
                <span>{cfg.name}</span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className="hidden xl:inline-flex items-center gap-1 font-mono-tech text-[10px] px-2 py-1 rounded bg-emerald-500/12 border border-emerald-500/30"
            style={{ color: 'var(--signal-ready)' }}
          >
            <Gamepad2 size={11} />
            <span>GAMEPAD + WEBRTC</span>
          </span>
          <span className="hidden 2xl:inline-flex items-center gap-1 font-mono-tech text-[10px] px-2 py-1 rounded bg-[var(--bg-recessed)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
            <ShieldCheck size={11} />
            <span>uBLOCK LITE</span>
          </span>

          <button
            type="button"
            disabled={!activeInfo?.canGoBack}
            onClick={() => void window.edurip.cloudGaming.action('back')}
            className="hub-btn-secondary p-1.5 rounded-md disabled:opacity-35 cursor-pointer"
            title="Back"
          >
            <ArrowLeft size={13} />
          </button>
          <button
            type="button"
            disabled={!activeInfo?.canGoForward}
            onClick={() => void window.edurip.cloudGaming.action('forward')}
            className="hub-btn-secondary p-1.5 rounded-md disabled:opacity-35 cursor-pointer"
            title="Forward"
          >
            <ArrowRight size={13} />
          </button>
          <button
            type="button"
            onClick={() => void window.edurip.cloudGaming.action('reload')}
            className="hub-btn-secondary p-1.5 rounded-md cursor-pointer"
            title="Reload"
          >
            <RotateCw size={13} className={activeInfo?.isLoading ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            onClick={() => void window.edurip.cloudGaming.action('home')}
            className="hub-btn-secondary p-1.5 rounded-md cursor-pointer"
            title="Home"
          >
            <Home size={13} />
          </button>
          <button
            type="button"
            onClick={() => void window.edurip.cloudGaming.action('toggle-mute')}
            className="hub-btn-secondary p-1.5 rounded-md cursor-pointer"
            title="Mute / Unmute"
          >
            {activeInfo?.isMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>
          <button
            type="button"
            onClick={() => void window.edurip.cloudGaming.setFullscreen(true)}
            className="hub-btn-secondary p-1.5 rounded-md cursor-pointer"
            title="Fullscreen (F11)"
          >
            <Maximize2 size={13} />
          </button>
          <button
            type="button"
            onClick={() =>
              void window.edurip.dialogs.openExternal(activeInfo?.currentUrl || activeCfg.homeUrl)
            }
            className="hub-btn-secondary p-1.5 rounded-md cursor-pointer"
            title="Open in default browser"
          >
            <ExternalLink size={13} />
          </button>
          <button
            type="button"
            onClick={() => void handleClearSession()}
            className="hub-btn-secondary px-2 py-1 rounded-md text-[11px] flex items-center gap-1 cursor-pointer"
            title="Clear isolated login session & cookies"
          >
            <LogOut size={12} />
            <span className="hidden md:inline">
              {language === 'pt-PT' ? 'Limpar Sessão' : 'Clear Session'}
            </span>
          </button>
        </div>
      </div>

      {/* Subtle Context Strip */}
      <div className="shrink-0 px-3 py-1 bg-[var(--bg-recessed)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
        <div className="flex items-center gap-2 min-w-0">
          <Cloud size={12} style={{ color: activeCfg.accentColor }} className="shrink-0" />
          <span className="truncate">{activeCfg.tagline[language]}</span>
        </div>
        <span className="font-mono-tech text-[10px] text-[var(--text-muted)] shrink-0">
          {activeInfo?.currentUrl || activeCfg.homeUrl}
        </span>
      </div>

      {/* Embedded WebContentsView Viewport */}
      <div ref={viewportRef} className="flex-1 w-full bg-[#06080c] relative" />
    </div>
  )
}
