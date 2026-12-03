import {
  CheckCircle2,
  FolderOpen,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
  XCircle
} from 'lucide-react'
import React from 'react'
import { t } from '@renderer/i18n/translations'
import {
  formatBytes,
  formatEta,
  formatRelativeTime,
  formatSpeed
} from '@renderer/utils/format'
import type { AppLanguage, DownloadItem, DownloadStatus } from '@shared/types'

interface Props {
  language: AppLanguage
  downloads: DownloadItem[]
  onNotify: (message: string, kind?: 'info' | 'error') => void
}

export const DownloadsView: React.FC<Props> = ({ language, downloads, onNotify }) => {
  const activeStatuses: DownloadStatus[] = [
    'queued',
    'downloading',
    'paused',
    'verifying',
    'extracting',
    'installing'
  ]

  const activeItems = downloads.filter((d) => activeStatuses.includes(d.status))
  const historyItems = downloads.filter((d) => !activeStatuses.includes(d.status))

  const getStatusLabel = (st: DownloadStatus): string => {
    switch (st) {
      case 'queued':
        return t(language, 'statusQueued')
      case 'downloading':
        return t(language, 'statusDownloading')
      case 'paused':
        return t(language, 'statusPaused')
      case 'verifying':
        return t(language, 'statusVerifying')
      case 'extracting':
        return t(language, 'statusExtracting')
      case 'installing':
        return t(language, 'statusInstalling')
      case 'completed':
        return t(language, 'statusCompleted')
      case 'failed':
        return t(language, 'statusFailed')
      case 'cancelled':
        return t(language, 'statusCancelled')
    }
  }

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 animate-view-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl">
            {t(language, 'downloadsTitle')}
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {t(language, 'downloadsSubtitle')}
          </p>
        </div>

        {historyItems.length > 0 && (
          <button
            type="button"
            onClick={() => void window.edurip.downloads.clearHistory()}
            className="hub-btn-secondary px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer self-start"
          >
            <Trash2 size={13} />
            <span>{t(language, 'clearHistory')}</span>
          </button>
        )}
      </div>

      {downloads.length === 0 ? (
        <div className="hub-surface rounded-xl p-10 text-center text-xs text-[var(--text-secondary)]">
          {t(language, 'noDownloads')}
        </div>
      ) : (
        <>
          {activeItems.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display font-bold text-sm text-[var(--text-secondary)]">
                {t(language, 'activeQueue')} ({activeItems.length})
              </h2>

              <div className="space-y-3">
                {activeItems.map((item) => {
                  const pct =
                    item.status === 'extracting'
                      ? item.extractionPercent
                      : item.progressPercent
                  return (
                    <div key={item.id} className="hub-surface rounded-xl p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-display font-bold text-sm truncate">
                              {item.title}
                            </span>
                            <span
                              className="font-mono-tech text-[11px] px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                              style={{ color: 'var(--signal-transfer)' }}
                            >
                              {getStatusLabel(item.status)}
                            </span>
                          </div>
                          <div className="font-mono-tech text-xs text-[var(--text-secondary)] mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span>
                              {formatBytes(item.bytesDownloaded)}
                              {item.totalBytes > 0
                                ? ` / ${formatBytes(item.totalBytes)}`
                                : ''}
                            </span>
                            {item.status === 'downloading' && (
                              <>
                                <span>• {formatSpeed(item.speedBytesPerSec)}</span>
                                <span>• {formatEta(item.etaSeconds, language)}</span>
                              </>
                            )}
                            {item.status === 'extracting' && (
                              <span>• {item.extractionPercent}%</span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.status === 'downloading' && item.supportsResume && (
                            <button
                              type="button"
                              onClick={() =>
                                void window.edurip.downloads.pause(item.id)
                              }
                              className="hub-btn-secondary px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer"
                            >
                              <Pause size={12} />
                              <span>{t(language, 'pauseBtn')}</span>
                            </button>
                          )}
                          {item.status === 'paused' && (
                            <button
                              type="button"
                              onClick={() =>
                                void window.edurip.downloads.resume(item.id)
                              }
                              className="hub-btn-primary px-2.5 py-1.5 rounded-md text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <Play size={12} fill="currentColor" />
                              <span>{t(language, 'resumeBtn')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              void window.edurip.downloads.cancel(item.id)
                            }
                            className="hub-btn-secondary px-2.5 py-1.5 rounded-md text-xs font-medium hover:text-rose-400 flex items-center gap-1 cursor-pointer"
                          >
                            <X size={12} />
                            <span>{t(language, 'cancelDlBtn')}</span>
                          </button>
                        </div>
                      </div>

                      <div className="h-2 rounded-sm bg-black/40 overflow-hidden">
                        <div
                          className="h-full transition-all duration-200"
                          style={{
                            width: `${Math.max(2, pct)}%`,
                            backgroundColor:
                              item.status === 'paused'
                                ? '#f59e0b'
                                : 'var(--signal-transfer)'
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {historyItems.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display font-bold text-sm text-[var(--text-secondary)]">
                {t(language, 'downloadHistory')} ({historyItems.length})
              </h2>

              <div className="space-y-2">
                {historyItems.map((item) => (
                  <div
                    key={item.id}
                    className="hub-surface rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {item.status === 'completed' ? (
                          <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle size={14} className="text-rose-400 shrink-0" />
                        )}
                        <span className="font-display font-bold text-sm truncate">
                          {item.title}
                        </span>
                        <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                          {getStatusLabel(item.status)}
                        </span>
                        {item.checksumVerified && (
                          <span className="inline-flex items-center gap-1 font-mono-tech text-[11px] text-emerald-400">
                            <ShieldCheck size={12} />
                            {t(language, 'sha256Verified')}
                          </span>
                        )}
                      </div>

                      <div className="font-mono-tech text-[11px] text-[var(--text-muted)] mt-1 truncate">
                        {item.totalBytes > 0 ? `${formatBytes(item.totalBytes)} • ` : ''}
                        {formatRelativeTime(item.completedAt || item.createdAt, language)}
                        {item.error ? ` • ${item.error}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {(item.status === 'failed' || item.status === 'cancelled') && (
                        <button
                          type="button"
                          onClick={() => void window.edurip.downloads.retry(item.id)}
                          className="hub-btn-primary px-3 py-1.5 rounded-md text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw size={12} />
                          <span>{t(language, 'retryBtn')}</span>
                        </button>
                      )}

                      {item.status === 'completed' && (
                        <button
                          type="button"
                          onClick={() =>
                            void window.edurip.dialogs
                              .openPath(item.extractDir || item.destinationPath)
                              .catch((err) =>
                                onNotify(
                                  err instanceof Error ? err.message : String(err),
                                  'error'
                                )
                              )
                          }
                          className="hub-btn-secondary px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                        >
                          <FolderOpen size={12} />
                          <span>{t(language, 'btnOpenFolder')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
