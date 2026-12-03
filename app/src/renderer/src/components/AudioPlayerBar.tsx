import {
  FolderPlus,
  Headphones,
  Music2,
  Pause,
  Play,
  Radio,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X
} from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'
import { RADIO_STATIONS } from '@shared/catalog'
import type { AppLanguage, AudioPlayerSettings, LocalAudioTrack } from '@shared/types'

interface Props {
  language: AppLanguage
  audioSettings: AudioPlayerSettings
  stealthMuted: boolean
  drawerOpen: boolean
  onCloseDrawer: () => void
  onUpdateAudio: (next: AudioPlayerSettings) => void
  onNotify: (msg: string, kind?: 'info' | 'error') => void
  onPlayingStateChange?: (state: { isPlaying: boolean; label: string }) => void
}

type ActiveSource =
  | { kind: 'radio'; id: string }
  | { kind: 'local'; track: LocalAudioTrack }

export const AudioPlayerBar: React.FC<Props> = ({
  language,
  audioSettings,
  stealthMuted,
  drawerOpen,
  onCloseDrawer,
  onUpdateAudio,
  onNotify,
  onPlayingStateChange
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [source, setSource] = useState<ActiveSource>(() => ({
    kind: 'radio',
    id: audioSettings.lastStationId || RADIO_STATIONS[0].id
  }))
  const [isPlaying, setIsPlaying] = useState(false)
  const [isBuffering, setIsBuffering] = useState(false)
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(
    typeof audioSettings.volume === 'number' ? audioSettings.volume : 0.55
  )

  const localTracks = audioSettings.localTracks || []

  const activeStation =
    source.kind === 'radio'
      ? RADIO_STATIONS.find((s) => s.id === source.id) || RADIO_STATIONS[0]
      : null

  const activeLabel =
    source.kind === 'radio'
      ? activeStation?.name || 'Radio'
      : source.track.title

  const activeSub =
    source.kind === 'radio'
      ? activeStation?.genre || 'Internet Radio'
      : language === 'pt-PT'
        ? 'Ficheiro Local'
        : 'Local Audio Track'

  const activeUrl =
    source.kind === 'radio'
      ? activeStation?.streamUrl || ''
      : `edurip-local://file?path=${encodeURIComponent(source.track.filePath)}`

  useEffect(() => {
    onPlayingStateChange?.({ isPlaying, label: activeLabel })
  }, [isPlaying, activeLabel, onPlayingStateChange])

  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    el.volume = Math.max(0, Math.min(1, volume))
    el.muted = muted || stealthMuted
  }, [volume, muted, stealthMuted])

  const startPlayback = async (nextSource?: ActiveSource) => {
    const target = nextSource || source
    const el = audioRef.current
    if (!el) return

    const url =
      target.kind === 'radio'
        ? (RADIO_STATIONS.find((s) => s.id === target.id) || RADIO_STATIONS[0]).streamUrl
        : `edurip-local://file?path=${encodeURIComponent(target.track.filePath)}`

    if (nextSource) {
      setSource(nextSource)
      if (nextSource.kind === 'radio') {
        onUpdateAudio({ ...audioSettings, lastStationId: nextSource.id, volume })
      }
    }

    setIsBuffering(true)
    try {
      if (el.src !== url) {
        el.src = url
        el.load()
      }
      await el.play()
      setIsPlaying(true)
    } catch (err) {
      setIsPlaying(false)
      onNotify(
        err instanceof Error
          ? `Audio stream error: ${err.message}`
          : 'Could not start audio stream',
        'error'
      )
    } finally {
      setIsBuffering(false)
    }
  }

  const togglePlay = () => {
    const el = audioRef.current
    if (!el) return
    if (isPlaying) {
      el.pause()
      setIsPlaying(false)
    } else {
      void startPlayback()
    }
  }

  const stepTrack = (delta: number) => {
    if (source.kind === 'radio') {
      const idx = RADIO_STATIONS.findIndex((s) => s.id === source.id)
      const next = RADIO_STATIONS[(idx + delta + RADIO_STATIONS.length) % RADIO_STATIONS.length]
      void startPlayback({ kind: 'radio', id: next.id })
    } else if (localTracks.length > 0) {
      const idx = localTracks.findIndex((t) => t.id === source.track.id)
      const next = localTracks[(idx + delta + localTracks.length) % localTracks.length]
      void startPlayback({ kind: 'local', track: next })
    }
  }

  const handleAddLocalTracks = async () => {
    try {
      const nextTracks = await window.edurip.audio.pickLocalTracks()
      if (nextTracks.length > 0) {
        onUpdateAudio({ ...audioSettings, localTracks: nextTracks, volume })
        const newest = nextTracks[nextTracks.length - 1]
        void startPlayback({ kind: 'local', track: newest })
        onNotify(
          language === 'pt-PT'
            ? `${nextTracks.length} faixas na biblioteca de áudio.`
            : `${nextTracks.length} local track(s) in your audio deck.`
        )
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err), 'error')
    }
  }

  const handleRemoveLocalTrack = (trackId: string) => {
    const nextTracks = localTracks.filter((t) => t.id !== trackId)
    onUpdateAudio({ ...audioSettings, localTracks: nextTracks, volume })
    if (source.kind === 'local' && source.track.id === trackId) {
      audioRef.current?.pause()
      setIsPlaying(false)
      setSource({ kind: 'radio', id: RADIO_STATIONS[0].id })
    }
  }

  return (
    <>
      {/* Persistent hidden audio element so playback continues seamlessly across every view */}
      <audio
        ref={audioRef}
        src={activeUrl || undefined}
        preload="none"
        onEnded={() => {
          if (source.kind === 'local' && localTracks.length > 1) {
            stepTrack(1)
          } else {
            setIsPlaying(false)
          }
        }}
        onError={() => {
          setIsBuffering(false)
          setIsPlaying(false)
        }}
      />

      {drawerOpen && (
        <div
          className="fixed bottom-4 right-4 z-50 w-[370px] max-w-[calc(100vw-2rem)] rounded-2xl hub-surface border border-[var(--border-strong)] shadow-2xl p-4 space-y-3.5 animate-view-in"
          style={{ backdropFilter: 'blur(34px) saturate(190%)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Headphones size={16} style={{ color: 'var(--signal-transfer)' }} />
              <span className="font-display font-bold text-sm">
                {language === 'pt-PT' ? 'Leitor de Áudio Portátil' : 'Portable Audio Deck'}
              </span>
            </div>
            <button
              type="button"
              onClick={onCloseDrawer}
              className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>

          {/* Now Playing Console */}
          <div className="hub-recessed rounded-xl p-3 border border-[var(--border-subtle)] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${isPlaying && !stealthMuted ? 'animate-pulse' : ''}`}
                    style={{
                      backgroundColor: isPlaying
                        ? activeStation?.accentColor || 'var(--signal-ready)'
                        : 'var(--text-muted)'
                    }}
                  />
                  <span className="font-display font-bold text-sm truncate">{activeLabel}</span>
                </div>
                <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                  {isBuffering ? 'Buffering stream...' : activeSub}
                  {stealthMuted ? ' • MUTED (BOSS KEY)' : ''}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => stepTrack(-1)}
                  className="hub-btn-secondary p-1.5 rounded-lg cursor-pointer"
                  title="Previous"
                >
                  <SkipBack size={13} />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  className="hub-btn-primary p-2 rounded-lg cursor-pointer"
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                </button>
                <button
                  type="button"
                  onClick={() => stepTrack(1)}
                  className="hub-btn-secondary p-1.5 rounded-lg cursor-pointer"
                  title="Next"
                >
                  <SkipForward size={13} />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {muted || volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const v = parseFloat(e.target.value)
                  setMuted(false)
                  setVolume(v)
                  onUpdateAudio({ ...audioSettings, volume: v })
                }}
                className="flex-1 accent-[var(--accent)] h-1.5 cursor-pointer"
              />
              <span className="font-mono-tech text-[10px] text-[var(--text-muted)] w-8 text-right">
                {Math.round((muted ? 0 : volume) * 100)}%
              </span>
            </div>
          </div>

          {/* Live Radio Stations */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-secondary)]">
              <span className="flex items-center gap-1.5">
                <Radio size={12} />
                {language === 'pt-PT' ? 'Estações Lo-Fi & Gaming (Sem Anúncios)' : 'Ad-Free Focus & Gaming Radio'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1.5 max-h-[160px] overflow-y-auto pr-0.5">
              {RADIO_STATIONS.map((st) => {
                const selected = source.kind === 'radio' && source.id === st.id
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => void startPlayback({ kind: 'radio', id: st.id })}
                    className={`w-full px-2.5 py-2 rounded-lg text-left border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: st.accentColor }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{st.name}</div>
                        <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate">
                          {st.genre}
                        </div>
                      </div>
                    </div>
                    {selected && isPlaying && (
                      <span className="font-mono-tech text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                        LIVE
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Local MP3/FLAC/OGG Playlist */}
          <div className="space-y-1.5 pt-1 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
                <Music2 size={12} />
                {language === 'pt-PT' ? 'Faixas Locais (MP3/WAV/FLAC)' : 'Local Audio Tracks (MP3/WAV/FLAC)'}
              </span>
              <button
                type="button"
                onClick={() => void handleAddLocalTracks()}
                className="hub-btn-secondary px-2 py-1 rounded-md text-[11px] flex items-center gap-1 cursor-pointer"
              >
                <FolderPlus size={11} />
                <span>{language === 'pt-PT' ? 'Adicionar' : 'Add MP3'}</span>
              </button>
            </div>
            {localTracks.length === 0 ? (
              <p className="text-[11px] text-[var(--text-muted)]">
                {language === 'pt-PT'
                  ? 'Adicione músicas do PC ou pen USB para tocar em segundo plano.'
                  : 'Add local tracks from your PC or USB stick to play while gaming.'}
              </p>
            ) : (
              <div className="space-y-1 max-h-[115px] overflow-y-auto pr-0.5">
                {localTracks.map((trk) => {
                  const selected = source.kind === 'local' && source.track.id === trk.id
                  return (
                    <div
                      key={trk.id}
                      className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2 ${
                        selected
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void startPlayback({ kind: 'local', track: trk })}
                        className="flex-1 text-left text-xs truncate cursor-pointer"
                      >
                        {trk.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveLocalTrack(trk.id)}
                        className="p-1 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                        title="Remove"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
