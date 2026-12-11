import { useState } from 'react'
import { useApiData } from './api.js'
import { SectionHeading } from './Layout.jsx'
import { RequestState } from './Tracks.jsx'

const series = [
  { key: 'playsCount', label: 'Odtworzenia' },
  { key: 'votesCount', label: 'Głosy' },
]
const numbers = new Intl.NumberFormat('pl-PL')
const shortDate = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const fullDate = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', weekday: 'long', timeZone: 'UTC' })
const plotWidth = 700
const plotHeight = 160
const divisions = 4

function ActivityPlot({ days }) {
  const [activeDate, setActiveDate] = useState(null)
  const peak = Math.max(divisions, ...days.flatMap(({ playsCount, votesCount }) => [playsCount, votesCount]))
  const roughStep = peak / divisions
  const magnitude = 10 ** Math.floor(Math.log10(roughStep))
  const step = [1, 2, 5, 10].map((factor) => factor * magnitude).find((value) => value >= roughStep)
  const ticks = Array.from({ length: divisions + 1 }, (_, index) => (divisions - index) * step)
  const x = (index) => plotWidth * (index + 0.5) / days.length
  const y = (value) => plotHeight * (1 - value / ticks[0])
  const activeIndex = days.findIndex((day) => day.date === activeDate)
  const selectedIndex = activeIndex < 0 ? days.length - 1 : activeIndex
  const selectedDay = days[selectedIndex]

  return (
    <figure className="activity-chart">
      <figcaption className="activity-legend">
        {series.map(({ key, label }) => (
          <span key={key} className="activity-key" data-series={key}>
            {label}<strong>{numbers.format(days.reduce((total, day) => total + day[key], 0))}</strong>
          </span>
        ))}
      </figcaption>
      <div className="activity-chart-grid" style={{ '--activity-days': days.length }}>
        <div className="activity-scale" aria-hidden="true">
          {ticks.map((value) => <span key={value}>{numbers.format(value)}</span>)}
        </div>
        <svg className="activity-plot" viewBox={`0 0 ${plotWidth} ${plotHeight}`} preserveAspectRatio="none" aria-hidden="true">
          {ticks.map((value) => (
            <line className="activity-grid-line" key={value} x1="0" x2={plotWidth} y1={y(value)} y2={y(value)} vectorEffect="non-scaling-stroke" />
          ))}
          <line className="activity-selected-line" x1={x(selectedIndex)} x2={x(selectedIndex)} y1="0" y2={plotHeight} vectorEffect="non-scaling-stroke" />
          {series.map(({ key }) => (
            <polyline className="activity-series" key={key} data-series={key}
              points={days.map((day, index) => `${x(index)},${y(day[key])}`).join(' ')} vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        <div className="activity-dates">
          {days.map((day, index) => (
            <button key={day.date} type="button" aria-pressed={selectedIndex === index}
              aria-label={`${fullDate.format(new Date(day.date))}: ${day.playsCount} odtworzeń, ${day.votesCount} głosów`}
              onPointerEnter={() => setActiveDate(day.date)} onClick={() => setActiveDate(day.date)}>
              <time dateTime={day.date}>{shortDate.format(new Date(day.date))}</time>
            </button>
          ))}
        </div>
      </div>
      <p className="activity-detail">
        <time dateTime={selectedDay.date}>{fullDate.format(new Date(selectedDay.date))}</time>
        <span>Odtworzenia: <strong>{numbers.format(selectedDay.playsCount)}</strong></span>
        <span>Głosy: <strong>{numbers.format(selectedDay.votesCount)}</strong></span>
      </p>
    </figure>
  )
}

export default function ActivityChart({ token }) {
  const result = useApiData('/statistics/activity', { token })
  return (
    <section className="panel activity-panel" aria-labelledby="activity-title">
      <SectionHeading title="Aktywność radiowęzła" description="Odtworzenia i głosy w ostatnich 7 dniach" icon="chart" id="activity-title" />
      <RequestState result={result} />
      {result.data?.length > 0 && <ActivityPlot days={result.data} />}
    </section>
  )
}
