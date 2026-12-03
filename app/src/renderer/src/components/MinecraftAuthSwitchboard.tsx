import { KeyRound, LogOut, Pencil, UserCheck, WifiOff } from 'lucide-react'
import React, { useEffect, useState } from 'react'
import { t } from '@renderer/i18n/translations'
import type { AppLanguage, MinecraftAccount, MinecraftAuthMode } from '@shared/types'
import { VoxelAvatar } from './BrandIcon'

interface Props {
  language: AppLanguage
  account: MinecraftAccount | null
  onNotify: (message: string, kind?: 'info' | 'error') => void
  compact?: boolean
}

export const MinecraftAuthSwitchboard: React.FC<Props> = ({
  language,
  account,
  onNotify,
  compact = false
}) => {
  const [selectedTab, setSelectedTab] = useState<MinecraftAuthMode>(
    account?.mode || 'offline'
  )
  const [offlineInput, setOfflineInput] = useState(
    account?.mode === 'offline' ? account.username : ''
  )
  const [editingOffline, setEditingOffline] = useState(!account)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (account) {
      setSelectedTab(account.mode)
      if (account.mode === 'offline') {
        setOfflineInput(account.username)
        setEditingOffline(false)
      }
    } else {
      setEditingOffline(true)
    }
  }, [account?.mode, account?.username])

  const handleOfflineSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = offlineInput.trim()
    if (!trimmed) return
    setBusy(true)
    try {
      const acc = await window.edurip.minecraft.loginOffline(trimmed)
      setEditingOffline(false)
      onNotify(`${t(language, 'mcOfflineSignedToast')}: ${acc.username}`, 'info')
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleMicrosoftSignIn = async () => {
    setBusy(true)
    try {
      const acc = await window.edurip.minecraft.loginMicrosoft()
      onNotify(`${acc.username}`, 'info')
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleSignOut = async () => {
    await window.edurip.minecraft.logoutMicrosoft()
    setEditingOffline(true)
  }

  return (
    <div className="hub-recessed rounded-lg p-3.5 flex flex-col justify-between gap-3">
      {/* Mode Switcher: Offline | Microsoft */}
      <div className="flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Minecraft login mode"
          className="inline-flex p-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedTab === 'offline'}
            onClick={() => setSelectedTab('offline')}
            className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
              selectedTab === 'offline'
                ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-sm border border-[var(--border-strong)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            <WifiOff size={12} />
            <span>{t(language, 'mcAuthModeOffline')}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={selectedTab === 'microsoft'}
            onClick={() => setSelectedTab('microsoft')}
            className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
              selectedTab === 'microsoft'
                ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-sm border border-[var(--border-strong)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            <KeyRound size={12} />
            <span>{t(language, 'mcAuthModeMicrosoft')}</span>
          </button>
        </div>

        {account && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tech text-[var(--text-secondary)]">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: 'var(--signal-ready)' }}
            />
            {account.mode === 'offline' ? 'OFFLINE' : 'MSA'}
          </span>
        )}
      </div>

      {/* Offline Tab Body */}
      {selectedTab === 'offline' ? (
        account?.mode === 'offline' && !editingOffline ? (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <VoxelAvatar
                username={account.username}
                uuid={account.uuid}
                authMode={account.mode}
                size={compact ? 30 : 34}
              />
              <div className="min-w-0">
                <div className="font-display font-bold text-sm truncate">
                  {account.username}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] truncate">
                  {t(language, 'mcOfflineActiveBadge')}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setOfflineInput(account.username)
                  setEditingOffline(true)
                }}
                title={t(language, 'mcChangeNameBtn')}
                className="hub-btn-secondary px-2.5 py-1.5 rounded-md text-xs flex items-center gap-1 cursor-pointer"
              >
                <Pencil size={12} />
                {!compact && <span>{t(language, 'mcChangeNameBtn')}</span>}
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                title={t(language, 'mcSignOut')}
                className="hub-btn-secondary p-1.5 rounded-md text-[var(--text-secondary)] hover:text-rose-400 cursor-pointer"
              >
                <LogOut size={13} />
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleOfflineSubmit} className="flex items-center gap-2">
            <VoxelAvatar
              username={offlineInput.trim() || 'MHF_Steve'}
              authMode="offline"
              size={32}
              debounceMs={280}
            />
            <input
              type="text"
              required
              minLength={3}
              maxLength={16}
              pattern="[a-zA-Z0-9_]{3,16}"
              value={offlineInput}
              onChange={(e) => setOfflineInput(e.target.value)}
              placeholder={t(language, 'mcOfflinePlaceholder')}
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md text-xs font-mono-tech bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              disabled={busy || offlineInput.trim().length < 3}
              className="hub-btn-secondary px-3 py-1.5 rounded-md text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-45"
            >
              {t(language, 'mcUseOfflineBtn')}
            </button>
          </form>
        )
      ) : /* Microsoft Tab Body */
      account?.mode === 'microsoft' ? (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <VoxelAvatar
              username={account.username}
              uuid={account.uuid}
              authMode={account.mode}
              size={compact ? 30 : 34}
            />
            <div className="min-w-0">
              <div className="font-display font-bold text-sm truncate">
                {account.username}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1 truncate">
                <UserCheck size={12} className="text-emerald-400 shrink-0" />
                <span className="truncate">
                  {account.ownsMinecraft
                    ? t(language, 'mcOwnsGame')
                    : t(language, 'mcNoLicenseDemo')}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            title={t(language, 'mcSignOut')}
            className="hub-btn-secondary px-2.5 py-1.5 rounded-md text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <LogOut size={13} />
            {!compact && <span>{t(language, 'mcSignOut')}</span>}
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-[var(--text-secondary)]">
            {t(language, 'mcAccountSignedOut')}
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleMicrosoftSignIn()}
            className="hub-btn-secondary px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <KeyRound size={13} />
            <span>{busy ? '...' : t(language, 'mcSignInMicrosoft')}</span>
          </button>
        </div>
      )}
    </div>
  )
}
