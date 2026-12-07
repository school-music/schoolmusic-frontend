import { useEffect, useRef, useState } from 'react'
import { request, useApiData } from './api.js'
import { RequestState } from './Tracks.jsx'
import Icon from './Icon.jsx'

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
          title: `${item.title} (Spotify preview)`,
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
    <section className={isMobile ? 'mobile-preferences mobile-presentation' : 'desktop-presentation'}>
      <header className="presentation-heading mobile-page-heading">
        {isMobile && (
          <a href="#opcje" className="mobile-icon-button" aria-label="Wróć do opcji"><Icon name="back" /></a>
        )}
        <h1>Prezentacja</h1>
      </header>

      {!canControl && (
        <p className="action-notice" role="status">
          Sterowanie odtwarzaczem LibVLC, import ze Spotify oraz wgrywanie plików muzycznych wymaga konta moderatora lub administratora.
        </p>
      )}
      {notice && <p className="action-notice" role={notice.error ? 'alert' : 'status'}>{notice.message}</p>}

      <div className="presentation-grid">
        {/* 1. Player LibVLC z tabeli songs */}
        <section className="presentation-card presentation-player-card" aria-labelledby="pres-player-heading">
          <div className="presentation-card-header">
            <div>
              <h2 id="pres-player-heading">Odtwarzacz LibVLC (tabela songs)</h2>
              <p className="presentation-subtitle">Bezpośrednie odtwarzanie utworów z bazy danych przez silnik LibVLC.</p>
            </div>
            <label className="presentation-toggle">
              <input type="checkbox" checked={autoNext} onChange={(e) => setAutoNext(e.target.checked)} />
              <span>Auto-następny</span>
            </label>
          </div>

          <RequestState result={playerResult} />

          <div className="vlc-deck">
            <div className="vlc-now-playing">
              <div>
                <span className="vlc-badge">
                  {player?.isPlaying ? 'Odtwarzanie' : player?.isPaused ? 'Pauza' : 'Bezczynny'}
                  {player?.source && player.source !== 'None' ? ` · LibVLC (${player.source})` : ''}
                </span>
                <strong>{player?.title || 'Brak aktywnego utworu'}</strong>
                <span>{player?.artist || 'Wybierz utwór z tabeli songs poniżej'}</span>
              </div>
              <div className="vlc-transport">
                <button type="button" disabled={busy || !canControl || !playableSongs.length} onClick={() => stepTrack(-1)}>
                  Poprzedni
                </button>
                {player?.isPlaying ? (
                  <button type="button" disabled={busy || !canControl} onClick={() => runAction(async () => {
                    await request('/player/pause', { token, method: 'POST' })
                    setPlayerRevision((prev) => prev + 1)
                  })}>
                    Pauza
                  </button>
                ) : player?.isPaused ? (
                  <button type="button" disabled={busy || !canControl} onClick={() => runAction(async () => {
                    await request('/player/resume', { token, method: 'POST' })
                    setPlayerRevision((prev) => prev + 1)
                  })}>
                    Wznów
                  </button>
                ) : (
                  <button type="button" disabled={busy || !canControl || !playableSongs.length} onClick={() => playSongById(playableSongs[0])}>
                    Odtwórz
                  </button>
                )}
                <button type="button" disabled={busy || !canControl || !playableSongs.length} onClick={() => stepTrack(1)}>
                  Następny
                </button>
                <button type="button" disabled={busy || !canControl || !isLocalActive} onClick={() => {
                  manualStopRef.current = true
                  setActiveSongId(null)
                  runAction(async () => {
                    await request('/player/stop', { token, method: 'POST' })
                    setPlayerRevision((prev) => prev + 1)
                    return 'Zatrzymano odtwarzanie.'
                  })
                }}>
                  Stop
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
                  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') {
                    commitSeek(Number(e.currentTarget.value))
                  }
                }}
              />
              <span>{formatDuration(totalMs)}</span>
            </div>

            <div className="vlc-volume-row">
              <button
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
                />
              </label>
            </div>
          </div>

          <form className="presentation-filter-form" onSubmit={handleTracksSearchSubmit}>
            <input
              name="songsSearch"
              type="search"
              placeholder="Szukaj w tabeli songs…"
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
            <button type="submit">Szukaj</button>
          </form>

          <RequestState result={tracksResult} />
          {tracksResult.data && (
            <>
              {songItems.length === 0 ? (
                <p className="presentation-subtitle">Brak utworów spełniających kryteria w tabeli songs.</p>
              ) : (
                <ul className="presentation-list">
                  {songItems.map((song) => {
                    const isSelected = activeSongId === song.id && isLocalActive
                    return (
                      <li key={song.id} className={isSelected ? 'is-active' : undefined}>
                        {song.cover
                          ? <img src={song.cover} width="44" height="44" alt="" loading="lazy" />
                          : <div className="presentation-cover-fallback"><Icon name="note" /></div>}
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
                              disabled={busy || !canControl}
                              onClick={() => playSongById(song)}
                            >
                              {isSelected && player?.isPlaying ? 'Gra teraz' : 'Odtwórz'}
                            </button>
                          ) : (
                            <span className="presentation-tag">Brak audio</span>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
              {tracksResult.data.totalPages > 1 && (
                <div className="presentation-pagination">
                  <button type="button" disabled={songsPage <= 1} onClick={() => setSongsPage((p) => p - 1)}>Poprzednia</button>
                  <span>Strona {songsPage} z {tracksResult.data.totalPages} ({tracksResult.data.total} utworów)</span>
                  <button type="button" disabled={songsPage >= tracksResult.data.totalPages} onClick={() => setSongsPage((p) => p + 1)}>Następna</button>
                </div>
              )}
            </>
          )}
        </section>

        {/* 2. Wyszukiwanie w Spotify */}
        <section className="presentation-card" aria-labelledby="pres-spotify-heading">
          <h2 id="pres-spotify-heading">Wyszukiwanie w Spotify</h2>
          <p className="presentation-subtitle">Przeszukuj katalog Spotify, odtwarzaj podgląd (jeśli dostępny) lub zapisz utwór do tabeli songs.</p>

          <form className="presentation-filter-form" onSubmit={handleSpotifySearch}>
            <input
              type="search"
              placeholder="Wpisz tytuł lub wykonawcę na Spotify…"
              value={spotifyTerm}
              onChange={(e) => setSpotifyTerm(e.target.value)}
              required
            />
            <button type="submit" disabled={spotifyLoading}>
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
                    {item.cover
                      ? <img src={item.cover} width="44" height="44" alt="" loading="lazy" />
                      : <div className="presentation-cover-fallback"><Icon name="spotify" /></div>}
                    <div className="presentation-item-meta">
                      <strong>{item.title}</strong>
                      <span>{item.artistName} · {formatDuration(item.durationMs)}</span>
                    </div>
                    <div className="presentation-item-actions">
                      <a
                        className="presentation-link-btn"
                        href={`https://open.spotify.com/track/${item.spotifyId}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Spotify
                      </a>
                      {item.previewUrl && (
                        <button type="button" disabled={busy || !canControl} onClick={() => playSpotifyPreview(item)}>
                          Podgląd
                        </button>
                      )}
                      {item.inDatabase && item.hasPlayableUrl && item.databaseSongId ? (
                        <button
                          type="button"
                          disabled={busy || !canControl}
                          onClick={() => playSongById({ id: item.databaseSongId, title: item.title, artistName: item.artistName })}
                        >
                          Odtwórz
                        </button>
                      ) : !item.inDatabase ? (
                        <button type="button" disabled={busy || !canControl} onClick={() => importSpotifyTrack(item)}>
                          Dodaj do bazy
                        </button>
                      ) : (
                        <span className="presentation-tag">W bazie</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )
          )}
        </section>

        {/* 3. Wgrywanie i harmonogram plików muzycznych MP3 */}
        <section className="presentation-card" aria-labelledby="pres-audio-heading">
          <h2 id="pres-audio-heading">Pliki muzyczne MP3 (teraz lub na godzinę)</h2>
          <p className="presentation-subtitle">Wgraj plik muzyczny (.mp3) i uruchom od razu przez LibVLC albo zaplanuj automatyczne odtwarzanie o wybranej porze.</p>

          <form className="presentation-audio-form" onSubmit={handleAudioSubmit}>
            <div className="presentation-mode-switch" role="group" aria-label="Tryb uruchomienia pliku muzycznego">
              <button type="button" aria-pressed={audioMode === 'now'} onClick={() => setAudioMode('now')}>
                Wgraj i uruchom teraz
              </button>
              <button type="button" aria-pressed={audioMode === 'schedule'} onClick={() => setAudioMode('schedule')}>
                Zaplanuj datę i godzinę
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

            <button type="submit" className="presentation-primary-btn" disabled={!canControl || busy}>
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
                        <div className="presentation-cover-fallback"><Icon name="music" /></div>
                        <div className="presentation-item-meta">
                          <strong>{item.title || item.fileName}</strong>
                          <span>{formatScheduledTime(item.startsAt)} · {item.fileName}</span>
                        </div>
                        <div className="presentation-item-actions">
                          <span className={`presentation-tag status-${item.eventStatus}`}>{eventStatusLabel(item.eventStatus)}</span>
                          <button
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
