import React, { useEffect, useState } from 'react'
import type { AppLanguage } from '@shared/types'
import { EduRipMark } from './BrandIcon'

interface Props {
  language?: AppLanguage
  ready: boolean
}

const BOOT_STEPS: Record<AppLanguage, string[]> = {
  en: [
    'Mounting user-writable portable drive (%LOCALAPPDATA%)...',
    'Indexing Minecraft Java Edition & Modrinth catalog...',
    'Preparing isolated Chromium browser partitions...',
    'Ready'
  ],
  'pt-PT': [
    'A montar unidade portátil (%LOCALAPPDATA%)...',
    'A carregar instâncias de Minecraft e catálogo Modrinth...',
    'A preparar sessões isoladas de navegador...',
    'Pronto'
  ]
}

export const BootSplash: React.FC<Props> = ({ language = 'en', ready }) => {
  const [stepIdx, setStepIdx] = useState(0)

  useEffect(() => {
    const t1 = window.setTimeout(() => setStepIdx(1), 140)
    const t2 = window.setTimeout(() => setStepIdx(2), 290)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [])

  const steps = BOOT_STEPS[language] || BOOT_STEPS.en
  const activeStepText = ready ? steps[3] : steps[stepIdx]
  const progressPct = ready ? 100 : stepIdx === 0 ? 32 : stepIdx === 1 ? 68 : 90

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center select-none app-drag"
      style={{
        backgroundColor: 'var(--bg-base)',
        backgroundImage: 'var(--bg-canvas-gradient)'
      }}
    >
      <div className="hub-surface w-full max-w-[360px] rounded-2xl p-7 flex flex-col items-center text-center gap-5 animate-view-in">
        <div className="flex items-center justify-center w-14 h-14 rounded-2xl hub-recessed">
          <EduRipMark size={38} />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-center gap-2">
            <span className="font-display font-bold text-lg tracking-tight">EDU.RIP</span>
            <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
              PORTABLE 1.0
            </span>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {language === 'pt-PT'
              ? 'Jogos, Minecraft e aplicações sem permissões de administrador'
              : 'Portable games, Minecraft & apps without administrator rights'}
          </p>
        </div>

        <div className="w-full space-y-2 pt-1">
          <div className="h-[3px] w-full rounded-full bg-[var(--bg-recessed)] overflow-hidden border border-[var(--border-subtle)]">
            <div
              className="h-full rounded-full transition-all duration-200 ease-out"
              style={{
                width: `${progressPct}%`,
                backgroundColor: 'var(--signal-transfer)'
              }}
            />
          </div>

          <div className="flex items-center justify-between font-mono-tech text-[11px] text-[var(--text-muted)]">
            <span className="truncate pr-2">{activeStepText}</span>
            <span>{progressPct}%</span>
          </div>
        </div>
      </div>
    </div>
  )
}
