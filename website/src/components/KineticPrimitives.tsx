import React, { useEffect, useRef, useState } from 'react'

export const EduRipEmblem: React.FC<{ size?: number; className?: string }> = ({
  size = 28,
  className = ''
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`shrink-0 select-none ${className}`}
  >
    <rect
      x="1.5"
      y="1.5"
      width="29"
      height="29"
      rx="7.5"
      fill="#0d121d"
      stroke="rgba(56, 189, 248, 0.45)"
      strokeWidth="1.25"
    />
    <path
      d="M8.5 2.25H23.5"
      stroke="rgba(255, 255, 255, 0.35)"
      strokeWidth="1"
      strokeLinecap="round"
    />
    <path d="M16 6.2L24.6 11.1L16 16L7.4 11.1L16 6.2Z" fill="#f4f7fb" />
    <path d="M7.4 11.1L16 16V25.8L7.4 20.9V11.1Z" fill="#94a3b8" opacity="0.78" />
    <path
      d="M16 16L24.6 11.1V14.7L19.2 17.8V19.9L24.6 16.8V20.9L16 25.8V16Z"
      fill="#38bdf8"
    />
  </svg>
)

export const RevealText: React.FC<{
  children: React.ReactNode
  delayMs?: number
  className?: string
}> = ({ children, delayMs = 0, className = '' }) => {
  const ref = useRef<HTMLSpanElement | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true)
          obs.disconnect()
        }
      },
      { threshold: 0.15 }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  return (
    <span ref={ref} className={`reveal-mask ${className}`}>
      <span
        className={`reveal-line ${visible ? 'is-visible' : ''}`}
        style={{ transitionDelay: `${delayMs}ms` }}
      >
        {children}
      </span>
    </span>
  )
}

export const MagneticButton: React.FC<{
  href?: string
  download?: boolean
  onClick?: () => void
  className?: string
  cursorLabel?: string
  children: React.ReactNode
}> = ({ href, download, onClick, className = '', cursorLabel = 'ACTIVATE', children }) => {
  const ref = useRef<HTMLElement | null>(null)
  const [offset, setOffset] = useState({ x: 0, y: 0 })

  const handleMove = (e: React.MouseEvent) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const dx = (e.clientX - (r.left + r.width / 2)) * 0.22
    const dy = (e.clientY - (r.top + r.height / 2)) * 0.22
    setOffset({ x: Math.max(-14, Math.min(14, dx)), y: Math.max(-10, Math.min(10, dy)) })
  }

  const handleLeave = () => setOffset({ x: 0, y: 0 })

  const style: React.CSSProperties = {
    transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`
  }

  if (href) {
    return (
      <a
        ref={ref as React.RefObject<HTMLAnchorElement>}
        href={href}
        download={download}
        onClick={onClick}
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        data-cursor={cursorLabel}
        style={style}
        className={className}
      >
        {children}
      </a>
    )
  }

  return (
    <button
      ref={ref as React.RefObject<HTMLButtonElement>}
      type="button"
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      data-cursor={cursorLabel}
      style={style}
      className={className}
    >
      {children}
    </button>
  )
}

export const KineticCursor: React.FC = () => {
  const dotRef = useRef<HTMLDivElement | null>(null)
  const ringRef = useRef<HTMLDivElement | null>(null)
  const [label, setLabel] = useState<string | null>(null)
  const [active, setActive] = useState(false)

  useEffect(() => {
    if (
      window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }

    let rafId = 0
    const pos = { x: -100, y: -100, rx: -100, ry: -100 }

    const onMove = (e: MouseEvent) => {
      pos.x = e.clientX
      pos.y = e.clientY
      setActive(true)
      const target = (e.target as HTMLElement | null)?.closest('[data-cursor]') as HTMLElement | null
      setLabel(target?.getAttribute('data-cursor') || null)
    }

    const onLeave = () => setActive(false)

    const tick = () => {
      pos.rx += (pos.x - pos.rx) * 0.16
      pos.ry += (pos.y - pos.ry) * 0.16
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${pos.rx}px, ${pos.ry}px, 0)`
      }
      rafId = requestAnimationFrame(tick)
    }

    window.addEventListener('mousemove', onMove, { passive: true })
    document.addEventListener('mouseleave', onLeave)
    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseleave', onLeave)
    }
  }, [])

  return (
    <>
      <div
        ref={dotRef}
        aria-hidden="true"
        className={`fixed top-0 left-0 z-[90] pointer-events-none -ml-1 -mt-1 w-2 h-2 rounded-full bg-[#38bdf8] transition-opacity duration-200 hidden lg:block ${
          active ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <div
        ref={ringRef}
        aria-hidden="true"
        className={`fixed top-0 left-0 z-[89] pointer-events-none flex items-center justify-center rounded-full border transition-all duration-200 hidden lg:flex ${
          active ? 'opacity-100' : 'opacity-0'
        } ${
          label
            ? '-ml-11 -mt-5 w-22 h-10 bg-[#38bdf8]/18 border-[#38bdf8]/75 backdrop-blur-md'
            : '-ml-5 -mt-5 w-10 h-10 border-white/25'
        }`}
      >
        {label && (
          <span className="font-mono-tech text-[9px] font-bold tracking-widest text-white">
            {label}
          </span>
        )}
      </div>
    </>
  )
}

export interface ChapterAnchor {
  id: string
  index: string
  label: string
}

export const ScrollTelemetryRail: React.FC<{
  chapters: ChapterAnchor[]
  activeId: string
  pageProgress: number
}> = ({ chapters, activeId, pageProgress }) => (
  <aside
    aria-label="Chapter telemetry navigation"
    className="group/rail fixed right-4 top-1/2 -translate-y-1/2 z-40 hidden xl:flex flex-col items-end gap-3 select-none"
  >
    <div className="font-mono-tech text-[10px] text-[#38bdf8] tracking-widest bg-[#040508]/75 px-1.5 py-0.5 rounded backdrop-blur-md">
      {String(Math.round(pageProgress * 100)).padStart(2, '0')}%
    </div>
    <div className="w-[1px] h-12 bg-white/15 relative overflow-hidden mr-1">
      <div
        className="w-full bg-[#38bdf8] transition-all duration-100"
        style={{ height: `${Math.round(pageProgress * 100)}%` }}
      />
    </div>
    <nav className="flex flex-col items-end gap-2">
      {chapters.map((ch) => {
        const isCurrent = ch.id === activeId
        return (
          <a
            key={ch.id}
            href={`#${ch.id}`}
            data-cursor="JUMP"
            className="group flex items-center gap-2 py-0.5"
          >
            <span
              className={`font-mono-tech text-[9px] tracking-widest uppercase px-2 py-0.5 rounded bg-[#040508]/88 border border-white/12 backdrop-blur-md transition-all duration-200 ${
                isCurrent
                  ? 'text-[#f4f7fb] opacity-0 group-hover/rail:opacity-100 translate-x-1 group-hover/rail:translate-x-0'
                  : 'text-[#8e9db6] opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0'
              }`}
            >
              {ch.index} {ch.label}
            </span>
            <span
              className={`block rounded-full transition-all duration-300 ${
                isCurrent
                  ? 'w-4 h-1.5 bg-[#38bdf8] shadow-[0_0_12px_#38bdf8]'
                  : 'w-1.5 h-1.5 bg-white/30 group-hover:bg-white/75'
              }`}
            />
          </a>
        )
      })}
    </nav>
  </aside>
)
