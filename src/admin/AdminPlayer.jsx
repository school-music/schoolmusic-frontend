import { useApiData } from '../api.js'
import { RequestState } from '../Tracks.jsx'
import { AdminNotice } from './AdminFields.jsx'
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
    <section>
      <h2>Sterowanie muzyką</h2>
      <AdminNotice notice={notice} />
      <RequestState result={status} />
      {player && (
        <p>
          {player.isPlaying ? 'Odtwarzanie' : player.isPaused ? 'Pauza' : 'Nic teraz nie gra'}
          {player.title && `: ${player.title}`}{player.artist && ` — ${player.artist}`}
          {player.source !== 'None' && ` · Głośność: ${player.volume}%`}
        </p>
      )}
      <button type="button" disabled={busy} onClick={refresh}>Odśwież stan odtwarzacza</button>
      <p>
        <button type="button" disabled={busy} onClick={() => save('/player/pause', { message: 'Wstrzymano odtwarzanie.' })}>Wstrzymaj</button>{' '}
        <button type="button" disabled={busy} onClick={() => save('/player/resume', { message: 'Wznowiono odtwarzanie.' })}>Wznów</button>{' '}
        <button type="button" disabled={busy} onClick={() => save('/player/stop', { message: 'Wysłano polecenie zatrzymania.' })}>Zatrzymaj</button>{' '}
        <button type="button" disabled={busy} onClick={() => save('/player/skip', {
          message: 'Pominięto utwór.',
          failure: 'Brak bieżącego utworu do pominięcia w kolejce.',
        })}>Pomiń utwór</button>
      </p>
      <form key={player?.volume} onSubmit={setVolume}>
        <label>Głośność (0–100%): <input type="number" name="volume" min="0" max="100" defaultValue={player?.volume} required /></label>{' '}
        <button disabled={busy}>Ustaw głośność</button>
      </form>
    </section>
  )
}
