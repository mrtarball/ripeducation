const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const path = require('path')
const { spawn } = require('child_process')

const EXPLAINER_DIR = 'c:\\Users\\User\\Desktop\\projects\\money\\edu-rip\\explainer'
const ARTIFACT_DIR = 'C:\\Users\\User\\.gemini\\antigravity\\brain\\8ef2a3ce-f963-4bad-9b97-86e7fcd754fa'
const ROOT_DIR = 'c:\\Users\\User\\Desktop\\projects\\money\\edu-rip'
const AUDIO_WAV = path.join(EXPLAINER_DIR, 'explainer-audio.wav')

const OUTPUT_MP4_ROOT = path.join(ROOT_DIR, 'EDU.RIP-Explainer-1080p-24fps.mp4')
const OUTPUT_MP4_ARTIFACT = path.join(ARTIFACT_DIR, 'EDU.RIP-Explainer-1080p-24fps.mp4')

const FFMPEG_BIN =
  'C:\\Users\\User\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-8.1.2-full_build\\bin\\ffmpeg.exe'

const WIDTH = 1920
const HEIGHT = 1080
const FPS = 24
const DURATION_SEC = 90
const TOTAL_FRAMES = FPS * DURATION_SEC // 2160 frames

/**
 * Compute per-frame 24-band audio spectrum values directly from explainer-audio.wav
 * so the HUD audio visualizer reacts accurately to the voiceover and soundtrack!
 */
function computeAudioSpectrumPerFrame(wavPath, totalFrames, fps) {
  const buf = fs.readFileSync(wavPath)
  const sampleRate = buf.readUInt32LE(24)
  const samplesPerFrame = Math.floor(sampleRate / fps)
  const dataOffset = 44
  const spectrumFrames = []

  for (let f = 0; f < totalFrames; f++) {
    const startSample = f * samplesPerFrame
    let rms = 0
    let low = 0
    let mid = 0
    let high = 0
    let prev = 0
    let count = 0

    for (let i = 0; i < samplesPerFrame; i += 4) {
      const bytePos = dataOffset + (startSample + i) * 4
      if (bytePos + 4 > buf.length) break
      const sL = buf.readInt16LE(bytePos) / 32768.0
      const sR = buf.readInt16LE(bytePos + 2) / 32768.0
      const mono = (sL + sR) * 0.5
      rms += mono * mono
      const diff = Math.abs(mono - prev)
      high += diff
      low += Math.abs(mono) - diff * 0.5
      mid += Math.abs(sL - sR) + diff * 0.4
      prev = mono
      count++
    }

    if (count > 0) {
      rms = Math.sqrt(rms / count)
      low = Math.min(1, (low / count) * 3.2)
      mid = Math.min(1, (mid / count) * 4.5)
      high = Math.min(1, (high / count) * 6.0)
    }

    const bands = []
    for (let b = 0; b < 24; b++) {
      const norm = b / 23
      const base =
        norm < 0.35
          ? low * (1 - norm) + rms * 0.8
          : norm < 0.7
            ? mid * 0.9 + rms * 1.1
            : high * 0.9 + rms * 0.7
      const wave = 0.15 + 0.12 * Math.sin(f * 0.35 + b * 0.65)
      bands.push(Math.max(0.08, Math.min(1.0, base * 1.65 + wave)))
    }
    spectrumFrames.push(bands)
  }
  return spectrumFrames
}

/**
 * Load all real high-resolution screenshots as base64 data URLs for injection into the canvas renderer
 */
function loadScreenshotsAsDataUrls() {
  const files = {
    boot: path.join(ARTIFACT_DIR, 'verify_0_boot_screen.png'),
    home: path.join(ARTIFACT_DIR, 'verify_2_home_dashboard.png'),
    games: path.join(ARTIFACT_DIR, 'verify_3_games_library.png'),
    browserGames: path.join(ARTIFACT_DIR, 'verify_4_browser_games.png'),
    apps: path.join(ARTIFACT_DIR, 'verify_5_applications.png'),
    settings: path.join(ARTIFACT_DIR, 'verify_6_settings.png'),
    offlineSwitchboard: path.join(ARTIFACT_DIR, 'verify_7_offline_switchboard.png'),
    modrinth: path.join(ARTIFACT_DIR, 'verify_8_modrinth_modpacks.png'),
    streaming: path.join(ARTIFACT_DIR, 'verify_9_streaming_cinejoy.png'),
    webHero: path.join(ARTIFACT_DIR, 'website_1_hero_ascii.png'),
    webScreenshots: path.join(ARTIFACT_DIR, 'website_2_screenshots_showcase.png'),
    webBento: path.join(ARTIFACT_DIR, 'website_3_bento_and_vault.png')
  }

  const out = {}
  for (const [key, filePath] of Object.entries(files)) {
    const b64 = fs.readFileSync(filePath).toString('base64')
    out[key] = `data:image/png;base64,${b64}`
  }
  return out
}

app.whenReady().then(async () => {
  try {
    console.log('1. Computing 24-band audio spectrum across 2,160 frames...')
    const spectrumFrames = computeAudioSpectrumPerFrame(AUDIO_WAV, TOTAL_FRAMES, FPS)

    console.log('2. Loading 12 real high-resolution app & website screenshots...')
    const imageMap = loadScreenshotsAsDataUrls()

    // Write the self-contained HTML5 1080p Canvas Renderer page
    const rendererHtmlPath = path.join(EXPLAINER_DIR, 'renderer.html')
    const rendererConfigPath = path.join(EXPLAINER_DIR, 'renderer-data.js')

    fs.writeFileSync(
      rendererConfigPath,
      `window.__EXPLAINER_DATA__ = ${JSON.stringify({ spectrumFrames, imageMap })};`
    )

    const win = new BrowserWindow({
      width: WIDTH,
      height: HEIGHT,
      show: false,
      frame: false,
      backgroundColor: '#08090c',
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false,
        backgroundThrottling: false
      }
    })

    await win.loadFile(rendererHtmlPath)
    console.log('3. Renderer loaded. Waiting for fonts and images to decode...')

    await win.webContents.executeJavaScript(`window.__waitReady()`)
    console.log('4. Fonts & images decoded! Starting 2,160-frame 1080p @ 24fps FFmpeg pipeline...')

    const ffmpegArgs = [
      '-y',
      '-f',
      'image2pipe',
      '-vcodec',
      'mjpeg',
      '-r',
      String(FPS),
      '-i',
      '-',
      '-i',
      AUDIO_WAV,
      '-map',
      '0:v:0',
      '-map',
      '1:a:0',
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '17',
      '-pix_fmt',
      'yuv420p',
      '-r',
      String(FPS),
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-ar',
      '48000',
      '-shortest',
      '-movflags',
      '+faststart',
      OUTPUT_MP4_ROOT
    ]

    const ffmpegProc = spawn(FFMPEG_BIN, ffmpegArgs, {
      stdio: ['pipe', 'ignore', 'pipe']
    })

    let ffmpegStderr = ''
    ffmpegProc.stderr.on('data', (chunk) => {
      ffmpegStderr += chunk.toString()
    })

    const ffmpegExitPromise = new Promise((resolve, reject) => {
      ffmpegProc.on('close', (code) => {
        if (code === 0) resolve()
        else reject(new Error(`FFmpeg exited with code ${code}:\n${ffmpegStderr.slice(-1200)}`))
      })
      ffmpegProc.on('error', reject)
    })

    const startTime = Date.now()
    const batchSize = 12
    const previewFrames = {
      150: 'explainer_frame_act1.png',
      660: 'explainer_frame_act3.png',
      1020: 'explainer_frame_act4.png',
      1620: 'explainer_frame_act6.png',
      2060: 'explainer_frame_act8.png'
    }

    for (let f = 0; f < TOTAL_FRAMES; f += batchSize) {
      const endF = Math.min(TOTAL_FRAMES, f + batchSize)
      const base64Frames = await win.webContents.executeJavaScript(
        `window.__renderBatch(${f}, ${endF})`
      )

      for (let idx = 0; idx < base64Frames.length; idx++) {
        const frameNum = f + idx
        const b64 = base64Frames[idx]
        const buf = Buffer.from(b64, 'base64')
        if (previewFrames[frameNum]) {
          fs.writeFileSync(path.join(ARTIFACT_DIR, previewFrames[frameNum]), buf)
        }
        const canContinue = ffmpegProc.stdin.write(buf)
        if (!canContinue) {
          await new Promise((r) => ffmpegProc.stdin.once('drain', r))
        }
      }

      if (f % 240 === 0 || endF === TOTAL_FRAMES) {
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1)
        const pct = ((endF / TOTAL_FRAMES) * 100).toFixed(1)
        console.log(
          `  Rendered ${endF}/${TOTAL_FRAMES} frames (${pct}%) in ${elapsed}s`
        )
      }
    }

    ffmpegProc.stdin.end()
    await ffmpegExitPromise

    fs.copyFileSync(OUTPUT_MP4_ROOT, OUTPUT_MP4_ARTIFACT)
    const stat = fs.statSync(OUTPUT_MP4_ROOT)
    console.log(
      `SUCCESS! Video written to ${OUTPUT_MP4_ROOT} (${(stat.size / 1024 / 1024).toFixed(2)} MB)`
    )
    app.exit(0)
  } catch (err) {
    console.error('RENDER_VIDEO_FAILED:', err)
    app.exit(1)
  }
})
