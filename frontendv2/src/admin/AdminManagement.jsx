import { useState } from 'react'
import { useApiData } from '../api.js'
import { RequestState } from '../Tracks.jsx'
import { ActionNotice, SectionHeading } from '../Layout.jsx'
import { CatalogPicker, PageButtons } from './AdminFields.jsx'
import Icon from '../Icon.jsx'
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

export function AdminUsers({ token, currentUserId, canUpdateRoles, canResetPasswords }) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const { busy, revision, notice, refresh, save } = useAdminAction(token)
  const query = new URLSearchParams({ page, search })
  const users = useApiData(`/users?${query}`, { token, revision })
  const disabled = busy || users.refreshing
  const currentRankId = canUpdateRoles ? 4 : 3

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

  function resetPassword(user) {
    if (window.confirm(`Zresetować hasło konta ${user.userLogin} do hasła domyślnego? Użytkownik zostanie wylogowany.`)) {
      save(`/users/${user.id}/reset-password-to-default`, { message: 'Zresetowano hasło użytkownika.' })
    }
  }

  return (
    <section className="admin-section">
      <SectionHeading title="Użytkownicy" icon="account"
        description={canUpdateRoles ? 'Nowa rola obowiązuje po ponownym zalogowaniu użytkownika.' : undefined} />
      <div className="admin-body">
        <ActionNotice notice={notice} />
        <form className="admin-form" role="search" onSubmit={findUsers}>
          <label>Login użytkownika<input type="search" name="search" /></label>
          <button className="button"><Icon name="search" />Szukaj użytkowników</button>
        </form>
        <RequestState result={users} />
        {users.data && (
          <>
            {users.data.users.length ? (
              <ul className="admin-list" role="list">
                {users.data.users.map((user) => {
                  const isCurrentUser = user.id === currentUserId
                  const isSchoolAccount = user.authProvider?.toLowerCase() === 'ldap'
                  const showReset = canResetPasswords && !isCurrentUser && !isSchoolAccount && user.rankId <= currentRankId
                  return (
                    <li key={user.id}>
                      <div>
                        <strong>{user.userLogin}</strong>
                        <small>{roleName(user.rankId) || user.rankName}{isSchoolAccount && ' · Konto szkolne'}</small>
                      </div>
                      {isCurrentUser && <span className="status-tag">Twoje konto</span>}
                      {!isCurrentUser && (canUpdateRoles || showReset) && (
                        <div className="admin-actions admin-user-actions">
                          {canUpdateRoles && (
                            <form className="admin-form" key={user.rankId} onSubmit={(event) => updateRole(event, user)}>
                              <label>
                                <span className="ui-label">Rola konta {user.userLogin}</span>
                                <select name="rankId" defaultValue={user.rankId} disabled={disabled}>
                                  {roles.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                                </select>
                              </label>
                              <button className="button" disabled={disabled}>Zapisz rolę</button>
                            </form>
                          )}
                          {showReset && (
                            <button className="button" type="button" disabled={disabled} onClick={() => resetPassword(user)}
                              aria-label={`Zresetuj hasło konta ${user.userLogin}`}><Icon name="lock" />Zresetuj hasło</button>
                          )}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            ) : <p>Brak pasujących użytkowników.</p>}
            <PageButtons page={page} totalPages={users.data.totalPages} onChange={setPage} />
          </>
        )}
      </div>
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
    <section className="admin-section">
      <SectionHeading title="Utwory domyślne" description="Odtwarzane, gdy kolejka jest pusta" icon="playlist" />
      <div className="admin-body">
        <p>Automatyczne odtwarzanie wymaga utworów dostępnych w Spotify i połączonego urządzenia.</p>
        <ActionNotice notice={notice} />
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
              <ul className="admin-list" role="list">
                {songs.data.map((song) => {
                  const deleteId = defaultSongDeleteId(song, songs.data)
                  return (
                    <li key={song.id}>
                      <div><strong>{song.title}</strong><small>{song.artistName}{!song.isActive && ' (nieaktywny)'}</small></div>
                      {deleteId === undefined
                        ? <small>Nie można usunąć: niejednoznaczny identyfikator w API.</small>
                        : <button className="button" type="button" disabled={disabled} onClick={() => remove(deleteId, song.title)}>Usuń z utworów domyślnych</button>}
                    </li>
                  )
                })}
              </ul>
            ) : <p>Nie skonfigurowano utworów domyślnych.</p>}
          </>
        )}
      </div>
    </section>
  )
}

function SpotifyStatus({ token }) {
  const [revision, setRevision] = useState(0)
  const status = useApiData('/spotify-playback/status', { token, revision })
  const spotify = status.data

  return (
    <section className="admin-section">
      <SectionHeading title="Spotify Connect" icon="spotify" />
      <div className="admin-body">
        <RequestState result={status} />
        {spotify && (
          <ul className="admin-list" role="list">
            <li>Konfiguracja <span className="status-tag" data-positive={spotify.configured}>{spotify.configured ? 'Gotowa' : 'Niekompletna'}</span></li>
            <li>Konto Spotify <span className="status-tag" data-positive={spotify.connected}>{spotify.connected ? 'Połączone' : 'Niepołączone'}</span></li>
            <li><div><strong>Urządzenie</strong><small>{spotify.deviceName || 'Nie ustawiono'}</small></div>
              <span className="status-tag" data-positive={spotify.deviceAvailable}>{spotify.deviceAvailable ? 'Dostępne' : 'Niedostępne'}</span></li>
            {spotify.needsReauthorization && <li>Konto Spotify wymaga ponownej autoryzacji.</li>}
          </ul>
        )}
        {spotify?.message && <p>{spotify.message}</p>}
        <div className="admin-actions">
          <button className="button" type="button" disabled={status.loading || status.refreshing} onClick={() => setRevision((previous) => previous + 1)}>
            Sprawdź połączenie
          </button>
        </div>
        <p>Klucze Spotify, strefę czasową i inne ustawienia wdrożenia zmienia się na serwerze.</p>
      </div>
    </section>
  )
}

export function AdminConfiguration({ token }) {
  return (
    <div className="admin-sections">
      <DefaultSongs token={token} />
      <SpotifyStatus token={token} />
    </div>
  )
}
