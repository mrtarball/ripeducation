import { ArrowUpRight, EyeOff, Gamepad2, Layers, ShieldCheck, Sparkles, Usb } from 'lucide-react'
import React, { useState } from 'react'

interface HeroScreen {
  id: string
  label: string
  badge: string
  accent: string
  src: string
  caption: string
  icon: React.FC<{ size?: number }>
}

const HERO_SCREENS: HeroScreen[] = [
  {
    id: 'glass',
    label: 'Glass Deck',
    badge: 'LIQUID GLASS • ORBS',
    accent: '#38bdf8',
    src: '/screenshots/glass-deck-home.png',
    caption: 'iPhone/VisionOS Liquid Glass Home Deck with mounted Minecraft slot',
    icon: Sparkles
  },
  {
    id: 'minecraft',
    label: 'Minecraft',
    badge: 'LIVE TCP SLP • DIRECT JOIN',
    accent: '#34d399',
    src: '/screenshots/minecraft-servers-ping.png',
    caption: 'Modrinth, CurseForge, Shaders & Live TCP Server Browser',
    icon: Layers
  },
  {
    id: 'eden',
    label: 'Eden Switch',
    badge: 'NSW + 1,200 HOMEBREW',
    accent: '#ff4d6d',
    src: '/screenshots/eden-homebrew-library.png',
    caption: 'Eden Nintendo Switch emulator & client-side open-source Homebrew Store',
    icon: Gamepad2
  },
  {
    id: 'stealth',
    label: 'Ghost Mode',
    badge: 'WDA_EXCLUDEFROMCAPTURE',
    accent: '#f59e0b',
    src: '/screenshots/screenshare-proof.png',
    caption: 'Screen-Share Proof Mode (invisible in Discord, Zoom & OBS) + Boss Key',
    icon: EyeOff
  }
]

interface Props {
  onInspectImage: (img: { src: string; caption: string; title: string }) => void
}

export const HeroVisualDeck: React.FC<Props> = ({ onInspectImage }) => {
  const [activeIdx, setActiveIdx] = useState(0)
  const [tilt, setTilt] = useState({ rx: 3.5, ry: -8.5 })

  const active = HERO_SCREENS[activeIdx]

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const nx = (e.clientX - r.left) / r.width - 0.5
    const ny = (e.clientY - r.top) / r.height - 0.5
    setTilt({
      rx: -ny * 10 + 2,
      ry: nx * 13 - 5
    })
  }

  const handleMouseLeave = () => {
    setTilt({ rx: 3.5, ry: -8.5 })
  }

  return (
    <div
      className="relative w-full select-none"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ perspective: '1600px' }}
    >
      {/* Dynamic Halo Backlight Matched to Active Screen */}
      <div
        aria-hidden="true"
        className="absolute -inset-8 rounded-full blur-3xl opacity-55 transition-colors duration-700 pointer-events-none"
        style={{
          background: `radial-gradient(circle at 55% 48%, ${active.accent}44 0%, rgba(59, 130, 246, 0.16) 45%, transparent 72%)`
        }}
      />

      {/* Sculptural 3D Spatial Container */}
      <div
        className="relative transition-transform duration-300 ease-out"
        style={{
          transformStyle: 'preserve-3d',
          transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`
        }}
      >
        {/* Top-Right Anchored Floating Glass Pill — Screen-Share Proof Live Status */}
        <div
          className="hidden sm:flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[#090d16]/85 backdrop-blur-2xl border border-white/18 shadow-[0_18px_40px_rgba(0,0,0,0.65)] absolute -top-5 -right-3 z-20"
          style={{ transform: 'translateZ(46px)' }}
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#34d399] opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#34d399]" />
          </span>
          <div className="leading-tight">
            <div className="font-mono-tech text-[10px] font-bold text-white tracking-wide">
              SCREEN-SHARE PROOF
            </div>
            <div className="font-mono-tech text-[9px] text-[#34d399]">
              WDA_EXCLUDEFROMCAPTURE
            </div>
          </div>
        </div>

        {/* Main Brushed-Titanium & Liquid Glass Display Chassis */}
        <div
          onClick={() =>
            onInspectImage({
              src: active.src,
              title: `EDU.RIP — ${active.label}`,
              caption: active.caption
            })
          }
          data-cursor="INSPECT"
          className="glass-bezel rounded-[26px] p-2.5 sm:p-3 cursor-pointer group relative overflow-hidden"
        >
          {/* Specular Top Edge Rim Highlight */}
          <div
            aria-hidden="true"
            className="absolute inset-x-10 top-0 h-[1px] pointer-events-none"
            style={{
              background: `linear-gradient(90deg, transparent, ${active.accent}, rgba(255,255,255,0.85), transparent)`
            }}
          />

          {/* Hardware Window Header Strip */}
          <div className="flex items-center justify-between px-3 py-2 mb-2 rounded-xl bg-black/50 border border-white/10">
            <div className="flex items-center gap-2">
              <span
                className="w-2 h-2 rounded-full"
                style={{
                  backgroundColor: active.accent,
                  boxShadow: `0 0 12px ${active.accent}`
                }}
              />
              <span className="font-mono-tech text-[10px] text-[#e2e8f0] tracking-wider">
                {active.badge}
              </span>
            </div>
            <span className="font-mono-tech text-[10px] text-[#7c8ba4] group-hover:text-white transition-colors inline-flex items-center gap-1">
              <span>ZOOM</span>
              <ArrowUpRight size={11} />
            </span>
          </div>

          {/* Crisp Real App Capture */}
          <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-[#05070c] border border-white/10">
            <img
              key={active.src}
              src={active.src}
              alt={active.caption}
              className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.025]"
            />
            {/* Glass Diagonal Specular Reflection Overlay */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(125deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0) 38%, rgba(56,189,248,0.04) 100%)'
              }}
            />
          </div>
        </div>

        {/* Bottom-Left Anchored Floating Secondary Glass Card (Spatial Depth) */}
        <div
          className="hidden sm:flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-[#090d16]/88 backdrop-blur-2xl border border-white/16 shadow-[0_22px_50px_rgba(0,0,0,0.75)] absolute -bottom-5 -left-4 z-20"
          style={{ transform: 'translateZ(54px)' }}
        >
          <div className="w-9 h-9 rounded-xl bg-[#38bdf8]/15 border border-[#38bdf8]/40 flex items-center justify-center text-[#38bdf8] shrink-0">
            <Usb size={17} />
          </div>
          <div className="leading-tight">
            <div className="font-display font-bold text-xs text-white flex items-center gap-1.5">
              <span>Zero-Admin &amp; USB Ready</span>
              <ShieldCheck size={12} className="text-[#34d399]" />
            </div>
            <div className="font-mono-tech text-[10px] text-[#9aa7bd]">
              No UAC • No Startup • No Registry
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Mode Switcher Dock Below Floating Hardware Stage */}
      <div className="mt-9 flex flex-wrap items-center justify-center sm:justify-end gap-1.5">
        {HERO_SCREENS.map((scr, idx) => {
          const Icon = scr.icon
          const isSelected = idx === activeIdx
          return (
            <button
              key={scr.id}
              type="button"
              onClick={() => setActiveIdx(idx)}
              data-cursor="PREVIEW"
              className={`px-3 py-1.5 rounded-full text-[11px] font-mono-tech border flex items-center gap-1.5 transition-all cursor-pointer ${
                isSelected
                  ? 'bg-white text-[#040508] border-white font-bold shadow-[0_8px_24px_-6px_rgba(255,255,255,0.45)]'
                  : 'bg-[#0a0e17]/80 text-[#9aa7bd] border-white/12 hover:text-white hover:border-white/30'
              }`}
            >
              <Icon size={12} />
              <span>{scr.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
