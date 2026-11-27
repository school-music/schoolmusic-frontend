import { useState } from 'react'
import { useApiData } from './api.js'
import { RequestState, TrackList } from './Tracks.jsx'
import Icon from './Icon.jsx'

const periods = [
  ['day', 'Dziś'], ['week', 'Tydzień'], ['month', 'Miesiąc'], ['all-time', 'Wszystkie'],
]

export default function Statistics({ history = false, isMobile = false }) {
  const [category, setCategory] = useState('songs')
  const [period, setPeriod] = useState('week')
  const [limit, setLimit] = useState(20)
  const result = useApiData(history ? `/rankings/history?limit=${limit}` : `/rankings/${category}?period=${period}`)
  const rows = result.data?.[history ? 'history' : category]
  return (
    <section className={isMobile ? 'mobile-preferences mobile-statistics' : 'desktop-statistics'}>
      <header className="statistics-heading mobile-page-heading">
        {(isMobile || history) && (
          <a href={history ? '#statystyki' : '#opcje'} className="mobile-icon-button statistics-back" aria-label="Wstecz"><Icon name="back" /></a>
        )}
        <h1>{history ? 'Historia odtworzeń' : 'Statystyki'}</h1>
      </header>
      {!history && (
        <div className="mobile-filters">
          <div role="group" aria-label="Rodzaj rankingu">
            <button className="mobile-action" type="button" aria-pressed={category === 'songs'} onClick={() => setCategory('songs')}>Utwory</button>
            <button className="mobile-action" type="button" aria-pressed={category === 'artists'} onClick={() => setCategory('artists')}>Wykonawcy</button>
          </div>
          <div role="group" aria-label="Okres rankingu">{periods.map(([id, label]) => (
            <button key={id} className="mobile-action" type="button" aria-pressed={id === period} onClick={() => setPeriod(id)}>{label}</button>
          ))}</div>
        </div>
      )}
      <RequestState result={result} />
      {rows?.length === 0 && <div className="mobile-empty"><Icon name="note" /><strong>{history ? 'Brak odtworzeń' : 'Ranking jest pusty'}</strong><p>Wyniki pojawią się po pierwszych odtworzeniach.</p></div>}
      {history && rows?.length > 0 && (
        <div className="mobile-history">
          {rows.map((item) => (
            <div key={item.historyId}>
              <time dateTime={item.playedAt}>{item.playedAt.slice(0, 10)} · {item.playedAt.slice(11, 16)}</time>
              <TrackList tracks={[item]} readOnly />
            </div>
          ))}
          {rows.length === limit && limit < 100 && <button className="mobile-action" type="button" onClick={() => setLimit(limit + 20)}>Pokaż więcej</button>}
        </div>
      )}
      {!history && rows?.length > 0 && (
        <ol className="mobile-option-list">
          {rows.map((item) => (
            <li key={item.songId ?? item.artistId}>
              {item.position}. {item.title ?? item.artistName}
              <small>{item.title && `${item.artistName} · `}Odtworzenia: {item.playsCount}</small>
            </li>
          ))}
        </ol>
      )}
      {!history && <ul className="mobile-option-list"><li><a href="#historia"><Icon name="info" /><span>Historia odtworzeń</span><Icon name="next" /></a></li></ul>}
    </section>
  )
}
