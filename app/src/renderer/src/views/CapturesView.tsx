import {
  Camera,
  Copy,
  Download,
  FolderOpen,
  Image as ImageIcon,
  Monitor,
  Trash2,
  X
} from 'lucide-react'
import React, { useState } from 'react'
import { formatBytes } from '@renderer/utils/format'
import type { AppLanguage, ScreenshotItem } from '@shared/types'

interface Props {
  language: AppLanguage
  screenshots: ScreenshotItem[]
  shortcutLabel: string
  onNotify: (msg: string, kind?: 'info' | 'error') => void
}

export const CapturesView: React.FC<Props> = ({
  language,
  screenshots,
  shortcutLabel,
  onNotify
}) => {
  const prettyShortcut = shortcutLabel.replace(/CommandOrControl/gi, 'Ctrl')
  const [capturing, setCapturing] = useState<'window' | 'screen' | null>(null)
  const [lightbox, setLightbox] = useState<ScreenshotItem | null>(null)

  const handleCaptureWindow = async () => {
    setCapturing('window')
    try {
      const item = await window.edurip.captures.takeWindow()
      onNotify(
        language === 'pt-PT'
          ? `Captura guardada: ${item.fileName}`
          : `Screenshot saved: ${item.fileName}`
      )
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    } finally {
      setCapturing(null)
    }
  }

  const handleCaptureScreen = async () => {
    setCapturing('screen')
    try {
      const item = await window.edurip.captures.takeScreen()
      onNotify(
        language === 'pt-PT'
          ? `Ecrã inteiro capturado: ${item.fileName}`
          : `Full screen captured: ${item.fileName}`
      )
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    } finally {
      setCapturing(null)
    }
  }

  const handleCopy = async (item: ScreenshotItem) => {
    try {
      await window.edurip.captures.copyToClipboard(item.fileName)
      onNotify(
        language === 'pt-PT'
          ? 'Imagem copiada para a área de transferência!'
          : 'Screenshot copied to clipboard!'
      )
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    }
  }

  const handleExport = async (item: ScreenshotItem) => {
    try {
      const saved = await window.edurip.captures.exportPng(item.fileName)
      if (saved) {
        onNotify(
          language === 'pt-PT'
            ? `Exportado para ${saved}`
            : `Exported PNG to ${saved}`
        )
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    }
  }

  const handleDelete = async (item: ScreenshotItem) => {
    try {
      await window.edurip.captures.delete(item.fileName)
      if (lightbox?.id === item.id) setLightbox(null)
      onNotify(language === 'pt-PT' ? 'Captura eliminada.' : 'Screenshot deleted.')
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    }
  }

  return (
    <div className="h-full overflow-y-auto p-6 animate-view-in">
      <div className="max-w-[1360px] mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display font-extrabold text-2xl">
              {language === 'pt-PT' ? 'Cofre de Capturas & Ecrãs' : 'Screenshot & Media Vault'}
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {language === 'pt-PT'
                ? `Capture instantaneamente a janela ou o ecrã inteiro (${prettyShortcut}) — guardado no cofre portátil.`
                : `Capture clean hub or desktop game screenshots (${prettyShortcut}) — stored portably inside your EDU.RIP vault.`}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={capturing !== null}
              onClick={() => void handleCaptureWindow()}
              className="hub-btn-primary px-3.5 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Camera size={14} />
              <span>
                {capturing === 'window'
                  ? language === 'pt-PT'
                    ? 'A capturar...'
                    : 'Capturing...'
                  : language === 'pt-PT'
                    ? 'Capturar Janela'
                    : 'Capture Hub Window'}
              </span>
            </button>
            <button
              type="button"
              disabled={capturing !== null}
              onClick={() => void handleCaptureScreen()}
              className="hub-btn-secondary px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Monitor size={14} />
              <span>
                {capturing === 'screen'
                  ? language === 'pt-PT'
                    ? 'A capturar...'
                    : 'Capturing...'
                  : language === 'pt-PT'
                    ? 'Capturar Ecrã Inteiro'
                    : 'Capture Full Screen'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void window.edurip.captures.openFolder()}
              className="hub-btn-secondary px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <FolderOpen size={14} />
              <span>{language === 'pt-PT' ? 'Abrir Pasta' : 'Open Folder'}</span>
            </button>
          </div>
        </div>

        {screenshots.length === 0 ? (
          <div className="hub-surface rounded-2xl p-12 text-center space-y-3 border border-[var(--border-subtle)]">
            <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
              <ImageIcon size={22} className="text-[var(--text-muted)]" />
            </div>
            <div className="font-display font-bold text-base">
              {language === 'pt-PT' ? 'Sem capturas guardadas ainda' : 'No screenshots captured yet'}
            </div>
            <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
              {language === 'pt-PT'
                ? `Prima ${prettyShortcut} a qualquer momento ou clique em "Capturar Ecrã Inteiro" para guardar momentos de jogo em PNG portátil.`
                : `Press ${prettyShortcut} anytime or click Capture Hub Window / Full Screen above to save crisp PNG screenshots directly into your portable vault.`}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {screenshots.map((shot) => (
              <div
                key={shot.id}
                className="hub-card rounded-2xl overflow-hidden border border-[var(--border-subtle)] flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setLightbox(shot)}
                  className="aspect-video w-full bg-black/40 overflow-hidden cursor-pointer relative group"
                >
                  {shot.dataUrl && (
                    <img
                      src={shot.dataUrl}
                      alt={shot.fileName}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                  )}
                  <span className="absolute top-2 left-2 font-mono-tech text-[10px] px-2 py-0.5 rounded bg-black/70 text-white border border-white/15 uppercase">
                    {shot.source === 'screen' ? 'Full Screen' : 'Hub Window'}
                  </span>
                </button>

                <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="font-mono-tech text-xs font-semibold truncate">
                      {shot.fileName}
                    </div>
                    <div className="font-mono-tech text-[10px] text-[var(--text-muted)] mt-0.5">
                      {formatBytes(shot.sizeBytes)} •{' '}
                      {new Date(shot.createdAt).toLocaleString()}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopy(shot)}
                      className="flex-1 hub-btn-primary py-1.5 rounded-lg text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Copy size={12} />
                      <span>{language === 'pt-PT' ? 'Copiar' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExport(shot)}
                      title="Export PNG"
                      className="hub-btn-secondary p-1.5 rounded-lg cursor-pointer"
                    >
                      <Download size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(shot)}
                      title="Delete"
                      className="hub-btn-secondary p-1.5 rounded-lg text-rose-400 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-6"
          onClick={() => setLightbox(null)}
        >
          <div
            className="max-w-5xl w-full hub-surface rounded-2xl overflow-hidden border border-[var(--border-strong)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
              <div className="font-mono-tech text-xs truncate">{lightbox.fileName}</div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy(lightbox)}
                  className="hub-btn-primary px-3 py-1 rounded-md text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy size={12} />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport(lightbox)}
                  className="hub-btn-secondary px-3 py-1 rounded-md text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Download size={12} />
                  <span>Export PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLightbox(null)}
                  className="p-1.5 rounded-md hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[75vh] overflow-hidden">
              {lightbox.dataUrl && (
                <img
                  src={lightbox.dataUrl}
                  alt={lightbox.fileName}
                  className="max-h-[75vh] w-auto object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
