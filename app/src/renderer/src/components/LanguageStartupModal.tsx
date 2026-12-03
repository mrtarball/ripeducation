import { Check } from 'lucide-react'
import React, { useState } from 'react'
import { t } from '@renderer/i18n/translations'
import type { AppLanguage } from '@shared/types'
import { EduRipMark } from './BrandIcon'

interface Props {
  initialLanguage: AppLanguage
  initialAskEveryStartup: boolean
  onConfirm: (language: AppLanguage, askOnStartup: boolean) => Promise<void>
}

export const LanguageStartupModal: React.FC<Props> = ({
  initialLanguage,
  initialAskEveryStartup,
  onConfirm
}) => {
  const [selected, setSelected] = useState<AppLanguage>(initialLanguage || 'pt-PT')
  const [askEveryStartup, setAskEveryStartup] = useState<boolean>(initialAskEveryStartup)
  const [submitting, setSubmitting] = useState(false)

  const handleConfirm = async (langOverride?: AppLanguage) => {
    if (submitting) return
    setSubmitting(true)
    const targetLang = langOverride ?? selected
    await onConfirm(targetLang, askEveryStartup)
    setSubmitting(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-6">
      <div className="hub-surface w-full max-w-lg rounded-xl p-7 animate-view-in">
        <div className="flex items-center justify-between pb-5 mb-5 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <EduRipMark size={34} />
            <div>
              <div className="font-display font-extrabold text-xl tracking-tight">
                EDU.RIP
              </div>
              <div className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
                {t(selected, 'portableBadge')} • {t(selected, 'noAdminRequired')}
              </div>
            </div>
          </div>
          <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
            WIN 10/11
          </span>
        </div>

        <h1 className="font-display font-bold text-lg mb-1.5">
          {t(selected, 'welcomeTitle')}
        </h1>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed mb-5">
          {t(selected, 'welcomeSubtitle')}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
          <button
            type="button"
            onClick={() => setSelected('pt-PT')}
            onDoubleClick={() => void handleConfirm('pt-PT')}
            className={`text-left p-4 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between gap-4 ${
              selected === 'pt-PT'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <span className="font-mono-tech text-[11px] font-semibold px-2 py-0.5 rounded bg-[var(--bg-base)] border border-[var(--border-subtle)]">
                PT-PT
              </span>
              {selected === 'pt-PT' && (
                <span className="w-4 h-4 rounded-sm bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </div>
            <div>
              <div className="font-display font-bold text-sm">
                {t(selected, 'langPortuguese')}
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                {t(selected, 'langPortugueseSub')}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelected('en')}
            onDoubleClick={() => void handleConfirm('en')}
            className={`text-left p-4 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between gap-4 ${
              selected === 'en'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <span className="font-mono-tech text-[11px] font-semibold px-2 py-0.5 rounded bg-[var(--bg-base)] border border-[var(--border-subtle)]">
                EN
              </span>
              {selected === 'en' && (
                <span className="w-4 h-4 rounded-sm bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </div>
            <div>
              <div className="font-display font-bold text-sm">
                {t(selected, 'langEnglish')}
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                {t(selected, 'langEnglishSub')}
              </div>
            </div>
          </button>
        </div>

        <label className="flex items-center gap-2.5 text-xs text-[var(--text-secondary)] mb-6 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={askEveryStartup}
            onChange={(e) => setAskEveryStartup(e.target.checked)}
            className="rounded accent-[var(--accent)] w-3.5 h-3.5 cursor-pointer"
          />
          <span>{t(selected, 'askEveryStartup')}</span>
        </label>

        <div className="flex items-center justify-end pt-4 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleConfirm()}
            className="hub-btn-primary px-5 py-2 rounded-lg text-xs cursor-pointer"
          >
            {t(selected, 'continueBtn')}
          </button>
        </div>
      </div>
    </div>
  )
}
