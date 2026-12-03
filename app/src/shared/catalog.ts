import type {
  BrowserPortalSite,
  CloudGamingPlatformId,
  EmulatorId,
  InstallMethod,
  LocalizedText,
  MinecraftServerEntry,
  SocialPlatformId
} from './types'

export interface GameManifestDefinition {
  id: string
  title: string
  developer: string
  license: string
  website: string
  description: LocalizedText
  tags: string[]
  accentColor: string
  iconKey: string
  approxSizeLabel: string
  exeCandidates: string[]
  defaultArgs?: string
  resolverType: 'github-release' | 'openttd-cdn' | 'roblox-cdn'
  githubRepo?: string
  assetPattern?: string
}

export interface AppManifestDefinition {
  id: string
  name: string
  publisher: string
  website: string
  license: string
  category: string
  description: LocalizedText
  accentColor: string
  iconKey: string
  supportedMethods: InstallMethod[]
  preferredMethod: InstallMethod
  exeCandidates: string[]
  defaultArgs?: string
  resolverType:
    | 'epic-official'
    | 'discord-official'
    | 'steam-official'
    | 'vlc-official'
    | 'github-release'
  githubRepo?: string
  assetPattern?: string
}

export const PORTABLE_GAMES_MANIFEST: GameManifestDefinition[] = [
  {
    id: 'roblox',
    title: 'Roblox (Portable Player)',
    developer: 'Roblox Corporation',
    license: 'Freeware (Official CDN Packages)',
    website: 'https://www.roblox.com',
    description: {
      en: 'Zero-admin portable Roblox Player bootstrapper. Extracts official Roblox CDN client packages and WebView2 directly into your EDU.RIP vault with AppSettings.xml — no installer, no UAC prompt, and zero registry or startup traces.',
      'pt-PT':
        'Bootstrapper portátil do Roblox Player sem permissões de administrador. Extrai pacotes oficiais da CDN do Roblox diretamente para o cofre EDU.RIP sem instalador nem registos no sistema.'
    },
    tags: ['Multiplayer', 'Sandbox', 'Platform', 'Zero-Admin Portable'],
    accentColor: '#e11d48',
    iconKey: 'roblox',
    approxSizeLabel: '~215 MB',
    exeCandidates: ['RobloxPlayerBeta.exe'],
    defaultArgs: '--app',
    resolverType: 'roblox-cdn'
  },
  {
    id: 'supertuxkart',
    title: 'SuperTuxKart',
    developer: 'SuperTuxKart Team',
    license: 'GPL-3.0',
    website: 'https://supertuxkart.net',
    description: {
      en: 'Fast-paced 3D open-source arcade kart racer with diverse tracks, mascots, story mode, time trials and local/online multiplayer.',
      'pt-PT':
        'Jogo de corridas de karts 3D arcade de código aberto, repleto de pistas variadas, modo história, contrarrelógio e multijogador.'
    },
    tags: ['Racing', '3D', 'Multiplayer'],
    accentColor: '#f97316',
    iconKey: 'kart',
    approxSizeLabel: '~700 MB',
    exeCandidates: ['bin-64/supertuxkart.exe', 'bin/supertuxkart.exe', 'supertuxkart.exe'],
    resolverType: 'github-release',
    githubRepo: 'supertuxkart/stk-code',
    assetPattern: 'SuperTuxKart-.*-win\\.zip$'
  },
  {
    id: 'openttd',
    title: 'OpenTTD',
    developer: 'OpenTTD Team',
    license: 'GPL-2.0',
    website: 'https://www.openttd.org',
    description: {
      en: 'Business simulation classic where you build vast rail, road, sea and air transport networks across dynamic procedural worlds.',
      'pt-PT':
        'Clássico de simulação e gestão empresarial onde constrói redes ferroviárias, rodoviárias, marítimas e aéreas em mundos dinâmicos.'
    },
    tags: ['Strategy', 'Simulation', 'Tycoon'],
    accentColor: '#10b981',
    iconKey: 'train',
    approxSizeLabel: '~14 MB',
    exeCandidates: ['openttd.exe'],
    resolverType: 'openttd-cdn'
  },
  {
    id: 'luanti',
    title: 'Luanti (Minetest)',
    developer: 'Luanti Community',
    license: 'LGPL-2.1',
    website: 'https://www.luanti.org',
    description: {
      en: 'Lightweight open-source voxel game engine and sandbox platform supporting rich community voxel games, mods and multiplayer servers.',
      'pt-PT':
        'Motor de jogo voxel ligeiro e plataforma sandbox de código aberto com suporte para jogos da comunidade, mods e servidores multijogador.'
    },
    tags: ['Sandbox', 'Voxel', 'Moddable'],
    accentColor: '#3b82f6',
    iconKey: 'voxel',
    approxSizeLabel: '~32 MB',
    exeCandidates: ['bin/luanti.exe', 'bin/minetest.exe', 'luanti.exe', 'minetest.exe'],
    resolverType: 'github-release',
    githubRepo: 'luanti-org/luanti',
    assetPattern: 'luanti-.*-win64\\.zip$'
  },
  {
    id: 'supertux',
    title: 'SuperTux',
    developer: 'SuperTux Development Team',
    license: 'GPL-3.0',
    website: 'https://www.supertux.org',
    description: {
      en: 'Classic 2D side-scrolling jump-and-run platformer starring Tux through icy worlds, forest kingdoms and community add-on levels.',
      'pt-PT':
        'Jogo de plataformas 2D clássico protagonizado pelo Tux através de mundos gelados, florestas e níveis adicionais da comunidade.'
    },
    tags: ['Platformer', '2D', 'Arcade'],
    accentColor: '#06b6d4',
    iconKey: 'penguin',
    approxSizeLabel: '~185 MB',
    exeCandidates: ['bin/supertux2.exe', 'supertux2.exe'],
    resolverType: 'github-release',
    githubRepo: 'SuperTux/supertux',
    assetPattern: 'SuperTux-.*-win64-portable\\.zip$'
  },
  {
    id: 'endless-sky',
    title: 'Endless Sky',
    developer: 'Endless Sky Community',
    license: 'GPL-3.0',
    website: 'https://endless-sky.github.io',
    description: {
      en: '2D space trading, exploration and combat sandbox across hundreds of star systems with customisable ships and branching storylines.',
      'pt-PT':
        'Exploração espacial, comércio e combate 2D em centenas de sistemas estelares com naves personalizáveis e narrativas ramificadas.'
    },
    tags: ['Space', 'RPG', 'Sandbox'],
    accentColor: '#8b5cf6',
    iconKey: 'rocket',
    approxSizeLabel: '~150 MB',
    exeCandidates: ['Endless Sky.exe', 'EndlessSky.exe'],
    resolverType: 'github-release',
    githubRepo: 'endless-sky/endless-sky',
    assetPattern: 'EndlessSky-win64-.*\\.zip$'
  }
]

export const APPLICATIONS_MANIFEST: AppManifestDefinition[] = [
  {
    id: 'epic-games',
    name: 'Epic Games Launcher',
    publisher: 'Epic Games, Inc.',
    website: 'https://store.epicgames.com',
    license: 'Proprietary Freeware',
    category: 'Game Launcher',
    description: {
      en: 'Official Epic Games desktop storefront and launcher. Unpacked directly from the official MSI without msiexec or admin rights, with bundled VC++ & DirectX x64 DLLs side-loaded and -SkipBuildPatchPrereq enabled.',
      'pt-PT':
        'Loja e launcher oficial da Epic Games. Extraído diretamente do MSI oficial sem msiexec nem permissões de administrador, com DLLs VC++ e DirectX x64 incluídas e -SkipBuildPatchPrereq ativo.'
    },
    accentColor: '#e2e8f0',
    iconKey: 'epic',
    supportedMethods: ['portable'],
    preferredMethod: 'portable',
    exeCandidates: [
      'Epic Games/Launcher/Portal/Binaries/Win64/EpicGamesLauncher.exe',
      'Launcher/Portal/Binaries/Win64/EpicGamesLauncher.exe',
      'EpicGamesLauncher.exe'
    ],
    defaultArgs: '-SkipBuildPatchPrereq',
    resolverType: 'epic-official'
  },
  {
    id: 'steam',
    name: 'Steam',
    publisher: 'Valve Corporation',
    website: 'https://store.steampowered.com',
    license: 'Proprietary Freeware',
    category: 'Game Launcher',
    description: {
      en: 'Official Valve desktop gaming platform. Installs silently into %LOCALAPPDATA% in standard user mode (RunAsInvoker) and launches without requiring administrator elevation.',
      'pt-PT':
        'Plataforma oficial de jogos da Valve. Instala silenciosamente em %LOCALAPPDATA% em modo de utilizador padrão (RunAsInvoker) e inicia sem exigir permissões de administrador.'
    },
    accentColor: '#38bdf8',
    iconKey: 'gamepad',
    supportedMethods: ['per-user'],
    preferredMethod: 'per-user',
    exeCandidates: ['steam.exe'],
    resolverType: 'steam-official'
  },
  {
    id: 'discord',
    name: 'Discord',
    publisher: 'Discord Inc.',
    website: 'https://discord.com',
    license: 'Proprietary Freeware',
    category: 'Communication',
    description: {
      en: 'Voice, video and text communication client for gaming communities and friends. Uses official per-user installation in %LOCALAPPDATA% with zero admin rights.',
      'pt-PT':
        'Cliente de voz, vídeo e texto para comunidades de jogos e amigos. Utiliza a instalação oficial por utilizador em %LOCALAPPDATA% sem permissões de administrador.'
    },
    accentColor: '#5865F2',
    iconKey: 'discord',
    supportedMethods: ['per-user'],
    preferredMethod: 'per-user',
    exeCandidates: ['Update.exe', 'Discord.exe'],
    resolverType: 'discord-official'
  },
  {
    id: 'vlc',
    name: 'VLC Media Player',
    publisher: 'VideoLAN',
    website: 'https://www.videolan.org/vlc/',
    license: 'GPL-2.0',
    category: 'Media',
    description: {
      en: 'Free and open-source cross-platform multimedia player capable of playing virtually all video, audio and streaming formats portably.',
      'pt-PT':
        'Leitor multimédia gratuito e de código aberto capaz de reproduzir praticamente qualquer formato de vídeo, áudio ou transmissão de forma portátil.'
    },
    accentColor: '#ff8800',
    iconKey: 'vlc',
    supportedMethods: ['portable'],
    preferredMethod: 'portable',
    exeCandidates: ['vlc.exe'],
    resolverType: 'vlc-official'
  },
  {
    id: '7zip',
    name: '7-Zip',
    publisher: 'Igor Pavlov',
    website: 'https://www.7-zip.org',
    license: 'LGPL-2.1',
    category: 'Utilities',
    description: {
      en: 'High-compression file archiver supporting 7z, ZIP, RAR, TAR, GZ and XZ formats. Extracted portably without requiring administrator elevation.',
      'pt-PT':
        'Gestor de ficheiros comprimidos de elevada taxa de compressão (7z, ZIP, RAR, TAR, XZ). Extraído de forma portátil sem necessidade de administrador.'
    },
    accentColor: '#22c55e',
    iconKey: 'archive',
    supportedMethods: ['portable'],
    preferredMethod: 'portable',
    exeCandidates: ['7zFM.exe', '7zG.exe'],
    resolverType: 'github-release',
    githubRepo: 'ip7z/7zip',
    assetPattern: '^7z[0-9]+-x64\\.exe$'
  },
  {
    id: 'notepadpp',
    name: 'Notepad++',
    publisher: 'Don Ho',
    website: 'https://notepad-plus-plus.org',
    license: 'GPL-3.0',
    category: 'Productivity',
    description: {
      en: 'Fast, lightweight portable source code and text editor for Windows with syntax highlighting, tabs and plugin support.',
      'pt-PT':
        'Editor de código e texto portátil, rápido e leve para Windows com realce de sintaxe, separadores e suporte para extensões.'
    },
    accentColor: '#84cc16',
    iconKey: 'code',
    supportedMethods: ['portable'],
    preferredMethod: 'portable',
    exeCandidates: ['notepad++.exe'],
    resolverType: 'github-release',
    githubRepo: 'notepad-plus-plus/notepad-plus-plus',
    assetPattern: '^npp\\..*\\.portable\\.x64\\.zip$'
  },
  {
    id: 'obs-studio',
    name: 'OBS Studio (Portable)',
    publisher: 'OBS Project',
    website: 'https://obsproject.com',
    license: 'GPL-2.0',
    category: 'Recording & Streaming',
    description: {
      en: 'Open-source screen recorder and live streaming studio configured automatically in portable mode (portable_mode.txt) — zero admin rights and zero %APPDATA% leaks.',
      'pt-PT':
        'Gravador de ecrã e estúdio de transmissão de código aberto configurado automaticamente em modo portátil (portable_mode.txt) — sem administrador nem vestígios em %APPDATA%.'
    },
    accentColor: '#38bdf8',
    iconKey: 'video',
    supportedMethods: ['portable'],
    preferredMethod: 'portable',
    exeCandidates: ['bin/64bit/obs64.exe', 'obs64.exe'],
    defaultArgs: '--portable',
    resolverType: 'github-release',
    githubRepo: 'obsproject/obs-studio',
    assetPattern: '^OBS-Studio-.*-Windows-x64\\.zip$'
  },
  {
    id: 'vscodium',
    name: 'VSCodium (Portable)',
    publisher: 'VSCodium Community',
    website: 'https://vscodium.com',
    license: 'MIT',
    category: 'Developer Tools',
    description: {
      en: 'Telemetry-free, open-source VS Code distribution extracted with a self-contained portable data/ directory so extensions, themes, and settings travel cleanly in your vault.',
      'pt-PT':
        'Distribuição de código aberto do VS Code sem telemetria, extraída com pasta portátil data/ integrada para levar extensões e definições no cofre.'
    },
    accentColor: '#60a5fa',
    iconKey: 'code',
    supportedMethods: ['portable'],
    preferredMethod: 'portable',
    exeCandidates: ['VSCodium.exe'],
    resolverType: 'github-release',
    githubRepo: 'VSCodium/vscodium',
    assetPattern: '^VSCodium-win32-x64-.*\\.zip$'
  }
]

export interface EmulatorManifestDefinition {
  id: EmulatorId
  name: string
  consoleName: string
  consoleShort: string
  developer: string
  license: string
  website: string
  description: LocalizedText
  extensions: string[]
  accentColor: string
  approxSizeLabel: string
  exeCandidates: string[]
  portableMarkerFile?: string
  portableUserDir?: boolean
  releaseSource?: 'github' | 'forgejo'
  forgejoBaseUrl?: string
  githubRepo: string
  assetPattern: string
}

export const EMULATORS_MANIFEST: EmulatorManifestDefinition[] = [
  {
    id: 'eden',
    name: 'Eden',
    consoleName: 'Nintendo Switch',
    consoleShort: 'NSW',
    developer: 'Eden Emulator Team',
    license: 'GPL-3.0',
    website: 'https://git.eden-emu.dev/eden-emu/eden',
    description: {
      en: 'High-performance open-source Nintendo Switch emulator fetched directly from git.eden-emu.dev. Auto-configures a portable user/ directory inside your EDU.RIP vault for keys, saves, and NAND (bring your own legal dumps or open-source .nro homebrew).',
      'pt-PT':
        'Emulador de código aberto de Nintendo Switch transferido diretamente de git.eden-emu.dev. Configura automaticamente a pasta portátil user/ no cofre EDU.RIP para gravações e ficheiros .nsp/.xci/.nro.'
    },
    extensions: ['.nsp', '.xci', '.nro', '.nca', '.nso'],
    accentColor: '#f43f5e',
    approxSizeLabel: '~30 MB',
    exeCandidates: ['eden.exe', 'eden-cmd.exe'],
    portableUserDir: true,
    releaseSource: 'forgejo',
    forgejoBaseUrl: 'https://git.eden-emu.dev',
    githubRepo: 'eden-emu/eden',
    assetPattern: '^Eden-Windows-.*-amd64-msvc-standard\\.zip$'
  },
  {
    id: 'mgba',
    name: 'mGBA',
    consoleName: 'Game Boy Advance / GBC / GB',
    consoleShort: 'GBA',
    developer: 'endrift & mGBA Contributors',
    license: 'MPL-2.0',
    website: 'https://mgba.io',
    description: {
      en: 'Fast, cycle-accurate Game Boy Advance, Game Boy Color, and classic Game Boy emulator with save states, fast-forward, and portable config.',
      'pt-PT':
        'Emulador rápido e preciso de Game Boy Advance, Color e clássico com estados de gravação e configuração portátil.'
    },
    extensions: ['.gba', '.gb', '.gbc', '.zip'],
    accentColor: '#8b5cf6',
    approxSizeLabel: '~14 MB',
    exeCandidates: ['mGBA.exe', 'mgba-sdl.exe'],
    portableMarkerFile: 'portable.ini',
    githubRepo: 'mgba-emu/mgba',
    assetPattern: '^mGBA-.*-win64\\.7z$'
  },
  {
    id: 'melonds',
    name: 'melonDS',
    consoleName: 'Nintendo DS / DSi',
    consoleShort: 'NDS',
    developer: 'Arisotura & melonDS Team',
    license: 'GPL-3.0',
    website: 'https://melonds.kuribo64.net',
    description: {
      en: 'Modern high-accuracy Nintendo DS & DSi emulator featuring OpenGL upscaling, dual-screen layouts, local Wi-Fi, and portable save storage.',
      'pt-PT':
        'Emulador moderno de Nintendo DS e DSi com melhoria gráfica OpenGL, ecrã duplo e gravações portáteis.'
    },
    extensions: ['.nds', '.dsi', '.ids', '.zip'],
    accentColor: '#38bdf8',
    approxSizeLabel: '~19 MB',
    exeCandidates: ['melonDS.exe'],
    githubRepo: 'melonDS-emu/melonDS',
    assetPattern: '^melonDS-.*-windows-x86_64\\.zip$'
  },
  {
    id: 'snes9x',
    name: 'Snes9x',
    consoleName: 'Super Nintendo (SNES)',
    consoleShort: 'SNES',
    developer: 'Snes9x Team',
    license: 'Non-Commercial Open Source',
    website: 'https://www.snes9x.com',
    description: {
      en: 'Ultra-lightweight portable Super Nintendo Entertainment System emulator with crisp CRT shaders, rewind, and instant save slots.',
      'pt-PT':
        'Emulador portátil ultra-leve de Super Nintendo (SNES) com suporte para gravação instantânea e comandos.'
    },
    extensions: ['.sfc', '.smc', '.fig', '.swc', '.zip'],
    accentColor: '#a855f7',
    approxSizeLabel: '~5 MB',
    exeCandidates: ['snes9x-x64.exe', 'snes9x.exe'],
    githubRepo: 'snes9xgit/snes9x',
    assetPattern: '^snes9x-.*-win32-x64\\.zip$'
  },
  {
    id: 'duckstation',
    name: 'DuckStation',
    consoleName: 'PlayStation 1 (PSX)',
    consoleShort: 'PS1',
    developer: 'Stenzek',
    license: 'GPL-3.0',
    website: 'https://www.duckstation.org',
    description: {
      en: 'High-performance PlayStation 1 emulator with PGXP geometry correction, 4K upscaling, memory cards, and portable.txt zero-trace mode.',
      'pt-PT':
        'Emulador PlayStation 1 de alto desempenho com correção geométrica PGXP, melhoria de resolução e modo portátil portable.txt.'
    },
    extensions: ['.chd', '.cue', '.bin', '.iso', '.pbp', '.m3u'],
    accentColor: '#06b6d4',
    approxSizeLabel: '~74 MB',
    exeCandidates: [
      'duckstation-qt-x64-ReleaseLTCG.exe',
      'duckstation-nogui-x64-ReleaseLTCG.exe',
      'duckstation.exe'
    ],
    portableMarkerFile: 'portable.txt',
    githubRepo: 'stenzek/duckstation',
    assetPattern: '^duckstation-windows-x64-release\\.zip$'
  }
]

export const CLOUD_GAMING_CONFIG: Record<
  CloudGamingPlatformId,
  {
    id: CloudGamingPlatformId
    name: string
    homeUrl: string
    partition: string
    accentColor: string
    tagline: LocalizedText
  }
> = {
  geforcenow: {
    id: 'geforcenow',
    name: 'GeForce NOW',
    homeUrl: 'https://play.geforcenow.com',
    partition: 'persist:edurip-cloud-gfn',
    accentColor: '#76b900',
    tagline: {
      en: 'Stream your Steam, Epic & Ubisoft PC games from NVIDIA RTX cloud rigs',
      'pt-PT': 'Jogue a sua biblioteca Steam e Epic a partir de servidores NVIDIA RTX na nuvem'
    }
  },
  xcloud: {
    id: 'xcloud',
    name: 'Xbox Cloud Gaming',
    homeUrl: 'https://www.xbox.com/play',
    partition: 'persist:edurip-cloud-xcloud',
    accentColor: '#107c10',
    tagline: {
      en: 'Play Fortnite (free) & Xbox Game Pass titles directly in-browser with controller',
      'pt-PT': 'Jogue Fortnite gratuito e títulos Xbox Game Pass diretamente com comando'
    }
  },
  luna: {
    id: 'luna',
    name: 'Amazon Luna',
    homeUrl: 'https://luna.amazon.com',
    partition: 'persist:edurip-cloud-luna',
    accentColor: '#9146ff',
    tagline: {
      en: 'Low-latency cloud gaming for Prime & Ubisoft titles with zero local downloads',
      'pt-PT': 'Cloud gaming de baixa latência para títulos Prime e Ubisoft sem downloads'
    }
  }
}

export const DEFAULT_MINECRAFT_SERVERS: MinecraftServerEntry[] = [
  {
    id: 'srv-hypixel',
    name: 'Hypixel Network',
    host: 'mc.hypixel.net',
    port: 25565,
    editionNote: 'Microsoft Account • 1.8–1.21',
    addedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'srv-minemen',
    name: 'Minemen Club',
    host: 'minemen.club',
    port: 25565,
    editionNote: 'PvP Practice • 1.8–1.21',
    addedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'srv-2b2t',
    name: '2b2t Anarchy',
    host: '2b2t.org',
    port: 25565,
    editionNote: 'Classic Anarchy • 1.20+',
    addedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'srv-pikanetwork',
    name: 'PikaNetwork',
    host: 'play.pika-network.net',
    port: 25565,
    editionNote: 'Offline / Cracked Friendly • BedWars & SkyWars',
    addedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'srv-jartex',
    name: 'JartexNetwork',
    host: 'play.jartexnetwork.com',
    port: 25565,
    editionNote: 'Offline / Cracked Friendly • Minigames & Survival',
    addedAt: '2026-01-01T00:00:00.000Z'
  }
]

export interface RadioStationDefinition {
  id: string
  name: string
  genre: string
  streamUrl: string
  accentColor: string
}

export const RADIO_STATIONS: RadioStationDefinition[] = [
  {
    id: 'groovesalad',
    name: 'Groove Salad',
    genre: 'Lo-Fi / Ambient Chill',
    streamUrl: 'https://ice1.somafm.com/groovesalad-128-mp3',
    accentColor: '#38bdf8'
  },
  {
    id: 'vaporwaves',
    name: 'Vaporwaves',
    genre: 'Synthwave / Retro',
    streamUrl: 'https://ice1.somafm.com/vaporwaves-128-mp3',
    accentColor: '#f472b6'
  },
  {
    id: 'defcon',
    name: 'DEF CON Radio',
    genre: 'Cyber / Focus Beats',
    streamUrl: 'https://ice1.somafm.com/defcon-128-mp3',
    accentColor: '#34d399'
  },
  {
    id: 'fluid',
    name: 'Fluid Beats',
    genre: 'Instrumental Hip-Hop',
    streamUrl: 'https://ice1.somafm.com/fluid-128-mp3',
    accentColor: '#fbbf24'
  },
  {
    id: 'spacestation',
    name: 'Space Station',
    genre: 'Deep Space Ambient',
    streamUrl: 'https://ice1.somafm.com/spacestation-128-mp3',
    accentColor: '#818cf8'
  }
]

export const BROWSER_PORTAL_SITES: BrowserPortalSite[] = [
  {
    id: 'poki',
    name: 'Poki',
    url: 'https://poki.com',
    accentColor: '#00c6ff',
    tagline: {
      en: 'Instant play HTML5 & WebGL arcade hits',
      'pt-PT': 'Jogos instantâneos HTML5 e WebGL no navegador'
    }
  },
  {
    id: 'crazygames',
    name: 'CrazyGames',
    url: 'https://www.crazygames.com',
    accentColor: '#7c3aed',
    tagline: {
      en: 'Multiplayer 3D action, io & racing browser games',
      'pt-PT': 'Jogos 3D multijogador, ação, .io e corridas'
    }
  },
  {
    id: 'itchio',
    name: 'itch.io',
    url: 'https://itch.io/games/html5',
    accentColor: '#fa5c5c',
    tagline: {
      en: 'Creative indie web games from independent developers',
      'pt-PT': 'Jogos indie criativos de programadores independentes'
    }
  },
  {
    id: 'gamepix',
    name: 'GamePix',
    url: 'https://www.gamepix.com',
    accentColor: '#f59e0b',
    tagline: {
      en: 'Casual puzzles, sports & classic web games',
      'pt-PT': 'Puzzles casuais, desporto e clássicos da web'
    }
  }
]

export const SOCIAL_PLATFORM_CONFIG: Record<
  SocialPlatformId,
  {
    id: SocialPlatformId
    name: string
    homeUrl: string
    partition: string
    accentColor: string
  }
> = {
  discord: {
    id: 'discord',
    name: 'Discord Web',
    homeUrl: 'https://discord.com/app',
    partition: 'persist:edurip-social-discord',
    accentColor: '#5865F2'
  },
  instagram: {
    id: 'instagram',
    name: 'Instagram',
    homeUrl: 'https://www.instagram.com',
    partition: 'persist:edurip-social-instagram',
    accentColor: '#E1306C'
  },
  facebook: {
    id: 'facebook',
    name: 'Facebook',
    homeUrl: 'https://www.facebook.com',
    partition: 'persist:edurip-social-facebook',
    accentColor: '#1877F2'
  },
  youtube: {
    id: 'youtube',
    name: 'YouTube',
    homeUrl: 'https://www.youtube.com',
    partition: 'persist:edurip-social-youtube',
    accentColor: '#FF0000'
  }
}
