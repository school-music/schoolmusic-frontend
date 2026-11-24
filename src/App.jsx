import { useEffect, useState } from 'react'
import { request, useApiData } from './api.js'
import { NowPlaying, RequestState, TrackList } from './Tracks.jsx'

const pages = [
  ['glowna', 'Główna'],
  ['szukaj', 'Szukaj'],
  ['ustawienia', 'Ustawienia'],
  ['statystyki', 'Statystyki'],
  ['projektor', 'Projektor'],
]

function currentPage() {
  const page = window.location.hash.slice(1)
  return pages.some(([id]) => id === page) ? page : 'glowna'
}

function Home({ token, actions, favoriteResult, runAction }) {
  const [selectedBreak, setSelectedBreak] = useState('')
  const [queueRevision, setQueueRevision] = useState(0)
  const status = useApiData('/system/status', { interval: 3000 })
  const schedule = useApiData('/breaks', { interval: 60000 })
  const breaks = schedule.data?.przerwy ?? []
  const breakNumber = status.data?.currentBreakNumber ?? status.data?.nextBreakNumber
  const defaultBreak = breaks.find((item) => item.breakNumber === breakNumber) ?? breaks[0]
  const manualBreak = breaks.find((item) => item.id === Number(selectedBreak))
  const breakId = (manualBreak ?? defaultBreak)?.id
  const queuePath = breakId ? `/queue/break/${breakId}` : null
  const voting = useApiData(queuePath, { token, interval: 10000, revision: queueRevision })
  const plan = useApiData(queuePath && `${queuePath}/plan`, { interval: 10000, revision: queueRevision })

  function vote(track) {
    runAction(async () => {
      const response = track.hasVoted
        ? await request(`/queue/vote/${track.queueItemId}`, { token, method: 'DELETE' })
        : await request('/queue/vote', { token, method: 'POST', body: { queueItemId: track.queueItemId } })
      setQueueRevision((previous) => previous + 1)
      return response?.message || (track.hasVoted ? 'Cofnięto głos.' : 'Oddano głos.')
    })
  }

  return (
    <>
      <NowPlaying status={status} actions={actions} />

      <RequestState result={schedule} />
      {breaks.length > 0 && (
        <label>
          Przerwa dla kolejki i głosowania:{' '}
            <select value={manualBreak?.id ?? ''} onChange={(event) => setSelectedBreak(event.target.value)}>
              <option value="">Automatycznie (przerwa {defaultBreak.breakNumber})</option>
            {breaks.map((item) => (
              <option key={item.id} value={item.id}>
                Przerwa {item.breakNumber} ({item.startAt.slice(11, 16)}–{item.endsAt.slice(11, 16)})
              </option>
            ))}
          </select>
        </label>
      )}
      {schedule.data && !breakId && <p>Nie ma zaplanowanych przerw.</p>}

      <section>
        <h2>Kolejka</h2>
        <RequestState result={plan} />
        {plan.data && (
          <TrackList
            tracks={plan.data.tracks.filter((track) => track.queueItemId !== status.data?.nowPlaying?.queueItemId)}
            actions={actions}
            empty="Brak kolejnych utworów w planie odtwarzania."
          />
        )}
      </section>

      <section>
        <h2>Głosowanie</h2>
        <RequestState result={voting} />
        {voting.data && (
          <TrackList
            tracks={voting.data.queue}
            actions={{ ...actions, busy: actions.busy || voting.refreshing }}
            onVote={vote}
            empty="Brak utworów do głosowania."
          />
        )}
      </section>

      <section>
        <h2>Ulubione</h2>
        {!token && <p><a href="#ustawienia">Zaloguj się</a>, aby zapisywać utwory i głosować.</p>}
        <RequestState result={favoriteResult} />
        {favoriteResult.data && <TrackList tracks={actions.favorites} actions={actions} empty="Nie masz jeszcze ulubionych utworów." />}
      </section>
    </>
  )
}

function Search({ actions }) {
  const [search, setSearch] = useState(null)
  const query = search && new URLSearchParams({ search: search.text, page: search.page })
  const results = useApiData(query && `/tracks?${query}`)

  function submit(event) {
    event.preventDefault()
    const text = new FormData(event.currentTarget).get('search').trim()
    if (text) setSearch({ text, page: 1 })
  }

  return (
    <>
      <form onSubmit={submit}>
        <label>Utwór lub wykonawca: <input name="search" type="search" required /></label>{' '}
        <button>Szukaj</button>
      </form>
      <p>Wyszukiwanie obejmuje utwory zapisane w katalogu radiowęzła.</p>
      <RequestState result={results} />
      {results.data && (
        <>
          <TrackList tracks={results.data.items} actions={actions} empty="Brak wyników." />
          {results.data.totalPages > 1 && (
            <p>
              <button type="button" disabled={search.page <= 1} onClick={() => setSearch({ ...search, page: search.page - 1 })}>Poprzednia</button>
              {' '}Strona {search.page} z {results.data.totalPages}{' '}
              <button type="button" disabled={search.page >= results.data.totalPages} onClick={() => setSearch({ ...search, page: search.page + 1 })}>Następna</button>
            </p>
          )}
        </>
      )}
    </>
  )
}

function Settings({ session, busy, onLogin, onLogout }) {
  function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    onLogin(fields.get('name').trim(), fields.get('password'))
    form.elements.password.value = ''
  }

  if (session) {
    return (
      <>
        <p>Zalogowano jako {session.username}.</p>
        <button type="button" disabled={busy} onClick={onLogout}>Wyloguj się</button>
      </>
    )
  }

  return (
    <form onSubmit={submit}>
      <p><label>Login: <input name="name" autoComplete="username" required /></label></p>
      <p><label>Hasło: <input name="password" type="password" autoComplete="current-password" required /></label></p>
      <button disabled={busy}>Zaloguj się</button>
    </form>
  )
}

function Statistics() {
  const songs = useApiData('/rankings/songs?period=week')
  const artists = useApiData('/rankings/artists?period=week')

  return (
    <>
      <section>
        <h2>Najpopularniejsze utwory w tym tygodniu</h2>
        <RequestState result={songs} />
        {songs.data && (songs.data.songs.length ? (
          <ol>
            {songs.data.songs.map((song) => (
              <li key={song.songId}>{song.title} — {song.artistName} · Odtworzenia: {song.playsCount} · Głosy: {song.totalVotes}</li>
            ))}
          </ol>
        ) : <p>Brak danych o utworach.</p>)}
      </section>
      <section>
        <h2>Najpopularniejsi wykonawcy w tym tygodniu</h2>
        <RequestState result={artists} />
        {artists.data && (artists.data.artists.length ? (
          <ol>
            {artists.data.artists.map((artist) => (
              <li key={artist.artistId}>{artist.artistName} · Odtworzenia: {artist.playsCount} · Głosy: {artist.totalVotes}</li>
            ))}
          </ol>
        ) : <p>Brak danych o wykonawcach.</p>)}
      </section>
    </>
  )
}

function Projector() {
  const status = useApiData('/system/status', { interval: 3000 })
  return (
    <>
      <NowPlaying status={status} />
      {status.data?.nowPlaying && <p>{status.data.message}</p>}
    </>
  )
}

function App() {
  const [page, setPage] = useState(currentPage)
  const [session, setSession] = useState(null)
  const [favoriteRevision, setFavoriteRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const token = session?.jwtSecurityToken
  const favoriteResult = useApiData(token ? '/tracks/favourites' : null, { token, revision: favoriteRevision })

  useEffect(() => {
    function changePage() {
      setPage(currentPage())
      setNotice(null)
    }
    window.addEventListener('hashchange', changePage)
    return () => window.removeEventListener('hashchange', changePage)
  }, [])

  async function runAction(action) {
    setBusy(true)
    setNotice(null)
    try {
      setNotice({ message: await action() })
    } catch (error) {
      setNotice({ message: error.message, error: true })
    } finally {
      setBusy(false)
    }
  }

  function login(name, password) {
    runAction(async () => {
      const data = await request('/auth/login', { method: 'POST', body: { name, password } })
      if (!data?.jwtSecurityToken) throw new Error('Backend nie zwrócił tokenu logowania.')
      setSession(data)
      return 'Zalogowano.'
    })
  }

  function toggleFavorite(id, favorite) {
    runAction(async () => {
      await (favorite
        ? request(`/tracks/favourites/${id}`, { token, method: 'DELETE' })
        : request(`/tracks/${id}/favourites`, { token, method: 'POST' }))
      setFavoriteRevision((previous) => previous + 1)
      return favorite ? 'Usunięto z ulubionych.' : 'Dodano do ulubionych.'
    })
  }

  function propose(id) {
    runAction(async () => {
      const data = await request('/queue/propose', { token, method: 'POST', body: { songId: id } })
      return data?.message || 'Zgłoszono utwór.'
    })
  }

  const actions = {
    favorites: favoriteResult.data?.tracks ?? [],
    signedIn: Boolean(token),
    canFavorite: Boolean(favoriteResult.data) && !favoriteResult.refreshing,
    busy,
    toggleFavorite,
  }

  return (
    <>
      <header>
        <strong>SchoolMusic</strong>
        <nav aria-label="Menu główne">
          {pages.map(([id, label]) => (
            <span key={id}>
              <a href={`#${id}`} aria-current={page === id ? 'page' : undefined}>{label}</a>{' '}
            </span>
          ))}
        </nav>
      </header>
      <main>
        <h1>{pages.find(([id]) => id === page)[1]}</h1>
        {notice && <p role={notice.error ? 'alert' : 'status'}>{notice.message}</p>}
        {page === 'glowna' && <Home token={token} actions={actions} favoriteResult={favoriteResult} runAction={runAction} />}
        {page === 'szukaj' && <Search actions={{ ...actions, propose: token ? propose : null }} />}
        {page === 'ustawienia' && (
          <Settings session={session} busy={busy} onLogin={login} onLogout={() => {
            setSession(null)
            setNotice({ message: 'Wylogowano.' })
          }} />
        )}
        {page === 'statystyki' && <Statistics />}
        {page === 'projektor' && <Projector />}
      </main>
    </>
  )
}

export default App
