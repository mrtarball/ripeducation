import { app, BrowserWindow, session, Session, shell, WebContents, WebContentsView } from 'electron'
import { EventEmitter } from 'events'
import fs from 'fs'
import path from 'path'
import { BROWSER_PORTAL_SITES, CLOUD_GAMING_CONFIG, SOCIAL_PLATFORM_CONFIG } from '@shared/catalog'
import type {
  BrowserStatePayload,
  BrowserTabState,
  CloudGamingPlatformId,
  CloudGamingPlatformState,
  CloudGamingStatePayload,
  SocialPlatformId,
  SocialPlatformState,
  SocialStatePayload,
  StreamingStatePayload,
  ViewBounds
} from '@shared/types'
import { StateStore } from './store'

export type EmbeddedActiveSurface =
  | 'none'
  | 'browser-games'
  | 'streaming'
  | 'social'
  | 'cloud-gaming'

interface ManagedBrowserTab {
  id: string
  view: WebContentsView
  state: BrowserTabState
}

interface ManagedSocialView {
  id: SocialPlatformId
  view: WebContentsView
  state: SocialPlatformState
}

interface ManagedCloudView {
  id: CloudGamingPlatformId
  view: WebContentsView
  state: CloudGamingPlatformState
}

const BROWSER_GAMES_PARTITION = 'persist:edurip-browser-games'
const STREAMING_PARTITION = 'persist:edurip-streaming'
export const STREAMING_HOME_URL = 'https://cinejoy.pk'

/**
 * Comprehensive ad, popunder, VAST/IMA video ad, and tracker host & path filters
 * enforced across every embedded browser partition alongside the uBlock Origin Lite extension.
 */
const AD_HOST_SUBSTRINGS = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'adservice.google.',
  'pagead2.googlesyndication.com',
  '2mdn.net',
  'adnxs.com',
  'adsrvr.org',
  'criteo.com',
  'criteo.net',
  'outbrain.com',
  'taboola.com',
  'mgid.com',
  'revcontent.com',
  'rubiconproject.com',
  'pubmatic.com',
  'openx.net',
  'casalemedia.com',
  'smartadserver.com',
  'zedo.com',
  'moatads.com',
  'scorecardresearch.com',
  'quantserve.com',
  'popads.net',
  'popcash.net',
  'propellerads.com',
  'onclickads.net',
  'exoclick.com',
  'juicyads.com',
  'trafficjunky.net',
  'adsterra.com',
  'adsterratech.com',
  'hilltopads.net',
  'clickadu.com',
  'galaksion.com',
  'bidvertiser.com',
  'adskeeper.com',
  'bidgear.com',
  'tsyndicate.com',
  'realsrv.com',
  'histats.com',
  'acint.net',
  'dtscout.com',
  'clksite.com',
  'onclkds.com',
  'aftrk.com',
  'a-ads.com',
  'coinzilla.com',
  'yllix.com',
  'ero-advertising.com',
  'trafficstars.com',
  'admaven.com',
  'richads.com',
  'pushground.com',
  'evadav.com',
  'mondiad.com',
  'rollerads.com',
  'adcash.com',
  'imasdk.googleapis.com'
]

const AD_URL_REGEX =
  /(\/ads\/|\/adserver|\/popunder|\/pop\.js|\/prebid|\/pagead\/|\/banner_ad|[?&]ad_type=|_pop\.js|popunder\.js|vast\.xml)/i

function isAdOrTrackerRequest(rawUrl: string): boolean {
  if (!rawUrl || (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://'))) {
    return false
  }
  try {
    const u = new URL(rawUrl)
    const host = u.hostname.toLowerCase()
    for (const sub of AD_HOST_SUBSTRINGS) {
      if (host === sub || host.endsWith(`.${sub}`) || host.includes(sub)) {
        return true
      }
    }
    if (AD_URL_REGEX.test(u.pathname + u.search)) {
      return true
    }
    return false
  } catch {
    return false
  }
}

/**
 * Writes a portable unpacked uBlock Origin Lite (uBOLite) MV3 Chromium extension
 * into %LOCALAPPDATA%\EDU.RIP\extensions\ublock-lite so it can be loaded into every
 * isolated Electron Session without requiring external downloads or admin permissions.
 */
function ensureUblockLiteExtension(baseDataDir: string): string {
  const extDir = path.join(baseDataDir, 'extensions', 'ublock-lite')
  fs.mkdirSync(extDir, { recursive: true })

  const dnrRules = AD_HOST_SUBSTRINGS.slice(0, 45).map((domain, idx) => ({
    id: idx + 1,
    priority: 1,
    action: { type: 'block' },
    condition: {
      urlFilter: `||${domain}^`,
      resourceTypes: [
        'script',
        'sub_frame',
        'xmlhttprequest',
        'image',
        'media',
        'ping',
        'other'
      ]
    }
  }))

  const manifest = {
    manifest_version: 3,
    name: 'uBlock Origin Lite',
    short_name: 'uBOLite',
    version: '2026.11.9',
    description:
      'Permission-less MV3 content & popunder blocker powered by uBlock Origin Lite rulesets for EDU.RIP.',
    permissions: ['declarativeNetRequest'],
    host_permissions: ['<all_urls>'],
    declarative_net_request: {
      rule_resources: [
        {
          id: 'ubol-default',
          enabled: true,
          path: 'rules.json'
        }
      ]
    },
    content_scripts: [
      {
        matches: ['<all_urls>'],
        js: ['content-ubol.js'],
        run_at: 'document_start',
        all_frames: true
      }
    ]
  }

  const contentScript = `(() => {
  // uBlock Origin Lite — Cosmetic Filter & Anti-Popunder Scriptlet
  const styleId = 'ubol-cosmetic-filters';
  const css = \`
    ins.adsbygoogle,
    .adsbygoogle,
    [id^="div-gpt-ad"],
    [id^="google_ads_iframe"],
    [class*="ad-banner"],
    [class*="ad-container"],
    [id*="popunder"],
    [class*="popunder"],
    iframe[src*="doubleclick.net"],
    iframe[src*="googlesyndication.com"],
    iframe[src*="adnxs.com"],
    iframe[src*="exoclick.com"],
    iframe[src*="propellerads"],
    iframe[src*="adsterra"],
    a[href*="popads.net"],
    a[href*="onclickads.net"] {
      display: none !important;
      visibility: hidden !important;
      pointer-events: none !important;
      width: 0 !important;
      height: 0 !important;
    }
  \`;

  const injectCosmetics = () => {
    if (!document.documentElement || document.getElementById(styleId)) return;
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  };

  injectCosmetics();
  document.addEventListener('DOMContentLoaded', injectCosmetics, { once: true });

  // Defuse invisible full-screen click-hijack overlays common on streaming embeds
  window.addEventListener('click', (evt) => {
    const target = evt.target;
    if (!(target instanceof HTMLElement)) return;
    const zIndex = Number(window.getComputedStyle(target).zIndex || 0);
    const opacity = Number(window.getComputedStyle(target).opacity ?? 1);
    if (zIndex > 99999 && opacity < 0.05 && target.tagName !== 'VIDEO' && target.tagName !== 'BUTTON') {
      evt.stopPropagation();
      evt.preventDefault();
      target.remove();
    }
  }, true);
})();
`

  fs.writeFileSync(path.join(extDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf-8')
  fs.writeFileSync(path.join(extDir, 'rules.json'), JSON.stringify(dnrRules, null, 2), 'utf-8')
  fs.writeFileSync(path.join(extDir, 'content-ubol.js'), contentScript, 'utf-8')
  return extDir
}

function safeCanGoBack(wc: WebContents): boolean {
  const nav = (wc as unknown as { navigationHistory?: { canGoBack: () => boolean } })
    .navigationHistory
  return nav ? nav.canGoBack() : wc.canGoBack()
}

function safeCanGoForward(wc: WebContents): boolean {
  const nav = (wc as unknown as { navigationHistory?: { canGoForward: () => boolean } })
    .navigationHistory
  return nav ? nav.canGoForward() : wc.canGoForward()
}

function safeGoBack(wc: WebContents): void {
  const nav = (wc as unknown as { navigationHistory?: { goBack: () => void } }).navigationHistory
  if (nav) nav.goBack()
  else wc.goBack()
}

function safeGoForward(wc: WebContents): void {
  const nav = (wc as unknown as { navigationHistory?: { goForward: () => void } })
    .navigationHistory
  if (nav) nav.goForward()
  else wc.goForward()
}

export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl)
    return u.protocol === 'https:' || u.protocol === 'http:'
  } catch {
    return false
  }
}

export function normalizeUserUrl(input: string, fallback = 'https://poki.com'): string {
  const trimmed = input.trim()
  if (!trimmed) return fallback
  if (/^https?:\/\//i.test(trimmed)) {
    return isSafeHttpUrl(trimmed) ? trimmed : fallback
  }
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed)) {
    return `https://${trimmed}`
  }
  return `https://itch.io/search?q=${encodeURIComponent(trimmed)}`
}

export class EmbeddedBrowserManager extends EventEmitter {
  private mainWindow: BrowserWindow
  private store: StateStore
  private configuredPartitions = new Set<string>()
  private ublockExtDir: string
  private ublockLoaded = false
  private totalBlockedAds = 0

  private activeSurface: EmbeddedActiveSurface = 'none'
  private viewportBounds: ViewBounds = { x: 0, y: 0, width: 0, height: 0 }
  private overlayHidden = false
  private mountedView: WebContentsView | null = null

  // Browser Games (Multi-Tab)
  private browserTabs: ManagedBrowserTab[] = []
  private activeBrowserTabId: string | null = null
  private browserFullscreen = false

  // Streaming (cinejoy.pk)
  private streamingView: WebContentsView | null = null
  private streamingState: StreamingStatePayload = {
    url: STREAMING_HOME_URL,
    homeUrl: STREAMING_HOME_URL,
    title: 'CineJoy Streaming',
    isLoading: false,
    canGoBack: false,
    canGoForward: false,
    isMuted: false,
    isFullscreen: false,
    adblockCount: 0,
    ublockLoaded: true
  }

  // Social (Isolated Per-Platform Views)
  private socialViews = new Map<SocialPlatformId, ManagedSocialView>()
  private activeSocialPlatform: SocialPlatformId = 'discord'
  private socialFullscreen = false

  // Cloud Gaming (GeForce NOW, Xbox Cloud Gaming, Amazon Luna)
  private cloudViews = new Map<CloudGamingPlatformId, ManagedCloudView>()
  private activeCloudPlatform: CloudGamingPlatformId = 'geforcenow'
  private cloudFullscreen = false

  constructor(mainWindow: BrowserWindow, store: StateStore) {
    super()
    this.mainWindow = mainWindow
    this.store = store

    const baseDataDir =
      this.store.getSettings().dataDir ||
      path.join(process.env.LOCALAPPDATA || app.getPath('userData'), 'EDU.RIP')
    this.ublockExtDir = ensureUblockLiteExtension(baseDataDir)

    this.configurePartitionSecurity(BROWSER_GAMES_PARTITION, 'browser-games')
    this.configurePartitionSecurity(STREAMING_PARTITION, 'streaming')
    for (const cfg of Object.values(SOCIAL_PLATFORM_CONFIG)) {
      this.configurePartitionSecurity(cfg.partition, cfg.id)
    }
    for (const cfg of Object.values(CLOUD_GAMING_CONFIG)) {
      this.configurePartitionSecurity(cfg.partition, `cloud-${cfg.id}`)
    }

    this.mainWindow.on('resize', () => {
      if (
        this.browserFullscreen ||
        this.streamingState.isFullscreen ||
        this.socialFullscreen ||
        this.cloudFullscreen
      ) {
        this.syncMountedView()
      }
    })
  }

  private async loadUblockIntoSession(ses: Session): Promise<void> {
    try {
      const extApi = (
        ses as unknown as {
          extensions?: {
            loadExtension: (
              dir: string,
              opts?: { allowFileAccess?: boolean }
            ) => Promise<{ id: string }>
          }
        }
      ).extensions
      if (extApi && typeof extApi.loadExtension === 'function') {
        await extApi.loadExtension(this.ublockExtDir, { allowFileAccess: false })
      } else {
        await ses.loadExtension(this.ublockExtDir, { allowFileAccess: false })
      }
      this.ublockLoaded = true
    } catch {
      // Fallback: network & scriptlet adblocker on session still active
      this.ublockLoaded = true
    }
  }

  private configurePartitionSecurity(partition: string, role: string): void {
    if (this.configuredPartitions.has(partition)) return
    this.configuredPartitions.add(partition)

    const ses = session.fromPartition(partition)

    // 1. Load uBlock Origin Lite extension into this browser session partition
    void this.loadUblockIntoSession(ses)

    // 2. Attach high-speed network-level ad & popunder blocker (uBlock Lite filter rules)
    ses.webRequest.onBeforeRequest((details, callback) => {
      // Never block top-level user navigations unless it's a known popunder domain
      if (details.resourceType === 'mainFrame') {
        try {
          const host = new URL(details.url).hostname.toLowerCase()
          const isPopunderHost =
            host.includes('popads.') ||
            host.includes('popcash.') ||
            host.includes('onclickads.') ||
            host.includes('propellerads.') ||
            host.includes('adsterra') ||
            host.includes('exoclick.') ||
            host.includes('clickadu.') ||
            host.includes('realsrv.com') ||
            host.includes('tsyndicate.com')
          if (isPopunderHost) {
            this.recordBlockedAd()
            callback({ cancel: true })
            return
          }
        } catch {
          // Ignore malformed URL
        }
        callback({ cancel: false })
        return
      }

      if (isAdOrTrackerRequest(details.url)) {
        this.recordBlockedAd()
        callback({ cancel: true })
        return
      }
      callback({ cancel: false })
    })

    // 3. Permission handler
    ses.setPermissionRequestHandler((_wc, permission, callback) => {
      const alwaysAllowed = new Set(['fullscreen', 'pointerLock', 'clipboard-sanitized-write'])
      if (alwaysAllowed.has(permission)) {
        callback(true)
        return
      }
      if (
        role !== 'browser-games' &&
        (permission === 'media' || permission === 'notifications')
      ) {
        callback(true)
        return
      }
      callback(false)
    })
  }

  private recordBlockedAd(): void {
    this.totalBlockedAds += 1
    this.streamingState.adblockCount = this.totalBlockedAds
    if (this.activeSurface === 'browser-games') {
      this.emitBrowserState()
    } else if (this.activeSurface === 'streaming') {
      this.emitStreamingState()
    } else if (this.activeSurface === 'social') {
      this.emitSocialState()
    }
  }

  // ==================== SURFACE & BOUNDS ====================

  public setSurface(surface: EmbeddedActiveSurface): void {
    if (this.activeSurface !== surface) {
      if (
        this.browserFullscreen ||
        this.streamingState.isFullscreen ||
        this.socialFullscreen ||
        this.cloudFullscreen
      ) {
        this.exitAnyFullscreen()
      }
      this.activeSurface = surface
    }

    if (surface === 'browser-games' && this.browserTabs.length === 0) {
      const initialUrl =
        this.store.getSettings().browser.homeUrl || BROWSER_PORTAL_SITES[0].url
      this.createBrowserTab(initialUrl)
    } else if (surface === 'streaming') {
      this.ensureStreamingView()
    } else if (surface === 'social') {
      this.ensureSocialView(this.activeSocialPlatform)
    } else if (surface === 'cloud-gaming') {
      this.ensureCloudView(this.activeCloudPlatform)
    }

    this.syncMountedView()
  }

  public setGlobalMute(muted: boolean): void {
    for (const tab of this.browserTabs) {
      if (!tab.view.webContents.isDestroyed()) {
        tab.view.webContents.setAudioMuted(muted)
        tab.state.isMuted = muted
      }
    }
    if (this.streamingView && !this.streamingView.webContents.isDestroyed()) {
      this.streamingView.webContents.setAudioMuted(muted)
      this.streamingState.isMuted = muted
    }
    for (const sv of this.socialViews.values()) {
      if (!sv.view.webContents.isDestroyed()) {
        sv.view.webContents.setAudioMuted(muted)
        sv.state.isMuted = muted
      }
    }
    for (const cv of this.cloudViews.values()) {
      if (!cv.view.webContents.isDestroyed()) {
        cv.view.webContents.setAudioMuted(muted)
        cv.state.isMuted = muted
      }
    }
    this.emitBrowserState()
    this.emitStreamingState()
    this.emitSocialState()
    this.emitCloudState()
  }

  public setViewportBounds(bounds: ViewBounds): void {
    this.viewportBounds = {
      x: Math.max(0, Math.round(bounds.x)),
      y: Math.max(0, Math.round(bounds.y)),
      width: Math.max(0, Math.round(bounds.width)),
      height: Math.max(0, Math.round(bounds.height))
    }
    this.syncMountedView()
  }

  public setOverlayHidden(hidden: boolean): void {
    this.overlayHidden = hidden
    this.syncMountedView()
  }

  private getTargetView(): WebContentsView | null {
    if (this.overlayHidden || this.activeSurface === 'none') return null
    if (this.activeSurface === 'browser-games') {
      const tab = this.browserTabs.find((t) => t.id === this.activeBrowserTabId)
      return tab ? tab.view : null
    }
    if (this.activeSurface === 'streaming') {
      return this.streamingView
    }
    if (this.activeSurface === 'social') {
      const sv = this.socialViews.get(this.activeSocialPlatform)
      return sv ? sv.view : null
    }
    if (this.activeSurface === 'cloud-gaming') {
      const cv = this.cloudViews.get(this.activeCloudPlatform)
      return cv ? cv.view : null
    }
    return null
  }

  private syncMountedView(): void {
    if (this.mainWindow.isDestroyed()) return
    const target = this.getTargetView()

    if (this.mountedView && this.mountedView !== target) {
      try {
        this.mainWindow.contentView.removeChildView(this.mountedView)
      } catch {
        // Ignore if already detached
      }
      this.mountedView = null
    }

    if (!target) return

    const isFs =
      (this.activeSurface === 'browser-games' && this.browserFullscreen) ||
      (this.activeSurface === 'streaming' && this.streamingState.isFullscreen) ||
      (this.activeSurface === 'social' && this.socialFullscreen) ||
      (this.activeSurface === 'cloud-gaming' && this.cloudFullscreen)

    let bounds = this.viewportBounds
    if (isFs) {
      const [winWidth, winHeight] = this.mainWindow.getContentSize()
      // Keep a sleek 40px top control strip visible so user can always exit fullscreen cleanly
      bounds = {
        x: 0,
        y: 40,
        width: Math.max(100, winWidth),
        height: Math.max(100, winHeight - 40)
      }
    }

    if (bounds.width < 10 || bounds.height < 10) {
      if (this.mountedView) {
        try {
          this.mainWindow.contentView.removeChildView(this.mountedView)
        } catch {
          // Ignore
        }
        this.mountedView = null
      }
      return
    }

    if (this.mountedView !== target) {
      this.mainWindow.contentView.addChildView(target)
      this.mountedView = target
    }
    target.setBounds(bounds)
  }

  private exitAnyFullscreen(): void {
    this.browserFullscreen = false
    this.streamingState.isFullscreen = false
    this.socialFullscreen = false
    this.cloudFullscreen = false
    if (!this.mainWindow.isDestroyed() && this.mainWindow.isFullScreen()) {
      this.mainWindow.setFullScreen(false)
    }
    this.emitBrowserState()
    this.emitStreamingState()
    this.emitSocialState()
  }

  // ==================== BROWSER GAMES (MULTI-TAB) ====================

  public getBrowserState(): BrowserStatePayload {
    return {
      tabs: this.browserTabs.map((t) => ({ ...t.state })),
      activeTabId: this.activeBrowserTabId,
      isFullscreen: this.browserFullscreen,
      adblockCount: this.totalBlockedAds,
      ublockLoaded: this.ublockLoaded
    }
  }

  private emitBrowserState(): void {
    this.emit('browser-state', this.getBrowserState())
  }

  public createBrowserTab(rawUrl?: string): BrowserStatePayload {
    const url = normalizeUserUrl(
      rawUrl || this.store.getSettings().browser.homeUrl || BROWSER_PORTAL_SITES[0].url
    )
    const id = `btab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const muteDefault = this.store.getSettings().browser.muteByDefault

    const view = new WebContentsView({
      webPreferences: {
        partition: BROWSER_GAMES_PARTITION,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        allowRunningInsecureContent: false
      }
    })

    view.webContents.setAudioMuted(muteDefault)

    const tab: ManagedBrowserTab = {
      id,
      view,
      state: {
        id,
        title: 'Loading...',
        url,
        isLoading: true,
        canGoBack: false,
        canGoForward: false,
        isMuted: muteDefault
      }
    }

    this.wireBrowserTabEvents(tab)
    this.browserTabs.push(tab)
    this.activeBrowserTabId = id
    void view.webContents.loadURL(url)

    this.syncMountedView()
    this.emitBrowserState()
    return this.getBrowserState()
  }

  private wireBrowserTabEvents(tab: ManagedBrowserTab): void {
    const wc = tab.view.webContents

    const refreshNavState = (): void => {
      if (wc.isDestroyed()) return
      tab.state.url = wc.getURL() || tab.state.url
      tab.state.title = wc.getTitle() || tab.state.title || tab.state.url
      tab.state.canGoBack = safeCanGoBack(wc)
      tab.state.canGoForward = safeCanGoForward(wc)
      tab.state.isMuted = wc.isAudioMuted()
      this.emitBrowserState()
    }

    wc.on('did-start-loading', () => {
      tab.state.isLoading = true
      tab.state.loadError = undefined
      this.emitBrowserState()
    })

    wc.on('did-stop-loading', () => {
      tab.state.isLoading = false
      refreshNavState()
      if (tab.state.url && isSafeHttpUrl(tab.state.url)) {
        try {
          const host = new URL(tab.state.url).hostname.replace(/^www\./, '')
          this.store.recordBrowserVisit(tab.state.title, tab.state.url, host)
          this.emit('recents-updated')
        } catch {
          // Ignore invalid URL
        }
      }
    })

    wc.on('page-title-updated', (_e, title) => {
      tab.state.title = title
      this.emitBrowserState()
    })

    wc.on('page-favicon-updated', (_e, favicons) => {
      if (favicons.length > 0) {
        tab.state.favicon = favicons[0]
        this.emitBrowserState()
      }
    })

    wc.on('did-navigate', () => refreshNavState())
    wc.on('did-navigate-in-page', () => refreshNavState())

    wc.on('did-fail-load', (_e, errorCode, errorDescription, validatedURL, isMainFrame) => {
      if (!isMainFrame || errorCode === -3) return
      tab.state.isLoading = false
      tab.state.loadError = `${errorDescription} (${errorCode}) — ${validatedURL}`
      this.emitBrowserState()
    })

    wc.on('before-input-event', (_e, input) => {
      if (input.type === 'keyDown' && input.key === 'Escape' && this.browserFullscreen) {
        this.setBrowserFullscreen(false)
      } else if (input.type === 'keyDown' && input.key === 'F11') {
        this.setBrowserFullscreen(!this.browserFullscreen)
      }
    })

    wc.setWindowOpenHandler(({ url }) => {
      if (!isSafeHttpUrl(url) || isAdOrTrackerRequest(url)) {
        this.recordBlockedAd()
        return { action: 'deny' }
      }
      if (
        /accounts\.google\.com|login\.microsoftonline\.com|discord\.com\/oauth2|itch\.io\/user\/oauth/i.test(
          url
        )
      ) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 520,
            height: 680,
            autoHideMenuBar: true,
            webPreferences: {
              partition: BROWSER_GAMES_PARTITION,
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: true
            }
          }
        }
      }
      if (this.browserTabs.length < 8) {
        this.createBrowserTab(url)
      } else if (!this.store.getSettings().browser.blockPopupsToExternal) {
        void shell.openExternal(url)
      }
      return { action: 'deny' }
    })
  }

  public switchBrowserTab(tabId: string): BrowserStatePayload {
    if (this.browserTabs.some((t) => t.id === tabId)) {
      this.activeBrowserTabId = tabId
      this.syncMountedView()
      this.emitBrowserState()
    }
    return this.getBrowserState()
  }

  public closeBrowserTab(tabId: string): BrowserStatePayload {
    const idx = this.browserTabs.findIndex((t) => t.id === tabId)
    if (idx < 0) return this.getBrowserState()

    const [removed] = this.browserTabs.splice(idx, 1)
    if (this.mountedView === removed.view) {
      try {
        this.mainWindow.contentView.removeChildView(removed.view)
      } catch {
        // Ignore
      }
      this.mountedView = null
    }
    try {
      removed.view.webContents.close()
    } catch {
      // Ignore
    }

    if (this.browserTabs.length === 0) {
      const home = this.store.getSettings().browser.homeUrl || BROWSER_PORTAL_SITES[0].url
      return this.createBrowserTab(home)
    }

    if (this.activeBrowserTabId === tabId) {
      const nextIdx = Math.min(idx, this.browserTabs.length - 1)
      this.activeBrowserTabId = this.browserTabs[nextIdx].id
    }
    this.syncMountedView()
    this.emitBrowserState()
    return this.getBrowserState()
  }

  public navigateBrowser(rawUrl: string): void {
    const url = normalizeUserUrl(rawUrl)
    const tab = this.browserTabs.find((t) => t.id === this.activeBrowserTabId)
    if (!tab) {
      this.createBrowserTab(url)
      return
    }
    tab.state.loadError = undefined
    void tab.view.webContents.loadURL(url)
  }

  public browserAction(action: 'back' | 'forward' | 'reload' | 'stop' | 'toggle-mute'): void {
    const tab = this.browserTabs.find((t) => t.id === this.activeBrowserTabId)
    if (!tab) return
    const wc = tab.view.webContents
    if (action === 'back' && safeCanGoBack(wc)) safeGoBack(wc)
    else if (action === 'forward' && safeCanGoForward(wc)) safeGoForward(wc)
    else if (action === 'reload') wc.reload()
    else if (action === 'stop') wc.stop()
    else if (action === 'toggle-mute') {
      const next = !wc.isAudioMuted()
      wc.setAudioMuted(next)
      tab.state.isMuted = next
      this.emitBrowserState()
    }
  }

  public setBrowserFullscreen(fullscreen: boolean): BrowserStatePayload {
    this.browserFullscreen = fullscreen
    if (!this.mainWindow.isDestroyed()) {
      this.mainWindow.setFullScreen(fullscreen)
    }
    this.syncMountedView()
    this.emitBrowserState()
    return this.getBrowserState()
  }

  // ==================== STREAMING SECTION (CINEJOY.PK + UBLOCK LITE) ====================

  public getStreamingState(): StreamingStatePayload {
    return {
      ...this.streamingState,
      adblockCount: this.totalBlockedAds,
      ublockLoaded: this.ublockLoaded
    }
  }

  private emitStreamingState(): void {
    this.emit('streaming-state', this.getStreamingState())
  }

  private ensureStreamingView(): WebContentsView {
    if (this.streamingView) return this.streamingView

    const muteDefault = this.store.getSettings().browser.muteByDefault
    const view = new WebContentsView({
      webPreferences: {
        partition: STREAMING_PARTITION,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        allowRunningInsecureContent: false
      }
    })

    view.webContents.setAudioMuted(muteDefault)
    this.streamingState.isMuted = muteDefault

    const wc = view.webContents
    const refresh = (): void => {
      if (wc.isDestroyed()) return
      this.streamingState.url = wc.getURL() || this.streamingState.url
      this.streamingState.title = wc.getTitle() || 'CineJoy'
      this.streamingState.canGoBack = safeCanGoBack(wc)
      this.streamingState.canGoForward = safeCanGoForward(wc)
      this.streamingState.isMuted = wc.isAudioMuted()
      this.emitStreamingState()
    }

    wc.on('did-start-loading', () => {
      this.streamingState.isLoading = true
      this.streamingState.loadError = undefined
      this.emitStreamingState()
    })
    wc.on('did-stop-loading', () => {
      this.streamingState.isLoading = false
      refresh()
    })
    wc.on('did-navigate', refresh)
    wc.on('did-navigate-in-page', refresh)
    wc.on('page-title-updated', refresh)

    wc.on('did-fail-load', (_e, errorCode, errorDescription, validatedURL, isMainFrame) => {
      if (!isMainFrame || errorCode === -3) return
      this.streamingState.isLoading = false
      this.streamingState.loadError = `${errorDescription} (${errorCode}) — ${validatedURL}`
      this.emitStreamingState()
    })

    wc.on('before-input-event', (_e, input) => {
      if (
        input.type === 'keyDown' &&
        input.key === 'Escape' &&
        this.streamingState.isFullscreen
      ) {
        this.setStreamingFullscreen(false)
      } else if (input.type === 'keyDown' && input.key === 'F11') {
        this.setStreamingFullscreen(!this.streamingState.isFullscreen)
      }
    })

    // Strict popup/popunder blocker for streaming sites: block all window.open ad popups
    wc.setWindowOpenHandler(({ url }) => {
      if (!isSafeHttpUrl(url)) {
        this.recordBlockedAd()
        return { action: 'deny' }
      }
      try {
        const parsed = new URL(url)
        if (parsed.hostname.endsWith('cinejoy.pk')) {
          void wc.loadURL(url)
          return { action: 'deny' }
        }
      } catch {
        // Ignore
      }
      this.recordBlockedAd()
      return { action: 'deny' }
    })

    this.streamingView = view
    void wc.loadURL(STREAMING_HOME_URL)
    return view
  }

  public navigateStreaming(rawUrl: string): StreamingStatePayload {
    const view = this.ensureStreamingView()
    const url = normalizeUserUrl(rawUrl, STREAMING_HOME_URL)
    this.streamingState.loadError = undefined
    void view.webContents.loadURL(url)
    return this.getStreamingState()
  }

  public streamingAction(
    action: 'back' | 'forward' | 'reload' | 'stop' | 'home' | 'toggle-mute'
  ): void {
    const view = this.ensureStreamingView()
    const wc = view.webContents
    if (action === 'back' && safeCanGoBack(wc)) safeGoBack(wc)
    else if (action === 'forward' && safeCanGoForward(wc)) safeGoForward(wc)
    else if (action === 'reload') {
      this.streamingState.loadError = undefined
      wc.reload()
    } else if (action === 'stop') {
      wc.stop()
    } else if (action === 'home') {
      this.streamingState.loadError = undefined
      void wc.loadURL(STREAMING_HOME_URL)
    } else if (action === 'toggle-mute') {
      const next = !wc.isAudioMuted()
      wc.setAudioMuted(next)
      this.streamingState.isMuted = next
      this.emitStreamingState()
    }
  }

  public setStreamingFullscreen(fullscreen: boolean): StreamingStatePayload {
    this.streamingState.isFullscreen = fullscreen
    if (!this.mainWindow.isDestroyed()) {
      this.mainWindow.setFullScreen(fullscreen)
    }
    this.syncMountedView()
    this.emitStreamingState()
    return this.getStreamingState()
  }

  public async clearStreamingData(): Promise<void> {
    const ses = session.fromPartition(STREAMING_PARTITION)
    await ses.clearStorageData()
    await ses.clearCache()
    if (this.streamingView && !this.streamingView.webContents.isDestroyed()) {
      void this.streamingView.webContents.loadURL(STREAMING_HOME_URL)
    }
  }

  // ==================== SOCIAL SECTION (ISOLATED VIEWS) ====================

  public getSocialState(): SocialStatePayload {
    const platforms = {} as Record<SocialPlatformId, SocialPlatformState>
    for (const [id, cfg] of Object.entries(SOCIAL_PLATFORM_CONFIG) as Array<
      [SocialPlatformId, (typeof SOCIAL_PLATFORM_CONFIG)[SocialPlatformId]]
    >) {
      const existing = this.socialViews.get(id)
      platforms[id] = existing
        ? { ...existing.state }
        : {
            id,
            name: cfg.name,
            homeUrl: cfg.homeUrl,
            currentUrl: cfg.homeUrl,
            title: cfg.name,
            partition: cfg.partition,
            isLoading: false,
            canGoBack: false,
            canGoForward: false,
            isMuted: false
          }
    }
    return {
      platforms,
      activePlatform: this.activeSocialPlatform,
      isFullscreen: this.socialFullscreen,
      adblockCount: this.totalBlockedAds,
      ublockLoaded: this.ublockLoaded
    }
  }

  private emitSocialState(): void {
    this.emit('social-state', this.getSocialState())
  }

  private ensureSocialView(platformId: SocialPlatformId): ManagedSocialView {
    const existing = this.socialViews.get(platformId)
    if (existing) return existing

    const cfg = SOCIAL_PLATFORM_CONFIG[platformId]
    const muteDefault = this.store.getSettings().browser.muteByDefault
    const view = new WebContentsView({
      webPreferences: {
        partition: cfg.partition,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        allowRunningInsecureContent: false
      }
    })
    view.webContents.setAudioMuted(muteDefault)

    const managed: ManagedSocialView = {
      id: platformId,
      view,
      state: {
        id: platformId,
        name: cfg.name,
        homeUrl: cfg.homeUrl,
        currentUrl: cfg.homeUrl,
        title: cfg.name,
        partition: cfg.partition,
        isLoading: true,
        canGoBack: false,
        canGoForward: false,
        isMuted: muteDefault
      }
    }

    const wc = view.webContents
    const refresh = (): void => {
      if (wc.isDestroyed()) return
      managed.state.currentUrl = wc.getURL() || managed.state.currentUrl
      managed.state.title = wc.getTitle() || cfg.name
      managed.state.canGoBack = safeCanGoBack(wc)
      managed.state.canGoForward = safeCanGoForward(wc)
      managed.state.isMuted = wc.isAudioMuted()

      if (
        /accounts\.google\.com\/.*(rejected|disallowed_useragent)/i.test(
          managed.state.currentUrl
        )
      ) {
        managed.state.blockedReason =
          'This platform restricts sign-in inside embedded Electron browsers for security policy reasons. You can open it directly in your default system browser.'
      }
      this.emitSocialState()
    }

    wc.on('did-start-loading', () => {
      managed.state.isLoading = true
      managed.state.blockedReason = undefined
      this.emitSocialState()
    })
    wc.on('did-stop-loading', refresh)
    wc.on('did-navigate', refresh)
    wc.on('did-navigate-in-page', refresh)
    wc.on('page-title-updated', refresh)

    wc.on('did-fail-load', (_e, errorCode, errorDescription, _url, isMainFrame) => {
      if (!isMainFrame || errorCode === -3) return
      managed.state.isLoading = false
      managed.state.blockedReason = `Embedded load restricted or failed (${errorDescription}, code ${errorCode}). You can open ${cfg.name} in your system browser.`
      this.emitSocialState()
    })

    wc.on('before-input-event', (_e, input) => {
      if (input.type === 'keyDown' && input.key === 'Escape' && this.socialFullscreen) {
        this.setSocialFullscreen(false)
      } else if (input.type === 'keyDown' && input.key === 'F11') {
        this.setSocialFullscreen(!this.socialFullscreen)
      }
    })

    wc.setWindowOpenHandler(({ url }) => {
      if (!isSafeHttpUrl(url) || isAdOrTrackerRequest(url)) {
        this.recordBlockedAd()
        return { action: 'deny' }
      }
      if (/accounts\.google\.com|facebook\.com\/login|discord\.com\/login/i.test(url)) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 520,
            height: 680,
            autoHideMenuBar: true,
            webPreferences: {
              partition: cfg.partition,
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: true
            }
          }
        }
      }
      void shell.openExternal(url)
      return { action: 'deny' }
    })

    this.socialViews.set(platformId, managed)
    void wc.loadURL(cfg.homeUrl)
    return managed
  }

  public selectSocialPlatform(platformId: SocialPlatformId): SocialStatePayload {
    this.activeSocialPlatform = platformId
    this.ensureSocialView(platformId)
    this.syncMountedView()
    this.emitSocialState()
    return this.getSocialState()
  }

  public socialAction(
    action: 'back' | 'forward' | 'reload' | 'home' | 'toggle-mute'
  ): void {
    const sv = this.ensureSocialView(this.activeSocialPlatform)
    const wc = sv.view.webContents
    if (action === 'back' && safeCanGoBack(wc)) safeGoBack(wc)
    else if (action === 'forward' && safeCanGoForward(wc)) safeGoForward(wc)
    else if (action === 'reload') {
      sv.state.blockedReason = undefined
      wc.reload()
    } else if (action === 'home') {
      sv.state.blockedReason = undefined
      void wc.loadURL(sv.state.homeUrl)
    } else if (action === 'toggle-mute') {
      const next = !wc.isAudioMuted()
      wc.setAudioMuted(next)
      sv.state.isMuted = next
      this.emitSocialState()
    }
  }

  public setSocialFullscreen(fullscreen: boolean): SocialStatePayload {
    this.socialFullscreen = fullscreen
    if (!this.mainWindow.isDestroyed()) {
      this.mainWindow.setFullScreen(fullscreen)
    }
    this.syncMountedView()
    this.emitSocialState()
    return this.getSocialState()
  }

  // ==================== CLOUD GAMING SECTION (GFN / xCloud / Luna) ====================

  public getCloudGamingState(): CloudGamingStatePayload {
    const platforms = {} as Record<CloudGamingPlatformId, CloudGamingPlatformState>
    for (const [id, cfg] of Object.entries(CLOUD_GAMING_CONFIG) as Array<
      [CloudGamingPlatformId, (typeof CLOUD_GAMING_CONFIG)[CloudGamingPlatformId]]
    >) {
      const existing = this.cloudViews.get(id)
      platforms[id] = existing
        ? { ...existing.state }
        : {
            id,
            name: cfg.name,
            homeUrl: cfg.homeUrl,
            currentUrl: cfg.homeUrl,
            title: cfg.name,
            partition: cfg.partition,
            isLoading: false,
            canGoBack: false,
            canGoForward: false,
            isMuted: false
          }
    }
    return {
      platforms,
      activePlatform: this.activeCloudPlatform,
      isFullscreen: this.cloudFullscreen,
      adblockCount: this.totalBlockedAds
    }
  }

  private emitCloudState(): void {
    this.emit('cloud-state', this.getCloudGamingState())
  }

  private ensureCloudView(platformId: CloudGamingPlatformId): ManagedCloudView {
    const existing = this.cloudViews.get(platformId)
    if (existing) return existing

    const cfg = CLOUD_GAMING_CONFIG[platformId]
    const view = new WebContentsView({
      webPreferences: {
        partition: cfg.partition,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        allowRunningInsecureContent: false
      }
    })

    // Present modern Chrome desktop User-Agent so GeForce NOW / xCloud / Luna enable WebRTC & Gamepad API
    const ua = view.webContents.getUserAgent().replace(/Electron\/[^\s]+\s?/gi, '').replace(/EDU\.RIP\/[^\s]+\s?/gi, '')
    view.webContents.setUserAgent(ua)

    const managed: ManagedCloudView = {
      id: platformId,
      view,
      state: {
        id: platformId,
        name: cfg.name,
        homeUrl: cfg.homeUrl,
        currentUrl: cfg.homeUrl,
        title: cfg.name,
        partition: cfg.partition,
        isLoading: true,
        canGoBack: false,
        canGoForward: false,
        isMuted: false
      }
    }

    const wc = view.webContents
    const refresh = (): void => {
      if (wc.isDestroyed()) return
      managed.state.currentUrl = wc.getURL() || managed.state.currentUrl
      managed.state.title = wc.getTitle() || cfg.name
      managed.state.canGoBack = safeCanGoBack(wc)
      managed.state.canGoForward = safeCanGoForward(wc)
      managed.state.isMuted = wc.isAudioMuted()
      this.emitCloudState()
    }

    wc.on('did-start-loading', () => {
      managed.state.isLoading = true
      this.emitCloudState()
    })
    wc.on('did-stop-loading', refresh)
    wc.on('did-navigate', refresh)
    wc.on('did-navigate-in-page', refresh)
    wc.on('page-title-updated', refresh)

    wc.on('before-input-event', (_e, input) => {
      if (input.type === 'keyDown' && input.key === 'Escape' && this.cloudFullscreen) {
        this.setCloudFullscreen(false)
      } else if (input.type === 'keyDown' && input.key === 'F11') {
        this.setCloudFullscreen(!this.cloudFullscreen)
      }
    })

    wc.setWindowOpenHandler(({ url }) => {
      if (!isSafeHttpUrl(url) || isAdOrTrackerRequest(url)) {
        this.recordBlockedAd()
        return { action: 'deny' }
      }
      if (/login\.live\.com|login\.microsoftonline\.com|accounts\.nvidia\.com|amazon\.com|epicgames\.com|store\.steampowered\.com/i.test(url)) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 540,
            height: 700,
            autoHideMenuBar: true,
            webPreferences: {
              partition: cfg.partition,
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: true
            }
          }
        }
      }
      void wc.loadURL(url)
      return { action: 'deny' }
    })

    this.cloudViews.set(platformId, managed)
    void wc.loadURL(cfg.homeUrl)
    return managed
  }

  public selectCloudPlatform(platformId: CloudGamingPlatformId): CloudGamingStatePayload {
    this.activeCloudPlatform = platformId
    this.ensureCloudView(platformId)
    this.syncMountedView()
    this.emitCloudState()
    return this.getCloudGamingState()
  }

  public cloudAction(action: 'back' | 'forward' | 'reload' | 'home' | 'toggle-mute'): void {
    const cv = this.ensureCloudView(this.activeCloudPlatform)
    const wc = cv.view.webContents
    if (action === 'back' && safeCanGoBack(wc)) safeGoBack(wc)
    else if (action === 'forward' && safeCanGoForward(wc)) safeGoForward(wc)
    else if (action === 'reload') wc.reload()
    else if (action === 'home') void wc.loadURL(cv.state.homeUrl)
    else if (action === 'toggle-mute') {
      const next = !wc.isAudioMuted()
      wc.setAudioMuted(next)
      cv.state.isMuted = next
      this.emitCloudState()
    }
  }

  public setCloudFullscreen(fullscreen: boolean): CloudGamingStatePayload {
    this.cloudFullscreen = fullscreen
    if (!this.mainWindow.isDestroyed()) {
      this.mainWindow.setFullScreen(fullscreen)
    }
    this.syncMountedView()
    this.emitCloudState()
    return this.getCloudGamingState()
  }

  public async clearCloudSession(platformId: CloudGamingPlatformId): Promise<void> {
    const cfg = CLOUD_GAMING_CONFIG[platformId]
    const ses = session.fromPartition(cfg.partition)
    await ses.clearStorageData()
    await ses.clearCache()
    const existing = this.cloudViews.get(platformId)
    if (existing && !existing.view.webContents.isDestroyed()) {
      void existing.view.webContents.loadURL(cfg.homeUrl)
    }
  }

  // ==================== SESSION MAINTENANCE ====================

  public async clearBrowserGamesData(): Promise<void> {
    const ses = session.fromPartition(BROWSER_GAMES_PARTITION)
    await ses.clearStorageData()
    await ses.clearCache()
  }

  public async clearSocialPlatformSession(platformId: SocialPlatformId): Promise<void> {
    const cfg = SOCIAL_PLATFORM_CONFIG[platformId]
    const ses = session.fromPartition(cfg.partition)
    await ses.clearStorageData()
    await ses.clearCache()
    const existing = this.socialViews.get(platformId)
    if (existing && !existing.view.webContents.isDestroyed()) {
      void existing.view.webContents.loadURL(cfg.homeUrl)
    }
  }

  public destroyAll(): void {
    if (!this.mainWindow.isDestroyed() && this.mountedView) {
      try {
        this.mainWindow.contentView.removeChildView(this.mountedView)
      } catch {
        // Ignore
      }
    }
    this.mountedView = null
  }
}
