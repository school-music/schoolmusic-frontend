import { useState } from 'react'
import { useApiData } from './api.js'
import { RequestState, TrackList } from './Tracks.jsx'
import { EmptyState, PageHeading, SectionHeading } from './Layout.jsx'
import Icon from './Icon.jsx'
import ActivityChart from './ActivityChart.jsx'

const periods = [
  ['day', 'Dziś'], ['week', 'Tydzień'], ['month', 'Miesiąc'], ['all-time', 'Wszystkie'],
]

export default function Statistics({ token, history = false, isMobile = false }) {
  const [category, setCategory] = useState('songs')
  const [period, setPeriod] = useState('week')
  const [limit, setLimit] = useState(20)
  const result = useApiData(history ? `/rankings/history?limit=${limit}` : `/rankings/${category}?period=${period}`)
  const rows = result.data?.[history ? 'history' : category]
  const maxPlays = history || !rows?.length ? 1 : Math.max(1, ...rows.map((item) => item.playsCount))
  return (
    <section className="statistics-page">
      <PageHeading title={history ? 'Historia odtworzeń' : 'Statystyki'} back={history ? '#statystyki' : isMobile ? '#opcje' : undefined}
        description={history ? 'Utwory, które ostatnio zabrzmiały w radiowęźle.' : 'Najczęściej odtwarzane utwory i wykonawcy.'}>
        {!history && (
          <a className="button" href="#historia"><Icon name="clock" />Historia odtworzeń</a>
        )}
      </PageHeading>
      {!history && <ActivityChart token={token} />}
      <div className="panel">
        <SectionHeading title={history ? 'Ostatnio zagrane' : 'Ranking odtworzeń'} icon={history ? 'clock' : 'chart'} />
        {!history && (
          <div className="ranking-filters">
            <div className="segmented" role="group" aria-label="Rodzaj rankingu">
              <button type="button" aria-pressed={category === 'songs'} onClick={() => setCategory('songs')}>Utwory</button>
              <button type="button" aria-pressed={category === 'artists'} onClick={() => setCategory('artists')}>Wykonawcy</button>
            </div>
            <div className="segmented" role="group" aria-label="Okres rankingu">
              {periods.map(([id, label]) => <button key={id} type="button" aria-pressed={id === period} onClick={() => setPeriod(id)}>{label}</button>)}
            </div>
          </div>
        )}
        <RequestState result={result} />
        {rows?.length === 0 && <EmptyState icon="note" title={history ? 'Brak odtworzeń' : 'Ranking jest pusty'} description="Wyniki pojawią się po pierwszych odtworzeniach." />}
        {history && rows?.length > 0 && (
          <div className="playback-history">
            {rows.map((item) => (
              <div className="history-entry" key={item.historyId}>
                <time dateTime={item.playedAt}>{item.playedAt.slice(0, 10)} · {item.playedAt.slice(11, 16)}</time>
                <TrackList tracks={[item]} readOnly />
              </div>
            ))}
            {rows.length === limit && limit < 100 && <div className="panel-footer"><button className="button" type="button" onClick={() => setLimit(limit + 20)}>Pokaż więcej</button></div>}
          </div>
        )}
        {!history && rows?.length > 0 && (
          <ol className="ranking-list" role="list">
            {rows.map((item) => (
              <li key={item.songId ?? item.artistId}>
                <span className="rank-position">{String(item.position).padStart(2, '0')}</span>
                <div className="rank-track">
                  <strong>{item.title ?? item.artistName}</strong>
                  {item.title && <small>{item.artistName}</small>}
                  <span className="rank-meter" aria-hidden="true" style={{ '--rank-fill': `${item.playsCount / maxPlays * 100}%` }} />
                </div>
                <span className="rank-count"><span className="ui-label">Odtworzenia: </span><Icon name="play" />{item.playsCount}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}
