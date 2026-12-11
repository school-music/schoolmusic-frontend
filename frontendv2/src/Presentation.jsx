import { useEffect, useRef, useState } from 'react'
import { request, useApiData } from './api.js'
import { RequestState, TrackCover } from './Tracks.jsx'
import { ActionNotice, PageHeading, SectionHeading } from './Layout.jsx'
import Icon from './Icon.jsx'
import './Presentation.css'

const rangeKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'])

function formatDuration(ms) {
  const totalSeconds = Math.floor(Math.max(0, Number(ms) || 0) / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

function defaultScheduleDateTime() {
  const date = new Date(Date.now() + 5 * 60 * 1000)
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function formatScheduledTime(value) {
  if (!value) return '—'
  return String(value).replace('T', ' ').slice(0, 16)
}

function eventStatusLabel(status) {
  if (status === 'pending') return 'Oczekuje'
  if (status === 'playing') return 'Odtwarzane'
  if (status === 'done') return 'Zakończone'
  return status || 'Nieznany'
}

export default function Presentation({ session, isMobile = false }) {
  const token = session?.jwtSecurityToken
  const canControl = ['mod', 'admin', 'head_admin'].includes(session?.role)

  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState(false)

  // LibVLC player state & songs catalog
  const [playerRevision, setPlayerRevision] = useState(0)
  const [songsQuery, setSongsQuery] = useState('')
  const [songsGenre, setSongsGenre] = useState('')
  const [songsPage, setSongsPage] = useState(1)
  const [songsRevision, setSongsRevision] = useState(0)
  const [activeSongId, setActiveSongId] = useState(null)
  const [autoNext, setAutoNext] = useState(true)
  const [seekPreviewMs, setSeekPreviewMs] = useState(null)
  const [volumePreview, setVolumePreview] = useState(null)

  const wasPlayingRef = useRef(false)
  const manualStopRef = useRef(false)
  const autoAdvancingRef = useRef(false)

  const playerResult = useApiData('/player/status', { interval: 1500, revision: playerRevision })
  const player = playerResult.data

  const tracksParams = new URLSearchParams({ page: String(songsPage), pageSize: '12' })
  if (songsQuery) tracksParams.set('search', songsQuery)
  if (songsGenre) tracksParams.set('genre', songsGenre)
  const tracksResult = useApiData(`/tracks?${tracksParams}`, { revision: songsRevision })
  const genresResult = useApiData('/tracks/genres')

  // Spotify search state
  const [spotifyTerm, setSpotifyTerm] = useState('')
  const [spotifyResults, setSpotifyResults] = useState(null)
  const [spotifyLoading, setSpotifyLoading] = useState(false)
  const [spotifyError, setSpotifyError] = useState(null)

  // Audio (MP3) upload / schedule state
  const [audioMode, setAudioMode] = useState('now')
  const [audioTitle, setAudioTitle] = useState('')
  const [audioStartsAt, setAudioStartsAt] = useState(defaultScheduleDateTime)
  const [audioInterrupt, setAudioInterrupt] = useState(true)
  const [audioResumeBreak, setAudioResumeBreak] = useState(false)
  const [audioRevision, setAudioRevision] = useState(0)
  const audioFileInputRef = useRef(null)

  const scheduledAudioResult = useApiData(
    canControl ? '/presentation/scheduled-audio' : null,
    { token, interval: 10000, revision: audioRevision },
  )

  const songItems = tracksResult.data?.items ?? []
  const playableSongs = songItems.filter((item) => Boolean(item.songUrl))

  async function runAction(task) {
    setBusy(true)
    setNotice(null)
    try {
      const message = await task()
      if (message) setNotice({ message })
    } catch (error) {
      setNotice({ message: error.message, error: true })
    } finally {
      setBusy(false)
    }
  }

  async function playSongById(song) {
    if (!canControl) return
    manualStopRef.current = false
    setActiveSongId(song.id)
    await runAction(async () => {
      await request(`/player/play-song/${song.id}`, {
        token,
        method: 'POST',
        body: { interruptCurrentPlayback: true, resumeBreakAfterPlayback: false },
      })
      setPlayerRevision((prev) => prev + 1)
      return `Odtwarzanie: ${song.title} — ${song.artistName}`
    })
  }

  function stepTrack(offset) {
    if (!playableSongs.length) return
    const currentIndex = playableSongs.findIndex((item) => item.id === activeSongId)
    const nextIndex = currentIndex < 0
      ? 0
      : (currentIndex + offset + playableSongs.length) % playableSongs.length
    playSongById(playableSongs[nextIndex])
  }

  // Auto-advance to the next playable song in the list when LibVLC finishes playback naturally.
  useEffect(() => {
    if (!player) return
    const isActive = player.isPlaying || player.isPaused || player.source !== 'None'
    if (wasPlayingRef.current && !isActive) {
      wasPlayingRef.current = false
      if (manualStopRef.current) {
        manualStopRef.current = false
        return
      }
      if (autoNext && canControl && activeSongId != null && playableSongs.length > 0 && !busy && !autoAdvancingRef.current) {
        const currentIndex = playableSongs.findIndex((item) => item.id === activeSongId)
        if (currentIndex >= 0 && currentIndex + 1 < playableSongs.length) {
          const nextSong = playableSongs[currentIndex + 1]
          autoAdvancingRef.current = true
          request(`/player/play-song/${nextSong.id}`, {
            token,
            method: 'POST',
            body: { interruptCurrentPlayback: true, resumeBreakAfterPlayback: false },
          })
            .then(() => {
              setActiveSongId(nextSong.id)
              setPlayerRevision((prev) => prev + 1)
            })
            .catch((error) => setNotice({ message: error.message, error: true }))
            .finally(() => { autoAdvancingRef.current = false })
        }
      }
      return
    }
    if (isActive) {
      wasPlayingRef.current = true
    }
  }, [player, autoNext, canControl, activeSongId, playableSongs, busy, token])

  function handleTracksSearchSubmit(event) {
    event.preventDefault()
    const value = new FormData(event.currentTarget).get('songsSearch').trim()
    setSongsQuery(value)
    setSongsPage(1)
  }

  async function commitSeek(positionMs) {
    setSeekPreviewMs(null)
    if (!canControl) return
    await runAction(async () => {
      await request('/player/seek', { token, method: 'POST', body: { positionMs } })
      setPlayerRevision((prev) => prev + 1)
      return null
    })
  }

  async function commitVolume(volume) {
    setVolumePreview(null)
    if (!canControl) return
    await runAction(async () => {
      await request('/player/volume', { token, method: 'POST', body: { volume } })
      setPlayerRevision((prev) => prev + 1)
      return null
    })
  }

  async function handleSpotifySearch(event) {
    event.preventDefault()
    const query = spotifyTerm.trim()
    if (!query) return
    setSpotifyLoading(true)
    setSpotifyError(null)
    try {
      const params = new URLSearchParams({ q: query, limit: '10' })
      const data = await request(`/presentation/spotify/search?${params}`, { token })
      setSpotifyResults(data)
    } catch (error) {
      setSpotifyResults(null)
      setSpotifyError(error.message)
    } finally {
      setSpotifyLoading(false)
    }
  }

  async function importSpotifyTrack(item) {
    if (!canControl) return
    await runAction(async () => {
      const imported = await request('/presentation/spotify/import', {
        token,
        method: 'POST',
        body: { spotifyId: item.spotifyId },
      })
      setSongsRevision((prev) => prev + 1)
      setSpotifyResults((prev) => prev?.map((candidate) => (
        candidate.spotifyId === item.spotifyId
          ? {
            ...candidate,
            inDatabase: true,
            databaseSongId: imported.id,
            hasPlayableUrl: Boolean(imported.songUrl),
          }
          : candidate
      )) ?? null)
      return `Dodano do bazy: ${imported.title} — ${imported.artistName}`
    })
  }

  async function playSpotifyPreview(item) {
    if (!canControl || !item.previewUrl) return
    manualStopRef.current = false
    setActiveSongId(null)
    await runAction(async () => {
      await request('/player/play-file', {
        token,
        method: 'POST',
        body: {
          pathOrUrl: item.previewUrl,
          title: `${item.title} (podgląd Spotify)`,
          artist: item.artistName,
          interruptCurrentPlayback: true,
          resumeBreakAfterPlayback: false,
        },
      })
      setPlayerRevision((prev) => prev + 1)
      return `Odtwarzanie podglądu Spotify: ${item.title}`
    })
  }

  async function handleAudioSubmit(event) {
    event.preventDefault()
    if (!canControl) return
    const file = audioFileInputRef.current?.files?.[0]
    if (!file) {
      setNotice({ message: 'Wybierz plik muzyczny .mp3 przed wysłaniem.', error: true })
      return
    }

    const formData = new FormData()
    formData.append('File', file)
    if (audioTitle.trim()) formData.append('Title', audioTitle.trim())

    if (audioMode === 'now') {
      manualStopRef.current = false
      setActiveSongId(null)
      formData.append('Artist', 'Prezentacja')
      formData.append('InterruptCurrentPlayback', String(audioInterrupt))
      formData.append('ResumeBreakAfterPlayback', String(audioResumeBreak))

      await runAction(async () => {
        await request('/player/upload-and-play', { token, method: 'POST', body: formData })
        setPlayerRevision((prev) => prev + 1)
        if (audioFileInputRef.current) audioFileInputRef.current.value = ''
        setAudioTitle('')
        return `Uruchomiono plik muzyczny: ${file.name}`
      })
    } else {
      if (!audioStartsAt) {
        setNotice({ message: 'Podaj datę i godzinę uruchomienia pliku muzycznego.', error: true })
        return
      }
      formData.append('StartsAt', audioStartsAt)

      await runAction(async () => {
        const created = await request('/presentation/schedule-audio', { token, method: 'POST', body: formData })
        setAudioRevision((prev) => prev + 1)
        if (audioFileInputRef.current) audioFileInputRef.current.value = ''
        setAudioTitle('')
        return `Zaplanowano utwór "${created.title || file.name}" na ${formatScheduledTime(created.startsAt)}.`
      })
    }
  }

  const totalMs = Math.max(0, player?.totalDurationMs ?? 0)
  const currentMs = seekPreviewMs ?? Math.min(player?.currentPositionMs ?? 0, totalMs || Number.MAX_SAFE_INTEGER)
  const volumeValue = volumePreview ?? player?.volume ?? 50
  const isLocalActive = Boolean(player && player.source !== 'None')

  return (
    <section className="presentation-page">
      <PageHeading title="Prezentacja" description="Odtwarzaj utwory i zaplanuj muzykę na szkolne wydarzenia." back={isMobile ? '#opcje' : undefined} />

      {!canControl && (
        <p className="action-notice" role="status">
          Sterowanie odtwarzaczem LibVLC, import ze Spotify oraz wgrywanie plików muzycznych wymaga konta moderatora lub administratora.
        </p>
      )}
      <ActionNotice notice={notice} />

      <div className="card-grid">
        <section className="vlc-deck" aria-labelledby="pres-player-heading">
          <SectionHeading id="pres-player-heading" title="Odtwarzacz LibVLC" description="Odtwarzanie utworów z katalogu radiowęzła" icon="play">
            <label className="presentation-toggle">
              <input type="checkbox" checked={autoNext} onChange={(e) => setAutoNext(e.target.checked)} />
              <span>Odtwarzaj kolejny automatycznie</span>
            </label>
          </SectionHeading>

          <RequestState result={playerResult} />

          <div className="vlc-controls">
            <div className="vlc-now-playing">
              <div className="vlc-track">
                <span className="status-tag" data-positive={player?.isPlaying}>
                  <span className="status-dot" />
                  {player?.isPlaying ? 'Odtwarzanie' : player?.isPaused ? 'Pauza' : 'Bezczynny'}
                  {player?.source && player.source !== 'None' ? ` · LibVLC (${player.source})` : ''}
                </span>
                <strong>{player?.title || 'Brak aktywnego utworu'}</strong>
                <span>{player?.artist || 'Wybierz utwór z katalogu poniżej'}</span>
              </div>
              <div className="vlc-transport">
                <button className="icon-button" type="button" aria-label="Poprzedni utwór" title="Poprzedni utwór" disabled={busy || !canControl || !playableSongs.length} onClick={() => stepTrack(-1)}>
                  <Icon name="skipBack" />
                </button>
                {player?.isPlaying ? (
                  <button className="button button-primary" type="button" disabled={busy || !canControl} onClick={() => runAction(async () => {
                    await request('/player/pause', { token, method: 'POST' })
                    setPlayerRevision((prev) => prev + 1)
                  })}>
                    <Icon name="pause" />Pauza
                  </button>
                ) : player?.isPaused ? (
                  <button className="button button-primary" type="button" disabled={busy || !canControl} onClick={() => runAction(async () => {
                    await request('/player/resume', { token, method: 'POST' })
                    setPlayerRevision((prev) => prev + 1)
                  })}>
                    <Icon name="play" />Wznów
                  </button>
                ) : (
                  <button className="button button-primary" type="button" disabled={busy || !canControl || !playableSongs.length} onClick={() => playSongById(playableSongs[0])}>
                    <Icon name="play" />Odtwórz
                  </button>
                )}
                <button className="icon-button" type="button" aria-label="Następny utwór" title="Następny utwór" disabled={busy || !canControl || !playableSongs.length} onClick={() => stepTrack(1)}>
                  <Icon name="skipNext" />
                </button>
                <button className="icon-button" type="button" aria-label="Zatrzymaj" title="Zatrzymaj" disabled={busy || !canControl || !isLocalActive} onClick={() => {
                  manualStopRef.current = true
                  setActiveSongId(null)
                  runAction(async () => {
                    await request('/player/stop', { token, method: 'POST' })
                    setPlayerRevision((prev) => prev + 1)
                    return 'Zatrzymano odtwarzanie.'
                  })
                }}>
                  <Icon name="stop" />
                </button>
              </div>
            </div>

            <div className="vlc-seek-row">
              <span>{formatDuration(currentMs)}</span>
              <input
                type="range"
                aria-label="Pozycja odtwarzania"
                min={0}
                max={Math.max(totalMs, 1)}
                value={Math.min(currentMs, Math.max(totalMs, 1))}
                disabled={!canControl || !isLocalActive || totalMs <= 0}
                onChange={(e) => setSeekPreviewMs(Number(e.target.value))}
                onMouseUp={(e) => commitSeek(Number(e.currentTarget.value))}
                onTouchEnd={(e) => commitSeek(Number(e.currentTarget.value))}
                onKeyUp={(e) => {
                  if (rangeKeys.has(e.key)) commitSeek(Number(e.currentTarget.value))
                }}
              />
              <span>{formatDuration(totalMs)}</span>
            </div>

            <div className="vlc-volume-row">
              <button
                className="button"
                type="button"
                disabled={busy || !canControl}
                onClick={() => runAction(async () => {
                  await request('/player/mute', { token, method: 'POST' })
                  setPlayerRevision((prev) => prev + 1)
                })}
              >
                {player?.isMuted ? 'Odcisz' : 'Wycisz'}
              </button>
              <label className="vlc-volume-slider">
                <span>Głośność: {volumeValue}%</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volumeValue}
                  disabled={!canControl}
                  onChange={(e) => setVolumePreview(Number(e.target.value))}
                  onMouseUp={(e) => commitVolume(Number(e.currentTarget.value))}
                  onTouchEnd={(e) => commitVolume(Number(e.currentTarget.value))}
                  onKeyUp={(e) => {
                    if (rangeKeys.has(e.key)) commitVolume(Number(e.currentTarget.value))
                  }}
                />
              </label>
            </div>
          </div>
        </section>

        <section className="presentation-catalog" aria-labelledby="pres-catalog-heading">
          <SectionHeading id="pres-catalog-heading" title="Katalog radiowęzła" icon="music" />
          <form className="presentation-filter-form" onSubmit={handleTracksSearchSubmit}>
            <input
              name="songsSearch"
              type="search"
              aria-label="Tytuł lub wykonawca w katalogu"
              placeholder="Tytuł lub wykonawca"
              defaultValue={songsQuery}
              onChange={(e) => {
                if (!e.target.value.trim() && songsQuery) {
                  setSongsQuery('')
                  setSongsPage(1)
                }
              }}
            />
            <select
              aria-label="Filtruj po gatunku"
              value={songsGenre}
              onChange={(e) => {
                setSongsGenre(e.target.value)
                setSongsPage(1)
              }}
            >
              <option value="">Wszystkie gatunki</option>
              {(genresResult.data?.genres ?? []).map((genre) => (
                <option key={genre} value={genre}>{genre}</option>
              ))}
            </select>
            <button className="button" type="submit"><Icon name="search" />Szukaj</button>
          </form>

          <RequestState result={tracksResult} />
          {tracksResult.data && (
            <>
              {songItems.length === 0 ? (
                <p className="presentation-subtitle">Brak utworów spełniających kryteria.</p>
              ) : (
                <ul className="presentation-list">
                  {songItems.map((song) => {
                    const isSelected = activeSongId === song.id && isLocalActive
                    return (
                      <li key={song.id} className={isSelected ? 'is-active' : undefined}>
                        <TrackCover key={song.cover} src={song.cover} />
                        <div className="presentation-item-meta">
                          <strong>{song.title}</strong>
                          <span>
                            {song.artistName}
                            {song.genre ? ` · ${song.genre}` : ''}
                            {` · ${formatDuration(song.durationMs)}`}
                          </span>
                        </div>
                        <div className="presentation-item-actions">
                          {song.songUrl ? (
                            <button
                              type="button"
                              className="button"
                              disabled={busy || !canControl}
                              onClick={() => playSongById(song)}
                            >
                              {isSelected && player?.isPlaying ? 'Gra teraz' : 'Odtwórz'}
                            </button>
                          ) : (
                            <span className="status-tag">Brak audio</span>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
              {tracksResult.data.totalPages > 1 && (
                <div className="pagination">
                  <button className="button" type="button" disabled={songsPage <= 1} onClick={() => setSongsPage((p) => p - 1)}>Poprzednia</button>
                  <span>Strona {songsPage} z {tracksResult.data.totalPages} ({tracksResult.data.total} utworów)</span>
                  <button className="button" type="button" disabled={songsPage >= tracksResult.data.totalPages} onClick={() => setSongsPage((p) => p + 1)}>Następna</button>
                </div>
              )}
            </>
          )}
        </section>

        <section className="presentation-catalog" aria-labelledby="pres-spotify-heading">
          <SectionHeading id="pres-spotify-heading" title="Katalog Spotify" description="Wyszukuj utwory, odtwarzaj podglądy i dodawaj pozycje do katalogu radia." icon="spotify" />

          <form className="presentation-filter-form" onSubmit={handleSpotifySearch}>
            <input
              type="search"
              aria-label="Tytuł lub wykonawca w Spotify"
              placeholder="Tytuł lub wykonawca"
              value={spotifyTerm}
              onChange={(e) => setSpotifyTerm(e.target.value)}
              required
            />
            <button className="button" type="submit" disabled={spotifyLoading}>
              {spotifyLoading ? 'Szukanie…' : 'Szukaj w Spotify'}
            </button>
          </form>

          {spotifyError && <p role="alert">{spotifyError}</p>}

          {spotifyResults && (
            spotifyResults.length === 0 ? (
              <p className="presentation-subtitle">Brak wyników w Spotify dla podanego zapytania.</p>
            ) : (
              <ul className="presentation-list">
                {spotifyResults.map((item) => (
                  <li key={item.spotifyId}>
                    <TrackCover key={item.cover} src={item.cover} fallbackIcon="spotify" />
                    <div className="presentation-item-meta">
                      <strong>{item.title}</strong>
                      <span>{item.artistName} · {formatDuration(item.durationMs)}</span>
                    </div>
                    <div className="presentation-item-actions">
                      <a
                        className="button"
                        href={`https://open.spotify.com/track/${item.spotifyId}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Icon name="spotify" />Spotify
                      </a>
                      {item.previewUrl && (
                        <button className="button" type="button" disabled={busy || !canControl} onClick={() => playSpotifyPreview(item)}>
                          Podgląd
                        </button>
                      )}
                      {item.inDatabase && item.hasPlayableUrl && item.databaseSongId ? (
                        <button
                          type="button"
                          className="button"
                          disabled={busy || !canControl}
                          onClick={() => playSongById({ id: item.databaseSongId, title: item.title, artistName: item.artistName })}
                        >
                          Odtwórz
                        </button>
                      ) : !item.inDatabase ? (
                        <button className="button" type="button" disabled={busy || !canControl} onClick={() => importSpotifyTrack(item)}>
                          Dodaj do bazy
                        </button>
                      ) : (
                        <span className="status-tag">W katalogu</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )
          )}
        </section>

        <section className="panel presentation-audio-card" aria-labelledby="pres-audio-heading">
          <SectionHeading id="pres-audio-heading" title="Pliki MP3" description="Wgraj plik do odtworzenia teraz lub o wybranej godzinie." icon="file" />

          <form className="presentation-audio-form" onSubmit={handleAudioSubmit}>
            <div className="segmented" role="group" aria-label="Tryb uruchomienia pliku muzycznego">
              <button type="button" aria-pressed={audioMode === 'now'} onClick={() => setAudioMode('now')}>
                Odtwórz teraz
              </button>
              <button type="button" aria-pressed={audioMode === 'schedule'} onClick={() => setAudioMode('schedule')}>
                Zaplanuj
              </button>
            </div>

            <label>
              Plik muzyczny (.mp3)
              <input ref={audioFileInputRef} type="file" accept=".mp3,audio/mpeg" disabled={!canControl || busy} required />
            </label>

            <label>
              Tytuł (opcjonalnie)
              <input
                type="text"
                placeholder="Np. Utwór na apel / Komunikat muzyczny"
                value={audioTitle}
                onChange={(e) => setAudioTitle(e.target.value)}
                disabled={!canControl || busy}
              />
            </label>

            {audioMode === 'now' ? (
              <div className="presentation-audio-options">
                <label className="presentation-toggle">
                  <input
                    type="checkbox"
                    checked={audioInterrupt}
                    onChange={(e) => setAudioInterrupt(e.target.checked)}
                    disabled={!canControl || busy}
                  />
                  <span>Przerwij aktualnie graną muzykę</span>
                </label>
                <label className="presentation-toggle">
                  <input
                    type="checkbox"
                    checked={audioResumeBreak}
                    onChange={(e) => setAudioResumeBreak(e.target.checked)}
                    disabled={!canControl || busy}
                  />
                  <span>Wznów przerwę po zakończeniu utworu</span>
                </label>
              </div>
            ) : (
              <label>
                Data i godzina uruchomienia
                <input
                  type="datetime-local"
                  value={audioStartsAt}
                  onChange={(e) => setAudioStartsAt(e.target.value)}
                  disabled={!canControl || busy}
                  required
                />
              </label>
            )}

            <button type="submit" className="button button-primary" disabled={!canControl || busy}>
              {audioMode === 'now' ? 'Wgraj i uruchom teraz' : 'Wgraj i zaplanuj'}
            </button>
          </form>

          {canControl && (
            <div className="presentation-scheduled-list">
              <h3>Zaplanowane i ostatnie pliki muzyczne</h3>
              <RequestState result={scheduledAudioResult} />
              {scheduledAudioResult.data && (
                scheduledAudioResult.data.length === 0 ? (
                  <p className="presentation-subtitle">Brak zaplanowanych plików muzycznych.</p>
                ) : (
                  <ul className="presentation-list">
                    {scheduledAudioResult.data.map((item) => (
                      <li key={item.id}>
                        <TrackCover fallbackIcon="music" />
                        <div className="presentation-item-meta">
                          <strong>{item.title || item.fileName}</strong>
                          <span>{formatScheduledTime(item.startsAt)} · {item.fileName}</span>
                        </div>
                        <div className="presentation-item-actions">
                          <span className="status-tag" data-positive={item.eventStatus === 'playing'}>{eventStatusLabel(item.eventStatus)}</span>
                          <button
                            className="button"
                            type="button"
                            disabled={busy}
                            onClick={() => runAction(async () => {
                              manualStopRef.current = false
                              setActiveSongId(null)
                              await request(`/presentation/scheduled-audio/${item.id}/play-now`, { token, method: 'POST' })
                              setPlayerRevision((prev) => prev + 1)
                              setAudioRevision((prev) => prev + 1)
                              return `Uruchomiono: ${item.title || item.fileName}`
                            })}
                          >
                            Uruchom teraz
                          </button>
                          <button
                            className="button"
                            type="button"
                            disabled={busy}
                            onClick={() => runAction(async () => {
                              await request(`/presentation/scheduled-audio/${item.id}`, { token, method: 'DELETE' })
                              setAudioRevision((prev) => prev + 1)
                              return 'Usunięto zaplanowany plik muzyczny.'
                            })}
                          >
                            Usuń
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )
              )}
            </div>
          )}
        </section>
      </div>
    </section>
  )
}
