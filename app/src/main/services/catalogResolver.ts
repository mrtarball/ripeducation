import type {
  AppManifestDefinition,
  EmulatorManifestDefinition,
  GameManifestDefinition
} from '@shared/catalog'

export interface ResolvedReleaseInfo {
  version: string
  downloadUrl: string
  fileName: string
  expectedSha256?: string
}

const USER_AGENT = 'EDU.RIP-Desktop-Hub/1.0 (Windows NT 10.0; Win64; x64)'
const CACHE_TTL_MS = 15 * 60 * 1000

export class CatalogResolver {
  private cache = new Map<string, { data: ResolvedReleaseInfo; expiresAt: number }>()

  public clearCache(): void {
    this.cache.clear()
  }

  public async resolveGame(
    manifest: GameManifestDefinition,
    forceRefresh = false
  ): Promise<ResolvedReleaseInfo | null> {
    const key = `game:${manifest.id}`
    if (!forceRefresh) {
      const cached = this.cache.get(key)
      if (cached && cached.expiresAt > Date.now()) return cached.data
    }

    try {
      let info: ResolvedReleaseInfo | null = null
      if (manifest.resolverType === 'roblox-cdn') {
        info = await this.resolveRoblox()
      } else if (manifest.resolverType === 'github-release' && manifest.githubRepo && manifest.assetPattern) {
        info = await this.resolveGitHubRelease(manifest.githubRepo, manifest.assetPattern)
      } else if (manifest.resolverType === 'openttd-cdn') {
        info = await this.resolveOpenTtd()
      }

      if (info) {
        this.cache.set(key, { data: info, expiresAt: Date.now() + CACHE_TTL_MS })
      }
      return info
    } catch {
      return null
    }
  }

  public async resolveApp(
    manifest: AppManifestDefinition,
    forceRefresh = false
  ): Promise<ResolvedReleaseInfo | null> {
    const key = `app:${manifest.id}`
    if (!forceRefresh) {
      const cached = this.cache.get(key)
      if (cached && cached.expiresAt > Date.now()) return cached.data
    }

    try {
      let info: ResolvedReleaseInfo | null = null
      if (manifest.resolverType === 'epic-official') {
        info = await this.resolveEpicGames()
      } else if (manifest.resolverType === 'discord-official') {
        info = await this.resolveDiscord()
      } else if (manifest.resolverType === 'steam-official') {
        info = await this.resolveSteam()
      } else if (manifest.resolverType === 'vlc-official') {
        info = await this.resolveVlc()
      } else if (
        manifest.resolverType === 'github-release' &&
        manifest.githubRepo &&
        manifest.assetPattern
      ) {
        info = await this.resolveGitHubRelease(manifest.githubRepo, manifest.assetPattern)
      }

      if (info) {
        this.cache.set(key, { data: info, expiresAt: Date.now() + CACHE_TTL_MS })
      }
      return info
    } catch {
      return null
    }
  }

  public async resolveEmulator(
    manifest: EmulatorManifestDefinition,
    forceRefresh = false
  ): Promise<ResolvedReleaseInfo | null> {
    const key = `emulator:${manifest.id}`
    if (!forceRefresh) {
      const cached = this.cache.get(key)
      if (cached && cached.expiresAt > Date.now()) return cached.data
    }

    try {
      const info =
        manifest.releaseSource === 'forgejo' && manifest.forgejoBaseUrl
          ? await this.resolveForgejoRelease(
              manifest.forgejoBaseUrl,
              manifest.githubRepo,
              manifest.assetPattern
            )
          : await this.resolveGitHubRelease(manifest.githubRepo, manifest.assetPattern)
      if (info) {
        this.cache.set(key, { data: info, expiresAt: Date.now() + CACHE_TTL_MS })
      }
      return info
    } catch {
      return null
    }
  }

  private async resolveForgejoRelease(
    baseUrl: string,
    repo: string,
    assetPattern: string
  ): Promise<ResolvedReleaseInfo | null> {
    const cleanBase = baseUrl.replace(/\/+$/, '')
    const res = await fetch(`${cleanBase}/api/v1/repos/${repo}/releases?limit=8`, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json'
      }
    })
    if (!res.ok) return null
    const releases = (await res.json()) as Array<{
      tag_name?: string
      draft?: boolean
      prerelease?: boolean
      assets?: Array<{
        name: string
        browser_download_url: string
      }>
    }>
    const regex = new RegExp(assetPattern, 'i')
    const fallbackRegex = /Windows-.*amd64.*\.zip$/i

    // Prefer stable non-draft release matching primary pattern, then any Windows amd64 zip
    const ordered = [
      ...releases.filter((r) => !r.draft && !r.prerelease),
      ...releases.filter((r) => !r.draft && r.prerelease)
    ]

    for (const rel of ordered) {
      const asset =
        (rel.assets || []).find((a) => regex.test(a.name)) ||
        (rel.assets || []).find((a) => fallbackRegex.test(a.name))
      if (asset) {
        return {
          version: (rel.tag_name || 'latest').replace(/^v/i, ''),
          downloadUrl: asset.browser_download_url,
          fileName: asset.name
        }
      }
    }
    return null
  }

  public async resolveAdoptiumJava(majorVersion: number): Promise<ResolvedReleaseInfo> {
    const url = `https://api.adoptium.net/v3/assets/latest/${majorVersion}/hotspot?architecture=x64&image_type=jre&os=windows&vendor=eclipse`
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } })
    if (!res.ok) {
      throw new Error(`Adoptium API returned HTTP ${res.status} for Java ${majorVersion}`)
    }
    const items = (await res.json()) as Array<{
      release_name?: string
      binary?: {
        package?: {
          name?: string
          link?: string
          checksum?: string
        }
      }
    }>
    const first = items[0]
    const pkg = first?.binary?.package
    if (!pkg?.link || !pkg?.name) {
      throw new Error(`No Windows x64 portable JRE found for Java ${majorVersion}`)
    }
    return {
      version: first.release_name || `${majorVersion}`,
      downloadUrl: pkg.link,
      fileName: pkg.name,
      expectedSha256: pkg.checksum?.toLowerCase()
    }
  }

  private async resolveGitHubRelease(
    repo: string,
    assetPattern: string
  ): Promise<ResolvedReleaseInfo | null> {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/vnd.github+json'
      }
    })
    if (!res.ok) return null
    const json = (await res.json()) as {
      tag_name?: string
      assets?: Array<{
        name: string
        browser_download_url: string
        digest?: string
      }>
    }
    const regex = new RegExp(assetPattern, 'i')
    const asset = (json.assets || []).find((a) => regex.test(a.name))
    if (!asset) return null

    const cleanVer = (json.tag_name || 'latest').replace(/^v/i, '')
    let expectedSha256: string | undefined
    if (typeof asset.digest === 'string' && asset.digest.startsWith('sha256:')) {
      expectedSha256 = asset.digest.slice('sha256:'.length).toLowerCase()
    }
    return {
      version: cleanVer,
      downloadUrl: asset.browser_download_url,
      fileName: asset.name,
      expectedSha256
    }
  }

  private async resolveOpenTtd(): Promise<ResolvedReleaseInfo | null> {
    const res = await fetch('https://cdn.openttd.org/openttd-releases/latest.yaml', {
      headers: { 'User-Agent': USER_AGENT }
    })
    if (!res.ok) return null
    const yamlText = await res.text()
    // Parse version under stable entry
    const match = yamlText.match(/-\s*version:\s*([^\r\n]+)\s*\r?\n\s*name:\s*stable/i)
    const version = match?.[1]?.trim()
    if (!version) return null

    const fileName = `openttd-${version}-windows-win64.zip`
    const downloadUrl = `https://cdn.openttd.org/openttd-releases/${version}/${fileName}`
    let expectedSha256: string | undefined

    try {
      const shaRes = await fetch(`${downloadUrl}.sha256sum`, {
        headers: { 'User-Agent': USER_AGENT }
      })
      if (shaRes.ok) {
        const text = (await shaRes.text()).trim()
        const hashMatch = text.match(/^([a-fA-F0-9]{64})/)
        if (hashMatch) expectedSha256 = hashMatch[1].toLowerCase()
      }
    } catch {
      // Optional checksum fetch failure shouldn't break resolution
    }

    return {
      version,
      downloadUrl,
      fileName,
      expectedSha256
    }
  }

  private async resolveVlc(): Promise<ResolvedReleaseInfo | null> {
    const baseUrl = 'https://get.videolan.org/vlc/last/win64/'
    const res = await fetch(baseUrl, { headers: { 'User-Agent': USER_AGENT } })
    if (!res.ok) return null
    const html = await res.text()
    const match = html.match(/vlc-([0-9.]+)-win64\.zip/i)
    if (!match) return null

    const fileName = match[0]
    const version = match[1]
    const downloadUrl = `${baseUrl}${fileName}`
    let expectedSha256: string | undefined

    try {
      const shaRes = await fetch(`${downloadUrl}.sha256`, {
        headers: { 'User-Agent': USER_AGENT }
      })
      if (shaRes.ok) {
        const text = (await shaRes.text()).trim()
        const hashMatch = text.match(/^([a-fA-F0-9]{64})/)
        if (hashMatch) expectedSha256 = hashMatch[1].toLowerCase()
      }
    } catch {
      // Continue if sha256 mirror file is temporarily unreachable
    }

    return {
      version,
      downloadUrl,
      fileName,
      expectedSha256
    }
  }

  private async resolveDiscord(): Promise<ResolvedReleaseInfo | null> {
    const endpoint =
      'https://discord.com/api/downloads/distributions/app/installers/latest?channel=stable&platform=win&arch=x64'
    const res = await fetch(endpoint, {
      method: 'HEAD',
      redirect: 'manual',
      headers: { 'User-Agent': USER_AGENT }
    })
    const location = res.headers.get('location') || endpoint
    const verMatch = location.match(/\/([0-9]+\.[0-9]+\.[0-9]+)\/DiscordSetup\.exe/i)
    const version = verMatch ? verMatch[1] : 'latest'
    return {
      version,
      downloadUrl: location,
      fileName: `DiscordSetup-${version}.exe`
    }
  }

  private async resolveSteam(): Promise<ResolvedReleaseInfo | null> {
    return {
      version: 'latest',
      downloadUrl: 'https://cdn.fastly.steamstatic.com/client/installer/SteamSetup.exe',
      fileName: 'SteamSetup.exe'
    }
  }

  private async resolveEpicGames(): Promise<ResolvedReleaseInfo | null> {
    const endpoint =
      'https://launcher-public-service-prod06.ol.epicgames.com/launcher/api/installer/download/EpicGamesLauncherInstaller.msi'
    let version = 'latest'
    let fileName = 'EpicGamesLauncherInstaller.msi'
    try {
      const res = await fetch(endpoint, {
        method: 'HEAD',
        redirect: 'follow',
        headers: { 'User-Agent': USER_AGENT }
      })
      const disp = res.headers.get('content-disposition') || ''
      const nameMatch = disp.match(/filename="?([^";\r\n]+)"?/i)
      if (nameMatch?.[1]) {
        fileName = nameMatch[1].trim()
        const verMatch = fileName.match(/EpicInstaller-([0-9.]+)\.msi/i)
        if (verMatch?.[1]) {
          version = verMatch[1]
        }
      }
    } catch {
      // Fall back to direct endpoint with default file name
    }
    return {
      version,
      downloadUrl: endpoint,
      fileName
    }
  }

  public async resolveRoblox(): Promise<ResolvedReleaseInfo & { clientVersionUpload: string }> {
    const endpoint = 'https://clientsettings.roblox.com/v2/client-version/WindowsPlayer'
    const res = await fetch(endpoint, { headers: { 'User-Agent': USER_AGENT } })
    if (!res.ok) {
      throw new Error(`Roblox client-version API returned HTTP ${res.status}`)
    }
    const data = (await res.json()) as { version?: string; clientVersionUpload?: string }
    if (!data.clientVersionUpload) {
      throw new Error('Roblox client-version API did not return clientVersionUpload')
    }
    const cleanVer = data.version || data.clientVersionUpload
    return {
      version: `${cleanVer} (${data.clientVersionUpload.replace(/^version-/, '')})`,
      clientVersionUpload: data.clientVersionUpload,
      downloadUrl: `https://setup.rbxcdn.com/${data.clientVersionUpload}-rbxPkgManifest.txt`,
      fileName: `roblox-${data.clientVersionUpload}.manifest`
    }
  }
}
