import React, { useEffect, useRef } from 'react'

interface Props {
  scrollProgress: number
}

/**
 * Volumetric Liquid-Light & Chromatic Horizon Canvas.
 * Renders sculptural aurora light curtains, soft refractive bokeh halos,
 * and subtle architectural dust reacting smoothly to pointer parallax and scroll.
 */
export const HeroMonolithCanvas: React.FC<Props> = ({ scrollProgress }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const scrollRef = useRef(scrollProgress)
  scrollRef.current = scrollProgress

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let rafId = 0
    let width = 0
    let height = 0
    let dpr = 1
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 }

    const stars = Array.from({ length: 68 }, (_, i) => ({
      x: ((i * 73.13) % 100) / 100,
      y: ((i * 41.79) % 100) / 100,
      r: (i % 4 === 0 ? 1.6 : 0.9),
      phase: i * 0.7,
      speed: 0.4 + (i % 5) * 0.25,
      tint: i % 5 === 0 ? '#38bdf8' : i % 7 === 0 ? '#818cf8' : '#f4f7fb'
    }))

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.75)
      width = canvas.clientWidth || window.innerWidth
      height = canvas.clientHeight || window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
    }

    const onMouseMove = (e: MouseEvent) => {
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2
    }

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('mousemove', onMouseMove, { passive: true })

    const draw = (nowMs: number) => {
      const t = reducedMotion ? 0 : nowMs * 0.001
      const sp = Math.max(0, Math.min(1, scrollRef.current))
      pointer.x += (pointer.tx - pointer.x) * 0.055
      pointer.y += (pointer.ty - pointer.y) * 0.055

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)

      // 1. Rich Multi-Layered Chromatic Backlight Orbs (Apple/VisionOS Liquid Glass atmosphere)
      const orbs = [
        {
          x: width * 0.72 - pointer.x * 36 + Math.sin(t * 0.35) * 42,
          y: height * 0.46 - pointer.y * 28 - sp * 110 + Math.cos(t * 0.28) * 26,
          r: Math.max(width, height) * 0.46,
          c0: 'rgba(56, 189, 248, 0.30)',
          c1: 'rgba(37, 99, 235, 0.14)',
          c2: 'rgba(4, 5, 8, 0)'
        },
        {
          x: width * 0.56 + pointer.x * 24 + Math.cos(t * 0.24) * 55,
          y: height * 0.22 - pointer.y * 20 - sp * 80,
          r: Math.max(width, height) * 0.38,
          c0: 'rgba(129, 140, 248, 0.22)',
          c1: 'rgba(99, 102, 241, 0.09)',
          c2: 'rgba(4, 5, 8, 0)'
        },
        {
          x: width * 0.84 - pointer.x * 22,
          y: height * 0.78 - sp * 60 + Math.sin(t * 0.3) * 28,
          r: Math.max(width, height) * 0.32,
          c0: 'rgba(52, 211, 153, 0.16)',
          c1: 'rgba(16, 185, 129, 0.05)',
          c2: 'rgba(4, 5, 8, 0)'
        },
        {
          x: width * 0.14 + pointer.x * 16,
          y: height * 0.72 - sp * 50,
          r: Math.max(width, height) * 0.30,
          c0: 'rgba(255, 77, 109, 0.10)',
          c1: 'rgba(255, 77, 109, 0.03)',
          c2: 'rgba(4, 5, 8, 0)'
        }
      ]

      for (const o of orbs) {
        const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r)
        g.addColorStop(0, o.c0)
        g.addColorStop(0.45, o.c1)
        g.addColorStop(1, o.c2)
        ctx.fillStyle = g
        ctx.fillRect(0, 0, width, height)
      }

      // 2. Sculptural Flowing Glass Light Ribbons across the diagonal
      ctx.save()
      ctx.globalCompositeOperation = 'screen'
      for (let b = 0; b < 3; b++) {
        ctx.beginPath()
        const baseY = height * (0.28 + b * 0.2) - sp * 70
        for (let x = -40; x <= width + 40; x += 28) {
          const nx = x / width
          const wave =
            Math.sin(nx * 3.6 + t * (0.42 + b * 0.12) + b * 1.6) * (36 + b * 14) +
            Math.cos(nx * 6.2 - t * 0.25 + b) * 18 -
            pointer.y * 18
          const y = baseY + wave + (nx - 0.5) * -120
          if (x === -40) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        const grad = ctx.createLinearGradient(0, 0, width, height)
        if (b === 0) {
          grad.addColorStop(0, 'rgba(56, 189, 248, 0)')
          grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.16)')
          grad.addColorStop(0.85, 'rgba(129, 140, 248, 0.12)')
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)')
        } else if (b === 1) {
          grad.addColorStop(0, 'rgba(129, 140, 248, 0)')
          grad.addColorStop(0.55, 'rgba(244, 247, 251, 0.08)')
          grad.addColorStop(0.9, 'rgba(52, 211, 153, 0.1)')
          grad.addColorStop(1, 'rgba(52, 211, 153, 0)')
        } else {
          grad.addColorStop(0, 'rgba(56, 189, 248, 0)')
          grad.addColorStop(0.65, 'rgba(56, 189, 248, 0.1)')
          grad.addColorStop(1, 'rgba(255, 77, 109, 0.08)')
        }
        ctx.strokeStyle = grad
        ctx.lineWidth = b === 0 ? 2.2 : 1.35
        ctx.stroke()
      }
      ctx.restore()

      // 3. Subtle Radial Architectural Hairline Grid (fades softly toward edges)
      ctx.save()
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.042)'
      ctx.lineWidth = 1
      const step = 64
      for (let x = 0; x < width; x += step) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, height)
        ctx.stroke()
      }
      for (let y = 0; y < height; y += step) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(width, y)
        ctx.stroke()
      }
      ctx.restore()

      // 4. Fine Twinkling Starlight Dust
      for (const s of stars) {
        const px = s.x * width - pointer.x * (8 + s.r * 6)
        const py = s.y * height - pointer.y * (6 + s.r * 4) - sp * 45
        const twinkle = 0.22 + 0.58 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase))
        ctx.globalAlpha = twinkle * (1 - sp * 0.6)
        ctx.fillStyle = s.tint
        ctx.beginPath()
        ctx.arc(px, py, s.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(draw)
      }
    }

    rafId = window.requestAnimationFrame(draw)
    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', onMouseMove)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  )
}
