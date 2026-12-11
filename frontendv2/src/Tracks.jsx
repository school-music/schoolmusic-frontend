import { useEffect, useState } from 'react'
import { getTrackDetails } from './api.js'
import Icon from './Icon.jsx'
import { SectionHeading } from './Layout.jsx'

function formatTime(ms) {
  const seconds = Math.floor(Math.max(0, ms || 0) / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export function RequestState({ result }) {
  if (result.loading) return <p className="request-state" role="status">Ładowanie…</p>
  if (result.error) return <p className="request-state" role="alert">{result.error}</p>
  return null
}

export function TrackCover({ src, large, fallbackIcon = 'note' }) {
  const [failed, setFailed] = useState(false)
  const size = large ? 224 : 44
  if (!src || failed) {
    if (large) return null
    return <div className="track-cover track-cover-placeholder" aria-hidden="true"><Icon name={fallbackIcon} /></div>
  }
  return <img className="track-cover" src={src} width={size} height={size} alt="" loading={large ? 'eager' : 'lazy'} onError={() => setFailed(true)} />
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
  const trackReference = id ? { songId: id } : hasSpotifyId ? { spotifyId } : null
  const spotifyUrl = hasSpotifyId
    ? `https://open.spotify.com/track/${spotifyId}`
    : `https://open.spotify.com/search/${encodeURIComponent(`${track.title} ${artist || ''}`.trim())}`
  const favorite = actions?.favorites.find((item) => id ? item.id === id : hasSpotifyId && item.spotifyId === spotifyId)
  const elapsedMs = Math.max(0, Math.min((track.elapsedSeconds ?? 0) * 1000, track.durationMs))
  const hasProgress = large && track.elapsedSeconds !== undefined && track.durationMs > 0
  const votes = track.votesCount ?? 0
  const voteLabel = track.hasVoted ? 'Cofnij głos' : 'Zagłosuj'

  return (
    <article className={large ? 'current-track' : 'track'}>
      <div className="track-identity">
        <TrackCover key={cover} src={cover} large={large} />
        <div className="track-info">
          <h3 title={large ? undefined : track.title}>{track.title}</h3>
          <div className="track-byline">
            <p title={large ? undefined : artist}>{artist || 'Nieznany wykonawca'}</p>
            {showVotes && <span className="track-duration">{formatTime(track.durationMs)}</span>}
          </div>
        </div>
      </div>
      <div className="track-meta">
        {hasProgress ? (
          <div className="track-progress">
            <progress aria-label="Postęp odtwarzania" value={elapsedMs} max={track.durationMs} />
            <div className="track-times">
              <span>{formatTime(elapsedMs)}</span><span>{formatTime(track.durationMs)}</span>
            </div>
          </div>
        ) : !showVotes && <span className="track-duration">{formatTime(track.durationMs)}</span>}
        {onVote ? (
          <button className="track-vote" type="button"
            disabled={!actions.signedIn || actions.busy || actions.canVote === false || Boolean(track.status && track.status !== 'queued')}
            aria-pressed={Boolean(track.hasVoted)} title={voteLabel} onClick={() => onVote(track)}>
            <Icon name={track.hasVoted ? 'check' : 'up'} />
            <span className="ui-label">{voteLabel}. Głosy: </span>{votes}
          </button>
        ) : showVotes && <span className="track-vote-count"><Icon name="up" /><span className="ui-label">Głosy: </span>{votes}</span>}
        {!readOnly && (
          <div className="track-actions">
            {actions?.propose && trackReference && (
              <button className="track-propose" type="button" disabled={actions.busy || actions.canPropose === false} title="Zgłoś utwór" onClick={() => actions.propose(trackReference)}>
                <Icon name="plus" /><span className="ui-label">Zgłoś utwór</span>
              </button>
            )}
            <a href={spotifyUrl} target="_blank" rel="noreferrer" title={hasSpotifyId ? 'Słuchaj w Spotify' : 'Szukaj w Spotify'}>
              <Icon name="spotify" /><span className="ui-label">{hasSpotifyId ? 'Słuchaj w Spotify' : 'Szukaj w Spotify'}</span>
            </a>
            {actions && trackReference && (
              <button className="track-favorite" type="button" disabled={!actions.canFavorite || actions.busy}
                aria-pressed={Boolean(favorite)} title={favorite ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}
                onClick={() => actions.toggleFavorite(trackReference, favorite?.id)}>
                <Icon name="heart" filled={Boolean(favorite)} />
                <span className="ui-label">{favorite ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

const idleTitles = {
  Lesson: 'Trwają lekcje',
  Break: 'Czekamy na muzykę',
  Holiday: 'Dzień wolny',
  AfterHours: 'Po lekcjach',
}

export function NowPlaying({ status, actions, readOnly, scheduleLink = false }) {
  const data = status.data
  const track = data?.nowPlaying
  const nextBreak = data?.nextBreakStartsAt
  const muted = data?.muteReason && data.currentState !== 'Holiday'
  let idleTitle = 'Radio szkolne'
  if (status.error) idleTitle = 'Radio niedostępne'
  if (data) idleTitle = muted ? 'Radio jest wyciszone' : idleTitles[data.currentState] ?? 'Nic teraz nie gra'

  return (
    <section className="panel now-playing" aria-labelledby="now-playing">
      {track
        ? <>
            <SectionHeading id="now-playing" title={track.isPaused ? 'Odtwarzanie wstrzymane' : 'Teraz gra'} icon={track.isPaused ? 'pause' : 'radio'} />
            <Track key={track.songId} track={track} large actions={actions} readOnly={readOnly} />
          </>
        : <>
            <SectionHeading id="now-playing" title={data ? 'Poza anteną' : 'Stan radia'} icon="radio" />
            <div className="radio-idle">
              <h3>{idleTitle}</h3>
              <RequestState result={status} />
              {data && <p className="radio-description">{nextBreak && !muted ? 'Radio wróci na następnej przerwie.' : data.message || 'Nic teraz nie gra.'}</p>}
            </div>
            {(nextBreak || scheduleLink) && (
              <div className="radio-idle-meta">
                {nextBreak && <span className="next-break"><Icon name="clock" />Następna przerwa <time dateTime={nextBreak}>{nextBreak.slice(11, 16)}</time></span>}
                {scheduleLink && <a className="text-link" href="#informacje">Harmonogram <Icon name="arrow" /></a>}
              </div>
            )}
          </>}
    </section>
  )
}

export function TrackList({ tracks, actions, onVote, readOnly, showVotes, showDurationBars, showVoteBars, numbered }) {
  if (!tracks.length) return null
  const showBars = showDurationBars || showVoteBars
  const barValue = (track) => (showVoteBars ? track.votesCount : track.durationMs) ?? 0
  const maxValue = showBars ? Math.max(1, ...tracks.map(barValue)) : 1
  return (
    <ol className={`track-list${showBars ? ' track-list-meter' : ''}${numbered ? ' track-list-numbered' : ''}`} role="list">
      {tracks.map((track, index) => (
        <li key={track.queueItemId ?? track.songId ?? track.id ?? track.spotifyId ?? track.externalId}
          style={showBars ? { '--track-length': `${barValue(track) / maxValue * 100}%` } : undefined}>
          {numbered && <span className="track-position" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>}
          <Track track={track} actions={actions} onVote={onVote} readOnly={readOnly} showVotes={showVotes || showVoteBars} />
        </li>
      ))}
    </ol>
  )
}
