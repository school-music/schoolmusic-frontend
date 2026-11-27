import { useEffect, useState } from 'react'
import { getTrackDetails } from './api.js'
import Icon from './Icon.jsx'

function formatTime(ms) {
  const seconds = Math.floor(Math.max(0, ms || 0) / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export function RequestState({ result }) {
  if (result.loading) return <p>Ładowanie…</p>
  if (result.error) return <p role="alert">{result.error}</p>
  return null
}

function Track({ track, large = false, actions, onVote, readOnly, showVotes }) {
  const id = track.songId ?? track.id
  const needsDetails = !(track.artistName || track.artist) || (!readOnly && track.source === undefined && !track.spotifyId)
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
  const elapsedMs = Math.max(0, Math.min((track.elapsedSeconds ?? 0) * 1000, track.durationMs))
  const hasProgress = large && track.elapsedSeconds !== undefined && track.durationMs > 0
  const showDuration = !hasProgress
  const size = large ? 240 : 56

  return (
    <article className={large ? 'current-track' : 'track'}>
      {cover
        ? <img className="track-cover" src={cover} width={size} height={size} alt="" loading={large ? 'eager' : 'lazy'} />
        : <div className="track-cover track-cover-placeholder"><Icon name="note" /><span className="track-cover-label">Brak okładki</span></div>}
      <div className="track-body">
        <div className="track-info">
          <h3 title={large ? undefined : track.title}>{track.title}</h3>
          <p title={large ? undefined : artist}>{artist || 'Nieznany wykonawca'}</p>
          {onVote && <span className="vote-row-duration">{formatTime(track.durationMs)}</span>}
        </div>
        {(showVotes || onVote) && (
          <p className="track-votes">
            <span><span className="ui-label">Głosy: </span>{track.votesCount}</span>
            {onVote && (
              <button className="track-vote" type="button"
                disabled={!actions.signedIn || actions.busy || actions.canVote === false || Boolean(track.status && track.status !== 'queued')}
                aria-pressed={Boolean(track.hasVoted)}
                title={track.hasVoted ? 'Cofnij głos' : 'Zagłosuj'} onClick={() => onVote(track)}>
                <Icon name="check" /><span className="ui-label">{track.hasVoted ? 'Cofnij głos' : 'Zagłosuj'}</span>
              </button>
            )}
          </p>
        )}
        {(showDuration || !readOnly) && (
          <div className="track-meta">
            {showDuration && <span className="track-duration">{formatTime(track.durationMs)}</span>}
            {!readOnly && (
              <div className="track-actions">
                {actions?.propose && (
                  <button type="button" disabled={actions.busy || actions.canPropose === false} title="Zgłoś utwór" onClick={() => actions.propose(id)}>
                    <Icon name="plus" /><span className="ui-label">Zgłoś utwór</span>
                  </button>
                )}
                <a href={spotifyUrl} target="_blank" rel="noreferrer" title={hasSpotifyId ? 'Słuchaj w Spotify' : 'Szukaj w Spotify'}>
                  <Icon name="spotify" /><span className="ui-label">{hasSpotifyId ? 'Słuchaj w Spotify' : 'Szukaj w Spotify'}</span>
                </a>
                {actions && id && (
                  <button className="track-favorite" type="button" disabled={!actions.canFavorite || actions.busy}
                    aria-pressed={Boolean(favorite)} title={favorite ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}
                    onClick={() => actions.toggleFavorite(id, favorite)}>
                    <Icon name="heart" filled={favorite} />
                    <span className="ui-label">{favorite ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        {hasProgress && (
          <div className="track-progress">
            <div className="track-meter" style={{ '--played': `${elapsedMs / track.durationMs * 100}%` }}>
              <progress aria-label="Postęp odtwarzania" value={elapsedMs} max={track.durationMs} />
            </div>
            <div className="track-times">
              <span>{formatTime(elapsedMs)}</span>{' '}
              {track.isPaused && <span>Wstrzymano</span>}{' '}
              <span>{formatTime(track.durationMs)}</span>
            </div>
          </div>
        )}
      </div>
    </article>
  )
}

export function NowPlaying({ status, actions, readOnly }) {
  const track = status.data?.nowPlaying
  return (
    <section className={track ? 'now-playing has-track' : 'now-playing'} aria-labelledby="now-playing">
      <h2 id="now-playing">Teraz gra</h2>
      <RequestState result={status} />
      {track
        ? <Track key={track.songId} track={track} large actions={actions} readOnly={readOnly} />
        : status.data && <p>{status.data.message || 'Nic teraz nie gra.'}</p>}
    </section>
  )
}

export function TrackList({ tracks, actions, onVote, empty, readOnly, showVotes, showDurationBars, showVoteBars }) {
  if (!tracks.length) return <p>{empty}</p>
  const showBars = showDurationBars || showVoteBars
  const barValue = (track) => (showVoteBars ? track.votesCount : track.durationMs) ?? 0
  const maxValue = showBars ? Math.max(1, ...tracks.map(barValue)) : 1
  return (
    <ol className={`track-list${showVotes ? ' track-list-votes' : ''}`} role="list">
      {tracks.map((track) => (
        <li key={track.queueItemId ?? track.songId ?? track.id}
          style={showBars ? { '--track-length': `${barValue(track) / maxValue * 100}%` } : undefined}>
          <Track track={track} actions={actions} onVote={onVote} readOnly={readOnly} showVotes={showVotes} />
        </li>
      ))}
    </ol>
  )
}
