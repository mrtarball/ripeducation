import {
  AlertTriangle,
  Cpu,
  Download,
  ExternalLink,
  FolderOpen,
  FolderPlus,
  Play,
  Plus,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Trash2,
  X
} from 'lucide-react'
import React, { useEffect, useState } from 'react'
import { ItemBadgeIcon } from '@renderer/components/BrandIcon'
import { t } from '@renderer/i18n/translations'
import { formatRelativeTime } from '@renderer/utils/format'
import type {
  AppLanguage,
  CatalogApp,
  DirectXRuntimeStatus,
  DownloadItem
} from '@shared/types'

interface Props {
  language: AppLanguage
  apps: CatalogApp[]
  downloads: DownloadItem[]
  onRefreshAll: () => Promise<void>
  onNotify: (message: string, kind?: 'info' | 'error') => void
}

export const ApplicationsView: React.FC<Props> = ({
  language,
  apps,
  downloads,
  onRefreshAll,
  onNotify
}) => {
  const [refreshing, setRefreshing] = useState(false)
  const [sweeping, setSweeping] = useState(false)
  const [selectedApp, setSelectedApp] = useState<CatalogApp | null>(null)
  const [argsDraft, setArgsDraft] = useState('')

  const [showAddCustom, setShowAddCustom] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customExe, setCustomExe] = useState('')
  const [customArgs, setCustomArgs] = useState('')

  const [dxStatus, setDxStatus] = useState<DirectXRuntimeStatus | null>(null)
  const [dxApplying, setDxApplying] = useState(false)

  useEffect(() => {
    let mounted = true
    void window.edurip.directx
      .getStatus()
      .then((st) => {
        if (mounted) setDxStatus(st)
      })
      .catch(() => {})
    const unsub = window.edurip.directx.onChanged((st) => {
      if (mounted) setDxStatus(st)
    })
    return () => {
      mounted = false
      unsub()
    }
  }, [])

  const activeDxDl = downloads.find(
    (d) =>
      d.targetId === 'directx-runtime' &&
      (d.status === 'downloading' ||
        d.status === 'queued' ||
        d.status === 'verifying' ||
        d.status === 'extracting' ||
        d.status === 'installing')
  )
  const latestDxDl = downloads.find((d) => d.targetId === 'directx-runtime')
  const failedDxDl =
    !activeDxDl && !dxStatus?.installed && latestDxDl?.status === 'failed' && latestDxDl.error
      ? latestDxDl
      : undefined

  const handleApplyDirectXFolder = async () => {
    const picked = await window.edurip.dialogs.pickDirectory()
    if (!picked) return
    setDxApplying(true)
    try {
      const res = await window.edurip.directx.applyToFolder(picked, 'auto')
      onNotify(
        language === 'pt-PT'
          ? `DirectX (${res.arch}) aplicado em ${res.targetDirectories.length} pasta(s) (${res.dllCount} DLLs copiadas sem admin).`
          : `DirectX (${res.arch}) applied to ${res.targetDirectories.length} binary folder(s) (${res.dllCount} DLLs side-loaded without admin).`
      )
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    } finally {
      setDxApplying(false)
    }
  }

  const openAppDetails = (app: CatalogApp) => {
    setSelectedApp(app)
    setArgsDraft(app.customArgs || '')
  }

  const handleSaveArgs = async () => {
    if (!selectedApp) return
    await window.edurip.apps.setCustomArgs(selectedApp.id, argsDraft)
    setSelectedApp(null)
    onNotify(t(language, 'savedToast'))
  }

  const handleAddCustomApp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!customExe.trim()) return
    try {
      await window.edurip.apps.addCustom(customName, customExe, customArgs)
      setCustomName('')
      setCustomExe('')
      setCustomArgs('')
      setShowAddCustom(false)
      onNotify(t(language, 'savedToast'))
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    }
  }

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 animate-view-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl">
            {t(language, 'appsTitle')}
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {t(language, 'appsSubtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={sweeping}
            onClick={async () => {
              setSweeping(true)
              try {
                const res = await window.edurip.apps.sweepTraces()
                const total =
                  res.removedRegistryKeys +
                  res.removedRegistryValues +
                  res.removedShortcuts +
                  res.removedDirectories +
                  res.removedFiles
                onNotify(
                  language === 'pt-PT'
                    ? `Limpeza concluída: ${total} rastos/registos/atalhos removidos (Arranque e Aplicações Instaladas ocultos).`
                    : `Zero-trace sweep complete: ${total} registry/startup/shortcut traces scrubbed.`
                )
              } catch (err) {
                onNotify(err instanceof Error ? err.message : String(err), 'error')
              } finally {
                setSweeping(false)
              }
            }}
            className="hub-btn-secondary px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck size={13} style={{ color: 'var(--signal-ready)' }} />
            <span>
              {language === 'pt-PT'
                ? 'Limpar Rastos & Registo'
                : 'Clean Traces & Registry'}
            </span>
          </button>

          <button
            type="button"
            disabled={refreshing}
            onClick={async () => {
              setRefreshing(true)
              await onRefreshAll()
              setRefreshing(false)
              onNotify(t(language, 'checkedUpdatesToast'))
            }}
            className="hub-btn-secondary px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            <span>{t(language, 'refreshCatalog')}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddCustom(true)}
            className="hub-btn-secondary px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} />
            <span>{t(language, 'addCustomApp')}</span>
          </button>
        </div>
      </div>

      <div className="hub-recessed rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs border border-[var(--border-subtle)]">
        <div className="flex items-center gap-2 text-[var(--text-secondary)]">
          <ShieldCheck size={14} className="shrink-0" style={{ color: 'var(--signal-ready)' }} />
          <span>
            {language === 'pt-PT'
              ? 'Proteção Zero-Rastos ativa: aplicações ocultas da lista de Aplicações Instaladas do Windows, bloqueadas do Arranque (Startup) e com limpeza total de registo/cache ao desinstalar.'
              : 'Zero-Trace Sandbox Active: apps are hidden from Windows Installed Apps, blocked from Windows Startup, and scrubbed from registry/caches on uninstall.'}
          </span>
        </div>
        <span
          className="font-mono-tech text-[10px] px-2 py-0.5 rounded bg-emerald-500/12 border border-emerald-500/30"
          style={{ color: 'var(--signal-ready)' }}
        >
          NO STARTUP • NO UNINSTALL LIST • CLEAN REGISTRY
        </span>
      </div>

      {/* No-Admin DirectX End-User Runtime Panel */}
      <section className="hub-card rounded-2xl p-4 space-y-3 border border-[var(--border-subtle)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor: '#10b98118',
                borderColor: '#10b9813d',
                color: 'var(--signal-ready)',
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.1)'
              }}
            >
              <Cpu size={19} strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display font-bold text-base">
                  {language === 'pt-PT'
                    ? 'DirectX Runtime (Sem Administrador)'
                    : 'DirectX End-User Runtime (No-Admin Portable)'}
                </h2>
                <span
                  className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/12 border border-emerald-500/30"
                  style={{ color: 'var(--signal-ready)' }}
                >
                  ZERO-UAC • x64 + x86 CABs
                </span>
                {dxStatus?.installed && (
                  <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                    AUTO PE-MATCHED PATH
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed mt-1">
                {language === 'pt-PT'
                  ? 'Extrai todas as DLLs oficiais Microsoft DirectX 9/10/11, XInput, XAudio2 e D3DCompiler (June 2010) sem executar o DXSETUP.exe. Injetado automaticamente por arquitetura (x64/x86) ao iniciar jogos ou aplicável a qualquer pasta de jogo.'
                  : 'Unpacks all official Microsoft DirectX 9/10/11, XInput, XAudio2 & D3DCompiler DLLs (June 2010) directly from CABs without running DXSETUP.exe. Auto-injected via PE-matched PATH on launch or side-loaded into any Epic/Steam/portable game folder.'}
              </p>
              <div className="font-mono-tech text-[11px] mt-1.5 flex items-center gap-2 flex-wrap">
                {dxStatus?.installed ? (
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: 'var(--signal-ready)' }}
                    />
                    {t(language, 'statusInstalled')} • {dxStatus.version} • {dxStatus.x64Count} x64 +{' '}
                    {dxStatus.x86Count} x86 DLLs
                  </span>
                ) : (
                  <span className="text-[var(--text-muted)]">
                    {t(language, 'statusNotInstalled')} • {dxStatus?.version || 'June 2010 (9.29.1974)'} • ~96 MB
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {!dxStatus?.installed ? (
              <button
                type="button"
                disabled={Boolean(activeDxDl)}
                onClick={() =>
                  void window.edurip.directx
                    .install()
                    .catch((err) =>
                      onNotify(err instanceof Error ? err.message : String(err), 'error')
                    )
                }
                className="hub-btn-primary px-3.5 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download size={13} />
                <span>
                  {language === 'pt-PT'
                    ? 'Instalar DirectX (Sem Admin)'
                    : 'Install DirectX (No Admin)'}
                </span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={dxApplying}
                  onClick={() => void handleApplyDirectXFolder()}
                  className="hub-btn-primary px-3 py-1.5 rounded-md text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <FolderPlus size={13} />
                  <span>
                    {language === 'pt-PT'
                      ? 'Aplicar a Pasta de Jogo...'
                      : 'Apply to Game Folder...'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void window.edurip.dialogs
                      .openPath(dxStatus.installDir)
                      .catch((err) =>
                        onNotify(err instanceof Error ? err.message : String(err), 'error')
                      )
                  }
                  title={t(language, 'btnOpenFolder')}
                  className="hub-btn-secondary p-1.5 rounded-md cursor-pointer"
                >
                  <FolderOpen size={13} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void window.edurip.directx
                      .uninstall()
                      .then(() =>
                        onNotify(
                          language === 'pt-PT'
                            ? 'DirectX portátil removido sem deixar rastos.'
                            : 'Portable DirectX runtime removed cleanly.'
                        )
                      )
                      .catch((err) =>
                        onNotify(err instanceof Error ? err.message : String(err), 'error')
                      )
                  }
                  title={t(language, 'btnUninstall')}
                  className="hub-btn-secondary p-1.5 rounded-md hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 size={13} />
                </button>
              </>
            )}
          </div>
        </div>

        {activeDxDl && (
          <div>
            <div className="flex justify-between font-mono-tech text-[10px] text-[var(--text-secondary)] mb-1">
              <span>
                {activeDxDl.status === 'extracting'
                  ? language === 'pt-PT'
                    ? 'A extrair CABs DirectX (x64 + x86)'
                    : 'Extracting Microsoft DirectX CABs (x64 + x86)'
                  : t(language, 'statusDownloading')}
              </span>
              <span>
                {activeDxDl.status === 'extracting'
                  ? `${activeDxDl.extractionPercent}%`
                  : `${activeDxDl.progressPercent}%`}
              </span>
            </div>
            <div className="h-1.5 rounded-sm bg-black/40 overflow-hidden">
              <div
                className="h-full transition-all"
                style={{
                  width: `${
                    activeDxDl.status === 'extracting'
                      ? activeDxDl.extractionPercent
                      : activeDxDl.progressPercent
                  }%`,
                  backgroundColor: 'var(--signal-transfer)'
                }}
              />
            </div>
          </div>
        )}

        {failedDxDl?.error && (
          <div className="p-2.5 rounded-md bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-200 flex items-start gap-2">
            <AlertTriangle size={13} className="text-rose-400 shrink-0 mt-0.5" />
            <span className="leading-snug">{failedDxDl.error}</span>
          </div>
        )}

        {dxStatus?.installed && dxStatus.appliedFolders.length > 0 && (
          <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-1.5">
            <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              {language === 'pt-PT'
                ? 'Pastas de Jogos com DirectX Side-Loaded'
                : 'Game Folders with Side-Loaded DirectX DLLs'}
            </div>
            <div className="space-y-1">
              {dxStatus.appliedFolders.map((folder) => (
                <div
                  key={folder.folderPath}
                  className="hub-recessed rounded-lg px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="font-mono-tech px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-emerald-300 border border-[var(--border-subtle)] uppercase text-[10px]">
                      {folder.arch}
                    </span>
                    <span className="font-mono-tech truncate text-[var(--text-secondary)]">
                      {folder.folderPath}
                    </span>
                    <span className="font-mono-tech text-[10px] text-[var(--text-muted)] shrink-0">
                      ({folder.dllCount} DLLs)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void window.edurip.directx
                        .removeFromFolder(folder.folderPath)
                        .then((removed) =>
                          onNotify(
                            language === 'pt-PT'
                              ? `${removed} DLLs DirectX removidas da pasta.`
                              : `Removed ${removed} side-loaded DirectX DLLs from folder.`
                          )
                        )
                        .catch((err) =>
                          onNotify(err instanceof Error ? err.message : String(err), 'error')
                        )
                    }
                    className="hub-btn-secondary px-2 py-0.5 rounded text-[10px] hover:text-rose-400 cursor-pointer shrink-0"
                  >
                    {language === 'pt-PT' ? 'Remover' : 'Remove'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {apps.map((app) => {
          const activeDl = downloads.find(
            (d) =>
              d.targetId === app.id &&
              (d.status === 'downloading' ||
                d.status === 'queued' ||
                d.status === 'verifying' ||
                d.status === 'extracting' ||
                d.status === 'installing')
          )
          const latestAppDl = downloads.find((d) => d.targetId === app.id)
          const latestFailedDl =
            !activeDl && !app.installed && latestAppDl?.status === 'failed' && latestAppDl.error
              ? latestAppDl
              : undefined
          const hasUpdate =
            app.installed &&
            !app.isCustom &&
            app.latestVersion &&
            app.installedVersion &&
            app.latestVersion !== 'latest' &&
            app.latestVersion !== app.installedVersion

          const methodLabel =
            (app.installMethod || app.preferredMethod) === 'portable'
              ? t(language, 'methodPortable')
              : t(language, 'methodPerUser')

          return (
            <article
              key={app.id}
              className="hub-card rounded-2xl p-4 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <ItemBadgeIcon
                      iconKey={app.iconKey}
                      accentColor={app.accentColor}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-display font-bold text-base truncate">
                          {app.name}
                        </h3>
                        <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                          {methodLabel}
                        </span>
                      </div>
                      <div className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                        {app.publisher} • {app.category}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openAppDetails(app)}
                    title={t(language, 'btnInfoAndArgs')}
                    className="hub-btn-secondary p-1.5 rounded-md cursor-pointer shrink-0"
                  >
                    <Settings2 size={14} />
                  </button>
                </div>

                <p className="text-xs text-[var(--text-secondary)] leading-relaxed mt-3">
                  {app.description[language]}
                </p>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
                <div className="flex items-center justify-between font-mono-tech text-[11px]">
                  {app.executableMissing ? (
                    <span className="inline-flex items-center gap-1.5 text-rose-400">
                      <AlertTriangle size={12} />
                      {t(language, 'statusMissingExe')}
                    </span>
                  ) : hasUpdate ? (
                    <span className="text-amber-400">
                      {t(language, 'statusUpdateAvailable')} ({app.installedVersion} →{' '}
                      {app.latestVersion})
                    </span>
                  ) : app.installed ? (
                    <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: 'var(--signal-ready)' }}
                      />
                      {t(language, 'statusInstalled')} • v{app.installedVersion}
                    </span>
                  ) : (
                    <span className="text-[var(--text-muted)]">
                      {t(language, 'statusNotInstalled')}
                      {app.latestVersion && app.latestVersion !== 'latest'
                        ? ` • v${app.latestVersion}`
                        : ''}
                    </span>
                  )}

                  {app.lastOpenedAt && (
                    <span className="text-[var(--text-muted)]">
                      {formatRelativeTime(app.lastOpenedAt, language)}
                    </span>
                  )}
                </div>

                {activeDl && (
                  <div>
                    <div className="flex justify-between font-mono-tech text-[10px] text-[var(--text-secondary)] mb-1">
                      <span>
                        {activeDl.status === 'extracting'
                          ? t(language, 'statusExtracting')
                          : activeDl.status === 'installing'
                            ? t(language, 'statusInstalling')
                            : t(language, 'statusDownloading')}
                      </span>
                      <span>
                        {activeDl.status === 'extracting'
                          ? `${activeDl.extractionPercent}%`
                          : `${activeDl.progressPercent}%`}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-sm bg-black/40 overflow-hidden">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${
                            activeDl.status === 'extracting'
                              ? activeDl.extractionPercent
                              : activeDl.progressPercent
                          }%`,
                          backgroundColor: 'var(--signal-transfer)'
                        }}
                      />
                    </div>
                  </div>
                )}

                {latestFailedDl?.error && (
                  <div className="p-2.5 rounded-md bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-200 flex items-start gap-2">
                    <AlertTriangle size={13} className="text-rose-400 shrink-0 mt-0.5" />
                    <span className="leading-snug">{latestFailedDl.error}</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {!app.installed || app.executableMissing ? (
                      <button
                        type="button"
                        disabled={Boolean(activeDl)}
                        onClick={() =>
                          void window.edurip.apps
                            .install(app.id, app.preferredMethod)
                            .catch((err) =>
                              onNotify(
                                err instanceof Error ? err.message : String(err),
                                'error'
                              )
                            )
                        }
                        className="hub-btn-primary px-3.5 py-1.5 rounded-md text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Download size={13} />
                        <span>{t(language, 'btnInstall')}</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void window.edurip.apps
                              .launch(app.id)
                              .catch((err) =>
                                onNotify(
                                  err instanceof Error ? err.message : String(err),
                                  'error'
                                )
                              )
                          }
                          className="hub-btn-primary px-3.5 py-1.5 rounded-md text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Play size={12} fill="currentColor" />
                          <span>{t(language, 'btnLaunch')}</span>
                        </button>

                        {hasUpdate && (
                          <button
                            type="button"
                            disabled={Boolean(activeDl)}
                            onClick={() =>
                              void window.edurip.apps
                                .install(app.id, app.preferredMethod)
                                .catch((err) =>
                                  onNotify(
                                    err instanceof Error ? err.message : String(err),
                                    'error'
                                  )
                                )
                            }
                            className="hub-btn-secondary px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer"
                          >
                            {t(language, 'btnUpdate')}
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {app.installed && app.installDir && (
                      <button
                        type="button"
                        onClick={() =>
                          void window.edurip.dialogs
                            .openPath(app.installDir!)
                            .catch((err) =>
                              onNotify(
                                err instanceof Error ? err.message : String(err),
                                'error'
                              )
                            )
                        }
                        title={t(language, 'btnOpenFolder')}
                        className="hub-btn-secondary p-1.5 rounded-md cursor-pointer"
                      >
                        <FolderOpen size={13} />
                      </button>
                    )}

                    {app.installed && (
                      <button
                        type="button"
                        onClick={() =>
                          void window.edurip.apps
                            .uninstall(app.id)
                            .catch((err) =>
                              onNotify(
                                err instanceof Error ? err.message : String(err),
                                'error'
                              )
                            )
                        }
                        title={t(language, 'btnUninstall')}
                        className="hub-btn-secondary p-1.5 rounded-md hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </article>
          )
        })}
      </div>

      {/* Application Launch Options Modal */}
      {selectedApp && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="hub-surface w-full max-w-lg rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base">
                  {selectedApp.name}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {t(language, 'appInfoTitle')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            <div className="hub-recessed rounded-lg p-3.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">
                  {t(language, 'appPublisher')}
                </span>
                <span className="font-medium">{selectedApp.publisher}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">
                  {t(language, 'appLicense')}
                </span>
                <span className="font-mono-tech">{selectedApp.license}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">
                  {t(language, 'appInstallMethod')}
                </span>
                <span className="font-mono-tech">
                  {(selectedApp.installMethod || selectedApp.preferredMethod) ===
                  'portable'
                    ? t(language, 'methodPortable')
                    : t(language, 'methodPerUser')}
                </span>
              </div>
              {selectedApp.installDir && (
                <div>
                  <div className="text-[var(--text-muted)]">
                    {t(language, 'appInstallDir')}
                  </div>
                  <div className="font-mono-tech text-[11px] break-all mt-0.5">
                    {selectedApp.installDir}
                  </div>
                </div>
              )}
              {selectedApp.executablePath && (
                <div>
                  <div className="text-[var(--text-muted)]">
                    {t(language, 'appExePath')}
                  </div>
                  <div className="font-mono-tech text-[11px] break-all mt-0.5">
                    {selectedApp.executablePath}
                  </div>
                </div>
              )}
              {selectedApp.website && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      void window.edurip.dialogs.openExternal(selectedApp.website)
                    }
                    className="text-[var(--accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>{selectedApp.website}</span>
                    <ExternalLink size={11} />
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {t(language, 'appCustomArgsLabel')}
              </label>
              <input
                type="text"
                value={argsDraft}
                onChange={(e) => setArgsDraft(e.target.value)}
                placeholder={t(language, 'appCustomArgsHint')}
                className="w-full px-3 py-2 rounded-lg text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="hub-btn-secondary px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
              >
                {t(language, 'cancelBtn')}
              </button>
              <button
                type="button"
                onClick={() => void handleSaveArgs()}
                className="hub-btn-primary px-4 py-2 rounded-lg text-xs cursor-pointer"
              >
                {t(language, 'saveBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Local App Modal */}
      {showAddCustom && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <form
            onSubmit={handleAddCustomApp}
            className="hub-surface w-full max-w-md rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                {t(language, 'addCustomApp')}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddCustom(false)}
                className="p-1 text-[var(--text-muted)] cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {t(language, 'shortcutName')}
              </label>
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="OBS Studio"
                className="w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {t(language, 'appExePath')}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={customExe}
                  onChange={(e) => setCustomExe(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const picked = await window.edurip.dialogs.pickExecutable()
                    if (picked) {
                      setCustomExe(picked)
                      if (!customName.trim()) {
                        setCustomName(
                          picked.split(/[/\\]/).pop()?.replace(/\.exe$/i, '') || 'App'
                        )
                      }
                    }
                  }}
                  className="hub-btn-secondary px-3 py-2 rounded-lg text-xs font-medium cursor-pointer"
                >
                  {t(language, 'browseBtn')}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {t(language, 'appCustomArgsLabel')}
              </label>
              <input
                type="text"
                value={customArgs}
                onChange={(e) => setCustomArgs(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddCustom(false)}
                className="hub-btn-secondary px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
              >
                {t(language, 'cancelBtn')}
              </button>
              <button
                type="submit"
                className="hub-btn-primary px-4 py-2 rounded-lg text-xs cursor-pointer"
              >
                {t(language, 'saveBtn')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
