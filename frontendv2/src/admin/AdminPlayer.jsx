import { useApiData } from '../api.js'
import { RequestState } from '../Tracks.jsx'
import { ActionNotice, SectionHeading } from '../Layout.jsx'
import Icon from '../Icon.jsx'
import useAdminAction from './useAdminAction.js'

export default function AdminPlayer({ token }) {
  const { busy, revision, notice, refresh, save } = useAdminAction(token)
  const status = useApiData('/player/status', { revision })
  const player = status.data

  function setVolume(event) {
    event.preventDefault()
    const volume = Number(new FormData(event.currentTarget).get('volume'))
    save('/player/volume', { body: { volume }, message: 'Zapisano głośność.' })
  }

  return (
    <section className="admin-section">
      <SectionHeading title="Sterowanie muzyką" icon="play">
        <button className="button" type="button" disabled={busy} onClick={refresh}>Odśwież stan</button>
      </SectionHeading>
      <div className="admin-body">
        <ActionNotice notice={notice} />
        <RequestState result={status} />
        {player && (
          <div className="admin-player-status">
            <span className="status-tag" data-positive={player.isPlaying}><span className="status-dot" />
              {player.isPlaying ? 'Odtwarzanie' : player.isPaused ? 'Pauza' : 'Nic teraz nie gra'}
            </span>
            {player.title && <strong>{player.title}{player.artist && ` — ${player.artist}`}</strong>}
            {player.source !== 'None' && <p>Głośność: {player.volume}%</p>}
          </div>
        )}
        <div className="admin-actions">
          <button className="button" type="button" disabled={busy} onClick={() => save('/player/pause', { message: 'Wstrzymano odtwarzanie.' })}><Icon name="pause" />Wstrzymaj</button>
          <button className="button button-primary" type="button" disabled={busy} onClick={() => save('/player/resume', { message: 'Wznowiono odtwarzanie.' })}><Icon name="play" />Wznów</button>
          <button className="button" type="button" disabled={busy} onClick={() => save('/player/stop', { message: 'Wysłano polecenie zatrzymania.' })}><Icon name="stop" />Zatrzymaj</button>
          <button className="button" type="button" disabled={busy} onClick={() => save('/player/skip', {
            message: 'Pominięto utwór.',
            failure: 'Brak bieżącego utworu do pominięcia w kolejce.',
          })}><Icon name="skipNext" />Pomiń utwór</button>
        </div>
        <form className="admin-form" key={player?.volume} onSubmit={setVolume}>
          <label>Głośność (0–100%)<input type="number" name="volume" min="0" max="100" defaultValue={player?.volume} required /></label>
          <button className="button" disabled={busy}>Ustaw głośność</button>
        </form>
      </div>
    </section>
  )
}
