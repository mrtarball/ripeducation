import {
  AlertTriangle,
  Archive,
  Boxes,
  Check,
  Download,
  ExternalLink,
  Flame,
  FolderOpen,
  Layers,
  Play,
  Plus,
  RefreshCw,
  Search,
  Server,
  Settings2,
  Sparkles,
  Star,
  Terminal,
  Trash2,
  X
} from 'lucide-react'
import React, { useCallback, useEffect, useState } from 'react'
import { ItemBadgeIcon } from '@renderer/components/BrandIcon'
import { MinecraftAuthSwitchboard } from '@renderer/components/MinecraftAuthSwitchboard'
import {
  MinecraftAssetsTab,
  MinecraftServersTab,
  MinecraftWorldsTab
} from '@renderer/components/MinecraftExtrasPanels'
import { RetroEmulatorBay } from '@renderer/components/RetroEmulatorBay'
import { t } from '@renderer/i18n/translations'
import type {
  AppLanguage,
  CatalogEmulator,
  CatalogGame,
  CurseForgeModpackFile,
  CurseForgeModpackHit,
  CurseForgeSortField,
  DownloadItem,
  JavaRuntimeInfo,
  MinecraftAccount,
  MinecraftInstance,
  MinecraftLogEvent,
  MinecraftServerEntry,
  MinecraftVersionItem,
  ModrinthModpackHit,
  ModrinthModpackVersion,
  ModrinthSortIndex,
  RomEntry
} from '@shared/types'

interface Props {
  language: AppLanguage
  games: CatalogGame[]
  emulators: CatalogEmulator[]
  roms: RomEntry[]
  minecraftInstances: MinecraftInstance[]
  minecraftServers: MinecraftServerEntry[]
  minecraftAccount: MinecraftAccount | null
  javaRuntimes: JavaRuntimeInfo[]
  downloads: DownloadItem[]
  mcLogs: MinecraftLogEvent[]
  onOpenCloudGaming: () => void
  onRefreshAll: () => Promise<void>
  onNotify: (message: string, kind?: 'info' | 'error') => void
}

export const GamesView: React.FC<Props> = ({
  language,
  games,
  emulators,
  roms,
  minecraftInstances,
  minecraftServers,
  minecraftAccount,
  javaRuntimes,
  downloads,
  mcLogs,
  onOpenCloudGaming,
  onRefreshAll,
  onNotify
}) => {
  const [refreshing, setRefreshing] = useState(false)
  const [versions, setVersions] = useState<MinecraftVersionItem[]>([])
  const [showSnapshots, setShowSnapshots] = useState(false)
  const [showConsole, setShowConsole] = useState(false)
  const [launchingId, setLaunchingId] = useState<string | null>(null)

  // Instance Modal
  const [editingInstance, setEditingInstance] = useState<MinecraftInstance | null>(null)
  const [showInstanceModal, setShowInstanceModal] = useState(false)
  const [instName, setInstName] = useState('')
  const [instVersion, setInstVersion] = useState('')
  const [instDir, setInstDir] = useState('')
  const [instRam, setInstRam] = useState(4096)
  const [instJvmArgs, setInstJvmArgs] = useState('')
  const [instJavaPath, setInstJavaPath] = useState('')

  // Custom Portable Game Modal
  const [showCustomGameModal, setShowCustomGameModal] = useState(false)
  const [customTitle, setCustomTitle] = useState('')
  const [customExe, setCustomExe] = useState('')
  const [customArgsInput, setCustomArgsInput] = useState('')

  // Game Launch Options Modal
  const [configGame, setConfigGame] = useState<CatalogGame | null>(null)
  const [gameArgsDraft, setGameArgsDraft] = useState('')

  // Minecraft Studio Bay Sub-Tab
  const [mcTab, setMcTab] = useState<
    'instances' | 'modpacks' | 'curseforge' | 'assets' | 'servers' | 'worlds'
  >('instances')
  const [modrinthQuery, setModrinthQuery] = useState('')
  const [modrinthLoader, setModrinthLoader] = useState<string>('')
  const [modrinthGameVersion, setModrinthGameVersion] = useState<string>('')
  const [modrinthSort, setModrinthSort] = useState<ModrinthSortIndex>('downloads')
  const [modrinthHits, setModrinthHits] = useState<ModrinthModpackHit[]>([])
  const [modrinthTotal, setModrinthTotal] = useState(0)
  const [modrinthLoading, setModrinthLoading] = useState(false)
  const [installingModpackId, setInstallingModpackId] = useState<string | null>(null)

  // Modrinth Versions Modal
  const [versionModalPack, setVersionModalPack] = useState<ModrinthModpackHit | null>(null)
  const [versionModalList, setVersionModalList] = useState<ModrinthModpackVersion[]>([])
  const [versionModalLoading, setVersionModalLoading] = useState(false)

  // CurseForge Modpacks State
  const [cfQuery, setCfQuery] = useState('')
  const [cfLoader, setCfLoader] = useState<string>('')
  const [cfGameVersion, setCfGameVersion] = useState<string>('')
  const [cfSort, setCfSort] = useState<CurseForgeSortField>('downloads')
  const [cfHits, setCfHits] = useState<CurseForgeModpackHit[]>([])
  const [cfTotal, setCfTotal] = useState(0)
  const [cfLoading, setCfLoading] = useState(false)
  const [installingCfId, setInstallingCfId] = useState<number | null>(null)

  // CurseForge Files Modal
  const [cfVersionModalPack, setCfVersionModalPack] = useState<CurseForgeModpackHit | null>(null)
  const [cfVersionModalList, setCfVersionModalList] = useState<CurseForgeModpackFile[]>([])
  const [cfVersionModalLoading, setCfVersionModalLoading] = useState(false)

  const fetchModrinthModpacks = useCallback(async () => {
    setModrinthLoading(true)
    try {
      const res = await window.edurip.minecraft.searchModrinthModpacks({
        query: modrinthQuery.trim() || undefined,
        loader: modrinthLoader || undefined,
        gameVersion: modrinthGameVersion || undefined,
        sort: modrinthSort,
        limit: 18
      })
      setModrinthHits(res.hits)
      setModrinthTotal(res.totalHits)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    } finally {
      setModrinthLoading(false)
    }
  }, [modrinthQuery, modrinthLoader, modrinthGameVersion, modrinthSort, onNotify])

  const fetchCurseForgeModpacks = useCallback(async () => {
    setCfLoading(true)
    try {
      const res = await window.edurip.minecraft.searchCurseForgeModpacks({
        query: cfQuery.trim() || undefined,
        loader: cfLoader || undefined,
        gameVersion: cfGameVersion || undefined,
        sort: cfSort,
        limit: 18
      })
      setCfHits(res.hits)
      setCfTotal(res.totalHits)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    } finally {
      setCfLoading(false)
    }
  }, [cfQuery, cfLoader, cfGameVersion, cfSort, onNotify])

  useEffect(() => {
    void window.edurip.discordRpc.setNavigation('games', mcTab).catch(() => {})
  }, [mcTab])

  useEffect(() => {
    if (mcTab !== 'modpacks') return
    const timer = setTimeout(() => {
      void fetchModrinthModpacks()
    }, 220)
    return () => clearTimeout(timer)
  }, [mcTab, fetchModrinthModpacks])

  useEffect(() => {
    if (mcTab !== 'curseforge') return
    const timer = setTimeout(() => {
      void fetchCurseForgeModpacks()
    }, 220)
    return () => clearTimeout(timer)
  }, [mcTab, fetchCurseForgeModpacks])

  const handleInstallCurseForgePack = async (
    pack: CurseForgeModpackHit,
    fileId?: number
  ) => {
    setInstallingCfId(pack.projectId)
    setShowConsole(true)
    try {
      await window.edurip.minecraft.installCurseForgeModpack({
        projectId: pack.projectId,
        fileId,
        title: pack.title,
        iconUrl: pack.iconUrl || undefined
      })
      setCfVersionModalPack(null)
      onNotify(`${t(language, 'curseforgeInstalledToast')}: ${pack.title}`)
      setMcTab('instances')
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    } finally {
      setInstallingCfId(null)
    }
  }

  const handleOpenCurseForgeFiles = async (pack: CurseForgeModpackHit) => {
    setCfVersionModalPack(pack)
    setCfVersionModalList([])
    setCfVersionModalLoading(true)
    try {
      const files = await window.edurip.minecraft.getCurseForgeFiles(
        pack.projectId,
        cfGameVersion || undefined,
        cfLoader || undefined
      )
      setCfVersionModalList(files)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    } finally {
      setCfVersionModalLoading(false)
    }
  }

  const handleInstallModpack = async (
    pack: ModrinthModpackHit,
    versionId?: string
  ) => {
    setInstallingModpackId(pack.projectId)
    setShowConsole(true)
    try {
      await window.edurip.minecraft.installModrinthModpack({
        projectId: pack.projectId,
        versionId,
        title: pack.title,
        iconUrl: pack.iconUrl || undefined
      })
      setVersionModalPack(null)
      onNotify(`${t(language, 'modrinthInstalledToast')}: ${pack.title}`)
      setMcTab('instances')
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    } finally {
      setInstallingModpackId(null)
    }
  }

  const handleOpenModpackVersions = async (pack: ModrinthModpackHit) => {
    setVersionModalPack(pack)
    setVersionModalList([])
    setVersionModalLoading(true)
    try {
      const vers = await window.edurip.minecraft.getModrinthVersions(
        pack.projectId,
        modrinthGameVersion || undefined,
        modrinthLoader || undefined
      )
      setVersionModalList(vers)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    } finally {
      setVersionModalLoading(false)
    }
  }

  const formatDownloadCount = (count: number): string => {
    if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`
    if (count >= 1_000) return `${(count / 1_000).toFixed(0)}K`
    return String(count)
  }

  useEffect(() => {
    void window.edurip.minecraft
      .getVersions(false)
      .then((res) => {
        setVersions(res.versions)
        if (!instVersion && res.latestRelease) {
          setInstVersion(res.latestRelease)
        }
      })
      .catch(() => {
        // Offline safe ignore
      })
  }, [])

  const filteredVersions = versions.filter((v) =>
    showSnapshots ? v.type === 'release' || v.type === 'snapshot' : v.type === 'release'
  )

  const canFullPlay = Boolean(
    minecraftAccount &&
      (minecraftAccount.mode === 'offline' || minecraftAccount.ownsMinecraft)
  )

  const openNewInstanceModal = () => {
    setEditingInstance(null)
    setInstName('Survival World')
    const defaultVer = filteredVersions[0]?.id || '1.21.4'
    setInstVersion(defaultVer)
    setInstDir('')
    setInstRam(4096)
    setInstJvmArgs('-XX:+UseG1GC -XX:MaxGCPauseMillis=50')
    setInstJavaPath('')
    setShowInstanceModal(true)
  }

  const openEditInstanceModal = (inst: MinecraftInstance) => {
    setEditingInstance(inst)
    setInstName(inst.name)
    setInstVersion(inst.version)
    setInstDir(inst.gameDir)
    setInstRam(inst.ramMb)
    setInstJvmArgs(inst.jvmArgs)
    setInstJavaPath(inst.javaPath)
    setShowInstanceModal(true)
  }

  const handleSaveInstance = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (editingInstance) {
        await window.edurip.minecraft.updateInstance(editingInstance.id, {
          name: instName,
          version: instVersion,
          gameDir: instDir,
          ramMb: instRam,
          jvmArgs: instJvmArgs,
          javaPath: instJavaPath
        })
      } else {
        const verObj = versions.find((v) => v.id === instVersion)
        await window.edurip.minecraft.createInstance({
          name: instName,
          version: instVersion,
          versionType: verObj?.type === 'snapshot' ? 'snapshot' : 'release',
          gameDir: instDir || undefined,
          ramMb: instRam,
          jvmArgs: instJvmArgs,
          javaPath: instJavaPath
        })
      }
      setShowInstanceModal(false)
      onNotify(t(language, 'savedToast'))
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    }
  }

  const handleLaunchMinecraft = async (
    instance: MinecraftInstance,
    allowDemo: boolean,
    serverAddress?: string
  ) => {
    setLaunchingId(instance.id)
    setShowConsole(true)
    try {
      await window.edurip.minecraft.launch(instance.id, allowDemo, serverAddress)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      onNotify(msg.replace(/^AUTH_REQUIRED:\s*/, ''), 'error')
    } finally {
      setLaunchingId(null)
    }
  }

  const handleAddCustomGame = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!customExe.trim()) return
    try {
      await window.edurip.games.addCustom(customTitle, customExe, customArgsInput)
      setCustomTitle('')
      setCustomExe('')
      setCustomArgsInput('')
      setShowCustomGameModal(false)
      onNotify(t(language, 'savedToast'))
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    }
  }

  const isDownloadingTarget = (targetId: string) =>
    downloads.some(
      (d) =>
        d.targetId === targetId &&
        (d.status === 'downloading' ||
          d.status === 'queued' ||
          d.status === 'verifying' ||
          d.status === 'extracting' ||
          d.status === 'installing')
    )

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 animate-view-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl">
            {t(language, 'gamesTitle')}
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {t(language, 'gamesSubtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2">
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
            onClick={() => setShowCustomGameModal(true)}
            className="hub-btn-secondary px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} />
            <span>{t(language, 'addPortableGame')}</span>
          </button>
        </div>
      </div>

      {/* ==================== MINECRAFT JAVA EDITION STUDIO BAY ==================== */}
      <section className="hub-surface rounded-2xl p-5 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center pb-5 border-b border-[var(--border-subtle)]">
          <div className="lg:col-span-7 flex items-start gap-3.5">
            <ItemBadgeIcon iconKey="minecraft" accentColor="#34d399" size="lg" />
            <div>
              <h2 className="font-display font-bold text-lg">
                {t(language, 'mcBannerTitle')}
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed max-w-xl">
                {t(language, 'mcBannerDesc')}
              </p>
            </div>
          </div>

          <div className="lg:col-span-5">
            <MinecraftAuthSwitchboard
              language={language}
              account={minecraftAccount}
              onNotify={onNotify}
            />
          </div>
        </div>

        {/* Studio Bay Sub-Navigation: Instances | Modrinth Modpacks */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="hub-recessed p-1 rounded-lg inline-flex items-center gap-1 border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setMcTab('instances')}
              className={`px-3 py-1.5 rounded-md text-xs font-display font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                mcTab === 'instances'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm border border-[var(--border-subtle)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Layers size={13} className="text-emerald-400" />
              <span>{t(language, 'mcTabInstances')}</span>
              <span className="font-mono-tech text-[10px] px-1.5 py-0.2 rounded bg-black/30 text-[var(--text-muted)]">
                {minecraftInstances.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMcTab('modpacks')}
              className={`px-3 py-1.5 rounded-md text-xs font-display font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                mcTab === 'modpacks'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm border border-[var(--border-subtle)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Boxes size={13} style={{ color: '#1bd96a' }} />
              <span>{t(language, 'mcTabModpacks')}</span>
              <span
                className="font-mono-tech text-[9px] px-1.5 py-0.2 rounded uppercase tracking-wider"
                style={{
                  backgroundColor: 'rgba(27, 217, 106, 0.14)',
                  color: '#1bd96a'
                }}
              >
                API v2
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMcTab('curseforge')}
              className={`px-3 py-1.5 rounded-md text-xs font-display font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                mcTab === 'curseforge'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm border border-[var(--border-subtle)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Flame size={13} style={{ color: '#f16436' }} />
              <span>{t(language, 'mcTabCurseForge')}</span>
              <span
                className="font-mono-tech text-[9px] px-1.5 py-0.2 rounded uppercase tracking-wider"
                style={{
                  backgroundColor: 'rgba(241, 100, 54, 0.15)',
                  color: '#f16436'
                }}
              >
                CF v1
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMcTab('assets')}
              className={`px-3 py-1.5 rounded-md text-xs font-display font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                mcTab === 'assets'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm border border-[var(--border-subtle)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Sparkles size={13} style={{ color: '#a855f7' }} />
              <span>{language === 'pt-PT' ? 'Shaders & Packs' : 'Shaders & Packs'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMcTab('servers')}
              className={`px-3 py-1.5 rounded-md text-xs font-display font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                mcTab === 'servers'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm border border-[var(--border-subtle)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Server size={13} style={{ color: '#38bdf8' }} />
              <span>{language === 'pt-PT' ? 'Servidores' : 'Servers'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMcTab('worlds')}
              className={`px-3 py-1.5 rounded-md text-xs font-display font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                mcTab === 'worlds'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm border border-[var(--border-subtle)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Archive size={13} style={{ color: '#f59e0b' }} />
              <span>{language === 'pt-PT' ? 'Mundos & Backups' : 'Worlds & Backups'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowConsole(!showConsole)}
              className="hub-btn-secondary px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Terminal size={13} />
              <span>{t(language, 'mcConsole')}</span>
            </button>
            <button
              type="button"
              onClick={openNewInstanceModal}
              className="hub-btn-secondary px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={13} />
              <span>{t(language, 'mcCreateInstance')}</span>
            </button>
          </div>
        </div>

        {mcTab === 'instances' ? (
          /* Instances List */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {minecraftInstances.map((inst) => {
              const busy = launchingId === inst.id || isDownloadingTarget(inst.id)
              return (
                <div
                  key={inst.id}
                  className="hub-recessed rounded-lg p-4 flex flex-col justify-between gap-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-3 min-w-0">
                      {inst.modpack?.iconUrl && (
                        <img
                          src={inst.modpack.iconUrl}
                          alt={inst.name}
                          className="w-9 h-9 rounded-md object-cover shrink-0 border border-[var(--border-subtle)] bg-black/40"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-display font-bold text-sm truncate">
                            {inst.name}
                          </span>
                          <span className="font-mono-tech text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                            {inst.version}
                          </span>
                          {inst.loader && inst.loader !== 'vanilla' && (
                            <span
                              className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded uppercase font-semibold border"
                              style={{
                                backgroundColor: 'rgba(27, 217, 106, 0.12)',
                                borderColor: 'rgba(27, 217, 106, 0.32)',
                                color: '#1bd96a'
                              }}
                            >
                              {inst.loader}
                              {inst.loaderVersion ? ` ${inst.loaderVersion}` : ''}
                            </span>
                          )}
                          {inst.modpack && (
                            <span
                              className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded border"
                              style={
                                inst.modpack.source === 'curseforge'
                                  ? {
                                      backgroundColor: 'rgba(241, 100, 54, 0.12)',
                                      borderColor: 'rgba(241, 100, 54, 0.3)',
                                      color: '#f88660'
                                    }
                                  : {
                                      backgroundColor: 'rgba(16, 185, 129, 0.1)',
                                      borderColor: 'rgba(16, 185, 129, 0.25)',
                                      color: '#6ee7b7'
                                    }
                              }
                            >
                              {inst.modpack.source === 'curseforge' ? 'CF' : 'MR'} •{' '}
                              {inst.modpack.versionNumber}
                            </span>
                          )}
                        </div>
                        <div className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate mt-1">
                          {inst.ramMb} MB RAM • {inst.gameDir}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void window.edurip.minecraft.updateInstance(inst.id, {
                          favorite: !inst.favorite
                        })
                      }
                      className={`p-1 rounded cursor-pointer ${
                        inst.favorite ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      <Star size={14} fill={inst.favorite ? 'currentColor' : 'none'} />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[var(--border-subtle)]">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleLaunchMinecraft(inst, !canFullPlay)}
                        className="hub-btn-primary px-4 py-1.5 rounded-md text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Play size={12} fill="currentColor" />
                        <span>
                          {busy
                            ? '...'
                            : canFullPlay
                              ? t(language, 'mcPlay')
                              : t(language, 'mcPlayDemo')}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditInstanceModal(inst)}
                        className="hub-btn-secondary px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                      >
                        <Settings2 size={13} />
                        <span>{t(language, 'mcConfigure')}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void window.edurip.dialogs.openPath(inst.gameDir)}
                        title={t(language, 'btnOpenFolder')}
                        className="hub-btn-secondary p-1.5 rounded-md cursor-pointer"
                      >
                        <FolderOpen size={13} />
                      </button>
                      {minecraftInstances.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            void window.edurip.minecraft.deleteInstance(inst.id, false)
                          }
                          title={t(language, 'mcDeleteInstance')}
                          className="hub-btn-secondary p-1.5 rounded-md hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : mcTab === 'modpacks' ? (
          /* ==================== MODRINTH MODPACK BROWSER & INSTALLER ==================== */
          <div className="space-y-4">
            {/* Search & Filters Bar */}
            <div className="hub-recessed rounded-lg p-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center border border-[var(--border-subtle)]">
              <div className="md:col-span-5 relative">
                <Search
                  size={13}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                />
                <input
                  type="text"
                  value={modrinthQuery}
                  onChange={(e) => setModrinthQuery(e.target.value)}
                  placeholder={t(language, 'modrinthSearchPlaceholder')}
                  className="w-full pl-8 pr-7 py-1.5 rounded-md text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                />
                {modrinthQuery && (
                  <button
                    type="button"
                    onClick={() => setModrinthQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              <div className="md:col-span-2">
                <select
                  value={modrinthLoader}
                  onChange={(e) => setModrinthLoader(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-md text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                >
                  <option value="">{t(language, 'modrinthAllLoaders')}</option>
                  <option value="fabric">Fabric</option>
                  <option value="quilt">Quilt</option>
                  <option value="neoforge">NeoForge</option>
                  <option value="forge">Forge</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  value={modrinthGameVersion}
                  onChange={(e) => setModrinthGameVersion(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-md text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                >
                  <option value="">{t(language, 'modrinthAllVersions')}</option>
                  {[
                    '1.21.4',
                    '1.21.1',
                    '1.20.4',
                    '1.20.1',
                    '1.19.4',
                    '1.19.2',
                    '1.18.2',
                    '1.16.5',
                    '1.12.2'
                  ].map((ver) => (
                    <option key={ver} value={ver}>
                      MC {ver}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3 flex items-center gap-2">
                <select
                  value={modrinthSort}
                  onChange={(e) => setModrinthSort(e.target.value as ModrinthSortIndex)}
                  className="flex-1 px-2.5 py-1.5 rounded-md text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                >
                  <option value="downloads">{t(language, 'modrinthSortDownloads')}</option>
                  <option value="relevance">{t(language, 'modrinthSortRelevance')}</option>
                  <option value="updated">{t(language, 'modrinthSortUpdated')}</option>
                  <option value="newest">{t(language, 'modrinthSortNewest')}</option>
                </select>
                <button
                  type="button"
                  onClick={() => void fetchModrinthModpacks()}
                  disabled={modrinthLoading}
                  className="hub-btn-secondary p-1.5 rounded-md cursor-pointer"
                  title="Refresh Modrinth"
                >
                  <RefreshCw size={13} className={modrinthLoading ? 'animate-spin' : ''} />
                </button>
              </div>
            </div>

            {/* Modpacks Grid */}
            {modrinthLoading && modrinthHits.length === 0 ? (
              <div className="hub-recessed rounded-lg p-8 text-center text-xs text-[var(--text-muted)] font-mono-tech">
                Querying api.modrinth.com/v2/search...
              </div>
            ) : modrinthHits.length === 0 ? (
              <div className="hub-recessed rounded-lg p-8 text-center text-xs text-[var(--text-muted)]">
                {t(language, 'modrinthNoResults')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto pr-1">
                {modrinthHits.map((hit) => {
                  const targetKey = `modrinth-${hit.projectId}`
                  const activePackDl = downloads.find(
                    (d) =>
                      d.targetId === targetKey &&
                      (d.status === 'downloading' ||
                        d.status === 'queued' ||
                        d.status === 'extracting' ||
                        d.status === 'installing')
                  )
                  const isInstallingThis =
                    installingModpackId === hit.projectId || Boolean(activePackDl)
                  const installedInstance = minecraftInstances.find(
                    (i) => i.modpack?.projectId === hit.projectId
                  )

                  return (
                    <div
                      key={hit.projectId}
                      className="hub-recessed rounded-lg p-3.5 flex flex-col justify-between gap-3 border border-[var(--border-subtle)] hover:border-emerald-500/40 transition-colors"
                    >
                      <div>
                        <div className="flex items-start gap-3">
                          {hit.iconUrl ? (
                            <img
                              src={hit.iconUrl}
                              alt={hit.title}
                              className="w-11 h-11 rounded-lg object-cover shrink-0 bg-black/40 border border-[var(--border-subtle)]"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-lg shrink-0 bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-display font-bold text-sm">
                              {hit.title.slice(0, 2).toUpperCase()}
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <h4 className="font-display font-bold text-sm truncate">
                                {hit.title}
                              </h4>
                              <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-black/40 text-emerald-400 shrink-0">
                                ↓ {formatDownloadCount(hit.downloads)}
                              </span>
                            </div>
                            <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                              by {hit.author} • {hit.slug}
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed mt-2.5 line-clamp-2">
                          {hit.description}
                        </p>

                        <div className="flex flex-wrap items-center gap-1 mt-2.5">
                          {hit.categories.slice(0, 4).map((cat) => (
                            <span
                              key={cat}
                              className="font-mono-tech text-[9px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)] uppercase"
                            >
                              {cat}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2 pt-2.5 border-t border-[var(--border-subtle)]">
                        {activePackDl && (
                          <div>
                            <div className="flex justify-between font-mono-tech text-[10px] text-[var(--text-secondary)] mb-1">
                              <span className="truncate">{activePackDl.title}</span>
                              <span>{activePackDl.progressPercent}%</span>
                            </div>
                            <div className="h-1.5 rounded-sm bg-black/40 overflow-hidden">
                              <div
                                className="h-full transition-all"
                                style={{
                                  width: `${activePackDl.progressPercent}%`,
                                  backgroundColor: '#1bd96a'
                                }}
                              />
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isInstallingThis}
                              onClick={() => void handleInstallModpack(hit)}
                              className="hub-btn-primary px-3 py-1.5 rounded-md text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              {installedInstance && !isInstallingThis ? (
                                <Check size={12} />
                              ) : (
                                <Download size={12} />
                              )}
                              <span>
                                {isInstallingThis
                                  ? t(language, 'modrinthInstallingBtn')
                                  : t(language, 'modrinthInstallBtn')}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={isInstallingThis}
                              onClick={() => void handleOpenModpackVersions(hit)}
                              className="hub-btn-secondary px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer disabled:opacity-50"
                            >
                              {t(language, 'modrinthVersionsBtn')}
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              void window.edurip.dialogs.openExternal(
                                `https://modrinth.com/modpack/${hit.slug}`
                              )
                            }
                            title="Modrinth"
                            className="hub-btn-secondary p-1.5 rounded-md cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            <ExternalLink size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="flex items-center justify-between font-mono-tech text-[10px] text-[var(--text-muted)] px-1">
              <span>
                Powered by Official Modrinth API v2 (`https://api.modrinth.com/v2`) • .mrpack
                portable instance installer
              </span>
              <span>{modrinthTotal.toLocaleString()} modpacks indexed</span>
            </div>
          </div>
        ) : mcTab === 'curseforge' ? (
          /* ==================== CURSEFORGE MODPACK BROWSER & INSTALLER ==================== */
          <div className="space-y-4">
            {/* Search & Filters Bar */}
            <div className="hub-recessed rounded-lg p-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center border border-[var(--border-subtle)]">
              <div className="md:col-span-5 relative">
                <Search
                  size={13}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                />
                <input
                  type="text"
                  value={cfQuery}
                  onChange={(e) => setCfQuery(e.target.value)}
                  placeholder={t(language, 'curseforgeSearchPlaceholder')}
                  className="w-full pl-8 pr-7 py-1.5 rounded-md text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                />
                {cfQuery && (
                  <button
                    type="button"
                    onClick={() => setCfQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              <div className="md:col-span-2">
                <select
                  value={cfLoader}
                  onChange={(e) => setCfLoader(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-md text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                >
                  <option value="">{t(language, 'modrinthAllLoaders')}</option>
                  <option value="forge">Forge</option>
                  <option value="neoforge">NeoForge</option>
                  <option value="fabric">Fabric</option>
                  <option value="quilt">Quilt</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  value={cfGameVersion}
                  onChange={(e) => setCfGameVersion(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-md text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                >
                  <option value="">{t(language, 'modrinthAllVersions')}</option>
                  {[
                    '1.21.4',
                    '1.21.1',
                    '1.20.4',
                    '1.20.1',
                    '1.19.2',
                    '1.18.2',
                    '1.16.5',
                    '1.12.2'
                  ].map((ver) => (
                    <option key={ver} value={ver}>
                      MC {ver}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3 flex items-center gap-2">
                <select
                  value={cfSort}
                  onChange={(e) => setCfSort(e.target.value as CurseForgeSortField)}
                  className="flex-1 px-2.5 py-1.5 rounded-md text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                >
                  <option value="downloads">{t(language, 'modrinthSortDownloads')}</option>
                  <option value="popularity">{t(language, 'curseforgeSortPopular')}</option>
                  <option value="featured">{t(language, 'curseforgeSortFeatured')}</option>
                  <option value="updated">{t(language, 'modrinthSortUpdated')}</option>
                  <option value="name">{t(language, 'curseforgeSortName')}</option>
                </select>
                <button
                  type="button"
                  onClick={() => void fetchCurseForgeModpacks()}
                  disabled={cfLoading}
                  className="hub-btn-secondary p-1.5 rounded-md cursor-pointer"
                  title="Refresh CurseForge"
                >
                  <RefreshCw size={13} className={cfLoading ? 'animate-spin' : ''} />
                </button>
              </div>
            </div>

            {/* CurseForge Modpacks Grid */}
            {cfLoading && cfHits.length === 0 ? (
              <div className="hub-recessed rounded-lg p-8 text-center text-xs text-[var(--text-muted)] font-mono-tech">
                Querying CurseForge Modpacks API...
              </div>
            ) : cfHits.length === 0 ? (
              <div className="hub-recessed rounded-lg p-8 text-center text-xs text-[var(--text-muted)]">
                {t(language, 'curseforgeNoResults')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto pr-1">
                {cfHits.map((hit) => {
                  const targetKey = `curseforge-${hit.projectId}`
                  const activePackDl = downloads.find(
                    (d) =>
                      d.targetId === targetKey &&
                      (d.status === 'downloading' ||
                        d.status === 'queued' ||
                        d.status === 'extracting' ||
                        d.status === 'installing')
                  )
                  const isInstallingThis =
                    installingCfId === hit.projectId || Boolean(activePackDl)
                  const installedInstance = minecraftInstances.find(
                    (i) =>
                      i.modpack?.source === 'curseforge' &&
                      i.modpack?.projectId === String(hit.projectId)
                  )

                  return (
                    <div
                      key={hit.projectId}
                      className="hub-recessed rounded-lg p-3.5 flex flex-col justify-between gap-3 border border-[var(--border-subtle)] hover:border-[#f16436]/45 transition-colors"
                    >
                      <div>
                        <div className="flex items-start gap-3">
                          {hit.iconUrl ? (
                            <img
                              src={hit.iconUrl}
                              alt={hit.title}
                              className="w-11 h-11 rounded-lg object-cover shrink-0 bg-black/40 border border-[var(--border-subtle)]"
                            />
                          ) : (
                            <div
                              className="w-11 h-11 rounded-lg shrink-0 flex items-center justify-center font-display font-bold text-sm border"
                              style={{
                                backgroundColor: 'rgba(241, 100, 54, 0.15)',
                                borderColor: 'rgba(241, 100, 54, 0.32)',
                                color: '#f16436'
                              }}
                            >
                              {hit.title.slice(0, 2).toUpperCase()}
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <h4 className="font-display font-bold text-sm truncate">
                                {hit.title}
                              </h4>
                              <span
                                className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-black/40 shrink-0"
                                style={{ color: '#f16436' }}
                              >
                                ↓ {formatDownloadCount(hit.downloads)}
                              </span>
                            </div>
                            <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                              by {hit.author} • {hit.slug}
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed mt-2.5 line-clamp-2">
                          {hit.description}
                        </p>

                        <div className="flex flex-wrap items-center gap-1 mt-2.5">
                          {hit.loaders.slice(0, 2).map((ldr) => (
                            <span
                              key={ldr}
                              className="font-mono-tech text-[9px] px-1.5 py-0.5 rounded uppercase border"
                              style={{
                                backgroundColor: 'rgba(241, 100, 54, 0.12)',
                                borderColor: 'rgba(241, 100, 54, 0.28)',
                                color: '#f88660'
                              }}
                            >
                              {ldr}
                            </span>
                          ))}
                          {hit.categories.slice(0, 3).map((cat) => (
                            <span
                              key={cat}
                              className="font-mono-tech text-[9px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)] uppercase"
                            >
                              {cat}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2 pt-2.5 border-t border-[var(--border-subtle)]">
                        {activePackDl && (
                          <div>
                            <div className="flex justify-between font-mono-tech text-[10px] text-[var(--text-secondary)] mb-1">
                              <span className="truncate">{activePackDl.title}</span>
                              <span>{activePackDl.progressPercent}%</span>
                            </div>
                            <div className="h-1.5 rounded-sm bg-black/40 overflow-hidden">
                              <div
                                className="h-full transition-all"
                                style={{
                                  width: `${activePackDl.progressPercent}%`,
                                  backgroundColor: '#f16436'
                                }}
                              />
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isInstallingThis}
                              onClick={() => void handleInstallCurseForgePack(hit)}
                              className="hub-btn-primary px-3 py-1.5 rounded-md text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              {installedInstance && !isInstallingThis ? (
                                <Check size={12} />
                              ) : (
                                <Download size={12} />
                              )}
                              <span>
                                {isInstallingThis
                                  ? t(language, 'modrinthInstallingBtn')
                                  : t(language, 'modrinthInstallBtn')}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={isInstallingThis}
                              onClick={() => void handleOpenCurseForgeFiles(hit)}
                              className="hub-btn-secondary px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer disabled:opacity-50"
                            >
                              {t(language, 'modrinthVersionsBtn')}
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              void window.edurip.dialogs.openExternal(hit.websiteUrl)
                            }
                            title="CurseForge"
                            className="hub-btn-secondary p-1.5 rounded-md cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            <ExternalLink size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="flex items-center justify-between font-mono-tech text-[10px] text-[var(--text-muted)] px-1">
              <span>
                Powered by CurseForge API v1 (`manifest.json` + ForgeCDN &amp; Modrinth SHA-1
                fallback) • portable instance installer
              </span>
              <span>{cfTotal.toLocaleString()} modpacks indexed</span>
            </div>
          </div>
        ) : null}

        {mcTab === 'assets' && (
          <MinecraftAssetsTab
            language={language}
            instances={minecraftInstances}
            onNotify={onNotify}
          />
        )}

        {mcTab === 'servers' && (
          <MinecraftServersTab
            language={language}
            instances={minecraftInstances}
            servers={minecraftServers}
            onDirectJoin={(instanceId, serverAddress) => {
              const inst = minecraftInstances.find((i) => i.id === instanceId)
              if (inst) void handleLaunchMinecraft(inst, false, serverAddress)
            }}
            onNotify={onNotify}
          />
        )}

        {mcTab === 'worlds' && (
          <MinecraftWorldsTab
            language={language}
            instances={minecraftInstances}
            onNotify={onNotify}
          />
        )}

        {/* Live JVM Console */}
        {showConsole && (
          <div className="rounded-lg bg-black/75 border border-[var(--border-subtle)] p-3 font-mono-tech text-[11px] max-h-52 overflow-y-auto space-y-1">
            {mcLogs.length === 0 ? (
              <div className="text-[var(--text-muted)]">
                Ready. Launch an instance to inspect Java & asset output.
              </div>
            ) : (
              mcLogs.map((l, idx) => (
                <div
                  key={`${l.timestamp}-${idx}`}
                  className={
                    l.level === 'error'
                      ? 'text-rose-400'
                      : l.level === 'warn'
                        ? 'text-amber-300'
                        : 'text-zinc-300'
                  }
                >
                  <span className="text-zinc-500 mr-2">
                    [{new Date(l.timestamp).toLocaleTimeString()}]
                  </span>
                  {l.line}
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* ==================== PORTABLE OPEN-SOURCE GAME CARTRIDGES ==================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {games.map((game) => {
          const activeDl = downloads.find(
            (d) =>
              d.targetId === game.id &&
              (d.status === 'downloading' ||
                d.status === 'queued' ||
                d.status === 'verifying' ||
                d.status === 'extracting' ||
                d.status === 'installing')
          )
          const hasUpdate =
            game.installed &&
            !game.isCustom &&
            game.latestVersion &&
            game.installedVersion &&
            game.latestVersion !== game.installedVersion

          return (
            <article
              key={game.id}
              className="hub-card rounded-2xl p-4 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <ItemBadgeIcon
                      iconKey={game.iconKey}
                      accentColor={game.accentColor}
                      size="md"
                    />
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-base truncate">
                        {game.title}
                      </h3>
                      <div className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate">
                        {game.developer} • {game.approxSizeLabel}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void window.edurip.games.toggleFavorite(game.id)}
                    className={`p-1 rounded cursor-pointer ${
                      game.favorite ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    <Star size={15} fill={game.favorite ? 'currentColor' : 'none'} />
                  </button>
                </div>

                <p className="text-xs text-[var(--text-secondary)] leading-relaxed mt-3 line-clamp-2">
                  {game.description[language]}
                </p>

                <div className="flex flex-wrap items-center gap-1.5 mt-3">
                  {game.tags.map((tag) => (
                    <span
                      key={tag}
                      className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
                {/* Hardware Status Line */}
                <div className="flex items-center justify-between font-mono-tech text-[11px]">
                  {game.executableMissing ? (
                    <span className="inline-flex items-center gap-1.5 text-rose-400">
                      <AlertTriangle size={12} />
                      {t(language, 'statusMissingExe')}
                    </span>
                  ) : hasUpdate ? (
                    <span className="text-amber-400">
                      {t(language, 'statusUpdateAvailable')} ({game.installedVersion} →{' '}
                      {game.latestVersion})
                    </span>
                  ) : game.installed ? (
                    <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: 'var(--signal-ready)' }}
                      />
                      {t(language, 'statusInstalled')} • v{game.installedVersion}
                    </span>
                  ) : (
                    <span className="text-[var(--text-muted)]">
                      {t(language, 'statusNotInstalled')}
                      {game.latestVersion ? ` • v${game.latestVersion}` : ''}
                    </span>
                  )}
                </div>

                {activeDl && (
                  <div>
                    <div className="flex justify-between font-mono-tech text-[10px] text-[var(--text-secondary)] mb-1">
                      <span>
                        {activeDl.status === 'extracting'
                          ? t(language, 'statusExtracting')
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

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {!game.installed || game.executableMissing ? (
                      <>
                        {!game.isCustom && (
                          <button
                            type="button"
                            disabled={Boolean(activeDl)}
                            onClick={() =>
                              void window.edurip.games
                                .install(game.id)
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
                            <span>{t(language, 'btnDownload')}</span>
                          </button>
                        )}
                        {game.executableMissing && (
                          <button
                            type="button"
                            onClick={async () => {
                              const picked = await window.edurip.dialogs.pickExecutable(
                                game.title
                              )
                              if (picked) {
                                await window.edurip.games.relocate(game.id, picked)
                              }
                            }}
                            className="hub-btn-secondary px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer"
                          >
                            {t(language, 'btnLocateExe')}
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void window.edurip.games
                              .launch(game.id)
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
                            onClick={() => void window.edurip.games.install(game.id)}
                            className="hub-btn-secondary px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer"
                          >
                            {t(language, 'btnUpdate')}
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  {game.installed && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setConfigGame(game)
                          setGameArgsDraft(game.customArgs || '')
                        }}
                        title={t(language, 'btnInfoAndArgs')}
                        className="hub-btn-secondary p-1.5 rounded-md cursor-pointer"
                      >
                        <Settings2 size={13} />
                      </button>
                      {game.installDir && (
                        <button
                          type="button"
                          onClick={() =>
                            void window.edurip.dialogs
                              .openPath(game.installDir!)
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
                      <button
                        type="button"
                        onClick={() => void window.edurip.games.uninstall(game.id)}
                        title={t(language, 'btnUninstall')}
                        className="hub-btn-secondary p-1.5 rounded-md hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          )
        })}
      </div>

      {/* Cloud Gaming & Retro Console Emulators / ROM Vault */}
      <RetroEmulatorBay
        language={language}
        emulators={emulators}
        roms={roms}
        downloads={downloads}
        onOpenCloudGaming={onOpenCloudGaming}
        onNotify={onNotify}
      />

      {/* Minecraft Instance Modal */}
      {showInstanceModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveInstance}
            className="hub-surface w-full max-w-lg rounded-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                {editingInstance
                  ? t(language, 'mcConfigure')
                  : t(language, 'mcCreateInstance')}
              </h3>
              <button
                type="button"
                onClick={() => setShowInstanceModal(false)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {t(language, 'mcInstanceName')}
              </label>
              <input
                type="text"
                required
                value={instName}
                onChange={(e) => setInstName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  {t(language, 'mcVersion')}
                </label>
                <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showSnapshots}
                    onChange={(e) => setShowSnapshots(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>{t(language, 'mcIncludeSnapshots')}</span>
                </label>
              </div>
              <select
                value={instVersion}
                onChange={(e) => setInstVersion(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              >
                {filteredVersions.length === 0 && (
                  <option value={instVersion || '1.21.4'}>
                    {instVersion || '1.21.4'}
                  </option>
                )}
                {filteredVersions.slice(0, 120).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.id} ({v.type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {t(language, 'mcGameDirectory')}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={instDir}
                  onChange={(e) => setInstDir(e.target.value)}
                  placeholder="Default portable folder in %LOCALAPPDATA%\\EDU.RIP\\minecraft\\instances"
                  className="flex-1 px-3 py-2 rounded-lg text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const picked = await window.edurip.dialogs.pickDirectory(
                      instDir || undefined
                    )
                    if (picked) setInstDir(picked)
                  }}
                  className="hub-btn-secondary px-3 py-2 rounded-lg text-xs font-medium cursor-pointer"
                >
                  {t(language, 'browseBtn')}
                </button>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-[var(--text-secondary)] mb-1">
                <span>{t(language, 'mcRamAllocation')}</span>
                <span className="font-mono-tech text-[var(--text-primary)]">
                  {instRam} MB
                </span>
              </div>
              <input
                type="range"
                min={1024}
                max={16384}
                step={512}
                value={instRam}
                onChange={(e) => setInstRam(Number(e.target.value))}
                className="w-full accent-[var(--accent)] cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {t(language, 'mcJavaRuntime')}
              </label>
              <div className="flex gap-2">
                <select
                  value={instJavaPath}
                  onChange={(e) => setInstJavaPath(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                >
                  <option value="">{t(language, 'mcAutoJava')}</option>
                  {javaRuntimes
                    .filter((r) => r.installed)
                    .map((r) => (
                      <option key={r.majorVersion} value={r.javaExecutable}>
                        {r.versionLabel} ({r.javaExecutable})
                      </option>
                    ))}
                  {instJavaPath &&
                    !javaRuntimes.some((r) => r.javaExecutable === instJavaPath) && (
                      <option value={instJavaPath}>{instJavaPath}</option>
                    )}
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    const picked = await window.edurip.dialogs.pickExecutable(
                      'Select java.exe / javaw.exe'
                    )
                    if (picked) setInstJavaPath(picked)
                  }}
                  className="hub-btn-secondary px-3 py-2 rounded-lg text-xs font-medium cursor-pointer"
                >
                  {t(language, 'browseBtn')}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {t(language, 'mcJvmArgs')}
              </label>
              <input
                type="text"
                value={instJvmArgs}
                onChange={(e) => setInstJvmArgs(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowInstanceModal(false)}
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

      {/* Import Custom Portable Game Modal */}
      {showCustomGameModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <form
            onSubmit={handleAddCustomGame}
            className="hub-surface w-full max-w-md rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                {t(language, 'addPortableGame')}
              </h3>
              <button
                type="button"
                onClick={() => setShowCustomGameModal(false)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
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
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Celeste"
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
                      if (!customTitle.trim()) {
                        setCustomTitle(
                          picked.split(/[/\\]/).pop()?.replace(/\.exe$/i, '') || 'Game'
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
                value={customArgsInput}
                onChange={(e) => setCustomArgsInput(e.target.value)}
                placeholder="--windowed"
                className="w-full px-3 py-2 rounded-lg text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCustomGameModal(false)}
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

      {/* Game Launch Options Modal */}
      {configGame && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="hub-surface w-full max-w-md rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">{configGame.title}</h3>
              <button
                type="button"
                onClick={() => setConfigGame(null)}
                className="p-1 text-[var(--text-muted)] cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>
            <div className="hub-recessed rounded-lg p-3 text-xs space-y-1.5">
              <div>
                <span className="text-[var(--text-muted)]">
                  {t(language, 'appInstallDir')}:{' '}
                </span>
                <span className="font-mono-tech break-all">{configGame.installDir}</span>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">
                  {t(language, 'appExePath')}:{' '}
                </span>
                <span className="font-mono-tech break-all">
                  {configGame.executablePath}
                </span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {t(language, 'appCustomArgsLabel')}
              </label>
              <input
                type="text"
                value={gameArgsDraft}
                onChange={(e) => setGameArgsDraft(e.target.value)}
                placeholder="--fullscreen"
                className="w-full px-3 py-2 rounded-lg text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfigGame(null)}
                className="hub-btn-secondary px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
              >
                {t(language, 'cancelBtn')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await window.edurip.games.setCustomArgs(configGame.id, gameArgsDraft)
                  setConfigGame(null)
                  onNotify(t(language, 'savedToast'))
                }}
                className="hub-btn-primary px-4 py-2 rounded-lg text-xs cursor-pointer"
              >
                {t(language, 'saveBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modrinth Version Picker Modal */}
      {versionModalPack && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="hub-surface w-full max-w-xl rounded-xl p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                {versionModalPack.iconUrl && (
                  <img
                    src={versionModalPack.iconUrl}
                    alt={versionModalPack.title}
                    className="w-9 h-9 rounded-lg object-cover shrink-0 border border-[var(--border-subtle)]"
                  />
                )}
                <div className="min-w-0">
                  <h3 className="font-display font-bold text-base truncate">
                    {versionModalPack.title}
                  </h3>
                  <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                    {t(language, 'modrinthPickVersionTitle')}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVersionModalPack(null)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {versionModalLoading ? (
                <div className="hub-recessed rounded-lg p-6 text-center text-xs font-mono-tech text-[var(--text-muted)]">
                  Loading Modrinth versions...
                </div>
              ) : versionModalList.length === 0 ? (
                <div className="hub-recessed rounded-lg p-6 text-center text-xs text-[var(--text-muted)]">
                  {t(language, 'modrinthNoResults')}
                </div>
              ) : (
                versionModalList.slice(0, 35).map((ver) => {
                  const busy = installingModpackId === versionModalPack.projectId
                  return (
                    <div
                      key={ver.id}
                      className="hub-recessed rounded-lg p-3 flex items-center justify-between gap-3 border border-[var(--border-subtle)]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-bold text-xs truncate">
                            {ver.name || ver.versionNumber}
                          </span>
                          <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            {ver.versionNumber}
                          </span>
                          {ver.loaders.map((ldr) => (
                            <span
                              key={ldr}
                              className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded uppercase"
                              style={{
                                backgroundColor: 'rgba(27, 217, 106, 0.14)',
                                color: '#1bd96a'
                              }}
                            >
                              {ldr}
                            </span>
                          ))}
                        </div>
                        <div className="font-mono-tech text-[10px] text-[var(--text-muted)] mt-1">
                          MC {ver.gameVersions.slice(0, 4).join(', ')} •{' '}
                          {ver.fileSize > 0
                            ? `${(ver.fileSize / (1024 * 1024)).toFixed(1)} MB`
                            : '.mrpack'}{' '}
                          • {new Date(ver.datePublished).toLocaleDateString()}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleInstallModpack(versionModalPack, ver.id)}
                        className="hub-btn-primary px-3 py-1.5 rounded-md text-xs font-display font-bold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <Download size={12} />
                        <span>{t(language, 'btnInstall')}</span>
                      </button>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* CurseForge Version Picker Modal */}
      {cfVersionModalPack && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="hub-surface w-full max-w-xl rounded-xl p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                {cfVersionModalPack.iconUrl && (
                  <img
                    src={cfVersionModalPack.iconUrl}
                    alt={cfVersionModalPack.title}
                    className="w-9 h-9 rounded-lg object-cover shrink-0 border border-[var(--border-subtle)]"
                  />
                )}
                <div className="min-w-0">
                  <h3 className="font-display font-bold text-base truncate">
                    {cfVersionModalPack.title}
                  </h3>
                  <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                    {t(language, 'curseforgePickVersionTitle')}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCfVersionModalPack(null)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {cfVersionModalLoading ? (
                <div className="hub-recessed rounded-lg p-6 text-center text-xs font-mono-tech text-[var(--text-muted)]">
                  Loading CurseForge files...
                </div>
              ) : cfVersionModalList.length === 0 ? (
                <div className="hub-recessed rounded-lg p-6 text-center text-xs text-[var(--text-muted)]">
                  {t(language, 'curseforgeNoResults')}
                </div>
              ) : (
                cfVersionModalList.slice(0, 35).map((file) => {
                  const busy = installingCfId === cfVersionModalPack.projectId
                  return (
                    <div
                      key={file.id}
                      className="hub-recessed rounded-lg p-3 flex items-center justify-between gap-3 border border-[var(--border-subtle)]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-bold text-xs truncate">
                            {file.displayName}
                          </span>
                          <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] uppercase">
                            {file.releaseType}
                          </span>
                          {file.loaders.map((ldr) => (
                            <span
                              key={ldr}
                              className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded uppercase"
                              style={{
                                backgroundColor: 'rgba(241, 100, 54, 0.14)',
                                color: '#f16436'
                              }}
                            >
                              {ldr}
                            </span>
                          ))}
                        </div>
                        <div className="font-mono-tech text-[10px] text-[var(--text-muted)] mt-1">
                          {file.gameVersions.length > 0
                            ? `MC ${file.gameVersions.slice(0, 4).join(', ')} • `
                            : ''}
                          {file.fileLength > 0
                            ? `${(file.fileLength / (1024 * 1024)).toFixed(1)} MB`
                            : '.zip'}{' '}
                          • {new Date(file.fileDate).toLocaleDateString()}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void handleInstallCurseForgePack(cfVersionModalPack, file.id)
                        }
                        className="hub-btn-primary px-3 py-1.5 rounded-md text-xs font-display font-bold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <Download size={12} />
                        <span>{t(language, 'btnInstall')}</span>
                      </button>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
