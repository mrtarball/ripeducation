import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Home,
  Lock,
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
import { SOCIAL_PLATFORM_CONFIG } from '@shared/catalog'
import type { AppLanguage, SocialPlatformId, SocialStatePayload } from '@shared/types'

interface Props {
  language: AppLanguage
  onNotify: (message: string, kind?: 'info' | 'error') => void
}

const PLATFORM_ORDER: SocialPlatformId[] = ['discord', 'instagram', 'facebook', 'youtube']

export const SocialView: React.FC<Props> = ({ language, onNotify }) => {
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const [socialState, setSocialState] = useState<SocialStatePayload | null>(null)

  const activePlatformId = socialState?.activePlatform || 'discord'
  const activeInfo = socialState?.platforms[activePlatformId]

  useEffect(() => {
    void window.edurip.embed.setSurface('social')
    void window.edurip.social.getState().then((st) => {
      if (st) setSocialState(st)
    })
    const unsub = window.edurip.social.onState((st) => {
      setSocialState(st)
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
  }, [socialState?.isFullscreen, activeInfo?.blockedReason])

  const handleClearSession = async () => {
    await window.edurip.social.clearSession(activePlatformId)
    onNotify(
      language === 'pt-PT'
        ? `Sessão isolada de ${SOCIAL_PLATFORM_CONFIG[activePlatformId].name} limpa.`
        : `Cleared isolated session for ${SOCIAL_PLATFORM_CONFIG[activePlatformId].name}.`
    )
  }

  if (socialState?.isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-black flex flex-col">
        <div className="h-[40px] shrink-0 px-3 flex items-center justify-between bg-[var(--bg-base)] border-b border-[var(--border-subtle)] text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              disabled={!activeInfo?.canGoBack}
              onClick={() => void window.edurip.social.action('back')}
              className="p-1.5 rounded-md hover:bg-[var(--bg-elevated)] disabled:opacity-35 cursor-pointer"
            >
              <ArrowLeft size={14} />
            </button>
            <button
              type="button"
              onClick={() => void window.edurip.social.action('reload')}
              className="p-1.5 rounded-md hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <RotateCw size={14} />
            </button>
            <span className="font-display font-semibold truncate ml-1 text-[var(--text-primary)]">
              {activeInfo?.title || SOCIAL_PLATFORM_CONFIG[activePlatformId].name}
            </span>
          </div>

          <button
            type="button"
            onClick={() => void window.edurip.social.setFullscreen(false)}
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
      {/* Platform Selector Strip */}
      <div className="shrink-0 px-3 py-2 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1.5">
          {PLATFORM_ORDER.map((pid) => {
            const cfg = SOCIAL_PLATFORM_CONFIG[pid]
            const isCurrent = pid === activePlatformId
            return (
              <button
                key={pid}
                type="button"
                onClick={() => void window.edurip.social.selectPlatform(pid)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer border relative overflow-hidden ${
                  isCurrent
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-strong)]'
                    : 'bg-transparent text-[var(--text-secondary)] border-transparent hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {isCurrent && (
                  <span
                    className="absolute top-0 left-0 right-0 h-[2px]"
                    style={{ backgroundColor: cfg.accentColor }}
                  />
                )}
                <span
                  className="w-2 h-2 rounded-sm"
                  style={{ backgroundColor: cfg.accentColor }}
                />
                <span>{cfg.name}</span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <div
            title="uBlock Origin Lite (MV3) + Network Ad/Popunder Blocker Active"
            className="font-mono-tech inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-md bg-[var(--bg-elevated)] text-[var(--signal-ready)] border border-[var(--border-subtle)]"
          >
            <ShieldCheck size={11} />
            <span>{t(language, 'ublockActiveBadge')}</span>
            {typeof socialState?.adblockCount === 'number' && (
              <span className="px-1.5 py-0.2 rounded bg-[var(--bg-base)] text-[var(--text-primary)] border border-[var(--border-subtle)] text-[10px]">
                {socialState.adblockCount}
              </span>
            )}
          </div>
          <div
            title={t(language, 'socialPrivacyNote')}
            className="font-mono-tech inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-md bg-[var(--bg-elevated)] text-[var(--signal-ready)] border border-[var(--border-subtle)]"
          >
            <Lock size={11} />
            <span>{t(language, 'socialIsolatedBadge')}</span>
          </div>
        </div>
      </div>

      {/* Navigation & Session Controls */}
      <div className="shrink-0 px-3 py-2 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <button
            type="button"
            disabled={!activeInfo?.canGoBack}
            onClick={() => void window.edurip.social.action('back')}
            className="hub-btn-secondary p-2 rounded-md disabled:opacity-35 cursor-pointer"
          >
            <ArrowLeft size={14} />
          </button>
          <button
            type="button"
            disabled={!activeInfo?.canGoForward}
            onClick={() => void window.edurip.social.action('forward')}
            className="hub-btn-secondary p-2 rounded-md disabled:opacity-35 cursor-pointer"
          >
            <ArrowRight size={14} />
          </button>
          <button
            type="button"
            onClick={() => void window.edurip.social.action('reload')}
            className="hub-btn-secondary p-2 rounded-md cursor-pointer"
          >
            <RotateCw
              size={14}
              className={activeInfo?.isLoading ? 'animate-spin' : ''}
            />
          </button>
          <button
            type="button"
            onClick={() => void window.edurip.social.action('home')}
            className="hub-btn-secondary p-2 rounded-md cursor-pointer"
          >
            <Home size={14} />
          </button>

          <div className="hub-recessed font-mono-tech px-3 py-1.5 rounded-md text-xs text-[var(--text-secondary)] truncate flex-1 ml-1">
            {activeInfo?.currentUrl || SOCIAL_PLATFORM_CONFIG[activePlatformId].homeUrl}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void window.edurip.social.action('toggle-mute')}
            className="hub-btn-secondary p-2 rounded-md cursor-pointer"
          >
            {activeInfo?.isMuted ? (
              <VolumeX size={14} className="text-[var(--signal-fault)]" />
            ) : (
              <Volume2 size={14} />
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleClearSession()}
            title={t(language, 'socialResetSession')}
            className="hub-btn-secondary px-2.5 py-2 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut size={13} />
            <span className="hidden xl:inline">{t(language, 'socialResetSession')}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              void window.edurip.dialogs.openExternal(
                activeInfo?.currentUrl || SOCIAL_PLATFORM_CONFIG[activePlatformId].homeUrl
              )
            }
            title={t(language, 'socialOpenSystemBrowser')}
            className="hub-btn-secondary px-2.5 py-2 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <ExternalLink size={13} />
            <span className="hidden lg:inline">
              {t(language, 'socialOpenSystemBrowser')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void window.edurip.social.setFullscreen(true)}
            className="hub-btn-primary px-3 py-2 rounded-md text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Maximize2 size={14} />
            <span className="hidden xl:inline">{t(language, 'browserFullscreen')}</span>
          </button>
        </div>
      </div>

      {/* Honest Platform Restriction Banner if Embedded Browser is Blocked */}
      {activeInfo?.blockedReason && (
        <div className="shrink-0 px-4 py-3 bg-[var(--accent-soft)] border-b border-[var(--border-strong)] flex items-center justify-between gap-4">
          <div className="flex items-start gap-2.5 text-xs text-[var(--text-primary)]">
            <AlertTriangle size={16} className="text-[var(--accent)] shrink-0 mt-0.5" />
            <div>
              <div className="font-display font-bold">{t(language, 'socialBlockedWarningTitle')}</div>
              <div className="text-[var(--text-secondary)] mt-0.5">{activeInfo.blockedReason}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              void window.edurip.dialogs.openExternal(
                activeInfo.currentUrl || activeInfo.homeUrl
              )
            }
            className="hub-btn-primary px-3.5 py-2 rounded-md text-xs shrink-0 cursor-pointer"
          >
            {t(language, 'socialOpenSystemBrowser')}
          </button>
        </div>
      )}

      {/* Isolated WebContentsView Viewport */}
      <div ref={viewportRef} className="flex-1 w-full bg-[#0c0e11]" />
    </div>
  )
}
