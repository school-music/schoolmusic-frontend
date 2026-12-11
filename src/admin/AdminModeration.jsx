import { useState } from 'react'
import { useApiData } from '../api.js'
import { RequestState } from '../Tracks.jsx'
import { ActionNotice, SectionHeading } from '../Layout.jsx'
import { CatalogPicker, PageButtons } from './AdminFields.jsx'
import Icon from '../Icon.jsx'
import useAdminAction from './useAdminAction.js'

export default function AdminModeration({ token }) {
  const [page, setPage] = useState(1)
  const { busy, revision, notice, refresh, save } = useAdminAction(token)
  const pending = useApiData('/moderation/pending', { token, revision, interval: 15000 })
  const greenlist = useApiData(`/moderation/greenlist?page=${page}`, { token, revision })

  return (
    <div className="admin-sections">
      <ActionNotice notice={notice} />
      <section className="admin-section">
        <SectionHeading title="Oczekujące propozycje" icon="poll">
          <button className="button" type="button" disabled={busy} onClick={refresh}>Odśwież listy</button>
        </SectionHeading>
        <div className="admin-body">
          <p>Zatwierdzenie dodaje utwór do kolejki przerwy i do zielonej listy.</p>
          <RequestState result={pending} />
          {pending.data && (pending.data.proposals.length ? (
            <ul className="admin-list" role="list">
              {pending.data.proposals.map((song) => (
                <li key={song.id}>
                  <div>
                    <strong>{song.title || `Utwór nr ${song.songId}`}</strong>
                    <small>{song.artist || 'Nieznany wykonawca'} · Przerwa {song.breakNumber ?? `ID ${song.breakId}`}
                      {song.submittedBy && ` · Zgłosił: ${song.submittedBy}`}</small>
                  </div>
                  <div className="admin-actions">
                    {/^[a-zA-Z0-9]{22}$/.test(song.spotifyId || '') && (
                      <a className="button" href={`https://open.spotify.com/track/${song.spotifyId}`} target="_blank" rel="noreferrer"><Icon name="spotify" />Sprawdź w Spotify</a>
                    )}
                    <button className="button button-primary" type="button" disabled={busy || pending.refreshing}
                      onClick={() => save(`/moderation/approve/${encodeURIComponent(song.id)}`, { message: 'Zatwierdzono propozycję.' })}>
                      <Icon name="check" />Zatwierdź utwór
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p>Brak propozycji do zatwierdzenia.</p>)}
        </div>
      </section>
      <section className="admin-section">
        <SectionHeading title="Zielona lista" description="Utwory dopuszczone do odtwarzania" icon="shield" />
        <div className="admin-body">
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
                <ul className="admin-list" role="list">
                  {greenlist.data.items.map((song) => <li key={song.id}><div><strong>{song.title}</strong><small>{song.artistName}</small></div></li>)}
                </ul>
              ) : <p>Zielona lista jest pusta.</p>}
              <PageButtons page={page} totalPages={greenlist.data.totalPages} onChange={setPage} />
            </>
          )}
        </div>
      </section>
    </div>
  )
}
