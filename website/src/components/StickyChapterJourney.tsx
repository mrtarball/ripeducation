import {
  ArrowUpRight,
  Cpu,
  EyeOff,
  Gamepad2,
  Layers,
  ShieldCheck,
  Sparkles
} from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'

export interface JourneySlide {
  label: string
  src: string
  caption: string
}

export interface JourneyAct {
  id: string
  num: string
  shortLabel: string
  eyebrow: string
  title: string
  accent: string
  summary: string
  specs: string[]
  icon: React.FC<{ size?: number; className?: string }>
  slides: JourneySlide[]
}

const ACTS: JourneyAct[] = [
  {
    id: 'act-launchers',
    num: '01',
    shortLabel: 'Launchers',
    eyebrow: 'ZERO-ADMIN DEPLOYMENT',
    title: 'Epic Games, Roblox & DirectX — Without a Single UAC Prompt.',
    accent: '#38bdf8',
    summary:
      'EDU.RIP unpacks official Epic Games MSI cabinets via read-only msi.dll + 7za, bootstraps official Roblox CDN packages with MD5 verification, and side-loads June 2010 DirectX x64/x86 DLLs automatically via PE-matched PATH.',
    specs: ['msi.dll Read-Only Unpacker', 'Roblox CDN 6-Worker Sync', 'No-Admin DirectX CABs'],
    icon: Cpu,
    slides: [
      {
        label: 'Epic Games + DirectX',
        src: '/screenshots/epic-directx.png',
        caption: 'Epic Games Launcher & No-Admin DirectX Runtime running portably in Applications'
      },
      {
        label: 'Portable Roblox',
        src: '/screenshots/roblox-portable.png',
        caption: 'Zero-Admin Roblox CDN Bootstrapper with isolated sandbox execution'
      }
    ]
  },
  {
    id: 'act-minecraft',
    num: '02',
    shortLabel: 'Minecraft',
    eyebrow: 'MINECRAFT STUDIO BAY',
    title: 'Modrinth, CurseForge, Shaders & Live TCP Servers — All Native.',
    accent: '#34d399',
    summary:
      'Boot Offline UUID v3 or Microsoft OAuth with auto-provisioned Eclipse Temurin JREs. Browse & install Modrinth (.mrpack), CurseForge (manifest.json), Iris/OptiFine Shaders, ping live servers over TCP SLP, Direct Join, and zip worlds to USB.',
    specs: ['Modrinth v2 + CurseForge v1', 'Live TCP SLP Ping + Direct Join', '1-Click World .ZIP Backups'],
    icon: Layers,
    slides: [
      {
        label: 'Live Server Browser',
        src: '/screenshots/minecraft-servers-ping.png',
        caption: 'Native VarInt TCP Server List Ping (Hypixel, PikaNetwork) & Direct Join'
      },
      {
        label: 'CurseForge Modpacks',
        src: '/screenshots/curseforge-modpacks.png',
        caption: 'CurseForge API v1 browser with 8-worker installer & Modrinth SHA-1 fallback'
      }
    ]
  },
  {
    id: 'act-emulation',
    num: '03',
    shortLabel: 'Emulation',
    eyebrow: 'SWITCH, RETRO & CLOUD',
    title: 'Eden Switch, GBA, DS, PS1 & RTX Cloud Gaming in One Vault.',
    accent: '#ff4d6d',
    summary:
      'Bootstrap Eden (git.eden-emu.dev) for Nintendo Switch alongside mGBA, melonDS, Snes9x, and DuckStation. Fetch 1,200+ legal open-source Switch .nro & GBA homebrew titles locally, import USB ROMs, or stream GeForce NOW, Xbox Cloud & Luna.',
    specs: ['Eden Nintendo Switch (user/)', 'Client-Side Homebrew Fetcher', 'GeForce NOW • xCloud • Luna'],
    icon: Gamepad2,
    slides: [
      {
        label: 'Eden + Homebrew Store',
        src: '/screenshots/eden-homebrew-library.png',
        caption: 'Client-side legal Switch (.nro) & GBA/GBC/GB open-source homebrew library'
      },
      {
        label: 'Emulators & Cloud',
        src: '/screenshots/retro-emulators-cloud.png',
        caption: 'Zero-admin retro bootstrappers, USB ROM vault & Cloud Gaming launcher'
      }
    ]
  },
  {
    id: 'act-stealth',
    num: '04',
    shortLabel: 'Ghost Mode',
    eyebrow: 'GHOST PROTOCOL & STEALTH',
    title: 'Screen-Share Proof, Instant Boss Key & Zero-Trace Sandbox.',
    accent: '#f59e0b',
    summary:
      'Protected by native Windows WDA_EXCLUDEFROMCAPTURE so EDU.RIP is completely invisible in Discord, Zoom, Teams, and OBS shares. Hit Ctrl+Shift+Q for an instant CS204 Study Notes camouflage screen, run off USB, enable DoH/Proxy, or Nuke clean.',
    specs: ['WDA_EXCLUDEFROMCAPTURE On', 'Ctrl+Shift+Q Boss Key', 'USB Mode + DoH + One-Click Nuke'],
    icon: EyeOff,
    slides: [
      {
        label: 'Screen-Share Proof',
        src: '/screenshots/screenshare-proof.png',
        caption: 'Native WDA_EXCLUDEFROMCAPTURE toggle (enabled by default) & Boss Key controls'
      },
      {
        label: 'Boss Key Camouflage',
        src: '/screenshots/bosskey-camouflage.png',
        caption: 'Instant academic study notes cover screen that silences all webviews & radio'
      },
      {
        label: 'USB + DoH + Proxy',
        src: '/screenshots/settings-usb-doh-bosskey.png',
        caption: 'USB-Relative Portable Mode, Cloudflare/Quad9 DoH & SOCKS5/HTTP Proxy'
      }
    ]
  },
  {
    id: 'act-glass',
    num: '05',
    shortLabel: 'Liquid Glass',
    eyebrow: 'LIQUID GLASS, AUDIO & RPC',
    title: '6 Glassmorphic Finishes, Live Radio Deck & Native Discord RPC.',
    accent: '#818cf8',
    summary:
      'Switch between 6 VisionOS/iPhone Liquid Glass themes and 7 GPU/Canvas animated backgrounds. Listen to 5 ad-free SomaFM channels or local MP3s, capture crisp PNGs to your vault, stream CineJoy ad-free via uBlock Lite, and broadcast live Discord Rich Presence.',
    specs: ['6 Liquid Glass + 7 Backdrops', 'Native Named-Pipe Discord RPC', 'Audio Deck + Screenshot Vault'],
    icon: Sparkles,
    slides: [
      {
        label: 'Captures + Audio Deck',
        src: '/screenshots/captures-audio-deck.png',
        caption: 'Native Screenshot Vault & floating ad-free SomaFM + local MP3 Audio Deck'
      },
      {
        label: 'Discord Rich Presence',
        src: '/screenshots/discord-rpc.png',
        caption: 'Zero-dependency Windows named-pipe Discord RPC with live profile preview'
      },
      {
        label: 'Liquid Glass Picker',
        src: '/screenshots/solar-glass-settings.png',
        caption: 'Solar Glass + Aurora Ribbons with live theme & animated background studio'
      }
    ]
  }
]

interface Props {
  onInspectImage: (img: { src: string; caption: string; title: string }) => void
}

export const StickyChapterJourney: React.FC<Props> = ({ onInspectImage }) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [rawProgress, setRawProgress] = useState(0)
  const [slideOverride, setSlideOverride] = useState<Record<string, number>>({})

  useEffect(() => {
    let raf = 0
    const update = () => {
      const el = containerRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight)
      const p = Math.max(0, Math.min(1, -rect.top / scrollable))
      setRawProgress(p)
    }

    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(update)
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const actCount = ACTS.length
  const scaled = rawProgress * actCount
  const activeIdx = Math.min(actCount - 1, Math.floor(scaled))
  const localProgress = Math.max(0, Math.min(1, scaled - activeIdx))
  const activeAct = ACTS[activeIdx]
  const activeSlideIdx = slideOverride[activeAct.id] ?? 0
  const activeSlide = activeAct.slides[activeSlideIdx] || activeAct.slides[0]
  const Icon = activeAct.icon

  const jumpToAct = (idx: number) => {
    const el = containerRef.current
    if (!el) return
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight)
    const targetTop =
      window.scrollY + el.getBoundingClientRect().top + ((idx + 0.12) / actCount) * scrollable
    window.scrollTo({ top: targetTop, behavior: 'smooth' })
  }

  // Smooth kinetic 3D tilt driven by intra-act scroll progress
  const tiltY = (0.5 - localProgress) * 6.5
  const tiltX = (localProgress - 0.5) * 3.2
  const zoom = 0.97 + Math.sin(localProgress * Math.PI) * 0.035

  return (
    <section
      id="journey"
      ref={containerRef}
      className="relative"
      style={{ height: `${actCount * 96}vh` }}
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden flex flex-col justify-center">
        {/* Dynamic Act Ambient Light Wash */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none transition-all duration-700"
          style={{
            background: `radial-gradient(62% 58% at 72% 48%, ${activeAct.accent}22 0%, rgba(4, 5, 8, 0) 70%)`
          }}
        />

        <div className="relative z-10 max-w-[1280px] w-full mx-auto px-5 sm:px-8 lg:px-12 py-8">
          {/* Top Chapter Progress Strip */}
          <div className="flex items-center justify-between gap-4 mb-6 lg:mb-10">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {ACTS.map((act, idx) => {
                const isActive = idx === activeIdx
                const isPast = idx < activeIdx
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => jumpToAct(idx)}
                    data-cursor="CHAPTER"
                    className={`group flex items-center gap-2 px-3 py-1.5 rounded-full border text-[11px] font-mono-tech transition-all duration-300 cursor-pointer shrink-0 ${
                      isActive
                        ? 'bg-white/10 border-white/30 text-white'
                        : 'bg-white/[0.02] border-white/10 text-[#6e7d96] hover:text-white hover:border-white/25'
                    }`}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full transition-colors"
                      style={{
                        backgroundColor: isActive
                          ? act.accent
                          : isPast
                            ? 'rgba(255,255,255,0.45)'
                            : 'rgba(255,255,255,0.18)'
                      }}
                    />
                    <span>{act.num}</span>
                    <span className="hidden sm:inline uppercase">{act.shortLabel}</span>
                  </button>
                )
              })}
            </div>

            <div className="hidden md:flex items-center gap-3 font-mono-tech text-[11px] text-[#7c8ba4]">
              <span>ACT {activeAct.num} / 05</span>
              <div className="w-28 h-[2px] bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full transition-all duration-150 rounded-full"
                  style={{
                    width: `${Math.round(rawProgress * 100)}%`,
                    backgroundColor: activeAct.accent
                  }}
                />
              </div>
            </div>
          </div>

          {/* Main 12-Col Theatrical Stage */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Narrative Column */}
            <div className="lg:col-span-5 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/12 bg-white/[0.03] font-mono-tech text-[11px] tracking-widest uppercase">
                <Icon size={13} className="shrink-0" />
                <span style={{ color: activeAct.accent }}>{activeAct.eyebrow}</span>
              </div>

              <h2
                key={activeAct.id}
                className="font-monument font-extrabold text-3xl sm:text-4xl xl:text-[44px] leading-[1.04] text-[#f4f7fb] transition-all duration-500"
              >
                {activeAct.title}
              </h2>

              <p className="text-sm sm:text-[15px] text-[#9aa7bd] leading-relaxed">
                {activeAct.summary}
              </p>

              {/* Spec Chips */}
              <div className="flex flex-wrap gap-2 pt-1">
                {activeAct.specs.map((spec) => (
                  <span
                    key={spec}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0d121d]/90 border border-white/10 font-mono-tech text-[11px] text-[#dce5f4]"
                  >
                    <ShieldCheck size={12} style={{ color: activeAct.accent }} />
                    <span>{spec}</span>
                  </span>
                ))}
              </div>

              {/* Sub-view Slide Selector inside Current Act */}
              {activeAct.slides.length > 1 && (
                <div className="pt-2 flex flex-wrap items-center gap-2">
                  <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[#68778f] mr-1">
                    LIVE CAPTURE:
                  </span>
                  {activeAct.slides.map((sl, sIdx) => (
                    <button
                      key={sl.label}
                      type="button"
                      onClick={() =>
                        setSlideOverride((prev) => ({ ...prev, [activeAct.id]: sIdx }))
                      }
                      data-cursor="VIEW"
                      className={`px-3 py-1 rounded-md text-xs font-medium border transition-all cursor-pointer ${
                        sIdx === activeSlideIdx
                          ? 'bg-white text-[#040508] border-white font-semibold'
                          : 'bg-white/[0.03] text-[#9aa7bd] border-white/10 hover:text-white hover:border-white/25'
                      }`}
                    >
                      {sl.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right 3D Perspective Hardware Frame */}
            <div className="lg:col-span-7" style={{ perspective: '1400px' }}>
              <div
                onClick={() =>
                  onInspectImage({
                    src: activeSlide.src,
                    caption: activeSlide.caption,
                    title: `${activeAct.eyebrow} — ${activeSlide.label}`
                  })
                }
                data-cursor="INSPECT"
                className="glass-bezel rounded-2xl p-2.5 sm:p-3 cursor-pointer group transition-transform duration-300 ease-out"
                style={{
                  transform: `rotateY(${tiltY.toFixed(2)}deg) rotateX(${tiltX.toFixed(2)}deg) scale(${zoom.toFixed(3)})`
                }}
              >
                {/* Chrome Bezel Header */}
                <div className="flex items-center justify-between px-3 py-2 mb-2 rounded-xl bg-black/45 border border-white/8">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{
                        backgroundColor: activeAct.accent,
                        boxShadow: `0 0 10px ${activeAct.accent}`
                      }}
                    />
                    <span className="font-mono-tech text-[11px] text-[#dce5f4] truncate">
                      EDU.RIP // {activeSlide.label}
                    </span>
                  </div>
                  <span className="font-mono-tech text-[10px] text-[#7c8ba4] flex items-center gap-1 group-hover:text-white transition-colors">
                    <span>FULLSCREEN</span>
                    <ArrowUpRight size={12} />
                  </span>
                </div>

                {/* Live Real App Screenshot */}
                <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-[#05070c] border border-white/10">
                  <img
                    key={activeSlide.src}
                    src={activeSlide.src}
                    alt={activeSlide.caption}
                    className="w-full h-full object-cover object-top transition-all duration-700 group-hover:scale-[1.02]"
                  />
                  {/* Subtle scanline sheen */}
                  <div
                    aria-hidden="true"
                    className="scan-beam absolute inset-x-0 h-20 pointer-events-none opacity-25"
                    style={{
                      background: `linear-gradient(180deg, transparent, ${activeAct.accent}44, transparent)`
                    }}
                  />
                </div>

                <div className="px-2 pt-2.5 pb-1 flex items-center justify-between gap-3">
                  <p className="text-xs text-[#9aa7bd] truncate">{activeSlide.caption}</p>
                  <span className="font-mono-tech text-[10px] text-[#5d6a80] shrink-0">
                    REAL CAPTURE
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
