import { useId, useRef, useState } from 'react'
import { NowPlaying, RequestState, TrackList } from './Tracks.jsx'
import { Brand, EmptyState, PageHeading, SectionHeading } from './Layout.jsx'
import Icon from './Icon.jsx'

const favoriteSorts = [
  ['asc', 'Tytuł A–Z'],
  ['desc', 'Tytuł Z–A'],
  ['duration', 'Czas trwania'],
]
const titleOrder = new Intl.Collator('pl')

export function BreakPicker({ schedule, breaks, defaultBreak, manualBreak, onChange }) {
  return (
    <div className="break-picker">
      <RequestState result={schedule} />
      {defaultBreak && (
        <label>
          <Icon name="calendar" />
          <span className="ui-label">Wyświetlana przerwa</span>
          <select value={manualBreak?.id ?? ''} onChange={(event) => onChange(event.target.value)}>
            <option value="">Przerwa {defaultBreak.breakNumber} · automatycznie</option>
            {breaks.map((item) => (
              <option key={item.id} value={item.id}>
                Przerwa {item.breakNumber} ({item.startAt.slice(11, 16)}–{item.endsAt.slice(11, 16)})
              </option>
            ))}
          </select>
        </label>
      )}
      {schedule.data && !breaks.length && <p className="muted">Nie ma zaplanowanych przerw.</p>}
    </div>
  )
}

function Queue({ plan, nowPlayingId, actions, readOnly = false }) {
  const tracks = plan.data?.tracks.filter((track) => track.queueItemId !== nowPlayingId) ?? []
  return (
    <section className="panel radio-queue">
      <SectionHeading title="Kolejka" description="Plan odtwarzania na wybraną przerwę" icon="playlist" />
      <RequestState result={plan} />
      {tracks.length > 0 && <TrackList tracks={tracks} actions={actions} readOnly={readOnly} showDurationBars numbered />}
      {!tracks.length && !plan.loading && !plan.error && (
        <EmptyState title="Kolejka jest pusta" description="Brak kolejnych utworów w planie odtwarzania." />
      )}
    </section>
  )
}

export function VotingList({ voting, actions, onVote, title = 'Głosowanie', breakInfo, target, votingCanChange = true, onOpenSearch }) {
  const tracks = voting.data?.queue ?? []
  const breakLabel = breakInfo && `Przerwa ${breakInfo.breakNumber} · ${breakInfo.startAt.slice(11, 16)}`
  return (
    <section className="panel radio-voting">
      <SectionHeading title={title} description={breakLabel} icon="poll" />
      {target && <RequestState result={target} />}
      {target?.data?.isOpen === false && <p className="panel-message">{target.data.reason || 'Głosowanie na tę przerwę jest zamknięte.'}</p>}
      <RequestState result={voting} />
      {!tracks.length && !voting.loading && !voting.error && !target?.error && !target?.loading && (
        <EmptyState title="Brak propozycji" description="Tu pojawią się utwory, na które można głosować." />
      )}
      {tracks.length > 0 && (
        <TrackList
          tracks={tracks}
          actions={actions && { ...actions, canVote: votingCanChange, busy: actions.busy || voting.refreshing }}
          onVote={onVote}
          readOnly={!onVote}
          showVotes
        />
      )}
      {onOpenSearch && (
        <div className="panel-footer">
          <button className="button button-primary" type="button" aria-haspopup="dialog" onClick={onOpenSearch}>
            <Icon name="plus" />Zgłoś utwór
          </button>
        </div>
      )}
    </section>
  )
}

export function Favorites({ result, actions }) {
  const [sort, setSort] = useState('asc')
  const dialog = useRef(null)
  const dialogTitle = useId()
  const tracks = [...actions.favorites].sort((a, b) => {
    if (sort === 'duration' && a.durationMs !== b.durationMs) return a.durationMs - b.durationMs
    return titleOrder.compare(a.title, b.title) * (sort === 'desc' ? -1 : 1)
  })

  return (
    <div className="favorites-page">
      <PageHeading title="Ulubione" description="Utwory, do których chcesz wrócić." />
      <section className="radio-favorites">
        <SectionHeading title="Zapisane utwory" icon="heart">
          <button className="button favorites-sort" type="button" aria-label="Sortuj ulubione" aria-haspopup="dialog"
            onClick={() => dialog.current.showModal()}><Icon name="sort" />Sortuj</button>
        </SectionHeading>
        <RequestState result={result} />
        {result.data && (tracks.length ? <TrackList tracks={tracks} actions={actions} /> : (
          <EmptyState title="Nie masz jeszcze ulubionych" description="Kliknij serce obok utworu, aby zapisać go tutaj.">
            <a className="text-link" href="#glowna">Przejdź do radia <Icon name="arrow" /></a>
          </EmptyState>
        ))}
      </section>
      <dialog className="sort-dialog" ref={dialog} aria-labelledby={dialogTitle} closedby="any">
        <h2 id={dialogTitle}>Sortuj ulubione</h2>
        <div className="sort-options">
          {favoriteSorts.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={sort === id} onClick={() => {
              setSort(id)
              dialog.current.close()
            }}>
              {label}{sort === id && <Icon name="check" />}
            </button>
          ))}
        </div>
        <form method="dialog"><button className="button">Zamknij</button></form>
      </dialog>
    </div>
  )
}

function MobileRadio({ status, actions }) {
  const track = status.data?.nowPlaying
  const tracks = (status.data?.topTracks ?? []).filter((item) => item.songId !== track?.songId).slice(0, 5)
  return (
    <div className="radio-home mobile-radio">
      <PageHeading title="Radio" />
      <div className="card-grid">
        <NowPlaying status={status} readOnly scheduleLink />
        {status.data && (
          <section className="panel radio-queue">
            <SectionHeading title="Najwyżej w głosowaniu" icon="poll" />
            {tracks.length ? <TrackList tracks={tracks} actions={actions} showVoteBars /> : (
              <EmptyState title="Brak propozycji" description="Wyszukaj utwór i zgłoś go na szkolną przerwę.">
                <a className="text-link" href="#glosowanie">Przejdź do głosowania <Icon name="arrow" /></a>
              </EmptyState>
            )}
          </section>
        )}
      </div>
    </div>
  )
}

export function Home({ status, plan, voting, target, votingCanChange, actions, onVote, isMobile, breakPicker, votingBreakInfo, onOpenSearch }) {
  if (isMobile) return <MobileRadio status={status} actions={actions} />
  return (
    <div className="radio-home">
      <PageHeading title="Radio" description="Sprawdź, co gra, i wybierz muzykę na kolejną przerwę.">{breakPicker}</PageHeading>
      <div className="card-grid">
        <NowPlaying status={status} actions={actions} scheduleLink />
        <Queue plan={plan} nowPlayingId={status.data?.nowPlaying?.queueItemId} actions={actions} />
        <VotingList voting={voting} target={target} votingCanChange={votingCanChange} actions={actions} onVote={onVote}
          breakInfo={votingBreakInfo} onOpenSearch={onOpenSearch} />
      </div>
    </div>
  )
}

export function Projector({ status, plan, voting, schedule, breakNumber, highContrast }) {
  return (
    <main className="projector" data-contrast={highContrast ? 'high' : undefined}>
      <header className="projector-bar">
        <Brand />
        <a className="button" href="#glowna"><Icon name="back" />Wyjdź z projektora</a>
      </header>
      <div className="projector-content">
        <PageHeading title="Projektor">
          {breakNumber != null && <span className="status-tag"><Icon name="calendar" />Przerwa {breakNumber}</span>}
        </PageHeading>
        <div className="card-grid">
          <NowPlaying status={status} readOnly />
          {status.data?.nowPlaying && status.data.message && <p className="muted">{status.data.message}</p>}
          <RequestState result={schedule} />
          <Queue plan={plan} nowPlayingId={status.data?.nowPlaying?.queueItemId} readOnly />
          <VotingList voting={voting} />
        </div>
      </div>
    </main>
  )
}
