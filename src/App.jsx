import { useState, useEffect, useRef, useCallback } from 'react'

const BUILT_IN_TRACKS = [
  {
    id: 'builtin-1',
    title: 'Midnight Lo-Fi',
    artist: 'Synthwave Studio',
    album: 'Late Night Coding',
    duration: 135,
    bpm: 78,
    color: '#6366f1',
    notes: [261.63, 311.13, 392.0, 466.16, 392.0, 311.13], // Cm7
    waveform: 'triangle',
  },
  {
    id: 'builtin-2',
    title: 'Neon Pulse',
    artist: 'Cybernetic',
    album: 'Digital Horizon',
    duration: 160,
    bpm: 118,
    color: '#ec4899',
    notes: [220.0, 261.63, 329.63, 440.0, 329.63, 261.63], // Am
    waveform: 'sawtooth',
  },
  {
    id: 'builtin-3',
    title: 'Ambient Drift',
    artist: 'Aether',
    album: 'Deep Space',
    duration: 180,
    bpm: 64,
    color: '#14b8a6',
    notes: [196.0, 246.94, 293.66, 392.0, 293.66, 246.94], // Gmaj
    waveform: 'sine',
  },
  {
    id: 'builtin-4',
    title: 'Solaris Arp',
    artist: 'Horizon',
    album: 'Golden Hour',
    duration: 148,
    bpm: 105,
    color: '#f59e0b',
    notes: [293.66, 349.23, 440.0, 523.25, 440.0, 349.23], // Dm7
    waveform: 'triangle',
  },
]

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export default function App() {
  const [tracks, setTracks] = useState(BUILT_IN_TRACKS)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(BUILT_IN_TRACKS[0].duration)
  const [volume, setVolume] = useState(0.75)
  const [isMuted, setIsMuted] = useState(false)
  const [isShuffle, setIsShuffle] = useState(false)
  const [repeatMode, setRepeatMode] = useState('all') // 'off' | 'all' | 'one'
  const [favorites, setFavorites] = useState(() => new Set(['builtin-1']))
  const [searchQuery, setSearchQuery] = useState('')
  const [filterTab, setFilterTab] = useState('all') // 'all' | 'favorites'
  const [visualizerBars, setVisualizerBars] = useState(() => Array(24).fill(12))

  const audioRef = useRef(null)
  const audioCtxRef = useRef(null)
  const gainNodeRef = useRef(null)
  const synthTimerRef = useRef(null)
  const progressTimerRef = useRef(null)
  const fileInputRef = useRef(null)
  const noteStepRef = useRef(0)

  const currentTrack = tracks[currentIndex] || tracks[0]

  const stopSynth = useCallback(() => {
    if (synthTimerRef.current) {
      clearInterval(synthTimerRef.current)
      synthTimerRef.current = null
    }
  }, [])

  const stopProgressTimer = useCallback(() => {
    if (progressTimerRef.current) {
      clearInterval(progressTimerRef.current)
      progressTimerRef.current = null
    }
  }, [])

  const ensureAudioContext = useCallback(() => {
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      audioCtxRef.current = new AudioCtx()
      gainNodeRef.current = audioCtxRef.current.createGain()
      gainNodeRef.current.connect(audioCtxRef.current.destination)
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume()
    }
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = isMuted ? 0 : volume * 0.25
    }
  }, [isMuted, volume])

  const playSynthNote = useCallback(
    (track) => {
      ensureAudioContext()
      const ctx = audioCtxRef.current
      const masterGain = gainNodeRef.current
      if (!ctx || !masterGain) return

      const notes = track.notes || [261.63, 329.63, 392.0]
      const freq = notes[noteStepRef.current % notes.length]
      noteStepRef.current += 1

      const osc = ctx.createOscillator()
      const noteGain = ctx.createGain()
      const filter = ctx.createBiquadFilter()

      osc.type = track.waveform || 'sine'
      osc.frequency.setValueAtTime(freq, ctx.currentTime)

      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(1200, ctx.currentTime)

      const now = ctx.currentTime
      noteGain.gain.setValueAtTime(0.001, now)
      noteGain.gain.exponentialRampToValueAtTime(0.4, now + 0.06)
      noteGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55)

      osc.connect(filter)
      filter.connect(noteGain)
      noteGain.connect(masterGain)

      osc.start(now)
      osc.stop(now + 0.6)
    },
    [ensureAudioContext]
  )

  const handleNext = useCallback(() => {
    if (tracks.length === 0) return
    if (repeatMode === 'one') {
      setCurrentTime(0)
      if (audioRef.current && currentTrack.url) {
        audioRef.current.currentTime = 0
        audioRef.current.play().catch(() => {})
      }
      return
    }
    if (isShuffle && tracks.length > 1) {
      let nextIdx = currentIndex
      while (nextIdx === currentIndex) {
        nextIdx = Math.floor(Math.random() * tracks.length)
      }
      setCurrentIndex(nextIdx)
      setCurrentTime(0)
      return
    }
    if (currentIndex < tracks.length - 1) {
      setCurrentIndex((prev) => prev + 1)
      setCurrentTime(0)
    } else if (repeatMode === 'all') {
      setCurrentIndex(0)
      setCurrentTime(0)
    } else {
      setIsPlaying(false)
      setCurrentTime(0)
    }
  }, [currentIndex, currentTrack, isShuffle, repeatMode, tracks.length])

  const handlePrev = useCallback(() => {
    if (currentTime > 3) {
      setCurrentTime(0)
      if (audioRef.current && currentTrack.url) {
        audioRef.current.currentTime = 0
      }
      return
    }
    setCurrentIndex((prev) => (prev - 1 + tracks.length) % tracks.length)
    setCurrentTime(0)
  }, [currentTime, currentTrack, tracks.length])

  // Sync volume & mute
  useEffect(() => {
    const effectiveVol = isMuted ? 0 : volume
    if (audioRef.current) {
      audioRef.current.volume = effectiveVol
    }
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = effectiveVol * 0.25
    }
  }, [volume, isMuted])

  // Handle track changes and playback
  useEffect(() => {
    stopSynth()
    stopProgressTimer()

    if (!currentTrack) return
    setDuration(currentTrack.duration || 0)

    if (currentTrack.url) {
      // Local audio file
      if (audioRef.current) {
        audioRef.current.src = currentTrack.url
        audioRef.current.currentTime = currentTime
        if (isPlaying) {
          audioRef.current.play().catch(() => setIsPlaying(false))
        } else {
          audioRef.current.pause()
        }
      }
    } else {
      // Built-in Web Audio synth track
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.removeAttribute('src')
      }
      if (isPlaying) {
        const intervalMs = Math.round((60 / (currentTrack.bpm || 90)) * 1000)
        playSynthNote(currentTrack)
        synthTimerRef.current = setInterval(() => {
          playSynthNote(currentTrack)
        }, intervalMs)

        progressTimerRef.current = setInterval(() => {
          setCurrentTime((prev) => {
            if (prev + 1 >= (currentTrack.duration || 120)) {
              handleNext()
              return 0
            }
            return prev + 1
          })
        }, 1000)
      }
    }

    return () => {
      stopSynth()
      stopProgressTimer()
    }
  }, [currentTrack, isPlaying, playSynthNote, stopSynth, stopProgressTimer, handleNext])

  // Visualizer animation
  useEffect(() => {
    if (!isPlaying) {
      setVisualizerBars(Array(24).fill(10))
      return
    }
    const id = setInterval(() => {
      setVisualizerBars(
        Array.from({ length: 24 }, () => Math.floor(15 + Math.random() * 85))
      )
    }, 140)
    return () => clearInterval(id)
  }, [isPlaying])

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return

    const newTracks = files.map((file, idx) => ({
      id: `local-${Date.now()}-${idx}`,
      title: file.name.replace(/\.[^/.]+$/, ''),
      artist: 'Local File',
      album: 'Uploaded',
      duration: 0,
      color: '#38bdf8',
      url: URL.createObjectURL(file),
    }))

    setTracks((prev) => [...prev, ...newTracks])
    setCurrentIndex(tracks.length)
    setCurrentTime(0)
    setIsPlaying(true)
    e.target.value = ''
  }

  const toggleFavorite = (id, e) => {
    e.stopPropagation()
    setFavorites((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleSeek = (e) => {
    const newTime = Number(e.target.value)
    setCurrentTime(newTime)
    if (audioRef.current && currentTrack.url) {
      audioRef.current.currentTime = newTime
    }
  }

  const cycleRepeat = () => {
    setRepeatMode((prev) =>
      prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'
    )
  }

  const filteredTracks = tracks.filter((t) => {
    const matchesTab = filterTab === 'all' || favorites.has(t.id)
    const q = searchQuery.trim().toLowerCase()
    const matchesSearch =
      !q ||
      t.title.toLowerCase().includes(q) ||
      t.artist.toLowerCase().includes(q) ||
      t.album.toLowerCase().includes(q)
    return matchesTab && matchesSearch
  })

  return (
    <div style={styles.page}>
      <audio
        ref={audioRef}
        onTimeUpdate={() => {
          if (audioRef.current && currentTrack?.url) {
            setCurrentTime(audioRef.current.currentTime)
          }
        }}
        onLoadedMetadata={() => {
          if (audioRef.current && currentTrack?.url) {
            setDuration(audioRef.current.duration || 0)
          }
        }}
        onEnded={handleNext}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        style={{ display: 'none' }}
        onChange={handleFileUpload}
      />

      <div style={styles.appShell}>
        {/* Header */}
        <header style={styles.header}>
          <div style={styles.brand}>
            <div style={{ ...styles.logoDot, background: currentTrack.color }} />
            <span style={styles.brandText}>PulseWave</span>
          </div>
          <button
            type="button"
            style={styles.uploadBtn}
            onClick={() => fileInputRef.current?.click()}
          >
            + Add Audio
          </button>
        </header>

        <div style={styles.mainGrid}>
          {/* Left: Now Playing & Controls */}
          <section style={styles.playerCard}>
            <div
              style={{
                ...styles.albumArt,
                background: `radial-gradient(circle at 30% 30%, ${currentTrack.color}, #0f172a 85%)`,
                boxShadow: isPlaying
                  ? `0 20px 50px -12px ${currentTrack.color}88`
                  : '0 12px 30px -10px rgba(0,0,0,0.6)',
              }}
            >
              <div style={styles.visualizer}>
                {visualizerBars.map((height, i) => (
                  <div
                    key={i}
                    style={{
                      ...styles.visBar,
                      height: `${height}%`,
                      backgroundColor: 'rgba(255,255,255,0.85)',
                    }}
                  />
                ))}
              </div>
            </div>

            <div style={styles.trackMeta}>
              <div style={{ minWidth: 0 }}>
                <h2 style={styles.trackTitle}>{currentTrack.title}</h2>
                <p style={styles.trackArtist}>
                  {currentTrack.artist} • {currentTrack.album}
                </p>
              </div>
              <button
                type="button"
                aria-label="Toggle favorite"
                style={{
                  ...styles.iconBtn,
                  color: favorites.has(currentTrack.id) ? '#f43f5e' : '#94a3b8',
                  fontSize: '1.35rem',
                }}
                onClick={(e) => toggleFavorite(currentTrack.id, e)}
              >
                {favorites.has(currentTrack.id) ? '♥' : '♡'}
              </button>
            </div>

            {/* Progress Bar */}
            <div style={styles.progressWrap}>
              <input
                type="range"
                min={0}
                max={duration || 100}
                value={Math.min(currentTime, duration || 100)}
                onChange={handleSeek}
                style={styles.rangeInput}
              />
              <div style={styles.timeRow}>
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            {/* Transport Controls */}
            <div style={styles.controlsRow}>
              <button
                type="button"
                title="Shuffle"
                style={{
                  ...styles.iconBtn,
                  color: isShuffle ? currentTrack.color : '#94a3b8',
                }}
                onClick={() => setIsShuffle((s) => !s)}
              >
                ⇄
              </button>

              <button
                type="button"
                title="Previous"
                style={styles.iconBtn}
                onClick={handlePrev}
              >
                ⏮
              </button>

              <button
                type="button"
                title={isPlaying ? 'Pause' : 'Play'}
                style={{
                  ...styles.playBtn,
                  background: currentTrack.color,
                }}
                onClick={() => setIsPlaying((p) => !p)}
              >
                {isPlaying ? '⏸' : '▶'}
              </button>

              <button
                type="button"
                title="Next"
                style={styles.iconBtn}
                onClick={handleNext}
              >
                ⏭
              </button>

              <button
                type="button"
                title={`Repeat: ${repeatMode}`}
                style={{
                  ...styles.iconBtn,
                  color: repeatMode !== 'off' ? currentTrack.color : '#94a3b8',
                  fontSize: '0.95rem',
                }}
                onClick={cycleRepeat}
              >
                {repeatMode === 'one' ? '↻1' : '↻'}
              </button>
            </div>

            {/* Volume */}
            <div style={styles.volumeRow}>
              <button
                type="button"
                style={styles.iconBtn}
                onClick={() => setIsMuted((m) => !m)}
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted || volume === 0 ? '🔇' : volume < 0.5 ? '🔉' : '🔊'}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={isMuted ? 0 : volume}
                onChange={(e) => {
                  setVolume(Number(e.target.value))
                  if (isMuted) setIsMuted(false)
                }}
                style={{ ...styles.rangeInput, flex: 1 }}
              />
            </div>
          </section>

          {/* Right: Playlist */}
          <section style={styles.playlistCard}>
            <div style={styles.playlistHeader}>
              <div style={styles.tabs}>
                <button
                  type="button"
                  style={{
                    ...styles.tabBtn,
                    ...(filterTab === 'all' ? styles.tabBtnActive : {}),
                  }}
                  onClick={() => setFilterTab('all')}
                >
                  All ({tracks.length})
                </button>
                <button
                  type="button"
                  style={{
                    ...styles.tabBtn,
                    ...(filterTab === 'favorites' ? styles.tabBtnActive : {}),
                  }}
                  onClick={() => setFilterTab('favorites')}
                >
                  Favorites ({favorites.size})
                </button>
              </div>
              <input
                type="search"
                placeholder="Search tracks..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={styles.searchInput}
              />
            </div>

            <div style={styles.trackList}>
              {filteredTracks.length === 0 ? (
                <div style={styles.emptyState}>No matching tracks found.</div>
              ) : (
                filteredTracks.map((track) => {
                  const actualIndex = tracks.findIndex((t) => t.id === track.id)
                  const isActive = actualIndex === currentIndex
                  return (
                    <div
                      key={track.id}
                      onClick={() => {
                        setCurrentIndex(actualIndex)
                        setCurrentTime(0)
                        setIsPlaying(true)
                      }}
                      style={{
                        ...styles.trackRow,
                        background: isActive
                          ? 'rgba(255,255,255,0.09)'
                          : 'transparent',
                        borderColor: isActive
                          ? track.color
                          : 'rgba(255,255,255,0.06)',
                      }}
                    >
                      <div
                        style={{
                          ...styles.trackBadge,
                          background: track.color,
                        }}
                      >
                        {isActive && isPlaying ? '❚❚' : '♪'}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={styles.rowTitle}>{track.title}</div>
                        <div style={styles.rowSub}>{track.artist}</div>
                      </div>
                      <button
                        type="button"
                        style={{
                          ...styles.iconBtn,
                          color: favorites.has(track.id) ? '#f43f5e' : '#64748b',
                        }}
                        onClick={(e) => toggleFavorite(track.id, e)}
                      >
                        {favorites.has(track.id) ? '♥' : '♡'}
                      </button>
                      <span style={styles.rowDuration}>
                        {track.duration ? formatTime(track.duration) : '--:--'}
                      </span>
                    </div>
                  )
                })
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

const styles = {
  page: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #090d16 0%, #111827 50%, #0b1120 100%)',
    color: '#f8fafc',
    fontFamily:
      'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    padding: '24px 16px',
    boxSizing: 'border-box',
  },
  appShell: {
    maxWidth: '980px',
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '4px 4px',
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  logoDot: {
    width: '14px',
    height: '14px',
    borderRadius: '50%',
    transition: 'background 0.3s ease',
  },
  brandText: {
    fontSize: '1.25rem',
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },
  uploadBtn: {
    background: 'rgba(255,255,255,0.08)',
    color: '#f8fafc',
    border: '1px solid rgba(255,255,255,0.14)',
    borderRadius: '999px',
    padding: '8px 16px',
    fontSize: '0.875rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  mainGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
    gap: '20px',
    alignItems: 'stretch',
  },
  playerCard: {
    background: 'rgba(15, 23, 42, 0.78)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '24px',
    padding: '24px',
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
    backdropFilter: 'blur(14px)',
  },
  albumArt: {
    height: '210px',
    borderRadius: '18px',
    display: 'flex',
    alignItems: 'flex-end',
    padding: '16px',
    boxSizing: 'border-box',
    transition: 'box-shadow 0.3s ease',
  },
  visualizer: {
    width: '100%',
    height: '64px',
    display: 'flex',
    alignItems: 'flex-end',
    gap: '4px',
  },
  visBar: {
    flex: 1,
    borderRadius: '4px',
    transition: 'height 0.12s ease',
  },
  trackMeta: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
  },
  trackTitle: {
    margin: 0,
    fontSize: '1.35rem',
    fontWeight: 700,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  trackArtist: {
    margin: '4px 0 0',
    fontSize: '0.9rem',
    color: '#94a3b8',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  progressWrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  rangeInput: {
    width: '100%',
    accentColor: '#818cf8',
    cursor: 'pointer',
  },
  timeRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '0.78rem',
    color: '#94a3b8',
    fontVariantNumeric: 'tabular-nums',
  },
  controlsRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '18px',
  },
  iconBtn: {
    background: 'transparent',
    border: 'none',
    color: '#e2e8f0',
    fontSize: '1.15rem',
    cursor: 'pointer',
    padding: '6px',
    borderRadius: '8px',
  },
  playBtn: {
    width: '54px',
    height: '54px',
    borderRadius: '50%',
    border: 'none',
    color: '#ffffff',
    fontSize: '1.25rem',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 8px 20px rgba(0,0,0,0.35)',
  },
  volumeRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  playlistCard: {
    background: 'rgba(15, 23, 42, 0.78)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '24px',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    backdropFilter: 'blur(14px)',
  },
  playlistHeader: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  tabs: {
    display: 'flex',
    gap: '8px',
  },
  tabBtn: {
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.08)',
    color: '#94a3b8',
    borderRadius: '999px',
    padding: '6px 14px',
    fontSize: '0.82rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  tabBtnActive: {
    background: 'rgba(255,255,255,0.14)',
    color: '#f8fafc',
  },
  searchInput: {
    width: '100%',
    boxSizing: 'border-box',
    background: 'rgba(2, 6, 23, 0.6)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '12px',
    padding: '10px 12px',
    color: '#f8fafc',
    fontSize: '0.9rem',
    outline: 'none',
  },
  trackList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    maxHeight: '380px',
    overflowY: 'auto',
  },
  trackRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '10px 12px',
    borderRadius: '14px',
    border: '1px solid rgba(255,255,255,0.06)',
    cursor: 'pointer',
    transition: 'background 0.2s ease',
  },
  trackBadge: {
    width: '36px',
    height: '36px',
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.9rem',
    color: '#fff',
    flexShrink: 0,
  },
  rowTitle: {
    fontSize: '0.95rem',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  rowSub: {
    fontSize: '0.8rem',
    color: '#94a3b8',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  rowDuration: {
    fontSize: '0.8rem',
    color: '#94a3b8',
    fontVariantNumeric: 'tabular-nums',
  },
  emptyState: {
    textAlign: 'center',
    color: '#64748b',
    padding: '32px 12px',
    fontSize: '0.9rem',
  },
}
