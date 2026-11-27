import { useState } from 'react'
import { useApiData } from '../api.js'
import { RequestState } from '../Tracks.jsx'

export function AdminNotice({ notice }) {
  return notice && <p role={notice.error ? 'alert' : 'status'}>{notice.message}</p>
}

export function PageButtons({ page, totalPages, onChange }) {
  if (totalPages < 2) return null
  return (
    <p>
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)}>Poprzednia</button>
      {' '}Strona {page} z {totalPages}{' '}
      <button type="button" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Następna</button>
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
      <form onSubmit={submit}>
        <label>{label}: <input name="search" type="search" required /></label>{' '}
        <button>Szukaj w katalogu</button>
      </form>
      <RequestState result={results} />
      {results.data && (
        <>
          {results.data.items.length === 0 && <p>Brak pasujących utworów.</p>}
          <ul>
            {results.data.items.map((song) => (
              <li key={song.id}>
                {song.title} — {song.artistName}{' '}
                <button type="button" disabled={disabled || results.refreshing} onClick={() => onPick(song.id)}>
                  {actionLabel}
                </button>
              </li>
            ))}
          </ul>
          <PageButtons page={search.page} totalPages={results.data.totalPages} onChange={(page) => setSearch({ ...search, page })} />
        </>
      )}
    </>
  )
}
