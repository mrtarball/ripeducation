import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const EXPLAINER_DIR = 'c:\\Users\\User\\Desktop\\projects\\money\\edu-rip\\explainer'
const AUDIO_CACHE_DIR = path.join(EXPLAINER_DIR, 'cache_audio')
const OUTPUT_WAV = path.join(EXPLAINER_DIR, 'explainer-audio.wav')

const FFMPEG_BIN =
  'C:\\Users\\User\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-8.1.2-full_build\\bin\\ffmpeg.exe'

const SAMPLE_RATE = 48000
const DURATION_SEC = 90.0
const TOTAL_SAMPLES = Math.floor(SAMPLE_RATE * DURATION_SEC)

/**
 * 8-Act Narration Script synchronized to the 90-second (2,160 frames @ 24fps) timeline
 */
export const SCENES = [
  {
    id: 'act1_thesis',
    startSec: 0.0,
    endSec: 11.0,
    voStartSec: 0.7,
    title: '01 // ZERO-ADMIN ARCHITECTURE',
    subtitle:
      'Every restricted PC blocks traditional installers with administrator prompts. Meet EDU.RIP — a zero-admin portable gaming, applications, and entertainment hub that runs entirely inside your user folder.',
    narration:
      'Every restricted PC blocks traditional installers with administrator prompts. Meet E D U dot R I P, a zero-admin portable gaming, applications, and entertainment hub that runs entirely inside your user folder.'
  },
  {
    id: 'act2_boot_glass',
    startSec: 11.0,
    endSec: 22.0,
    voStartSec: 11.5,
    title: '02 // TWO-STAGE BOOT & SMOKED GLASS UI',
    subtitle:
      'A two-stage readiness screen initializes your LocalAppData workspace in milliseconds, opening into an Architectural Smoked Glass deck with five hardware finishes and live English and Portuguese switching.',
    narration:
      'A two-stage readiness screen initializes your LocalAppData workspace in milliseconds, opening into an Architectural Smoked Glass deck with five hardware finishes and live English and Portuguese switching.'
  },
  {
    id: 'act3_minecraft',
    startSec: 22.0,
    endSec: 36.0,
    voStartSec: 22.5,
    title: '03 // DUAL-MODE MINECRAFT: OFFLINE UUID v3 & MICROSOFT OAUTH2',
    subtitle:
      'Play Minecraft Java offline immediately with deterministic RFC 4122 version-3 UUIDs and live 3D avatars from MC-Heads, or sign in with Microsoft OAuth. Portable Eclipse Temurin Java runtimes install automatically.',
    narration:
      'Play Minecraft Java offline immediately with deterministic R F C 4122 version-3 U U I Ds and live 3D avatars from M C Heads, or sign in with Microsoft OAuth. Portable Eclipse Temurin Java runtimes install automatically.'
  },
  {
    id: 'act4_modrinth',
    startSec: 36.0,
    endSec: 49.0,
    voStartSec: 36.5,
    title: '04 // MODRINTH API v2 & 12-WORKER .MRPACK ENGINE',
    subtitle:
      'Browse thousands of Modrinth modpacks by loader and game version. Clicking install unpacks mrpack archives, applies overrides, and verifies every mod JAR across twelve parallel SHA-1 download workers.',
    narration:
      'Browse thousands of Modrinth modpacks by loader and game version. Clicking install unpacks M R pack archives, applies overrides, and verifies every mod jar across twelve parallel S H A 1 download workers.'
  },
  {
    id: 'act5_steam_apps',
    startSec: 49.0,
    endSec: 62.0,
    voStartSec: 49.5,
    title: '05 // ZERO-ADMIN STEAM (RUNASINVOKER) & PORTABLE APPS',
    subtitle:
      'EDU.RIP runs the official Steam installer under the RunAsInvoker compatibility layer directly inside LocalAppData without elevation — alongside Discord, VLC, 7-Zip, Notepad++, and five open-source games.',
    narration:
      'E D U dot R I P runs the official Steam installer under the RunAsInvoker compatibility layer directly inside LocalAppData without elevation, alongside Discord, V L C, 7-Zip, Notepad plus plus, and five open-source games.'
  },
  {
    id: 'act6_streaming_ublock',
    startSec: 62.0,
    endSec: 74.5,
    voStartSec: 62.4,
    title: '06 // CINEJOY STREAMING & UNIVERSAL uBLOCK ORIGIN LITE',
    subtitle:
      'Stream movies on CineJoy, launch Web Arcades like Poki and itch.io, or open isolated social tabs. Every embedded Chromium view is protected by a bundled Manifest V3 uBlock Origin Lite ad and popunder blocker.',
    narration:
      'Stream movies on CineJoy, launch Web Arcades like Poki and itch dot I O, or open isolated social tabs. Every embedded Chromium view is protected by a bundled Manifest V3 uBlock Origin Lite ad and popunder blocker.'
  },
  {
    id: 'act7_website',
    startSec: 74.5,
    endSec: 83.2,
    voStartSec: 74.7,
    title: '07 // INTERACTIVE ASCII SHOWCASE & DOWNLOAD VAULT',
    subtitle:
      'Paired with a 60fps ASCII showcase website featuring laser-scanned typography, a live browser UUID v3 calculator, and cryptographic SHA-256 verification.',
    narration:
      'Paired with a 60 F P S ASCII showcase website featuring laser-scanned typography, a live browser U U I D calculator, and cryptographic S H A 256 verification.'
  },
  {
    id: 'act8_finale',
    startSec: 83.2,
    endSec: 90.0,
    voStartSec: 83.5,
    title: '08 // EDU.RIP v1.0.0 — PORTABLE GAMING, UNRESTRICTED',
    subtitle:
      'EDU.RIP version 1.0. One portable executable. Zero administrator prompts. Unlimited possibilities.',
    narration:
      'E D U dot R I P version one point zero. One portable executable. Zero administrator prompts. Unlimited possibilities.'
  }
]

/**
 * Equivalent to the Python Gemini TTS WAV header conversion (struct.pack + mimeType parsing)
 * in Pure JavaScript!
 */
function parseAudioMimeType(mimeType = 'audio/L16;rate=24000') {
  let bitsPerSample = 16
  let rate = 24000
  const parts = mimeType.split(';')
  for (const param of parts) {
    const trimmed = param.trim()
    if (trimmed.toLowerCase().startsWith('rate=')) {
      const r = parseInt(trimmed.split('=')[1], 10)
      if (!Number.isNaN(r)) rate = r
    } else if (trimmed.startsWith('audio/L')) {
      const b = parseInt(trimmed.split('L')[1], 10)
      if (!Number.isNaN(b)) bitsPerSample = b
    }
  }
  return { bitsPerSample, rate }
}

function convertToWav(rawDataBuffer, mimeType = 'audio/L16;rate=24000') {
  const { bitsPerSample, rate } = parseAudioMimeType(mimeType)
  const numChannels = 1
  const dataSize = rawDataBuffer.length
  const bytesPerSample = bitsPerSample / 8
  const blockAlign = numChannels * bytesPerSample
  const byteRate = rate * blockAlign
  const chunkSize = 36 + dataSize

  const header = Buffer.alloc(44)
  header.write('RIFF', 0, 'ascii')
  header.writeUInt32LE(chunkSize, 4)
  header.write('WAVE', 8, 'ascii')
  header.write('fmt ', 12, 'ascii')
  header.writeUInt32LE(16, 16) // PCM
  header.writeUInt16LE(1, 20) // AudioFormat = 1 (Linear PCM)
  header.writeUInt16LE(numChannels, 22)
  header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(byteRate, 28)
  header.writeUInt16LE(blockAlign, 32)
  header.writeUInt16LE(bitsPerSample, 34)
  header.write('data', 36, 'ascii')
  header.writeUInt32LE(dataSize, 40)

  return Buffer.concat([header, rawDataBuffer])
}

/**
 * Splits narration text into <= 185 char chunks on phrase boundaries for TTS
 */
function splitTextIntoChunks(text, maxLen = 185) {
  const clauses = text.split(/(?<=[.,;—])\s+/)
  const chunks = []
  let current = ''
  for (const clause of clauses) {
    if ((current + ' ' + clause).trim().length <= maxLen) {
      current = (current + ' ' + clause).trim()
    } else {
      if (current) chunks.push(current)
      current = clause.trim()
    }
  }
  if (current) chunks.push(current)
  return chunks
}

/**
 * Generates a voiceover segment via Gemini TTS (if GEMINI_API_KEY is set)
 * or falls back to Neural TTS + broadcast DSP mastering.
 */
async function synthesizeSceneVoiceover(scene) {
  fs.mkdirSync(AUDIO_CACHE_DIR, { recursive: true })
  const outPcmPath = path.join(AUDIO_CACHE_DIR, `${scene.id}_48k_s16le.pcm`)
  const maxAllowedDuration = scene.endSec - scene.voStartSec - 0.35

  const geminiKey = process.env.GEMINI_API_KEY
  let rawMp3OrWavPath = path.join(AUDIO_CACHE_DIR, `${scene.id}_raw.mp3`)

  if (!fs.existsSync(rawMp3OrWavPath)) {
    let usedGemini = false
    if (geminiKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: scene.narration }] }],
              generationConfig: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: 'Charon' }
                  }
                }
              }
            })
          }
        )
        if (res.ok) {
          const json = await res.json()
          const inlineData = json?.candidates?.[0]?.content?.parts?.[0]?.inlineData
          if (inlineData?.data) {
            const rawBuf = Buffer.from(inlineData.data, 'base64')
            const wavBuf = convertToWav(rawBuf, inlineData.mimeType || 'audio/L16;rate=24000')
            rawMp3OrWavPath = path.join(AUDIO_CACHE_DIR, `${scene.id}_raw.wav`)
            fs.writeFileSync(rawMp3OrWavPath, wavBuf)
            usedGemini = true
            console.log(`[Gemini TTS] Synthesized ${scene.id}`)
          }
        }
      } catch (err) {
        console.warn(`[Gemini TTS fallback] ${err.message}`)
      }
    }

    if (!usedGemini) {
      const chunks = splitTextIntoChunks(scene.narration)
      const bufs = []
      for (const chunk of chunks) {
        const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunk)}&tl=en&client=tw-ob`
        const res = await fetch(url)
        if (!res.ok) {
          throw new Error(`TTS HTTP ${res.status} for chunk: ${chunk}`)
        }
        bufs.push(Buffer.from(await res.arrayBuffer()))
      }
      fs.writeFileSync(rawMp3OrWavPath, Buffer.concat(bufs))
      console.log(`[Neural TTS] Synthesized ${scene.id} (${chunks.length} chunks)`)
    }
  }

  // First pass: decode with studio voiceover EQ & pacing (atempo=1.16, warm baritone formant shift)
  const filterChain =
    'silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB:stop_periods=-1:stop_silence=0.14:stop_threshold=-45dB,' +
    'asetrate=24000*0.95,aresample=48000,atempo=1.22,' +
    'equalizer=f=135:width_type=o:width=1.4:g=3.2,' +
    'equalizer=f=3600:width_type=o:width=1.2:g=2.4,' +
    'acompressor=threshold=-18dB:ratio=3:attack=5:release=60:makeup=2'

  const proc = spawnSync(
    FFMPEG_BIN,
    [
      '-y',
      '-i',
      rawMp3OrWavPath,
      '-af',
      filterChain,
      '-f',
      's16le',
      '-ac',
      '1',
      '-ar',
      String(SAMPLE_RATE),
      outPcmPath
    ],
    { encoding: 'utf8' }
  )
  if (proc.status !== 0) {
    throw new Error(`ffmpeg decode failed for ${scene.id}: ${proc.stderr}`)
  }

  let pcmBuf = fs.readFileSync(outPcmPath)
  let durationSec = pcmBuf.length / 2 / SAMPLE_RATE

  // If the narration slightly exceeds the scene window, time-fit it cleanly so it never overlaps the next scene
  if (durationSec > maxAllowedDuration) {
    const extraTempo = Math.min(1.35, (durationSec / maxAllowedDuration) * 1.02)
    const fastChain = `${filterChain},atempo=${extraTempo.toFixed(3)}`
    spawnSync(
      FFMPEG_BIN,
      [
        '-y',
        '-i',
        rawMp3OrWavPath,
        '-af',
        fastChain,
        '-f',
        's16le',
        '-ac',
        '1',
        '-ar',
        String(SAMPLE_RATE),
        outPcmPath
      ],
      { encoding: 'utf8' }
    )
    pcmBuf = fs.readFileSync(outPcmPath)
    durationSec = pcmBuf.length / 2 / SAMPLE_RATE
  }

  console.log(
    `  -> ${scene.id}: ${durationSec.toFixed(2)}s (window: ${maxAllowedDuration.toFixed(2)}s)`
  )
  return pcmBuf
}

/**
 * Synthesizes the complete 90-second stereo soundtrack + UI foley + voiceover in Pure JS
 */
export async function buildMasterAudio() {
  const left = new Float32Array(TOTAL_SAMPLES)
  const right = new Float32Array(TOTAL_SAMPLES)
  const voEnvelope = new Float32Array(TOTAL_SAMPLES) // 1.0 when voiceover is active (for sidechain ducking)

  // 1. Load & place all 8 scene voiceovers
  for (const scene of SCENES) {
    const pcmBuf = await synthesizeSceneVoiceover(scene)
    const numSamples = pcmBuf.length / 2
    const startIdx = Math.floor(scene.voStartSec * SAMPLE_RATE)

    for (let i = 0; i < numSamples && startIdx + i < TOTAL_SAMPLES; i++) {
      const s = pcmBuf.readInt16LE(i * 2) / 32768.0
      // Gentle 15ms fade-in/out on each clip
      const fadeSamples = Math.floor(0.015 * SAMPLE_RATE)
      let env = 1.0
      if (i < fadeSamples) env = i / fadeSamples
      else if (i > numSamples - fadeSamples) env = (numSamples - i) / fadeSamples

      const sampleVal = s * env * 0.92
      left[startIdx + i] += sampleVal
      right[startIdx + i] += sampleVal
      voEnvelope[startIdx + i] = Math.min(1.0, Math.abs(sampleVal) * 3.5)
    }
  }

  // Smooth the sidechain ducking envelope (attack 40ms, release 320ms)
  let smoothDuck = 0
  const duckCurve = new Float32Array(TOTAL_SAMPLES)
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const target = voEnvelope[i] > 0.04 ? 1.0 : 0.0
    const coeff = target > smoothDuck ? 0.0015 : 0.00018
    smoothDuck += (target - smoothDuck) * coeff
    duckCurve[i] = smoothDuck
  }

  // 2. Synthesize Ambient "Architectural Smoked Glass" Soundtrack & Foley SFX
  // Chord progression across 4-bar loops (8 seconds per chord):
  // Chord 0: D minor 9  (D2=73.42, A2=110.00, F3=174.61, A3=220.00, E4=329.63)
  // Chord 1: Bb major 7 (Bb1=58.27, F2=87.31, D3=146.83, A3=220.00, C4=261.63)
  // Chord 2: G minor 7  (G1=49.00, D2=73.42, Bb2=116.54, F3=174.61, A3=220.00)
  // Chord 3: A7 sus4    (A1=55.00, E2=82.41, D3=146.83, G3=196.00, C#4=277.18)
  const chords = [
    [73.42, 110.0, 174.61, 220.0, 329.63],
    [58.27, 87.31, 146.83, 220.0, 261.63],
    [49.0, 73.42, 116.54, 174.61, 220.0],
    [55.0, 82.41, 146.83, 196.0, 277.18]
  ]

  const sceneCutTimes = [0.05, 11.0, 22.0, 36.0, 49.0, 62.0, 75.0, 83.0]

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE

    // Global fade-in (0..1.2s) and fade-out (88.0..90.0s)
    let masterFade = 1.0
    if (t < 1.2) masterFade = t / 1.2
    else if (t > 88.2) masterFade = Math.max(0, (90.0 - t) / 1.8)

    // Sidechain factor: music drops to 38% when voiceover is speaking, swells to 100% in gaps
    const musicGain = (1.0 - duckCurve[i] * 0.62) * masterFade

    // Determine current chord with smooth 0.8s crossfade
    const chordDur = 7.5
    const chordPos = t / chordDur
    const idxA = Math.floor(chordPos) % chords.length
    const idxB = (idxA + 1) % chords.length
    const frac = chordPos - Math.floor(chordPos)
    const xfade = frac > 0.88 ? (frac - 0.88) / 0.12 : 0.0

    let padL = 0
    let padR = 0
    for (let n = 0; n < 5; n++) {
      const fA = chords[idxA][n]
      const fB = chords[idxB][n]
      const freq = fA * (1 - xfade) + fB * xfade
      const amp = n === 0 ? 0.36 : n === 1 ? 0.22 : 0.11

      // Slightly detuned stereo oscillators for rich analog glass pad
      const sL = Math.sin(2 * Math.PI * freq * 0.9985 * t + n * 0.7)
      const sR = Math.sin(2 * Math.PI * freq * 1.0015 * t + n * 1.3)
      padL += sL * amp
      padR += sR * amp
    }

    // Subtle 16th-note telemetry pulse (128 BPM -> 0.1171875s per 16th note)
    const stepDur = 0.1171875
    const stepIdx = Math.floor(t / stepDur)
    const stepLocalT = t - stepIdx * stepDur
    const arpFreq = chords[idxA][(stepIdx % 4) + 1] * 2.0
    const arpEnv = Math.exp(-stepLocalT * 28.0) * 0.045
    const arpPan = 0.5 + 0.35 * Math.sin(stepIdx * 0.9)
    const arpSig = Math.sin(2 * Math.PI * arpFreq * t) * arpEnv

    left[i] += (padL * 0.13 + arpSig * arpPan) * musicGain
    right[i] += (padR * 0.13 + arpSig * (1 - arpPan)) * musicGain

    // Scene transition sub-drop + crystalline chime at every Act boundary
    for (const cutT of sceneCutTimes) {
      const dt = t - cutT
      if (dt >= 0 && dt < 1.1) {
        const subFreq = 95 * Math.exp(-dt * 2.6) + 34
        const subEnv = Math.exp(-dt * 3.8) * 0.22 * masterFade
        const subSig = Math.sin(2 * Math.PI * subFreq * dt) * subEnv
        const shimmerSig =
          (Math.sin(2 * Math.PI * 1318.5 * dt) + Math.sin(2 * Math.PI * 1975.5 * dt) * 0.6) *
          Math.exp(-dt * 9.0) *
          0.035 *
          masterFade
        left[i] += subSig + shimmerSig
        right[i] += subSig + shimmerSig * 0.85
      }
    }

    // Act 1: ScanWord Laser Sweep SFX (t = 2.6s .. 4.2s)
    if (t >= 2.6 && t <= 4.2) {
      const dt = t - 2.6
      const sweepFreq = 260 + 980 * Math.sin((dt / 1.6) * Math.PI)
      const env = Math.sin((dt / 1.6) * Math.PI) * 0.055
      const sig = Math.sin(2 * Math.PI * sweepFreq * dt) * env
      const pan = dt / 1.6
      left[i] += sig * (1 - pan)
      right[i] += sig * pan
    }

    // Act 3: Mechanical typing clicks as "Notch" is typed (t = 25.2s .. 26.8s)
    const keyTimes = [25.3, 25.52, 25.74, 25.96, 26.18]
    for (const kt of keyTimes) {
      const dt = t - kt
      if (dt >= 0 && dt < 0.035) {
        const click =
          Math.sin(2 * Math.PI * 1850 * dt) * Math.exp(-dt * 140) * 0.08 +
          Math.sin(2 * Math.PI * 620 * dt) * Math.exp(-dt * 95) * 0.06
        left[i] += click
        right[i] += click
      }
    }

    // Act 4: 12-worker SHA-1 verification ticks (t = 41.0s .. 45.5s)
    if (t >= 41.0 && t <= 45.5) {
      const tickPeriod = 0.35
      const localDt = (t - 41.0) % tickPeriod
      if (localDt < 0.06) {
        const pitch = 880 + Math.floor((t - 41.0) / tickPeriod) * 55
        const ping = Math.sin(2 * Math.PI * pitch * localDt) * Math.exp(-localDt * 65) * 0.045
        left[i] += ping * 0.8
        right[i] += ping
      }
    }

    // Act 8: Final resolution chord swell (t = 86.0s .. 89.2s)
    if (t >= 86.0 && t <= 89.5) {
      const dt = t - 86.0
      const swell = Math.sin(Math.min(1, dt / 2.8) * Math.PI) * 0.07 * masterFade
      const finalNotes = [146.83, 220.0, 293.66, 369.99, 440.0] // D major triad + maj7 shimmer
      for (const fn of finalNotes) {
        left[i] += Math.sin(2 * Math.PI * fn * 0.999 * t) * swell * 0.25
        right[i] += Math.sin(2 * Math.PI * fn * 1.001 * t) * swell * 0.25
      }
    }
  }

  // 3. Soft limiter & write 48kHz 16-bit Stereo WAV
  const pcmDataSize = TOTAL_SAMPLES * 4 // 2 channels * 2 bytes
  const wavBuf = Buffer.alloc(44 + pcmDataSize)
  wavBuf.write('RIFF', 0, 'ascii')
  wavBuf.writeUInt32LE(36 + pcmDataSize, 4)
  wavBuf.write('WAVE', 8, 'ascii')
  wavBuf.write('fmt ', 12, 'ascii')
  wavBuf.writeUInt32LE(16, 16)
  wavBuf.writeUInt16LE(1, 20) // PCM
  wavBuf.writeUInt16LE(2, 22) // Stereo
  wavBuf.writeUInt32LE(SAMPLE_RATE, 24)
  wavBuf.writeUInt32LE(SAMPLE_RATE * 4, 28)
  wavBuf.writeUInt16LE(4, 32)
  wavBuf.writeUInt16LE(16, 34)
  wavBuf.write('data', 36, 'ascii')
  wavBuf.writeUInt32LE(pcmDataSize, 40)

  let offset = 44
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const l = Math.tanh(left[i] * 1.15)
    const r = Math.tanh(right[i] * 1.15)
    wavBuf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(l * 32767))), offset)
    wavBuf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(r * 32767))), offset + 2)
    offset += 4
  }

  fs.writeFileSync(OUTPUT_WAV, wavBuf)
  console.log(`MASTER_WAV_CREATED: ${OUTPUT_WAV} (${(wavBuf.length / 1024 / 1024).toFixed(2)} MB)`)
  return OUTPUT_WAV
}

if (import.meta.url.endsWith('generate-audio.mjs')) {
  buildMasterAudio().catch((err) => {
    console.error('AUDIO_GENERATION_FAILED:', err)
    process.exit(1)
  })
}
