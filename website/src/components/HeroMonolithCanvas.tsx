import React, { useEffect, useRef } from 'react'

interface Props {
  scrollProgress: number // 0..1 across hero
}

interface Vec3 {
  x: number
  y: number
  z: number
}

interface Particle {
  angle: number
  radius: number
  yOffset: number
  speed: number
  size: number
  glyph: string
  hue: string
}

const CUBE_VERTS: Vec3[] = [
  { x: -1, y: -1, z: -1 },
  { x: 1, y: -1, z: -1 },
  { x: 1, y: 1, z: -1 },
  { x: -1, y: 1, z: -1 },
  { x: -1, y: -1, z: 1 },
  { x: 1, y: -1, z: 1 },
  { x: 1, y: 1, z: 1 },
  { x: -1, y: 1, z: 1 }
]

const CUBE_FACES: Array<{ indices: number[]; tint: string; stroke: string }> = [
  { indices: [0, 1, 2, 3], tint: 'rgba(15, 23, 42, 0.56)', stroke: 'rgba(148, 163, 184, 0.34)' },
  { indices: [4, 5, 6, 7], tint: 'rgba(12, 22, 38, 0.62)', stroke: 'rgba(56, 189, 248, 0.58)' },
  { indices: [0, 1, 5, 4], tint: 'rgba(244, 247, 251, 0.14)', stroke: 'rgba(244, 247, 251, 0.5)' },
  { indices: [2, 3, 7, 6], tint: 'rgba(8, 12, 22, 0.65)', stroke: 'rgba(56, 189, 248, 0.28)' },
  { indices: [1, 2, 6, 5], tint: 'rgba(56, 189, 248, 0.18)', stroke: 'rgba(56, 189, 248, 0.85)' },
  { indices: [0, 3, 7, 4], tint: 'rgba(99, 102, 241, 0.13)', stroke: 'rgba(148, 163, 184, 0.42)' }
]

const GLYPHS = ['01', '0x11', 'WDA', 'UAC:0', 'SHA', 'USB', 'NRO', 'J21', 'DX', 'IPC', '::', '[]']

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

    const particles: Particle[] = Array.from({ length: 42 }, (_, i) => ({
      angle: (i / 42) * Math.PI * 2,
      radius: 1.55 + (i % 5) * 0.34,
      yOffset: ((i % 7) - 3) * 0.24,
      speed: (i % 2 === 0 ? 1 : -1) * (0.08 + (i % 4) * 0.035),
      size: i % 5 === 0 ? 10 : 2.1,
      glyph: GLYPHS[i % GLYPHS.length],
      hue: i % 6 === 0 ? '#34d399' : i % 9 === 0 ? '#ff4d6d' : '#38bdf8'
    }))

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.75)
      width = canvas.clientWidth || window.innerWidth
      height = canvas.clientHeight || window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
    }

    const onPointerMove = (e: MouseEvent) => {
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2
    }

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('mousemove', onPointerMove, { passive: true })

    const rotate = (v: Vec3, rx: number, ry: number, rz: number): Vec3 => {
      // Rotate Y
      const cy = Math.cos(ry)
      const sy = Math.sin(ry)
      const x1 = v.x * cy - v.z * sy
      const z1 = v.x * sy + v.z * cy
      // Rotate X
      const cx = Math.cos(rx)
      const sx = Math.sin(rx)
      const y2 = v.y * cx - z1 * sx
      const z2 = v.y * sx + z1 * cx
      // Rotate Z
      const cz = Math.cos(rz)
      const sz = Math.sin(rz)
      return {
        x: x1 * cz - y2 * sz,
        y: x1 * sz + y2 * cz,
        z: z2
      }
    }

    const draw = (nowMs: number) => {
      const t = reducedMotion ? 0 : nowMs * 0.001
      const sp = Math.max(0, Math.min(1, scrollRef.current))

      pointer.x += (pointer.tx - pointer.x) * 0.06
      pointer.y += (pointer.ty - pointer.y) * 0.06

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)

      // Atmospheric deep studio backlight behind the monolith
      const cx = width * (width >= 1024 ? 0.66 : 0.5) - pointer.x * 26
      const cy = height * (width >= 1024 ? 0.5 : 0.42) - pointer.y * 18 - sp * 90

      const aura = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.min(width, height) * 0.52)
      aura.addColorStop(0, `rgba(56, 189, 248, ${0.22 * (1 - sp * 0.55)})`)
      aura.addColorStop(0.42, `rgba(59, 130, 246, ${0.1 * (1 - sp * 0.5)})`)
      aura.addColorStop(0.75, `rgba(255, 77, 109, ${0.035 * (1 - sp * 0.4)})`)
      aura.addColorStop(1, 'rgba(4, 5, 8, 0)')
      ctx.fillStyle = aura
      ctx.fillRect(0, 0, width, height)

      // Subtle architectural perspective grid on lower plane
      ctx.save()
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)'
      ctx.lineWidth = 1
      const spacing = 54
      const offsetY = (t * 14) % spacing
      for (let x = -width * 0.2; x < width * 1.2; x += spacing) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, height)
        ctx.stroke()
      }
      for (let y = offsetY; y < height; y += spacing) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(width, y)
        ctx.stroke()
      }
      ctx.restore()

      // Orbital concentric precision rings around the 3D monolith
      const baseScale = Math.min(width, height) * (width >= 1024 ? 0.165 : 0.13) * (1 + sp * 0.35)
      const rx = 0.56 + pointer.y * 0.32 + Math.sin(t * 0.45) * 0.08 + sp * 0.9
      const ry = t * 0.36 + pointer.x * 0.48 + sp * 1.8
      const rz = -0.18 + Math.cos(t * 0.3) * 0.06

      const project = (v: Vec3) => {
        const fov = 5.4
        const z = v.z + fov
        const scale = (baseScale * fov) / Math.max(1.2, z)
        return {
          x: cx + v.x * scale,
          y: cy + v.y * scale,
          z,
          scale
        }
      }

      // Draw tilted equatorial orbit rings
      for (let ringIdx = 0; ringIdx < 2; ringIdx++) {
        const ringRadius = ringIdx === 0 ? 1.95 : 2.55
        const ringTilt = ringIdx === 0 ? 0.28 : -0.42
        ctx.beginPath()
        const segs = 72
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2
          const pt = rotate(
            {
              x: Math.cos(a) * ringRadius,
              y: Math.sin(a) * Math.sin(ringTilt) * ringRadius,
              z: Math.sin(a) * Math.cos(ringTilt) * ringRadius
            },
            rx * 0.65,
            ry * (ringIdx === 0 ? 0.55 : -0.35),
            rz
          )
          const p = project(pt)
          if (i === 0) ctx.moveTo(p.x, p.y)
          else ctx.lineTo(p.x, p.y)
        }
        ctx.strokeStyle =
          ringIdx === 0 ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255, 255, 255, 0.08)'
        ctx.setLineDash(ringIdx === 0 ? [] : [4, 8])
        ctx.lineWidth = 1
        ctx.stroke()
        ctx.setLineDash([])
      }

      // Render orbital telemetry particles & glyphs
      for (const p of particles) {
        const ang = p.angle + t * p.speed + sp * 1.4
        const rad = p.radius * (1 + sp * 0.45)
        const v = rotate(
          {
            x: Math.cos(ang) * rad,
            y: p.yOffset + Math.sin(ang * 2 + t) * 0.14,
            z: Math.sin(ang) * rad
          },
          rx * 0.6,
          ry * 0.4,
          0
        )
        const proj = project(v)
        const alpha = Math.max(0.12, Math.min(0.85, (7 - proj.z) / 5.5)) * (1 - sp * 0.65)
        if (p.size >= 10) {
          ctx.font = '600 10px "JetBrains Mono", monospace'
          ctx.fillStyle = p.hue
          ctx.globalAlpha = alpha * 0.72
          ctx.fillText(p.glyph, proj.x, proj.y)
        } else {
          ctx.beginPath()
          ctx.arc(proj.x, proj.y, p.size, 0, Math.PI * 2)
          ctx.fillStyle = p.hue
          ctx.globalAlpha = alpha
          ctx.fill()
        }
      }
      ctx.globalAlpha = 1

      // Draw outer glass cube (painter's algorithm by face depth)
      const rotatedVerts = CUBE_VERTS.map((v) => rotate(v, rx, ry, rz))
      const projectedVerts = rotatedVerts.map(project)

      const sortedFaces = CUBE_FACES.map((face) => {
        const avgZ =
          face.indices.reduce((sum, idx) => sum + rotatedVerts[idx].z, 0) / face.indices.length
        return { face, avgZ }
      }).sort((a, b) => b.avgZ - a.avgZ)

      for (const { face } of sortedFaces) {
        ctx.beginPath()
        face.indices.forEach((idx, i) => {
          const p = projectedVerts[idx]
          if (i === 0) ctx.moveTo(p.x, p.y)
          else ctx.lineTo(p.x, p.y)
        })
        ctx.closePath()
        ctx.fillStyle = face.tint
        ctx.fill()
        ctx.strokeStyle = face.stroke
        ctx.lineWidth = 1.25
        ctx.stroke()
      }

      // Draw glowing inner prism core (0.54 scale)
      const innerVerts = CUBE_VERTS.map((v) =>
        rotate({ x: v.x * 0.54, y: v.y * 0.54, z: v.z * 0.54 }, -rx * 0.85, -ry * 1.25, rz)
      ).map(project)

      const coreEdges: Array<[number, number]> = [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 0],
        [4, 5],
        [5, 6],
        [6, 7],
        [7, 4],
        [0, 4],
        [1, 5],
        [2, 6],
        [3, 7]
      ]
      ctx.save()
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.82)'
      ctx.shadowColor = 'rgba(56, 189, 248, 0.9)'
      ctx.shadowBlur = 16
      ctx.lineWidth = 1.4
      for (const [a, b] of coreEdges) {
        ctx.beginPath()
        ctx.moveTo(innerVerts[a].x, innerVerts[a].y)
        ctx.lineTo(innerVerts[b].x, innerVerts[b].y)
        ctx.stroke()
      }
      ctx.restore()

      // Highlight corner vertices with precision nodes
      for (const p of projectedVerts) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, 2.3, 0, Math.PI * 2)
        ctx.fillStyle = '#f4f7fb'
        ctx.fill()
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(draw)
      }
    }

    rafId = window.requestAnimationFrame(draw)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', onPointerMove)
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
