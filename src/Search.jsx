import { useEffect, useRef } from 'react'
import { useApiData } from './api.js'
import { RequestState, TrackList } from './Tracks.jsx'
import Icon from './Icon.jsx'

export function TrackSearch({ search, setSearch, actions, desktop = false, mobile = false, children }) {
  const debounce = useRef(null)
  const query = search && new URLSearchParams({ search: search.text, page: search.page })
  const results = useApiData(query && `/tracks?${query}`, { revision: search?.revision })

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
      <form role="search" onSubmit={submit}>
        <label>
          <span className={desktop || mobile ? 'ui-label' : undefined}>Utwór lub wykonawca:</span>{' '}
          <input
            name="search"
            type="search"
            placeholder="Szukaj"
            defaultValue={search?.text}
            onChange={(event) => {
              const text = event.target.value.trim()
              if (!text) setSearch(null)
              if (mobile) {
                clearTimeout(debounce.current)
                if (text) debounce.current = setTimeout(() => searchFor(text), 300)
              }
            }}
          />
        </label>{' '}
        <button className={desktop || mobile ? 'search-submit' : undefined}>
          {(desktop || mobile) && <Icon name="search" />}<span className={desktop || mobile ? 'ui-label' : undefined}>Szukaj</span>
        </button>
      </form>
      <div className="search-hints">
        {!search && !mobile && <p>Wyniki z katalogu radiowęzła.</p>}
        {!actions.signedIn && <p><a href="#konto">Zaloguj się</a>, aby zgłaszać utwory i zapisywać ulubione.</p>}
        {children}
      </div>
      <RequestState result={results} />
      {results.data && (
        <>
          <TrackList tracks={results.data.items} actions={actions} empty="Brak wyników." />
          {results.data.totalPages > 1 && (
            <p className="search-pagination">
              <button type="button" disabled={search.page <= 1} onClick={() => setSearch({ ...search, page: search.page - 1 })}>Poprzednia</button>
              {' '}Strona {search.page} z {results.data.totalPages}{' '}
              <button type="button" disabled={search.page >= results.data.totalPages} onClick={() => setSearch({ ...search, page: search.page + 1 })}>Następna</button>
            </p>
          )}
        </>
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
      <h2 id="search-title" className="ui-label">Szukaj</h2>
      <button className="search-close ui-label" type="button" onClick={onClose}>Zamknij wyszukiwanie</button>
      {children}
    </dialog>
  )
}
