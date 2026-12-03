import React, { useCallback, useEffect, useState } from 'react'
import { AmbientBackdrop, isGlassTheme } from './components/AmbientBackdrop'
import { AudioPlayerBar } from './components/AudioPlayerBar'
import { BootSplash } from './components/BootSplash'
import { LanguageStartupModal } from './components/LanguageStartupModal'
import { Sidebar } from './components/Sidebar'
import { StealthOverlay } from './components/StealthOverlay'
import { TitleBar } from './components/TitleBar'
import { ApplicationsView } from './views/ApplicationsView'
import { BrowserGamesView } from './views/BrowserGamesView'
import { CapturesView } from './views/CapturesView'
import { CloudGamingView } from './views/CloudGamingView'
import { DownloadsView } from './views/DownloadsView'
import { GamesView } from './views/GamesView'
import { HomeView } from './views/HomeView'
import { SettingsView } from './views/SettingsView'
import { SocialView } from './views/SocialView'
import { StreamingView } from './views/StreamingView'
import type {
  AppLanguage,
  AppSettings,
  DashboardSnapshot,
  DiscordRpcStatus,
  MinecraftLogEvent,
  NavSection
} from '@shared/types'

interface ToastItem {
  id: number
  message: string
  kind: 'info' | 'error'
}

export const App: React.FC = () => {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null)
  const [bootDone, setBootDone] = useState(false)
  const [activeSection, setActiveSection] = useState<NavSection>('home')
  const [showLanguageModal, setShowLanguageModal] = useState(false)
  const [pendingBrowserUrl, setPendingBrowserUrl] = useState<string | null>(null)
  const [mcLogs, setMcLogs] = useState<MinecraftLogEvent[]>([])
  const [rpcStatus, setRpcStatus] = useState<DiscordRpcStatus | null>(null)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [stealthActive, setStealthActive] = useState(false)
  const [audioDrawerOpen, setAudioDrawerOpen] = useState(false)
  const [audioState, setAudioState] = useState<{ isPlaying: boolean; label: string }>({
    isPlaying: false,
    label: 'Groove Salad'
  })
  const [nukePromptOpen, setNukePromptOpen] = useState(false)

  const handleAudioPlayingChange = useCallback(
    (st: { isPlaying: boolean; label: string }) => setAudioState(st),
    []
  )

  const notify = (message: string, kind: 'info' | 'error' = 'info') => {
    const id = Date.now() + Math.random()
    setToasts((prev) => [...prev.slice(-3), { id, message, kind }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4200)
  }

  const refreshSnapshot = async (forceCatalog = false) => {
    const snap = await window.edurip.hub.getSnapshot(forceCatalog)
    setSnapshot(snap)
    return snap
  }

  useEffect(() => {
    const minTimer = new Promise<void>((resolve) => setTimeout(resolve, 420))
    void Promise.all([refreshSnapshot(false), minTimer]).then(([snap]) => {
      setActiveSection(snap.settings.startupSection || 'home')
      if (!snap.settings.languageConfigured || snap.settings.askLanguageOnStartup) {
        setShowLanguageModal(true)
      }
      setBootDone(true)
    })

    const unsubs = [
      window.edurip.downloads.onChanged((downloads) => {
        setSnapshot((prev) => (prev ? { ...prev, downloads } : prev))
      }),
      window.edurip.games.onChanged((games) => {
        setSnapshot((prev) => (prev ? { ...prev, games } : prev))
      }),
      window.edurip.apps.onChanged((apps) => {
        setSnapshot((prev) => (prev ? { ...prev, apps } : prev))
      }),
      window.edurip.minecraft.onChanged((mc) => {
        setSnapshot((prev) =>
          prev
            ? {
                ...prev,
                minecraftInstances: mc.instances,
                minecraftServers: mc.servers ?? prev.minecraftServers,
                minecraftAccount: mc.account,
                javaRuntimes: mc.javaRuntimes
              }
            : prev
        )
      }),
      window.edurip.emulators.onChanged((payload) => {
        setSnapshot((prev) =>
          prev ? { ...prev, emulators: payload.emulators, roms: payload.roms } : prev
        )
      }),
      window.edurip.captures.onChanged((screenshots) => {
        setSnapshot((prev) => (prev ? { ...prev, screenshots } : prev))
      }),
      window.edurip.captures.onCaptured((item) => {
        notify(`Screenshot saved: ${item.fileName}`)
      }),
      window.edurip.system.onStealthChanged((active) => {
        setStealthActive(active)
      }),
      window.edurip.system.onOpenNukePrompt(() => {
        setNukePromptOpen(true)
      }),
      window.edurip.settings.onChanged((nextSettings) => {
        setSnapshot((prev) => (prev ? { ...prev, settings: nextSettings } : prev))
      }),
      window.edurip.minecraft.onLog((evt) => {
        setMcLogs((prev) => [...prev.slice(-250), evt])
      }),
      window.edurip.hub.onRecentsUpdated((data) => {
        setSnapshot((prev) =>
          prev
            ? {
                ...prev,
                recentBrowserItems: data.recentBrowserItems,
                favoriteWebItems: data.favoriteWebItems
              }
            : prev
        )
      }),
      window.edurip.discordRpc.onStatus((status) => {
        setRpcStatus(status)
      })
    ]

    void window.edurip.discordRpc.getStatus().then(setRpcStatus).catch(() => {})

    return () => {
      for (const unsub of unsubs) unsub()
    }
  }, [])

  useEffect(() => {
    if (!snapshot) return
    document.documentElement.setAttribute('data-theme', snapshot.settings.theme)
    document.documentElement.setAttribute(
      'data-glass',
      isGlassTheme(snapshot.settings.theme) ? 'true' : 'false'
    )
    document.documentElement.lang = snapshot.settings.language
  }, [snapshot?.settings.theme, snapshot?.settings.language])

  useEffect(() => {
    void window.edurip.discordRpc.setNavigation(activeSection).catch(() => {})
    if (showLanguageModal) {
      void window.edurip.embed.setSurface('none')
      return
    }
    if (
      activeSection !== 'browser-games' &&
      activeSection !== 'streaming' &&
      activeSection !== 'social' &&
      activeSection !== 'cloud-gaming'
    ) {
      void window.edurip.embed.setSurface('none')
    }
  }, [activeSection, showLanguageModal])

  useEffect(() => {
    void window.edurip.embed.setOverlayHidden(
      Boolean(showLanguageModal || stealthActive || nukePromptOpen)
    )
  }, [showLanguageModal, stealthActive, nukePromptOpen])

  const handleUpdateSettings = async (partial: Partial<AppSettings>) => {
    const nextSettings = await window.edurip.settings.update(partial)
    setSnapshot((prev) => (prev ? { ...prev, settings: nextSettings } : prev))
  }

  const handleResetSettings = async () => {
    const nextSettings = await window.edurip.settings.reset()
    setSnapshot((prev) => (prev ? { ...prev, settings: nextSettings } : prev))
  }

  const handleLanguageStartupConfirm = async (
    language: AppLanguage,
    askOnStartup: boolean
  ) => {
    await handleUpdateSettings({
      language,
      languageConfigured: true,
      askLanguageOnStartup: askOnStartup
    })
    setShowLanguageModal(false)
  }

  const handleOpenUrlInBrowserGames = (url: string) => {
    setPendingBrowserUrl(url)
    setActiveSection('browser-games')
  }

  if (!snapshot || !bootDone) {
    return (
      <BootSplash
        language={snapshot?.settings.language}
        ready={Boolean(snapshot)}
      />
    )
  }

  const lang = snapshot.settings.language

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-transparent text-[var(--text-primary)] relative">
      <AmbientBackdrop
        theme={snapshot.settings.theme}
        mode={snapshot.settings.animatedBackground || 'orbs'}
      />

      <TitleBar
        language={lang}
        downloads={snapshot.downloads}
        minecraftAccount={snapshot.minecraftAccount}
        audioPlaying={audioState.isPlaying}
        bossKeyShortcut={snapshot.settings.bossKey?.shortcut}
        onToggleAudioDeck={() => setAudioDrawerOpen((o) => !o)}
        onQuickScreenshot={() => {
          void window.edurip.captures
            .takeWindow()
            .then((item) =>
              notify(
                lang === 'pt-PT'
                  ? `Captura guardada: ${item.fileName}`
                  : `Screenshot saved: ${item.fileName}`
              )
            )
            .catch((err) => notify(err instanceof Error ? err.message : String(err), 'error'))
        }}
        onTriggerBossKey={() => {
          void window.edurip.system.toggleStealth()
        }}
        onNavigate={(sec) => {
          setActiveSection(sec)
        }}
        onToggleLanguage={() => {
          const next: AppLanguage = lang === 'pt-PT' ? 'en' : 'pt-PT'
          void handleUpdateSettings({ language: next })
        }}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden relative z-10">
        <Sidebar
          activeSection={activeSection}
          language={lang}
          downloads={snapshot.downloads}
          rpcStatus={rpcStatus}
          usbPortableMode={snapshot.settings.usbPortableMode}
          audioState={audioState}
          onOpenAudioDeck={() => setAudioDrawerOpen((o) => !o)}
          onSelect={(sec) => {
            setActiveSection(sec)
            if (sec === 'home') {
              void refreshSnapshot(false)
            }
          }}
        />

        <main className="flex-1 min-w-0 h-full overflow-hidden relative">
          {activeSection === 'home' && (
            <HomeView
              language={lang}
              games={snapshot.games}
              apps={snapshot.apps}
              minecraftInstances={snapshot.minecraftInstances}
              minecraftAccount={snapshot.minecraftAccount}
              downloads={snapshot.downloads}
              favoriteWebItems={snapshot.favoriteWebItems}
              recentBrowserItems={snapshot.recentBrowserItems}
              customShortcuts={snapshot.customShortcuts}
              recentActivity={snapshot.recentActivity}
              onNavigate={setActiveSection}
              onOpenUrlInBrowserGames={handleOpenUrlInBrowserGames}
              onShortcutsChanged={(customShortcuts) =>
                setSnapshot((prev) => (prev ? { ...prev, customShortcuts } : prev))
              }
              onNotify={notify}
            />
          )}

          {activeSection === 'games' && (
            <GamesView
              language={lang}
              games={snapshot.games}
              emulators={snapshot.emulators}
              roms={snapshot.roms}
              minecraftInstances={snapshot.minecraftInstances}
              minecraftServers={snapshot.minecraftServers}
              minecraftAccount={snapshot.minecraftAccount}
              javaRuntimes={snapshot.javaRuntimes}
              downloads={snapshot.downloads}
              mcLogs={mcLogs}
              onOpenCloudGaming={() => setActiveSection('cloud-gaming')}
              onRefreshAll={async () => {
                await refreshSnapshot(true)
              }}
              onNotify={notify}
            />
          )}

          {activeSection === 'cloud-gaming' && !showLanguageModal && (
            <CloudGamingView language={lang} onNotify={notify} />
          )}

          {activeSection === 'browser-games' && !showLanguageModal && (
            <BrowserGamesView
              language={lang}
              initialNavigateUrl={pendingBrowserUrl}
              onConsumedInitialUrl={() => setPendingBrowserUrl(null)}
              favoriteWebItems={snapshot.favoriteWebItems}
              recentBrowserItems={snapshot.recentBrowserItems}
              onFavoritesChanged={(favoriteWebItems) =>
                setSnapshot((prev) => (prev ? { ...prev, favoriteWebItems } : prev))
              }
            />
          )}

          {activeSection === 'streaming' && !showLanguageModal && (
            <StreamingView
              language={lang}
              initialNavigateUrl={pendingBrowserUrl}
              onConsumedInitialUrl={() => setPendingBrowserUrl(null)}
              favoriteWebItems={snapshot.favoriteWebItems}
              onFavoritesChanged={(favoriteWebItems) =>
                setSnapshot((prev) => (prev ? { ...prev, favoriteWebItems } : prev))
              }
              onNotify={notify}
            />
          )}

          {activeSection === 'applications' && (
            <ApplicationsView
              language={lang}
              apps={snapshot.apps}
              downloads={snapshot.downloads}
              onRefreshAll={async () => {
                await refreshSnapshot(true)
              }}
              onNotify={notify}
            />
          )}

          {activeSection === 'captures' && (
            <CapturesView
              language={lang}
              screenshots={snapshot.screenshots}
              shortcutLabel={snapshot.settings.bossKey?.screenshotShortcut || 'Ctrl+Shift+S'}
              onNotify={notify}
            />
          )}

          {activeSection === 'social' && !showLanguageModal && (
            <SocialView language={lang} onNotify={notify} />
          )}

          {activeSection === 'downloads' && (
            <DownloadsView
              language={lang}
              downloads={snapshot.downloads}
              onNotify={notify}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              settings={snapshot.settings}
              javaRuntimes={snapshot.javaRuntimes}
              downloads={snapshot.downloads}
              rpcStatus={rpcStatus}
              onUpdateSettings={handleUpdateSettings}
              onResetSettings={handleResetSettings}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      <AudioPlayerBar
        language={lang}
        audioSettings={snapshot.settings.audio}
        stealthMuted={Boolean(stealthActive && snapshot.settings.bossKey?.muteAudio)}
        drawerOpen={audioDrawerOpen}
        onCloseDrawer={() => setAudioDrawerOpen(false)}
        onUpdateAudio={(audio) => void handleUpdateSettings({ audio })}
        onNotify={notify}
        onPlayingStateChange={handleAudioPlayingChange}
      />

      {stealthActive && snapshot.settings.bossKey?.mode !== 'hide' && (
        <StealthOverlay
          shortcutLabel={snapshot.settings.bossKey?.shortcut || 'Ctrl+Shift+Q'}
          onDismiss={() => void window.edurip.system.setStealth(false)}
        />
      )}

      {nukePromptOpen && (
        <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="hub-surface rounded-2xl max-w-md w-full p-6 border border-rose-500/40 space-y-4 shadow-2xl">
            <h3 className="font-display font-bold text-lg text-rose-400">
              {lang === 'pt-PT'
                ? 'Confirmar Autodestruição / Limpeza Total?'
                : 'Confirm One-Click Full Nuke?'}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {lang === 'pt-PT'
                ? 'Isto irá fechar todas as aplicações e jogos em curso, limpar o registo, arranque e histórico do Windows, apagar permanentemente toda a pasta de dados do EDU.RIP e encerrar a aplicação.'
                : 'This will terminate all running managed games/apps, scrub all Windows Registry, Startup, Installed Apps & Prefetch traces, permanently wipe the entire EDU.RIP data directory, and exit immediately.'}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNukePromptOpen(false)}
                className="hub-btn-secondary px-4 py-2 rounded-lg text-xs cursor-pointer"
              >
                {lang === 'pt-PT' ? 'Cancelar' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => void window.edurip.system.nukeAllAndQuit()}
                className="px-4 py-2 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
              >
                {lang === 'pt-PT' ? 'APAGAR TUDO E SAIR' : 'WIPE EVERYTHING & QUIT'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showLanguageModal && (
        <LanguageStartupModal
          initialLanguage={snapshot.settings.language}
          initialAskEveryStartup={snapshot.settings.askLanguageOnStartup}
          onConfirm={handleLanguageStartupConfirm}
        />
      )}

      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`px-3.5 py-2.5 rounded-lg text-xs font-medium shadow-xl border pointer-events-auto animate-view-in ${
                toast.kind === 'error'
                  ? 'bg-rose-950/95 text-rose-200 border-rose-500/40'
                  : 'hub-surface text-[var(--text-primary)] border-l-[3px]'
              }`}
              style={
                toast.kind === 'info' ? { borderLeftColor: 'var(--accent)' } : undefined
              }
            >
              {toast.message}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
