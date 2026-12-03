/* eslint-disable */
;(function () {
  const canvas = document.getElementById('stage')
  const ctx = canvas.getContext('2d', { alpha: false })

  const W = 1920
  const H = 1080
  const FPS = 24
  const TOTAL_FRAMES = 2160

  const DATA = window.__EXPLAINER_DATA__ || { spectrumFrames: [], imageMap: {} }
  const IMAGES = {}

  const SCENES = [
    {
      id: 'act1_thesis',
      num: '01',
      shortTitle: 'ZERO-ADMIN ARCHITECTURE',
      startSec: 0.0,
      endSec: 11.0,
      voStartSec: 0.7,
      subtitle:
        'Every restricted PC blocks traditional installers with administrator prompts. Meet EDU.RIP — a zero-admin portable gaming, applications, and entertainment hub that runs entirely inside your user folder.'
    },
    {
      id: 'act2_boot_glass',
      num: '02',
      shortTitle: 'BOOT & SMOKED GLASS UI',
      startSec: 11.0,
      endSec: 22.0,
      voStartSec: 11.5,
      subtitle:
        'A two-stage readiness screen initializes your LocalAppData workspace in milliseconds, opening into an Architectural Smoked Glass deck with five hardware finishes and live English and Portuguese switching.'
    },
    {
      id: 'act3_minecraft',
      num: '03',
      shortTitle: 'MINECRAFT OFFLINE UUID v3 & OAUTH2',
      startSec: 22.0,
      endSec: 36.0,
      voStartSec: 22.5,
      subtitle:
        'Play Minecraft Java offline immediately with deterministic RFC 4122 version-3 UUIDs and live 3D avatars from MC-Heads, or sign in with Microsoft OAuth. Portable Eclipse Temurin Java runtimes install automatically.'
    },
    {
      id: 'act4_modrinth',
      num: '04',
      shortTitle: 'MODRINTH API v2 & 12x .MRPACK',
      startSec: 36.0,
      endSec: 49.0,
      voStartSec: 36.5,
      subtitle:
        'Browse thousands of Modrinth modpacks by loader and game version. Clicking install unpacks mrpack archives, applies overrides, and verifies every mod JAR across twelve parallel SHA-1 download workers.'
    },
    {
      id: 'act5_steam_apps',
      num: '05',
      shortTitle: 'STEAM RUNASINVOKER & PORTABLE APPS',
      startSec: 49.0,
      endSec: 62.0,
      voStartSec: 49.5,
      subtitle:
        'EDU.RIP runs the official Steam installer under the RunAsInvoker compatibility layer directly inside LocalAppData without elevation — alongside Discord, VLC, 7-Zip, Notepad++, and five open-source games.'
    },
    {
      id: 'act6_streaming_ublock',
      num: '06',
      shortTitle: 'CINEJOY & uBLOCK ORIGIN LITE MV3',
      startSec: 62.0,
      endSec: 74.5,
      voStartSec: 62.4,
      subtitle:
        'Stream movies on CineJoy, launch Web Arcades like Poki and itch.io, or open isolated social tabs. Every embedded Chromium view is protected by a bundled Manifest V3 uBlock Origin Lite ad and popunder blocker.'
    },
    {
      id: 'act7_website',
      num: '07',
      shortTitle: 'INTERACTIVE ASCII SHOWCASE WEB',
      startSec: 74.5,
      endSec: 83.2,
      voStartSec: 74.7,
      subtitle:
        'Paired with a 60fps ASCII showcase website featuring laser-scanned typography, a live browser UUID v3 calculator, and cryptographic SHA-256 verification.'
    },
    {
      id: 'act8_finale',
      num: '08',
      shortTitle: 'EDU.RIP v1.0.0 RELEASE',
      startSec: 83.2,
      endSec: 90.0,
      voStartSec: 83.5,
      subtitle:
        'EDU.RIP version 1.0. One portable executable. Zero administrator prompts. Unlimited possibilities.'
    }
  ]

  // Math & Easing Helpers
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
  const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1)
  const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1)
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3)
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(t, 0, 1)))
  const easeInOutCubic = (t) => {
    const x = clamp(t, 0, 1)
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
  }
  const easeOutBack = (t) => {
    const x = clamp(t, 0, 1)
    const c1 = 1.70158
    const c3 = c1 + 1
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
  }

  const FONT_DISPLAY = '"Schibsted Grotesk", sans-serif'
  const FONT_SANS = '"Plus Jakarta Sans", sans-serif'
  const FONT_MONO = '"JetBrains Mono", monospace'

  // Preload all images and fonts
  window.__waitReady = async function () {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready
    }
    const entries = Object.entries(DATA.imageMap || {})
    await Promise.all(
      entries.map(
        ([key, src]) =>
          new Promise((resolve, reject) => {
            const img = new Image()
            img.onload = () => {
              IMAGES[key] = img
              resolve()
            }
            img.onerror = reject
            img.src = src
          })
      )
    )
    return true
  }

  // Drawing Primitives
  function fillRoundRect(x, y, w, h, r, fillStyle) {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fillStyle = fillStyle
    ctx.fill()
  }

  function strokeRoundRect(x, y, w, h, r, strokeStyle, lineWidth = 1) {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.strokeStyle = strokeStyle
    ctx.lineWidth = lineWidth
    ctx.stroke()
  }

  function drawGlassCard(x, y, w, h, r = 18, opts = {}) {
    const {
      bg = 'rgba(18, 20, 26, 0.88)',
      border = 'rgba(244, 246, 250, 0.11)',
      topHighlight = 'rgba(255, 255, 255, 0.18)',
      glowColor = null,
      shadowAlpha = 0.55
    } = opts

    ctx.save()
    if (shadowAlpha > 0) {
      ctx.shadowColor = glowColor || `rgba(0, 0, 0, ${shadowAlpha})`
      ctx.shadowBlur = glowColor ? 32 : 28
      ctx.shadowOffsetY = glowColor ? 0 : 14
    }
    fillRoundRect(x, y, w, h, r, bg)
    ctx.restore()

    strokeRoundRect(x, y, w, h, r, border, 1.2)

    // Top specular highlight line
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(x + r, y + 0.6)
    ctx.lineTo(x + w - r, y + 0.6)
    const grad = ctx.createLinearGradient(x, y, x + w, y)
    grad.addColorStop(0, 'rgba(255,255,255,0)')
    grad.addColorStop(0.5, topHighlight)
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.strokeStyle = grad
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.restore()
  }

  function drawPill(x, y, text, opts = {}) {
    const {
      bg = 'rgba(59, 102, 245, 0.16)',
      border = 'rgba(120, 158, 255, 0.36)',
      color = '#789eff',
      dotColor = null,
      fontSize = 12,
      padX = 12,
      height = 28
    } = opts

    ctx.save()
    ctx.font = `600 ${fontSize}px ${FONT_MONO}`
    const textW = ctx.measureText(text).width
    const dotSpace = dotColor ? 14 : 0
    const totalW = textW + padX * 2 + dotSpace

    fillRoundRect(x, y, totalW, height, height / 2, bg)
    strokeRoundRect(x, y, totalW, height, height / 2, border, 1)

    if (dotColor) {
      ctx.beginPath()
      ctx.arc(x + padX + 4, y + height / 2, 4, 0, Math.PI * 2)
      ctx.fillStyle = dotColor
      ctx.fill()
    }

    ctx.fillStyle = color
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.fillText(text, x + padX + dotSpace, y + height / 2 + 0.5)
    ctx.restore()
    return totalW
  }

  /**
   * 3D Isometric Folded Prism Emblem (EDU.RIP Brand Mark)
   */
  function drawPrismEmblem(cx, cy, radius, t, glowIntensity = 0.5) {
    ctx.save()
    ctx.translate(cx, cy)

    if (glowIntensity > 0) {
      const g = ctx.createRadialGradient(0, 0, radius * 0.1, 0, 0, radius * 2.2)
      g.addColorStop(0, `rgba(59, 102, 245, ${0.42 * glowIntensity})`)
      g.addColorStop(0.5, `rgba(120, 158, 255, ${0.14 * glowIntensity})`)
      g.addColorStop(1, 'rgba(59, 102, 245, 0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(0, 0, radius * 2.2, 0, Math.PI * 2)
      ctx.fill()
    }

    const wobble = Math.sin(t * 1.8) * 0.08
    ctx.rotate(wobble)

    // Outer hexagonal smoked container
    ctx.beginPath()
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2
      const px = Math.cos(a) * radius
      const py = Math.sin(a) * radius
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.fillStyle = '#12151e'
    ctx.fill()
    ctx.strokeStyle = 'rgba(120, 158, 255, 0.45)'
    ctx.lineWidth = Math.max(1.5, radius * 0.05)
    ctx.stroke()

    const rIn = radius * 0.72
    const top = { x: 0, y: -rIn }
    const right = { x: rIn * 0.866, y: -rIn * 0.5 }
    const botRight = { x: rIn * 0.866, y: rIn * 0.5 }
    const bot = { x: 0, y: rIn }
    const botLeft = { x: -rIn * 0.866, y: rIn * 0.5 }
    const left = { x: -rIn * 0.866, y: -rIn * 0.5 }
    const center = { x: 0, y: 0 }

    // Top-left facet (Polar Ice)
    ctx.beginPath()
    ctx.moveTo(top.x, top.y)
    ctx.lineTo(right.x, right.y)
    ctx.lineTo(center.x, center.y)
    ctx.lineTo(left.x, left.y)
    ctx.closePath()
    const gradTop = ctx.createLinearGradient(left.x, top.y, right.x, center.y)
    gradTop.addColorStop(0, '#f5f7fa')
    gradTop.addColorStop(1, '#98b4ff')
    ctx.fillStyle = gradTop
    ctx.fill()

    // Right facet (Cobalt Telemetry)
    ctx.beginPath()
    ctx.moveTo(center.x, center.y)
    ctx.lineTo(right.x, right.y)
    ctx.lineTo(botRight.x, botRight.y)
    ctx.lineTo(bot.x, bot.y)
    ctx.closePath()
    const gradRight = ctx.createLinearGradient(0, -rIn * 0.5, rIn, rIn)
    gradRight.addColorStop(0, '#4e76f7')
    gradRight.addColorStop(1, '#1d3996')
    ctx.fillStyle = gradRight
    ctx.fill()

    // Left facet (Smoked Obsidian Trench + inner fold)
    ctx.beginPath()
    ctx.moveTo(center.x, center.y)
    ctx.lineTo(bot.x, bot.y)
    ctx.lineTo(botLeft.x, botLeft.y)
    ctx.lineTo(left.x, left.y)
    ctx.closePath()
    ctx.fillStyle = '#25335a'
    ctx.fill()

    // Inner core diamond highlight
    ctx.beginPath()
    ctx.arc(0, 0, radius * 0.12, 0, Math.PI * 2)
    ctx.fillStyle = '#ffffff'
    ctx.fill()

    ctx.restore()
  }

  /**
   * Renders a real high-resolution app/website screenshot inside a Smoked-Glass Desktop Window Chassis
   */
  function drawAppScreenshotWindow(imgKey, x, y, w, h, titleText, badgeText, opts = {}) {
    const img = IMAGES[imgKey]
    const headerH = opts.headerH || 34
    const r = opts.radius || 16

    ctx.save()
    drawGlassCard(x, y, w, h, r, {
      bg: '#0c0e14',
      border: opts.highlightBorder || 'rgba(244, 246, 250, 0.16)',
      glowColor: opts.glowColor || null,
      shadowAlpha: 0.72
    })

    // Window titlebar
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, w, headerH, [r, r, 0, 0])
    ctx.fillStyle = '#141720'
    ctx.fill()
    ctx.restore()

    // Window traffic / control dots
    const dotColors = ['#3b66f5', '#34d399', 'rgba(245,247,250,0.22)']
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.arc(x + 18 + i * 14, y + headerH / 2, 4, 0, Math.PI * 2)
      ctx.fillStyle = dotColors[i]
      ctx.fill()
    }

    ctx.font = `600 12px ${FONT_MONO}`
    ctx.fillStyle = '#c4cad4'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.fillText(titleText, x + 66, y + headerH / 2 + 0.5)

    if (badgeText) {
      ctx.fillStyle = '#34d399'
      ctx.textAlign = 'right'
      ctx.fillText(badgeText, x + w - 16, y + headerH / 2 + 0.5)
    }

    // Clip and draw screenshot
    if (img) {
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(x + 2, y + headerH, w - 4, h - headerH - 2, [0, 0, r - 2, r - 2])
      ctx.clip()
      ctx.drawImage(img, x + 2, y + headerH, w - 4, h - headerH - 2)
      ctx.restore()
    }

    ctx.restore()
  }

  /**
   * Draws an animated cursor + click ripple
   */
  function drawAnimatedCursor(x, y, clickProgress = 0, label = '') {
    ctx.save()
    if (clickProgress > 0 && clickProgress < 1) {
      const ripR = 8 + clickProgress * 36
      ctx.beginPath()
      ctx.arc(x, y, ripR, 0, Math.PI * 2)
      ctx.strokeStyle = `rgba(120, 158, 255, ${(1 - clickProgress) * 0.85})`
      ctx.lineWidth = 2.5
      ctx.stroke()
    }

    ctx.translate(x, y)
    ctx.shadowColor = 'rgba(0,0,0,0.75)'
    ctx.shadowBlur = 12
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, 22)
    ctx.lineTo(6, 17)
    ctx.lineTo(11, 26)
    ctx.lineTo(15, 24)
    ctx.lineTo(10, 15)
    ctx.lineTo(18, 15)
    ctx.closePath()
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    ctx.strokeStyle = '#3b66f5'
    ctx.lineWidth = 1.6
    ctx.stroke()

    if (label) {
      drawPill(20, 14, label, {
        bg: 'rgba(18, 20, 26, 0.94)',
        border: 'rgba(59, 102, 245, 0.65)',
        color: '#f5f7fa',
        dotColor: '#34d399',
        fontSize: 11,
        height: 24
      })
    }
    ctx.restore()
  }

  /**
   * Draws the ambient background: Abyssal Carbon + architectural grid + 58-deg trajectory light streaks
   */
  function drawAmbientBackground(t) {
    ctx.fillStyle = '#08090c'
    ctx.fillRect(0, 0, W, H)

    // Radial cobalt/obsidian atmosphere glow
    const rad = ctx.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.45, W * 0.65)
    rad.addColorStop(0, 'rgba(59, 102, 245, 0.08)')
    rad.addColorStop(0.55, 'rgba(18, 20, 26, 0.04)')
    rad.addColorStop(1, 'rgba(8, 9, 12, 0)')
    ctx.fillStyle = rad
    ctx.fillRect(0, 0, W, H)

    // Architectural 64px blueprint hairlines
    ctx.save()
    ctx.strokeStyle = 'rgba(244, 246, 250, 0.026)'
    ctx.lineWidth = 1
    const shiftX = (t * 14) % 64
    for (let x = -shiftX; x < W; x += 64) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, H)
      ctx.stroke()
    }
    for (let y = 0; y < H; y += 64) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(W, y)
      ctx.stroke()
    }
    ctx.restore()

    // 58-degree Trajectory Light Streaks (inspired by anticheat.ac)
    ctx.save()
    const angle = (58 * Math.PI) / 180
    const dx = Math.cos(angle)
    const dy = Math.sin(angle)
    for (let i = 0; i < 14; i++) {
      const speed = 150 + (i % 4) * 55
      const travel = ((t * speed + i * 230) % 1800) - 300
      const baseX = ((i * 173) % W) - 200
      const x1 = baseX + dx * travel
      const y1 = -120 + dy * travel
      const len = 140 + (i % 3) * 80
      const x2 = x1 + dx * len
      const y2 = y1 + dy * len

      const grad = ctx.createLinearGradient(x1, y1, x2, y2)
      const col = i % 3 === 0 ? '52, 211, 153' : '120, 158, 255'
      grad.addColorStop(0, `rgba(${col}, 0)`)
      grad.addColorStop(0.7, `rgba(${col}, 0.11)`)
      grad.addColorStop(1, `rgba(${col}, 0.28)`)

      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.strokeStyle = grad
      ctx.lineWidth = 1.4
      ctx.stroke()
    }
    ctx.restore()
  }

  /**
   * Live 60fps-style ASCII Cell-Grid Field & Articulated Streams
   */
  const ASCII_RAMP = ' .-=+xX0S8#@'
  function drawAsciiField(t, regionX, regionY, regionW, regionH, intensity = 1.0) {
    ctx.save()
    const cellW = 16
    const cellH = 18
    const cols = Math.floor(regionW / cellW)
    const rows = Math.floor(regionH / cellH)
    ctx.font = `600 12px ${FONT_MONO}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const streams = [
      { freq: 0.09, speed: 2.2, yOff: 0.28, color: '#3b66f5', phase: 0.0 },
      { freq: 0.11, speed: -1.9, yOff: 0.56, color: '#34d399', phase: 2.1 },
      { freq: 0.08, speed: 1.6, yOff: 0.74, color: '#789eff', phase: 4.2 }
    ]

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = regionX + c * cellW + cellW * 0.5
        const py = regionY + r * cellH + cellH * 0.5

        let maxEnergy = 0
        let chosenColor = 'rgba(155, 163, 176, 0.16)'

        for (const st of streams) {
          const waveY =
            rows * st.yOff +
            Math.sin(c * st.freq + t * st.speed + st.phase) * (rows * 0.18) +
            Math.cos(c * 0.04 - t * 1.1) * 2.5
          const dist = Math.abs(r - waveY)
          if (dist < 3.6) {
            const e = (1 - dist / 3.6) * intensity
            if (e > maxEnergy) {
              maxEnergy = e
              chosenColor = st.color
            }
          }
        }

        if (maxEnergy > 0.08) {
          const idx = Math.min(
            ASCII_RAMP.length - 1,
            Math.floor(maxEnergy * (ASCII_RAMP.length - 1))
          )
          const ch = ASCII_RAMP[idx]
          ctx.fillStyle = maxEnergy > 0.72 ? '#f5f7fa' : chosenColor
          ctx.globalAlpha = clamp(maxEnergy * 0.95, 0.12, 0.95)
          ctx.fillText(ch, px, py)
        } else if ((c + r) % 3 === 0) {
          ctx.fillStyle = 'rgba(155, 163, 176, 0.12)'
          ctx.globalAlpha = 0.35 * intensity
          ctx.fillText((c * r + Math.floor(t * 4)) % 2 === 0 ? '+' : '·', px, py)
        }
      }
    }
    ctx.restore()
  }

  /**
   * ScanWord Laser-Beam Typography (sweeps a cobalt-white laser beam that scrambles letters under the beam)
   */
  const SCRAMBLE_CHARS = '@#S8X0+=*<>[]'
  function drawScanWordText(text, x, y, fontSize, beamNorm, accentColor = '#789eff') {
    ctx.save()
    ctx.font = `800 ${fontSize}px ${FONT_DISPLAY}`
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'

    const chars = text.split('')
    let curX = x
    const totalW = ctx.measureText(text).width
    const beamX = x + totalW * beamNorm

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i]
      const cw = ctx.measureText(ch).width
      const charCenter = curX + cw * 0.5
      const dist = Math.abs(charCenter - beamX)
      const scrambleZone = fontSize * 0.65

      if (beamNorm > 0 && beamNorm < 1 && dist < scrambleZone && ch !== ' ') {
        const scrIdx = (i * 7 + Math.floor(beamNorm * 45)) % SCRAMBLE_CHARS.length
        ctx.font = `700 ${Math.round(fontSize * 0.92)}px ${FONT_MONO}`
        ctx.fillStyle = dist < scrambleZone * 0.45 ? '#ffffff' : accentColor
        ctx.fillText(SCRAMBLE_CHARS[scrIdx], curX, y)
        ctx.font = `800 ${fontSize}px ${FONT_DISPLAY}`
      } else {
        ctx.fillStyle = charCenter < beamX ? accentColor : '#f5f7fa'
        ctx.fillText(ch, curX, y)
      }
      curX += cw
    }

    // Draw vertical ScanWord laser beam if active
    if (beamNorm > 0.01 && beamNorm < 0.99) {
      const topY = y - fontSize * 0.92
      const botY = y + fontSize * 0.18
      const trailGrad = ctx.createLinearGradient(beamX - 80, 0, beamX + 16, 0)
      trailGrad.addColorStop(0, 'rgba(59, 102, 245, 0)')
      trailGrad.addColorStop(0.85, 'rgba(120, 158, 255, 0.32)')
      trailGrad.addColorStop(1, 'rgba(255, 255, 255, 0)')
      ctx.fillStyle = trailGrad
      ctx.fillRect(beamX - 80, topY, 96, botY - topY)

      ctx.beginPath()
      ctx.moveTo(beamX, topY - 6)
      ctx.lineTo(beamX, botY + 6)
      ctx.strokeStyle = '#ffffff'
      ctx.shadowColor = '#3b66f5'
      ctx.shadowBlur = 18
      ctx.lineWidth = 3
      ctx.stroke()
    }

    ctx.restore()
    return totalW
  }

  /**
   * Hand-drawn Curved SVG Underline (inspired by anticheat.ac CurvedWord)
   */
  function drawCurvedUnderline(x, y, width, drawProgress = 1.0, color = '#3b66f5') {
    if (drawProgress <= 0) return
    ctx.save()
    const endX = x + width * clamp(drawProgress, 0, 1)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.bezierCurveTo(
      x + width * 0.25,
      y - 6,
      x + width * 0.65,
      y + 6,
      endX,
      y - 2
    )
    ctx.strokeStyle = color
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.shadowColor = color
    ctx.shadowBlur = 12
    ctx.stroke()
    ctx.restore()
  }

  // ============================================================================
  // ACT 1 (0.0s .. 11.0s): THE THESIS — LOCKED-DOWN PC VS. ZERO-ADMIN FREEDOM
  // ============================================================================
  function renderAct1(t, localT) {
    // Background ASCII field ramps up as the laser slices the UAC modal
    const laserSweep = invLerp(2.4, 4.1, localT)
    const asciiIntensity = clamp(invLerp(2.2, 4.2, localT), 0.25, 1.0)
    drawAsciiField(t, 860, 100, 990, 820, asciiIntensity)

    // Phase A (0.0s .. 3.8s): Locked-Down Windows UAC Elevation Prompt before laser slices it
    if (localT < 4.0) {
      const uacIn = easeOutBack(invLerp(0.0, 0.75, localT))
      const uacFade = 1 - easeInOutCubic(invLerp(2.8, 3.9, localT))
      ctx.save()
      ctx.globalAlpha = uacFade
      const cardW = 660
      const cardH = 310
      const cx = W * 0.5 - cardW * 0.5
      const cy = H * 0.44 - cardH * 0.5 + (1 - uacIn) * 40

      drawGlassCard(cx, cy, cardW, cardH, 20, {
        bg: 'rgba(24, 14, 18, 0.94)',
        border: 'rgba(248, 113, 113, 0.55)',
        topHighlight: 'rgba(248, 113, 113, 0.4)',
        glowColor: 'rgba(248, 113, 113, 0.28)'
      })

      // Red UAC Header banner
      fillRoundRect(cx + 2, cy + 2, cardW - 4, 64, [18, 18, 0, 0], 'rgba(220, 38, 38, 0.24)')
      drawPill(cx + 24, cy + 19, 'WINDOWS USER ACCOUNT CONTROL // BLOCKED', {
        bg: 'rgba(248, 113, 113, 0.18)',
        border: 'rgba(248, 113, 113, 0.45)',
        color: '#fca5a5',
        dotColor: '#f87171'
      })

      ctx.font = `700 26px ${FONT_DISPLAY}`
      ctx.fillStyle = '#f5f7fa'
      ctx.fillText('Administrator privileges required', cx + 28, cy + 112)

      ctx.font = `400 16px ${FONT_SANS}`
      ctx.fillStyle = '#c4cad4'
      ctx.fillText(
        'Traditional game launchers & installers fail on restricted school, university,',
        cx + 28,
        cy + 148
      )
      ctx.fillText(
        'and enterprise PCs with WinError 740 (ERROR_ELEVATION_REQUIRED).',
        cx + 28,
        cy + 174
      )

      fillRoundRect(cx + 28, cy + 206, cardW - 56, 46, 10, '#110d12')
      strokeRoundRect(cx + 28, cy + 206, cardW - 56, 46, 10, 'rgba(248,113,113,0.3)')
      ctx.font = `600 13px ${FONT_MONO}`
      ctx.fillStyle = '#f87171'
      ctx.fillText(
        'C:\\Program Files\\Setup.exe  ->  ACCESS DENIED (UAC Elevation Required)',
        cx + 44,
        cy + 234
      )

      // Full-height Laser Beam slicing the UAC modal
      if (laserSweep > 0 && laserSweep < 1) {
        const beamX = lerp(cx - 60, cx + cardW + 80, laserSweep)
        ctx.beginPath()
        ctx.moveTo(beamX, cy - 60)
        ctx.lineTo(beamX, cy + cardH + 60)
        ctx.strokeStyle = '#ffffff'
        ctx.shadowColor = '#3b66f5'
        ctx.shadowBlur = 32
        ctx.lineWidth = 5
        ctx.stroke()
      }
      ctx.restore()
    }

    // Phase B (3.1s .. 11.0s): EDU.RIP Hero Thesis & Portable Architecture Cards
    if (localT > 3.0) {
      const heroIn = easeOutCubic(invLerp(3.0, 4.2, localT))
      ctx.save()
      ctx.globalAlpha = heroIn
      const leftX = 110
      const baseY = 175 + (1 - heroIn) * 28

      drawPill(leftX, baseY, 'PORTABLE WINDOWS 10 / 11 HUB  •  ZERO UAC ELEVATION', {
        bg: 'rgba(18, 20, 26, 0.9)',
        border: 'rgba(52, 211, 153, 0.4)',
        color: '#f5f7fa',
        dotColor: '#34d399',
        fontSize: 13,
        height: 32
      })

      // ScanWord Headline
      const scanBeamPos = ((localT - 3.3) % 3.6) / 2.2
      drawScanWordText('Portable', leftX, baseY + 118, 86, clamp(scanBeamPos, 0, 1), '#789eff')
      ctx.font = `800 86px ${FONT_DISPLAY}`
      ctx.fillStyle = '#f5f7fa'
      ctx.fillText('gaming,', leftX + 385, baseY + 118)

      ctx.fillText('unrestricted.', leftX, baseY + 212)
      const unW = ctx.measureText('unrestricted.').width
      drawCurvedUnderline(leftX, baseY + 228, unW, invLerp(3.8, 4.9, localT), '#3b66f5')

      ctx.font = `400 21px ${FONT_SANS}`
      ctx.fillStyle = '#c4cad4'
      ctx.fillText(
        'EDU.RIP runs Minecraft Java (Offline + Microsoft + Modrinth modpacks),',
        leftX,
        baseY + 282
      )
      ctx.fillText(
        'Steam, CineJoy streaming with uBlock Origin Lite, and desktop apps',
        leftX,
        baseY + 314
      )
      ctx.fillText('cleanly inside user-writable %LOCALAPPDATA%\\EDU.RIP.', leftX, baseY + 346)

      // 3 Architectural Telemetry Cards at bottom-left
      const specs = [
        {
          tag: 'MANIFEST EXECUTION LEVEL',
          val: 'requestedExecutionLevel: asInvoker',
          badge: 'ZERO UAC PROMPTS',
          col: '#34d399'
        },
        {
          tag: 'ISOLATED USER SANDBOX',
          val: '%LOCALAPPDATA%\\EDU.RIP',
          badge: 'USER-WRITABLE',
          col: '#789eff'
        },
        {
          tag: 'HOST SYSTEM FOOTPRINT',
          val: '0 Registry Writes • 0 Services',
          badge: '271.8 MB .EXE',
          col: '#f59e0b'
        }
      ]

      specs.forEach((sp, idx) => {
        const cardAppear = easeOutBack(invLerp(4.2 + idx * 0.35, 5.1 + idx * 0.35, localT))
        ctx.save()
        ctx.globalAlpha = heroIn * cardAppear
        const cx = leftX + idx * 356
        const cy = baseY + 392 + (1 - cardAppear) * 24
        drawGlassCard(cx, cy, 338, 128, 16)
        ctx.font = `600 11px ${FONT_MONO}`
        ctx.fillStyle = '#9ba3b0'
        ctx.fillText(sp.tag, cx + 20, cy + 32)

        ctx.font = `700 15px ${FONT_MONO}`
        ctx.fillStyle = '#f5f7fa'
        ctx.fillText(sp.val, cx + 20, cy + 66)

        drawPill(cx + 20, cy + 84, sp.badge, {
          bg: 'rgba(25, 28, 36, 0.95)',
          border: 'rgba(244, 246, 250, 0.15)',
          color: sp.col,
          dotColor: sp.col,
          fontSize: 11,
          height: 24
        })
        ctx.restore()
      })

      // Right Side: Floating 3D Isometric Prism Hub + Orbiting Subsystem Nodes
      const hubX = 1460
      const hubY = 445
      drawPrismEmblem(hubX, hubY, 92, t, 0.95)

      const orbitNodes = [
        { label: '[MC:26.3-OFFLINE]', angle: -0.6, dist: 215, col: '#34d399' },
        { label: '[COBBLEMON.MRPACK]', angle: 0.55, dist: 235, col: '#789eff' },
        { label: '[STEAM:RUNASINVOKER]', angle: 2.45, dist: 225, col: '#f59e0b' },
        { label: '[uBOLITE:MV3-SHIELD]', angle: -2.4, dist: 210, col: '#34d399' }
      ]
      orbitNodes.forEach((nd, i) => {
        const a = nd.angle + Math.sin(t * 0.9 + i) * 0.08
        const nx = hubX + Math.cos(a) * nd.dist
        const ny = hubY + Math.sin(a) * (nd.dist * 0.68)

        ctx.beginPath()
        ctx.moveTo(hubX, hubY)
        ctx.lineTo(nx, ny)
        ctx.strokeStyle = 'rgba(120, 158, 255, 0.25)'
        ctx.setLineDash([4, 4])
        ctx.stroke()
        ctx.setLineDash([])

        drawPill(nx - 85, ny - 14, nd.label, {
          bg: 'rgba(18, 20, 26, 0.94)',
          border: 'rgba(120, 158, 255, 0.45)',
          color: nd.col,
          dotColor: nd.col,
          fontSize: 12,
          height: 28
        })
      })

      ctx.restore()
    }
  }

  // ============================================================================
  // ACT 2 (11.0s .. 22.0s): TWO-STAGE BOOT & ARCHITECTURAL SMOKED GLASS UI
  // ============================================================================
  function renderAct2(t, localT) {
    const enter = easeOutCubic(invLerp(0.0, 0.8, localT))
    const switchToHome = easeInOutCubic(invLerp(4.2, 5.2, localT))

    ctx.save()
    ctx.globalAlpha = enter

    // Section Header
    drawPill(96, 108, 'ARCHITECTURAL SMOKED GLASS  •  OBSIDIAN & POLAR ICE', {
      dotColor: '#789eff'
    })
    ctx.font = `800 46px ${FONT_DISPLAY}`
    ctx.fillStyle = '#f5f7fa'
    ctx.fillText(
      switchToHome < 0.5
        ? 'Two-Stage Boot & Readiness Diagnostics'
        : 'Mounted Cartridge Deck & 5 Hardware Finishes',
      96,
      174
    )

    // Left Main Viewport (96 .. 1216)
    const winX = 96
    const winY = 204
    const winW = 1120
    const winH = 710

    if (switchToHome < 1) {
      ctx.save()
      ctx.globalAlpha = 1 - switchToHome
      drawAppScreenshotWindow(
        'boot',
        winX,
        winY,
        winW,
        winH,
        'EDU.RIP v1.0.0 — Two-Stage Boot & Readiness Engine',
        'STAGE 2/2 // READY'
      )
      ctx.restore()
    }

    if (switchToHome > 0) {
      ctx.save()
      ctx.globalAlpha = switchToHome
      drawAppScreenshotWindow(
        'home',
        winX,
        winY,
        winW,
        winH,
        'EDU.RIP v1.0.0 — Home Deck (%LOCALAPPDATA%\\EDU.RIP\\state.json)',
        'EN / PT-PT LIVE'
      )
      ctx.restore()
    }

    // Right Inspector Column (x = 1250 .. 1824)
    const rx = 1250
    const rw = 574

    // Card 1: Boot Telemetry Pipeline
    drawGlassCard(rx, 204, rw, 224, 18)
    ctx.font = `600 12px ${FONT_MONO}`
    ctx.fillStyle = '#789eff'
    ctx.fillText('STAGE 01 -> 02 // STARTUP READINESS SEQUENCE', rx + 24, 238)

    const bootSteps = [
      { label: 'Mount %LOCALAPPDATA%\\EDU.RIP vault', pct: clamp(localT / 1.4, 0, 1) },
      { label: 'Unpack uBlock Origin Lite (MV3 rulesets)', pct: clamp((localT - 0.6) / 1.5, 0, 1) },
      { label: 'Hydrate Minecraft & Modrinth state.json', pct: clamp((localT - 1.2) / 1.6, 0, 1) }
    ]
    bootSteps.forEach((st, i) => {
      const sy = 266 + i * 48
      ctx.font = `500 14px ${FONT_SANS}`
      ctx.fillStyle = '#f5f7fa'
      ctx.fillText(st.label, rx + 24, sy)
      ctx.font = `600 12px ${FONT_MONO}`
      ctx.fillStyle = st.pct >= 1 ? '#34d399' : '#789eff'
      ctx.textAlign = 'right'
      ctx.fillText(`${Math.round(st.pct * 100)}%`, rx + rw - 24, sy)
      ctx.textAlign = 'left'

      fillRoundRect(rx + 24, sy + 10, rw - 48, 7, 4, '#191c24')
      fillRoundRect(
        rx + 24,
        sy + 10,
        (rw - 48) * easeOutCubic(st.pct),
        7,
        4,
        st.pct >= 1 ? '#34d399' : '#3b66f5'
      )
    })

    // Card 2: 5 Switchable Hardware Finishes + Bilingual PT-PT / EN
    drawGlassCard(rx, 450, rw, 464, 18)
    ctx.font = `600 12px ${FONT_MONO}`
    ctx.fillStyle = '#789eff'
    ctx.fillText('5 ARCHITECTURAL HARDWARE FINISHES & BILINGUAL UI', rx + 24, 484)

    const finishes = [
      { name: 'Tungsten & Amber', sub: 'Default Obsidian Deck', c1: '#181a20', c2: '#f59e0b' },
      { name: 'Cobalt Deck', sub: 'High-Contrast Telemetry', c1: '#121829', c2: '#3b66f5' },
      { name: 'Olive & Brass', sub: 'Field Instrument Grade', c1: '#191e19', c2: '#eab308' },
      { name: 'Signal Oxide', sub: 'Industrial Carbon & Rust', c1: '#211818', c2: '#ef4444' },
      { name: 'Braun Aluminium', sub: 'Dieter Rams Monochrome', c1: '#222428', c2: '#e5e7eb' }
    ]

    const activeFinishIdx = Math.floor((localT * 0.9) % finishes.length)
    finishes.forEach((fin, idx) => {
      const fy = 508 + idx * 60
      const isAct = idx === activeFinishIdx
      fillRoundRect(
        rx + 24,
        fy,
        rw - 48,
        50,
        12,
        isAct ? 'rgba(59, 102, 245, 0.16)' : 'rgba(25, 28, 36, 0.75)'
      )
      strokeRoundRect(
        rx + 24,
        fy,
        rw - 48,
        50,
        12,
        isAct ? 'rgba(120, 158, 255, 0.55)' : 'rgba(244, 246, 250, 0.08)'
      )

      // Swatch circles
      ctx.beginPath()
      ctx.arc(rx + 50, fy + 25, 11, 0, Math.PI * 2)
      ctx.fillStyle = fin.c1
      ctx.fill()
      ctx.strokeStyle = fin.c2
      ctx.lineWidth = 3
      ctx.stroke()

      ctx.font = `600 15px ${FONT_SANS}`
      ctx.fillStyle = '#f5f7fa'
      ctx.fillText(fin.name, rx + 76, fy + 22)

      ctx.font = `400 12px ${FONT_MONO}`
      ctx.fillStyle = '#9ba3b0'
      ctx.fillText(fin.sub, rx + 76, fy + 40)

      if (isAct) {
        drawPill(rx + rw - 138, fy + 13, 'ACTIVE THEME', {
          color: '#34d399',
          dotColor: '#34d399',
          fontSize: 10,
          height: 24
        })
      }
    })

    // Bilingual EN / PT-PT Toggle Pill at bottom of card
    const isPt = localT > 7.5
    drawGlassCard(rx + 24, 822, rw - 48, 68, 12, { bg: '#0e1016' })
    ctx.font = `600 13px ${FONT_MONO}`
    ctx.fillStyle = '#c4cad4'
    ctx.fillText('LIVE LOCALE SWITCHBOARD:', rx + 44, 861)
    drawPill(
      rx + rw - 245,
      842,
      isPt ? 'PORTUGUÊS (PT-PT) ACTIVE' : 'ENGLISH (EN-US) ACTIVE',
      {
        bg: 'rgba(59, 102, 245, 0.24)',
        border: 'rgba(120, 158, 255, 0.55)',
        color: '#f5f7fa',
        dotColor: '#34d399'
      }
    )

    ctx.restore()
  }

  // ============================================================================
  // ACT 3 (22.0s .. 36.0s): DUAL-MODE MINECRAFT (OFFLINE UUID v3 & OAUTH2)
  // ============================================================================
  function renderAct3(t, localT) {
    const enter = easeOutCubic(invLerp(0.0, 0.8, localT))
    ctx.save()
    ctx.globalAlpha = enter

    drawPill(96, 108, 'MINECRAFT: JAVA EDITION  •  OFFLINE UUID v3 + MICROSOFT OAUTH2', {
      dotColor: '#34d399'
    })
    ctx.font = `800 46px ${FONT_DISPLAY}`
    ctx.fillStyle = '#f5f7fa'
    ctx.fillText('Deterministic Offline Mode & Auto-Provisioned Java Runtimes', 96, 174)

    // Left Window: Offline Switchboard Screenshot
    drawAppScreenshotWindow(
      'offlineSwitchboard',
      96,
      204,
      1020,
      710,
      'Minecraft Account Switchboard — Offline & Microsoft OAuth2',
      'OfflinePlayer:Notch'
    )

    // Animated Cursor typing "Notch" in the Offline Switchboard
    const curX = lerp(780, 560, easeInOutCubic(invLerp(1.0, 2.8, localT)))
    const curY = lerp(520, 420, easeInOutCubic(invLerp(1.0, 2.8, localT)))
    const clickP = invLerp(2.8, 3.4, localT)
    drawAnimatedCursor(curX, curY, clickP, localT > 3.0 ? 'Offline Mode Active' : '')

    // Right Column: Live RFC 4122 MD5 v3 UUID Engine + 3D Avatar + Temurin JREs
    const rx = 1146
    const rw = 678

    // Card 1: Live UUID v3 Cryptographic Pipeline
    drawGlassCard(rx, 204, rw, 340, 18, {
      border: 'rgba(52, 211, 153, 0.35)'
    })
    ctx.font = `600 12px ${FONT_MONO}`
    ctx.fillStyle = '#34d399'
    ctx.fillText('RFC 4122 MD5 VERSION-3 DETERMINISTIC OFFLINE UUID ENGINE', rx + 24, 238)

    const typedLen = clamp(Math.floor((localT - 2.6) * 4.5), 0, 5)
    const typedName = 'Notch'.slice(0, Math.max(1, typedLen))
    const isFullNotch = typedName === 'Notch'
    const uuidStr = isFullNotch
      ? 'b50ad385-829d-3141-a216-7e7d7539ba7f'
      : '4c9184f3-712b-3e90-8a11-39f012c4819a'

    // 3D Pixel Skin Head (Notch 8x8 pixel art rendered crisply in pure JS!)
    const headX = rx + 28
    const headY = 264
    const headSize = 84
    fillRoundRect(headX - 4, headY - 4, headSize + 8, headSize + 8, 14, '#1b1f2a')
    // Notch face palette
    ctx.fillStyle = '#dca57c'
    ctx.fillRect(headX, headY, headSize, headSize)
    ctx.fillStyle = '#3a2618' // beard & mustache
    ctx.fillRect(headX, headY + headSize * 0.62, headSize, headSize * 0.38)
    ctx.fillStyle = '#dca57c' // mouth center
    ctx.fillRect(headX + headSize * 0.35, headY + headSize * 0.74, headSize * 0.3, headSize * 0.14)
    ctx.fillStyle = '#181412' // eyes
    ctx.fillRect(headX + headSize * 0.18, headY + headSize * 0.38, headSize * 0.16, headSize * 0.14)
    ctx.fillRect(headX + headSize * 0.66, headY + headSize * 0.38, headSize * 0.16, headSize * 0.14)

    // Input & Seed box next to avatar
    fillRoundRect(rx + 132, 262, rw - 156, 88, 12, '#0c0e14')
    strokeRoundRect(rx + 132, 262, rw - 156, 88, 12, 'rgba(120, 158, 255, 0.3)')
    ctx.font = `600 12px ${FONT_MONO}`
    ctx.fillStyle = '#9ba3b0'
    ctx.fillText('USERNAME INPUT (3-16 CHARS):', rx + 150, 288)
    ctx.font = `700 22px ${FONT_MONO}`
    ctx.fillStyle = '#f5f7fa'
    ctx.fillText(`${typedName}${localT % 0.8 < 0.4 ? '▋' : ''}`, rx + 150, 320)
    drawPill(rx + rw - 245, 294, 'mc-heads.net 3D AVATAR', {
      color: '#789eff',
      dotColor: '#3b66f5',
      fontSize: 11,
      height: 26
    })

    // Step-by-step bitmask breakdown
    const codeY = 370
    fillRoundRect(rx + 24, codeY, rw - 48, 150, 12, '#0c0e14')
    strokeRoundRect(rx + 24, codeY, rw - 48, 150, 12, 'rgba(244, 246, 250, 0.1)')
    ctx.font = `500 11.5px ${FONT_MONO}`
    ctx.fillStyle = '#9ba3b0'
    ctx.fillText(`1. Seed String  ->  "OfflinePlayer:${typedName}"`, rx + 42, codeY + 32)
    ctx.fillStyle = '#789eff'
    ctx.fillText(
      `2. RFC 4122 v3  ->  md5[6]=(md5[6]&0x0f)|0x30; md5[8]=(md5[8]&0x3f)|0x80`,
      rx + 42,
      codeY + 64
    )
    ctx.fillStyle = '#34d399'
    ctx.font = `700 15px ${FONT_MONO}`
    ctx.fillText(`3. Player UUID  ->  ${uuidStr}`, rx + 42, codeY + 98)
    ctx.font = `500 12px ${FONT_MONO}`
    ctx.fillStyle = '#c4cad4'
    ctx.fillText(
      `4. Launch Flags ->  --userType legacy  (Full Singleplayer & LAN • Zero Demo Timer)`,
      rx + 42,
      codeY + 128
    )

    // Card 2: Automatic Portable Eclipse Temurin JRE Manager & Microsoft OAuth2
    drawGlassCard(rx, 566, rw, 348, 18)
    ctx.font = `600 12px ${FONT_MONO}`
    ctx.fillStyle = '#789eff'
    ctx.fillText('PORTABLE ECLIPSE TEMURIN JRE MANAGER & DPAPI OAUTH2 VAULT', rx + 24, 600)

    const jres = [
      { ver: 'Java 25 (Temurin 25.0.1)', mc: 'Minecraft 26.3+ & Latest Snapshots', tag: 'MOUNTED' },
      { ver: 'Java 21 (Temurin 21.0.6 LTS)', mc: 'Minecraft 1.20.5 – 1.21.4', tag: 'MOUNTED' },
      { ver: 'Java 17 (Temurin 17.0.14 LTS)', mc: 'Minecraft 1.17 – 1.20.4', tag: 'READY' },
      { ver: 'Java 8 (Temurin 8u442 LTS)', mc: 'Legacy Minecraft 1.7.10 – 1.16.5', tag: 'READY' }
    ]
    jres.forEach((j, idx) => {
      const jy = 622 + idx * 54
      fillRoundRect(rx + 24, jy, rw - 48, 44, 10, 'rgba(25, 28, 36, 0.85)')
      ctx.font = `600 14px ${FONT_MONO}`
      ctx.fillStyle = '#f5f7fa'
      ctx.fillText(j.ver, rx + 40, jy + 26)
      ctx.font = `400 13px ${FONT_SANS}`
      ctx.fillStyle = '#9ba3b0'
      ctx.fillText(j.mc, rx + 290, jy + 26)
      drawPill(rx + rw - 134, jy + 10, j.tag, {
        color: '#34d399',
        dotColor: '#34d399',
        fontSize: 10,
        height: 24
      })
    })

    // Bottom DPAPI OAuth2 note
    fillRoundRect(rx + 24, 846, rw - 48, 48, 10, 'rgba(59, 102, 245, 0.14)')
    ctx.font = `600 12px ${FONT_MONO}`
    ctx.fillStyle = '#f5f7fa'
    ctx.fillText(
      'MICROSOFT OAUTH2: Refresh tokens encrypted via Windows DPAPI (electron.safeStorage)',
      rx + 42,
      875
    )

    ctx.restore()
  }

  // ============================================================================
  // ACT 4 (36.0s .. 49.0s): MODRINTH API v2 & 12-WORKER .MRPACK INSTALLER
  // ============================================================================
  function renderAct4(t, localT) {
    const enter = easeOutCubic(invLerp(0.0, 0.8, localT))
    ctx.save()
    ctx.globalAlpha = enter

    drawPill(96, 108, 'MODRINTH API v2 INTEGRATION  •  FABRIC / QUILT / NEOFORGE / FORGE', {
      dotColor: '#34d399'
    })
    ctx.font = `800 46px ${FONT_DISPLAY}`
    ctx.fillStyle = '#f5f7fa'
    ctx.fillText('12-Worker Parallel .mrpack Installer & SHA-1 Verification', 96, 174)

    // Left Window: Real Modrinth Modpacks Screenshot
    drawAppScreenshotWindow(
      'modrinth',
      96,
      204,
      1020,
      710,
      'Modrinth API v2 Modpack Browser — Cobblemon / Sodium / Fabulously Optimized',
      'API v2 LIVE'
    )

    // Right Column: 12-Worker Parallel Downloader Telemetry
    const rx = 1146
    const rw = 678
    drawGlassCard(rx, 204, rw, 710, 18)

    ctx.font = `600 12px ${FONT_MONO}`
    ctx.fillStyle = '#789eff'
    ctx.fillText('MRPACK ARCHIVE PIPELINE // COBBLEMON [FABRIC 1.21.1]', rx + 24, 240)

    // Pipeline Header Stats
    const overallPct = clamp((localT - 1.0) / 9.5, 0.08, 1.0)
    fillRoundRect(rx + 24, 260, rw - 48, 78, 12, '#0c0e14')
    strokeRoundRect(rx + 24, 260, rw - 48, 78, 12, 'rgba(52, 211, 153, 0.3)')
    ctx.font = `700 20px ${FONT_DISPLAY}`
    ctx.fillStyle = '#f5f7fa'
    ctx.fillText(
      overallPct >= 1 ? 'Instance Ready: Cobblemon Official' : 'Installing Cobblemon.mrpack...',
      rx + 42,
      292
    )
    ctx.font = `600 13px ${FONT_MONO}`
    ctx.fillStyle = '#34d399'
    ctx.textAlign = 'right'
    ctx.fillText(`${Math.round(overallPct * 100)}%  •  54.2 MB/s`, rx + rw - 42, 292)
    ctx.textAlign = 'left'

    fillRoundRect(rx + 42, 308, rw - 84, 12, 6, '#191c24')
    fillRoundRect(rx + 42, 308, (rw - 84) * overallPct, 12, 6, '#34d399')

    // 12 Parallel Worker Lanes
    ctx.font = `600 11px ${FONT_MONO}`
    ctx.fillStyle = '#9ba3b0'
    ctx.fillText('12 CONCURRENT SHA-1 VERIFIED DOWNLOAD WORKERS', rx + 24, 366)

    const mods = [
      'mods/Cobblemon-fabric-1.6.0+1.21.1.jar',
      'mods/sodium-fabric-0.6.5+mc1.21.1.jar',
      'mods/fabric-api-0.114.0+1.21.1.jar',
      'mods/iris-fabric-1.8.4+mc1.21.1.jar',
      'mods/lithium-fabric-0.14.7+mc1.21.1.jar',
      'mods/entityculling-fabric-1.7.2.jar',
      'mods/ferritecore-7.0.2-fabric.jar',
      'mods/modmenu-11.0.3.jar',
      'mods/immediatelyfast-1.3.3+1.21.1.jar',
      'mods/yet_another_config_lib-3.6.2.jar',
      'overrides/config/sodium-options.json',
      'fabric-loader-0.16.10-1.21.1/profile.json'
    ]

    mods.forEach((modName, i) => {
      const wy = 384 + i * 41
      const workerProg = clamp((localT - 0.8 - i * 0.45) / 3.2, 0, 1)
      const done = workerProg >= 1

      fillRoundRect(rx + 24, wy, rw - 48, 34, 8, 'rgba(25, 28, 36, 0.85)')
      fillRoundRect(
        rx + 24,
        wy,
        (rw - 48) * workerProg,
        34,
        8,
        done ? 'rgba(52, 211, 153, 0.14)' : 'rgba(59, 102, 245, 0.18)'
      )

      ctx.font = `600 11px ${FONT_MONO}`
      ctx.fillStyle = '#789eff'
      ctx.fillText(`W${String(i + 1).padStart(2, '0')}`, rx + 36, wy + 21)

      ctx.fillStyle = '#f5f7fa'
      ctx.fillText(modName, rx + 76, wy + 21)

      ctx.fillStyle = done ? '#34d399' : '#c4cad4'
      ctx.textAlign = 'right'
      ctx.fillText(done ? 'SHA-1 OK ✓' : `${Math.round(workerProg * 100)}%`, rx + rw - 38, wy + 21)
      ctx.textAlign = 'left'
    })

    ctx.restore()
  }

  // ============================================================================
  // ACT 5 (49.0s .. 62.0s): ZERO-ADMIN STEAM (RUNASINVOKER) & PORTABLE APPS
  // ============================================================================
  function renderAct5(t, localT) {
    const enter = easeOutCubic(invLerp(0.0, 0.8, localT))
    ctx.save()
    ctx.globalAlpha = enter

    drawPill(96, 108, 'ZERO-ELEVATION STEAM INSTALLER  •  __COMPAT_LAYER=RunAsInvoker', {
      dotColor: '#f59e0b'
    })
    ctx.font = `800 46px ${FONT_DISPLAY}`
    ctx.fillStyle = '#f5f7fa'
    ctx.fillText('Per-User Steam without Admin + Portable Desktop Apps', 96, 174)

    // Left Window: Applications Deck Screenshot
    drawAppScreenshotWindow(
      'apps',
      96,
      204,
      1020,
      710,
      'EDU.RIP Applications Manager — Steam, Discord, VLC, 7-Zip & Notepad++',
      'ExitCode: 0 // READY'
    )

    // Right Column: RunAsInvoker Terminal + Portable Apps & Open-Source Games Matrix
    const rx = 1146
    const rw = 678

    // Card 1: Live UAC Compatibility Layer Execution Terminal
    drawGlassCard(rx, 204, rw, 355, 18, {
      border: 'rgba(245, 158, 11, 0.38)'
    })
    ctx.font = `600 12px ${FONT_MONO}`
    ctx.fillStyle = '#f59e0b'
    ctx.fillText('HOW EDU.RIP INSTALLS STEAM WITHOUT ADMINISTRATOR RIGHTS', rx + 24, 238)

    fillRoundRect(rx + 24, 256, rw - 48, 280, 12, '#090b10')
    strokeRoundRect(rx + 24, 256, rw - 48, 280, 12, 'rgba(244, 246, 250, 0.1)')

    const termLines = [
      { c: '#9ba3b0', txt: '// 1. Override Windows UAC installer detection heuristic' },
      { c: '#789eff', txt: 'env.__COMPAT_LAYER = "RunAsInvoker"' },
      { c: '#9ba3b0', txt: '// 2. Pass NSIS /D= target path verbatim without quoting' },
      { c: '#f5f7fa', txt: 'spawn("SteamSetup.exe", [' },
      { c: '#34d399', txt: '  "/S",' },
      { c: '#34d399', txt: '  "/D=C:\\Users\\User\\AppData\\Local\\EDU.RIP\\apps\\steam"' },
      { c: '#f5f7fa', txt: '], { windowsVerbatimArguments: true })' },
      { c: '#f59e0b', txt: '> Extracting Steam.exe (4.38 MB) + steamclient.dll...' },
      { c: '#34d399', txt: '✓ ExitCode: 0 — Installed cleanly with ZERO elevation prompts!' }
    ]

    termLines.forEach((ln, idx) => {
      const vis = invLerp(idx * 0.45, idx * 0.45 + 0.4, localT)
      if (vis > 0) {
        ctx.save()
        ctx.globalAlpha = vis
        ctx.font = `500 13px ${FONT_MONO}`
        ctx.fillStyle = ln.c
        ctx.fillText(ln.txt, rx + 42, 288 + idx * 27)
        ctx.restore()
      }
    })

    // Card 2: Portable Apps & Free Open-Source Games Catalog
    drawGlassCard(rx, 580, rw, 334, 18)
    ctx.font = `600 12px ${FONT_MONO}`
    ctx.fillStyle = '#789eff'
    ctx.fillText('PORTABLE UTILITIES & SHA-256 VERIFIED OPEN-SOURCE GAMES', rx + 24, 614)

    const items = [
      { name: 'Discord (Per-User)', kind: 'Update.exe --processStart Discord.exe', st: 'READY' },
      { name: 'VLC Media Player 3.0.21', kind: 'Portable 7z Archive • Zero Registry', st: 'READY' },
      { name: '7-Zip & Notepad++', kind: 'Portable Toolchain • Instant Launch', st: 'READY' },
      {
        name: 'SuperTuxKart & OpenTTD',
        kind: 'Official GitHub Releases • SHA-256 Verified',
        st: 'PORTABLE'
      },
      {
        name: 'Luanti (Minetest) & Endless Sky',
        kind: 'Voxel & Space Sim • HTTP Range Resume',
        st: 'PORTABLE'
      }
    ]
    items.forEach((it, idx) => {
      const iy = 634 + idx * 52
      fillRoundRect(rx + 24, iy, rw - 48, 42, 10, 'rgba(25, 28, 36, 0.85)')
      ctx.font = `600 14px ${FONT_SANS}`
      ctx.fillStyle = '#f5f7fa'
      ctx.fillText(it.name, rx + 40, iy + 25)

      ctx.font = `400 12px ${FONT_MONO}`
      ctx.fillStyle = '#9ba3b0'
      ctx.fillText(it.kind, rx + 260, iy + 25)

      drawPill(rx + rw - 128, iy + 9, it.st, {
        color: '#34d399',
        dotColor: '#34d399',
        fontSize: 10,
        height: 24
      })
    })

    ctx.restore()
  }

  // ============================================================================
  // ACT 6 (62.0s .. 74.5s): CINEJOY STREAMING & UNIVERSAL uBLOCK ORIGIN LITE
  // ============================================================================
  function renderAct6(t, localT) {
    const enter = easeOutCubic(invLerp(0.0, 0.8, localT))
    ctx.save()
    ctx.globalAlpha = enter

    drawPill(96, 108, 'CINEJOY.PK STREAMING  •  BUNDLED uBLOCK ORIGIN LITE (MV3)', {
      dotColor: '#34d399'
    })
    ctx.font = `800 46px ${FONT_DISPLAY}`
    ctx.fillStyle = '#f5f7fa'
    ctx.fillText('Ad-Free Cinema Streaming, Web Arcades & Isolated Partitions', 96, 174)

    // Left Window: CineJoy Streaming + Browser Games pip
    drawAppScreenshotWindow(
      'streaming',
      96,
      204,
      1020,
      710,
      'CineJoy Theater (https://cinejoy.pk) — persist:edurip-streaming',
      'uBlock Origin Lite ACTIVE'
    )

    // Floating PiP of Browser Games in bottom-left corner of the window
    const pipIn = easeOutBack(invLerp(2.2, 3.4, localT))
    if (pipIn > 0) {
      ctx.save()
      ctx.globalAlpha = enter * pipIn
      drawAppScreenshotWindow(
        'browserGames',
        130,
        560,
        460,
        320,
        'Web Arcades — Poki • CrazyGames • itch.io',
        'MV3 SHIELD',
        { highlightBorder: 'rgba(120, 158, 255, 0.5)', headerH: 28, radius: 12 }
      )
      ctx.restore()
    }

    // Right Column: Universal uBlock Origin Lite Shield Architecture & Live Interception Log
    const rx = 1146
    const rw = 678
    drawGlassCard(rx, 204, rw, 710, 18, {
      border: 'rgba(52, 211, 153, 0.36)'
    })

    const blockedCount = 142 + Math.floor(localT * 2.4)
    ctx.font = `600 12px ${FONT_MONO}`
    ctx.fillStyle = '#34d399'
    ctx.fillText('UNIVERSAL AD, TRACKER & POPUNDER SHIELD TELEMETRY', rx + 24, 240)

    drawPill(rx + rw - 235, 220, `uBOLite MV3 • ${blockedCount} BLOCKED`, {
      bg: 'rgba(52, 211, 153, 0.16)',
      border: 'rgba(52, 211, 153, 0.45)',
      color: '#34d399',
      dotColor: '#34d399'
    })

    // 3 Isolated Chromium Session Partitions
    const partitions = [
      {
        part: 'persist:edurip-streaming',
        desc: 'CineJoy.pk HD Theater • Fullscreen & Audio Controls'
      },
      {
        part: 'persist:edurip-browser-games',
        desc: 'Poki • CrazyGames • itch.io • GamePix Multi-Tab Deck'
      },
      {
        part: 'persist:edurip-social-*',
        desc: 'Isolated Cookie Sandboxes for Discord, YouTube, Instagram'
      }
    ]
    partitions.forEach((p, idx) => {
      const py = 268 + idx * 66
      fillRoundRect(rx + 24, py, rw - 48, 54, 12, '#0c0e14')
      strokeRoundRect(rx + 24, py, rw - 48, 54, 12, 'rgba(120, 158, 255, 0.25)')
      ctx.font = `700 13px ${FONT_MONO}`
      ctx.fillStyle = '#789eff'
      ctx.fillText(p.part, rx + 42, py + 23)
      ctx.font = `400 13px ${FONT_SANS}`
      ctx.fillStyle = '#c4cad4'
      ctx.fillText(p.desc, rx + 42, py + 43)
    })

    // Live Blocked Network Request Feed
    ctx.font = `600 12px ${FONT_MONO}`
    ctx.fillStyle = '#9ba3b0'
    ctx.fillText(
      'LIVE INTERCEPTION LOG (declarativeNetRequest + session.webRequest)',
      rx + 24,
      492
    )

    const rules = [
      { req: 'GET https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js', act: 'BLOCKED' },
      { req: 'GET https://c1.popads.net/pop.js?site=cinejoy', act: 'BLOCKED' },
      { req: 'POPUP window.open("https://bet-redirect-adserver.pro/click")', act: 'DEFUSED' },
      { req: 'GET https://pubads.g.doubleclick.net/gampad/ads?iu=/vast/preroll', act: 'BLOCKED' },
      { req: 'GET https://mc.yandex.ru/metrika/watch.js', act: 'BLOCKED' },
      { req: 'SCRIPT inject: window.open/popunder neutralize wrapper', act: 'ACTIVE' },
      { req: 'EXT %LOCALAPPDATA%\\EDU.RIP\\extensions\\ublock-lite (MV3)', act: 'LOADED' }
    ]

    rules.forEach((rl, i) => {
      const ry = 512 + i * 52
      const isPositive = rl.act === 'ACTIVE' || rl.act === 'LOADED'
      fillRoundRect(rx + 24, ry, rw - 48, 42, 10, 'rgba(18, 14, 18, 0.85)')
      strokeRoundRect(
        rx + 24,
        ry,
        rw - 48,
        42,
        10,
        isPositive ? 'rgba(52, 211, 153, 0.3)' : 'rgba(248, 113, 113, 0.25)'
      )

      ctx.font = `500 12px ${FONT_MONO}`
      ctx.fillStyle = '#e2e8f0'
      ctx.fillText(rl.req.slice(0, 56), rx + 38, ry + 25)

      drawPill(rx + rw - 132, ry + 9, rl.act, {
        bg: isPositive ? 'rgba(52, 211, 153, 0.16)' : 'rgba(248, 113, 113, 0.16)',
        border: isPositive ? 'rgba(52, 211, 153, 0.4)' : 'rgba(248, 113, 113, 0.4)',
        color: isPositive ? '#34d399' : '#f87171',
        fontSize: 10,
        height: 24
      })
    })

    ctx.restore()
  }

  // ============================================================================
  // ACT 7 (74.5s .. 83.2s): STANDALONE INTERACTIVE ASCII SHOWCASE WEBSITE
  // ============================================================================
  function renderAct7(t, localT) {
    const enter = easeOutCubic(invLerp(0.0, 0.7, localT))
    ctx.save()
    ctx.globalAlpha = enter

    drawAsciiField(t, 60, 180, 1800, 740, 0.55)

    drawPill(96, 108, 'STANDALONE /WEBSITE PROJECT  •  REACT 19 + VITE 8 + TAILWIND v4', {
      dotColor: '#789eff'
    })
    ctx.font = `800 46px ${FONT_DISPLAY}`
    ctx.fillStyle = '#f5f7fa'
    ctx.fillText('Interactive 60fps ASCII Showcase & Direct Download Portal', 96, 174)

    // 3 Staggered Website Showcase Windows across the 1920px stage
    const cards = [
      {
        key: 'webHero',
        title: '/website — 60fps ASCII Prism Field & ScanWord Hero',
        badge: 'ASCII CANVAS',
        x: 96,
        y: 230,
        w: 760,
        h: 490,
        delay: 0.0
      },
      {
        key: 'webScreenshots',
        title: '/website — 6-Tab Interactive Chassis Showcase & Lightbox',
        badge: '6 REAL CAPTURES',
        x: 580,
        y: 350,
        w: 760,
        h: 490,
        delay: 0.45
      },
      {
        key: 'webBento',
        title: '/website — Live Browser UUID v3 Calculator & SHA-256 Vault',
        badge: '271.8 MB .EXE',
        x: 1064,
        y: 230,
        w: 760,
        h: 490,
        delay: 0.9
      }
    ]

    cards.forEach((c) => {
      const p = easeOutBack(invLerp(c.delay, c.delay + 0.9, localT))
      ctx.save()
      ctx.globalAlpha = enter * clamp(p, 0, 1)
      const cy = c.y + (1 - p) * 45
      drawAppScreenshotWindow(c.key, c.x, cy, c.w, c.h, c.title, c.badge, {
        highlightBorder: 'rgba(120, 158, 255, 0.42)',
        glowColor: 'rgba(59, 102, 245, 0.22)'
      })
      ctx.restore()
    })

    // Bottom Feature Strip
    drawGlassCard(96, 855, 1728, 62, 14)
    ctx.font = `600 13px ${FONT_MONO}`
    ctx.fillStyle = '#34d399'
    ctx.fillText(
      'ZERO-DISK-OVERHEAD BUILD BRIDGE: vite.config.ts streams & hardlinks ../app/dist/EDU.RIP-Portable-1.0.0.exe directly into /downloads/',
      124,
      891
    )

    ctx.restore()
  }

  // ============================================================================
  // ACT 8 (83.2s .. 90.0s): FINALE — COMPLETE ECOSYSTEM CONVERGENCE
  // ============================================================================
  function renderAct8(t, localT) {
    const enter = easeOutCubic(invLerp(0.0, 0.8, localT))
    ctx.save()
    ctx.globalAlpha = enter

    drawAsciiField(t, 80, 100, 1760, 820, 0.75)

    // Center Stage Hero Release Vault
    const cardW = 1280
    const cardH = 650
    const cx = (W - cardW) * 0.5
    const cy = 200

    drawGlassCard(cx, cy, cardW, cardH, 32, {
      bg: 'rgba(14, 16, 22, 0.92)',
      border: 'rgba(120, 158, 255, 0.45)',
      topHighlight: 'rgba(255, 255, 255, 0.35)',
      glowColor: 'rgba(59, 102, 245, 0.32)'
    })

    drawPrismEmblem(W * 0.5, cy + 125, 72, t, 1.1)

    ctx.textAlign = 'center'
    ctx.font = `800 68px ${FONT_DISPLAY}`
    ctx.fillStyle = '#f5f7fa'
    ctx.fillText('EDU.RIP v1.0.0', W * 0.5, cy + 265)

    ctx.font = `500 24px ${FONT_SANS}`
    ctx.fillStyle = '#98b4ff'
    ctx.fillText(
      'Portable Gaming, Applications & Entertainment Hub for Windows 10 & 11',
      W * 0.5,
      cy + 308
    )

    // 6 Subsystem Summary Pills in a 3x2 grid
    const pillars = [
      '✓ Minecraft Java (Offline UUID v3 + Microsoft OAuth2)',
      '✓ Modrinth API v2 & 12-Worker .mrpack Installer',
      '✓ Zero-Admin Steam (__COMPAT_LAYER=RunAsInvoker)',
      '✓ CineJoy Streaming + Bundled uBlock Origin Lite MV3',
      '✓ Portable Discord, VLC, 7-Zip, Notepad++ & 5 FOSS Games',
      '✓ Standalone 60fps ASCII Download Website (/website)'
    ]

    ctx.textAlign = 'left'
    pillars.forEach((pil, i) => {
      const col = i % 2
      const row = Math.floor(i / 2)
      const px = cx + 90 + col * 560
      const py = cy + 350 + row * 54
      fillRoundRect(px, py, 535, 42, 10, 'rgba(25, 28, 36, 0.9)')
      strokeRoundRect(px, py, 535, 42, 10, 'rgba(52, 211, 153, 0.3)')
      ctx.font = `600 14px ${FONT_SANS}`
      ctx.fillStyle = '#f5f7fa'
      ctx.fillText(pil, px + 18, py + 26)
    })

    // Final Executable & SHA-256 Bar
    fillRoundRect(cx + 90, cy + 530, cardW - 180, 82, 16, '#090b10')
    strokeRoundRect(cx + 90, cy + 530, cardW - 180, 82, 16, 'rgba(59, 102, 245, 0.5)')

    drawPill(cx + 114, cy + 555, 'EDU.RIP-Portable-1.0.0.exe  •  271.8 MB  •  asInvoker', {
      bg: '#3b66f5',
      border: '#789eff',
      color: '#ffffff',
      fontSize: 13,
      height: 34
    })

    ctx.font = `600 12px ${FONT_MONO}`
    ctx.fillStyle = '#9ba3b0'
    ctx.fillText(
      'SHA-256: 65803a223332df7e35fab683e5e8f0eec17a79e12bac1d04a3cf49765308d405',
      cx + 555,
      cy + 576
    )

    ctx.restore()
  }

  // ============================================================================
  // GLOBAL BROADCAST HUD (TOP TELEMETRY BAR + BOTTOM SYNCHRONIZED SUBTITLES)
  // ============================================================================
  function renderTopHud(t, frameIndex, activeScene, activeSceneIndex) {
    const barX = 48
    const barY = 22
    const barW = W - 96
    const barH = 54

    drawGlassCard(barX, barY, barW, barH, 14, {
      bg: 'rgba(14, 16, 22, 0.9)',
      border: 'rgba(244, 246, 250, 0.12)',
      shadowAlpha: 0.35
    })

    // Left: Mini Prism Emblem + Brand Title + Active Act Tag
    drawPrismEmblem(barX + 28, barY + barH / 2, 15, t, 0.4)
    ctx.font = `800 16px ${FONT_DISPLAY}`
    ctx.fillStyle = '#f5f7fa'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.fillText('EDU.RIP', barX + 54, barY + barH / 2 + 1)

    drawPill(
      barX + 138,
      barY + 13,
      `${activeScene.num} // ${activeScene.shortTitle}`,
      {
        bg: 'rgba(59, 102, 245, 0.18)',
        border: 'rgba(120, 158, 255, 0.4)',
        color: '#789eff',
        dotColor: '#34d399',
        fontSize: 11,
        height: 28
      }
    )

    // Center: 8-Act Chapter Timeline Rail
    const railX = 560
    const railW = 780
    const segGap = 6
    const segW = (railW - segGap * (SCENES.length - 1)) / SCENES.length
    SCENES.forEach((sc, idx) => {
      const sx = railX + idx * (segW + segGap)
      const sy = barY + 23
      fillRoundRect(sx, sy, segW, 8, 4, 'rgba(255, 255, 255, 0.09)')
      let fillP = 0
      if (idx < activeSceneIndex) fillP = 1
      else if (idx === activeSceneIndex) {
        fillP = clamp((t - sc.startSec) / (sc.endSec - sc.startSec), 0, 1)
      }
      if (fillP > 0) {
        fillRoundRect(
          sx,
          sy,
          segW * fillP,
          8,
          4,
          idx === activeSceneIndex ? '#3b66f5' : '#34d399'
        )
      }
    })

    // Right: 24-Band Live Audio Spectrum Visualizer + Frame/Timecode
    const bands = DATA.spectrumFrames[frameIndex] || new Array(24).fill(0.2)
    const specX = 1400
    for (let b = 0; b < 24; b++) {
      const val = bands[b] || 0.15
      const bh = Math.max(4, val * 28)
      const bx = specX + b * 6
      const by = barY + barH / 2 - bh / 2
      fillRoundRect(
        bx,
        by,
        3.5,
        bh,
        1.5,
        val > 0.65 ? '#34d399' : val > 0.35 ? '#789eff' : '#3b66f5'
      )
    }

    // Timecode
    const mins = String(Math.floor(t / 60)).padStart(2, '0')
    const secs = String(Math.floor(t % 60)).padStart(2, '0')
    const ff = String(frameIndex % FPS).padStart(2, '0')
    ctx.font = `600 12px ${FONT_MONO}`
    ctx.fillStyle = '#c4cad4'
    ctx.textAlign = 'right'
    ctx.fillText(`${mins}:${secs}:${ff} / 01:30:00  •  1080P 24FPS`, barX + barW - 18, barY + barH / 2 + 1)
    ctx.textAlign = 'left'
  }

  /**
   * Bottom Smoked-Glass Cinema Subtitle Bar with Word-by-Word Synchronized Highlighting
   */
  function renderBottomSubtitleDock(t, activeScene) {
    const dockW = 1560
    const dockH = 82
    const dockX = (W - dockW) * 0.5
    const dockY = H - 104

    drawGlassCard(dockX, dockY, dockW, dockH, 18, {
      bg: 'rgba(10, 12, 18, 0.92)',
      border: 'rgba(244, 246, 250, 0.14)',
      shadowAlpha: 0.65
    })

    const words = activeScene.subtitle.split(' ')
    const voDuration = activeScene.endSec - activeScene.voStartSec - 0.5
    const spokenProgress = clamp((t - activeScene.voStartSec) / voDuration, 0, 1)
    const activeWordIndex = Math.floor(spokenProgress * words.length)

    ctx.font = `500 19px ${FONT_SANS}`
    const maxLineW = dockW - 96

    // Word wrap into up to 2 centered lines
    const lines = []
    let currentLine = []
    let currentW = 0
    words.forEach((w, idx) => {
      const ww = ctx.measureText(w + ' ').width
      if (currentW + ww > maxLineW && currentLine.length > 0) {
        lines.push(currentLine)
        currentLine = [{ w, idx, ww }]
        currentW = ww
      } else {
        currentLine.push({ w, idx, ww })
        currentW += ww
      }
    })
    if (currentLine.length > 0) lines.push(currentLine)

    lines.forEach((line, lineIdx) => {
      const totalLineW = line.reduce((acc, item) => acc + item.ww, 0)
      let curX = W * 0.5 - totalLineW * 0.5
      const ly =
        lines.length === 1
          ? dockY + dockH * 0.5 + 1
          : dockY + 28 + lineIdx * 28

      ctx.textBaseline = 'middle'
      ctx.textAlign = 'left'
      line.forEach((item) => {
        const isSpoken = item.idx <= activeWordIndex
        const isCurrent = item.idx === activeWordIndex
        ctx.font = isCurrent ? `700 19px ${FONT_SANS}` : `500 19px ${FONT_SANS}`
        ctx.fillStyle = isCurrent
          ? '#789eff'
          : isSpoken
            ? '#f5f7fa'
            : 'rgba(155, 163, 176, 0.58)'
        ctx.fillText(item.w, curX, ly)
        curX += item.ww
      })
    })
  }

  /**
   * Master deterministic frame renderer
   */
  function renderFrame(frameIndex) {
    const t = frameIndex / FPS
    drawAmbientBackground(t)

    let activeSceneIndex = 0
    for (let i = 0; i < SCENES.length; i++) {
      if (t >= SCENES[i].startSec && t < SCENES[i].endSec) {
        activeSceneIndex = i
        break
      }
    }
    if (t >= SCENES[SCENES.length - 1].startSec) {
      activeSceneIndex = SCENES.length - 1
    }

    const activeScene = SCENES[activeSceneIndex]
    const localT = t - activeScene.startSec

    switch (activeScene.id) {
      case 'act1_thesis':
        renderAct1(t, localT)
        break
      case 'act2_boot_glass':
        renderAct2(t, localT)
        break
      case 'act3_minecraft':
        renderAct3(t, localT)
        break
      case 'act4_modrinth':
        renderAct4(t, localT)
        break
      case 'act5_steam_apps':
        renderAct5(t, localT)
        break
      case 'act6_streaming_ublock':
        renderAct6(t, localT)
        break
      case 'act7_website':
        renderAct7(t, localT)
        break
      case 'act8_finale':
      default:
        renderAct8(t, localT)
        break
    }

    renderTopHud(t, frameIndex, activeScene, activeSceneIndex)
    renderBottomSubtitleDock(t, activeScene)
  }

  /**
   * Batch renderer returning base64 JPEG frames for direct FFmpeg image2pipe encoding
   */
  window.__renderBatch = function (startFrame, endFrame) {
    const out = []
    for (let f = startFrame; f < endFrame; f++) {
      renderFrame(f)
      const dataUrl = canvas.toDataURL('image/jpeg', 0.94)
      out.push(dataUrl.slice('data:image/jpeg;base64,'.length))
    }
    return out
  }

  window.__renderSingleFrame = function (frameIndex) {
    renderFrame(frameIndex)
    return true
  }
})()
