import { useState } from 'react'
import { useApiData } from '../api.js'
import { RequestState } from '../Tracks.jsx'
import Icon from '../Icon.jsx'

export function PageButtons({ page, totalPages, onChange }) {
  if (totalPages < 2) return null
  return (
    <p className="pagination admin-pagination">
      <button className="button" type="button" disabled={page <= 1} onClick={() => onChange(page - 1)}>Poprzednia</button>
      <span>Strona {page} z {totalPages}</span>
      <button className="button" type="button" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Następna</button>
    </p>
  )
}

export function CatalogPicker({ label, actionLabel, disabled, onPick }) {
  const [search, setSearch] = useState(null)
  const [revision, setRevision] = useState(0)
  const query = search && new URLSearchParams({ search: search.text, page: search.page, pageSize: 10 })
  const results = useApiData(query && `/tracks?${query}`, { revision })

  function submit(event) {
    event.preventDefault()
    const text = new FormData(event.currentTarget).get('search').trim()
    if (!text) return
    setSearch({ text, page: 1 })
    setRevision((previous) => previous + 1)
  }

  return (
    <>
      <form className="admin-form" role="search" onSubmit={submit}>
        <label>{label}<input name="search" type="search" required /></label>
        <button className="button"><Icon name="search" />Szukaj</button>
      </form>
      <RequestState result={results} />
      {results.data && (
        <>
          {results.data.items.length ? (
            <ul className="admin-list" role="list">
              {results.data.items.map((song) => (
                <li key={song.id}>
                  <div><strong>{song.title}</strong><small>{song.artistName}</small></div>
                  <button className="button" type="button" disabled={disabled || results.refreshing} onClick={() => onPick(song.id)}>
                    <Icon name="plus" />{actionLabel}
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="muted">Brak pasujących utworów.</p>}
          <PageButtons page={search.page} totalPages={results.data.totalPages} onChange={(page) => setSearch({ ...search, page })} />
        </>
      )}
    </>
  )
}
