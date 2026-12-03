import {
  Archive,
  Box,
  Code2,
  Compass,
  Disc,
  FileArchive,
  Gamepad2,
  Globe,
  MessageSquare,
  PlaySquare,
  Rocket,
  TrainFront,
  Trophy,
  Tv,
  Video
} from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'
import type { MinecraftAuthMode } from '@shared/types'

/**
 * Architectural Isometric Prism Emblem for EDU.RIP.
 * Three precision-cut geometric facets (Polar Alabaster, Smoked Silver, and Glacier Signal)
 * housed in a dark smoked-glass squircle with a 1px specular top edge.
 */
export const EduRipMark: React.FC<{ size?: number }> = ({ size = 26 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="shrink-0 select-none"
  >
    {/* Smoked glass squircle housing */}
    <rect
      x="1.5"
      y="1.5"
      width="29"
      height="29"
      rx="7.5"
      fill="var(--bg-elevated)"
      stroke="var(--border-strong)"
      strokeWidth="1.25"
    />
    {/* Top specular edge */}
    <path
      d="M8.5 2.25H23.5"
      stroke="rgba(255, 255, 255, 0.24)"
      strokeWidth="1"
      strokeLinecap="round"
    />
    {/* Isometric Top Facet (Polar Alabaster) */}
    <path
      d="M16 6.2L24.6 11.1L16 16L7.4 11.1L16 6.2Z"
      fill="var(--text-primary)"
    />
    {/* Isometric Left Facet (Architectural Pewter) */}
    <path
      d="M7.4 11.1L16 16V25.8L7.4 20.9V11.1Z"
      fill="var(--text-secondary)"
      opacity="0.72"
    />
    {/* Isometric Right Slotted Facet (Signal Accent) */}
    <path
      d="M16 16L24.6 11.1V14.7L19.2 17.8V19.9L24.6 16.8V20.9L16 25.8V16Z"
      fill="var(--signal-transfer)"
    />
  </svg>
)

function resolveMcHeadsIdentifier(
  username: string,
  uuid?: string,
  authMode?: MinecraftAuthMode
): string | null {
  if (authMode === 'microsoft' && uuid && /^[0-9a-fA-F-]{32,36}$/.test(uuid)) {
    return uuid.replace(/-/g, '')
  }
  const trimmed = username.trim()
  if (/^[a-zA-Z0-9_]{3,16}$/.test(trimmed)) {
    return trimmed
  }
  return null
}

/**
 * Fetches a real Minecraft player skin head (with 3D hat layer) from mc-heads.net,
 * falling back cleanly to a deterministic offline pixel-art head when offline.
 */
export const VoxelAvatar: React.FC<{
  username: string
  uuid?: string
  authMode?: MinecraftAuthMode
  size?: number
  debounceMs?: number
}> = ({ username, uuid, authMode, size = 34, debounceMs = 0 }) => {
  const immediateId = resolveMcHeadsIdentifier(username, uuid, authMode)
  const [debouncedId, setDebouncedId] = useState<string | null>(immediateId)
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null)
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)

  useEffect(() => {
    if (debounceMs <= 0) {
      setDebouncedId(immediateId)
      return
    }
    const timer = window.setTimeout(() => {
      setDebouncedId(immediateId)
    }, debounceMs)
    return () => window.clearTimeout(timer)
  }, [immediateId, debounceMs])

  const activeIdentifier = debounceMs > 0 ? debouncedId : immediateId
  const headUrl = activeIdentifier
    ? `https://mc-heads.net/avatar/${encodeURIComponent(activeIdentifier)}/64`
    : null

  useEffect(() => {
    if (headUrl && imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoadedUrl(headUrl)
    }
  }, [headUrl])

  // Deterministic offline fallback tint from username characters
  let hash = 0
  for (let i = 0; i < username.length; i++) {
    hash = (hash * 31 + username.charCodeAt(i)) | 0
  }
  const palettes = [
    { hair: '#3B2818', skin: '#D79B74', eye: '#FF6B2B' },
    { hair: '#1F2937', skin: '#E0AC8B', eye: '#38BDF8' },
    { hair: '#582F0E', skin: '#C6865C', eye: '#34D399' },
    { hair: '#4A1D24', skin: '#E5B899', eye: '#F59E0B' }
  ]
  const pal = palettes[Math.abs(hash) % palettes.length]
  const showRemote = Boolean(headUrl && failedUrl !== headUrl)
  const isRemoteLoaded = Boolean(showRemote && loadedUrl === headUrl)

  return (
    <div
      style={{ width: size, height: size }}
      className="rounded-md border border-[var(--border-strong)] overflow-hidden relative shrink-0 bg-[var(--bg-base)] select-none"
    >
      {!isRemoteLoaded && (
        <svg
          width={size}
          height={size}
          viewBox="0 0 8 8"
          shapeRendering="crispEdges"
          className="w-full h-full block"
        >
          <rect width="8" height="8" fill={pal.skin} />
          <rect x="0" y="0" width="8" height="2" fill={pal.hair} />
          <rect x="0" y="2" width="1" height="2" fill={pal.hair} />
          <rect x="7" y="2" width="1" height="2" fill={pal.hair} />
          <rect x="1" y="4" width="1" height="1" fill="#FFFFFF" />
          <rect x="2" y="4" width="1" height="1" fill={pal.eye} />
          <rect x="5" y="4" width="1" height="1" fill={pal.eye} />
          <rect x="6" y="4" width="1" height="1" fill="#FFFFFF" />
          <rect x="3" y="6" width="2" height="1" fill="#7C4A32" />
        </svg>
      )}
      {showRemote && headUrl && (
        <img
          ref={imgRef}
          src={headUrl}
          alt={`${username} Minecraft skin head`}
          width={size}
          height={size}
          referrerPolicy="no-referrer"
          onLoad={() => setLoadedUrl(headUrl)}
          onError={() => setFailedUrl(headUrl)}
          style={{ imageRendering: 'pixelated' }}
          className={`w-full h-full object-cover block ${
            isRemoteLoaded ? 'opacity-100' : 'opacity-0 absolute inset-0'
          }`}
        />
      )}
    </div>
  )
}

export const ItemBadgeIcon: React.FC<{
  iconKey: string
  accentColor: string
  size?: 'sm' | 'md' | 'lg'
}> = ({ iconKey, accentColor, size = 'md' }) => {
  const dims =
    size === 'sm'
      ? 'w-8 h-8 rounded-md'
      : size === 'lg'
        ? 'w-12 h-12 rounded-lg'
        : 'w-10 h-10 rounded-lg'
  const iconPx = size === 'sm' ? 16 : size === 'lg' ? 22 : 19

  const renderGlyph = () => {
    switch (iconKey) {
      case 'epic':
        return (
          <svg
            width={iconPx}
            height={iconPx}
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M4.5 2.75H19.5C20.05 2.75 20.5 3.2 20.5 3.75V16.65C20.5 17.13 20.22 17.56 19.79 17.76L12.42 21.18C12.15 21.31 11.85 21.31 11.58 21.18L4.21 17.76C3.78 17.56 3.5 17.13 3.5 16.65V3.75C3.5 3.2 3.95 2.75 4.5 2.75Z"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
            <path
              d="M8.5 7H15.5M8.5 10.75H14M8.5 14.5H15.5M8.5 7V14.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )
      case 'roblox':
        return (
          <svg
            width={iconPx}
            height={iconPx}
            viewBox="0 0 24 24"
            fill="currentColor"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M6.05 2.45L21.55 6.05L17.95 21.55L2.45 17.95L6.05 2.45ZM10.42 9.48L14.52 10.42L13.58 14.52L9.48 13.58L10.42 9.48Z"
            />
          </svg>
        )
      case 'minecraft':
        return <Box size={iconPx} strokeWidth={2} />
      case 'kart':
        return <Trophy size={iconPx} strokeWidth={2} />
      case 'train':
        return <TrainFront size={iconPx} strokeWidth={2} />
      case 'voxel':
        return <Box size={iconPx} strokeWidth={2} />
      case 'penguin':
        return <Compass size={iconPx} strokeWidth={2} />
      case 'rocket':
        return <Rocket size={iconPx} strokeWidth={2} />
      case 'discord':
        return <MessageSquare size={iconPx} strokeWidth={2} />
      case 'vlc':
        return <PlaySquare size={iconPx} strokeWidth={2} />
      case 'archive':
        return <FileArchive size={iconPx} strokeWidth={2} />
      case 'video':
        return <Video size={iconPx} strokeWidth={2} />
      case 'code':
        return <Code2 size={iconPx} strokeWidth={2} />
      case 'youtube':
        return <Tv size={iconPx} strokeWidth={2} />
      case 'web':
        return <Globe size={iconPx} strokeWidth={2} />
      case 'disc':
        return <Disc size={iconPx} strokeWidth={2} />
      case 'zip':
        return <Archive size={iconPx} strokeWidth={2} />
      default:
        return <Gamepad2 size={iconPx} strokeWidth={2} />
    }
  }

  return (
    <div
      className={`${dims} flex items-center justify-center shrink-0 border transition-colors`}
      style={{
        backgroundColor: `${accentColor}16`,
        borderColor: `${accentColor}38`,
        color: 'var(--text-primary)',
        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.1)'
      }}
    >
      {renderGlyph()}
    </div>
  )
}
