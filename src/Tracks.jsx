import { useEffect, useState } from 'react'
import { getTrackDetails } from './api.js'

function formatTime(ms) {
  const seconds = Math.floor(Math.max(0, ms || 0) / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export function RequestState({ result }) {
  if (result.loading) return <p>Ładowanie…</p>
  if (result.error) return <p role="alert">{result.error}</p>
  return null
}

function Track({ track, large = false, actions, onVote }) {
  const id = track.songId ?? track.id
  const needsDetails = track.source === undefined
  const [details, setDetails] = useState(null)

  useEffect(() => {
    if (!id || !needsDetails) return
    let active = true
    getTrackDetails(id).then((data) => {
      if (active) setDetails(data)
    })
    return () => { active = false }
  }, [id, needsDetails])

  const info = details?.id === id ? details : null
  const artist = track.artistName || track.artist || info?.artistName
  const cover = track.cover || info?.cover
  const spotifyId = track.spotifyId || info?.spotifyId
  const hasSpotifyId = /^[a-zA-Z0-9]{22}$/.test(spotifyId || '')
  const spotifyUrl = hasSpotifyId
    ? `https://open.spotify.com/track/${spotifyId}`
    : `https://open.spotify.com/search/${encodeURIComponent(`${track.title} ${artist || ''}`.trim())}`
  const favorite = actions?.favorites.some((item) => item.id === id)
  const elapsedMs = Math.min((track.elapsedSeconds ?? 0) * 1000, track.durationMs)
  const size = large ? 240 : 56

  return (
    <article>
      {cover ? <img src={cover} width={size} height={size} alt={`Okładka: ${track.title}`} /> : <p>Brak okładki</p>}
      <h3>{track.title}</h3>
      <p>{artist || 'Nieznany wykonawca'} · {formatTime(track.durationMs)}</p>
      {large && track.elapsedSeconds !== undefined && track.durationMs > 0 && (
        <p>
          <progress aria-label="Postęp odtwarzania" value={elapsedMs} max={track.durationMs} />
          {' '}{formatTime(elapsedMs)} / {formatTime(track.durationMs)}
          {track.isPaused && ' · Wstrzymano'}
        </p>
      )}
      <p>
        <a href={spotifyUrl} target="_blank" rel="noreferrer">
          {hasSpotifyId ? 'Słuchaj w Spotify' : 'Szukaj w Spotify'}
        </a>
        {actions && id && (
          <>
            {' '}
            <button type="button" disabled={!actions.canFavorite || actions.busy} onClick={() => actions.toggleFavorite(id, favorite)}>
              {favorite ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}
            </button>
          </>
        )}
        {actions?.propose && (
          <>
            {' '}
            <button type="button" disabled={actions.busy} onClick={() => actions.propose(id)}>
              Zgłoś utwór
            </button>
          </>
        )}
      </p>
      {onVote && (
        <p>
          Głosy: {track.votesCount}{' '}
          <button type="button" disabled={!actions.signedIn || actions.busy} onClick={() => onVote(track)}>
            {track.hasVoted ? 'Cofnij głos' : 'Zagłosuj'}
          </button>
        </p>
      )}
    </article>
  )
}

export function NowPlaying({ status, actions }) {
  const track = status.data?.nowPlaying
  return (
    <section aria-labelledby="now-playing">
      <h2 id="now-playing">Teraz gra</h2>
      <RequestState result={status} />
      {track
        ? <Track key={track.songId} track={track} large actions={actions} />
        : status.data && <p>{status.data.message || 'Nic teraz nie gra.'}</p>}
    </section>
  )
}

export function TrackList({ tracks, actions, onVote, empty }) {
  if (!tracks.length) return <p>{empty}</p>
  return (
    <ol>
      {tracks.map((track) => (
        <li key={track.queueItemId ?? track.songId ?? track.id}>
          <Track track={track} actions={actions} onVote={onVote} />
        </li>
      ))}
    </ol>
  )
}
