import { spawn } from 'child_process'
import { app, BrowserWindow, globalShortcut, Menu, nativeImage, session, Tray } from 'electron'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { CLOUD_GAMING_CONFIG, SOCIAL_PLATFORM_CONFIG } from '@shared/catalog'
import type { BossKeySettings, DohProviderId, NetworkPrivacySettings } from '@shared/types'
import { EmbeddedBrowserManager } from './embeddedBrowserManager'
import {
  getBootstrapFilePath,
  getUsbPortableDataDir,
  PathManager,
  writeBootstrapConfig
} from './paths'
import { PortableHygieneEngine } from './portableHygiene'
import { StateStore } from './store'

const DOH_TEMPLATES: Record<Exclude<DohProviderId, 'off' | 'custom'>, string> = {
  cloudflare: 'https://cloudflare-dns.com/dns-query',
  google: 'https://dns.google/dns-query',
  quad9: 'https://dns.quad9.net/dns-query'
}

export class SystemControlManager {
  private mainWindow: BrowserWindow | null = null
  private tray: Tray | null = null
  private pathManager: PathManager
  private store: StateStore
  private hygiene: PortableHygieneEngine
  private getBrowserManager: () => EmbeddedBrowserManager | null
  private onBossKeyTriggered: () => void
  private onScreenshotTriggered: () => void
  private onNukeRequested: () => void
  private onScreenShareProofToggled?: (enabled: boolean) => void
  private registeredBossShortcut: string | null = null
  private registeredScreenshotShortcut: string | null = null
  private stealthActive = false

  constructor(opts: {
    pathManager: PathManager
    store: StateStore
    hygiene: PortableHygieneEngine
    getBrowserManager: () => EmbeddedBrowserManager | null
    onBossKeyTriggered: () => void
    onScreenshotTriggered: () => void
    onNukeRequested: () => void
    onScreenShareProofToggled?: (enabled: boolean) => void
  }) {
    this.pathManager = opts.pathManager
    this.store = opts.store
    this.hygiene = opts.hygiene
    this.getBrowserManager = opts.getBrowserManager
    this.onBossKeyTriggered = opts.onBossKeyTriggered
    this.onScreenshotTriggered = opts.onScreenshotTriggered
    this.onNukeRequested = opts.onNukeRequested
    this.onScreenShareProofToggled = opts.onScreenShareProofToggled
  }

  public attachWindow(win: BrowserWindow): void {
    this.mainWindow = win
    this.applyScreenShareProtection(this.store.getSettings().screenShareProof !== false)
    this.ensureTray()
    this.applyBossKeyShortcuts(this.store.getSettings().bossKey)
    void this.applyNetworkSettings(this.store.getSettings().network)
  }

  /**
   * Uses Electron's native setContentProtection (Windows SetWindowDisplayAffinity WDA_EXCLUDEFROMCAPTURE)
   * so EDU.RIP renders normally on the user's own monitor while staying invisible in screen shares,
   * Discord streams, Zoom/Teams/Meet transmissions, and OS screen recordings.
   */
  public applyScreenShareProtection(enabled: boolean): boolean {
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed()) {
        try {
          win.setContentProtection(enabled)
        } catch {
          // Ignore unsupported platform edge case
        }
      }
    }
    this.refreshTrayMenu()
    return enabled
  }

  public isStealthActive(): boolean {
    return this.stealthActive
  }

  public setStealthActive(active: boolean): boolean {
    this.stealthActive = active
    const settings = this.store.getSettings().bossKey
    const bm = this.getBrowserManager()

    if (active) {
      if (settings.muteAudio) {
        bm?.setGlobalMute(true)
      }
      if (settings.mode === 'hide' && this.mainWindow && !this.mainWindow.isDestroyed()) {
        this.mainWindow.setSkipTaskbar(true)
        this.mainWindow.hide()
      } else {
        bm?.setOverlayHidden(true)
      }
    } else {
      if (settings.muteAudio) {
        bm?.setGlobalMute(false)
      }
      if (this.mainWindow && !this.mainWindow.isDestroyed()) {
        this.mainWindow.setSkipTaskbar(false)
        if (!this.mainWindow.isVisible()) {
          this.mainWindow.show()
        }
        if (this.mainWindow.isMinimized()) {
          this.mainWindow.restore()
        }
        this.mainWindow.focus()
      }
      bm?.setOverlayHidden(false)
    }
    this.refreshTrayMenu()
    return this.stealthActive
  }

  public toggleStealth(): boolean {
    return this.setStealthActive(!this.stealthActive)
  }

  public applyBossKeyShortcuts(bossKey: BossKeySettings): {
    bossRegistered: boolean
    screenshotRegistered: boolean
  } {
    if (this.registeredBossShortcut) {
      try {
        globalShortcut.unregister(this.registeredBossShortcut)
      } catch {
        // Ignore
      }
      this.registeredBossShortcut = null
    }
    if (this.registeredScreenshotShortcut) {
      try {
        globalShortcut.unregister(this.registeredScreenshotShortcut)
      } catch {
        // Ignore
      }
      this.registeredScreenshotShortcut = null
    }

    let bossRegistered = false
    if (bossKey.enabled && bossKey.shortcut.trim()) {
      try {
        bossRegistered = globalShortcut.register(bossKey.shortcut.trim(), () => {
          this.onBossKeyTriggered()
        })
        if (bossRegistered) {
          this.registeredBossShortcut = bossKey.shortcut.trim()
        }
      } catch {
        bossRegistered = false
      }
    }

    let screenshotRegistered = false
    const shotKey = (bossKey.screenshotShortcut || 'CommandOrControl+Shift+S').trim()
    if (shotKey) {
      try {
        screenshotRegistered = globalShortcut.register(shotKey, () => {
          this.onScreenshotTriggered()
        })
        if (screenshotRegistered) {
          this.registeredScreenshotShortcut = shotKey
        }
      } catch {
        screenshotRegistered = false
      }
    }

    this.refreshTrayMenu()
    return { bossRegistered, screenshotRegistered }
  }

  public async applyNetworkSettings(net: NetworkPrivacySettings): Promise<{
    dohApplied: boolean
    proxyApplied: boolean
  }> {
    let dohApplied = false
    let proxyApplied = false

    // 1. DNS-over-HTTPS (Chromium built-in host resolver)
    try {
      if (net.dohProvider === 'off') {
        app.configureHostResolver({ secureDnsMode: 'off' })
        dohApplied = true
      } else {
        const template =
          net.dohProvider === 'custom'
            ? net.dohCustomUrl.trim()
            : DOH_TEMPLATES[net.dohProvider]
        if (template && template.startsWith('https://')) {
          app.configureHostResolver({
            secureDnsMode: 'secure',
            secureDnsServers: [template]
          })
          dohApplied = true
        } else {
          app.configureHostResolver({ secureDnsMode: 'automatic' })
          dohApplied = true
        }
      }
    } catch {
      dohApplied = false
    }

    // 2. Proxy configuration across default session + every embedded partition
    const partitions = [
      'persist:edurip-browser-games',
      'persist:edurip-streaming',
      ...Object.values(SOCIAL_PLATFORM_CONFIG).map((c) => c.partition),
      ...Object.values(CLOUD_GAMING_CONFIG).map((c) => c.partition)
    ]

    const proxyCfg: Electron.ProxyConfig =
      net.proxyMode === 'direct'
        ? { mode: 'direct' }
        : net.proxyMode === 'custom' && net.proxyUrl.trim()
          ? {
              mode: 'fixed_servers',
              proxyRules: net.proxyUrl.trim(),
              proxyBypassRules: '<local>,localhost,127.0.0.1'
            }
          : { mode: 'system' }

    try {
      await session.defaultSession.setProxy(proxyCfg)
      for (const p of partitions) {
        await session.fromPartition(p).setProxy(proxyCfg)
      }
      proxyApplied = true
    } catch {
      proxyApplied = false
    }

    return { dohApplied, proxyApplied }
  }

  public async toggleUsbPortableMode(
    enabled: boolean,
    migrateExisting: boolean
  ): Promise<{ dataDir: string; usbPortableMode: boolean; migratedFiles: number }> {
    const oldDataDir = this.pathManager.getDataDir()
    const usbDir = getUsbPortableDataDir()
    const targetDir = enabled ? usbDir : this.pathManager.getDefaultDataDir()

    writeBootstrapConfig({
      usbPortableMode: enabled,
      dataDir: targetDir
    })

    let migratedFiles = 0
    if (migrateExisting && path.resolve(oldDataDir) !== path.resolve(targetDir)) {
      await fs.promises.mkdir(targetDir, { recursive: true })
      const subDirsToCopy = [
        'state',
        'games',
        'apps',
        'emulators',
        'roms',
        'saves',
        'screenshots',
        'minecraft',
        'runtimes'
      ]
      for (const sub of subDirsToCopy) {
        const src = path.join(oldDataDir, sub)
        const dst = path.join(targetDir, sub)
        if (!fs.existsSync(src)) continue
        try {
          await fs.promises.cp(src, dst, { recursive: true, force: false, errorOnExist: false })
          migratedFiles++
        } catch {
          // Best-effort copy for locked files
        }
      }
    }

    this.store.updateSettings({
      usbPortableMode: enabled,
      dataDir: targetDir,
      downloadDir: path.join(targetDir, 'downloads')
    })

    return { dataDir: targetDir, usbPortableMode: enabled, migratedFiles }
  }

  /**
   * One-Click Full Nuke / Self-Destruct:
   * 1. Terminates all tracked portable apps/games/emulators
   * 2. Sweeps all Windows Registry, Startup, Installed Apps, Shortcuts & Recent traces
   * 3. Spawns a detached hidden cleanup script that waits for EDU.RIP to exit, then wipes
   *    the entire portable data directory and bootstrap file cleanly.
   */
  public async nukeAllDataAndQuit(): Promise<void> {
    const state = this.store.getState()
    const managedIds = Array.from(
      new Set([
        ...Object.keys(state.installedApps),
        ...Object.keys(state.installedGames),
        ...Object.keys(state.installedEmulators),
        'epic-games',
        'steam',
        'discord',
        'vlc',
        '7zip',
        'notepadpp',
        'obs-studio',
        'vscodium',
        'roblox',
        'mgba',
        'melonds',
        'snes9x',
        'duckstation',
        'eden'
      ])
    )

    try {
      await this.hygiene.sweepAllTraces(managedIds)
    } catch {
      // Continue with directory wipe
    }

    const dataDir = this.pathManager.getDataDir()
    const bootstrapFile = getBootstrapFilePath()
    const pid = process.pid

    // Spawn a tiny detached hidden cleanup script in %TEMP% that removes dataDir after our PID exits
    const esc = (p: string) => p.replace(/'/g, "''")
    const psCleanup = `
$targetPid = ${pid}
for ($i = 0; $i -lt 40; $i++) {
  if (-not (Get-Process -Id $targetPid -ErrorAction SilentlyContinue)) { break }
  Start-Sleep -Milliseconds 250
}
Start-Sleep -Milliseconds 400
Remove-Item -LiteralPath '${esc(dataDir)}' -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -LiteralPath '${esc(bootstrapFile)}' -Force -ErrorAction SilentlyContinue
`
    const tempScript = path.join(os.tmpdir(), `edurip-nuke-${Date.now()}.ps1`)
    try {
      fs.writeFileSync(tempScript, psCleanup + `\nRemove-Item -LiteralPath '${esc(tempScript)}' -Force -ErrorAction SilentlyContinue\n`, 'utf-8')
      const child = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', tempScript],
        {
          detached: true,
          windowsHide: true,
          stdio: 'ignore'
        }
      )
      child.unref()
    } catch {
      // Fallback: delete what is not currently locked
      try {
        fs.rmSync(bootstrapFile, { force: true })
      } catch {
        // Ignore
      }
    }

    this.destroy()
    app.exit(0)
  }

  private ensureTray(): void {
    if (this.tray) return
    try {
      const iconCandidate = path.join(__dirname, '../../build/icon.png')
      const img = fs.existsSync(iconCandidate)
        ? nativeImage.createFromPath(iconCandidate).resize({ width: 16, height: 16 })
        : nativeImage.createEmpty()
      this.tray = new Tray(img)
      this.tray.setToolTip('EDU.RIP — Zero-Admin Portable Hub')
      this.tray.on('double-click', () => {
        this.setStealthActive(false)
      })
      this.refreshTrayMenu()
    } catch {
      // Safe fallback in headless/test sessions
    }
  }

  private refreshTrayMenu(): void {
    if (!this.tray) return
    const settings = this.store.getSettings()
    const bossKey = settings.bossKey
    const screenShareProof = settings.screenShareProof !== false
    const menu = Menu.buildFromTemplate([
      {
        label: this.stealthActive ? 'Restore EDU.RIP Window' : 'Show / Focus EDU.RIP',
        click: () => this.setStealthActive(false)
      },
      {
        label: 'Screen-Share Proof (Hidden from Streams)',
        type: 'checkbox',
        checked: screenShareProof,
        click: (item) => {
          const next = Boolean(item.checked)
          this.store.updateSettings({ screenShareProof: next })
          this.applyScreenShareProtection(next)
          this.onScreenShareProofToggled?.(next)
        }
      },
      {
        label: this.stealthActive
          ? `Disable Boss Key (${bossKey.shortcut})`
          : `Activate Boss Key (${bossKey.shortcut})`,
        click: () => this.onBossKeyTriggered()
      },
      {
        label: `Take Screenshot (${bossKey.screenshotShortcut || 'Ctrl+Shift+S'})`,
        click: () => this.onScreenshotTriggered()
      },
      { type: 'separator' },
      {
        label: 'Emergency Wipe & Quit (Nuke)...',
        click: () => this.onNukeRequested()
      },
      { type: 'separator' },
      {
        label: 'Quit EDU.RIP',
        click: () => app.quit()
      }
    ])
    this.tray.setContextMenu(menu)
  }

  public destroy(): void {
    try {
      globalShortcut.unregisterAll()
    } catch {
      // Ignore
    }
    if (this.tray) {
      try {
        this.tray.destroy()
      } catch {
        // Ignore
      }
      this.tray = null
    }
  }
}
