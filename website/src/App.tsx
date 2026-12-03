import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUpRight,
  Check,
  Copy,
  Cpu,
  Globe,
  HardDrive,
  Radio,
  ShieldCheck,
  Sparkles,
  Trash2,
  Usb,
  X
} from 'lucide-react'
import React, { useEffect, useState } from 'react'
import { HeroMonolithCanvas } from './components/HeroMonolithCanvas'
import { HeroVisualDeck } from './components/HeroVisualDeck'
import { HorizontalGlassShowcase } from './components/HorizontalGlassShowcase'
import { InteractiveLabs } from './components/InteractiveLabs'
import {
  ChapterAnchor,
  EduRipEmblem,
  KineticCursor,
  MagneticButton,
  RevealText,
  ScrollTelemetryRail
} from './components/KineticPrimitives'
import { StickyChapterJourney } from './components/StickyChapterJourney'

const PORTABLE_EXE_URL = '/downloads/EDU.RIP-Portable-1.0.0.exe'
const PORTABLE_EXE_MB = '89.8 MB'
const PORTABLE_EXE_SHA256 =
  '73423549e548253e5d86e09577050011a176100805fa29f6ef91360fda7f6ebe'

const CHAPTERS: ChapterAnchor[] = [
  { id: 'hero', index: '00', label: 'Monolith' },
  { id: 'journey', index: '01', label: 'Journey' },
  { id: 'glass-gallery', index: '02', label: 'Liquid Glass' },
  { id: 'ghost-lab', index: '03', label: 'Ghost Lab' },
  { id: 'architecture', index: '04', label: 'Specs' },
  { id: 'download', index: '05', label: 'Vault' }
]

const MARQUEE_ITEMS = [
  'ZERO UAC PROMPTS',
  'SCREEN-SHARE PROOF (WDA_EXCLUDEFROMCAPTURE)',
  'EDEN NINTENDO SWITCH',
  'EPIC GAMES + NO-ADMIN DIRECTX',
  'PORTABLE ROBLOX CDN',
  'MODRINTH + CURSEFORGE + SHADERS',
  'USB DRIVE-RELATIVE MODE',
  '6 LIQUID GLASS THEMES',
  'ONE-CLICK FULL NUKE'
]

const ARCHITECTURE_PILLARS = [
  {
    icon: Cpu,
    accent: '#38bdf8',
    code: 'SYS // 01',
    title: 'MSI-less & DirectX Side-Loading',
    body: 'Extracts Epic Games cabinets directly with read-only msi.dll + 7za without msiexec. Inspects PE headers on launch to inject architecture-matched June 2010 DirectX x64/x86 DLLs.',
    span: 'lg:col-span-7'
  },
  {
    icon: Usb,
    accent: '#34d399',
    code: 'SYS // 02',
    title: 'True Plug-and-Play USB Mode',
    body: 'Keep your entire games, worlds, emulators, ROMs & saves inside .\\EDU.RIP-Data next to the .exe. Auto-detected via portable.marker on any Windows PC.',
    span: 'lg:col-span-5'
  },
  {
    icon: Globe,
    accent: '#818cf8',
    code: 'SYS // 03',
    title: 'Encrypted DoH & Session Proxy',
    body: 'Switch to Cloudflare 1.1.1.1, Google 8.8.8.8, Quad9, or custom DNS-over-HTTPS plus SOCKS5/HTTP proxy routing across every embedded browser & cloud partition.',
    span: 'lg:col-span-4'
  },
  {
    icon: Radio,
    accent: '#5865F2',
    code: 'SYS // 04',
    title: 'Native Discord IPC Pipe',
    body: 'Zero-dependency binary framing over \\\\?\\pipe\\discord-ipc-0..9 with live game, modpack, emulator, download & embedded activity tracking.',
    span: 'lg:col-span-4'
  },
  {
    icon: Trash2,
    accent: '#ff4d6d',
    code: 'SYS // 05',
    title: 'Zero-Trace Hygiene & Nuke',
    body: 'Blocks Windows Startup & Installed Apps registration automatically. Scrubs vendor HKCU keys, shortcuts & MuiCache — or wipe everything cleanly in one click.',
    span: 'lg:col-span-4'
  },
  {
    icon: HardDrive,
    accent: '#f59e0b',
    code: 'SYS // 06',
    title: 'Portable App Vault + uBlock Lite MV3',
    body: '1-click portable OBS Studio, VSCodium, VLC, 7-Zip, Notepad++, Steam & Discord alongside isolated CineJoy Streaming & Web Arcades shielded by MV3 uBlock Origin Lite.',
    span: 'lg:col-span-12'
  }
]

export const App: React.FC = () => {
  const [curtainDone, setCurtainDone] = useState(false)
  const [bootPct, setBootPct] = useState(0)
  const [pageProgress, setPageProgress] = useState(0)
  const [heroProgress, setHeroProgress] = useState(0)
  const [activeChapter, setActiveChapter] = useState('hero')
  const [copiedSha, setCopiedSha] = useState(false)
  const [lightbox, setLightbox] = useState<{ src: string; caption: string; title: string } | null>(
    null
  )

  // Brief choreographed vault-shutter intro
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setBootPct(100)
      setCurtainDone(true)
      return
    }
    const start = performance.now()
    const duration = 680
    let raf = 0
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setBootPct(Math.round(eased * 100))
      if (p < 1) {
        raf = requestAnimationFrame(step)
      } else {
        setTimeout(() => setCurtainDone(true), 120)
      }
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [])

  // Global scroll progress & active chapter tracker
  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const y = window.scrollY
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
        setPageProgress(Math.max(0, Math.min(1, y / maxScroll)))
        setHeroProgress(Math.max(0, Math.min(1, y / Math.max(1, window.innerHeight))))

        let current = CHAPTERS[0].id
        for (const ch of CHAPTERS) {
          const el = document.getElementById(ch.id)
          if (!el) continue
          if (el.getBoundingClientRect().top <= window.innerHeight * 0.4) {
            current = ch.id
          }
        }
        setActiveChapter(current)
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  // Close lightbox on Escape
  useEffect(() => {
    if (!lightbox) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightbox])

  const copyChecksum = async () => {
    try {
      await navigator.clipboard.writeText(PORTABLE_EXE_SHA256)
      setCopiedSha(true)
      setTimeout(() => setCopiedSha(false), 2000)
    } catch {
      // Ignore
    }
  }

  return (
    <div className="min-h-screen bg-[#040508] text-[#f4f7fb] relative">
      {/* Cinema Film Grain + Magnetic Cursor + Scroll Rail */}
      <div className="cinema-grain" aria-hidden="true" />
      <KineticCursor />
      <ScrollTelemetryRail
        chapters={CHAPTERS}
        activeId={activeChapter}
        pageProgress={pageProgress}
      />

      {/* Vault Shutter Preloader Curtain */}
      <div
        aria-hidden={curtainDone}
        className={`curtain-panel fixed inset-0 z-[100] bg-[#040508] flex flex-col items-center justify-center gap-5 pointer-events-none ${
          curtainDone ? '-translate-y-full opacity-0' : 'translate-y-0 opacity-100'
        }`}
      >
        <EduRipEmblem size={46} />
        <div className="font-mono-tech text-xs tracking-[0.28em] text-[#9aa7bd]">
          INITIALIZING ZERO-ADMIN VAULT // {String(bootPct).padStart(3, '0')}%
        </div>
        <div className="w-44 h-[2px] bg-white/10 overflow-hidden rounded-full">
          <div
            className="h-full bg-[#38bdf8] transition-all duration-75"
            style={{ width: `${bootPct}%` }}
          />
        </div>
      </div>

      {/* Minimal Floating Editorial Navbar */}
      <header className="fixed top-4 inset-x-0 z-50 px-4 sm:px-8 pointer-events-none">
        <div className="max-w-[1380px] mx-auto flex items-center justify-between gap-4">
          <a
            href="#hero"
            data-cursor="TOP"
            className="pointer-events-auto inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-[#090c14]/78 backdrop-blur-xl border border-white/12 shadow-lg hover:border-[#38bdf8]/45 transition-colors"
          >
            <EduRipEmblem size={24} />
            <span className="font-monument font-extrabold text-sm tracking-tight">EDU.RIP</span>
            <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded-full bg-[#38bdf8]/15 text-[#38bdf8] border border-[#38bdf8]/30">
              v1.0
            </span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="pointer-events-auto hidden md:flex items-center gap-1 px-2 py-1.5 rounded-full bg-[#090c14]/78 backdrop-blur-xl border border-white/12 shadow-lg"
          >
            {[
              { href: '#journey', label: 'Journey' },
              { href: '#glass-gallery', label: 'Liquid Glass' },
              { href: '#ghost-lab', label: 'Ghost Lab' },
              { href: '#architecture', label: 'Architecture' }
            ].map((link) => (
              <a
                key={link.href}
                href={link.href}
                data-cursor="GO"
                className="px-3.5 py-1.5 rounded-full text-xs font-medium text-[#9aa7bd] hover:text-white hover:bg-white/[0.06] transition-colors"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <MagneticButton
            href={PORTABLE_EXE_URL}
            download
            cursorLabel="GET .EXE"
            className="pointer-events-auto cta-monolith inline-flex items-center gap-2 px-4 py-2 rounded-full font-display font-bold text-xs shadow-xl"
          >
            <ArrowDownToLine size={14} />
            <span>Download Portable</span>
          </MagneticButton>
        </div>
      </header>

      {/* ==================== ACT 00: FLAGSHIP 3D GLASS HERO ==================== */}
      <section
        id="hero"
        className="relative min-h-screen flex flex-col justify-between pt-24 pb-7 px-5 sm:px-8 lg:px-12 overflow-hidden"
      >
        <HeroMonolithCanvas scrollProgress={heroProgress} />

        {/* Subtle Bottom Vignette */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-44 pointer-events-none"
          style={{
            background: 'linear-gradient(180deg, rgba(4,5,8,0) 0%, #040508 100%)'
          }}
        />

        <div className="relative z-10 max-w-[1280px] w-full mx-auto my-auto py-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Editorial Thesis Column */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/[0.045] backdrop-blur-md border border-white/14 font-mono-tech text-[11px] text-[#dce5f4]">
                <span className="w-2 h-2 rounded-full bg-[#34d399] shadow-[0_0_10px_#34d399]" />
                <span>WINDOWS 10/11 PORTABLE • ZERO UAC • SCREEN-SHARE PROOF</span>
              </div>

              <h1 className="font-monument font-extrabold text-[clamp(1.75rem,2.55vw,2.68rem)] leading-[1.06] tracking-[-0.03em] text-[#f4f7fb]">
                <RevealText delayMs={90} className="sm:whitespace-nowrap">
                  ZERO ADMIN.
                </RevealText>
                <br />
                <RevealText delayMs={180} className="sm:whitespace-nowrap">
                  ZERO TRACES.
                </RevealText>
                <br />
                <RevealText delayMs={270} className="sm:whitespace-nowrap">
                  <span className="bg-gradient-to-r from-[#38bdf8] via-[#e2e8f0] to-[#818cf8] bg-clip-text text-transparent">
                    ALL YOUR WORLDS.
                  </span>
                </RevealText>
              </h1>

              <p className="max-w-lg text-sm sm:text-[15px] text-[#9aa7bd] leading-relaxed">
                One 89.8 MB portable executable for Minecraft (Modrinth, CurseForge &amp; live TCP
                servers), Roblox, Epic Games + No-Admin DirectX, Eden Nintendo Switch, Cloud Gaming,
                and Ghost Protocol stealth — built to run cleanly from any PC or USB stick.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <MagneticButton
                  href={PORTABLE_EXE_URL}
                  download
                  cursorLabel="89.8 MB"
                  className="cta-monolith inline-flex items-center gap-3 px-6 py-3.5 rounded-full font-display font-bold text-sm"
                >
                  <ArrowDownToLine size={17} />
                  <span>Download EDU.RIP Portable</span>
                  <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded-full bg-black/10">
                    .EXE
                  </span>
                </MagneticButton>

                <MagneticButton
                  href="#journey"
                  cursorLabel="EXPLORE"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full bg-white/[0.045] hover:bg-white/[0.1] backdrop-blur-md border border-white/15 font-display font-semibold text-sm text-white transition-all"
                >
                  <span>Start Journey</span>
                  <ArrowDown size={15} className="text-[#38bdf8]" />
                </MagneticButton>
              </div>
            </div>

            {/* Right Sculptural 3D Liquid-Glass Hardware Stage */}
            <div className="lg:col-span-6">
              <HeroVisualDeck onInspectImage={setLightbox} />
            </div>
          </div>
        </div>

        {/* Bottom Hero Telemetry Bar */}
        <div className="relative z-10 max-w-[1280px] w-full mx-auto pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 font-mono-tech text-[11px] text-[#7c8ba4]">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span>MANIFEST: asInvoker</span>
            <span>AFFINITY: WDA_EXCLUDEFROMCAPTURE</span>
            <span>THEMES: 6 LIQUID GLASS + 7 BACKDROPS</span>
          </div>
          <a
            href="#journey"
            className="inline-flex items-center gap-2 text-[#38bdf8] hover:text-white transition-colors"
          >
            <span>SCROLL TO ENTER</span>
            <ArrowDown size={13} className="animate-bounce" />
          </a>
        </div>
      </section>

      {/* ==================== KINETIC EDITORIAL MARQUEE ==================== */}
      <div className="border-y border-white/10 bg-[#07090f] py-5 overflow-hidden select-none">
        <div className="marquee-track flex items-center gap-10">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <div key={`${item}-${idx}`} className="flex items-center gap-10 shrink-0">
              <span className="font-monument font-extrabold text-xl sm:text-2xl tracking-tight text-white/85">
                {item}
              </span>
              <span className="w-2 h-2 rounded-full bg-[#38bdf8]" />
            </div>
          ))}
        </div>
      </div>

      {/* ==================== ACTS 01–05: PINNED SCROLL JOURNEY ==================== */}
      <StickyChapterJourney onInspectImage={setLightbox} />

      {/* ==================== HORIZONTAL SCROLL LIQUID GLASS STUDIO ==================== */}
      <HorizontalGlassShowcase onInspectImage={setLightbox} />

      {/* ==================== INTERACTIVE GHOST PROTOCOL LAB ==================== */}
      <InteractiveLabs />

      {/* ==================== ASYMMETRIC ENGINEERING BENTO ==================== */}
      <section id="architecture" className="relative py-28 px-5 sm:px-8 lg:px-12">
        <div className="max-w-[1380px] mx-auto space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-widest text-[#38bdf8]">
                <Sparkles size={13} />
                <span>07 // UNDER THE CHASSIS</span>
              </div>
              <h2 className="font-monument font-extrabold text-3xl sm:text-5xl leading-[1.03]">
                Engineered for locked PCs.
                <br />
                <span className="text-[#8e9db6]">Built like precision hardware.</span>
              </h2>
            </div>

            <div className="font-mono-tech text-xs text-[#7c8ba4] flex flex-wrap gap-3">
              <span className="px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/10">
                Electron 35 + React 19
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/10">
                Strict Context Isolation
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {ARCHITECTURE_PILLARS.map((card) => {
              const Icon = card.icon
              return (
                <article
                  key={card.code}
                  className={`${card.span} glass-panel rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6 group`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center border"
                      style={{
                        backgroundColor: `${card.accent}18`,
                        borderColor: `${card.accent}42`,
                        color: card.accent
                      }}
                    >
                      <Icon size={20} />
                    </div>
                    <span className="font-mono-tech text-[11px] text-[#5d6a80]">{card.code}</span>
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="font-display font-bold text-xl sm:text-2xl text-[#f4f7fb]">
                      {card.title}
                    </h3>
                    <p className="text-sm text-[#9aa7bd] leading-relaxed">{card.body}</p>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* ==================== MONUMENTAL DOWNLOAD VAULT FINALE ==================== */}
      <section
        id="download"
        className="relative py-32 sm:py-40 px-5 sm:px-8 lg:px-12 overflow-hidden border-t border-white/10"
      >
        {/* Dramatic Finale Spotlight */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(65% 60% at 50% 45%, rgba(56, 189, 248, 0.2) 0%, rgba(99, 102, 241, 0.08) 45%, rgba(4, 5, 8, 0) 78%)'
          }}
        />

        <div className="relative z-10 max-w-[1160px] mx-auto text-center space-y-9">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/[0.04] border border-white/15 font-mono-tech text-xs text-[#34d399]">
            <ShieldCheck size={14} />
            <span>FREE • PORTABLE • ZERO INSTALLER • ZERO ADMIN</span>
          </div>

          <h2 className="font-monument font-extrabold text-[clamp(2.5rem,6.4vw,6.2rem)] leading-[0.94] tracking-[-0.045em]">
            <RevealText>TAKE IT</RevealText>
            <br />
            <RevealText delayMs={140}>
              <span className="bg-gradient-to-r from-[#f4f7fb] via-[#38bdf8] to-[#34d399] bg-clip-text text-transparent">
                ANYWHERE.
              </span>
            </RevealText>
          </h2>

          <p className="max-w-xl mx-auto text-base sm:text-lg text-[#9aa7bd]">
            Drop <code className="font-mono-tech text-white">EDU.RIP-Portable-1.0.0.exe</code> onto
            your desktop or a USB flash drive. Double-click. Play, emulate, stream, and vanish
            without leaving a single registry key behind.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
            <MagneticButton
              href={PORTABLE_EXE_URL}
              download
              cursorLabel="DOWNLOAD"
              className="cta-monolith inline-flex items-center gap-3 px-9 py-5 rounded-full font-display font-bold text-base sm:text-lg shadow-2xl"
            >
              <ArrowDownToLine size={20} />
              <span>Download EDU.RIP-Portable-1.0.0.exe</span>
              <span className="font-mono-tech text-xs px-2.5 py-0.5 rounded-full bg-black/12">
                {PORTABLE_EXE_MB}
              </span>
            </MagneticButton>
          </div>

          {/* Cryptographic Verification Strip */}
          <div className="max-w-3xl mx-auto glass-panel rounded-2xl p-4 sm:p-5 text-left space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[11px]">
              <span className="text-[#9aa7bd]">SHA-256 INTEGRITY CHECKSUM (WIN x64 PORTABLE)</span>
              <button
                type="button"
                onClick={() => void copyChecksum()}
                data-cursor="COPY"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white cursor-pointer transition-colors"
              >
                {copiedSha ? <Check size={12} className="text-[#34d399]" /> : <Copy size={12} />}
                <span>{copiedSha ? 'Copied SHA-256' : 'Copy Hash'}</span>
              </button>
            </div>
            <div className="font-mono-tech text-[11px] sm:text-xs text-[#38bdf8] break-all bg-black/50 rounded-lg px-3 py-2 border border-white/8">
              {PORTABLE_EXE_SHA256}
            </div>
          </div>

          {/* 3-Step Zero-Friction Deployment Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl mx-auto pt-4 text-left">
            {[
              {
                step: '01',
                title: 'Drop on PC or USB',
                desc: 'Zero setup wizard and zero UAC elevation. Works from Downloads or any flash drive.'
              },
              {
                step: '02',
                title: 'Pick Your Theme & Games',
                desc: 'Choose a Liquid Glass finish, bootstrap Minecraft, Roblox, Epic, or Eden Switch.'
              },
              {
                step: '03',
                title: 'Ghost Mode On by Default',
                desc: 'Hidden from screen shares via WDA_EXCLUDEFROMCAPTURE. Hit Ctrl+Shift+Q anytime.'
              }
            ].map((s) => (
              <div
                key={s.step}
                className="rounded-2xl p-5 bg-white/[0.025] border border-white/8 space-y-1.5"
              >
                <div className="font-mono-tech text-xs text-[#38bdf8]">{s.step}</div>
                <div className="font-display font-bold text-base text-white">{s.title}</div>
                <p className="text-xs text-[#8e9db6] leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Minimal Architectural Footer */}
      <footer className="border-t border-white/10 py-10 px-5 sm:px-8 lg:px-12">
        <div className="max-w-[1380px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#68778f]">
          <div className="flex items-center gap-2.5">
            <EduRipEmblem size={22} />
            <span className="font-monument font-bold text-white">EDU.RIP</span>
            <span className="font-mono-tech">v1.0.0 — Portable Zero-Admin Desktop Hub</span>
          </div>
          <div className="flex items-center gap-5 font-mono-tech text-[11px]">
            <a href="#hero" className="hover:text-white transition-colors inline-flex items-center gap-1">
              <span>Back to Top</span>
              <ArrowUpRight size={12} />
            </a>
            <a href="#journey" className="hover:text-white transition-colors">
              Journey
            </a>
            <a href="#ghost-lab" className="hover:text-white transition-colors">
              Ghost Lab
            </a>
            <a href={PORTABLE_EXE_URL} download className="text-[#38bdf8] hover:text-white transition-colors">
              Download .EXE
            </a>
          </div>
        </div>
      </footer>

      {/* Fullscreen Screenshot Lightbox Modal */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[130] bg-black/88 backdrop-blur-xl flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="max-w-6xl w-full glass-bezel rounded-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
              <div>
                <div className="font-display font-bold text-sm text-white">{lightbox.title}</div>
                <div className="font-mono-tech text-[11px] text-[#9aa7bd]">{lightbox.caption}</div>
              </div>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="p-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.15] text-white cursor-pointer"
                aria-label="Close preview"
              >
                <X size={16} />
              </button>
            </div>
            <div className="bg-black max-h-[80vh] overflow-hidden flex items-center justify-center">
              <img
                src={lightbox.src}
                alt={lightbox.caption}
                className="max-h-[80vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
