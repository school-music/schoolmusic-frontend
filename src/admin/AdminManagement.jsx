import { useState } from 'react'
import { useApiData } from '../api.js'
import { RequestState } from '../Tracks.jsx'
import { AdminNotice, CatalogPicker, PageButtons } from './AdminFields.jsx'
import useAdminAction from './useAdminAction.js'

const roles = [
  [1, 'Użytkownik'],
  [2, 'Moderator'],
  [3, 'Administrator'],
  [4, 'Główny administrator'],
]

function roleName(rankId) {
  return roles.find(([id]) => id === rankId)?.[1]
}

function defaultSongDeleteId(song, songs) {
  // The API accepts either identifier and takes the first match; avoid ambiguous deletions.
  return [song.id, song.songId].find((id) => !songs.some(
    (other) => other.id !== song.id && (other.id === id || other.songId === id),
  ))
}

export function AdminUsers({ token, currentUserId }) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const { busy, revision, notice, refresh, save } = useAdminAction(token)
  const query = new URLSearchParams({ page, search })
  const users = useApiData(`/users?${query}`, { token, revision })

  function findUsers(event) {
    event.preventDefault()
    setSearch(new FormData(event.currentTarget).get('search').trim())
    setPage(1)
    refresh()
  }

  function updateRole(event, user) {
    event.preventDefault()
    const rankId = Number(new FormData(event.currentTarget).get('rankId'))
    if (rankId === user.rankId || user.id === currentUserId) return
    if (!window.confirm(`Zmienić rolę konta ${user.userLogin} na „${roleName(rankId)}”?`)) return
    save(`/users/${user.id}/role`, { method: 'PUT', body: { rankId }, message: 'Zmieniono rolę użytkownika.' })
  }

  return (
    <section>
      <h2>Zarządzanie użytkownikami</h2>
      <p>Nowa rola obowiązuje po ponownym zalogowaniu użytkownika.</p>
      <AdminNotice notice={notice} />
      <form onSubmit={findUsers}>
        <label>Login użytkownika: <input type="search" name="search" /></label>{' '}
        <button>Szukaj użytkowników</button>
      </form>
      <RequestState result={users} />
      {users.data && (
        <>
          {users.data.users.length ? (
            <ul>
              {users.data.users.map((user) => (
                <li key={user.id}>
                  <strong>{user.userLogin}</strong> · {roleName(user.rankId) || user.rankName}{' '}
                  {user.id === currentUserId
                    ? '(Twoje konto)'
                    : (
                      <form key={user.rankId} onSubmit={(event) => updateRole(event, user)}>
                        <label>
                          Rola konta {user.userLogin}:{' '}
                          <select name="rankId" defaultValue={user.rankId} disabled={busy || users.refreshing}>
                            {roles.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                          </select>
                        </label>{' '}
                        <button disabled={busy || users.refreshing}>Zapisz rolę</button>
                      </form>
                    )}
                </li>
              ))}
            </ul>
          ) : <p>Brak pasujących użytkowników.</p>}
          <PageButtons page={page} totalPages={users.data.totalPages} onChange={setPage} />
        </>
      )}
    </section>
  )
}

function DefaultSongs({ token }) {
  const { busy, revision, notice, save } = useAdminAction(token)
  const path = '/admin/default-songs'
  const songs = useApiData(path, { token, revision })
  const disabled = busy || songs.refreshing

  function remove(id, title) {
    if (window.confirm(`Usunąć „${title}” z listy utworów domyślnych?`)) {
      save(`${path}/${id}`, { method: 'DELETE', message: 'Usunięto utwór domyślny.' })
    }
  }

  return (
    <section>
      <h3>Utwory domyślne</h3>
      <p>Ta lista jest używana, gdy kolejka jest pusta. Automatyczne odtwarzanie wymaga utworów dostępnych w Spotify i połączonego urządzenia.</p>
      <AdminNotice notice={notice} />
      <RequestState result={songs} />
      {songs.data && (
        <>
          <CatalogPicker
            label="Tytuł lub wykonawca"
            actionLabel="Dodaj do utworów domyślnych"
            disabled={disabled}
            onPick={(songId) => save(path, { body: { songId }, message: 'Dodano utwór domyślny.' })}
          />
          {songs.data.length ? (
            <ul>
              {songs.data.map((song) => {
                const deleteId = defaultSongDeleteId(song, songs.data)
                return (
                  <li key={song.id}>
                    {song.title} — {song.artistName}{!song.isActive && ' (nieaktywny)'}{' '}
                    {deleteId === undefined
                      ? '(Nie można usunąć: niejednoznaczny identyfikator w API)'
                      : <button type="button" disabled={disabled} onClick={() => remove(deleteId, song.title)}>Usuń z utworów domyślnych</button>}
                  </li>
                )
              })}
            </ul>
          ) : <p>Nie skonfigurowano utworów domyślnych.</p>}
        </>
      )}
    </section>
  )
}

function SpotifyStatus({ token }) {
  const [revision, setRevision] = useState(0)
  const status = useApiData('/spotify-playback/status', { token, revision })
  const spotify = status.data

  return (
    <section>
      <h3>Spotify Connect</h3>
      <RequestState result={status} />
      {spotify && (
        <ul>
          <li>Konfiguracja: {spotify.configured ? 'gotowa' : 'niekompletna'}</li>
          <li>Konto Spotify: {spotify.connected ? 'połączone' : 'niepołączone'}</li>
          <li>Urządzenie: {spotify.deviceName || 'nie ustawiono'} ({spotify.deviceAvailable ? 'dostępne' : 'niedostępne'})</li>
          {spotify.needsReauthorization && <li>Konto Spotify wymaga ponownej autoryzacji.</li>}
        </ul>
      )}
      {spotify?.message && <p>{spotify.message}</p>}
      <button type="button" disabled={status.loading || status.refreshing} onClick={() => setRevision((previous) => previous + 1)}>
        Sprawdź połączenie
      </button>
      <p>Klucze Spotify, strefę czasową i inne ustawienia wdrożenia zmienia się na serwerze.</p>
    </section>
  )
}

export function AdminConfiguration({ token }) {
  return (
    <section>
      <h2>Konfiguracja radiowęzła</h2>
      <DefaultSongs token={token} />
      <SpotifyStatus token={token} />
    </section>
  )
}
