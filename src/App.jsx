import { useEffect, useState } from 'react'
import { request, useApiData } from './api.js'
import { BreakPicker, Favorites, Home, Projector, VotingList } from './RadioViews.jsx'
import { SearchDialog, TrackSearch } from './Search.jsx'
import { Account, Options, Registration, Settings, ThemePicker } from './Preferences.jsx'
import Statistics from './Statistics.jsx'
import Presentation from './Presentation.jsx'
import AdminPanel from './admin/AdminPanel.jsx'
import Icon from './Icon.jsx'
import useSessionRefresh from './useSessionRefresh.js'
import './App.css'
import './Mobile.css'

const mobileQuery = '(width < 768px)'
const themeKey = 'schoolmusic-theme'
const adminPage = 'administracja'
const desktopMenu = [
  ['glowna', 'Główna', 'music'],
  ['szukaj', 'Szukaj', 'search'],
  ['ustawienia', 'Ustawienia', 'settings'],
  ['statystyki', 'Statystyki', 'chart'],
  ['projektor', 'Projektor', 'cast'],
  ['prezentacja', 'Prezentacja', 'presentation'],
]
const mobileMenu = [
  ['glowna', 'Radio', 'playlist'],
  ['glosowanie', 'Głosuj', 'poll'],
  ['ulubione', 'Ulubione', 'heart'],
  ['opcje', 'Opcje', 'account'],
]
const pages = [
  ...desktopMenu.map(([id]) => id),
  ...mobileMenu.map(([id]) => id),
  'konto', 'styl', 'informacje', 'historia', adminPage,
]

function currentPage() {
  const page = window.location.hash.slice(1)
  return pages.includes(page) ? page : 'glowna'
}

function initialTheme() {
  try {
    const saved = window.localStorage.getItem(themeKey)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // The preference still works for this visit if storage is unavailable.
  }
  if (!window.matchMedia(mobileQuery).matches) return 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function useMobileLayout() {
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(mobileQuery).matches)

  useEffect(() => {
    const query = window.matchMedia(mobileQuery)
    const update = () => setIsMobile(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  return isMobile
}

function Navigation({ page, isMobile, canOpenAdminPanel, onOpenSearch }) {
  const items = isMobile ? mobileMenu : desktopMenu
  const optionPages = ['konto', 'styl', 'informacje', 'ustawienia', 'statystyki', 'historia', 'prezentacja', adminPage]
  let activePage = page
  if (isMobile && optionPages.includes(page)) activePage = 'opcje'
  if (isMobile && page === 'szukaj') activePage = 'glosowanie'
  if (!isMobile && (page === 'konto' || page === 'styl')) activePage = 'ustawienia'
  if (!isMobile && page === 'historia') activePage = 'statystyki'

  return (
    <nav className={isMobile ? 'mobile-tabs' : 'desktop-sidebar'} aria-label="Menu główne">
      <ul>
        {items.map(([id, label, icon]) => (
          <li key={id}>
            {id === 'szukaj'
              ? (
                <button type="button" aria-haspopup="dialog" aria-expanded={page === id} onClick={onOpenSearch}>
                  <Icon name={icon} />{label}
                </button>
              )
              : (
                <a href={`#${id}`} aria-current={activePage === id ? 'page' : undefined}>
                  {icon && <Icon name={icon} />}{isMobile ? <span className="ui-label">{label}</span> : label}
                </a>
              )}
          </li>
        ))}
        {!isMobile && canOpenAdminPanel && (
          <li>
            <a href={`#${adminPage}`} aria-current={page === adminPage ? 'page' : undefined}>
              <Icon name="shield" />Panel administratora
            </a>
          </li>
        )}
      </ul>
    </nav>
  )
}

function ActionNotice({ notice }) {
  if (!notice) return null
  return <p className="action-notice" role={notice.error ? 'alert' : 'status'}>{notice.message}</p>
}

function MobilePreferences({ title, children }) {
  return (
    <section className="mobile-preferences">
      <header className="mobile-page-heading">
        <a href="#opcje" className="mobile-icon-button" aria-label="Wróć do opcji"><Icon name="back" /></a>
        <h1>{title}</h1>
      </header>
      {children}
    </section>
  )
}

function RadioInformation() {
  const schedule = useApiData('/breaks')
  return (
    <MobilePreferences title="Informacje">
      <p>SchoolMusic · Radiowęzeł szkolny</p>
      <h2>Harmonogram radia</h2>
      {schedule.loading && <p>Ładowanie…</p>}
      {schedule.error && <p role="alert">{schedule.error}</p>}
      {schedule.data && (schedule.data.przerwy.length ? (
        <ul className="mobile-option-list">
          {schedule.data.przerwy.map((item) => (
            <li key={item.id}>Przerwa {item.breakNumber} · {item.startAt.slice(11, 16)}–{item.endsAt.slice(11, 16)}</li>
          ))}
        </ul>
      ) : <p>Nie ma zaplanowanych przerw.</p>)}
    </MobilePreferences>
  )
}

function RadioApp({ session, onLogout, isMobile, theme, onThemeChange, highContrast, onContrastChange, supportsVotingTarget }) {
  const [page, setPage] = useState(currentPage)
  const [search, setSearch] = useState(null)
  const [selectedBreak, setSelectedBreak] = useState('')
  const [queueRevision, setQueueRevision] = useState(0)
  const [favoriteRevision, setFavoriteRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)

  const token = session.jwtSecurityToken
  const canOpenAdminPanel = ['mod', 'admin', 'head_admin'].includes(session.role)
  const isProjector = page === 'projektor'
  const isSearchDialog = page === 'szukaj' && !isMobile
  const isVotingPage = page === 'glosowanie' || (page === 'szukaj' && isMobile)
  const isHome = page === 'glowna' || isSearchDialog
  const showQueue = (isHome && !isMobile) || isProjector
  const showVoting = isVotingPage || isProjector || (isHome && !isMobile)

  const favoriteResult = useApiData(token && !isProjector ? '/tracks/favourites' : null, { token, revision: favoriteRevision })
  const showRadio = isHome || showVoting
  const status = useApiData(showRadio ? '/system/status' : null, { interval: 3000 })
  const schedule = useApiData(showQueue || showVoting ? '/breaks' : null, { interval: 60000 })
  const breaks = schedule.data?.przerwy ?? []
  const breakNumber = status.data?.currentBreakNumber ?? status.data?.nextBreakNumber
  const scheduledBreak = breaks.find((item) => item.breakNumber === breakNumber)
  const defaultBreak = scheduledBreak ?? breaks[0]
  const manualBreak = !isProjector && breaks.find((item) => item.id === Number(selectedBreak))
  const planBreakId = (isProjector ? scheduledBreak : manualBreak || defaultBreak)?.id
  const useVotingTarget = !isProjector && supportsVotingTarget
  const targetPath = manualBreak ? `/queue/voting-target?breakId=${manualBreak.id}` : '/queue/voting-target'
  const target = useApiData(showVoting && useVotingTarget ? targetPath : null, { interval: 10000, revision: queueRevision })
  const eligibleBreakId = useVotingTarget ? target.data?.eligibleBreakId : planBreakId
  const votingBreakId = useVotingTarget ? eligibleBreakId ?? target.data?.breakId : planBreakId
  const votingCanChange = !useVotingTarget || (target.data?.isOpen && eligibleBreakId != null)
  const votingBreakInfo = useVotingTarget
    ? (target.data?.startsAt ? { breakNumber: target.data.breakNumber, startAt: target.data.startsAt } : null)
    : defaultBreak
  const plan = useApiData(showQueue && planBreakId ? `/queue/break/${planBreakId}/plan` : null, { interval: 10000, revision: queueRevision })
  const voting = useApiData(showVoting && votingBreakId ? `/queue/break/${votingBreakId}` : null, { token: isProjector ? undefined : token, interval: 10000, revision: queueRevision })

  useEffect(() => {
    function changePage() {
      setPage(currentPage())
      setNotice(null)
    }

    window.addEventListener('hashchange', changePage)
    return () => window.removeEventListener('hashchange', changePage)
  }, [])

  function openSearch() {
    window.history.pushState({ schoolmusicSearch: true }, '', '#szukaj')
    setPage('szukaj')
    setNotice(null)
  }

  function closeSearch() {
    if (window.history.state?.schoolmusicSearch) {
      window.history.back()
    } else {
      window.history.replaceState(null, '', '#glowna')
      setPage('glowna')
      setNotice(null)
    }
  }

  async function runAction(action) {
    setBusy(true)
    setNotice(null)
    try {
      setNotice({ message: await action() })
    } catch (error) {
      setNotice({ message: error.message, error: true })
    } finally {
      setBusy(false)
    }
  }

  function toggleFavorite(id, favorite) {
    runAction(async () => {
      await (favorite
        ? request(`/tracks/favourites/${id}`, { token, method: 'DELETE' })
        : request(`/tracks/${id}/favourites`, { token, method: 'POST' }))
      setFavoriteRevision((previous) => previous + 1)
      return favorite ? 'Usunięto z ulubionych.' : 'Dodano do ulubionych.'
    })
  }

  function propose(id) {
    if (!votingCanChange) return
    runAction(async () => {
      const body = { songId: id }
      const targetBreakId = useVotingTarget ? eligibleBreakId : (isMobile ? planBreakId : manualBreak?.id)
      if (targetBreakId) body.breakId = targetBreakId
      const data = await request('/queue/propose', { token, method: 'POST', body })
      setQueueRevision((previous) => previous + 1)
      return data?.message || 'Zgłoszono utwór.'
    })
  }

  function vote(track) {
    if (!votingCanChange) return
    runAction(async () => {
      const response = track.hasVoted
        ? await request(`/queue/vote/${track.queueItemId}`, { token, method: 'DELETE' })
        : await request('/queue/vote', { token, method: 'POST', body: { queueItemId: track.queueItemId } })
      setQueueRevision((previous) => previous + 1)
      return response?.message || (track.hasVoted ? 'Cofnięto głos.' : 'Oddano głos.')
    })
  }

  if (isProjector) return <Projector status={status} plan={plan} voting={voting} schedule={schedule} breakNumber={breakNumber} isMobile={isMobile} />

  const actions = {
    favorites: favoriteResult.data?.tracks ?? [],
    signedIn: true,
    canFavorite: Boolean(favoriteResult.data) && !favoriteResult.refreshing,
    busy,
    toggleFavorite,
  }
  const breakPicker = (
    <BreakPicker
      schedule={schedule}
      breaks={breaks}
      defaultBreak={defaultBreak}
      manualBreak={manualBreak}
      onChange={setSelectedBreak}
    />
  )
  const searchActions = { ...actions, propose, canPropose: votingCanChange }
  const account = <Account session={session} busy={busy} onLogout={onLogout} />
  const themePicker = <ThemePicker theme={theme} onChange={onThemeChange} isMobile={isMobile} highContrast={highContrast} onContrastChange={onContrastChange} />

  return (
    <div className={isMobile ? 'app-mobile' : 'app-desktop'} data-contrast={isMobile && highContrast ? 'high' : undefined}>
      {!isMobile && <Navigation page={page} canOpenAdminPanel={canOpenAdminPanel} onOpenSearch={openSearch} />}
      <main>
        {!isSearchDialog && <ActionNotice notice={notice} />}
        {isHome && (
          <Home
            status={status}
            plan={plan}
            voting={voting}
            target={target}
            votingCanChange={votingCanChange}
            favoriteResult={favoriteResult}
            actions={actions}
            onVote={vote}
            isMobile={isMobile}
            breakPicker={breakPicker}
          />
        )}
        {isVotingPage && (
          <div className="voting-page">
            {!isMobile && <><h1>Głosowanie</h1>{breakPicker}</>}
            <section>
              {isMobile ? <h1 className="mobile-page-heading">Dodaj</h1> : <h2>Dodaj</h2>}
              <TrackSearch search={search} setSearch={setSearch} actions={searchActions} mobile={isMobile}>
                {isMobile && search && target.error && <p role="alert">{target.error}</p>}
              </TrackSearch>
            </section>
            {(!isMobile || !search) && <VotingList voting={voting} target={target} votingCanChange={votingCanChange}
              actions={actions} onVote={vote} title="Głosuj" mobile={isMobile} breakInfo={votingBreakInfo} />}
            {isMobile && search && target.data?.isOpen === false && <p className="action-notice">{target.data.reason}</p>}
          </div>
        )}
        {page === 'ulubione' && <Favorites result={favoriteResult} actions={actions} standalone mobile={isMobile} />}
        {(page === 'opcje' || (isMobile && page === 'ustawienia')) && <Options canOpenAdminPanel={canOpenAdminPanel} />}
        {!isMobile && ['ustawienia', 'konto', 'styl'].includes(page) && (
          <Settings onStylePage={page === 'styl'} account={account} themePicker={themePicker} />
        )}
        {isMobile && page === 'konto' && <MobilePreferences title="Konto">{account}</MobilePreferences>}
        {isMobile && page === 'styl' && <MobilePreferences title="Styl">{themePicker}</MobilePreferences>}
        {page === 'informacje' && <RadioInformation />}
        {page === 'statystyki' && <Statistics isMobile={isMobile} />}
        {page === 'historia' && <Statistics isMobile={isMobile} history />}
        {page === 'prezentacja' && <Presentation session={session} isMobile={isMobile} />}
        {page === adminPage && (
          <div className="admin-page">
            {isMobile && <a href="#opcje" className="mobile-icon-button" aria-label="Wróć do opcji"><Icon name="back" /></a>}
            <h1>Panel administratora</h1>
            {canOpenAdminPanel ? <AdminPanel session={session} /> : <p>Nie masz dostępu do panelu administratora.</p>}
          </div>
        )}
      </main>
      {isMobile && <Navigation page={page} isMobile />}
      {isSearchDialog && (
        <SearchDialog onClose={closeSearch}>
          <TrackSearch search={search} setSearch={setSearch} actions={searchActions} desktop>
            <ActionNotice notice={notice} />
            {target.error && <p role="alert">{target.error}</p>}
            {target.data?.isOpen === false && <p>{target.data.reason}</p>}
            {target.data?.isOpen ? <p>Zgłaszasz utwory na przerwę nr {target.data.breakNumber}.</p>
              : !useVotingTarget && manualBreak && <p>Zgłaszasz utwory na przerwę nr {manualBreak.breakNumber}.</p>}
          </TrackSearch>
        </SearchDialog>
      )}
    </div>
  )
}

function App() {
  const isMobile = useMobileLayout()
  const [theme, setTheme] = useState(initialTheme)
  const [highContrast, setHighContrast] = useState(() => {
    try {
      return window.localStorage.getItem('schoolmusic-mobile-contrast') === 'high'
    } catch {
      return false
    }
  })
  const [session, setSession] = useState(null)
  const [registering, setRegistering] = useState(false)
  const [loginName, setLoginName] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const capabilities = useApiData('/auth/capabilities')
  const canRegister = capabilities.data?.allowLocalRegistration !== false
  const logout = useSessionRefresh(session, setSession, setNotice)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  function changeTheme(value) {
    setTheme(value)
    try {
      window.localStorage.setItem(themeKey, value)
    } catch {
      // Storage is optional.
    }
  }

  function changeContrast(value) {
    setHighContrast(value)
    try {
      window.localStorage.setItem('schoolmusic-mobile-contrast', value ? 'high' : 'dark')
    } catch {
      // Storage is optional.
    }
  }

  async function submitAuth(name, password) {
    if (busy) return
    setBusy(true)
    setNotice(null)
    try {
      const path = registering ? '/auth/register' : '/auth/login'
      const data = await request(path, { method: 'POST', body: { name, password } })
      if (registering) {
        setLoginName(data?.username ?? name)
        setRegistering(false)
        setNotice({ message: 'Konto zostało utworzone. Możesz się teraz zalogować.' })
      } else {
        if (!data?.jwtSecurityToken) throw new Error('Backend nie zwrócił tokenu logowania.')
        setSession(data)
      }
    } catch (error) {
      setNotice({ message: error.message, error: true })
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    setBusy(true)
    try {
      await logout()
    } finally {
      setBusy(false)
    }
  }

  const switchForm = (canRegister || registering) && (
    <p className={`auth-switch${registering ? ' auth-switch-center' : ''}`}>
      {registering && 'Masz już konto? '}
      <button type="button" disabled={busy} onClick={() => {
        setRegistering(!registering)
        setNotice(null)
      }}>
        {registering ? 'Zaloguj się' : 'Utwórz konto'}
      </button>
    </p>
  )

  return session ? (
    <RadioApp session={session} onLogout={signOut} isMobile={isMobile} theme={theme} onThemeChange={changeTheme}
      highContrast={highContrast} onContrastChange={changeContrast} supportsVotingTarget={Boolean(capabilities.data || session.refreshToken)} />
  ) : (
    <div className="login-screen" data-contrast={isMobile && highContrast ? 'high' : undefined}>
      <main className="login-card">
        <h1>{registering ? 'Utwórz konto' : 'Zaloguj się'}</h1>
        <p className="auth-description">{registering
          ? 'Utwórz konto bez używania loginu szkolnego.'
          : capabilities.data?.emailLoginEnabled
            ? 'Użyj loginu lub zweryfikowanego e-maila.'
            : 'Użyj loginu szkolnego lub loginu konta SchoolMusic.'}</p>
        <ActionNotice notice={notice} />
        {registering
          ? <Registration busy={busy} onRegister={submitAuth}>{switchForm}</Registration>
          : <Account busy={busy} onLogin={submitAuth} loginName={loginName}>{switchForm}</Account>}
      </main>
    </div>
  )
}

export default App
