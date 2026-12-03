import {
  Archive,
  Download,
  FolderOpen,
  HardDriveDownload,
  HardDriveUpload,
  Play,
  Plus,
  RefreshCw,
  Search,
  Server,
  Sparkles,
  Trash2,
  Wifi
} from 'lucide-react'
import React, { useCallback, useEffect, useState } from 'react'
import { formatBytes } from '@renderer/utils/format'
import type {
  AppLanguage,
  MinecraftInstance,
  MinecraftServerEntry,
  MinecraftServerPingResult,
  MinecraftWorldInfo,
  ModrinthAssetType,
  ModrinthModpackHit
} from '@shared/types'

interface AssetsProps {
  language: AppLanguage
  instances: MinecraftInstance[]
  onNotify: (msg: string, kind?: 'info' | 'error') => void
}

export const MinecraftAssetsTab: React.FC<AssetsProps> = ({
  language,
  instances,
  onNotify
}) => {
  const [assetType, setAssetType] = useState<ModrinthAssetType>('shader')
  const [query, setQuery] = useState('')
  const [targetInstId, setTargetInstId] = useState<string>(instances[0]?.id || '')
  const [hits, setHits] = useState<ModrinthModpackHit[]>([])
  const [loading, setLoading] = useState(false)
  const [installingId, setInstallingId] = useState<string | null>(null)

  useEffect(() => {
    if (!targetInstId && instances[0]) {
      setTargetInstId(instances[0].id)
    }
  }, [instances, targetInstId])

  const selectedInst = instances.find((i) => i.id === targetInstId) || instances[0]

  const runSearch = useCallback(async () => {
    setLoading(true)
    try {
      const res = await window.edurip.minecraft.searchModrinthAssets({
        projectType: assetType,
        query: query.trim() || undefined,
        gameVersion: selectedInst?.version || undefined,
        sort: 'downloads',
        limit: 18
      })
      setHits(res.hits)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    } finally {
      setLoading(false)
    }
  }, [assetType, query, selectedInst?.version, onNotify])

  useEffect(() => {
    const timer = setTimeout(() => void runSearch(), 220)
    return () => clearTimeout(timer)
  }, [runSearch])

  const handleInstall = async (hit: ModrinthModpackHit) => {
    if (!selectedInst) {
      onNotify(
        language === 'pt-PT'
          ? 'Crie primeiro uma instância de Minecraft.'
          : 'Create a Minecraft instance first before installing packs.',
        'error'
      )
      return
    }
    setInstallingId(hit.projectId)
    try {
      const res = await window.edurip.minecraft.installModrinthAsset({
        projectId: hit.projectId,
        instanceId: selectedInst.id,
        projectType: assetType,
        title: hit.title
      })
      onNotify(
        language === 'pt-PT'
          ? `Instalado "${hit.title}" (${res.fileName}) em ${selectedInst.name}!`
          : `Installed "${hit.title}" (${res.fileName}) into ${selectedInst.name}!`
      )
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    } finally {
      setInstallingId(null)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg p-0.5 bg-[var(--bg-recessed)] border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setAssetType('shader')}
            className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
              assetType === 'shader'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <Sparkles size={12} className="inline mr-1" />
            {language === 'pt-PT' ? 'Shaders (Iris/OptiFine)' : 'Shaders (Iris/BSL)'}
          </button>
          <button
            type="button"
            onClick={() => setAssetType('resourcepack')}
            className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
              assetType === 'resourcepack'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            {language === 'pt-PT' ? 'Pacotes de Recursos' : 'Resource Packs'}
          </button>
        </div>

        <div className="relative flex-1 min-w-[200px]">
          <Search
            size={13}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              assetType === 'shader'
                ? 'Complementary, BSL, MakeUp, Bliss...'
                : 'Faithful, Fresh Animations, Bare Bones...'
            }
            className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
          />
        </div>

        <select
          value={selectedInst?.id || ''}
          onChange={(e) => setTargetInstId(e.target.value)}
          className="px-2.5 py-1.5 rounded-lg text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
        >
          {instances.length === 0 ? (
            <option value="">No instance</option>
          ) : (
            instances.map((i) => (
              <option key={i.id} value={i.id}>
                → {i.name} ({i.version})
              </option>
            ))
          )}
        </select>
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-[var(--text-muted)]">
          Searching Modrinth {assetType === 'shader' ? 'shaders' : 'resource packs'}...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {hits.map((hit) => {
            const busy = installingId === hit.projectId
            return (
              <div
                key={hit.projectId}
                className="hub-recessed rounded-xl p-3.5 border border-[var(--border-subtle)] flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-2.5">
                  {hit.iconUrl ? (
                    <img
                      src={hit.iconUrl}
                      alt={hit.title}
                      className="w-10 h-10 rounded-lg object-cover shrink-0 bg-black/30 border border-[var(--border-subtle)]"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                      <Sparkles size={16} className="text-[var(--signal-transfer)]" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-display font-bold text-xs truncate">{hit.title}</div>
                    <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate">
                      by {hit.author} • {hit.downloads.toLocaleString()} DLs
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2 mt-1">
                      {hit.description}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy || !selectedInst}
                  onClick={() => void handleInstall(hit)}
                  className="w-full hub-btn-primary py-1.5 rounded-lg text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Download size={12} />
                  <span>
                    {busy
                      ? language === 'pt-PT'
                        ? 'A transferir...'
                        : 'Installing...'
                      : language === 'pt-PT'
                        ? `Instalar em ${selectedInst?.name || 'Instância'}`
                        : `Install to ${selectedInst?.name || 'Instance'}`}
                  </span>
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

interface ServersProps {
  language: AppLanguage
  instances: MinecraftInstance[]
  servers: MinecraftServerEntry[]
  onDirectJoin: (instanceId: string, serverAddress: string) => void
  onNotify: (msg: string, kind?: 'info' | 'error') => void
}

export const MinecraftServersTab: React.FC<ServersProps> = ({
  language,
  instances,
  servers,
  onDirectJoin,
  onNotify
}) => {
  const [selectedInstId, setSelectedInstId] = useState<string>(instances[0]?.id || '')
  const [pings, setPings] = useState<Record<string, MinecraftServerPingResult | 'pinging'>>({})
  const [name, setName] = useState('')
  const [host, setHost] = useState('')
  const [port, setPort] = useState('25565')
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!selectedInstId && instances[0]) setSelectedInstId(instances[0].id)
  }, [instances, selectedInstId])

  const pingOne = async (srv: MinecraftServerEntry) => {
    setPings((prev) => ({ ...prev, [srv.id]: 'pinging' }))
    try {
      const res = await window.edurip.minecraft.pingServer(srv.host, srv.port)
      setPings((prev) => ({ ...prev, [srv.id]: res }))
    } catch {
      setPings((prev) => ({ ...prev, [srv.id]: { online: false, latencyMs: null } }))
    }
  }

  const pingAll = () => {
    for (const s of servers) void pingOne(s)
  }

  const handleAddServer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!host.trim()) return
    try {
      const [h, pStr] = host.trim().split(':')
      const finalPort = pStr ? parseInt(pStr, 10) : parseInt(port, 10) || 25565
      await window.edurip.minecraft.addServer(
        name.trim() || h,
        h,
        finalPort,
        note.trim() || undefined
      )
      setName('')
      setHost('')
      setPort('25565')
      setNote('')
      onNotify(language === 'pt-PT' ? 'Servidor adicionado!' : 'Server added to browser!')
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-[var(--text-secondary)]">
            {language === 'pt-PT' ? 'Instância para Direct Join:' : 'Launch with instance:'}
          </span>
          <select
            value={selectedInstId}
            onChange={(e) => setSelectedInstId(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
          >
            {instances.length === 0 ? (
              <option value="">Create an instance first</option>
            ) : (
              instances.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} (MC {i.version})
                </option>
              ))
            )}
          </select>
        </div>

        <button
          type="button"
          onClick={pingAll}
          className="hub-btn-secondary px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <Wifi size={13} />
          <span>{language === 'pt-PT' ? 'Testar Ping de Todos' : 'Ping All Servers'}</span>
        </button>
      </div>

      {/* Add Server Inline Form */}
      <form
        onSubmit={(e) => void handleAddServer(e)}
        className="hub-recessed rounded-xl p-3 border border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-12 gap-2"
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={language === 'pt-PT' ? 'Nome do servidor' : 'Server name'}
          className="sm:col-span-3 px-2.5 py-1.5 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
        />
        <input
          type="text"
          required
          value={host}
          onChange={(e) => setHost(e.target.value)}
          placeholder="play.example.net"
          className="sm:col-span-4 px-2.5 py-1.5 rounded-lg text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
        />
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={language === 'pt-PT' ? 'Nota (ex: Offline / 1.21)' : 'Note (e.g. Offline / 1.21)'}
          className="sm:col-span-3 px-2.5 py-1.5 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
        />
        <button
          type="submit"
          className="sm:col-span-2 hub-btn-primary py-1.5 px-3 rounded-lg text-xs flex items-center justify-center gap-1 cursor-pointer"
        >
          <Plus size={13} />
          <span>{language === 'pt-PT' ? 'Adicionar' : 'Add'}</span>
        </button>
      </form>

      {/* Server Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {servers.map((srv) => {
          const pingState = pings[srv.id]
          const isPinging = pingState === 'pinging'
          const pingData = pingState && pingState !== 'pinging' ? pingState : null
          const address = srv.port === 25565 ? srv.host : `${srv.host}:${srv.port}`

          return (
            <div
              key={srv.id}
              className="hub-recessed rounded-xl p-3.5 border border-[var(--border-subtle)] flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Server size={14} className="text-[var(--signal-transfer)] shrink-0" />
                    <span className="font-display font-bold text-sm truncate">{srv.name}</span>
                  </div>
                  <div className="font-mono-tech text-[11px] text-[var(--text-secondary)] mt-0.5">
                    {address}
                  </div>
                  {srv.editionNote && (
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      {srv.editionNote}
                    </div>
                  )}
                  {pingData && (
                    <div className="font-mono-tech text-[10px] mt-1.5 flex items-center gap-2 flex-wrap">
                      {pingData.online ? (
                        <>
                          <span style={{ color: 'var(--signal-ready)' }}>
                            ● ONLINE ({pingData.latencyMs}ms)
                          </span>
                          {typeof pingData.playersOnline === 'number' && (
                            <span className="text-[var(--text-secondary)]">
                              {pingData.playersOnline.toLocaleString()}/
                              {(pingData.playersMax || 0).toLocaleString()} players
                            </span>
                          )}
                          {pingData.versionName && (
                            <span className="text-[var(--text-muted)] truncate max-w-[180px]">
                              {pingData.versionName}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-rose-400">
                          ● OFFLINE ({pingData.error || 'Unreachable'})
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={isPinging}
                    onClick={() => void pingOne(srv)}
                    title="Ping server"
                    className="hub-btn-secondary p-1.5 rounded-md cursor-pointer"
                  >
                    <RefreshCw size={12} className={isPinging ? 'animate-spin' : ''} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void window.edurip.minecraft.removeServer(srv.id)}
                    title="Remove server"
                    className="hub-btn-secondary p-1.5 rounded-md hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={!selectedInstId}
                onClick={() => onDirectJoin(selectedInstId, address)}
                className="w-full hub-btn-primary py-1.5 rounded-lg text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Play size={12} />
                <span>
                  {language === 'pt-PT' ? `Entrar Direto (${address})` : `Direct Join (${address})`}
                </span>
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

interface WorldsProps {
  language: AppLanguage
  instances: MinecraftInstance[]
  onNotify: (msg: string, kind?: 'info' | 'error') => void
}

export const MinecraftWorldsTab: React.FC<WorldsProps> = ({
  language,
  instances,
  onNotify
}) => {
  const [selectedInstId, setSelectedInstId] = useState<string>(instances[0]?.id || '')
  const [worlds, setWorlds] = useState<MinecraftWorldInfo[]>([])
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState<string | null>(null)

  useEffect(() => {
    if (!selectedInstId && instances[0]) setSelectedInstId(instances[0].id)
  }, [instances, selectedInstId])

  const selectedInst = instances.find((i) => i.id === selectedInstId)

  const loadWorlds = useCallback(async () => {
    if (!selectedInstId) {
      setWorlds([])
      return
    }
    setLoading(true)
    try {
      const list = await window.edurip.minecraft.listWorlds(selectedInstId)
      setWorlds(list)
    } catch {
      setWorlds([])
    } finally {
      setLoading(false)
    }
  }, [selectedInstId])

  useEffect(() => {
    void loadWorlds()
  }, [loadWorlds])

  const handleExport = async (worldFolder: string) => {
    if (!selectedInstId) return
    setExporting(worldFolder)
    try {
      const outPath = await window.edurip.minecraft.exportWorld(selectedInstId, worldFolder)
      if (outPath) {
        onNotify(
          language === 'pt-PT'
            ? `Mundo exportado para ${outPath}`
            : `World backup exported to ${outPath}`
        )
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    } finally {
      setExporting(null)
    }
  }

  const handleImport = async () => {
    if (!selectedInstId) return
    try {
      const imported = await window.edurip.minecraft.importWorld(selectedInstId)
      if (imported) {
        await loadWorlds()
        onNotify(
          language === 'pt-PT'
            ? `Mundo "${imported}" importado com sucesso!`
            : `Imported world "${imported}" into saves/!`
        )
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedInstId}
            onChange={(e) => setSelectedInstId(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg text-xs font-mono-tech bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
          >
            {instances.length === 0 ? (
              <option value="">No Minecraft instances</option>
            ) : (
              instances.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} (MC {i.version})
                </option>
              ))
            )}
          </select>
          <button
            type="button"
            onClick={() => void loadWorlds()}
            className="hub-btn-secondary p-1.5 rounded-lg cursor-pointer"
            title="Refresh worlds"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!selectedInstId}
            onClick={() => void handleImport()}
            className="hub-btn-primary px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <HardDriveUpload size={13} />
            <span>{language === 'pt-PT' ? 'Importar Mundo (.zip)' : 'Import World (.zip)'}</span>
          </button>
          {selectedInst && (
            <button
              type="button"
              onClick={() => void window.edurip.dialogs.openPath(selectedInst.gameDir)}
              className="hub-btn-secondary px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <FolderOpen size={13} />
              <span>{language === 'pt-PT' ? 'Pasta da Instância' : 'Open Instance Dir'}</span>
            </button>
          )}
        </div>
      </div>

      {worlds.length === 0 ? (
        <div className="hub-recessed rounded-xl p-6 text-center text-xs text-[var(--text-muted)] space-y-1">
          <Archive size={18} className="mx-auto opacity-60" />
          <div>
            {language === 'pt-PT'
              ? 'Ainda sem mundos guardados nesta instância. Crie um mundo no Minecraft ou importe um backup .zip.'
              : 'No saved worlds in this instance yet. Create a singleplayer world in Minecraft or import a .zip backup from USB.'}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {worlds.map((w) => (
            <div
              key={w.folderName}
              className="hub-recessed rounded-xl p-3.5 border border-[var(--border-subtle)] flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="font-display font-bold text-sm truncate">{w.folderName}</div>
                <div className="font-mono-tech text-[10px] text-[var(--text-muted)] mt-0.5">
                  {formatBytes(w.sizeBytes)} • {new Date(w.lastPlayedAt).toLocaleString()}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={exporting === w.folderName}
                  onClick={() => void handleExport(w.folderName)}
                  className="hub-btn-primary px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <HardDriveDownload size={12} />
                  <span>
                    {exporting === w.folderName
                      ? '...'
                      : language === 'pt-PT'
                        ? 'Exportar .ZIP'
                        : 'Export .ZIP'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void window.edurip.dialogs.openPath(w.worldPath)}
                  className="hub-btn-secondary p-1.5 rounded-lg cursor-pointer"
                  title="Open world folder"
                >
                  <FolderOpen size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
