import type { AppLanguage } from '@shared/types'

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let val = bytes
  let idx = 0
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024
    idx++
  }
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`
}

export function formatSpeed(bytesPerSec: number): string {
  if (!bytesPerSec || bytesPerSec <= 0) return '0 KB/s'
  return `${formatBytes(bytesPerSec)}/s`
}

export function formatEta(seconds: number | null, lang: AppLanguage): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) {
    return lang === 'pt-PT' ? 'a calcular...' : 'calculating...'
  }
  if (seconds === 0) return '0s'
  if (seconds < 60) return `${seconds}s`
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  if (mins < 60) return `${mins}m ${secs}s`
  const hrs = Math.floor(mins / 60)
  return `${hrs}h ${mins % 60}m`
}

export function formatRelativeTime(iso: string | undefined, lang: AppLanguage): string {
  if (!iso) return lang === 'pt-PT' ? 'Nunca' : 'Never'
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (diffSec < 60) return lang === 'pt-PT' ? 'Agora mesmo' : 'Just now'
  const mins = Math.floor(diffSec / 60)
  if (mins < 60) return lang === 'pt-PT' ? `Há ${mins} min` : `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return lang === 'pt-PT' ? `Há ${hrs} h` : `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return lang === 'pt-PT' ? `Há ${days} d` : `${days}d ago`
}
