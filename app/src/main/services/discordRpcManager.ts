import crypto from 'crypto'
import { EventEmitter } from 'events'
import net from 'net'
import type {
  DiscordRpcActivityPreview,
  DiscordRpcConnectionState,
  DiscordRpcSettings,
  DiscordRpcStatus,
  DownloadItem,
  NavSection
} from '@shared/types'
import { DEFAULT_DISCORD_RPC_CLIENT_ID } from '@shared/types'
import { StateStore } from './store'

const OP_HANDSHAKE = 0
const OP_FRAME = 1
const OP_CLOSE = 2
const OP_PING = 3
const OP_PONG = 4

const RECONNECT_INTERVAL_MS = 12_000
const ACTIVITY_DEBOUNCE_MS = 550

export interface ActiveProcessSession {
  id: string
  kind: 'minecraft' | 'game' | 'app'
  title: string
  subtitle?: string
  startedAt: number
}

interface EmbeddedSurfaceInfo {
  surface: 'browser-games' | 'streaming' | 'social' | 'cloud-gaming'
  title: string
  hostOrSite: string
}

function encodeIpcFrame(opcode: number, payload: unknown): Buffer {
  const jsonBuf = Buffer.from(JSON.stringify(payload), 'utf8')
  const header = Buffer.alloc(8)
  header.writeUInt32LE(opcode, 0)
  header.writeUInt32LE(jsonBuf.length, 4)
  return Buffer.concat([header, jsonBuf])
}

function sanitizeLabel(input: string, maxLen = 120): string {
  const clean = (input || '').replace(/\s+/g, ' ').trim()
  if (clean.length <= maxLen) return clean
  return `${clean.slice(0, maxLen - 1)}…`
}

function isValidSnowflake(id: string): boolean {
  return /^\d{17,20}$/.test(id.trim())
}

/**
 * Native zero-dependency Discord Desktop Rich Presence client communicating
 * over Windows named pipes (\\?\pipe\discord-ipc-0 .. 9).
 *
 * Automatically prioritizes:
 *   1. Active launched game / Minecraft instance / desktop app
 *   2. Active download / modpack / runtime installation
 *   3. Current EDU.RIP section & live embedded arcade / streaming / social context
 */
export class DiscordRpcManager extends EventEmitter {
  private store: StateStore
  private settings: DiscordRpcSettings
  private socket: net.Socket | null = null
  private recvBuffer: Buffer = Buffer.alloc(0)
  private connectionState: DiscordRpcConnectionState = 'disabled'
  private connectedUser: string | undefined
  private connectedPipe: string | undefined
  private lastError: string | undefined
  private reconnectTimer: NodeJS.Timeout | null = null
  private debounceTimer: NodeJS.Timeout | null = null
  private destroyed = false

  // Live activity state inputs
  private appStartTimestamp = Math.floor(Date.now() / 1000)
  private sectionStartTimestamp = Math.floor(Date.now() / 1000)
  private currentSection: NavSection = 'home'
  private currentSubContext: string | undefined
  private embeddedContext: EmbeddedSurfaceInfo | null = null
  private activeDownload: { title: string; status: string; percent: number } | null = null
  private activeSessions = new Map<string, ActiveProcessSession>()
  private lastSentFingerprint = ''

  constructor(store: StateStore) {
    super()
    this.store = store
    this.settings = { ...store.getSettings().discordRpc }
    this.applySettings(this.settings)
  }

  private resolveClientId(): string {
    return (this.settings.clientId || '').trim() || DEFAULT_DISCORD_RPC_CLIENT_ID
  }

  public getStatus(): DiscordRpcStatus {
    const clientId = this.resolveClientId()
    return {
      connectionState: this.connectionState,
      enabled: this.settings.enabled,
      clientIdConfigured: isValidSnowflake(clientId),
      connectedUser: this.connectedUser,
      pipeName: this.connectedPipe,
      lastError: this.lastError,
      activity: this.computeActivityPreview()
    }
  }

  private emitStatus(): void {
    this.emit('status', this.getStatus())
  }

  public applySettings(next: DiscordRpcSettings): void {
    const prevClientId = this.resolveClientId()
    const prevEnabled = this.settings.enabled
    this.settings = { ...next }
    const nextClientId = this.resolveClientId()

    if (!this.settings.enabled) {
      this.clearReconnectTimer()
      this.sendClearActivityAndClose()
      this.connectionState = 'disabled'
      this.connectedUser = undefined
      this.connectedPipe = undefined
      this.lastError = undefined
      this.lastSentFingerprint = ''
      this.emitStatus()
      return
    }

    if (!isValidSnowflake(nextClientId)) {
      this.clearReconnectTimer()
      this.closeSocket()
      this.connectionState = 'needs-client-id'
      this.connectedUser = undefined
      this.connectedPipe = undefined
      this.lastError = nextClientId
        ? 'Discord Application ID must be a 17–20 digit numeric ID.'
        : undefined
      this.lastSentFingerprint = ''
      this.emitStatus()
      return
    }

    if (!prevEnabled || prevClientId !== nextClientId || this.connectionState !== 'connected') {
      this.reconnect()
    } else {
      // Only visibility toggles changed; re-push activity immediately
      this.lastSentFingerprint = ''
      this.scheduleActivityPush(true)
      this.emitStatus()
    }
  }

  public reconnect(): DiscordRpcStatus {
    this.clearReconnectTimer()
    this.closeSocket()
    this.lastError = undefined
    this.connectedUser = undefined
    this.connectedPipe = undefined
    this.lastSentFingerprint = ''

    if (!this.settings.enabled) {
      this.connectionState = 'disabled'
      this.emitStatus()
      return this.getStatus()
    }

    const clientId = this.resolveClientId()
    if (!isValidSnowflake(clientId)) {
      this.connectionState = 'needs-client-id'
      this.lastError = clientId
        ? 'Discord Application ID must be a 17–20 digit numeric ID.'
        : undefined
      this.emitStatus()
      return this.getStatus()
    }

    this.connectionState = 'connecting'
    this.emitStatus()
    void this.connectToAvailablePipe(clientId)
    return this.getStatus()
  }

  public setNavigationContext(section: NavSection, subContext?: string): void {
    if (this.currentSection !== section || this.currentSubContext !== subContext) {
      if (this.currentSection !== section) {
        this.sectionStartTimestamp = Math.floor(Date.now() / 1000)
      }
      this.currentSection = section
      this.currentSubContext = subContext
      if (
        section !== 'browser-games' &&
        section !== 'streaming' &&
        section !== 'social' &&
        section !== 'cloud-gaming'
      ) {
        this.embeddedContext = null
      }
      this.scheduleActivityPush()
    }
  }

  public setEmbeddedContext(
    surface: 'browser-games' | 'streaming' | 'social' | 'cloud-gaming',
    title?: string,
    hostOrSite?: string
  ): void {
    const cleanTitle = sanitizeLabel(title || '', 96)
    const cleanSite = sanitizeLabel(hostOrSite || '', 64)
    if (
      this.embeddedContext?.surface === surface &&
      this.embeddedContext?.title === cleanTitle &&
      this.embeddedContext?.hostOrSite === cleanSite
    ) {
      return
    }
    this.embeddedContext = { surface, title: cleanTitle, hostOrSite: cleanSite }
    this.scheduleActivityPush()
  }

  public updateDownloads(items: DownloadItem[]): void {
    const active = items.find(
      (d) =>
        d.status === 'downloading' ||
        d.status === 'extracting' ||
        d.status === 'installing' ||
        d.status === 'verifying'
    )
    if (!active) {
      if (this.activeDownload !== null) {
        this.activeDownload = null
        this.scheduleActivityPush()
      }
      return
    }
    const pct =
      active.status === 'extracting' ? active.extractionPercent : active.progressPercent
    // Bucket to 5% increments so Discord IPC isn't spammed every chunk
    const bucketPct = Math.floor(pct / 5) * 5
    if (
      this.activeDownload &&
      this.activeDownload.title === active.title &&
      this.activeDownload.status === active.status &&
      this.activeDownload.percent === bucketPct
    ) {
      return
    }
    this.activeDownload = {
      title: sanitizeLabel(active.title, 72),
      status: active.status,
      percent: bucketPct
    }
    this.scheduleActivityPush()
  }

  public beginProcessSession(session: Omit<ActiveProcessSession, 'startedAt'>): void {
    this.activeSessions.set(session.id, {
      ...session,
      startedAt: Math.floor(Date.now() / 1000)
    })
    this.scheduleActivityPush(true)
  }

  public endProcessSession(id: string): void {
    if (this.activeSessions.delete(id)) {
      this.scheduleActivityPush(true)
    }
  }

  public destroy(): void {
    this.destroyed = true
    this.clearReconnectTimer()
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer)
      this.debounceTimer = null
    }
    this.sendClearActivityAndClose()
  }

  // ==================== ACTIVITY COMPUTATION ====================

  public computeActivityPreview(): DiscordRpcActivityPreview {
    const detailed = this.settings.showDetailedActivity
    const showTime = this.settings.showElapsedTime

    if (!detailed) {
      return {
        details: 'Using EDU.RIP',
        state: 'Portable Zero-Admin Gaming Hub',
        largeImageKey: 'edurip_logo',
        largeImageText: 'EDU.RIP — Portable Zero-Admin Hub',
        startTimestamp: showTime ? this.appStartTimestamp : undefined,
        sourceKind: 'section'
      }
    }

    // Priority 1: Active launched game / Minecraft instance / desktop app
    if (this.activeSessions.size > 0) {
      const sessions = Array.from(this.activeSessions.values())
      // Prefer minecraft > game > app, most recent first
      const rank = (k: ActiveProcessSession['kind']) =>
        k === 'minecraft' ? 3 : k === 'game' ? 2 : 1
      sessions.sort((a, b) => rank(b.kind) - rank(a.kind) || b.startedAt - a.startedAt)
      const top = sessions[0]

      if (top.kind === 'minecraft') {
        return {
          details: sanitizeLabel(`Playing ${top.title}`),
          state: sanitizeLabel(top.subtitle || 'Minecraft: Java Edition • Portable'),
          largeImageKey: 'edurip_logo',
          largeImageText: 'EDU.RIP — Portable Zero-Admin Hub',
          smallImageKey: 'minecraft',
          smallImageText: 'Minecraft: Java Edition',
          startTimestamp: showTime ? top.startedAt : undefined,
          sourceKind: 'minecraft'
        }
      }
      if (top.kind === 'game') {
        return {
          details: sanitizeLabel(`Playing ${top.title}`),
          state: sanitizeLabel(top.subtitle || 'Running in EDU.RIP Zero-Trace Sandbox'),
          largeImageKey: 'edurip_logo',
          largeImageText: 'EDU.RIP — Portable Zero-Admin Hub',
          smallImageKey: 'gamepad',
          smallImageText: 'Portable Game',
          startTimestamp: showTime ? top.startedAt : undefined,
          sourceKind: 'game'
        }
      }
      return {
        details: sanitizeLabel(`Using ${top.title}`),
        state: sanitizeLabel(top.subtitle || 'Zero-Admin Portable Session'),
        largeImageKey: 'edurip_logo',
        largeImageText: 'EDU.RIP — Portable Zero-Admin Hub',
        smallImageKey: 'apps',
        smallImageText: 'Portable Application',
        startTimestamp: showTime ? top.startedAt : undefined,
        sourceKind: 'app'
      }
    }

    // Priority 2: Active Download / Installation
    if (this.activeDownload) {
      const verb =
        this.activeDownload.status === 'extracting'
          ? 'Extracting'
          : this.activeDownload.status === 'installing'
            ? 'Setting up'
            : 'Downloading'
      return {
        details: sanitizeLabel(`Installing ${this.activeDownload.title}`),
        state: `${verb} ${this.activeDownload.percent}% • Portable Vault`,
        largeImageKey: 'edurip_logo',
        largeImageText: 'EDU.RIP — Portable Zero-Admin Hub',
        smallImageKey: 'download',
        smallImageText: 'Transfer Manager',
        startTimestamp: showTime ? this.appStartTimestamp : undefined,
        sourceKind: 'download'
      }
    }

    // Priority 3: Active Navigation Section & Live Embedded Browser Context
    const st = this.store.getState()
    switch (this.currentSection) {
      case 'home': {
        const gameCount = Object.keys(st.installedGames).length
        const mcCount = st.minecraftInstances.length
        return {
          details: 'On the Home Deck',
          state: `${gameCount} games • ${mcCount} Minecraft instance${mcCount === 1 ? '' : 's'}`,
          largeImageKey: 'edurip_logo',
          largeImageText: 'EDU.RIP — Portable Zero-Admin Hub',
          startTimestamp: showTime ? this.appStartTimestamp : undefined,
          sourceKind: 'section'
        }
      }
      case 'games': {
        if (this.currentSubContext === 'modpacks') {
          return {
            details: 'Browsing Modrinth Modpacks',
            state: 'Discovering .mrpack portable packs',
            largeImageKey: 'edurip_logo',
            largeImageText: 'EDU.RIP — Portable Zero-Admin Hub',
            smallImageKey: 'minecraft',
            smallImageText: 'Modrinth API v2',
            startTimestamp: showTime ? this.sectionStartTimestamp : undefined,
            sourceKind: 'section'
          }
        }
        if (this.currentSubContext === 'curseforge') {
          return {
            details: 'Browsing CurseForge Modpacks',
            state: 'Discovering Forge, NeoForge & Fabric packs',
            largeImageKey: 'edurip_logo',
            largeImageText: 'EDU.RIP — Portable Zero-Admin Hub',
            smallImageKey: 'minecraft',
            smallImageText: 'CurseForge Modpacks',
            startTimestamp: showTime ? this.sectionStartTimestamp : undefined,
            sourceKind: 'section'
          }
        }
        return {
          details: 'In the Games Library',
          state: 'Minecraft, Roblox & Portable Games',
          largeImageKey: 'edurip_logo',
          largeImageText: 'EDU.RIP — Portable Zero-Admin Hub',
          smallImageKey: 'gamepad',
          smallImageText: 'Games Library',
          startTimestamp: showTime ? this.sectionStartTimestamp : undefined,
          sourceKind: 'section'
        }
      }
      case 'browser-games': {
        const emb = this.embeddedContext?.surface === 'browser-games' ? this.embeddedContext : null
        const title =
          emb?.title && !/^new tab$/i.test(emb.title)
            ? `Playing ${emb.title}`
            : 'Playing Web Arcade'
        const site = emb?.hostOrSite || 'Web Arcade'
        return {
          details: sanitizeLabel(title),
          state: sanitizeLabel(`${site} • uBlock Lite`),
          largeImageKey: 'edurip_logo',
          largeImageText: 'EDU.RIP — Portable Zero-Admin Hub',
          smallImageKey: 'arcade',
          smallImageText: 'Browser Games',
          startTimestamp: showTime ? this.sectionStartTimestamp : undefined,
          sourceKind: 'section'
        }
      }
      case 'cloud-gaming': {
        const emb = this.embeddedContext?.surface === 'cloud-gaming' ? this.embeddedContext : null
        const plat = emb?.hostOrSite || 'Cloud Gaming'
        return {
          details: sanitizeLabel(`Cloud Gaming on ${plat}`),
          state: 'Zero-Download RTX / xCloud / Luna Stream',
          largeImageKey: 'edurip_logo',
          largeImageText: 'EDU.RIP — Portable Zero-Admin Hub',
          smallImageKey: 'gamepad',
          smallImageText: plat,
          startTimestamp: showTime ? this.sectionStartTimestamp : undefined,
          sourceKind: 'section'
        }
      }
      case 'captures': {
        return {
          details: 'Browsing Screenshot Vault',
          state: 'Portable Captures & Media Gallery',
          largeImageKey: 'edurip_logo',
          largeImageText: 'EDU.RIP — Portable Zero-Admin Hub',
          startTimestamp: showTime ? this.sectionStartTimestamp : undefined,
          sourceKind: 'section'
        }
      }
      case 'streaming': {
        const emb = this.embeddedContext?.surface === 'streaming' ? this.embeddedContext : null
        const cleanTitle =
          emb?.title && !/^cinejoy/i.test(emb.title) && !/^https?:\/\//i.test(emb.title)
            ? `Watching ${emb.title}`
            : 'Watching on CineJoy'
        return {
          details: sanitizeLabel(cleanTitle),
          state: 'cinejoy.pk • Ad-Free uBlock Lite',
          largeImageKey: 'edurip_logo',
          largeImageText: 'EDU.RIP — Portable Zero-Admin Hub',
          smallImageKey: 'streaming',
          smallImageText: 'Streaming',
          startTimestamp: showTime ? this.sectionStartTimestamp : undefined,
          sourceKind: 'section'
        }
      }
      case 'applications': {
        return {
          details: 'Managing Portable Apps',
          state: 'Epic Games, Steam, DirectX & Zero-Trace Vault',
          largeImageKey: 'edurip_logo',
          largeImageText: 'EDU.RIP — Portable Zero-Admin Hub',
          smallImageKey: 'apps',
          smallImageText: 'Applications',
          startTimestamp: showTime ? this.sectionStartTimestamp : undefined,
          sourceKind: 'section'
        }
      }
      case 'social': {
        const emb = this.embeddedContext?.surface === 'social' ? this.embeddedContext : null
        const plat = emb?.hostOrSite || 'Social Hub'
        return {
          details: `Hanging out on ${plat}`,
          state: 'Isolated Social Session • uBlock Lite',
          largeImageKey: 'edurip_logo',
          largeImageText: 'EDU.RIP — Portable Zero-Admin Hub',
          smallImageKey: 'social',
          smallImageText: plat,
          startTimestamp: showTime ? this.sectionStartTimestamp : undefined,
          sourceKind: 'section'
        }
      }
      case 'downloads': {
        return {
          details: 'Checking Downloads',
          state: 'Portable Transfer Manager',
          largeImageKey: 'edurip_logo',
          largeImageText: 'EDU.RIP — Portable Zero-Admin Hub',
          startTimestamp: showTime ? this.sectionStartTimestamp : undefined,
          sourceKind: 'section'
        }
      }
      case 'settings':
      default: {
        return {
          details: 'Configuring EDU.RIP',
          state: 'Portable Zero-Admin Desktop Hub',
          largeImageKey: 'edurip_logo',
          largeImageText: 'EDU.RIP — Portable Zero-Admin Hub',
          startTimestamp: showTime ? this.sectionStartTimestamp : undefined,
          sourceKind: 'section'
        }
      }
    }
  }

  // ==================== LOW-LEVEL DISCORD IPC TRANSPORT ====================

  private getCandidatePipePaths(): string[] {
    if (process.env.EDURIP_DISCORD_PIPE) {
      return [process.env.EDURIP_DISCORD_PIPE]
    }
    const pipes: string[] = []
    for (let i = 0; i < 10; i++) {
      pipes.push(`\\\\?\\pipe\\discord-ipc-${i}`)
    }
    return pipes
  }

  private async connectToAvailablePipe(clientId: string): Promise<void> {
    const candidates = this.getCandidatePipePaths()
    for (const pipePath of candidates) {
      if (this.destroyed || !this.settings.enabled) return
      const sock = await this.tryConnectPipe(pipePath)
      if (sock) {
        this.attachSocket(sock, pipePath, clientId)
        return
      }
    }

    if (!this.destroyed && this.settings.enabled) {
      this.connectionState = 'waiting-for-discord'
      this.connectedPipe = undefined
      this.connectedUser = undefined
      this.emitStatus()
      this.scheduleReconnect()
    }
  }

  private tryConnectPipe(pipePath: string): Promise<net.Socket | null> {
    return new Promise((resolve) => {
      const sock = net.createConnection(pipePath)
      let settled = false
      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true
          sock.destroy()
          resolve(null)
        }
      }, 1200)

      sock.once('connect', () => {
        if (!settled) {
          settled = true
          clearTimeout(timeout)
          resolve(sock)
        }
      })
      sock.once('error', () => {
        if (!settled) {
          settled = true
          clearTimeout(timeout)
          sock.destroy()
          resolve(null)
        }
      })
    })
  }

  private attachSocket(sock: net.Socket, pipePath: string, clientId: string): void {
    this.closeSocket()
    this.socket = sock
    this.connectedPipe = pipePath
    this.recvBuffer = Buffer.alloc(0)

    sock.on('data', (chunk: Buffer) => {
      this.handleIncomingData(chunk)
    })

    sock.on('error', (err) => {
      if (this.socket !== sock) return
      this.lastError = err.message
    })

    sock.on('close', () => {
      if (this.socket !== sock) return
      this.socket = null
      this.connectedUser = undefined
      this.connectedPipe = undefined
      this.lastSentFingerprint = ''
      if (!this.destroyed && this.settings.enabled) {
        if (this.connectionState !== 'error') {
          this.connectionState = 'waiting-for-discord'
          this.scheduleReconnect()
        }
        this.emitStatus()
      }
    })

    // Send IPC Handshake
    try {
      sock.write(encodeIpcFrame(OP_HANDSHAKE, { v: 1, client_id: clientId }))
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err)
      this.closeSocket()
      this.connectionState = 'waiting-for-discord'
      this.scheduleReconnect()
      this.emitStatus()
    }
  }

  private handleIncomingData(chunk: Buffer): void {
    this.recvBuffer = Buffer.concat([this.recvBuffer, chunk])

    while (this.recvBuffer.length >= 8) {
      const opcode = this.recvBuffer.readUInt32LE(0)
      const len = this.recvBuffer.readUInt32LE(4)
      if (len > 1024 * 1024) {
        // Guard against corrupt frame length
        this.closeSocket()
        return
      }
      if (this.recvBuffer.length < 8 + len) break

      const payloadBuf = this.recvBuffer.subarray(8, 8 + len)
      this.recvBuffer = this.recvBuffer.subarray(8 + len)

      let parsed: Record<string, unknown> | null = null
      try {
        parsed = JSON.parse(payloadBuf.toString('utf8')) as Record<string, unknown>
      } catch {
        parsed = null
      }

      if (opcode === OP_PING) {
        try {
          this.socket?.write(encodeIpcFrame(OP_PONG, parsed || {}))
        } catch {
          // Ignore write error on closing pipe
        }
        continue
      }

      if (opcode === OP_CLOSE) {
        const msg =
          typeof parsed?.message === 'string'
            ? parsed.message
            : 'Discord closed Rich Presence pipe.'
        const code = typeof parsed?.code === 'number' ? parsed.code : 0
        this.lastError = code ? `${msg} (${code})` : msg
        if (code === 4000) {
          // 4000 = Invalid Client ID — don't spin reconnecting until user updates it
          this.connectionState = 'error'
          this.clearReconnectTimer()
        }
        this.closeSocket()
        this.emitStatus()
        return
      }

      if (opcode === OP_FRAME && parsed) {
        if (parsed.cmd === 'DISPATCH' && parsed.evt === 'READY') {
          const data = parsed.data as
            | { user?: { global_name?: string; username?: string } }
            | undefined
          const uname = data?.user?.global_name || data?.user?.username
          this.connectedUser = uname ? `@${uname}` : 'Discord Desktop'
          this.connectionState = 'connected'
          this.lastError = undefined
          this.lastSentFingerprint = ''
          this.pushActivityNow()
          this.emitStatus()
        } else if (parsed.evt === 'ERROR') {
          const data = parsed.data as { message?: string; code?: number } | undefined
          this.lastError = data?.message || 'Discord RPC error'
          this.emitStatus()
        }
      }
    }
  }

  private scheduleActivityPush(immediate = false): void {
    this.emitStatus()
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer)
      this.debounceTimer = null
    }
    if (immediate) {
      this.pushActivityNow()
      return
    }
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null
      this.pushActivityNow()
    }, ACTIVITY_DEBOUNCE_MS)
  }

  private pushActivityNow(): void {
    if (
      this.destroyed ||
      !this.settings.enabled ||
      this.connectionState !== 'connected' ||
      !this.socket ||
      this.socket.destroyed
    ) {
      return
    }

    const preview = this.computeActivityPreview()
    const activityPayload: Record<string, unknown> = {
      details: preview.details,
      state: preview.state,
      assets: {
        large_image: preview.largeImageKey,
        large_text: preview.largeImageText,
        ...(preview.smallImageKey ? { small_image: preview.smallImageKey } : {}),
        ...(preview.smallImageText ? { small_text: preview.smallImageText } : {})
      },
      instance: false
    }
    if (preview.startTimestamp) {
      activityPayload.timestamps = { start: preview.startTimestamp }
    }

    const fingerprint = JSON.stringify(activityPayload)
    if (fingerprint === this.lastSentFingerprint) return
    this.lastSentFingerprint = fingerprint

    const frame = {
      cmd: 'SET_ACTIVITY',
      args: {
        pid: process.pid,
        activity: activityPayload
      },
      nonce: crypto.randomUUID()
    }

    try {
      this.socket.write(encodeIpcFrame(OP_FRAME, frame))
    } catch {
      // Socket error/close handler will schedule reconnect
    }
  }

  private sendClearActivityAndClose(): void {
    const s = this.socket
    this.socket = null
    if (!s) return
    try {
      s.removeAllListeners()
      s.on('error', () => {})
      if (!s.destroyed && this.connectionState === 'connected') {
        const frame = encodeIpcFrame(OP_FRAME, {
          cmd: 'SET_ACTIVITY',
          args: { pid: process.pid, activity: null },
          nonce: crypto.randomUUID()
        })
        s.end(frame)
        setTimeout(() => {
          try {
            if (!s.destroyed) s.destroy()
          } catch {
            // Ignore
          }
        }, 180).unref()
        return
      }
      s.destroy()
    } catch {
      // Ignore
    }
  }

  private closeSocket(): void {
    if (this.socket) {
      const s = this.socket
      this.socket = null
      try {
        s.removeAllListeners()
        s.on('error', () => {})
        s.destroy()
      } catch {
        // Ignore
      }
    }
  }

  private scheduleReconnect(): void {
    this.clearReconnectTimer()
    if (this.destroyed || !this.settings.enabled) return
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      if (!this.destroyed && this.settings.enabled && this.connectionState !== 'connected') {
        const clientId = this.resolveClientId()
        if (isValidSnowflake(clientId)) {
          void this.connectToAvailablePipe(clientId)
        }
      }
    }, RECONNECT_INTERVAL_MS)
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
  }
}
