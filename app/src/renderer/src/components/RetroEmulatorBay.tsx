import {
  Check,
  Cloud,
  Cpu,
  Download,
  ExternalLink,
  FolderOpen,
  FolderPlus,
  Gamepad2,
  Globe,
  Play,
  Search,
  Trash2,
  Usb
} from 'lucide-react'
import React, { useCallback, useEffect, useState } from 'react'
import { formatBytes } from '@renderer/utils/format'
import type {
  AppLanguage,
  CatalogEmulator,
  DownloadItem,
  EmulatorId,
  HomebrewGameHit,
  HomebrewPlatform,
  RomEntry
} from '@shared/types'

interface Props {
  language: AppLanguage
  emulators: CatalogEmulator[]
  roms: RomEntry[]
  downloads: DownloadItem[]
  onOpenCloudGaming: () => void
  onNotify: (msg: string, kind?: 'info' | 'error') => void
}

export const RetroEmulatorBay: React.FC<Props> = ({
  language,
  emulators,
  roms,
  downloads,
  onOpenCloudGaming,
  onNotify
}) => {
  const [copyToVault, setCopyToVault] = useState(true)
  const [consoleFilter, setConsoleFilter] = useState<EmulatorId | 'all'>('all')

  // Sub-tab inside ROM Vault: 'vault' (local/USB ROMs) | 'homebrew' (Client-side Legal Homebrew Fetcher)
  const [libraryTab, setLibraryTab] = useState<'vault' | 'homebrew'>('vault')
  const [hbPlatform, setHbPlatform] = useState<HomebrewPlatform>('switch')
  const [hbQuery, setHbQuery] = useState('')
  const [hbHits, setHbHits] = useState<HomebrewGameHit[]>([])
  const [hbTotal, setHbTotal] = useState(0)
  const [hbSource, setHbSource] = useState('')
  const [hbLoading, setHbLoading] = useState(false)
  const [fetchingHbId, setFetchingHbId] = useState<string | null>(null)
  const [brokenIconIds, setBrokenIconIds] = useState<Record<string, boolean>>({})

  const isInstalling = (id: EmulatorId) =>
    downloads.some(
      (d) =>
        d.targetId === `emu-${id}` &&
        (d.status === 'downloading' ||
          d.status === 'extracting' ||
          d.status === 'verifying' ||
          d.status === 'queued')
    )

  const fetchHomebrewCatalog = useCallback(async () => {
    setHbLoading(true)
    try {
      const res = await window.edurip.emulators.searchHomebrew({
        platform: hbPlatform,
        query: hbQuery.trim() || undefined,
        limit: 18
      })
      setHbHits(res.hits)
      setHbTotal(res.totalHits)
      setHbSource(res.sourceName)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    } finally {
      setHbLoading(false)
    }
  }, [hbPlatform, hbQuery, onNotify])

  useEffect(() => {
    if (libraryTab !== 'homebrew') return
    const timer = setTimeout(() => void fetchHomebrewCatalog(), 220)
    return () => clearTimeout(timer)
  }, [libraryTab, fetchHomebrewCatalog])

  const handleInstallHomebrew = async (hit: HomebrewGameHit) => {
    setFetchingHbId(hit.id)
    try {
      const added = await window.edurip.emulators.installHomebrew(hit)
      onNotify(
        language === 'pt-PT'
          ? `"${added.title}" transferido e adicionado à Biblioteca de ROMs!`
          : `Fetched "${added.title}" and added it to your EDU.RIP ROM Vault!`
      )
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    } finally {
      setFetchingHbId(null)
    }
  }

  const handleImportRoms = async () => {
    try {
      const added = await window.edurip.emulators.pickAndImportRoms(
        copyToVault,
        consoleFilter === 'all' ? undefined : consoleFilter
      )
      if (added.length > 0) {
        onNotify(
          language === 'pt-PT'
            ? `${added.length} ROM(s) adicionada(s) à biblioteca!`
            : `Imported ${added.length} ROM(s) into your library!`
        )
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    }
  }

  const filteredRoms =
    consoleFilter === 'all' ? roms : roms.filter((r) => r.emulatorId === consoleFilter)

  return (
    <div className="space-y-5 pt-3">
      {/* Cloud Gaming Quick Launcher Banner */}
      <section className="hub-card rounded-2xl p-4 border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
            style={{
              backgroundColor: 'rgba(118, 185, 0, 0.14)',
              borderColor: 'rgba(118, 185, 0, 0.32)',
              color: '#84cc16'
            }}
          >
            <Cloud size={19} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display font-bold text-base">
                {language === 'pt-PT'
                  ? 'Cloud Gaming — GeForce NOW, Xbox Cloud & Luna'
                  : 'Cloud Gaming — GeForce NOW, Xbox Cloud & Amazon Luna'}
              </h2>
              <span
                className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/12 border border-emerald-500/30"
                style={{ color: 'var(--signal-ready)' }}
              >
                ZERO DOWNLOAD • GAMEPAD API
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {language === 'pt-PT'
                ? 'Jogue títulos AAA da Steam, Epic ou Game Pass diretamente em WebViews isolados com suporte a comandos e uBlock Lite.'
                : 'Stream AAA PC & console games inside isolated hardware-accelerated WebViews with full Gamepad pass-through and uBlock Lite.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenCloudGaming}
          className="hub-btn-primary px-4 py-2 rounded-lg text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Cloud size={14} />
          <span>{language === 'pt-PT' ? 'Abrir Cloud Gaming' : 'Open Cloud Gaming'}</span>
        </button>
      </section>

      {/* Console Emulators Bay (Nintendo Switch via Eden + GBA, NDS, SNES, PS1) */}
      <section className="hub-surface rounded-2xl p-5 space-y-4 border border-[var(--border-subtle)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Cpu size={16} style={{ color: 'var(--signal-transfer)' }} />
              <h2 className="font-display font-bold text-base">
                {language === 'pt-PT'
                  ? 'Emuladores Portáteis — Nintendo Switch (Eden), GBA, DS, SNES & PS1'
                  : 'Portable Console Emulators — Nintendo Switch (Eden), GBA, DS, SNES & PS1'}
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {language === 'pt-PT'
                ? 'Bootstrappers portáteis num clique (git.eden-emu.dev e GitHub) com gravações e pastas user/ isoladas no cofre EDU.RIP.'
                : 'One-click zero-admin bootstrappers from official releases (git.eden-emu.dev & GitHub) with portable saves and user/ directories inside your EDU.RIP vault.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {emulators.map((emu) => {
            const busy = isInstalling(emu.id)
            return (
              <div
                key={emu.id}
                className="hub-recessed rounded-xl p-3.5 border border-[var(--border-subtle)] flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-sm">{emu.name}</span>
                    <span
                      className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded font-semibold"
                      style={{
                        backgroundColor: `${emu.accentColor}22`,
                        color: emu.accentColor
                      }}
                    >
                      {emu.consoleShort}
                    </span>
                  </div>
                  <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                    {emu.consoleName} • {emu.approxSizeLabel}
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                    {emu.description[language]}
                  </p>
                  <div className="font-mono-tech text-[10px] text-[var(--text-muted)] flex items-center justify-between gap-2">
                    {emu.installed ? (
                      <span style={{ color: 'var(--signal-ready)' }}>
                        ● Installed v{emu.installedVersion}
                      </span>
                    ) : (
                      <span>
                        Latest:{' '}
                        {emu.latestVersion
                          ? /^latest$/i.test(emu.latestVersion)
                            ? 'Latest Build'
                            : `v${emu.latestVersion}`
                          : emu.id === 'eden'
                            ? 'git.eden-emu.dev'
                            : 'GitHub Release'}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void window.edurip.dialogs.openExternal(emu.website)}
                      title={emu.website}
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <ExternalLink size={11} />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-1">
                  {emu.installed ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          void window.edurip.emulators
                            .launch(emu.id)
                            .catch((err) =>
                              onNotify(err instanceof Error ? err.message : String(err), 'error')
                            )
                        }
                        className="flex-1 hub-btn-primary py-1.5 rounded-lg text-xs flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Play size={12} />
                        <span>{language === 'pt-PT' ? 'Abrir' : 'Launch'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void window.edurip.dialogs.openPath(emu.savesDir)}
                        title={
                          emu.id === 'eden'
                            ? 'Open Portable user/ Folder (keys, nand, saves)'
                            : 'Open Portable Saves Folder'
                        }
                        className="hub-btn-secondary p-1.5 rounded-lg cursor-pointer"
                      >
                        <FolderOpen size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void window.edurip.emulators.uninstall(emu.id)}
                        title="Uninstall Emulator"
                        className="hub-btn-secondary p-1.5 rounded-lg hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 size={12} />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void window.edurip.emulators
                          .install(emu.id)
                          .catch((err) =>
                            onNotify(err instanceof Error ? err.message : String(err), 'error')
                          )
                      }
                      className="w-full hub-btn-primary py-1.5 rounded-lg text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Download size={12} />
                      <span>
                        {busy
                          ? language === 'pt-PT'
                            ? 'A transferir...'
                            : 'Installing...'
                          : language === 'pt-PT'
                            ? 'Instalar Portátil'
                            : 'Install Portable'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* ROM Vault & Client-Side Legal Homebrew Game Fetcher */}
        <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg p-0.5 bg-[var(--bg-recessed)] border border-[var(--border-subtle)] text-xs">
              <button
                type="button"
                onClick={() => setLibraryTab('vault')}
                className={`px-3 py-1.5 rounded-md font-display font-bold flex items-center gap-1.5 cursor-pointer ${
                  libraryTab === 'vault'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Gamepad2 size={13} style={{ color: 'var(--signal-transfer)' }} />
                <span>
                  {language === 'pt-PT' ? 'Biblioteca de ROMs' : 'My ROM Vault'} ({roms.length})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setLibraryTab('homebrew')}
                className={`px-3 py-1.5 rounded-md font-display font-bold flex items-center gap-1.5 cursor-pointer ${
                  libraryTab === 'homebrew'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Globe size={13} style={{ color: '#22c55e' }} />
                <span>
                  {language === 'pt-PT'
                    ? 'Obter Jogos Homebrew (Open Source)'
                    : 'Fetch Homebrew Games (Open Source)'}
                </span>
              </button>
            </div>

            {libraryTab === 'vault' && (
              <div className="flex items-center gap-2 flex-wrap">
                <div className="inline-flex rounded-lg p-0.5 bg-[var(--bg-recessed)] border border-[var(--border-subtle)] text-[11px]">
                  {(['all', 'eden', 'mgba', 'melonds', 'snes9x', 'duckstation'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setConsoleFilter(f)}
                      className={`px-2 py-0.5 rounded-md cursor-pointer ${
                        consoleFilter === f
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {f === 'all'
                        ? 'All'
                        : f === 'eden'
                          ? 'NSW'
                          : f === 'mgba'
                            ? 'GBA'
                            : f === 'melonds'
                              ? 'NDS'
                              : f === 'snes9x'
                                ? 'SNES'
                                : 'PS1'}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {libraryTab === 'vault' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={copyToVault}
                    onChange={(e) => setCopyToVault(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>
                    {language === 'pt-PT'
                      ? 'Copiar ficheiro para o cofre (desmarque para correr diretamente da pen USB)'
                      : 'Copy into vault (uncheck to run directly from USB drive)'}
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => void handleImportRoms()}
                  className="hub-btn-primary px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <FolderPlus size={13} />
                  <span>{language === 'pt-PT' ? 'Importar ROMs / Switch...' : 'Import Local / USB ROMs...'}</span>
                </button>
              </div>

              {filteredRoms.length === 0 ? (
                <div className="hub-recessed rounded-xl p-5 text-center text-xs text-[var(--text-muted)]">
                  {language === 'pt-PT'
                    ? 'Sem jogos na biblioteca ainda. Importe ficheiros .nsp, .xci, .nro, .gba, .nds, .sfc ou .chd ou clique em "Obter Jogos Homebrew" para transferir jogos gratuitos open-source.'
                    : 'No games in your vault yet. Import your own .nsp, .xci, .nro, .gba, .nds, .sfc, or .chd backups, or switch to "Fetch Homebrew Games" to download legal open-source titles directly.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {filteredRoms.map((rom) => {
                    const emu = emulators.find((e) => e.id === rom.emulatorId)
                    return (
                      <div
                        key={rom.id}
                        className="hub-recessed rounded-xl p-3 border border-[var(--border-subtle)] flex items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="font-mono-tech text-[9px] px-1.5 py-0.5 rounded font-semibold shrink-0"
                              style={{
                                backgroundColor: `${emu?.accentColor || '#38bdf8'}22`,
                                color: emu?.accentColor || '#38bdf8'
                              }}
                            >
                              {rom.consoleShort}
                            </span>
                            <span className="font-display font-semibold text-xs truncate">
                              {rom.title}
                            </span>
                          </div>
                          <div className="font-mono-tech text-[10px] text-[var(--text-muted)] mt-0.5 flex items-center gap-1.5 truncate">
                            <span>{formatBytes(rom.sizeBytes)}</span>
                            <span>•</span>
                            {rom.copiedToVault ? (
                              <span>Vault</span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 text-amber-400">
                                <Usb size={10} /> External/USB
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void window.edurip.emulators
                                .launch(rom.emulatorId, rom.id)
                                .catch((err) =>
                                  onNotify(err instanceof Error ? err.message : String(err), 'error')
                                )
                            }
                            className="hub-btn-primary px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-1 cursor-pointer"
                          >
                            <Play size={11} />
                            <span>Play</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void window.edurip.emulators.removeRom(rom.id, false)}
                            title="Remove from library"
                            className="hub-btn-secondary p-1.5 rounded-lg hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          ) : (
            /* Client-Side Legal Open-Source Homebrew Game Fetcher */
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg p-0.5 bg-[var(--bg-recessed)] border border-[var(--border-subtle)] text-xs">
                  {(
                    [
                      { id: 'switch', label: 'Switch (.nro)' },
                      { id: 'gba', label: 'GBA' },
                      { id: 'gbc', label: 'GBC' },
                      { id: 'gb', label: 'GB' }
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setHbPlatform(p.id)}
                      className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                        hbPlatform === p.id
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="relative flex-1 min-w-[200px]">
                  <Search
                    size={13}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                  />
                  <input
                    type="text"
                    value={hbQuery}
                    onChange={(e) => setHbQuery(e.target.value)}
                    placeholder={
                      hbPlatform === 'switch'
                        ? 'Search Switch homebrew games (2048, Doom, Tetris, Celeste...)...'
                        : 'Search open-source GBA/GBC/GB homebrew games...'
                    }
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                  />
                </div>
              </div>

              {hbLoading ? (
                <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                  Fetching live open-source homebrew catalog on your PC...
                </div>
              ) : hbHits.length === 0 ? (
                <div className="hub-recessed rounded-xl p-6 text-center text-xs text-[var(--text-muted)]">
                  No matching free homebrew games found for this query.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {hbHits.map((hit) => {
                    const busy = fetchingHbId === hit.id
                    const alreadyAdded = roms.some(
                      (r) => r.title.toLowerCase() === hit.title.toLowerCase() && r.emulatorId === hit.emulatorId
                    )
                    return (
                      <div
                        key={hit.id}
                        className="hub-recessed rounded-xl p-3.5 border border-[var(--border-subtle)] flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start gap-2.5">
                          {hit.iconUrl && !brokenIconIds[hit.id] ? (
                            <img
                              src={hit.iconUrl}
                              alt={hit.title}
                              onError={() =>
                                setBrokenIconIds((prev) => ({ ...prev, [hit.id]: true }))
                              }
                              className="w-12 h-12 rounded-lg object-cover shrink-0 bg-black/40 border border-[var(--border-subtle)]"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                              <Gamepad2 size={18} className="text-[var(--signal-transfer)]" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="font-display font-bold text-xs truncate">
                                {hit.title}
                              </span>
                              <span className="font-mono-tech text-[9px] px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-muted)] shrink-0">
                                {hit.consoleShort}
                              </span>
                            </div>
                            <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate">
                              {hit.author} • {hit.license}
                            </div>
                            <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2 mt-1">
                              {hit.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleInstallHomebrew(hit)}
                            className="flex-1 hub-btn-primary py-1.5 rounded-lg text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {alreadyAdded && !busy ? <Check size={12} /> : <Download size={12} />}
                            <span>
                              {busy
                                ? language === 'pt-PT'
                                  ? 'A transferir...'
                                  : 'Fetching...'
                                : alreadyAdded
                                  ? language === 'pt-PT'
                                    ? 'Adicionado ao Cofre'
                                    : 'In ROM Vault'
                                  : language === 'pt-PT'
                                    ? 'Transferir para o EDU.RIP'
                                    : 'Fetch & Add to EDU.RIP'}
                            </span>
                          </button>
                          {hit.websiteUrl && (
                            <button
                              type="button"
                              onClick={() => void window.edurip.dialogs.openExternal(hit.websiteUrl!)}
                              title={hit.sourceName}
                              className="hub-btn-secondary p-1.5 rounded-lg cursor-pointer"
                            >
                              <ExternalLink size={12} />
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              <div className="flex items-center justify-between font-mono-tech text-[10px] text-[var(--text-muted)] px-1">
                <span>
                  Client-side legal open-source fetcher • Source: {hbSource || 'Homebrew Store / gbdev.io'}
                </span>
                <span>{hbTotal.toLocaleString()} open-source titles indexed</span>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
