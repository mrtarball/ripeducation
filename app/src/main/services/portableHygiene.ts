import { spawn } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { detectPeArchitecture } from './directxManager'
import { PathManager } from './paths'

export interface HygieneSweepResult {
  removedRegistryKeys: number
  removedRegistryValues: number
  removedShortcuts: number
  removedDirectories: number
  removedFiles: number
}

interface AppTraceProfile {
  id: string
  names: string[]
  processNames: string[]
  vendorRegistryKeys: string[]
  uninstallKeyNames: string[]
  runValueNames: string[]
  shortcutPatterns: RegExp[]
  externalDirs: () => string[]
}

function getAppProfiles(): Record<string, AppTraceProfile> {
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
  const docs = path.join(os.homedir(), 'Documents')

  return {
    'epic-games': {
      id: 'epic-games',
      names: ['Epic Games', 'EpicGamesLauncher', 'Epic Games Launcher'],
      processNames: [
        'EpicGamesLauncher.exe',
        'EpicWebHelper.exe',
        'EpicGamesUpdater.exe',
        'EOSOverlayRenderer-Win64-Shipping.exe',
        'EOSOverlayRenderer-Win32-Shipping.exe',
        'UnrealCEFSubProcess.exe'
      ],
      vendorRegistryKeys: [
        'HKCU\\Software\\Epic Games',
        'HKCU\\Software\\Classes\\com.epicgames.launcher'
      ],
      uninstallKeyNames: ['Epic Games Launcher', 'Epic Online Services'],
      runValueNames: ['EpicGamesLauncher', 'Epic Games Launcher'],
      shortcutPatterns: [/^epic\s*games/i],
      externalDirs: () => [
        path.join(localAppData, 'EpicGamesLauncher'),
        path.join(localAppData, 'EpicGames'),
        path.join(appData, 'Epic')
      ]
    },
    steam: {
      id: 'steam',
      names: ['Steam', 'Valve'],
      processNames: ['steam.exe', 'steamwebhelper.exe', 'steamservice.exe', 'GameOverlayUI.exe'],
      vendorRegistryKeys: [
        'HKCU\\Software\\Valve',
        'HKCU\\Software\\Wow6432Node\\Valve'
      ],
      uninstallKeyNames: ['Steam'],
      runValueNames: ['Steam'],
      shortcutPatterns: [/^steam(\.lnk|\.url)?$/i, /^valve$/i],
      externalDirs: () => [
        path.join(localAppData, 'Steam'),
        path.join(localAppData, 'SteamActiveProcess'),
        path.join(appData, 'Steam')
      ]
    },
    discord: {
      id: 'discord',
      names: ['Discord', 'Squirrel'],
      processNames: ['Discord.exe', 'Update.exe'],
      vendorRegistryKeys: [
        'HKCU\\Software\\Discord',
        'HKCU\\Software\\Classes\\Discord'
      ],
      uninstallKeyNames: ['Discord'],
      runValueNames: ['Discord', 'com.squirrel.Discord.Discord'],
      shortcutPatterns: [/^discord(\.lnk|\.url)?$/i, /^discord inc$/i, /^hammer & chisel/i],
      externalDirs: () => [
        path.join(localAppData, 'Discord'),
        path.join(localAppData, 'SquirrelTemp'),
        path.join(appData, 'discord')
      ]
    },
    vlc: {
      id: 'vlc',
      names: ['VLC', 'VideoLAN'],
      processNames: ['vlc.exe', 'vlc-cache-gen.exe'],
      vendorRegistryKeys: ['HKCU\\Software\\VideoLAN'],
      uninstallKeyNames: ['VLC media player'],
      runValueNames: ['VLC', 'VLC media player'],
      shortcutPatterns: [/^vlc/i, /^videolan$/i],
      externalDirs: () => [path.join(appData, 'vlc')]
    },
    '7zip': {
      id: '7zip',
      names: ['7-Zip', '7zFM'],
      processNames: ['7zFM.exe', '7zG.exe'],
      vendorRegistryKeys: ['HKCU\\Software\\7-Zip'],
      uninstallKeyNames: ['7-Zip'],
      runValueNames: ['7-Zip'],
      shortcutPatterns: [/^7-zip/i],
      externalDirs: () => [path.join(appData, '7-Zip'), path.join(localAppData, '7-Zip')]
    },
    notepadpp: {
      id: 'notepadpp',
      names: ['Notepad++'],
      processNames: ['notepad++.exe'],
      vendorRegistryKeys: ['HKCU\\Software\\Notepad++'],
      uninstallKeyNames: ['Notepad++'],
      runValueNames: ['Notepad++'],
      shortcutPatterns: [/^notepad\+\+/i],
      externalDirs: () => [path.join(appData, 'Notepad++')]
    },
    supertuxkart: {
      id: 'supertuxkart',
      names: ['SuperTuxKart'],
      processNames: ['supertuxkart.exe'],
      vendorRegistryKeys: ['HKCU\\Software\\SuperTuxKart'],
      uninstallKeyNames: ['SuperTuxKart'],
      runValueNames: ['SuperTuxKart'],
      shortcutPatterns: [/^supertuxkart/i],
      externalDirs: () => [
        path.join(appData, 'supertuxkart'),
        path.join(localAppData, 'supertuxkart')
      ]
    },
    openttd: {
      id: 'openttd',
      names: ['OpenTTD'],
      processNames: ['openttd.exe'],
      vendorRegistryKeys: ['HKCU\\Software\\OpenTTD'],
      uninstallKeyNames: ['OpenTTD'],
      runValueNames: ['OpenTTD'],
      shortcutPatterns: [/^openttd/i],
      externalDirs: () => [
        path.join(docs, 'OpenTTD'),
        path.join(appData, 'OpenTTD')
      ]
    },
    luanti: {
      id: 'luanti',
      names: ['Luanti', 'Minetest'],
      processNames: ['luanti.exe', 'minetest.exe'],
      vendorRegistryKeys: ['HKCU\\Software\\Minetest', 'HKCU\\Software\\Luanti'],
      uninstallKeyNames: ['Luanti', 'Minetest'],
      runValueNames: ['Luanti', 'Minetest'],
      shortcutPatterns: [/^luanti/i, /^minetest/i],
      externalDirs: () => [path.join(appData, 'Minetest'), path.join(appData, 'Luanti')]
    },
    supertux: {
      id: 'supertux',
      names: ['SuperTux'],
      processNames: ['supertux2.exe'],
      vendorRegistryKeys: ['HKCU\\Software\\SuperTux'],
      uninstallKeyNames: ['SuperTux'],
      runValueNames: ['SuperTux'],
      shortcutPatterns: [/^supertux/i],
      externalDirs: () => [path.join(appData, 'SuperTux'), path.join(localAppData, 'supertux2')]
    },
    endlesssky: {
      id: 'endlesssky',
      names: ['Endless Sky', 'EndlessSky'],
      processNames: ['Endless Sky.exe', 'EndlessSky.exe'],
      vendorRegistryKeys: ['HKCU\\Software\\Endless Sky'],
      uninstallKeyNames: ['Endless Sky'],
      runValueNames: ['Endless Sky'],
      shortcutPatterns: [/^endless\s*sky/i],
      externalDirs: () => [path.join(appData, 'endless-sky')]
    },
    roblox: {
      id: 'roblox',
      names: ['Roblox', 'RobloxPlayerBeta', 'ROBLOX Corporation'],
      processNames: [
        'RobloxPlayerBeta.exe',
        'RobloxPlayerLauncher.exe',
        'RobloxPlayerInstaller.exe',
        'RobloxCrashHandler.exe'
      ],
      vendorRegistryKeys: [
        'HKCU\\Software\\ROBLOX Corporation',
        'HKCU\\Software\\Classes\\roblox-player',
        'HKCU\\Software\\Classes\\roblox'
      ],
      uninstallKeyNames: ['roblox-player', 'Roblox Player'],
      runValueNames: ['Roblox', 'Roblox Player'],
      shortcutPatterns: [/^roblox/i],
      externalDirs: () => [
        path.join(localAppData, 'Roblox'),
        path.join(localAppData, 'Temp', 'Roblox'),
        path.join(appData, 'Roblox')
      ]
    },
    'obs-studio': {
      id: 'obs-studio',
      names: ['OBS Studio', 'obs64'],
      processNames: ['obs64.exe', 'obs-browser-page.exe', 'obs-ffmpeg-mux.exe'],
      vendorRegistryKeys: ['HKCU\\Software\\OBS Studio'],
      uninstallKeyNames: ['OBS Studio'],
      runValueNames: ['OBS Studio'],
      shortcutPatterns: [/^obs\s*studio/i],
      externalDirs: () => [path.join(appData, 'obs-studio')]
    },
    vscodium: {
      id: 'vscodium',
      names: ['VSCodium'],
      processNames: ['VSCodium.exe'],
      vendorRegistryKeys: ['HKCU\\Software\\VSCodium'],
      uninstallKeyNames: ['VSCodium'],
      runValueNames: ['VSCodium'],
      shortcutPatterns: [/^vscodium/i],
      externalDirs: () => [path.join(appData, 'VSCodium'), path.join(os.homedir(), '.vscode-oss')]
    },
    mgba: {
      id: 'mgba',
      names: ['mGBA'],
      processNames: ['mGBA.exe', 'mgba-sdl.exe'],
      vendorRegistryKeys: ['HKCU\\Software\\mGBA'],
      uninstallKeyNames: ['mGBA'],
      runValueNames: ['mGBA'],
      shortcutPatterns: [/^mgba/i],
      externalDirs: () => [path.join(appData, 'mGBA')]
    },
    melonds: {
      id: 'melonds',
      names: ['melonDS'],
      processNames: ['melonDS.exe'],
      vendorRegistryKeys: ['HKCU\\Software\\melonDS'],
      uninstallKeyNames: ['melonDS'],
      runValueNames: ['melonDS'],
      shortcutPatterns: [/^melonds/i],
      externalDirs: () => [path.join(appData, 'melonDS')]
    },
    snes9x: {
      id: 'snes9x',
      names: ['Snes9x'],
      processNames: ['snes9x-x64.exe', 'snes9x.exe'],
      vendorRegistryKeys: ['HKCU\\Software\\Snes9x'],
      uninstallKeyNames: ['Snes9x'],
      runValueNames: ['Snes9x'],
      shortcutPatterns: [/^snes9x/i],
      externalDirs: () => [path.join(appData, 'Snes9x')]
    },
    duckstation: {
      id: 'duckstation',
      names: ['DuckStation'],
      processNames: ['duckstation-qt-x64-ReleaseLTCG.exe', 'duckstation.exe'],
      vendorRegistryKeys: ['HKCU\\Software\\DuckStation'],
      uninstallKeyNames: ['DuckStation'],
      runValueNames: ['DuckStation'],
      shortcutPatterns: [/^duckstation/i],
      externalDirs: () => [path.join(docs, 'DuckStation'), path.join(appData, 'DuckStation')]
    },
    eden: {
      id: 'eden',
      names: ['Eden', 'eden-emu'],
      processNames: ['eden.exe', 'eden-cmd.exe'],
      vendorRegistryKeys: ['HKCU\\Software\\eden', 'HKCU\\Software\\Eden'],
      uninstallKeyNames: ['Eden'],
      runValueNames: ['Eden'],
      shortcutPatterns: [/^eden/i],
      externalDirs: () => [path.join(appData, 'eden'), path.join(localAppData, 'eden')]
    }
  }
}

function runPowerShellSilent(script: string): Promise<string> {
  return new Promise((resolve) => {
    const proc = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
      {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'ignore']
      }
    )
    let out = ''
    proc.stdout?.on('data', (chunk) => {
      out += chunk.toString()
    })
    proc.on('error', () => resolve(''))
    proc.on('close', () => resolve(out.trim()))
  })
}

function runCommandSilent(cmd: string, args: string[]): Promise<number> {
  return new Promise((resolve) => {
    const proc = spawn(cmd, args, {
      windowsHide: true,
      stdio: 'ignore'
    })
    proc.on('error', () => resolve(1))
    proc.on('close', (code) => resolve(code ?? 0))
  })
}

export class PortableHygieneEngine {
  private pathManager: PathManager

  constructor(pathManager: PathManager) {
    this.pathManager = pathManager
  }

  /**
   * Returns a dedicated per-app sandbox directory inside %LOCALAPPDATA%\EDU.RIP\sandbox\<id>
   * and constructs isolated environment variables so portable apps & games do not leak temp/config files.
   */
  public prepareSandboxEnvironment(
    id: string,
    mode: 'portable' | 'per-user' = 'portable',
    targetExePath?: string
  ): {
    sandboxRoot: string
    env: NodeJS.ProcessEnv
  } {
    const sandboxRoot = path.join(this.pathManager.getDataDir(), 'sandbox', id)
    const sandboxTemp = path.join(sandboxRoot, 'Temp')
    const sandboxRoaming = path.join(sandboxRoot, 'AppData', 'Roaming')
    const sandboxLocal = path.join(sandboxRoot, 'AppData', 'Local')

    fs.mkdirSync(sandboxTemp, { recursive: true })
    fs.mkdirSync(sandboxRoaming, { recursive: true })
    fs.mkdirSync(sandboxLocal, { recursive: true })
    fs.mkdirSync(path.join(sandboxLocal, 'Temp'), { recursive: true })

    // If Discord, pre-seed settings.json with OPEN_ON_STARTUP: false so it never registers startup items
    if (id === 'discord') {
      this.suppressDiscordStartupConfig()
    }

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      __COMPAT_LAYER: 'RunAsInvoker',
      TEMP: sandboxTemp,
      TMP: sandboxTemp
    }

    if (mode === 'portable') {
      env.APPDATA = sandboxRoaming
      env.LOCALAPPDATA = sandboxLocal
    }

    // Automatically inject PE-architecture-matched No-Admin DirectX Runtime DLLs onto PATH
    const dxRoot = path.join(this.pathManager.getRuntimesDir(), 'directx')
    const dxX64 = path.join(dxRoot, 'x64')
    const dxX86 = path.join(dxRoot, 'x86')
    if (fs.existsSync(dxX64) || fs.existsSync(dxX86)) {
      const detectedArch = targetExePath ? detectPeArchitecture(targetExePath) : null
      const preferredDxDir =
        detectedArch === 'x86'
          ? fs.existsSync(dxX86)
            ? dxX86
            : null
          : fs.existsSync(dxX64)
            ? dxX64
            : fs.existsSync(dxX86)
              ? dxX86
              : null
      if (preferredDxDir) {
        const currentPath = env.PATH || env.Path || ''
        const combined = currentPath ? `${preferredDxDir};${currentPath}` : preferredDxDir
        env.PATH = combined
        env.Path = combined
      }
    }

    return { sandboxRoot, env }
  }

  /**
   * Ensures Discord's settings.json explicitly disables Windows Startup ("OPEN_ON_STARTUP": false)
   */
  public suppressDiscordStartupConfig(): void {
    const appData = process.env.APPDATA
    if (!appData) return
    const discordConfigDirs = [
      path.join(appData, 'discord'),
      path.join(this.pathManager.getDataDir(), 'sandbox', 'discord', 'AppData', 'Roaming', 'discord')
    ]
    for (const dir of discordConfigDirs) {
      try {
        fs.mkdirSync(dir, { recursive: true })
        const settingsFile = path.join(dir, 'settings.json')
        let current: Record<string, unknown> = {}
        if (fs.existsSync(settingsFile)) {
          try {
            current = JSON.parse(fs.readFileSync(settingsFile, 'utf8'))
          } catch {
            current = {}
          }
        }
        current.OPEN_ON_STARTUP = false
        current.START_MINIMIZED = false
        fs.writeFileSync(settingsFile, JSON.stringify(current, null, 2), 'utf8')
      } catch {
        // Ignore write error if locked
      }
    }
  }

  /**
   * Enforces that installed apps:
   * 1. Cannot be sent to Windows Startup (HKCU Run, RunOnce, StartupApproved, and Startup folder)
   * 2. Cannot show in the Windows Installed Apps list (HKCU Uninstall keys & Start Menu / Desktop shortcuts)
   */
  public async enforceStartupAndInstalledListBlock(targetId?: string): Promise<HygieneSweepResult> {
    const profiles = getAppProfiles()
    const activeProfiles = targetId && profiles[targetId]
      ? [profiles[targetId]]
      : Object.values(profiles)

    this.suppressDiscordStartupConfig()

    let removedShortcuts = 0
    const appData = process.env.APPDATA || ''
    const userProfile = process.env.USERPROFILE || os.homedir()

    const shortcutDirs = [
      path.join(appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup'),
      path.join(appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
      path.join(userProfile, 'Desktop')
    ]

    for (const dir of shortcutDirs) {
      if (!fs.existsSync(dir)) continue
      try {
        const entries = await fs.promises.readdir(dir, { withFileTypes: true })
        for (const entry of entries) {
          const matched = activeProfiles.some((p) =>
            p.shortcutPatterns.some((rx) => rx.test(entry.name))
          )
          if (matched) {
            const fullPath = path.join(dir, entry.name)
            try {
              await fs.promises.rm(fullPath, { recursive: true, force: true })
              removedShortcuts++
            } catch {
              // Ignore locked
            }
          }
        }
      } catch {
        // Ignore directory read error
      }
    }

    // PowerShell script to scrub HKCU Startup (Run / RunOnce / StartupApproved)
    // and HKCU Uninstall keys so managed apps NEVER appear in Startup or Installed Apps
    const dataDirEscaped = this.pathManager.getDataDir().replace(/'/g, "''")
    const uninstallNames = activeProfiles.flatMap((p) => p.uninstallKeyNames)
    const runNames = activeProfiles.flatMap((p) => p.runValueNames)

    const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
$regKeysRemoved = 0
$regValsRemoved = 0
$dataRoot = '${dataDirEscaped}'
$uninstallTargets = @(${uninstallNames.map((n) => `'${n.replace(/'/g, "''")}'`).join(',')})
$runTargets = @(${runNames.map((n) => `'${n.replace(/'/g, "''")}'`).join(',')})

# 1. Remove from HKCU Startup (Run, RunOnce, StartupApproved)
$runPaths = @(
  'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
  'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\RunOnce',
  'HKCU:\\Software\\Wow6432Node\\Microsoft\\Windows\\CurrentVersion\\Run',
  'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run',
  'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\StartupFolder'
)
foreach ($rp in $runPaths) {
  if (Test-Path $rp) {
    $props = (Get-Item $rp).Property
    foreach ($prop in $props) {
      $val = [string](Get-ItemPropertyValue -Path $rp -Name $prop)
      $matchName = $false
      foreach ($rt in $runTargets) {
        if ($prop -like "*$rt*" -or $val -like "*$rt*") { $matchName = $true; break }
      }
      if ($matchName -or ($val -like "*$dataRoot*") -or ($val -like "*AppData\\Local\\Discord*") -or ($val -like "*AppData\\Local\\Steam*")) {
        Remove-ItemProperty -Path $rp -Name $prop -Force
        $regValsRemoved++
      }
    }
  }
}

# 2. Remove from HKCU Installed Apps list (CurrentVersion\\Uninstall)
$uninstallRoots = @(
  'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
  'HKCU:\\Software\\Wow6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall'
)
foreach ($ur in $uninstallRoots) {
  if (Test-Path $ur) {
    Get-ChildItem -Path $ur | ForEach-Object {
      $keyName = $_.PSChildName
      $props = Get-ItemProperty -Path $_.PSPath
      $disp = [string]$props.DisplayName
      $loc = [string]$props.InstallLocation
      $uninst = [string]$props.UninstallString
      $icon = [string]$props.DisplayIcon
      $shouldRemove = $false
      foreach ($ut in $uninstallTargets) {
        if ($keyName -eq $ut -or $disp -like "*$ut*") { $shouldRemove = $true; break }
      }
      if ($loc -like "*$dataRoot*" -or $uninst -like "*$dataRoot*" -or $icon -like "*$dataRoot*" -or $uninst -like "*AppData\\Local\\Discord*" -or $uninst -like "*AppData\\Local\\Steam*") {
        $shouldRemove = $true
      }
      if ($shouldRemove) {
        Remove-Item -Path $_.PSPath -Recurse -Force
        $regKeysRemoved++
      }
    }
  }
}
Write-Output "$regKeysRemoved,$regValsRemoved"
`

    const out = await runPowerShellSilent(psScript)
    const [rk = '0', rv = '0'] = out.split(',')

    return {
      removedRegistryKeys: parseInt(rk, 10) || 0,
      removedRegistryValues: parseInt(rv, 10) || 0,
      removedShortcuts,
      removedDirectories: 0,
      removedFiles: 0
    }
  }

  /**
   * Complete zero-trace wipe when an app or game is uninstalled (or during a full privacy sweep):
   * - Terminates lingering processes for that app/game
   * - Deletes installation directory, sandbox directory, external AppData caches, and downloaded installers
   * - Deletes vendor registry keys (HKCU\Software\Valve, Discord, VideoLAN, 7-Zip, Notepad++, etc.)
   * - Deletes HKCU Uninstall & Startup Run keys
   * - Scrubs per-user execution traces (MuiCache, AppCompatFlags, FeatureUsage, Recent items, and Prefetch if accessible)
   */
  public async wipeTargetTraces(
    targetId: string,
    options: {
      installDir?: string
      executablePath?: string
      killProcesses?: boolean
    } = {}
  ): Promise<HygieneSweepResult> {
    const profiles = getAppProfiles()
    const profile = profiles[targetId]
    const exeName = options.executablePath ? path.basename(options.executablePath) : ''
    const baseKeywords = profile
      ? [...profile.names, ...profile.processNames.map((p) => p.replace(/\.exe$/i, ''))]
      : [targetId, exeName.replace(/\.exe$/i, '')].filter(Boolean)

    // 1. Terminate running processes for this app/game so no files or registry keys are locked
    if (options.killProcesses !== false) {
      const procsToKill = new Set<string>(profile?.processNames || [])
      if (exeName && exeName.toLowerCase().endsWith('.exe')) {
        procsToKill.add(exeName)
      }
      for (const procName of procsToKill) {
        await runCommandSilent('taskkill.exe', ['/F', '/IM', procName, '/T'])
      }
    }

    // 2. Enforce Startup & Installed Apps list block first
    const baseSweep = await this.enforceStartupAndInstalledListBlock(targetId)
    let removedDirectories = 0
    let removedFiles = 0

    // 3. Delete installation directory, sandbox directory, and external AppData directories
    const dirsToDelete = new Set<string>()
    const sandboxDir = path.join(this.pathManager.getDataDir(), 'sandbox', targetId)
    dirsToDelete.add(sandboxDir)

    if (options.installDir) {
      const resolvedInstall = path.resolve(options.installDir)
      const appsRoot = path.resolve(this.pathManager.getAppsDir())
      const gamesRoot = path.resolve(this.pathManager.getGamesDir())
      if (
        (resolvedInstall.startsWith(appsRoot) && resolvedInstall !== appsRoot) ||
        (resolvedInstall.startsWith(gamesRoot) && resolvedInstall !== gamesRoot)
      ) {
        dirsToDelete.add(resolvedInstall)
      }
    }

    if (profile) {
      for (const extDir of profile.externalDirs()) {
        dirsToDelete.add(extDir)
      }
    }

    for (const dir of dirsToDelete) {
      if (dir && fs.existsSync(dir)) {
        try {
          await fs.promises.rm(dir, { recursive: true, force: true })
          removedDirectories++
        } catch {
          // Retry once after brief pause if process was just killed
          await new Promise((r) => setTimeout(r, 250))
          try {
            await fs.promises.rm(dir, { recursive: true, force: true })
            removedDirectories++
          } catch {
            // Ignore
          }
        }
      }
    }

    // 4. Delete downloaded installer archives in %LOCALAPPDATA%\EDU.RIP\downloads matching this target
    const dlDir = this.pathManager.getDownloadsDir()
    if (fs.existsSync(dlDir)) {
      try {
        const files = await fs.promises.readdir(dlDir)
        for (const f of files) {
          const lower = f.toLowerCase()
          const matchesTarget = baseKeywords.some(
            (kw) => kw.length >= 3 && lower.includes(kw.toLowerCase())
          )
          if (matchesTarget) {
            try {
              await fs.promises.rm(path.join(dlDir, f), { force: true })
              removedFiles++
            } catch {
              // Ignore
            }
          }
        }
      } catch {
        // Ignore
      }
    }

    // 5. Delete Recent items (.lnk) and Prefetch (.pf) files if accessible
    const appData = process.env.APPDATA || ''
    const winDir = process.env.SystemRoot || 'C:\\Windows'
    const traceFileDirs = [
      path.join(appData, 'Microsoft', 'Windows', 'Recent'),
      path.join(winDir, 'Prefetch')
    ]
    for (const tDir of traceFileDirs) {
      if (!fs.existsSync(tDir)) continue
      try {
        const entries = await fs.promises.readdir(tDir)
        for (const entry of entries) {
          const upper = entry.toUpperCase()
          const matches = baseKeywords.some(
            (kw) => kw.length >= 3 && upper.includes(kw.toUpperCase())
          )
          if (matches) {
            try {
              await fs.promises.rm(path.join(tDir, entry), { force: true })
              removedFiles++
            } catch {
              // Ignore permission error on system Prefetch if non-admin
            }
          }
        }
      } catch {
        // Ignore read error on protected folder
      }
    }

    // 6. Delete Vendor Registry Keys & HKCU Execution Trace Caches (MuiCache, AppCompatFlags, FeatureUsage)
    const vendorKeys = profile?.vendorRegistryKeys || []
    const installDirMatch = (options.installDir || path.join(this.pathManager.getDataDir(), 'apps', targetId)).replace(/'/g, "''")
    const keywordsPsArray = baseKeywords
      .filter((k) => k.length >= 3)
      .map((k) => `'${k.replace(/'/g, "''")}'`)
      .join(',')

    const vendorPsArray = vendorKeys
      .map((k) => `'${k.replace(/^HKCU\\/i, 'HKCU:\\').replace(/'/g, "''")}'`)
      .join(',')

    const psTraceScript = `
$ErrorActionPreference = 'SilentlyContinue'
$keysDeleted = 0
$valsDeleted = 0

# 1. Remove vendor registry trees (HKCU\\Software\\Valve, Discord, VideoLAN, 7-Zip, Notepad++, etc.)
$vendorPaths = @(${vendorPsArray})
foreach ($vp in $vendorPaths) {
  if ($vp -and (Test-Path $vp)) {
    Remove-Item -Path $vp -Recurse -Force
    $keysDeleted++
  }
}

# 2. Scrub per-user execution/compatibility trace caches referencing the app
$traceValuePaths = @(
  'HKCU:\\Software\\Microsoft\\Windows NT\\CurrentVersion\\AppCompatFlags\\Compatibility Assistant\\Store',
  'HKCU:\\Software\\Microsoft\\Windows NT\\CurrentVersion\\AppCompatFlags\\Layers',
  'HKCU:\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\Shell\\MuiCache',
  'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FeatureUsage\\AppSwitched',
  'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FeatureUsage\\ShowJumpView'
)
$kwList = @(${keywordsPsArray})
$targetDir = '${installDirMatch}'

foreach ($tp in $traceValuePaths) {
  if (Test-Path $tp) {
    $item = Get-Item -Path $tp
    foreach ($prop in $item.Property) {
      $shouldDel = $false
      if ($targetDir -and ($prop -like "*$targetDir*")) { $shouldDel = $true }
      if (-not $shouldDel) {
        foreach ($kw in $kwList) {
          if ($prop -like "*$kw*.exe*") { $shouldDel = $true; break }
        }
      }
      if ($shouldDel) {
        Remove-ItemProperty -Path $tp -Name $prop -Force
        $valsDeleted++
      }
    }
  }
}
Write-Output "$keysDeleted,$valsDeleted"
`
    const psOut = await runPowerShellSilent(psTraceScript)
    const [kd = '0', vd = '0'] = psOut.split(',')

    return {
      removedRegistryKeys: baseSweep.removedRegistryKeys + (parseInt(kd, 10) || 0),
      removedRegistryValues: baseSweep.removedRegistryValues + (parseInt(vd, 10) || 0),
      removedShortcuts: baseSweep.removedShortcuts,
      removedDirectories,
      removedFiles
    }
  }

  /**
   * Performs a global hygiene sweep across all EDU.RIP apps & games:
   * - Cleans all Startup (Run) and Installed Apps (Uninstall) registry entries
   * - Removes Desktop & Start Menu shortcuts created by child installers
   * - Scrubs HKCU execution trace caches (AppCompatFlags, MuiCache, FeatureUsage) for any path inside EDU.RIP
   * - Clears sandbox temporary directories
   */
  public async sweepAllTraces(installedAppIds: string[] = []): Promise<HygieneSweepResult> {
    const base = await this.enforceStartupAndInstalledListBlock()
    const profiles = getAppProfiles()

    // For any app that is NOT currently installed, also remove its vendor registry keys & external folders
    let extraKeys = 0
    let extraVals = 0
    let extraDirs = 0
    let extraFiles = 0

    for (const [id] of Object.entries(profiles)) {
      if (!installedAppIds.includes(id)) {
        const res = await this.wipeTargetTraces(id, { killProcesses: false })
        extraKeys += res.removedRegistryKeys
        extraVals += res.removedRegistryValues
        extraDirs += res.removedDirectories
        extraFiles += res.removedFiles
      }
    }

    // Also scrub any HKCU AppCompatFlags / MuiCache / FeatureUsage entry referencing %LOCALAPPDATA%\EDU.RIP
    const dataDirEscaped = this.pathManager.getDataDir().replace(/'/g, "''")
    const psGlobal = `
$ErrorActionPreference = 'SilentlyContinue'
$vals = 0
$dataRoot = '${dataDirEscaped}'
$tracePaths = @(
  'HKCU:\\Software\\Microsoft\\Windows NT\\CurrentVersion\\AppCompatFlags\\Compatibility Assistant\\Store',
  'HKCU:\\Software\\Microsoft\\Windows NT\\CurrentVersion\\AppCompatFlags\\Layers',
  'HKCU:\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\Shell\\MuiCache',
  'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FeatureUsage\\AppSwitched',
  'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FeatureUsage\\ShowJumpView'
)
foreach ($tp in $tracePaths) {
  if (Test-Path $tp) {
    $item = Get-Item -Path $tp
    foreach ($prop in $item.Property) {
      if ($prop -like "*$dataRoot*" -or $prop -like "*EDU.RIP*") {
        Remove-ItemProperty -Path $tp -Name $prop -Force
        $vals++
      }
    }
  }
}
Write-Output "$vals"
`
    const gOut = await runPowerShellSilent(psGlobal)
    extraVals += parseInt(gOut, 10) || 0

    return {
      removedRegistryKeys: base.removedRegistryKeys + extraKeys,
      removedRegistryValues: base.removedRegistryValues + extraVals,
      removedShortcuts: base.removedShortcuts,
      removedDirectories: base.removedDirectories + extraDirs,
      removedFiles: base.removedFiles + extraFiles
    }
  }
}
