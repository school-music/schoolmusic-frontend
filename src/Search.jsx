import { useEffect, useRef } from 'react'
import { useApiData } from './api.js'
import { RequestState, TrackList } from './Tracks.jsx'
import { EmptyState } from './Layout.jsx'
import Icon from './Icon.jsx'

export function TrackSearch({ search, setSearch, token, actions, live = false, children }) {
  const debounce = useRef(null)
  const presentation = useApiData('/presentation')
  const databaseOnly = presentation.data?.enabled && presentation.data.databaseOnlyTracks
  const catalogQuery = search && new URLSearchParams({ search: search.text, page: search.page })
  const spotifyQuery = search && new URLSearchParams({ q: search.text })
  const spotifyPath = databaseOnly ? '/presentation/spotify/search' : '/tracks/search'
  const catalog = useApiData(catalogQuery && `/tracks?${catalogQuery}`, { revision: search?.revision })
  const spotify = useApiData(spotifyQuery && !presentation.loading && `${spotifyPath}?${spotifyQuery}`, { token, revision: search?.revision })
  const catalogTracks = catalog.data?.items ?? []
  const catalogSpotifyIds = new Set(catalogTracks.map((track) => track.spotifyId).filter(Boolean))
  const spotifyTracks = (spotify.data ?? []).filter((track) => !catalogSpotifyIds.has(track.spotifyId))
  const spotifyLoading = Boolean(search && (presentation.loading || spotify.loading))
  const noMatches = catalog.data && !catalogTracks.length && !spotifyTracks.length && (spotify.data || spotify.error)

  useEffect(() => () => clearTimeout(debounce.current), [])

  function searchFor(text) {
    setSearch((previous) => text ? { text, page: 1, revision: (previous?.revision ?? 0) + 1 } : null)
  }

  function submit(event) {
    event.preventDefault()
    clearTimeout(debounce.current)
    searchFor(new FormData(event.currentTarget).get('search').trim())
  }

  return (
    <div className="track-search">
      <form className="search-form" role="search" onSubmit={submit}>
        <label>
          <span className="ui-label">Utwór lub wykonawca</span>
          <Icon name="search" />
          <input
            name="search"
            type="search"
            placeholder="Tytuł lub wykonawca"
            defaultValue={search?.text}
            onChange={(event) => {
              const text = event.target.value.trim()
              if (!text) setSearch(null)
              if (live) {
                clearTimeout(debounce.current)
                if (text) debounce.current = setTimeout(() => searchFor(text), 300)
              }
            }}
          />
        </label>
        <button className="button button-primary">Szukaj</button>
      </form>
      <div className="search-hints">
        {children}
      </div>
      {(catalog.loading || catalog.error || catalogTracks.length > 0) && (
        <section className="search-results" aria-label="Katalog radiowęzła">
          <h3 className="search-source"><Icon name="music" />Katalog radiowęzła</h3>
          <RequestState result={catalog} />
          <TrackList tracks={catalogTracks} actions={actions} />
          {catalog.data?.totalPages > 1 && (
            <p className="pagination">
              <button className="button" type="button" disabled={search.page <= 1} onClick={() => setSearch({ ...search, page: search.page - 1 })}>Poprzednia</button>
              <span>Strona {search.page} z {catalog.data.totalPages}</span>
              <button className="button" type="button" disabled={search.page >= catalog.data.totalPages} onClick={() => setSearch({ ...search, page: search.page + 1 })}>Następna</button>
            </p>
          )}
        </section>
      )}
      {(spotifyLoading || spotify.error || spotifyTracks.length > 0) && (
        <section className="search-results" aria-label="Spotify">
          <h3 className="search-source"><Icon name="spotify" />Spotify</h3>
          {spotifyLoading && <p className="request-state" role="status">Wyszukiwanie w Spotify…</p>}
          {spotify.error && <p className="request-state" role="status">Wyszukiwanie w Spotify jest chwilowo niedostępne.</p>}
          {databaseOnly && spotifyTracks.length > 0 && (
            <p className="request-state">W trybie prezentacji można zgłaszać tylko utwory z katalogu radiowęzła.</p>
          )}
          <TrackList tracks={spotifyTracks} actions={databaseOnly ? { ...actions, propose: undefined } : actions} />
        </section>
      )}
      {noMatches && (
        <EmptyState icon="search" title={spotify.error ? 'Brak wyników w katalogu' : 'Brak wyników'}
          description="Spróbuj wpisać inny tytuł lub nazwę wykonawcy." />
      )}
    </div>
  )
}

export function SearchDialog({ onClose, children }) {
  const dialogRef = useRef(null)
  const startedOutside = useRef(false)

  useEffect(() => {
    const dialog = dialogRef.current
    const previousFocus = document.activeElement
    dialog.showModal()
    dialog.querySelector('input[type="search"]')?.focus()
    return () => {
      dialog.close()
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [])

  function isBackdrop(event) {
    if (event.target !== event.currentTarget) return false
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
    return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom
  }

  return (
    <dialog
      className="search-dialog"
      ref={dialogRef}
      aria-labelledby="search-title"
      onPointerDown={(event) => { startedOutside.current = isBackdrop(event) }}
      onClick={(event) => {
        if (startedOutside.current && isBackdrop(event)) onClose()
        startedOutside.current = false
      }}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <header className="search-dialog-heading">
        <div>
          <p className="eyebrow">Katalog radiowęzła i Spotify</p>
          <h2 id="search-title">Szukaj utworu</h2>
        </div>
        <button className="icon-button" type="button" onClick={onClose} aria-label="Zamknij wyszukiwanie"><Icon name="close" /></button>
      </header>
      {children}
    </dialog>
  )
}
