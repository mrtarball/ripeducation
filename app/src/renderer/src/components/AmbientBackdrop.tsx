import React, { useEffect, useRef } from 'react'
import type { AnimatedBackgroundId, ThemeId } from '@shared/types'

export function isGlassTheme(theme: ThemeId): boolean {
  return theme.startsWith('glass-')
}

export function isLightTheme(theme: ThemeId): boolean {
  return theme === 'light' || theme === 'glass-frost'
}

interface Props {
  theme: ThemeId
  mode: AnimatedBackgroundId
}

interface Star {
  x: number
  y: number
  r: number
  speed: number
  phase: number
  tintIdx: number
}

interface ShootingStar {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
}

interface BokehParticle {
  x: number
  y: number
  r: number
  vx: number
  vy: number
  phase: number
  alpha: number
  tintIdx: number
}

const THEME_PALETTES: Record<ThemeId, [string, string, string]> = {
  obsidian: ['148, 163, 184', '56, 189, 248', '99, 102, 241'],
  midnight: ['56, 189, 248', '59, 130, 246', '129, 140, 248'],
  emerald: ['52, 211, 153', '16, 185, 129', '56, 189, 248'],
  crimson: ['251, 113, 133', '244, 63, 94', '192, 132, 252'],
  light: ['14, 165, 233', '99, 102, 241', '56, 189, 248'],
  'glass-deck': ['10, 132, 255', '100, 210, 255', '191, 90, 242'],
  'glass-sunset': ['255, 107, 74', '255, 159, 10', '255, 55, 95'],
  'glass-aurora': ['48, 209, 88', '0, 229, 200', '56, 189, 248'],
  'glass-sakura': ['255, 77, 141', '192, 132, 252', '253, 164, 175'],
  'glass-frost': ['0, 122, 255', '125, 168, 255', '175, 130, 255'],
  'glass-cyber': ['0, 229, 255', '139, 92, 246', '56, 189, 248']
}

const CanvasBackdrop: React.FC<{
  theme: ThemeId
  variant: 'starfield' | 'particles'
}> = ({ theme, variant }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const palette = THEME_PALETTES[theme] || THEME_PALETTES['glass-deck']
    const light = isLightTheme(theme)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let width = window.innerWidth
    let height = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    // Deterministic-feel seeds for crisp layout on frame 1
    const stars: Star[] = Array.from({ length: 95 }, (_, i) => ({
      x: ((i * 197.3) % 1000) / 1000 * width,
      y: ((i * 353.7) % 1000) / 1000 * height,
      r: 0.7 + ((i * 17) % 10) * 0.16,
      speed: 0.08 + ((i * 13) % 10) * 0.025,
      phase: i * 0.61,
      tintIdx: i % 3
    }))

    let shooter: ShootingStar | null = null
    let nextShootFrame = 140

    const bokeh: BokehParticle[] = Array.from({ length: 34 }, (_, i) => ({
      x: ((i * 271.1) % 1000) / 1000 * width,
      y: ((i * 419.9) % 1000) / 1000 * height,
      r: 22 + ((i * 29) % 58),
      vx: (((i % 7) - 3) * 0.09),
      vy: -(0.14 + ((i * 11) % 10) * 0.03),
      phase: i * 0.85,
      alpha: light ? 0.13 + ((i * 7) % 10) * 0.014 : 0.12 + ((i * 7) % 10) * 0.018,
      tintIdx: i % 3
    }))

    let rafId = 0
    let frame = 0

    const draw = () => {
      frame++
      ctx.clearRect(0, 0, width, height)

      if (variant === 'starfield') {
        for (const s of stars) {
          if (!reducedMotion) {
            s.y -= s.speed
            if (s.y < -4) {
              s.y = height + 4
              s.x = (s.x + width * 0.37) % width
            }
          }
          const twinkle = 0.42 + 0.58 * Math.sin(frame * 0.028 + s.phase)
          const rgb = s.tintIdx === 0 && !light ? '248, 251, 255' : palette[s.tintIdx]
          const alpha = (light ? 0.55 : 0.82) * twinkle

          ctx.beginPath()
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`
          ctx.fill()

          if (s.r > 1.7) {
            ctx.beginPath()
            ctx.arc(s.x, s.y, s.r * 3.1, 0, Math.PI * 2)
            ctx.fillStyle = `rgba(${palette[s.tintIdx]}, ${(alpha * 0.18).toFixed(3)})`
            ctx.fill()
          }
        }

        if (!reducedMotion) {
          if (!shooter && frame >= nextShootFrame) {
            shooter = {
              x: width * (0.15 + Math.random() * 0.65),
              y: height * (0.06 + Math.random() * 0.3),
              vx: 7.5,
              vy: 3.2,
              life: 0,
              maxLife: 42
            }
            nextShootFrame = frame + 210 + Math.floor(Math.random() * 200)
          }
          if (shooter) {
            shooter.x += shooter.vx
            shooter.y += shooter.vy
            shooter.life++
            const prog = shooter.life / shooter.maxLife
            const opacity = Math.sin(prog * Math.PI) * (light ? 0.55 : 0.85)
            const tailX = shooter.x - shooter.vx * 8
            const tailY = shooter.y - shooter.vy * 8
            const grad = ctx.createLinearGradient(tailX, tailY, shooter.x, shooter.y)
            grad.addColorStop(0, `rgba(${palette[1]}, 0)`)
            grad.addColorStop(1, `rgba(${light ? palette[0] : '255, 255, 255'}, ${opacity.toFixed(3)})`)
            ctx.strokeStyle = grad
            ctx.lineWidth = 1.6
            ctx.beginPath()
            ctx.moveTo(tailX, tailY)
            ctx.lineTo(shooter.x, shooter.y)
            ctx.stroke()
            if (shooter.life >= shooter.maxLife) shooter = null
          }
        }
      } else {
        // Luminous iOS Bokeh spheres
        for (const p of bokeh) {
          if (!reducedMotion) {
            p.x += p.vx
            p.y += p.vy
            if (p.y < -p.r * 2) {
              p.y = height + p.r * 2
              p.x = (p.x + width * 0.29) % width
            }
            if (p.x < -p.r * 2) p.x = width + p.r * 2
            if (p.x > width + p.r * 2) p.x = -p.r * 2
          }

          const pulse = 0.72 + 0.28 * Math.sin(frame * 0.018 + p.phase)
          const rgb = palette[p.tintIdx]
          const a = p.alpha * pulse
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r)
          grad.addColorStop(0, `rgba(${rgb}, ${(a * 1.15).toFixed(3)})`)
          grad.addColorStop(0.55, `rgba(${rgb}, ${(a * 0.42).toFixed(3)})`)
          grad.addColorStop(1, `rgba(${rgb}, 0)`)

          ctx.beginPath()
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
          ctx.fillStyle = grad
          ctx.fill()
        }
      }

      if (!reducedMotion && !document.hidden) {
        rafId = window.requestAnimationFrame(draw)
      }
    }

    draw()

    const onVis = () => {
      if (!document.hidden && !reducedMotion) {
        window.cancelAnimationFrame(rafId)
        rafId = window.requestAnimationFrame(draw)
      }
    }
    document.addEventListener('visibilitychange', onVis)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [theme, variant])

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  )
}

export const AmbientBackdrop: React.FC<Props> = ({ theme, mode }) => {
  if (mode === 'none') return null

  return (
    <div className="ambient-backdrop" aria-hidden="true">
      {mode === 'orbs' && (
        <>
          <div className="glass-deck-orb glass-deck-orb-1" />
          <div className="glass-deck-orb glass-deck-orb-2" />
          <div className="glass-deck-orb glass-deck-orb-3" />
          <div className="glass-deck-orb glass-deck-orb-4" />
        </>
      )}

      {mode === 'aurora' && (
        <>
          <div className="ambient-aurora-ribbon ambient-aurora-1" />
          <div className="ambient-aurora-ribbon ambient-aurora-2" />
          <div className="ambient-aurora-ribbon ambient-aurora-3" />
        </>
      )}

      {mode === 'mesh' && (
        <>
          <div className="ambient-mesh-wheel ambient-mesh-1" />
          <div className="ambient-mesh-wheel ambient-mesh-2" />
        </>
      )}

      {mode === 'grid' && (
        <>
          <div className="glass-deck-orb glass-deck-orb-1 opacity-55" />
          <div className="glass-deck-orb glass-deck-orb-3 opacity-55" />
          <div className="ambient-cyber-grid" />
          <div className="ambient-cyber-scan" />
        </>
      )}

      {(mode === 'starfield' || mode === 'particles') && (
        <>
          <div className="glass-deck-orb glass-deck-orb-1 opacity-50" />
          <div className="glass-deck-orb glass-deck-orb-2 opacity-45" />
          <div className="glass-deck-orb glass-deck-orb-3 opacity-45" />
          <CanvasBackdrop theme={theme} variant={mode} />
        </>
      )}
    </div>
  )
}
