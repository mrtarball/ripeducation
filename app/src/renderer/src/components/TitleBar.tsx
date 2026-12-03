import { ArrowDownToLine, Camera, Copy, EyeOff, Headphones, Minus, Square, X } from 'lucide-react'
import React, { useEffect, useState } from 'react'
import { formatSpeed } from '@renderer/utils/format'
import type {
  AppLanguage,
  DownloadItem,
  MinecraftAccount,
  NavSection
} from '@shared/types'
import { EduRipMark, VoxelAvatar } from './BrandIcon'

interface Props {
  language: AppLanguage
  downloads: DownloadItem[]
  minecraftAccount: MinecraftAccount | null
  audioPlaying?: boolean
  bossKeyShortcut?: string
  onToggleAudioDeck: () => void
  onQuickScreenshot: () => void
  onTriggerBossKey: () => void
  onToggleLanguage: () => void
  onNavigate: (section: NavSection) => void
}

export const TitleBar: React.FC<Props> = ({
  language,
  downloads,
  minecraftAccount,
  audioPlaying,
  bossKeyShortcut,
  onToggleAudioDeck,
  onQuickScreenshot,
  onTriggerBossKey,
  onToggleLanguage,
  onNavigate
}) => {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    void window.edurip.windowControls.isMaximized().then(setMaximized)
    return window.edurip.windowControls.onMaximizedChange(setMaximized)
  }, [])

  const activeDownloads = downloads.filter(
    (d) =>
      d.status === 'downloading' ||
      d.status === 'extracting' ||
      d.status === 'verifying' ||
      d.status === 'installing' ||
      d.status === 'queued'
  )
  const totalSpeed = activeDownloads.reduce((acc, d) => acc + (d.speedBytesPerSec || 0), 0)

  return (
    <header className="h-[40px] shrink-0 flex items-center justify-between pl-3.5 bg-[var(--bg-surface)] backdrop-blur-xl border-b border-[var(--border-subtle)] select-none app-drag z-30">
      <div className="flex items-center gap-2.5">
        <EduRipMark size={22} />
        <span className="font-display font-bold text-xs tracking-tight">
          EDU.RIP
        </span>
        <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-recessed)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
          1.0
        </span>
      </div>

      <div className="flex items-center h-full app-no-drag">
        {minecraftAccount && (
          <button
            type="button"
            onClick={() => onNavigate('games')}
            className="mr-2 pl-1 pr-2.5 py-0.5 rounded-md bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-[11px] font-mono-tech flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <VoxelAvatar
              username={minecraftAccount.username}
              uuid={minecraftAccount.uuid}
              authMode={minecraftAccount.mode}
              size={18}
            />
            <span className="text-[var(--text-primary)] font-medium">
              {minecraftAccount.username}
            </span>
            <span className="text-[var(--text-muted)]">
              {minecraftAccount.mode === 'offline' ? 'OFFLINE' : 'MSA'}
            </span>
          </button>
        )}

        {activeDownloads.length > 0 && (
          <button
            type="button"
            onClick={() => onNavigate('downloads')}
            className="mr-2 px-2.5 py-0.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-[11px] font-mono-tech flex items-center gap-1.5 cursor-pointer transition-colors"
            style={{ color: 'var(--signal-transfer)' }}
          >
            <ArrowDownToLine size={12} />
            <span>{activeDownloads.length}</span>
            {totalSpeed > 0 && <span>• {formatSpeed(totalSpeed)}</span>}
          </button>
        )}

        <button
          type="button"
          onClick={onQuickScreenshot}
          title={
            language === 'pt-PT'
              ? 'Captura rápida de ecrã'
              : 'Quick Screenshot to Vault'
          }
          className="mr-1 px-2 py-1 rounded-md bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] cursor-pointer transition-colors"
        >
          <Camera size={12} />
        </button>

        <button
          type="button"
          onClick={onToggleAudioDeck}
          title={
            language === 'pt-PT'
              ? 'Abrir Leitor de Áudio / Rádio Lo-Fi'
              : 'Toggle Background Audio Deck'
          }
          className="mr-1 px-2 py-1 rounded-md bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] cursor-pointer transition-colors"
          style={{
            color: audioPlaying ? 'var(--signal-ready)' : 'var(--text-secondary)'
          }}
        >
          <Headphones size={12} />
        </button>

        <button
          type="button"
          onClick={onTriggerBossKey}
          title={
            language === 'pt-PT'
              ? `Modo Furtivo / Boss Key (${bossKeyShortcut || 'Ctrl+Shift+Q'})`
              : `Boss Key Stealth Mode (${bossKeyShortcut || 'Ctrl+Shift+Q'})`
          }
          className="mr-1.5 px-2 py-1 rounded-md bg-[var(--bg-elevated)] hover:bg-amber-500/20 text-[var(--text-secondary)] hover:text-amber-300 border border-[var(--border-subtle)] cursor-pointer transition-colors"
        >
          <EyeOff size={12} />
        </button>

        <button
          type="button"
          onClick={onToggleLanguage}
          title={
            language === 'pt-PT'
              ? 'Switch language to English'
              : 'Mudar idioma para Português (Portugal)'
          }
          className="mr-1.5 px-2.5 py-0.5 rounded-md font-mono-tech text-[11px] font-medium bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] cursor-pointer transition-colors"
        >
          {language === 'pt-PT' ? 'PT-PT' : 'EN'}
        </button>

        <button
          type="button"
          onClick={() => void window.edurip.windowControls.minimize()}
          aria-label="Minimize"
          className="w-11 h-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <Minus size={14} />
        </button>
        <button
          type="button"
          onClick={() => void window.edurip.windowControls.toggleMaximize()}
          aria-label="Maximize"
          className="w-11 h-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          {maximized ? <Copy size={12} /> : <Square size={12} />}
        </button>
        <button
          type="button"
          onClick={() => void window.edurip.windowControls.close()}
          aria-label="Close"
          className="w-11 h-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>
    </header>
  )
}
