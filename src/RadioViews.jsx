import { useRef, useState } from 'react'
import { NowPlaying, RequestState, TrackList } from './Tracks.jsx'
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
          Przerwa:{' '}
          <select value={manualBreak?.id ?? ''} onChange={(event) => onChange(event.target.value)}>
            <option value="">Automatycznie (przerwa {defaultBreak.breakNumber})</option>
            {breaks.map((item) => (
              <option key={item.id} value={item.id}>
                Przerwa {item.breakNumber} ({item.startAt.slice(11, 16)}–{item.endsAt.slice(11, 16)})
              </option>
            ))}
          </select>
        </label>
      )}
      {schedule.data && !breaks.length && <p>Nie ma zaplanowanych przerw.</p>}
    </div>
  )
}

export function Queue({ plan, nowPlayingId, actions, readOnly = false }) {
  return (
    <section className="radio-queue">
      <h2>Kolejka</h2>
      <RequestState result={plan} />
      {readOnly && !plan.data && !plan.loading && !plan.error && <p>Brak kolejki do wyświetlenia.</p>}
      {plan.data && (
        <TrackList
          tracks={plan.data.tracks.filter((track) => track.queueItemId !== nowPlayingId)}
          actions={actions}
          readOnly={readOnly}
          showDurationBars
          empty="Brak kolejnych utworów w planie odtwarzania."
        />
      )}
    </section>
  )
}

export function VotingList({ voting, actions, onVote, title = 'Głosowanie', mobile, breakInfo, target, votingCanChange = true }) {
  return (
    <section className="radio-voting">
      {mobile ? <header className="mobile-vote-heading">
        <h2>{title}</h2>
        {breakInfo && <p>Przerwa {breakInfo.breakNumber} · {breakInfo.startAt.slice(11, 16)}</p>}
      </header> : <h2>{title}</h2>}
      {!actions?.signedIn && onVote && <p><a href="#konto">Zaloguj się</a>, aby głosować.</p>}
      {target && <RequestState result={target} />}
      {target?.data?.isOpen === false && <p>{target.data.reason}</p>}
      <RequestState result={voting} />
      {!onVote && !voting.data && !voting.loading && !voting.error && <p>Brak głosowania do wyświetlenia.</p>}
      {voting.data && (
        <TrackList
          tracks={voting.data.queue}
          actions={actions && { ...actions, canVote: votingCanChange, busy: actions.busy || voting.refreshing }}
          onVote={onVote}
          readOnly={!onVote}
          showVotes
          empty="Brak utworów do głosowania."
        />
      )}
    </section>
  )
}

export function Favorites({ result, actions, standalone = false, mobile = false }) {
  const [sort, setSort] = useState('asc')
  const dialog = useRef(null)
  const Heading = standalone ? 'h1' : 'h2'
  const tracks = [...actions.favorites].sort((a, b) => {
    if (sort === 'duration' && a.durationMs !== b.durationMs) return a.durationMs - b.durationMs
    return titleOrder.compare(a.title, b.title) * (sort === 'desc' ? -1 : 1)
  })

  return (
    <section className="radio-favorites">
      <header className={mobile ? 'mobile-page-heading' : 'favorites-heading'}>
        <Heading>Ulubione</Heading>
        <button className="mobile-icon-button favorites-sort" type="button" aria-label="Sortuj ulubione"
          title="Sortuj ulubione" aria-haspopup="dialog" onClick={() => dialog.current.showModal()}><Icon name="sort" /></button>
      </header>
      {!actions.signedIn && <p><a href="#konto">Zaloguj się</a>, aby zapisywać ulubione utwory.</p>}
      <RequestState result={result} />
      {result.data && (mobile && !tracks.length ? (
        <div className="mobile-empty">
          <Icon name="heart" />
          <strong>Nie masz jeszcze ulubionych</strong>
          <p>Dotknij serca obok utworu, aby zapisać go tutaj.</p>
          <a className="mobile-action" href="#glowna">Przejdź do radia</a>
        </div>
      ) : <TrackList tracks={tracks} actions={actions} empty="Nie masz jeszcze ulubionych utworów." />)}
      <dialog className={mobile ? 'mobile-sort-sheet' : 'desktop-sort-dialog'} ref={dialog} aria-labelledby="favorites-sort-title" closedby="any">
          <h2 id="favorites-sort-title">Sortowanie</h2>
          {favoriteSorts.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={sort === id} onClick={() => {
              setSort(id)
              dialog.current.close()
            }}>
              {label}{sort === id && <Icon name="check" />}
            </button>
          ))}
          <form method="dialog"><button className="mobile-action">Zamknij</button></form>
      </dialog>
    </section>
  )
}

function MobileRadio({ status, actions }) {
  const track = status.data?.nowPlaying
  const tracks = (status.data?.topTracks ?? []).filter((item) => item.songId !== track?.songId).slice(0, 5)
  const nextBreak = status.data?.nextBreakStartsAt?.slice(11, 16)
  const title = status.data?.currentState === 'AfterHours' ? 'Radio gra w czasie przerw'
    : status.data?.muteReason ? 'Radio jest wyciszone' : 'Czekamy na muzykę'
  return (
    <section className="mobile-radio">
      {track ? <NowPlaying status={status} readOnly /> : (
        <>
          <h1 className="mobile-page-heading">Radio</h1>
          <RequestState result={status} />
          {status.data && (
            <div className="mobile-empty">
              <div className="mobile-idle-icon"><Icon name="tower" /></div>
              <h2>{title}</h2>
              <p>{nextBreak ? `Następna przerwa zaczyna się o ${nextBreak}.` : status.data.muteReason || status.data.message}</p>
              <a className="mobile-action" href="#informacje">Harmonogram w Informacjach</a>
            </div>
          )}
        </>
      )}
      {!track && tracks.length > 0 && <h2 className="mobile-queue-heading">W kolejce</h2>}
      {(track || tracks.length > 0) && (
        <div className="mobile-queue">
          <TrackList tracks={tracks} actions={actions} showVoteBars empty="Kolejka jest pusta. Zgłoś utwór w zakładce Głosuj." />
        </div>
      )}
    </section>
  )
}

export function Home({ status, plan, voting, target, votingCanChange, favoriteResult, actions, onVote, isMobile, breakPicker }) {
  if (isMobile) return <MobileRadio status={status} actions={actions} />
  return (
    <div className="radio-home">
      <h1>Główna</h1>
      <NowPlaying status={status} actions={actions} />
      <Queue plan={plan} nowPlayingId={status.data?.nowPlaying?.queueItemId} actions={actions} />
      <VotingList voting={voting} target={target} votingCanChange={votingCanChange} actions={actions} onVote={onVote} />
      <Favorites result={favoriteResult} actions={actions} />
      {breakPicker}
    </div>
  )
}

export function Projector({ status, plan, voting, schedule, breakNumber, isMobile }) {
  return (
    <main className={isMobile ? 'projector' : 'projector projector-desktop'}>
      <h1>Projektor</h1>
      <a href="#glowna">Wyjdź z projektora</a>
      <NowPlaying status={status} readOnly />
      {status.data?.nowPlaying && status.data.message && <p>{status.data.message}</p>}
      <RequestState result={schedule} />
      {breakNumber != null && <p>Przerwa nr {breakNumber}</p>}
      <Queue plan={plan} nowPlayingId={status.data?.nowPlaying?.queueItemId} readOnly />
      <VotingList voting={voting} />
    </main>
  )
}
