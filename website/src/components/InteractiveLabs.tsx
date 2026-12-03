import {
  Check,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Monitor,
  Radio,
  ShieldCheck,
  Terminal,
  X
} from 'lucide-react'
import React, { useEffect, useState } from 'react'
import { computeOfflinePlayerUuid } from '../utils/offlineUuid'

export const InteractiveLabs: React.FC = () => {
  const [screenShareProof, setScreenShareProof] = useState(true)
  const [mcUsername, setMcUsername] = useState('Steve')
  const [copiedUuid, setCopiedUuid] = useState(false)
  const [bossDemoOpen, setBossDemoOpen] = useState(false)

  const uuid = computeOfflinePlayerUuid(mcUsername)

  useEffect(() => {
    if (!bossDemoOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBossDemoOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [bossDemoOpen])

  const copyUuid = async () => {
    try {
      await navigator.clipboard.writeText(uuid.dashed)
      setCopiedUuid(true)
      setTimeout(() => setCopiedUuid(false), 1800)
    } catch {
      // Ignore clipboard restriction
    }
  }

  return (
    <section id="ghost-lab" className="relative py-28 sm:py-36 px-5 sm:px-8 lg:px-12">
      <div className="max-w-[1280px] mx-auto space-y-12">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-widest text-[#34d399]">
              <Terminal size={13} />
              <span>06 // INTERACTIVE GHOST PROTOCOL LAB</span>
            </div>
            <h2 className="font-monument font-extrabold text-3xl sm:text-5xl xl:text-6xl leading-[1.02]">
              Don&apos;t take our word.
              <br />
              <span className="text-[#8e9db6]">Test the stealth live.</span>
            </h2>
          </div>

          <p className="text-sm text-[#9aa7bd] max-w-md leading-relaxed">
            Every claim inside EDU.RIP maps to real Windows APIs and deterministic protocols. Flip
            the switches below to preview how Screen-Share Proof, Boss Key Camouflage, and Offline
            UUID v3 operate on your machine.
          </p>
        </div>

        {/* Interactive Dual-Monitor Screen-Share Proof Simulator */}
        <div className="glass-bezel rounded-3xl p-5 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <ShieldCheck
                  size={18}
                  className={screenShareProof ? 'text-[#34d399]' : 'text-[#ff4d6d]'}
                />
                <h3 className="font-display font-bold text-xl">
                  Screen-Share Proof Simulator (Win32{' '}
                  <code className="font-mono-tech text-sm text-[#38bdf8]">
                    WDA_EXCLUDEFROMCAPTURE
                  </code>
                  )
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-[#9aa7bd]">
                Enabled by default in EDU.RIP Settings. Toggle the display affinity flag to see what
                your monitor renders versus what Discord, Zoom, Teams, or OBS capture.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setScreenShareProof((v) => !v)}
              data-cursor="TOGGLE"
              className={`px-4 py-2.5 rounded-full font-mono-tech text-xs font-bold border flex items-center gap-2.5 transition-all cursor-pointer shrink-0 ${
                screenShareProof
                  ? 'bg-[#34d399]/15 border-[#34d399]/50 text-[#34d399] shadow-[0_0_24px_-6px_rgba(52,211,153,0.55)]'
                  : 'bg-[#ff4d6d]/15 border-[#ff4d6d]/50 text-[#ff4d6d]'
              }`}
            >
              {screenShareProof ? <EyeOff size={14} /> : <Eye size={14} />}
              <span>
                {screenShareProof ? 'PROTECTED (0x11) — CLICK TO DISABLE' : 'VISIBLE (0x00) — CLICK TO ENABLE'}
              </span>
            </button>
          </div>

          {/* Two Side-by-Side Live Monitors */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Monitor 1: User's Own Physical Screen */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between font-mono-tech text-[11px]">
                <span className="flex items-center gap-2 text-white">
                  <Monitor size={13} className="text-[#38bdf8]" />
                  <span>YOUR PHYSICAL MONITOR</span>
                </span>
                <span className="text-[#34d399]">100% VISIBLE TO YOU</span>
              </div>
              <div className="relative aspect-[16/10] rounded-2xl overflow-hidden border border-white/15 bg-[#0b101b]">
                {/* Desktop Wallpaper Background */}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(circle at 20% 20%, #1e3a5f 0%, #0b1120 55%, #05070d 100%)'
                  }}
                />
                {/* Study Window Behind */}
                <div className="absolute inset-4 rounded-xl bg-white/95 text-slate-800 p-4 shadow-xl opacity-90">
                  <div className="flex items-center gap-2 text-[10px] font-semibold text-blue-700 border-b border-slate-200 pb-2">
                    <FileText size={12} />
                    <span>Lecture_Notes_CS204.pdf</span>
                  </div>
                  <div className="mt-3 space-y-2">
                    <div className="h-2.5 w-2/3 rounded bg-slate-200" />
                    <div className="h-2 w-full rounded bg-slate-100" />
                    <div className="h-2 w-5/6 rounded bg-slate-100" />
                  </div>
                </div>
                {/* EDU.RIP Live Window Floating On Top */}
                <div className="absolute inset-6 sm:inset-7 rounded-xl overflow-hidden border border-[#38bdf8]/55 shadow-[0_22px_50px_rgba(0,0,0,0.8)]">
                  <img
                    src="/screenshots/glass-deck-home.png"
                    alt="EDU.RIP visible on your physical display"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
              </div>
            </div>

            {/* Monitor 2: Discord / Zoom / OBS Broadcast Feed */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between font-mono-tech text-[11px]">
                <span className="flex items-center gap-2 text-white">
                  <Radio size={13} className={screenShareProof ? 'text-[#34d399]' : 'text-[#ff4d6d]'} />
                  <span>DISCORD / ZOOM / OBS STREAM FEED</span>
                </span>
                <span className={screenShareProof ? 'text-[#34d399]' : 'text-[#ff4d6d]'}>
                  {screenShareProof ? 'EDU.RIP COMPLETELY EXCLUDED' : 'EXPOSED ON STREAM'}
                </span>
              </div>
              <div className="relative aspect-[16/10] rounded-2xl overflow-hidden border border-white/15 bg-[#0b101b]">
                {/* Identical Desktop Wallpaper */}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(circle at 20% 20%, #1e3a5f 0%, #0b1120 55%, #05070d 100%)'
                  }}
                />
                {/* Study Window Behind — completely unobstructed when protected! */}
                <div className="absolute inset-4 rounded-xl bg-white/95 text-slate-800 p-4 shadow-xl">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-blue-700 border-b border-slate-200 pb-2">
                    <span className="flex items-center gap-1.5">
                      <FileText size={12} />
                      <span>Lecture_Notes_CS204.pdf</span>
                    </span>
                    <span className="text-slate-400">Page 4 of 18</span>
                  </div>
                  <div className="mt-3 space-y-2.5 text-[11px] text-slate-600">
                    <div className="font-bold text-slate-900">
                      Virtual Memory &amp; Orthogonal Projections
                    </div>
                    <p className="leading-relaxed text-[10px] text-slate-500">
                      A 4-level page table (PML4 → PDPT → PD → PT) translates 48-bit canonical
                      addresses into physical frames while caching hot translations in the TLB.
                    </p>
                    <div className="p-2 rounded bg-slate-100 font-mono-tech text-[10px] text-slate-700">
                      Aᵀ A x̂ = Aᵀ b  ⇒  P = A (Aᵀ A)⁻¹ Aᵀ
                    </div>
                  </div>
                </div>

                {/* EDU.RIP Window — smoothly vanishes when WDA_EXCLUDEFROMCAPTURE is ON! */}
                <div
                  className={`absolute inset-6 sm:inset-7 rounded-xl overflow-hidden border border-[#ff4d6d]/60 shadow-[0_22px_50px_rgba(0,0,0,0.8)] transition-all duration-500 ${
                    screenShareProof
                      ? 'opacity-0 scale-95 pointer-events-none'
                      : 'opacity-100 scale-100'
                  }`}
                >
                  <img
                    src="/screenshots/glass-deck-home.png"
                    alt="EDU.RIP exposed when protection is turned off"
                    className="w-full h-full object-cover object-top"
                  />
                </div>

                {screenShareProof && (
                  <div className="absolute bottom-6 right-6 px-3 py-1.5 rounded-full bg-[#040508]/88 backdrop-blur-md border border-[#34d399]/50 font-mono-tech text-[10px] text-[#34d399] flex items-center gap-1.5 shadow-lg">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#34d399] animate-pulse" />
                    <span>WDA_EXCLUDEFROMCAPTURE ACTIVE</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Lower Row: Boss Key Live Preview + Live Minecraft Offline UUID v3 Calculator */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Boss Key Live Trigger */}
          <div className="lg:col-span-5 glass-panel rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 font-mono-tech text-[10px] uppercase tracking-widest text-amber-400">
                <EyeOff size={13} />
                <span>INSTANT PANIC PROTOCOL</span>
              </div>
              <h3 className="font-display font-bold text-2xl">
                Hit <kbd className="font-mono-tech text-base px-2 py-0.5 rounded bg-white/10 border border-white/20">Ctrl+Shift+Q</kbd>.
                <br />
                Silence &amp; disguise in 16ms.
              </h3>
              <p className="text-xs sm:text-sm text-[#9aa7bd] leading-relaxed">
                Mutes every embedded game tab, CineJoy stream, Cloud Gaming rig, and SomaFM radio
                station simultaneously — then snaps either into a full-screen university study notes
                sheet or straight into the Windows System Tray.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setBossDemoOpen(true)}
              data-cursor="SIMULATE"
              className="w-full py-3 px-4 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-200 font-display font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <EyeOff size={15} />
              <span>Preview Boss Key Camouflage Fullscreen</span>
            </button>
          </div>

          {/* Live Minecraft Offline UUID v3 Engine */}
          <div className="lg:col-span-7 glass-panel rounded-3xl p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-mono-tech text-[10px] uppercase tracking-widest text-[#38bdf8]">
                  DETERMINISTIC OFFLINE AUTH ENGINE
                </div>
                <h3 className="font-display font-bold text-2xl mt-1">
                  Live Minecraft Offline UUID v3
                </h3>
              </div>
              <span className="font-mono-tech text-[10px] px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/10 text-[#9aa7bd]">
                RFC 4122 MD5 • NO PASSWORD
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <div className="flex items-center gap-3 flex-1 px-3.5 py-2.5 rounded-xl bg-black/45 border border-white/12 focus-within:border-[#38bdf8]/60 transition-colors">
                <img
                  src={`https://mc-heads.net/avatar/${encodeURIComponent(mcUsername.trim() || 'Steve')}/40`}
                  alt="Minecraft skin head preview"
                  className="w-9 h-9 rounded-lg border border-white/15 bg-black/50 shrink-0"
                  style={{ imageRendering: 'pixelated' }}
                />
                <input
                  type="text"
                  maxLength={16}
                  value={mcUsername}
                  onChange={(e) => setMcUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))}
                  placeholder="Enter player name..."
                  aria-label="Minecraft offline username"
                  className="flex-1 bg-transparent outline-none font-mono-tech text-sm text-white placeholder:text-[#5d6a80]"
                />
              </div>

              <button
                type="button"
                onClick={() => void copyUuid()}
                data-cursor="COPY"
                className="px-4 py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 font-mono-tech text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
              >
                {copiedUuid ? <Check size={14} className="text-[#34d399]" /> : <Copy size={14} />}
                <span>{copiedUuid ? 'Copied UUID' : 'Copy UUID'}</span>
              </button>
            </div>

            <div className="rounded-xl bg-black/55 border border-white/10 p-3.5 font-mono-tech text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[#7c8ba4]">
                OfflinePlayer:{mcUsername.trim() || 'Player'}
              </span>
              <span className="text-[#38bdf8] break-all font-semibold">{uuid.dashed}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Boss Key Fullscreen Camouflage Demo */}
      {bossDemoOpen && (
        <div
          className="fixed inset-0 z-[120] bg-[#f8fafc] text-[#0f172a] flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="Boss Key Camouflage Preview"
        >
          <div className="h-12 px-5 bg-white border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-sm font-semibold">
              <FileText size={16} className="text-blue-600" />
              <span>CS204 — Operating Systems &amp; Linear Algebra Review Notes.docx</span>
            </div>
            <button
              type="button"
              onClick={() => setBossDemoOpen(false)}
              className="px-3 py-1 rounded-md bg-slate-900 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer hover:bg-slate-700"
            >
              <X size={13} />
              <span>Exit Preview (Esc)</span>
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-6 sm:p-10 bg-slate-100">
            <div className="max-w-4xl mx-auto rounded-xl overflow-hidden border border-slate-200 shadow-lg bg-white">
              <img
                src="/screenshots/bosskey-camouflage.png"
                alt="EDU.RIP Boss Key Academic Study Notes Camouflage"
                className="w-full h-auto block"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
