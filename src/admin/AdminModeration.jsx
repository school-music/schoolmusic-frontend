import { useState } from 'react'
import { useApiData } from '../api.js'
import { RequestState } from '../Tracks.jsx'
import { AdminNotice, CatalogPicker, PageButtons } from './AdminFields.jsx'
import useAdminAction from './useAdminAction.js'

export default function AdminModeration({ token }) {
  const [page, setPage] = useState(1)
  const { busy, revision, notice, refresh, save } = useAdminAction(token)
  const pending = useApiData('/moderation/pending', { token, revision, interval: 15000 })
  const greenlist = useApiData(`/moderation/greenlist?page=${page}`, { token, revision })

  return (
    <section>
      <h2>Moderacja utworów</h2>
      <AdminNotice notice={notice} />
      <button type="button" disabled={busy} onClick={refresh}>Odśwież listy</button>

      <h3>Oczekujące propozycje</h3>
      <p>Zatwierdzenie dodaje utwór do kolejki przerwy i do zielonej listy.</p>
      <RequestState result={pending} />
      {pending.data && (pending.data.proposals.length ? (
        <ul>
          {pending.data.proposals.map((song) => (
            <li key={song.id}>
              {song.title || `Utwór nr ${song.songId}`} — {song.artist || 'Nieznany wykonawca'}
              {' · '}Przerwa {song.breakNumber ?? `ID ${song.breakId}`}
              {song.submittedBy && ` · Zgłosił: ${song.submittedBy}`}
              {' '}
              {/^[a-zA-Z0-9]{22}$/.test(song.spotifyId || '') && (
                <a href={`https://open.spotify.com/track/${song.spotifyId}`} target="_blank" rel="noreferrer">Sprawdź w Spotify</a>
              )}{' '}
              <button
                type="button"
                disabled={busy || pending.refreshing}
                onClick={() => save(`/moderation/approve/${encodeURIComponent(song.id)}`, { message: 'Zatwierdzono propozycję.' })}
              >
                Zatwierdź utwór
              </button>
            </li>
          ))}
        </ul>
      ) : <p>Brak propozycji do zatwierdzenia.</p>)}

      <h3>Zielona lista (greenlista)</h3>
      <CatalogPicker
        label="Tytuł lub wykonawca"
        actionLabel="Dodaj do zielonej listy"
        disabled={busy || greenlist.refreshing}
        onPick={(songId) => save('/moderation/greenlist', { body: { songId }, message: 'Dodano utwór do zielonej listy.' })}
      />
      <RequestState result={greenlist} />
      {greenlist.data && (
        <>
          {greenlist.data.items.length ? (
            <ul>
              {greenlist.data.items.map((song) => <li key={song.id}>{song.title} — {song.artistName}</li>)}
            </ul>
          ) : <p>Zielona lista jest pusta.</p>}
          <PageButtons page={page} totalPages={greenlist.data.totalPages} onChange={setPage} />
        </>
      )}
    </section>
  )
}
