import { ArrowUpRight, Sparkles } from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'

interface GlassSlide {
  id: string
  theme: string
  backdrop: string
  tag: string
  accent: string
  src: string
}

const GLASS_SLIDES: GlassSlide[] = [
  {
    id: 'glass-deck',
    theme: 'Glass Deck',
    backdrop: 'Liquid Orbs',
    tag: 'SAPPHIRE iOS LIQUID GLASS',
    accent: '#0a84ff',
    src: '/screenshots/glass-deck-home.png'
  },
  {
    id: 'solar-glass',
    theme: 'Solar Glass',
    backdrop: 'Aurora Ribbons',
    tag: 'WARM CORAL & PLUM REFRACTION',
    accent: '#ff6b4a',
    src: '/screenshots/solar-glass-settings.png'
  },
  {
    id: 'aurora-glass',
    theme: 'Aurora Glass',
    backdrop: 'Canvas Starfield',
    tag: 'POLAR MINT & SHOOTING STARS',
    accent: '#34d399',
    src: '/screenshots/aurora-glass-starfield.png'
  },
  {
    id: 'arctic-frost',
    theme: 'Arctic Frosted',
    backdrop: 'Luminous Bokeh',
    tag: 'DAYLIGHT VISIONOS CRYSTAL',
    accent: '#38bdf8',
    src: '/screenshots/arctic-frost-daylight.png'
  },
  {
    id: 'prism-noir',
    theme: 'Prism Noir',
    backdrop: 'Horizon Grid',
    tag: 'SMOKED TITANIUM SPECULAR',
    accent: '#a855f7',
    src: '/screenshots/prism-noir-grid.png'
  },
  {
    id: 'captures-deck',
    theme: 'Media & Audio',
    backdrop: 'SomaFM + Vault',
    tag: 'NATIVE PNG VAULT & LO-FI DECK',
    accent: '#f472b6',
    src: '/screenshots/captures-audio-deck.png'
  }
]

interface Props {
  onInspectImage: (img: { src: string; caption: string; title: string }) => void
}

export const HorizontalGlassShowcase: React.FC<Props> = ({ onInspectImage }) => {
  const outerRef = useRef<HTMLDivElement | null>(null)
  const trackRef = useRef<HTMLDivElement | null>(null)
  const [progress, setProgress] = useState(0)
  const [maxShift, setMaxShift] = useState(0)

  useEffect(() => {
    let raf = 0
    const measureAndSync = () => {
      const outer = outerRef.current
      const track = trackRef.current
      if (!outer || !track) return
      const shift = Math.max(0, track.scrollWidth - window.innerWidth + 96)
      setMaxShift(shift)
      const rect = outer.getBoundingClientRect()
      const scrollable = Math.max(1, outer.offsetHeight - window.innerHeight)
      const p = Math.max(0, Math.min(1, -rect.top / scrollable))
      setProgress(p)
    }

    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(measureAndSync)
    }

    measureAndSync()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <section
      id="glass-gallery"
      ref={outerRef}
      className="relative md:h-[260vh] py-16 md:py-0"
    >
      <div className="md:sticky md:top-0 md:h-screen flex flex-col justify-center overflow-hidden">
        {/* Header Bar */}
        <div className="max-w-[1280px] w-full mx-auto px-5 sm:px-8 lg:px-12 mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-widest text-[#38bdf8] mb-2">
              <Sparkles size={13} />
              <span>05 // LIQUID GLASS STUDIO</span>
            </div>
            <h2 className="font-monument font-extrabold text-3xl sm:text-5xl leading-[1.02]">
              Six glass finishes.
              <br />
              <span className="text-[#8e9db6]">Seven live backdrops.</span>
            </h2>
          </div>

          <div className="hidden md:flex flex-col items-end gap-2">
            <span className="font-mono-tech text-[11px] text-[#7c8ba4]">
              SCROLL TO GLIDE FILMSTRIP → {String(Math.round(progress * 100)).padStart(2, '0')}%
            </span>
            <div className="w-48 h-[2px] bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#38bdf8] rounded-full transition-all duration-100"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Horizontal Filmstrip Track (scroll-scrubbed on desktop, snap-scroll on mobile) */}
        <div className="w-full overflow-x-auto md:overflow-visible px-5 sm:px-8 lg:px-12">
          <div
            ref={trackRef}
            className="flex gap-6 w-max will-change-transform transition-transform duration-75 ease-out"
            style={{
              transform:
                typeof window !== 'undefined' && window.innerWidth >= 768
                  ? `translate3d(${-(progress * maxShift).toFixed(1)}px, 0, 0)`
                  : undefined
            }}
          >
            {GLASS_SLIDES.map((slide, idx) => (
              <article
                key={slide.id}
                onClick={() =>
                  onInspectImage({
                    src: slide.src,
                    title: `${slide.theme} + ${slide.backdrop}`,
                    caption: `${slide.tag} — Real EDU.RIP Desktop Capture`
                  })
                }
                data-cursor="ZOOM"
                className="glass-panel rounded-2xl p-3.5 w-[82vw] sm:w-[540px] lg:w-[620px] shrink-0 cursor-pointer group"
              >
                <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-[#060910] border border-white/10">
                  <img
                    src={slide.src}
                    alt={`${slide.theme} with ${slide.backdrop}`}
                    loading="lazy"
                    className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                  <div className="absolute top-3 left-3 flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/15 font-mono-tech text-[10px]">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: slide.accent }}
                    />
                    <span className="text-white">{slide.tag}</span>
                  </div>
                </div>

                <div className="pt-3.5 px-1 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-tech text-[11px] text-[#5d6a80]">
                        0{idx + 1}
                      </span>
                      <h3 className="font-display font-bold text-lg text-[#f4f7fb]">
                        {slide.theme}
                      </h3>
                      <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded bg-white/[0.05] border border-white/10 text-[#9aa7bd]">
                        + {slide.backdrop}
                      </span>
                    </div>
                  </div>

                  <span className="w-9 h-9 rounded-full border border-white/12 flex items-center justify-center text-[#9aa7bd] group-hover:bg-white group-hover:text-[#040508] group-hover:border-white transition-all">
                    <ArrowUpRight size={15} />
                  </span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
