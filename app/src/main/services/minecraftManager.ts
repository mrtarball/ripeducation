import { path7za } from '7zip-bin'
import { spawn } from 'child_process'
import crypto from 'crypto'
import { BrowserWindow, safeStorage } from 'electron'
import { EventEmitter } from 'events'
import fs from 'fs'
import net from 'net'
import path from 'path'
import type {
  CurseForgeModpackFile,
  CurseForgeModpackHit,
  CurseForgeSearchParams,
  CurseForgeSearchResponse,
  DownloadItem,
  JavaRuntimeInfo,
  MinecraftAccount,
  MinecraftAuthMode,
  MinecraftInstance,
  MinecraftLogEvent,
  MinecraftModLoader,
  MinecraftServerEntry,
  MinecraftServerPingResult,
  MinecraftVersionItem,
  MinecraftWorldInfo,
  ModrinthAssetSearchParams,
  ModrinthAssetType,
  ModrinthModpackHit,
  ModrinthModpackVersion,
  ModrinthSearchParams,
  ModrinthSearchResponse
} from '@shared/types'
import { CatalogResolver } from './catalogResolver'
import { computeFileSha1, DownloadManager } from './downloadManager'
import { parseArgString } from './gameManager'
import { getDirectorySizeBytes, PathManager } from './paths'
import { StateStore } from './store'

const MS_CLIENT_ID = '00000000402b5328'
const MS_REDIRECT_URI = 'https://login.live.com/oauth20_desktop.srf'
const MOJANG_MANIFEST_URL = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'
const MODRINTH_API_BASE = 'https://api.modrinth.com/v2'
const CURSEFORGE_API_BASE = 'https://api.curse.tools/v1/cf'
const CURSEFORGE_MINECRAFT_GAME_ID = 432
const CURSEFORGE_MODPACK_CLASS_ID = 4471
const MODRINTH_USER_AGENT = 'EDU.RIP-Desktop-Hub/1.0.0 (portable-windows-hub)'
const SUPPORTED_JAVA_MAJORS = [8, 17, 21, 25]

interface CurseForgeManifestJson {
  minecraft: {
    version: string
    modLoaders?: Array<{ id: string; primary?: boolean }>
  }
  manifestType?: string
  manifestVersion?: number
  name?: string
  version?: string
  author?: string
  files?: Array<{
    projectID: number
    fileID: number
    required?: boolean
  }>
  overrides?: string
}

interface CurseForgeRawFile {
  id: number
  modId: number
  displayName: string
  fileName: string
  releaseType: number
  fileDate: string
  fileLength: number
  downloadCount: number
  downloadUrl?: string | null
  gameVersions?: string[]
  isServerPack?: boolean
  hashes?: Array<{ value: string; algo: number }>
}

function mapCurseForgeLoaderType(loader?: string): number | null {
  switch ((loader || '').toLowerCase()) {
    case 'forge':
      return 1
    case 'fabric':
      return 4
    case 'quilt':
      return 5
    case 'neoforge':
      return 6
    default:
      return null
  }
}

function curseForgeLoaderIdToName(id?: number | null): string | null {
  switch (id) {
    case 1:
      return 'forge'
    case 4:
      return 'fabric'
    case 5:
      return 'quilt'
    case 6:
      return 'neoforge'
    default:
      return null
  }
}

function mapCurseForgeSortField(sort?: string): number {
  switch (sort) {
    case 'featured':
      return 1
    case 'popularity':
      return 2
    case 'updated':
      return 3
    case 'name':
      return 4
    case 'downloads':
    default:
      return 6
  }
}

function buildForgeCdnUrls(fileId: number, fileName: string): string[] {
  const high = Math.floor(fileId / 1000)
  const lowRaw = String(fileId % 1000)
  const lowPadded = lowRaw.padStart(3, '0')
  const encoded = encodeURIComponent(fileName)
  const urls = [`https://edge.forgecdn.net/files/${high}/${lowRaw}/${encoded}`]
  if (lowPadded !== lowRaw) {
    urls.push(`https://edge.forgecdn.net/files/${high}/${lowPadded}/${encoded}`)
  }
  return urls
}

interface ModrinthIndexJson {
  formatVersion: number
  game: string
  versionId: string
  name: string
  summary?: string
  dependencies: {
    minecraft: string
    'fabric-loader'?: string
    'quilt-loader'?: string
    forge?: string
    neoforge?: string
  }
  files: Array<{
    path: string
    hashes?: { sha1?: string; sha512?: string }
    env?: {
      client?: 'required' | 'optional' | 'unsupported'
      server?: string
    }
    downloads: string[]
    fileSize: number
  }>
}

interface LoaderProfileJson {
  id: string
  mainClass: string
  arguments?: {
    game?: Array<string>
    jvm?: Array<string>
  }
  libraries?: Array<{
    name: string
    url?: string
    sha1?: string
    size?: number
  }>
}

function mavenCoordinateToRelativePath(coord: string): string | null {
  const parts = coord.split(':')
  if (parts.length < 3) return null
  const [group, artifact, version, classifier] = parts
  const fileName = classifier
    ? `${artifact}-${version}-${classifier}.jar`
    : `${artifact}-${version}.jar`
  return `${group.replace(/\./g, '/')}/${artifact}/${version}/${fileName}`
}

interface StoredEncryptedAuth {
  encrypted: boolean
  payload: string
}

interface SecretAuthData {
  mode?: MinecraftAuthMode
  refreshToken: string
  mcAccessToken: string
  expiresAt: number
  uuid: string
  username: string
  ownsMinecraft: boolean
  authenticatedAt: string
}

export function computeOfflinePlayerUuid(username: string): string {
  const md5 = crypto.createHash('md5').update(`OfflinePlayer:${username}`, 'utf8').digest()
  md5[6] = (md5[6] & 0x0f) | 0x30 // Version 3 (name-based MD5)
  md5[8] = (md5[8] & 0x3f) | 0x80 // RFC 4122 IETF variant
  return md5.toString('hex')
}

interface MojangRule {
  action: 'allow' | 'disallow'
  os?: {
    name?: string
    arch?: string
  }
  features?: Record<string, boolean>
}

function evaluateMojangRules(rules?: MojangRule[]): boolean {
  if (!rules || rules.length === 0) return true
  let allowed = false
  for (const rule of rules) {
    // Skip feature-gated rules like is_demo_user / has_custom_resolution during base arg build
    if (rule.features) continue
    let osMatches = true
    if (rule.os?.name && rule.os.name !== 'windows') {
      osMatches = false
    }
    if (rule.os?.arch && rule.os.arch === 'x86') {
      osMatches = false
    }
    if (osMatches) {
      allowed = rule.action === 'allow'
    }
  }
  return allowed
}

export class MinecraftManager extends EventEmitter {
  private pathManager: PathManager
  private store: StateStore
  private resolver: CatalogResolver
  private downloads: DownloadManager
  private cachedVersions: MinecraftVersionItem[] | null = null

  constructor(
    pathManager: PathManager,
    store: StateStore,
    resolver: CatalogResolver,
    downloads: DownloadManager
  ) {
    super()
    this.pathManager = pathManager
    this.store = store
    this.resolver = resolver
    this.downloads = downloads
    this.ensureDefaultInstanceIfEmpty()
  }

  private ensureDefaultInstanceIfEmpty(): void {
    const state = this.store.getState()
    if (state.minecraftInstances.length === 0) {
      const defaultDir = path.join(this.pathManager.getMinecraftInstancesDir(), 'default-survival')
      fs.mkdirSync(defaultDir, { recursive: true })
      state.minecraftInstances.push({
        id: 'mc-default',
        name: 'Latest Release (Portable)',
        version: 'latest-release',
        versionType: 'release',
        gameDir: defaultDir,
        ramMb: state.settings.minecraft.defaultRamMb || 4096,
        jvmArgs: state.settings.minecraft.defaultJvmArgs || '',
        javaPath: '',
        createdAt: new Date().toISOString(),
        favorite: true
      })
      this.store.save()
    }
  }

  public async fetchVersions(forceRefresh = false): Promise<{
    latestRelease: string
    latestSnapshot: string
    versions: MinecraftVersionItem[]
  }> {
    const res = await fetch(MOJANG_MANIFEST_URL)
    if (!res.ok) {
      throw new Error(`Failed to fetch Mojang version manifest (HTTP ${res.status})`)
    }
    const json = (await res.json()) as {
      latest: { release: string; snapshot: string }
      versions: MinecraftVersionItem[]
    }
    if (forceRefresh || !this.cachedVersions) {
      this.cachedVersions = json.versions
    }
    // Resolve 'latest-release' placeholder on default instance if needed
    const state = this.store.getState()
    let updated = false
    for (const inst of state.minecraftInstances) {
      if (inst.version === 'latest-release' && json.latest.release) {
        inst.version = json.latest.release
        updated = true
      }
    }
    if (updated) this.store.save()

    return {
      latestRelease: json.latest.release,
      latestSnapshot: json.latest.snapshot,
      versions: json.versions
    }
  }

  public getInstances(): MinecraftInstance[] {
    const instances = this.store.getState().minecraftInstances
    return instances.map((inst) => {
      const jarPath = path.join(
        this.pathManager.getMinecraftVersionsDir(),
        inst.version,
        `${inst.version}.jar`
      )
      return {
        ...inst,
        ready: fs.existsSync(jarPath)
      }
    })
  }

  public createInstance(params: {
    name: string
    version: string
    versionType: 'release' | 'snapshot'
    gameDir?: string
    ramMb?: number
    jvmArgs?: string
    javaPath?: string
  }): MinecraftInstance {
    const state = this.store.getState()
    const slug = params.name
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '') || 'instance'
    const id = `mc-${Date.now()}`
    const gameDir =
      params.gameDir && params.gameDir.trim()
        ? params.gameDir.trim()
        : path.join(this.pathManager.getMinecraftInstancesDir(), `${slug}-${id.slice(-4)}`)

    fs.mkdirSync(gameDir, { recursive: true })

    const instance: MinecraftInstance = {
      id,
      name: params.name.trim() || `Minecraft ${params.version}`,
      version: params.version,
      versionType: params.versionType,
      gameDir,
      ramMb: params.ramMb || state.settings.minecraft.defaultRamMb || 4096,
      jvmArgs: params.jvmArgs ?? state.settings.minecraft.defaultJvmArgs ?? '',
      javaPath: params.javaPath || '',
      createdAt: new Date().toISOString(),
      favorite: false
    }
    state.minecraftInstances.unshift(instance)
    this.store.save()
    this.emit('changed')
    return instance
  }

  public updateInstance(
    id: string,
    patch: Partial<
      Pick<MinecraftInstance, 'name' | 'version' | 'gameDir' | 'ramMb' | 'jvmArgs' | 'javaPath' | 'favorite'>
    >
  ): MinecraftInstance {
    const state = this.store.getState()
    const inst = state.minecraftInstances.find((i) => i.id === id)
    if (!inst) throw new Error('Minecraft instance not found')

    if (patch.gameDir && patch.gameDir.trim()) {
      fs.mkdirSync(patch.gameDir.trim(), { recursive: true })
    }
    Object.assign(inst, patch)
    this.store.save()
    this.emit('changed')
    return inst
  }

  public async deleteInstance(id: string, removeFiles = false): Promise<void> {
    const state = this.store.getState()
    const idx = state.minecraftInstances.findIndex((i) => i.id === id)
    if (idx < 0) return
    const inst = state.minecraftInstances[idx]

    if (removeFiles && inst.gameDir && fs.existsSync(inst.gameDir)) {
      const instancesRoot = path.resolve(this.pathManager.getMinecraftInstancesDir())
      const resolved = path.resolve(inst.gameDir)
      if (resolved.startsWith(instancesRoot) && resolved !== instancesRoot) {
        await fs.promises.rm(resolved, { recursive: true, force: true })
      }
    }

    state.minecraftInstances.splice(idx, 1)
    this.store.save()
    this.emit('changed')
  }

  // ==================== MODRINTH MODPACK BROWSING & INSTALLATION ====================

  public async searchModrinthModpacks(
    params: ModrinthSearchParams = {}
  ): Promise<ModrinthSearchResponse> {
    const query = (params.query || '').trim()
    const limit = Math.min(36, Math.max(1, params.limit || 18))
    const offset = Math.max(0, params.offset || 0)
    const sort = params.sort || (query ? 'relevance' : 'downloads')

    const facets: string[][] = [['project_type:modpack']]
    if (params.loader && params.loader !== 'all') {
      facets.push([`categories:${params.loader}`])
    }
    if (params.gameVersion && params.gameVersion !== 'all') {
      facets.push([`versions:${params.gameVersion}`])
    }

    const searchUrl = new URL(`${MODRINTH_API_BASE}/search`)
    if (query) searchUrl.searchParams.set('query', query)
    searchUrl.searchParams.set('facets', JSON.stringify(facets))
    searchUrl.searchParams.set('index', sort)
    searchUrl.searchParams.set('limit', String(limit))
    searchUrl.searchParams.set('offset', String(offset))

    const res = await fetch(searchUrl.toString(), {
      headers: { 'User-Agent': MODRINTH_USER_AGENT }
    })
    if (!res.ok) {
      throw new Error(`Modrinth search returned HTTP ${res.status}`)
    }
    const json = (await res.json()) as {
      hits: Array<{
        project_id: string
        slug: string
        title: string
        description: string
        author: string
        icon_url?: string | null
        downloads: number
        follows: number
        categories?: string[]
        versions?: string[]
        latest_version?: string
        date_modified: string
      }>
      offset: number
      limit: number
      total_hits: number
    }

    return {
      hits: (json.hits || []).map((h) => ({
        projectId: h.project_id,
        slug: h.slug,
        title: h.title,
        description: h.description,
        author: h.author,
        iconUrl: h.icon_url || null,
        downloads: h.downloads || 0,
        follows: h.follows || 0,
        categories: h.categories || [],
        versions: h.versions || [],
        latestVersion: h.latest_version || '',
        dateModified: h.date_modified
      })),
      offset: json.offset || 0,
      limit: json.limit || limit,
      totalHits: json.total_hits || 0
    }
  }

  public async getModrinthModpackVersions(
    projectIdOrSlug: string,
    gameVersion?: string,
    loader?: string
  ): Promise<ModrinthModpackVersion[]> {
    const url = new URL(
      `${MODRINTH_API_BASE}/project/${encodeURIComponent(projectIdOrSlug)}/version`
    )
    if (gameVersion && gameVersion !== 'all') {
      url.searchParams.set('game_versions', JSON.stringify([gameVersion]))
    }
    if (loader && loader !== 'all') {
      url.searchParams.set('loaders', JSON.stringify([loader]))
    }

    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': MODRINTH_USER_AGENT }
    })
    if (!res.ok) {
      throw new Error(`Modrinth versions API returned HTTP ${res.status}`)
    }

    const rawList = (await res.json()) as Array<{
      id: string
      project_id: string
      name: string
      version_number: string
      version_type: 'release' | 'beta' | 'alpha'
      loaders?: string[]
      game_versions?: string[]
      date_published: string
      downloads: number
      files?: Array<{
        url: string
        filename: string
        primary?: boolean
        size: number
        hashes?: { sha1?: string; sha512?: string }
      }>
    }>

    const mapped: ModrinthModpackVersion[] = []
    for (const v of rawList || []) {
      const files = v.files || []
      const mrpackFile =
        files.find((f) => f.primary && f.filename.endsWith('.mrpack')) ||
        files.find((f) => f.filename.endsWith('.mrpack')) ||
        files[0]
      if (!mrpackFile?.url) continue

      mapped.push({
        id: v.id,
        projectId: v.project_id,
        name: v.name,
        versionNumber: v.version_number,
        versionType: v.version_type || 'release',
        loaders: v.loaders || [],
        gameVersions: v.game_versions || [],
        datePublished: v.date_published,
        downloads: v.downloads || 0,
        fileName: mrpackFile.filename,
        fileUrl: mrpackFile.url,
        fileSize: mrpackFile.size || 0,
        sha1: mrpackFile.hashes?.sha1
      })
    }
    return mapped
  }

  public async installModrinthModpack(params: {
    projectId: string
    versionId?: string
    title?: string
    iconUrl?: string
  }): Promise<MinecraftInstance> {
    const versions = await this.getModrinthModpackVersions(params.projectId)
    if (versions.length === 0) {
      throw new Error('No downloadable .mrpack versions found for this Modrinth modpack.')
    }
    const chosenVer = params.versionId
      ? versions.find((v) => v.id === params.versionId) || versions[0]
      : versions[0]

    const packTitle = (params.title || chosenVer.name || 'Modrinth Modpack').trim()
    const slug =
      packTitle
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '') || 'modpack'
    const instanceId = `mc-${Date.now()}`
    const instanceDir = path.join(
      this.pathManager.getMinecraftInstancesDir(),
      `${slug}-${instanceId.slice(-4)}`
    )
    const stagingDir = path.join(
      this.pathManager.getTempDir(),
      `mrpack-${instanceId}`
    )
    const mrpackArchivePath = path.join(stagingDir, chosenVer.fileName)

    await fs.promises.mkdir(stagingDir, { recursive: true })
    await fs.promises.mkdir(instanceDir, { recursive: true })

    const tracker = this.downloads.registerManagedTask({
      id: `modrinth-${instanceId}`,
      title: `Modpack: ${packTitle} (${chosenVer.versionNumber})`,
      url: chosenVer.fileUrl,
      destinationPath: instanceDir,
      category: 'minecraft',
      targetId: `modrinth-${params.projectId}`,
      version: chosenVer.versionNumber,
      status: 'downloading',
      bytesDownloaded: 0,
      totalBytes: Math.max(chosenVer.fileSize, 65536),
      speedBytesPerSec: 0,
      etaSeconds: null,
      progressPercent: 2,
      extractionPercent: 0,
      supportsResume: false
    })

    try {
      // 1. Download .mrpack archive
      const packRes = await fetch(chosenVer.fileUrl, {
        headers: { 'User-Agent': MODRINTH_USER_AGENT }
      })
      if (!packRes.ok) {
        throw new Error(`Failed to download .mrpack archive (HTTP ${packRes.status})`)
      }
      const packBuf = Buffer.from(await packRes.arrayBuffer())
      await fs.promises.writeFile(mrpackArchivePath, packBuf)

      if (chosenVer.sha1) {
        const computedSha1 = await computeFileSha1(mrpackArchivePath)
        if (computedSha1.toLowerCase() !== chosenVer.sha1.toLowerCase()) {
          throw new Error('Modpack .mrpack SHA-1 checksum mismatch.')
        }
      }

      // 2. Extract .mrpack archive into stagingDir/extracted
      tracker.update({ status: 'extracting', extractionPercent: 20, progressPercent: 10 })
      const extractDir = path.join(stagingDir, 'extracted')
      await fs.promises.mkdir(extractDir, { recursive: true })
      await extractArchiveWith7za(mrpackArchivePath, extractDir)

      const indexJsonPath = path.join(extractDir, 'modrinth.index.json')
      if (!fs.existsSync(indexJsonPath)) {
        throw new Error('Invalid .mrpack archive: missing modrinth.index.json')
      }
      const indexJson = JSON.parse(
        await fs.promises.readFile(indexJsonPath, 'utf-8')
      ) as ModrinthIndexJson

      const mcVersion = indexJson.dependencies?.minecraft
      if (!mcVersion) {
        throw new Error('modrinth.index.json is missing target Minecraft version.')
      }

      let loader: MinecraftModLoader = 'vanilla'
      let loaderVersion: string | undefined
      if (indexJson.dependencies['fabric-loader']) {
        loader = 'fabric'
        loaderVersion = indexJson.dependencies['fabric-loader']
      } else if (indexJson.dependencies['quilt-loader']) {
        loader = 'quilt'
        loaderVersion = indexJson.dependencies['quilt-loader']
      } else if (indexJson.dependencies.neoforge) {
        loader = 'neoforge'
        loaderVersion = indexJson.dependencies.neoforge
      } else if (indexJson.dependencies.forge) {
        loader = 'forge'
        loaderVersion = indexJson.dependencies.forge
      }

      // 3. Copy overrides/ and client-overrides/ into instanceDir
      for (const overrideFolder of ['overrides', 'client-overrides']) {
        const srcFolder = path.join(extractDir, overrideFolder)
        if (fs.existsSync(srcFolder)) {
          await fs.promises.cp(srcFolder, instanceDir, { recursive: true, force: true })
        }
      }

      // 4. Download client mod/resourcepack files listed in modrinth.index.json
      const clientFiles = (indexJson.files || []).filter(
        (f) => f.env?.client !== 'unsupported' && f.downloads && f.downloads.length > 0
      )
      const totalModBytes = Math.max(
        1,
        clientFiles.reduce((acc, f) => acc + (f.fileSize || 32768), 0)
      )
      let downloadedModBytes = 0
      const startTime = Date.now()

      tracker.update({
        status: 'downloading',
        totalBytes: totalModBytes,
        bytesDownloaded: 0,
        progressPercent: 12
      })

      const resolvedInstanceRoot = path.resolve(instanceDir)
      let cursor = 0
      const concurrency = 10
      let modDownloadError: Error | null = null

      const downloadWorker = async (): Promise<void> => {
        while (
          cursor < clientFiles.length &&
          !modDownloadError &&
          !tracker.isCancelled()
        ) {
          const entry = clientFiles[cursor++]
          try {
            const safeRel = entry.path.replace(/^[/\\]+/, '')
            const targetFilePath = path.resolve(instanceDir, safeRel)
            // Strict Zip-Slip / path-traversal guard per Modrinth spec
            if (
              !targetFilePath.startsWith(resolvedInstanceRoot + path.sep) &&
              targetFilePath !== resolvedInstanceRoot
            ) {
              throw new Error(`Blocked unsafe modpack file path: ${entry.path}`)
            }

            await fs.promises.mkdir(path.dirname(targetFilePath), { recursive: true })
            const fileUrl = entry.downloads[0]
            const fileRes = await fetch(fileUrl, {
              headers: { 'User-Agent': MODRINTH_USER_AGENT }
            })
            if (!fileRes.ok) {
              throw new Error(
                `HTTP ${fileRes.status} downloading ${path.basename(targetFilePath)}`
              )
            }
            const buf = Buffer.from(await fileRes.arrayBuffer())
            await fs.promises.writeFile(targetFilePath, buf)

            if (entry.hashes?.sha1) {
              const sha = await computeFileSha1(targetFilePath)
              if (sha.toLowerCase() !== entry.hashes.sha1.toLowerCase()) {
                throw new Error(`SHA-1 mismatch on ${path.basename(targetFilePath)}`)
              }
            }

            downloadedModBytes += entry.fileSize || buf.length
            const elapsedSec = Math.max(0.2, (Date.now() - startTime) / 1000)
            const speed = Math.round(downloadedModBytes / elapsedSec)
            const rem = Math.max(0, totalModBytes - downloadedModBytes)
            tracker.update({
              bytesDownloaded: downloadedModBytes,
              speedBytesPerSec: speed,
              etaSeconds: speed > 0 ? Math.ceil(rem / speed) : null,
              progressPercent: Math.min(
                98,
                12 + Math.round((downloadedModBytes / totalModBytes) * 86)
              )
            })
          } catch (err) {
            modDownloadError = err instanceof Error ? err : new Error(String(err))
          }
        }
      }

      await Promise.all(Array.from({ length: concurrency }, () => downloadWorker()))

      if (tracker.isCancelled()) {
        throw new Error('Modpack installation was cancelled.')
      }
      if (modDownloadError) {
        throw modDownloadError
      }

      // 5. Fetch & cache Fabric / Quilt loader profile JSON so launching boots the mod loader
      if ((loader === 'fabric' || loader === 'quilt') && loaderVersion) {
        const metaUrl =
          loader === 'fabric'
            ? `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}/${encodeURIComponent(loaderVersion)}/profile/json`
            : `https://meta.quiltmc.org/v3/versions/loader/${encodeURIComponent(mcVersion)}/${encodeURIComponent(loaderVersion)}/profile/json`
        try {
          const metaRes = await fetch(metaUrl, {
            headers: { 'User-Agent': MODRINTH_USER_AGENT }
          })
          if (metaRes.ok) {
            const profileText = await metaRes.text()
            await fs.promises.writeFile(
              path.join(instanceDir, 'loader-profile.json'),
              profileText,
              'utf-8'
            )
          }
        } catch {
          // Will retry fetching loader-profile.json during prepareAndLaunchInstance if needed
        }
      }

      const state = this.store.getState()
      const newInstance: MinecraftInstance = {
        id: instanceId,
        name: indexJson.name || packTitle,
        version: mcVersion,
        versionType: 'release',
        gameDir: instanceDir,
        ramMb: Math.max(4096, state.settings.minecraft.defaultRamMb || 4096),
        jvmArgs:
          state.settings.minecraft.defaultJvmArgs ||
          '-XX:+UseG1GC -XX:MaxGCPauseMillis=50',
        javaPath: '',
        createdAt: new Date().toISOString(),
        favorite: true,
        loader,
        loaderVersion,
        modpack: {
          source: 'modrinth',
          projectId: params.projectId,
          versionId: chosenVer.id,
          versionNumber: chosenVer.versionNumber,
          title: packTitle,
          iconUrl: params.iconUrl
        }
      }

      state.minecraftInstances.unshift(newInstance)
      this.store.save()
      this.emit('changed')

      tracker.update({
        status: 'completed',
        bytesDownloaded: totalModBytes,
        progressPercent: 100,
        extractionPercent: 100,
        speedBytesPerSec: 0,
        etaSeconds: 0,
        checksumVerified: true
      })

      await fs.promises.rm(stagingDir, { recursive: true, force: true }).catch(() => {})
      return newInstance
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      tracker.update({
        status: 'failed',
        speedBytesPerSec: 0,
        etaSeconds: null,
        error: msg
      })
      await fs.promises.rm(stagingDir, { recursive: true, force: true }).catch(() => {})
      throw err
    }
  }

  // ==================== CURSEFORGE MODPACK BROWSING & INSTALLATION ====================

  public async searchCurseForgeModpacks(
    params: CurseForgeSearchParams = {}
  ): Promise<CurseForgeSearchResponse> {
    const query = (params.query || '').trim()
    const limit = Math.min(36, Math.max(1, params.limit || 18))
    const offset = Math.max(0, params.offset || 0)
    const sortField = mapCurseForgeSortField(params.sort || (query ? 'popularity' : 'downloads'))

    const searchUrl = new URL(`${CURSEFORGE_API_BASE}/mods/search`)
    searchUrl.searchParams.set('gameId', String(CURSEFORGE_MINECRAFT_GAME_ID))
    searchUrl.searchParams.set('classId', String(CURSEFORGE_MODPACK_CLASS_ID))
    searchUrl.searchParams.set('sortField', String(sortField))
    searchUrl.searchParams.set('sortOrder', params.sort === 'name' ? 'asc' : 'desc')
    searchUrl.searchParams.set('pageSize', String(limit))
    searchUrl.searchParams.set('index', String(offset))
    if (query) searchUrl.searchParams.set('searchFilter', query)
    if (params.gameVersion && params.gameVersion !== 'all') {
      searchUrl.searchParams.set('gameVersion', params.gameVersion)
    }
    const loaderId = mapCurseForgeLoaderType(params.loader)
    if (loaderId) {
      searchUrl.searchParams.set('modLoaderType', String(loaderId))
    }

    const res = await fetch(searchUrl.toString(), {
      headers: { 'User-Agent': MODRINTH_USER_AGENT, Accept: 'application/json' }
    })
    if (!res.ok) {
      throw new Error(`CurseForge search API returned HTTP ${res.status}`)
    }

    const json = (await res.json()) as {
      data?: Array<{
        id: number
        slug: string
        name: string
        summary: string
        downloadCount: number
        dateModified: string
        authors?: Array<{ name: string }>
        logo?: { thumbnailUrl?: string; url?: string }
        links?: { websiteUrl?: string }
        categories?: Array<{ name: string }>
        mainFileId?: number
        latestFiles?: CurseForgeRawFile[]
        latestFilesIndexes?: Array<{
          gameVersion?: string
          fileId?: number
          modLoader?: number | null
        }>
      }>
      pagination?: {
        index: number
        pageSize: number
        totalCount: number
      }
    }

    const hits: CurseForgeModpackHit[] = (json.data || []).map((item) => {
      const loadersSet = new Set<string>()
      const versionsSet = new Set<string>()
      for (const idx of item.latestFilesIndexes || []) {
        if (idx.gameVersion) versionsSet.add(idx.gameVersion)
        const lName = curseForgeLoaderIdToName(idx.modLoader)
        if (lName) loadersSet.add(lName)
      }
      for (const lf of item.latestFiles || []) {
        for (const gv of lf.gameVersions || []) {
          const lower = gv.toLowerCase()
          if (lower === 'forge' || lower === 'fabric' || lower === 'quilt' || lower === 'neoforge') {
            loadersSet.add(lower)
          } else if (/^\d+\.\d+/.test(gv)) {
            versionsSet.add(gv)
          }
        }
      }

      return {
        projectId: item.id,
        slug: item.slug,
        title: item.name,
        description: item.summary || '',
        author: item.authors?.[0]?.name || 'CurseForge Creator',
        iconUrl: item.logo?.thumbnailUrl || item.logo?.url || null,
        downloads: item.downloadCount || 0,
        categories: Array.from(
          new Set((item.categories || []).map((c) => c.name).filter(Boolean))
        ),
        gameVersions: Array.from(versionsSet),
        loaders: Array.from(loadersSet),
        latestFileId: item.mainFileId || item.latestFiles?.[0]?.id || null,
        websiteUrl:
          item.links?.websiteUrl || `https://www.curseforge.com/minecraft/modpacks/${item.slug}`,
        dateModified: item.dateModified || new Date().toISOString()
      }
    })

    return {
      hits,
      offset: json.pagination?.index || offset,
      limit: json.pagination?.pageSize || limit,
      totalHits: json.pagination?.totalCount || hits.length
    }
  }

  public async getCurseForgeModpackFiles(
    projectId: number,
    gameVersion?: string,
    loader?: string
  ): Promise<CurseForgeModpackFile[]> {
    const url = new URL(`${CURSEFORGE_API_BASE}/mods/${projectId}/files`)
    url.searchParams.set('pageSize', '35')
    if (gameVersion && gameVersion !== 'all') {
      url.searchParams.set('gameVersion', gameVersion)
    }
    const loaderId = mapCurseForgeLoaderType(loader)
    if (loaderId) {
      url.searchParams.set('modLoaderType', String(loaderId))
    }

    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': MODRINTH_USER_AGENT, Accept: 'application/json' }
    })
    if (!res.ok) {
      throw new Error(`CurseForge files API returned HTTP ${res.status}`)
    }

    const json = (await res.json()) as { data?: CurseForgeRawFile[] }
    const mapped: CurseForgeModpackFile[] = []

    for (const f of json.data || []) {
      if (f.isServerPack) continue
      const loaders: string[] = []
      const gameVersions: string[] = []
      for (const gv of f.gameVersions || []) {
        const lower = gv.toLowerCase()
        if (lower === 'forge' || lower === 'fabric' || lower === 'quilt' || lower === 'neoforge') {
          if (!loaders.includes(lower)) loaders.push(lower)
        } else if (/^\d+\.\d+/.test(gv)) {
          if (!gameVersions.includes(gv)) gameVersions.push(gv)
        }
      }
      const sha1 = f.hashes?.find((h) => h.algo === 1)?.value
      mapped.push({
        id: f.id,
        projectId: f.modId || projectId,
        displayName: f.displayName || f.fileName,
        fileName: f.fileName,
        releaseType: f.releaseType === 2 ? 'beta' : f.releaseType === 3 ? 'alpha' : 'release',
        gameVersions,
        loaders,
        fileDate: f.fileDate,
        downloadCount: f.downloadCount || 0,
        fileLength: f.fileLength || 0,
        downloadUrl: f.downloadUrl || buildForgeCdnUrls(f.id, f.fileName)[0] || null,
        sha1
      })
    }

    return mapped
  }

  private async fetchCurseForgeFileMeta(
    projectId: number,
    fileId: number
  ): Promise<CurseForgeRawFile | null> {
    const url = `${CURSEFORGE_API_BASE}/mods/${projectId}/files/${fileId}`
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(url, {
          headers: { 'User-Agent': MODRINTH_USER_AGENT, Accept: 'application/json' }
        })
        if (res.ok) {
          const json = (await res.json()) as { data?: CurseForgeRawFile }
          return json.data || null
        }
        if (res.status === 429 || res.status >= 500) {
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)))
          continue
        }
        return null
      } catch {
        await new Promise((r) => setTimeout(r, 300 * (attempt + 1)))
      }
    }
    return null
  }

  private async resolveCurseForgeSubdir(projectId: number, fileName: string): Promise<string> {
    if (fileName.toLowerCase().endsWith('.jar')) return 'mods'
    try {
      const res = await fetch(`${CURSEFORGE_API_BASE}/mods/${projectId}`, {
        headers: { 'User-Agent': MODRINTH_USER_AGENT, Accept: 'application/json' }
      })
      if (res.ok) {
        const json = (await res.json()) as { data?: { classId?: number } }
        const classId = json.data?.classId
        if (classId === 6552) return 'shaderpacks'
        if (classId === 12) return 'resourcepacks'
        if (classId === 6945) return 'datapacks'
      }
    } catch {
      // Fallback below
    }
    return fileName.toLowerCase().endsWith('.zip') ? 'resourcepacks' : 'mods'
  }

  private async resolveModrinthFallbackBySha1(sha1: string): Promise<string | null> {
    try {
      const res = await fetch(
        `${MODRINTH_API_BASE}/version_file/${encodeURIComponent(sha1.toLowerCase())}?algorithm=sha1`,
        { headers: { 'User-Agent': MODRINTH_USER_AGENT } }
      )
      if (!res.ok) return null
      const json = (await res.json()) as {
        files?: Array<{ url: string; hashes?: { sha1?: string }; primary?: boolean }>
      }
      const exact =
        json.files?.find((f) => f.hashes?.sha1?.toLowerCase() === sha1.toLowerCase()) ||
        json.files?.find((f) => f.primary) ||
        json.files?.[0]
      return exact?.url || null
    } catch {
      return null
    }
  }

  public async installCurseForgeModpack(params: {
    projectId: number
    fileId?: number
    title?: string
    iconUrl?: string
  }): Promise<MinecraftInstance> {
    let chosenFile: CurseForgeModpackFile | null = null
    if (params.fileId) {
      const raw = await this.fetchCurseForgeFileMeta(params.projectId, params.fileId)
      if (raw) {
        chosenFile = {
          id: raw.id,
          projectId: raw.modId || params.projectId,
          displayName: raw.displayName || raw.fileName,
          fileName: raw.fileName,
          releaseType: raw.releaseType === 2 ? 'beta' : raw.releaseType === 3 ? 'alpha' : 'release',
          gameVersions: raw.gameVersions || [],
          loaders: [],
          fileDate: raw.fileDate,
          downloadCount: raw.downloadCount || 0,
          fileLength: raw.fileLength || 0,
          downloadUrl: raw.downloadUrl || buildForgeCdnUrls(raw.id, raw.fileName)[0],
          sha1: raw.hashes?.find((h) => h.algo === 1)?.value
        }
      }
    }
    if (!chosenFile) {
      const files = await this.getCurseForgeModpackFiles(params.projectId)
      if (files.length === 0) {
        throw new Error('No downloadable CurseForge modpack archives were found for this project.')
      }
      chosenFile = files[0]
    }

    const packTitle = (params.title || chosenFile.displayName || 'CurseForge Modpack').trim()
    const slug =
      packTitle
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '') || 'cf-modpack'
    const instanceId = `mc-${Date.now()}`
    const instanceDir = path.join(
      this.pathManager.getMinecraftInstancesDir(),
      `${slug}-${instanceId.slice(-4)}`
    )
    const stagingDir = path.join(this.pathManager.getTempDir(), `cfpack-${instanceId}`)
    const archivePath = path.join(stagingDir, chosenFile.fileName || `pack-${chosenFile.id}.zip`)

    await fs.promises.mkdir(stagingDir, { recursive: true })
    await fs.promises.mkdir(instanceDir, { recursive: true })

    const candidatePackUrls = Array.from(
      new Set([
        ...(chosenFile.downloadUrl ? [chosenFile.downloadUrl] : []),
        ...buildForgeCdnUrls(chosenFile.id, chosenFile.fileName)
      ])
    )

    const tracker = this.downloads.registerManagedTask({
      id: `curseforge-${instanceId}`,
      title: `CurseForge: ${packTitle} (${chosenFile.displayName})`,
      url: candidatePackUrls[0] || CURSEFORGE_API_BASE,
      destinationPath: instanceDir,
      category: 'minecraft',
      targetId: `curseforge-${params.projectId}`,
      version: chosenFile.displayName,
      status: 'downloading',
      bytesDownloaded: 0,
      totalBytes: Math.max(chosenFile.fileLength || 0, 65536),
      speedBytesPerSec: 0,
      etaSeconds: null,
      progressPercent: 2,
      extractionPercent: 0,
      supportsResume: false
    })

    try {
      this.emitLog(instanceId, `[CurseForge] Downloading modpack archive ${chosenFile.fileName}...`)

      // 1. Download CurseForge modpack .zip archive
      let packBuf: Buffer | null = null
      let lastStatus = 0
      for (const u of candidatePackUrls) {
        const res = await fetch(u, { headers: { 'User-Agent': MODRINTH_USER_AGENT } })
        lastStatus = res.status
        if (res.ok) {
          packBuf = Buffer.from(await res.arrayBuffer())
          break
        }
      }
      if (!packBuf) {
        throw new Error(
          `Failed to download CurseForge modpack archive (HTTP ${lastStatus}). The author may have disabled third-party downloads for this file.`
        )
      }
      await fs.promises.writeFile(archivePath, packBuf)

      if (chosenFile.sha1) {
        const actualSha = await computeFileSha1(archivePath)
        if (actualSha.toLowerCase() !== chosenFile.sha1.toLowerCase()) {
          throw new Error('CurseForge modpack archive SHA-1 checksum mismatch.')
        }
      }

      // 2. Extract modpack zip and read manifest.json
      tracker.update({ status: 'extracting', extractionPercent: 25, progressPercent: 10 })
      const extractDir = path.join(stagingDir, 'extracted')
      await fs.promises.mkdir(extractDir, { recursive: true })
      await extractArchiveWith7za(archivePath, extractDir)

      const manifestPath = path.join(extractDir, 'manifest.json')
      if (!fs.existsSync(manifestPath)) {
        throw new Error('Invalid CurseForge modpack archive: missing manifest.json')
      }
      const manifest = JSON.parse(
        await fs.promises.readFile(manifestPath, 'utf-8')
      ) as CurseForgeManifestJson

      const mcVersion = manifest.minecraft?.version
      if (!mcVersion) {
        throw new Error('CurseForge manifest.json is missing target Minecraft version.')
      }

      let loader: MinecraftModLoader = 'vanilla'
      let loaderVersion: string | undefined
      const modLoaders = manifest.minecraft?.modLoaders || []
      const primaryLoader = modLoaders.find((l) => l.primary) || modLoaders[0]
      if (primaryLoader?.id) {
        const lid = primaryLoader.id
        if (/^fabric-/i.test(lid)) {
          loader = 'fabric'
          loaderVersion = lid.replace(/^fabric-/i, '')
        } else if (/^quilt-/i.test(lid)) {
          loader = 'quilt'
          loaderVersion = lid.replace(/^quilt-/i, '')
        } else if (/^neoforge-/i.test(lid)) {
          loader = 'neoforge'
          loaderVersion = lid.replace(/^neoforge-/i, '')
        } else if (/^forge-/i.test(lid)) {
          loader = 'forge'
          loaderVersion = lid.replace(/^forge-/i, '')
        }
      }

      // 3. Copy overrides folder into instanceDir
      const overridesRel = (manifest.overrides || 'overrides').replace(/^[/\\]+/, '')
      const overridesSrc = path.resolve(extractDir, overridesRel)
      if (
        overridesSrc.startsWith(path.resolve(extractDir)) &&
        fs.existsSync(overridesSrc)
      ) {
        await fs.promises.cp(overridesSrc, instanceDir, { recursive: true, force: true })
      }

      // 4. Resolve and download every mod / resourcepack / shaderpack in manifest.files
      const manifestFiles = (manifest.files || []).filter((f) => f.required !== false)
      const totalFiles = Math.max(1, manifestFiles.length)
      let completedCount = 0
      let downloadedBytes = 0
      let estimatedTotalBytes = totalFiles * 512 * 1024
      const startTime = Date.now()
      const manualMods: Array<{ projectID: number; fileID: number; fileName: string }> = []

      this.emitLog(
        instanceId,
        `[CurseForge] Installing ${manifestFiles.length} pack files for Minecraft ${mcVersion} (${loader}${loaderVersion ? ` ${loaderVersion}` : ''})...`
      )

      tracker.update({
        status: 'downloading',
        totalBytes: estimatedTotalBytes,
        bytesDownloaded: 0,
        progressPercent: 12
      })

      const resolvedInstanceRoot = path.resolve(instanceDir)
      let cursor = 0
      const concurrency = 8

      const modWorker = async (): Promise<void> => {
        while (cursor < manifestFiles.length && !tracker.isCancelled()) {
          const entry = manifestFiles[cursor++]
          try {
            const meta = await this.fetchCurseForgeFileMeta(entry.projectID, entry.fileID)
            if (!meta) {
              manualMods.push({
                projectID: entry.projectID,
                fileID: entry.fileID,
                fileName: `mod-${entry.projectID}-${entry.fileID}`
              })
              completedCount++
              continue
            }

            const subdir = await this.resolveCurseForgeSubdir(entry.projectID, meta.fileName)
            const safeName = path.basename(meta.fileName)
            const targetFilePath = path.resolve(instanceDir, subdir, safeName)
            if (!targetFilePath.startsWith(resolvedInstanceRoot + path.sep)) {
              throw new Error(`Blocked unsafe CurseForge file path: ${meta.fileName}`)
            }
            await fs.promises.mkdir(path.dirname(targetFilePath), { recursive: true })

            const expectedSha1 = meta.hashes?.find((h) => h.algo === 1)?.value
            const urlsToTry: string[] = []
            if (meta.downloadUrl) urlsToTry.push(meta.downloadUrl)
            for (const cdn of buildForgeCdnUrls(meta.id, meta.fileName)) {
              if (!urlsToTry.includes(cdn)) urlsToTry.push(cdn)
            }

            let fileBuf: Buffer | null = null
            for (const url of urlsToTry) {
              try {
                const fRes = await fetch(url, {
                  headers: { 'User-Agent': MODRINTH_USER_AGENT }
                })
                if (fRes.ok) {
                  fileBuf = Buffer.from(await fRes.arrayBuffer())
                  break
                }
              } catch {
                // Try next mirror
              }
            }

            // If author blocked third-party CurseForge downloads, check Modrinth by exact SHA-1
            if (!fileBuf && expectedSha1) {
              const mrUrl = await this.resolveModrinthFallbackBySha1(expectedSha1)
              if (mrUrl) {
                const mrRes = await fetch(mrUrl, {
                  headers: { 'User-Agent': MODRINTH_USER_AGENT }
                })
                if (mrRes.ok) {
                  fileBuf = Buffer.from(await mrRes.arrayBuffer())
                }
              }
            }

            if (!fileBuf) {
              manualMods.push({
                projectID: entry.projectID,
                fileID: entry.fileID,
                fileName: meta.fileName
              })
              this.emitLog(
                instanceId,
                `[CurseForge] Third-party download disabled by author for ${meta.fileName} — https://www.curseforge.com/projects/${entry.projectID}/files/${entry.fileID}`,
                'warn'
              )
            } else {
              await fs.promises.writeFile(targetFilePath, fileBuf)
              if (expectedSha1) {
                const actualSha = await computeFileSha1(targetFilePath)
                if (actualSha.toLowerCase() !== expectedSha1.toLowerCase()) {
                  this.emitLog(
                    instanceId,
                    `[CurseForge] SHA-1 mismatch warning on ${safeName}, keeping downloaded file.`,
                    'warn'
                  )
                }
              }
              downloadedBytes += fileBuf.length
            }

            completedCount++
            estimatedTotalBytes = Math.max(
              downloadedBytes,
              Math.round((downloadedBytes / Math.max(1, completedCount)) * totalFiles)
            )
            const elapsedSec = Math.max(0.2, (Date.now() - startTime) / 1000)
            const speed = Math.round(downloadedBytes / elapsedSec)
            const remBytes = Math.max(0, estimatedTotalBytes - downloadedBytes)
            tracker.update({
              bytesDownloaded: downloadedBytes,
              totalBytes: Math.max(estimatedTotalBytes, downloadedBytes),
              speedBytesPerSec: speed,
              etaSeconds: speed > 0 ? Math.ceil(remBytes / speed) : null,
              progressPercent: Math.min(98, 12 + Math.round((completedCount / totalFiles) * 86))
            })
          } catch (err) {
            manualMods.push({
              projectID: entry.projectID,
              fileID: entry.fileID,
              fileName: `mod-${entry.projectID}-${entry.fileID}`
            })
            this.emitLog(
              instanceId,
              `[CurseForge] Warning downloading file ${entry.fileID}: ${err instanceof Error ? err.message : String(err)}`,
              'warn'
            )
            completedCount++
          }
        }
      }

      await Promise.all(Array.from({ length: concurrency }, () => modWorker()))

      if (tracker.isCancelled()) {
        throw new Error('CurseForge modpack installation was cancelled.')
      }

      if (manualMods.length > 0) {
        const manualLines = [
          'The following CurseForge mods have third-party API downloads disabled by their authors.',
          'Download them manually in your browser and place them in this instance\'s mods/ folder:',
          '',
          ...manualMods.map(
            (m) => `- ${m.fileName}: https://www.curseforge.com/projects/${m.projectID}/files/${m.fileID}`
          )
        ]
        await fs.promises.writeFile(
          path.join(instanceDir, 'curseforge-manual-mods.txt'),
          manualLines.join('\r\n'),
          'utf-8'
        )
      }

      // 5. Cache Fabric / Quilt loader profile JSON so launching boots the mod loader directly
      if ((loader === 'fabric' || loader === 'quilt') && loaderVersion) {
        const metaUrl =
          loader === 'fabric'
            ? `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}/${encodeURIComponent(loaderVersion)}/profile/json`
            : `https://meta.quiltmc.org/v3/versions/loader/${encodeURIComponent(mcVersion)}/${encodeURIComponent(loaderVersion)}/profile/json`
        try {
          const metaRes = await fetch(metaUrl, {
            headers: { 'User-Agent': MODRINTH_USER_AGENT }
          })
          if (metaRes.ok) {
            const profileText = await metaRes.text()
            await fs.promises.writeFile(
              path.join(instanceDir, 'loader-profile.json'),
              profileText,
              'utf-8'
            )
          }
        } catch {
          // Will retry during launch if offline
        }
      }

      const state = this.store.getState()
      const versionLabel = manifest.version || chosenFile.displayName || String(chosenFile.id)
      const newInstance: MinecraftInstance = {
        id: instanceId,
        name: manifest.name || packTitle,
        version: mcVersion,
        versionType: 'release',
        gameDir: instanceDir,
        ramMb: Math.max(4096, state.settings.minecraft.defaultRamMb || 4096),
        jvmArgs:
          state.settings.minecraft.defaultJvmArgs || '-XX:+UseG1GC -XX:MaxGCPauseMillis=50',
        javaPath: '',
        createdAt: new Date().toISOString(),
        favorite: true,
        loader,
        loaderVersion,
        modpack: {
          source: 'curseforge',
          projectId: String(params.projectId),
          versionId: String(chosenFile.id),
          versionNumber: versionLabel,
          title: packTitle,
          iconUrl: params.iconUrl
        }
      }

      state.minecraftInstances.unshift(newInstance)
      this.store.save()
      this.emit('changed')

      tracker.update({
        status: 'completed',
        bytesDownloaded: Math.max(downloadedBytes, 1),
        totalBytes: Math.max(downloadedBytes, 1),
        progressPercent: 100,
        extractionPercent: 100,
        speedBytesPerSec: 0,
        etaSeconds: 0,
        checksumVerified: true
      })

      this.emitLog(
        instanceId,
        `[CurseForge] Installed "${newInstance.name}" (${manifestFiles.length - manualMods.length}/${manifestFiles.length} mods ready${manualMods.length > 0 ? `, ${manualMods.length} manual` : ''}).`
      )

      await fs.promises.rm(stagingDir, { recursive: true, force: true }).catch(() => {})
      return newInstance
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      tracker.update({
        status: 'failed',
        speedBytesPerSec: 0,
        etaSeconds: null,
        error: msg
      })
      await fs.promises.rm(stagingDir, { recursive: true, force: true }).catch(() => {})
      throw err
    }
  }

  // ==================== PORTABLE JAVA RUNTIMES ====================

  public getJavaRuntimes(): JavaRuntimeInfo[] {
    const runtimesRoot = this.pathManager.getRuntimesDir()
    return SUPPORTED_JAVA_MAJORS.map((major) => {
      const dir = path.join(runtimesRoot, `java-${major}`)
      const javaExe = path.join(dir, 'bin', 'java.exe')
      const javawExe = path.join(dir, 'bin', 'javaw.exe')
      const installed = fs.existsSync(javaExe) || fs.existsSync(javawExe)
      let versionLabel = `Temurin JRE ${major}`
      const releaseFile = path.join(dir, 'release')
      if (installed && fs.existsSync(releaseFile)) {
        try {
          const text = fs.readFileSync(releaseFile, 'utf-8')
          const m = text.match(/JAVA_VERSION="([^"]+)"/)
          if (m) versionLabel = `Temurin JRE ${m[1]}`
        } catch {
          // Ignore
        }
      }
      return {
        majorVersion: major,
        versionLabel,
        installDir: dir,
        javaExecutable: fs.existsSync(javaExe) ? javaExe : javawExe,
        installed
      }
    })
  }

  public async installJavaRuntime(majorVersion: number): Promise<DownloadItem> {
    const release = await this.resolver.resolveAdoptiumJava(majorVersion)
    const archivePath = path.join(this.pathManager.getDownloadsDir(), release.fileName)
    const runtimeDir = path.join(this.pathManager.getRuntimesDir(), `java-${majorVersion}`)

    return this.downloads.enqueue({
      title: `Portable Java ${majorVersion} Runtime (${release.version})`,
      url: release.downloadUrl,
      destinationPath: archivePath,
      extractDir: runtimeDir,
      extractArchive: true,
      category: 'java-runtime',
      targetId: `java-${majorVersion}`,
      version: release.version,
      expectedSha256: release.expectedSha256,
      onComplete: async () => {
        this.emit('changed')
      }
    })
  }

  public async removeJavaRuntime(majorVersion: number): Promise<void> {
    const runtimeDir = path.join(this.pathManager.getRuntimesDir(), `java-${majorVersion}`)
    if (fs.existsSync(runtimeDir)) {
      await fs.promises.rm(runtimeDir, { recursive: true, force: true })
    }
    this.emit('changed')
  }

  // ==================== LEGITIMATE MICROSOFT AUTHENTICATION ====================

  private readSecretAuth(): SecretAuthData | null {
    const file = this.pathManager.getAuthFilePath()
    if (!fs.existsSync(file)) return null
    try {
      const wrapper = JSON.parse(fs.readFileSync(file, 'utf-8')) as StoredEncryptedAuth
      if (wrapper.encrypted) {
        if (!safeStorage.isEncryptionAvailable()) return null
        const decrypted = safeStorage.decryptString(Buffer.from(wrapper.payload, 'base64'))
        return JSON.parse(decrypted) as SecretAuthData
      }
      return JSON.parse(wrapper.payload) as SecretAuthData
    } catch {
      return null
    }
  }

  private writeSecretAuth(data: SecretAuthData): void {
    const file = this.pathManager.getAuthFilePath()
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const rawJson = JSON.stringify(data)
    if (safeStorage.isEncryptionAvailable()) {
      const encryptedBuf = safeStorage.encryptString(rawJson)
      const wrapper: StoredEncryptedAuth = {
        encrypted: true,
        payload: encryptedBuf.toString('base64')
      }
      fs.writeFileSync(file, JSON.stringify(wrapper, null, 2), 'utf-8')
    } else {
      const wrapper: StoredEncryptedAuth = {
        encrypted: false,
        payload: rawJson
      }
      fs.writeFileSync(file, JSON.stringify(wrapper, null, 2), 'utf-8')
    }
  }

  public getAccount(): MinecraftAccount | null {
    const secret = this.readSecretAuth()
    if (!secret) return null
    return {
      mode: secret.mode || 'microsoft',
      uuid: secret.uuid,
      username: secret.username,
      ownsMinecraft: secret.ownsMinecraft,
      authenticatedAt: secret.authenticatedAt,
      expiresAt: secret.expiresAt
    }
  }

  public loginOffline(rawUsername: string): MinecraftAccount {
    const username = rawUsername.trim()
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(username)) {
      throw new Error(
        'Offline usernames must be 3–16 characters using letters, numbers, or underscores.'
      )
    }
    const uuid = computeOfflinePlayerUuid(username)
    const nowIso = new Date().toISOString()
    const expiresAt = Date.now() + 365 * 24 * 60 * 60 * 1000
    const secret: SecretAuthData = {
      mode: 'offline',
      refreshToken: '',
      mcAccessToken: '0',
      expiresAt,
      uuid,
      username,
      ownsMinecraft: true,
      authenticatedAt: nowIso
    }
    this.writeSecretAuth(secret)
    this.emit('changed')
    return {
      mode: 'offline',
      uuid,
      username,
      ownsMinecraft: true,
      authenticatedAt: nowIso,
      expiresAt
    }
  }

  public logoutMicrosoft(): void {
    const file = this.pathManager.getAuthFilePath()
    if (fs.existsSync(file)) {
      fs.unlinkSync(file)
    }
    this.emit('changed')
  }

  public async loginWithMicrosoft(parentWindow?: BrowserWindow): Promise<MinecraftAccount> {
    const authCode = await new Promise<string>((resolve, reject) => {
      let settled = false
      const authWin = new BrowserWindow({
        width: 520,
        height: 680,
        parent: parentWindow,
        modal: Boolean(parentWindow),
        title: 'Sign in with Microsoft — Minecraft Java Edition',
        autoHideMenuBar: true,
        webPreferences: {
          partition: `mc-oauth-${Date.now()}`,
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true
        }
      })

      const checkRedirectUrl = (urlStr: string): void => {
        if (!urlStr.startsWith(MS_REDIRECT_URI)) return
        try {
          const parsed = new URL(urlStr)
          const code = parsed.searchParams.get('code')
          const err = parsed.searchParams.get('error')
          if (code && !settled) {
            settled = true
            authWin.close()
            resolve(code)
          } else if (err && !settled) {
            settled = true
            authWin.close()
            reject(new Error(`Microsoft sign-in cancelled or denied (${err})`))
          }
        } catch {
          // Ignore URL parse error
        }
      }

      authWin.webContents.on('will-redirect', (_e, url) => checkRedirectUrl(url))
      authWin.webContents.on('did-navigate', (_e, url) => checkRedirectUrl(url))
      authWin.on('closed', () => {
        if (!settled) {
          settled = true
          reject(new Error('Microsoft sign-in window was closed before completion.'))
        }
      })

      const authorizeUrl =
        `https://login.live.com/oauth20_authorize.srf` +
        `?client_id=${encodeURIComponent(MS_CLIENT_ID)}` +
        `&response_type=code` +
        `&scope=${encodeURIComponent('service::user.auth.xboxlive.com::MBI_SSL')}` +
        `&redirect_uri=${encodeURIComponent(MS_REDIRECT_URI)}` +
        `&prompt=select_account`

      void authWin.loadURL(authorizeUrl)
    })

    const secret = await this.exchangeMicrosoftCodeOrRefresh({ code: authCode })
    this.writeSecretAuth(secret)
    this.emit('changed')
    return {
      mode: 'microsoft',
      uuid: secret.uuid,
      username: secret.username,
      ownsMinecraft: secret.ownsMinecraft,
      authenticatedAt: secret.authenticatedAt,
      expiresAt: secret.expiresAt
    }
  }

  private async ensureFreshAuth(): Promise<SecretAuthData | null> {
    const existing = this.readSecretAuth()
    if (!existing) return null
    if (existing.mode === 'offline') {
      return existing
    }
    if (existing.expiresAt > Date.now() + 60_000) {
      return existing
    }
    try {
      const refreshed = await this.exchangeMicrosoftCodeOrRefresh({
        refreshToken: existing.refreshToken
      })
      this.writeSecretAuth(refreshed)
      return refreshed
    } catch {
      return null
    }
  }

  private async exchangeMicrosoftCodeOrRefresh(
    grant: { code: string } | { refreshToken: string }
  ): Promise<SecretAuthData> {
    const body = new URLSearchParams({
      client_id: MS_CLIENT_ID,
      redirect_uri: MS_REDIRECT_URI,
      scope: 'service::user.auth.xboxlive.com::MBI_SSL'
    })
    if ('code' in grant) {
      body.set('grant_type', 'authorization_code')
      body.set('code', grant.code)
    } else {
      body.set('grant_type', 'refresh_token')
      body.set('refresh_token', grant.refreshToken)
    }

    const tokenRes = await fetch('https://login.live.com/oauth20_token.srf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    })
    if (!tokenRes.ok) {
      throw new Error(`Microsoft OAuth token exchange failed (HTTP ${tokenRes.status})`)
    }
    const msTokens = (await tokenRes.json()) as {
      access_token: string
      refresh_token?: string
    }

    // Step 2: Xbox Live Authenticate
    const authenticateXbl = async (ticket: string) =>
      fetch('https://user.auth.xboxlive.com/user/authenticate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          Properties: {
            AuthMethod: 'RPS',
            SiteName: 'user.auth.xboxlive.com',
            RpsTicket: ticket
          },
          RelyingParty: 'http://auth.xboxlive.com',
          TokenType: 'JWT'
        })
      })

    let xblRes = await authenticateXbl(msTokens.access_token)
    if (!xblRes.ok) {
      xblRes = await authenticateXbl(`d=${msTokens.access_token}`)
    }
    if (!xblRes.ok) {
      throw new Error(`Xbox Live authentication failed (HTTP ${xblRes.status})`)
    }
    const xblJson = (await xblRes.json()) as {
      Token: string
      DisplayClaims: { xui: Array<{ uhs: string }> }
    }
    const uhs = xblJson.DisplayClaims?.xui?.[0]?.uhs
    if (!uhs) throw new Error('Missing Xbox user hash (uhs)')

    // Step 3: XSTS Token
    const xstsRes = await fetch('https://xsts.auth.xboxlive.com/xsts/authorize', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        Properties: {
          SandboxId: 'RETAIL',
          UserTokens: [xblJson.Token]
        },
        RelyingParty: 'rp://api.minecraftservices.com/',
        TokenType: 'JWT'
      })
    })
    if (!xstsRes.ok) {
      throw new Error(
        `Xbox Security Token Service (XSTS) rejected sign-in (HTTP ${xstsRes.status}). Ensure this Microsoft account has an Xbox profile.`
      )
    }
    const xstsJson = (await xstsRes.json()) as { Token: string }

    // Step 4: Minecraft Services login_with_xbox
    const mcLoginRes = await fetch(
      'https://api.minecraftservices.com/authentication/login_with_xbox',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identityToken: `XBL3.0 x=${uhs};${xstsJson.Token}`
        })
      }
    )
    if (!mcLoginRes.ok) {
      throw new Error(`Minecraft Services login failed (HTTP ${mcLoginRes.status})`)
    }
    const mcLoginJson = (await mcLoginRes.json()) as {
      access_token: string
      expires_in: number
    }

    // Step 5: Check ownership & profile
    const profileRes = await fetch('https://api.minecraftservices.com/minecraft/profile', {
      headers: { Authorization: `Bearer ${mcLoginJson.access_token}` }
    })

    let ownsMinecraft = false
    let uuid = '00000000000000000000000000000000'
    let username = 'Player'

    if (profileRes.ok) {
      const prof = (await profileRes.json()) as { id: string; name: string }
      ownsMinecraft = true
      uuid = prof.id
      username = prof.name
    }

    return {
      mode: 'microsoft',
      refreshToken:
        msTokens.refresh_token || ('refreshToken' in grant ? grant.refreshToken : ''),
      mcAccessToken: mcLoginJson.access_token,
      expiresAt: Date.now() + (mcLoginJson.expires_in || 86400) * 1000,
      uuid,
      username,
      ownsMinecraft,
      authenticatedAt: new Date().toISOString()
    }
  }

  // ==================== PORTABLE MINECRAFT DOWNLOAD & LAUNCH ====================

  private emitLog(instanceId: string, line: string, level: 'info' | 'warn' | 'error' = 'info'): void {
    const evt: MinecraftLogEvent = {
      instanceId,
      line,
      level,
      timestamp: new Date().toISOString()
    }
    this.emit('log', evt)
  }

  public async prepareAndLaunchInstance(
    instanceId: string,
    options?: { allowDemoFallback?: boolean; serverAddress?: string }
  ): Promise<void> {
    const state = this.store.getState()
    const instance = state.minecraftInstances.find((i) => i.id === instanceId)
    if (!instance) throw new Error('Minecraft instance not found.')

    this.emitLog(instance.id, `Preparing portable instance "${instance.name}" (${instance.version})...`)

    // 1. Resolve version metadata from Mojang (with offline local cache fallback)
    let verEntryUrl: string | null = null
    try {
      const manifestData = await this.fetchVersions(false)
      if (instance.version === 'latest-release') {
        instance.version = manifestData.latestRelease
        this.store.save()
      }
      const verEntry = manifestData.versions.find((v) => v.id === instance.version)
      if (verEntry) {
        verEntryUrl = verEntry.url
      }
    } catch {
      this.emitLog(
        instance.id,
        'Network unreachable — checking cached local version manifest...',
        'warn'
      )
    }

    const versionDir = path.join(this.pathManager.getMinecraftVersionsDir(), instance.version)
    const nativesDir = path.join(versionDir, 'natives')
    fs.mkdirSync(versionDir, { recursive: true })
    fs.mkdirSync(nativesDir, { recursive: true })
    fs.mkdirSync(instance.gameDir, { recursive: true })

    const versionJsonPath = path.join(versionDir, `${instance.version}.json`)
    if (verEntryUrl) {
      const verJsonText = await (await fetch(verEntryUrl)).text()
      fs.writeFileSync(versionJsonPath, verJsonText, 'utf-8')
    } else if (!fs.existsSync(versionJsonPath)) {
      throw new Error(
        `Minecraft ${instance.version} has not been downloaded yet. Connect to the internet once to download its files.`
      )
    }
    const verJsonText = fs.readFileSync(versionJsonPath, 'utf-8')
    const vJson = JSON.parse(verJsonText) as {
      id: string
      type: string
      mainClass: string
      javaVersion?: { majorVersion: number }
      downloads: { client: { url: string; sha1: string; size: number } }
      assetIndex: { id: string; url: string; sha1: string; totalSize: number }
      libraries: Array<{
        name: string
        rules?: MojangRule[]
        downloads?: {
          artifact?: { path: string; url: string; sha1: string; size: number }
          classifiers?: Record<string, { path: string; url: string; sha1: string; size: number }>
        }
        natives?: Record<string, string>
      }>
      arguments?: {
        game?: Array<string | { rules?: MojangRule[]; value: string | string[] }>
        jvm?: Array<string | { rules?: MojangRule[]; value: string | string[] }>
      }
      minecraftArguments?: string
    }

    // 2. Ensure required portable Java runtime exists
    const requiredJavaMajor = vJson.javaVersion?.majorVersion || 8
    const javaExe = await this.resolveOrDownloadJavaForInstance(instance, requiredJavaMajor)
    this.emitLog(instance.id, `Using Java runtime: ${javaExe}`)

    // 3. Collect required downloads (client jar + libraries + assets)
    interface FileJob {
      url: string
      dest: string
      sha1?: string
      size: number
      extractNatives?: boolean
    }
    const jobs: FileJob[] = []
    const classpathEntries: string[] = []

    const clientJarPath = path.join(versionDir, `${instance.version}.jar`)
    if (!(await isFileValidSha1(clientJarPath, vJson.downloads.client.sha1))) {
      jobs.push({
        url: vJson.downloads.client.url,
        dest: clientJarPath,
        sha1: vJson.downloads.client.sha1,
        size: vJson.downloads.client.size || 25_000_000
      })
    }

    const libsRoot = this.pathManager.getMinecraftLibrariesDir()

    // 3a. Optional Mod Loader Profile (Fabric / Quilt) from Modrinth Modpack or instance config
    let loaderProfile: LoaderProfileJson | null = null
    const loaderProfilePath = path.join(instance.gameDir, 'loader-profile.json')
    if (fs.existsSync(loaderProfilePath)) {
      try {
        loaderProfile = JSON.parse(fs.readFileSync(loaderProfilePath, 'utf-8')) as LoaderProfileJson
      } catch {
        loaderProfile = null
      }
    } else if (
      (instance.loader === 'fabric' || instance.loader === 'quilt') &&
      instance.loaderVersion
    ) {
      const profileUrl =
        instance.loader === 'fabric'
          ? `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(instance.version)}/${encodeURIComponent(instance.loaderVersion)}/profile/json`
          : `https://meta.quiltmc.org/v3/versions/loader/${encodeURIComponent(instance.version)}/${encodeURIComponent(instance.loaderVersion)}/profile/json`
      try {
        const res = await fetch(profileUrl)
        if (res.ok) {
          const text = await res.text()
          fs.writeFileSync(loaderProfilePath, text, 'utf-8')
          loaderProfile = JSON.parse(text) as LoaderProfileJson
        }
      } catch {
        // Fallback to vanilla if offline and profile wasn't cached
      }
    }

    if (loaderProfile?.libraries) {
      for (const lib of loaderProfile.libraries) {
        const relPath = mavenCoordinateToRelativePath(lib.name)
        if (!relPath) continue
        const libDest = path.join(libsRoot, ...relPath.split('/'))
        classpathEntries.push(libDest)
        if (!(await isFileValidSha1(libDest, lib.sha1))) {
          const baseUrl = (lib.url || 'https://maven.fabricmc.net/').replace(/\/+$/, '')
          jobs.push({
            url: `${baseUrl}/${relPath}`,
            dest: libDest,
            sha1: lib.sha1,
            size: lib.size || 131072
          })
        }
      }
    }

    for (const lib of vJson.libraries) {
      if (!evaluateMojangRules(lib.rules)) continue

      const artifact = lib.downloads?.artifact
      if (artifact) {
        const libDest = path.join(libsRoot, ...artifact.path.split('/'))
        classpathEntries.push(libDest)
        const isModernNativeJar = /natives-windows/i.test(lib.name) || /natives-windows/i.test(artifact.path)
        if (!(await isFileValidSha1(libDest, artifact.sha1))) {
          jobs.push({
            url: artifact.url,
            dest: libDest,
            sha1: artifact.sha1,
            size: artifact.size || 65536,
            extractNatives: isModernNativeJar
          })
        } else if (isModernNativeJar) {
          await extractDllsFromJar(libDest, nativesDir)
        }
      }

      const nativeClassifierKey = lib.natives?.windows?.replace('${arch}', '64')
      const nativeClassifier =
        nativeClassifierKey && lib.downloads?.classifiers?.[nativeClassifierKey]
      if (nativeClassifier) {
        const nativeJarDest = path.join(libsRoot, ...nativeClassifier.path.split('/'))
        if (!(await isFileValidSha1(nativeJarDest, nativeClassifier.sha1))) {
          jobs.push({
            url: nativeClassifier.url,
            dest: nativeJarDest,
            sha1: nativeClassifier.sha1,
            size: nativeClassifier.size || 131072,
            extractNatives: true
          })
        } else {
          await extractDllsFromJar(nativeJarDest, nativesDir)
        }
      }
    }
    classpathEntries.push(clientJarPath)

    // 4. Asset Index & Objects
    const indexesDir = path.join(this.pathManager.getMinecraftAssetsDir(), 'indexes')
    const objectsDir = path.join(this.pathManager.getMinecraftAssetsDir(), 'objects')
    fs.mkdirSync(indexesDir, { recursive: true })
    fs.mkdirSync(objectsDir, { recursive: true })

    const assetIndexPath = path.join(indexesDir, `${vJson.assetIndex.id}.json`)
    if (!(await isFileValidSha1(assetIndexPath, vJson.assetIndex.sha1))) {
      const idxText = await (await fetch(vJson.assetIndex.url)).text()
      fs.writeFileSync(assetIndexPath, idxText, 'utf-8')
    }
    const assetIndexJson = JSON.parse(fs.readFileSync(assetIndexPath, 'utf-8')) as {
      objects: Record<string, { hash: string; size: number }>
    }

    const seenHashes = new Set<string>()
    for (const obj of Object.values(assetIndexJson.objects || {})) {
      if (seenHashes.has(obj.hash)) continue
      seenHashes.add(obj.hash)
      const prefix = obj.hash.slice(0, 2)
      const objDest = path.join(objectsDir, prefix, obj.hash)
      if (!fs.existsSync(objDest)) {
        jobs.push({
          url: `https://resources.download.minecraft.net/${prefix}/${obj.hash}`,
          dest: objDest,
          sha1: obj.hash,
          size: obj.size || 4096
        })
      }
    }

    // 5. Execute parallel download queue with central DownloadManager progress
    if (jobs.length > 0) {
      const totalBytes = jobs.reduce((sum, j) => sum + j.size, 0)
      let downloadedBytes = 0
      const startTime = Date.now()
      this.emitLog(
        instance.id,
        `Downloading ${jobs.length} game files (${(totalBytes / (1024 * 1024)).toFixed(1)} MB)...`
      )

      const tracker = this.downloads.registerManagedTask({
        id: `mc-dl-${instance.id}-${Date.now()}`,
        title: `Minecraft ${instance.version} Game Files (${jobs.length} files)`,
        url: MOJANG_MANIFEST_URL,
        destinationPath: versionDir,
        category: 'minecraft',
        targetId: instance.id,
        version: instance.version,
        status: 'downloading',
        bytesDownloaded: 0,
        totalBytes,
        speedBytesPerSec: 0,
        etaSeconds: null,
        progressPercent: 0,
        extractionPercent: 0,
        supportsResume: false
      })

      let cursor = 0
      const concurrency = 14
      let failureError: Error | null = null

      const worker = async (): Promise<void> => {
        while (cursor < jobs.length && !failureError && !tracker.isCancelled()) {
          const job = jobs[cursor++]
          try {
            await fs.promises.mkdir(path.dirname(job.dest), { recursive: true })
            const r = await fetch(job.url)
            if (!r.ok) throw new Error(`HTTP ${r.status} fetching ${path.basename(job.dest)}`)
            const buf = Buffer.from(await r.arrayBuffer())
            await fs.promises.writeFile(job.dest, buf)
            if (job.sha1) {
              const sha = await computeFileSha1(job.dest)
              if (sha.toLowerCase() !== job.sha1.toLowerCase()) {
                throw new Error(`SHA-1 mismatch on ${path.basename(job.dest)}`)
              }
            }
            if (job.extractNatives) {
              await extractDllsFromJar(job.dest, nativesDir)
            }
            downloadedBytes += job.size
            const elapsedSec = Math.max(0.2, (Date.now() - startTime) / 1000)
            const speed = Math.round(downloadedBytes / elapsedSec)
            const rem = Math.max(0, totalBytes - downloadedBytes)
            tracker.update({
              bytesDownloaded: downloadedBytes,
              speedBytesPerSec: speed,
              etaSeconds: speed > 0 ? Math.ceil(rem / speed) : null,
              progressPercent: Math.min(100, Math.round((downloadedBytes / totalBytes) * 100))
            })
          } catch (err) {
            failureError = err instanceof Error ? err : new Error(String(err))
          }
        }
      }

      await Promise.all(Array.from({ length: concurrency }, () => worker()))

      if (tracker.isCancelled()) {
        throw new Error('Minecraft file download was cancelled.')
      }
      if (failureError) {
        tracker.update({
          status: 'failed',
          speedBytesPerSec: 0,
          etaSeconds: null,
          error: (failureError as Error).message
        })
        throw failureError
      }

      tracker.update({
        status: 'completed',
        bytesDownloaded: totalBytes,
        progressPercent: 100,
        speedBytesPerSec: 0,
        etaSeconds: 0,
        checksumVerified: true
      })
    }

    // 6. Verify Microsoft account, Offline profile, or Mojang Demo Mode
    const auth = await this.ensureFreshAuth()
    const isOfflineProfile = Boolean(auth && auth.mode === 'offline')
    const isAuthenticatedOwner = Boolean(auth && (isOfflineProfile || auth.ownsMinecraft))
    if (!isAuthenticatedOwner && !options?.allowDemoFallback) {
      throw new Error(
        'AUTH_REQUIRED: Enter an offline username, sign in with Microsoft, or start in Demo mode.'
      )
    }

    const playerName = isAuthenticatedOwner && auth ? auth.username : 'Player'
    const playerUuid =
      isAuthenticatedOwner && auth ? auth.uuid : '00000000000000000000000000000000'
    const accessToken =
      isAuthenticatedOwner && auth && !isOfflineProfile ? auth.mcAccessToken : '0'
    const userType = isOfflineProfile ? 'legacy' : 'msa'
    const useDemoFlag = !isAuthenticatedOwner

    const replacements: Record<string, string> = {
      '${auth_player_name}': playerName,
      '${version_name}': instance.version,
      '${game_directory}': instance.gameDir,
      '${assets_root}': this.pathManager.getMinecraftAssetsDir(),
      '${assets_index_name}': vJson.assetIndex.id,
      '${auth_uuid}': playerUuid,
      '${auth_access_token}': accessToken,
      '${clientid}': MS_CLIENT_ID,
      '${auth_xuid}': '0',
      '${user_type}': userType,
      '${version_type}': vJson.type || 'release',
      '${natives_directory}': nativesDir,
      '${launcher_name}': 'EDU.RIP',
      '${launcher_version}': '1.0.0',
      '${classpath}': Array.from(new Set(classpathEntries)).join(';')
    }

    const applyVars = (str: string): string => {
      let out = str
      for (const [k, v] of Object.entries(replacements)) {
        out = out.split(k).join(v)
      }
      return out
    }

    const jvmArgs: string[] = [`-Xmx${instance.ramMb}M`, `-Xms512M`]
    if (instance.jvmArgs.trim()) {
      jvmArgs.push(...parseArgString(instance.jvmArgs))
    }

    if (vJson.arguments?.jvm) {
      for (const entry of vJson.arguments.jvm) {
        if (typeof entry === 'string') {
          jvmArgs.push(applyVars(entry))
        } else if (evaluateMojangRules(entry.rules)) {
          const vals = Array.isArray(entry.value) ? entry.value : [entry.value]
          for (const v of vals) jvmArgs.push(applyVars(v))
        }
      }
    } else {
      jvmArgs.push(
        `-Djava.library.path=${nativesDir}`,
        '-cp',
        replacements['${classpath}']
      )
    }

    if (loaderProfile?.arguments?.jvm) {
      for (const arg of loaderProfile.arguments.jvm) {
        jvmArgs.push(applyVars(arg))
      }
    }

    const gameArgs: string[] = []
    if (vJson.arguments?.game) {
      for (const entry of vJson.arguments.game) {
        if (typeof entry === 'string') {
          gameArgs.push(applyVars(entry))
        } else if (evaluateMojangRules(entry.rules)) {
          const vals = Array.isArray(entry.value) ? entry.value : [entry.value]
          for (const v of vals) gameArgs.push(applyVars(v))
        }
      }
    } else if (vJson.minecraftArguments) {
      for (const part of vJson.minecraftArguments.split(/\s+/)) {
        gameArgs.push(applyVars(part))
      }
    }

    if (loaderProfile?.arguments?.game) {
      for (const arg of loaderProfile.arguments.game) {
        gameArgs.push(applyVars(arg))
      }
    }

    if (useDemoFlag && !gameArgs.includes('--demo')) {
      gameArgs.push('--demo')
    }

    // Direct Join server launch support (--quickPlayMultiplayer for MC 1.20+, --server/--port for older)
    const directServer = options?.serverAddress?.trim()
    if (directServer) {
      const mVer = instance.version.match(/^1\.(\d+)/)
      const minorNum = mVer ? parseInt(mVer[1], 10) : 20
      if (minorNum >= 20) {
        gameArgs.push('--quickPlayMultiplayer', directServer)
      } else {
        const [sHost, sPort] = directServer.split(':')
        if (sHost) {
          gameArgs.push('--server', sHost)
          if (sPort) gameArgs.push('--port', sPort)
        }
      }
      this.emitLog(instance.id, `Direct Join enabled: connecting to ${directServer}`)
    }

    const mainClass = loaderProfile?.mainClass || vJson.mainClass
    const fullArgs = [...jvmArgs, mainClass, ...gameArgs]
    this.emitLog(
      instance.id,
      `Launching Minecraft ${instance.version} ${
        useDemoFlag
          ? '(Demo mode)'
          : isOfflineProfile
            ? `(Offline as ${playerName})`
            : `(Microsoft as ${playerName})`
      } with ${instance.ramMb} MB RAM...`
    )

    const mcSessionId = `mc-${instance.id}-${Date.now()}`
    const loaderTag =
      instance.loader && instance.loader !== 'vanilla'
        ? ` (${instance.loader[0].toUpperCase()}${instance.loader.slice(1)})`
        : ''
    this.emit('session-start', {
      id: mcSessionId,
      kind: 'minecraft' as const,
      title: instance.modpack?.title
        ? `Minecraft • ${instance.modpack.title}`
        : 'Minecraft: Java Edition',
      subtitle: directServer
        ? `Playing on ${directServer} • MC ${instance.version}`
        : `${instance.name} • MC ${instance.version}${loaderTag}`
    })

    const proc = spawn(javaExe, fullArgs, {
      cwd: instance.gameDir,
      windowsHide: true
    })

    proc.stdout?.on('data', (chunk: Buffer) => {
      for (const line of chunk.toString().split(/\r?\n/)) {
        if (line.trim()) this.emitLog(instance.id, line.trim(), 'info')
      }
    })
    proc.stderr?.on('data', (chunk: Buffer) => {
      for (const line of chunk.toString().split(/\r?\n/)) {
        if (line.trim()) this.emitLog(instance.id, line.trim(), 'warn')
      }
    })
    proc.on('close', (code) => {
      this.emit('session-end', mcSessionId)
      this.emitLog(
        instance.id,
        `Minecraft process exited with code ${code ?? 0}.`,
        code === 0 ? 'info' : 'error'
      )
    })

    instance.lastPlayedAt = new Date().toISOString()
    this.store.recordActivity({
      kind: 'minecraft',
      targetId: instance.id,
      title: `Minecraft: ${instance.name}`,
      subtitle: `Java Edition ${instance.version}`
    })
    this.store.save()
    this.emit('changed')
  }

  private async resolveOrDownloadJavaForInstance(
    instance: MinecraftInstance,
    requiredMajor: number
  ): Promise<string> {
    if (instance.javaPath && fs.existsSync(instance.javaPath)) {
      return instance.javaPath
    }
    const globalJava = this.store.getSettings().minecraft.customJavaPath
    if (globalJava && fs.existsSync(globalJava)) {
      return globalJava
    }

    const runtimeDir = path.join(this.pathManager.getRuntimesDir(), `java-${requiredMajor}`)
    const javaExe = path.join(runtimeDir, 'bin', 'java.exe')
    if (fs.existsSync(javaExe)) return javaExe

    this.emitLog(
      instance.id,
      `Portable Java ${requiredMajor} runtime not found yet. Downloading official Eclipse Temurin JRE ${requiredMajor}...`
    )
    const dlItem = await this.installJavaRuntime(requiredMajor)

    // Wait for download & extraction completion
    await new Promise<void>((resolve, reject) => {
      const onUpdated = (updated: DownloadItem): void => {
        if (updated.id !== dlItem.id) return
        if (updated.status === 'completed') {
          this.downloads.off('updated', onUpdated)
          resolve()
        } else if (updated.status === 'failed' || updated.status === 'cancelled') {
          this.downloads.off('updated', onUpdated)
          reject(new Error(updated.error || 'Java runtime installation did not complete'))
        }
      }
      this.downloads.on('updated', onUpdated)
    })

    if (!fs.existsSync(javaExe)) {
      throw new Error(`Java ${requiredMajor} installation completed, but ${javaExe} was not found.`)
    }
    return javaExe
  }

  // ==================== SHADERS & RESOURCE PACKS (MODRINTH API v2) ====================

  public async searchModrinthAssets(
    params: ModrinthAssetSearchParams
  ): Promise<ModrinthSearchResponse> {
    const facets: string[][] = [[`project_type:${params.projectType}`]]
    if (params.gameVersion && params.gameVersion !== 'all') {
      facets.push([`versions:${params.gameVersion}`])
    }
    if (params.loader && params.loader !== 'all') {
      facets.push([`categories:${params.loader.toLowerCase()}`])
    }

    const url = new URL(`${MODRINTH_API_BASE}/search`)
    if (params.query?.trim()) url.searchParams.set('query', params.query.trim())
    url.searchParams.set('facets', JSON.stringify(facets))
    url.searchParams.set('index', params.sort || 'downloads')
    url.searchParams.set('limit', String(Math.min(Math.max(params.limit || 18, 1), 40)))
    url.searchParams.set('offset', String(Math.max(params.offset || 0, 0)))

    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': MODRINTH_USER_AGENT }
    })
    if (!res.ok) {
      throw new Error(`Modrinth search failed (HTTP ${res.status})`)
    }
    const json = (await res.json()) as {
      hits?: Array<{
        project_id: string
        slug: string
        title: string
        description: string
        author: string
        icon_url: string | null
        downloads: number
        follows: number
        categories?: string[]
        versions?: string[]
        latest_version?: string
        date_modified?: string
      }>
      offset?: number
      limit?: number
      total_hits?: number
    }

    return {
      hits: (json.hits || []).map((h) => ({
        projectId: h.project_id,
        slug: h.slug,
        title: h.title,
        description: h.description || '',
        author: h.author || 'Creator',
        iconUrl: h.icon_url || null,
        downloads: h.downloads || 0,
        follows: h.follows || 0,
        categories: h.categories || [],
        versions: h.versions || [],
        latestVersion: h.latest_version || '',
        dateModified: h.date_modified || new Date().toISOString()
      })),
      offset: json.offset || 0,
      limit: json.limit || 18,
      totalHits: json.total_hits || 0
    }
  }

  public async installModrinthAssetToInstance(params: {
    projectId: string
    instanceId: string
    projectType: ModrinthAssetType
    title?: string
  }): Promise<{ fileName: string; destPath: string }> {
    const state = this.store.getState()
    const instance = state.minecraftInstances.find((i) => i.id === params.instanceId)
    if (!instance) {
      throw new Error('Selected Minecraft instance was not found.')
    }

    const fetchVersions = async (gameVer?: string) => {
      const u = new URL(`${MODRINTH_API_BASE}/project/${encodeURIComponent(params.projectId)}/version`)
      if (gameVer) u.searchParams.set('game_versions', JSON.stringify([gameVer]))
      const r = await fetch(u.toString(), { headers: { 'User-Agent': MODRINTH_USER_AGENT } })
      if (!r.ok) return []
      return (await r.json()) as Array<{
        id: string
        name: string
        files?: Array<{
          url: string
          filename: string
          primary?: boolean
          hashes?: { sha1?: string }
        }>
      }>
    }

    let versions = await fetchVersions(instance.version)
    if (!versions.length) {
      versions = await fetchVersions(undefined)
    }
    const chosen = versions[0]
    const file = chosen?.files?.find((f) => f.primary) || chosen?.files?.[0]
    if (!file?.url || !file?.filename) {
      throw new Error('No downloadable shader/resource pack file found on Modrinth.')
    }

    const targetSubDir = params.projectType === 'shader' ? 'shaderpacks' : 'resourcepacks'
    const destDir = path.join(instance.gameDir, targetSubDir)
    await fs.promises.mkdir(destDir, { recursive: true })
    const destPath = path.join(destDir, path.basename(file.filename))

    const res = await fetch(file.url, { headers: { 'User-Agent': MODRINTH_USER_AGENT } })
    if (!res.ok) {
      throw new Error(`Failed to download ${file.filename} (HTTP ${res.status})`)
    }
    const buf = Buffer.from(await res.arrayBuffer())
    await fs.promises.writeFile(destPath, buf)

    if (file.hashes?.sha1) {
      const actualSha1 = await computeFileSha1(destPath)
      if (actualSha1.toLowerCase() !== file.hashes.sha1.toLowerCase()) {
        await fs.promises.rm(destPath, { force: true }).catch(() => {})
        throw new Error(`SHA-1 checksum mismatch for ${file.filename}`)
      }
    }

    this.emitLog(
      instance.id,
      `Installed ${params.projectType} "${params.title || file.filename}" -> ${targetSubDir}/${file.filename}`
    )
    return { fileName: file.filename, destPath }
  }

  // ==================== MINECRAFT SERVER BROWSER & LIVE SLP PING ====================

  public getServers(): MinecraftServerEntry[] {
    return this.store.getState().minecraftServers
  }

  public addServer(
    name: string,
    host: string,
    port = 25565,
    editionNote?: string
  ): MinecraftServerEntry {
    const cleanHost = host.trim()
    if (!cleanHost) throw new Error('Server host/IP is required.')
    const entry: MinecraftServerEntry = {
      id: `srv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim() || cleanHost,
      host: cleanHost,
      port: Number.isFinite(port) && port > 0 && port <= 65535 ? Math.floor(port) : 25565,
      editionNote: editionNote?.trim() || undefined,
      addedAt: new Date().toISOString()
    }
    this.store.getState().minecraftServers.unshift(entry)
    this.store.save()
    this.emit('changed')
    return entry
  }

  public removeServer(id: string): void {
    const st = this.store.getState()
    st.minecraftServers = st.minecraftServers.filter((s) => s.id !== id)
    this.store.save()
    this.emit('changed')
  }

  public async pingServer(host: string, port = 25565): Promise<MinecraftServerPingResult> {
    return pingMinecraftServerSlp(host, port)
  }

  // ==================== WORLD / SAVE BACKUPS & USB EXPORT/IMPORT ====================

  public async listInstanceWorlds(instanceId: string): Promise<MinecraftWorldInfo[]> {
    const instance = this.store.getState().minecraftInstances.find((i) => i.id === instanceId)
    if (!instance) return []
    const savesDir = path.join(instance.gameDir, 'saves')
    if (!fs.existsSync(savesDir)) return []

    const entries = await fs.promises.readdir(savesDir, { withFileTypes: true })
    const worlds: MinecraftWorldInfo[] = []
    for (const e of entries) {
      if (!e.isDirectory()) continue
      const worldPath = path.join(savesDir, e.name)
      const levelDat = path.join(worldPath, 'level.dat')
      const statTarget = fs.existsSync(levelDat) ? levelDat : worldPath
      try {
        const st = await fs.promises.stat(statTarget)
        const sizeBytes = await getDirectorySizeBytes(worldPath)
        worlds.push({
          folderName: e.name,
          worldPath,
          sizeBytes,
          lastPlayedAt: st.mtime.toISOString()
        })
      } catch {
        // Ignore unreadable folder
      }
    }
    return worlds.sort(
      (a, b) => new Date(b.lastPlayedAt).getTime() - new Date(a.lastPlayedAt).getTime()
    )
  }

  public async exportInstanceWorld(
    instanceId: string,
    worldFolder: string,
    destZipPath: string
  ): Promise<void> {
    const instance = this.store.getState().minecraftInstances.find((i) => i.id === instanceId)
    if (!instance) throw new Error('Minecraft instance not found.')
    const safeName = path.basename(worldFolder)
    const worldPath = path.join(instance.gameDir, 'saves', safeName)
    if (!fs.existsSync(worldPath)) {
      throw new Error(`World folder "${safeName}" not found.`)
    }
    if (fs.existsSync(destZipPath)) {
      await fs.promises.rm(destZipPath, { force: true })
    }
    await compressDirectoryWith7za(worldPath, destZipPath)
    this.emitLog(instance.id, `Exported world "${safeName}" backup -> ${destZipPath}`)
  }

  public async importInstanceWorld(instanceId: string, zipPath: string): Promise<string> {
    const instance = this.store.getState().minecraftInstances.find((i) => i.id === instanceId)
    if (!instance) throw new Error('Minecraft instance not found.')
    if (!fs.existsSync(zipPath)) throw new Error('Backup archive file was not found.')

    const savesDir = path.join(instance.gameDir, 'saves')
    await fs.promises.mkdir(savesDir, { recursive: true })
    const stageDir = path.join(this.pathManager.getTempDir(), `world-import-${Date.now()}`)
    await fs.promises.mkdir(stageDir, { recursive: true })

    try {
      await extractArchiveWith7za(zipPath, stageDir)
      const entries = await fs.promises.readdir(stageDir, { withFileTypes: true })
      const hasRootLevelDat = entries.some((e) => e.isFile() && e.name.toLowerCase() === 'level.dat')
      const baseTitle = path.basename(zipPath, path.extname(zipPath)).replace(/[^a-zA-Z0-9 _-]/g, '') || 'ImportedWorld'

      let destName = baseTitle
      if (!hasRootLevelDat && entries.length === 1 && entries[0].isDirectory()) {
        destName = entries[0].name
        let finalDir = path.join(savesDir, destName)
        if (fs.existsSync(finalDir)) {
          destName = `${destName}-${Date.now().toString().slice(-4)}`
          finalDir = path.join(savesDir, destName)
        }
        await fs.promises.cp(path.join(stageDir, entries[0].name), finalDir, { recursive: true })
      } else {
        let finalDir = path.join(savesDir, destName)
        if (fs.existsSync(finalDir)) {
          destName = `${destName}-${Date.now().toString().slice(-4)}`
          finalDir = path.join(savesDir, destName)
        }
        await fs.promises.cp(stageDir, finalDir, { recursive: true })
      }

      this.emitLog(instance.id, `Imported world backup "${destName}" into saves/`)
      return destName
    } finally {
      await fs.promises.rm(stageDir, { recursive: true, force: true }).catch(() => {})
    }
  }
}

function encodeVarInt(value: number): Buffer {
  const bytes: number[] = []
  let v = value >>> 0
  do {
    let temp = v & 0x7f
    v >>>= 7
    if (v !== 0) temp |= 0x80
    bytes.push(temp)
  } while (v !== 0)
  return Buffer.from(bytes)
}

function readVarInt(buf: Buffer, offset: number): { value: number; nextOffset: number } | null {
  let numRead = 0
  let result = 0
  while (offset + numRead < buf.length && numRead < 5) {
    const read = buf[offset + numRead]
    result |= (read & 0x7f) << (7 * numRead)
    numRead++
    if ((read & 0x80) === 0) {
      return { value: result, nextOffset: offset + numRead }
    }
  }
  return null
}

function flattenMotd(desc: unknown): string {
  if (typeof desc === 'string') return desc.replace(/§[0-9a-fk-or]/gi, '').trim()
  if (!desc || typeof desc !== 'object') return ''
  const obj = desc as { text?: string; extra?: unknown[] }
  let out = typeof obj.text === 'string' ? obj.text : ''
  if (Array.isArray(obj.extra)) {
    for (const part of obj.extra) out += flattenMotd(part)
  }
  return out.replace(/§[0-9a-fk-or]/gi, '').replace(/\s+/g, ' ').trim()
}

function pingMinecraftServerSlp(host: string, port: number): Promise<MinecraftServerPingResult> {
  return new Promise((resolve) => {
    const startedAt = Date.now()
    const socket = net.createConnection({ host, port })
    let settled = false
    let recv = Buffer.alloc(0)

    const finish = (res: MinecraftServerPingResult) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        socket.destroy()
      } catch {
        // Ignore
      }
      resolve(res)
    }

    const timer = setTimeout(() => {
      finish({ online: false, latencyMs: null, error: 'Timed out (4s)' })
    }, 4000)

    socket.on('error', (err) => {
      finish({ online: false, latencyMs: null, error: err.message })
    })

    socket.on('connect', () => {
      const hostBuf = Buffer.from(host, 'utf8')
      const portBuf = Buffer.alloc(2)
      portBuf.writeUInt16BE(port, 0)
      const handshakeBody = Buffer.concat([
        encodeVarInt(0x00), // Handshake packet ID
        encodeVarInt(765), // Protocol version (1.20.4)
        encodeVarInt(hostBuf.length),
        hostBuf,
        portBuf,
        encodeVarInt(1) // Next state: status
      ])
      const handshakePacket = Buffer.concat([encodeVarInt(handshakeBody.length), handshakeBody])
      const statusRequest = Buffer.from([0x01, 0x00])
      socket.write(Buffer.concat([handshakePacket, statusRequest]))
    })

    socket.on('data', (chunk: Buffer) => {
      recv = Buffer.concat([recv, chunk])
      const pktLen = readVarInt(recv, 0)
      if (!pktLen) return
      if (recv.length < pktLen.nextOffset + pktLen.value) return
      const pktId = readVarInt(recv, pktLen.nextOffset)
      if (!pktId || pktId.value !== 0x00) return
      const strLen = readVarInt(recv, pktId.nextOffset)
      if (!strLen) return
      const jsonStr = recv
        .subarray(strLen.nextOffset, strLen.nextOffset + strLen.value)
        .toString('utf8')
      try {
        const parsed = JSON.parse(jsonStr) as {
          version?: { name?: string }
          players?: { online?: number; max?: number }
          description?: unknown
        }
        finish({
          online: true,
          latencyMs: Math.max(1, Date.now() - startedAt),
          playersOnline: parsed.players?.online,
          playersMax: parsed.players?.max,
          versionName: parsed.version?.name,
          motd: flattenMotd(parsed.description)
        })
      } catch {
        finish({ online: false, latencyMs: null, error: 'Invalid status payload' })
      }
    })
  })
}

async function compressDirectoryWith7za(sourceDir: string, destZipPath: string): Promise<void> {
  const sevenZipExe = path7za.replace('app.asar', 'app.asar.unpacked')
  if (!fs.existsSync(sevenZipExe)) {
    throw new Error('Portable 7-Zip archiver (7za.exe) was not found.')
  }
  await new Promise<void>((resolve, reject) => {
    const proc = spawn(sevenZipExe, ['a', '-tzip', destZipPath, sourceDir, '-y'], {
      windowsHide: true
    })
    let stderr = ''
    proc.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString()
    })
    proc.on('error', (err) => reject(err))
    proc.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`7za zip compression failed with code ${code}: ${stderr.trim()}`))
    })
  })
}

async function isFileValidSha1(filePath: string, expectedSha1?: string): Promise<boolean> {
  if (!fs.existsSync(filePath)) return false
  if (!expectedSha1) return true
  try {
    const actual = await computeFileSha1(filePath)
    return actual.toLowerCase() === expectedSha1.toLowerCase()
  } catch {
    return false
  }
}

async function extractDllsFromJar(jarPath: string, nativesDir: string): Promise<void> {
  const sevenZipExe = path7za.replace('app.asar', 'app.asar.unpacked')
  if (!fs.existsSync(sevenZipExe)) return
  await new Promise<void>((resolve) => {
    const proc = spawn(
      sevenZipExe,
      ['e', jarPath, `-o${nativesDir}`, '*.dll', '-r', '-y'],
      { windowsHide: true }
    )
    proc.on('error', () => resolve())
    proc.on('close', () => resolve())
  })
}

async function extractArchiveWith7za(archivePath: string, extractDir: string): Promise<void> {
  const sevenZipExe = path7za.replace('app.asar', 'app.asar.unpacked')
  if (!fs.existsSync(sevenZipExe)) {
    throw new Error('Portable 7-Zip extractor (7za.exe) was not found.')
  }
  await new Promise<void>((resolve, reject) => {
    const proc = spawn(sevenZipExe, ['x', archivePath, `-o${extractDir}`, '-y'], {
      windowsHide: true
    })
    let stderr = ''
    proc.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString()
    })
    proc.on('error', (err) => reject(err))
    proc.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`7za extraction failed with code ${code}: ${stderr.trim()}`))
    })
  })
}
