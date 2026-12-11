import { useState } from 'react'
import { useApiData } from '../api.js'
import { RequestState } from '../Tracks.jsx'
import { ActionNotice, SectionHeading } from '../Layout.jsx'
import useAdminAction from './useAdminAction.js'

function WeeklySchedule({ token }) {
  const [weekday, setWeekday] = useState(1)
  const { busy, revision, notice, save } = useAdminAction(token)
  const days = useApiData('/schedule/weekly', { revision })
  const dayPath = `/schedule/weekly/${weekday}`
  const dayBreaks = useApiData(`${dayPath}/breaks`, { revision })
  const day = days.data?.find((item) => item.weekday === weekday)
  const disabled = busy || days.refreshing || dayBreaks.refreshing

  function toggleMusic(path, musicEnabled) {
    save(path, { method: 'PUT', body: { musicEnabled: !musicEnabled } })
  }

  return (
    <section className="admin-stack">
      <h3>Harmonogram tygodniowy</h3>
      <ActionNotice notice={notice} />
      <RequestState result={days} />
      {day && (
        <>
          <label className="admin-field">
            Dzień tygodnia
            <select value={weekday} onChange={(event) => setWeekday(Number(event.target.value))}>
              {days.data.map((item) => <option key={item.weekday} value={item.weekday}>{item.dayName}</option>)}
            </select>
          </label>
          <div className="admin-actions">
            <span className="status-tag" data-positive={day.musicEnabled}>{day.musicEnabled ? 'Muzyka włączona' : 'Muzyka wyłączona'}</span>
            <button className="button" type="button" disabled={disabled} onClick={() => toggleMusic(dayPath, day.musicEnabled)}>
              {day.musicEnabled ? 'Wyłącz dla dnia' : 'Włącz dla dnia'}
            </button>
          </div>
        </>
      )}
      <RequestState result={dayBreaks} />
      {dayBreaks.data && (
        <>
          <p>Ustawienie konkretnej przerwy ma pierwszeństwo przed ustawieniem całego dnia.</p>
          {dayBreaks.data.breaks.length ? (
            <ul className="admin-list" role="list">
              {dayBreaks.data.breaks.map((item) => (
                <li key={item.breakNumber}>
                  <div><strong>Przerwa {item.breakNumber} · {item.startsTime.slice(0, 5)}–{item.endsTime.slice(0, 5)}</strong>
                    <small>{item.musicEnabled ? 'Muzyka włączona' : 'Muzyka wyłączona'}{item.isOverridden && ' (ustawienie indywidualne)'}</small></div>
                  <button
                    className="button"
                    type="button"
                    disabled={disabled}
                    onClick={() => toggleMusic(`${dayPath}/breaks/${item.breakNumber}`, item.musicEnabled)}
                  >
                    {item.musicEnabled ? 'Wyłącz na tej przerwie' : 'Włącz na tej przerwie'}
                  </button>
                </li>
              ))}
            </ul>
          ) : <p>Nie ma jeszcze szablonów przerw.</p>}
        </>
      )}
    </section>
  )
}

function BreakTemplates({ token }) {
  const [editingId, setEditingId] = useState(null)
  const { busy, revision, notice, save } = useAdminAction(token)
  const path = '/breaks/templates'
  const templates = useApiData(path, { token, revision })
  const editing = templates.data?.find((item) => item.id === editingId)
  const disabled = busy || templates.refreshing

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const start = fields.get('startsTime')
    const end = fields.get('endsTime')
    const saved = await save(editing ? `${path}/${editing.id}` : path, {
      method: editing ? 'PUT' : 'POST',
      body: {
        breakNumber: Number(fields.get('breakNumber')),
        startsTime: start.length === 5 ? `${start}:00` : start,
        endsTime: end.length === 5 ? `${end}:00` : end,
      },
      message: editing ? 'Zaktualizowano szablon przerwy.' : 'Dodano szablon przerwy.',
    })
    if (!saved) return
    if (editing) setEditingId(null)
    else form.reset()
  }

  function remove(item) {
    if (window.confirm(`Usunąć szablon przerwy nr ${item.breakNumber}?`)) {
      save(`${path}/${item.id}`, { method: 'DELETE', message: 'Usunięto szablon przerwy.' })
    }
  }

  return (
    <section className="admin-stack">
      <h3>Szablony przerw</h3>
      <p>Godziny są podawane w czasie lokalnym szkoły. Edycja szablonu nie zmienia przerw zapisanych już w bazie.</p>
      <ActionNotice notice={notice} />
      <RequestState result={templates} />
      {templates.data && (
        <>
          <form className="admin-form" key={editing?.id ?? 'new'} onSubmit={submit}>
            <fieldset disabled={disabled}>
              <legend>{editing ? `Edytuj przerwę nr ${editing.breakNumber}` : 'Nowy szablon'}</legend>
              <label>Numer przerwy<input name="breakNumber" type="number" min="1" max="127" required defaultValue={editing?.breakNumber} /></label>
              <label>Od<input name="startsTime" type="time" step="1" required defaultValue={editing?.startsTime} /></label>
              <label>Do<input name="endsTime" type="time" step="1" required defaultValue={editing?.endsTime} /></label>
              <button className="button button-primary">{editing ? 'Zapisz szablon' : 'Dodaj szablon'}</button>
              {editing && <button className="button" type="button" onClick={() => setEditingId(null)}>Anuluj edycję</button>}
            </fieldset>
          </form>
          {templates.data.length ? (
            <ul className="admin-list" role="list">
              {templates.data.map((item) => (
                <li key={item.id}>
                  <div><strong>Przerwa {item.breakNumber}</strong><small>{item.startsTime}–{item.endsTime}</small></div>
                  <div className="admin-actions">
                    <button className="button" type="button" disabled={disabled} onClick={() => setEditingId(item.id)}>Edytuj</button>
                    <button className="button" type="button" disabled={disabled} onClick={() => remove(item)}>Usuń szablon</button>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p>Brak szablonów przerw.</p>}
        </>
      )}
    </section>
  )
}

function ScheduleExceptions({ token }) {
  const { busy, revision, notice, save } = useAdminAction(token)
  const daysPath = '/breaks/exceptions'
  const breaksPath = '/breaks/exception-breaks'
  const days = useApiData(daysPath, { token, revision })
  const breaks = useApiData(breaksPath, { token, revision })
  const templates = useApiData('/breaks/templates', { token })
  const disabled = busy || days.refreshing || breaks.refreshing

  async function addDay(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const saved = await save(daysPath, {
      body: {
        startDate: fields.get('startDate'),
        endDate: fields.get('endDate') || null,
        dayType: fields.get('dayType'),
        description: fields.get('description').trim() || null,
      },
    })
    if (saved) form.reset()
  }

  async function addBreak(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const saved = await save(breaksPath, {
      body: {
        breakDate: fields.get('breakDate'),
        breakNumber: Number(fields.get('breakNumber')),
        musicEnabled: fields.get('musicEnabled') === 'true',
        description: fields.get('description').trim() || null,
      },
    })
    if (saved) form.reset()
  }

  function remove(path, id, label) {
    if (window.confirm(`Usunąć wyjątek: ${label}?`)) {
      save(`${path}/${id}`, { method: 'DELETE', message: 'Usunięto wyjątek.' })
    }
  }

  return (
    <section className="admin-stack">
      <h3>Wyjątki w harmonogramie</h3>
      <ActionNotice notice={notice} />
      <form className="admin-form" onSubmit={addDay}>
        <fieldset disabled={disabled || !days.data}>
          <legend>Dodaj dzień lub zakres dni</legend>
          <label>Data od<input name="startDate" type="date" required /></label>
          <label>Data do (opcjonalnie)<input name="endDate" type="date" /></label>
          <label>
            Rodzaj
            <select name="dayType">
              <option value="no_music">Bez muzyki</option>
              <option value="day_off">Dzień wolny</option>
            </select>
          </label>
          <label>Opis<input name="description" /></label>
          <button className="button button-primary">Dodaj wyjątek dla dni</button>
        </fieldset>
      </form>
      <RequestState result={days} />
      {days.data?.exceptions.length > 0 && (
        <ul className="admin-list" role="list">
          {days.data.exceptions.map((item) => {
            const dates = item.startDate === item.endDate ? item.startDate : `${item.startDate} – ${item.endDate}`
            return (
              <li key={item.id}>
                <div><strong>{dates}</strong><small>{item.dayType === 'day_off' ? 'Dzień wolny' : 'Bez muzyki'}
                  {item.description && ` · ${item.description}`}</small></div>
                <button className="button" type="button" disabled={disabled} onClick={() => remove(daysPath, item.id, dates)}>Usuń wyjątek dnia</button>
              </li>
            )
          })}
        </ul>
      )}

      <form className="admin-form" onSubmit={addBreak}>
        <fieldset disabled={disabled || !breaks.data || !templates.data?.length}>
          <legend>Dodaj wyjątek dla przerwy</legend>
          <label>Data przerwy<input name="breakDate" type="date" required /></label>
          <label>
            Przerwa
            <select name="breakNumber" required>
              {(templates.data ?? []).map((item) => <option key={item.id} value={item.breakNumber}>Przerwa {item.breakNumber}</option>)}
            </select>
          </label>
          <label>
            Muzyka
            <select name="musicEnabled">
              <option value="false">Wyłącz</option>
              <option value="true">Włącz</option>
            </select>
          </label>
          <label>Opis<input name="description" /></label>
          <button className="button button-primary">Dodaj wyjątek dla przerwy</button>
        </fieldset>
      </form>
      <RequestState result={templates} />
      {templates.data?.length === 0 && <p>Najpierw dodaj szablon przerwy.</p>}
      <RequestState result={breaks} />
      {breaks.data?.exceptionBreaks.length > 0 && (
        <ul className="admin-list" role="list">
          {breaks.data.exceptionBreaks.map((item) => (
            <li key={item.id}>
              <div><strong>{item.breakDate} · Przerwa {item.breakNumber}</strong>
                <small>{item.musicEnabled ? 'Muzyka włączona' : 'Muzyka wyłączona'}{item.description && ` · ${item.description}`}</small></div>
              <button
                className="button"
                type="button"
                disabled={disabled}
                onClick={() => remove(breaksPath, item.id, `${item.breakDate}, przerwa ${item.breakNumber}`)}
              >
                Usuń wyjątek przerwy
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function AdminSchedule({ token }) {
  const [section, setSection] = useState('weekly')
  return (
    <section className="admin-section">
      <SectionHeading title="Harmonogram" icon="calendar">
        <label className="admin-field">
          <span className="ui-label">Edytuj harmonogram</span>
          <select value={section} onChange={(event) => setSection(event.target.value)}>
            <option value="weekly">Reguły tygodniowe</option>
            <option value="templates">Szablony przerw</option>
            <option value="exceptions">Wyjątki</option>
          </select>
        </label>
      </SectionHeading>
      <div className="admin-body">
        {section === 'weekly' && <WeeklySchedule token={token} />}
        {section === 'templates' && <BreakTemplates token={token} />}
        {section === 'exceptions' && <ScheduleExceptions token={token} />}
      </div>
    </section>
  )
}
