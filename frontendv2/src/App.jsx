import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { request, useApiData } from './api.js'
import { BreakPicker, Favorites, Home, Projector, VotingList } from './RadioViews.jsx'
import { SearchDialog, TrackSearch } from './Search.jsx'
import { Account, Options, Registration, Settings, ThemePicker } from './Preferences.jsx'
import Statistics from './Statistics.jsx'
import Presentation from './Presentation.jsx'
import AdminPanel from './admin/AdminPanel.jsx'
import { ActionNotice, Brand, PageHeading, SectionHeading } from './Layout.jsx'
import { RequestState } from './Tracks.jsx'
import Icon from './Icon.jsx'
import useButtonPress from './useButtonPress.js'
import useSessionRefresh from './useSessionRefresh.js'
import './App.css'
import './Mobile.css'

const mobileQuery = '(width < 768px)'
const themeKey = 'schoolmusic-theme'
const adminPage = 'administracja'
const desktopMenu = [
  ['glowna', 'Główna', 'music'],
  ['szukaj', 'Szukaj', 'search'],
  ['glosowanie', 'Głosowanie', 'poll'],
  ['ulubione', 'Ulubione', 'heart'],
  ['ustawienia', 'Ustawienia', 'settings'],
  ['statystyki', 'Statystyki', 'chart'],
  ['projektor', 'Projektor', 'cast'],
  ['prezentacja', 'Prezentacja', 'presentation'],
]
const mobileMenu = [
  ['glowna', 'Radio', 'radio'],
  ['glosowanie', 'Głosuj', 'poll'],
  ['ulubione', 'Ulubione', 'heart'],
  ['opcje', 'Opcje', 'settings'],
]
const adminLink = [adminPage, 'Panel administratora', 'shield']
const pageLabels = new Map([
  ...desktopMenu,
  ...mobileMenu.filter(([id]) => id === 'opcje'),
  ['konto', 'Konto'], ['styl', 'Styl'], ['informacje', 'Informacje'], ['historia', 'Historia odtworzeń'], adminLink,
])
const optionPages = ['konto', 'styl', 'informacje', 'ustawienia', 'statystyki', 'historia', 'prezentacja', adminPage]

function currentPage() {
  const page = window.location.hash.slice(1)
  return pageLabels.has(page) ? page : 'glowna'
}

function initialTheme() {
  try {
    const saved = window.localStorage.getItem(themeKey)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // The preference still works for this visit if storage is unavailable.
  }
  return 'light'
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

function AuthPoster() {
  return (
    <header className="auth-poster">
      <Brand />
      <div className="auth-poster-copy">
        <p className="eyebrow auth-poster-label">Radiowęzeł szkolny</p>
        <p className="auth-poster-title">Przerwa<br />na muzykę<span>.</span></p>
        <p className="auth-poster-description">Zgłaszaj utwory i głosuj na muzykę, która zabrzmi na szkolnej przerwie.</p>
      </div>
    </header>
  )
}

function NavItems({ items, activePage, onOpenSearch }) {
  return (
    <ul className="nav-items">
      {items.map(([id, label, icon]) => (
        <li key={id}>
          {id === 'szukaj'
            ? <button type="button" aria-haspopup="dialog" aria-expanded={activePage === id} onClick={onOpenSearch}>
                <Icon name={icon} /><span>{label}</span>
              </button>
            : <a href={`#${id}`} aria-current={activePage === id ? 'page' : undefined}>
                <Icon name={icon} /><span>{label}</span>
              </a>}
        </li>
      ))}
    </ul>
  )
}

function DesktopSidebar({ page, canOpenAdminPanel, onOpenSearch }) {
  const items = canOpenAdminPanel ? [...desktopMenu, adminLink] : desktopMenu
  const activePage = { konto: 'ustawienia', styl: 'ustawienia', opcje: 'ustawienia', historia: 'statystyki', informacje: 'glowna' }[page] ?? page
  const sidebar = useRef(null)
  const previousItem = useRef(null)

  useLayoutEffect(() => {
    const selected = sidebar.current.querySelector('[aria-current="page"], [aria-expanded="true"]')
    const previous = previousItem.current
    previousItem.current = selected
    // Jump to the new row immediately; animate only the last tenth of the distance.
    const distance = previous && selected ? previous.offsetTop - selected.offsetTop : 0
    sidebar.current.style.setProperty('--sidebar-hop', `${distance * 0.1}px`)
  }, [activePage, canOpenAdminPanel])

  return (
    <nav ref={sidebar} className="desktop-sidebar" aria-label="Menu główne">
      <NavItems items={items} activePage={activePage} onOpenSearch={onOpenSearch} />
    </nav>
  )
}

function MobileTabs({ page }) {
  const activePage = optionPages.includes(page) ? 'opcje' : page === 'szukaj' ? 'glosowanie' : page
  return (
    <nav className="mobile-tabs" aria-label="Menu główne">
      <NavItems items={mobileMenu} activePage={activePage} />
    </nav>
  )
}

function Topbar({ page, isMobile, username, onOpenSearch }) {
  return (
    <header className="app-topbar">
      <div className="app-context">
        <a href="#glowna" className="brand-link"><Brand /></a>
        {!isMobile && <><Icon name="next" /><span>{pageLabels.get(page)}</span></>}
      </div>
      {isMobile
        ? <a className="icon-button" href="#szukaj" aria-label="Szukaj utworu"><Icon name="search" /></a>
        : <div className="topbar-actions">
            <button className="topbar-search" type="button" aria-haspopup="dialog" aria-expanded={page === 'szukaj'} onClick={onOpenSearch}>
              <Icon name="search" />Szukaj utworu
            </button>
            <a className="topbar-account" href="#konto" aria-label={`Twoje konto: ${username}`}>
              <span className="account-avatar"><Icon name="account" /></span><span>{username}</span>
            </a>
          </div>}
    </header>
  )
}

function PreferencePage({ title, children }) {
  return (
    <section className="settings-page">
      <PageHeading title={title} back="#opcje" />
      {children}
    </section>
  )
}

function RadioInformation({ isMobile }) {
  const schedule = useApiData('/breaks')
  return (
    <section>
      <PageHeading title="Informacje" description="SchoolMusic · Radiowęzeł szkolny" back={isMobile ? '#opcje' : '#glowna'} />
      <section className="panel schedule-panel">
        <SectionHeading title="Harmonogram radia" icon="calendar" />
        <RequestState result={schedule} />
        {schedule.data && (schedule.data.przerwy.length ? (
          <ul className="schedule-list" role="list">
            {schedule.data.przerwy.map((item) => (
              <li key={item.id}><span>Przerwa {item.breakNumber}</span><span>{item.startAt.slice(11, 16)}–{item.endsAt.slice(11, 16)}</span></li>
            ))}
          </ul>
        ) : <p className="panel-message">Nie ma zaplanowanych przerw.</p>)}
      </section>
    </section>
  )
}

function RadioApp({ session, onLogout, onChangePassword, accountBusy, isMobile, theme, onThemeChange, highContrast, onContrastChange, supportsVotingTarget, canResetPasswords }) {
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
    : manualBreak || defaultBreak
  const plan = useApiData(showQueue && planBreakId ? `/queue/break/${planBreakId}/plan` : null, { interval: 10000, revision: queueRevision })
  const voting = useApiData(showVoting && votingBreakId ? `/queue/break/${votingBreakId}` : null, { token: isProjector ? undefined : token, interval: 10000, revision: queueRevision })

  useEffect(() => {
    function changePage() {
      const nextPage = currentPage()
      setPage(nextPage)
      setNotice(null)
      if (nextPage !== 'szukaj') window.scrollTo(0, 0)
    }

    window.addEventListener('hashchange', changePage)
    return () => window.removeEventListener('hashchange', changePage)
  }, [])

  function openSearch() {
    if (page === 'szukaj') return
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

  function toggleFavorite(track, favoriteId) {
    runAction(async () => {
      if (favoriteId) {
        await request(`/tracks/favourites/${favoriteId}`, { token, method: 'DELETE' })
      } else {
        const path = track.songId ? `/tracks/${track.songId}` : `/tracks/spotify/${encodeURIComponent(track.spotifyId)}`
        await request(`${path}/favourites`, { token, method: 'POST' })
      }
      setFavoriteRevision((previous) => previous + 1)
      return favoriteId ? 'Usunięto z ulubionych.' : 'Dodano do ulubionych.'
    })
  }

  function propose(track) {
    if (!votingCanChange) return
    runAction(async () => {
      const targetBreakId = useVotingTarget ? eligibleBreakId : (isMobile ? planBreakId : manualBreak?.id)
      const body = targetBreakId ? { ...track, breakId: targetBreakId } : track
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

  if (isProjector) return <Projector status={status} plan={plan} voting={voting} schedule={schedule} breakNumber={breakNumber} highContrast={isMobile && highContrast} />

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
  const account = <Account session={session} busy={busy || accountBusy} onLogout={onLogout} onChangePassword={onChangePassword} />
  const themePicker = <ThemePicker theme={theme} onChange={onThemeChange} isMobile={isMobile} highContrast={highContrast} onContrastChange={onContrastChange} />

  return (
    <div className={`app-shell ${isMobile ? 'app-mobile' : 'app-desktop'}`} data-contrast={isMobile && highContrast ? 'high' : undefined}>
      {!isMobile && <DesktopSidebar page={page} canOpenAdminPanel={canOpenAdminPanel} onOpenSearch={openSearch} />}
      <div className="app-content">
        <Topbar page={page} isMobile={isMobile} username={session.username} onOpenSearch={openSearch} />
        <main className="app-main">
          {!isSearchDialog && notice && <div className="app-notice"><ActionNotice notice={notice} /></div>}
          {isHome && (
            <Home status={status} plan={plan} voting={voting} target={target} votingCanChange={votingCanChange}
              actions={actions} onVote={vote} isMobile={isMobile} breakPicker={breakPicker}
              votingBreakInfo={votingBreakInfo} onOpenSearch={openSearch} />
          )}
          {isVotingPage && (
            <div className="voting-page">
              <PageHeading title="Głosowanie" description="Zaproponuj utwór lub zagłosuj na propozycje innych osób.">
                {!isMobile && breakPicker}
              </PageHeading>
              <div className="card-grid">
                <section className="panel voting-search">
                  <SectionHeading title="Wyszukaj utwór" description="Katalog radiowęzła i Spotify" icon="search" />
                  <TrackSearch search={search} setSearch={setSearch} token={token} actions={searchActions} live={isMobile}>
                    {search && target.error && <p role="alert">{target.error}</p>}
                    {search && target.data?.isOpen === false && <p>{target.data.reason}</p>}
                  </TrackSearch>
                </section>
                {(!isMobile || !search) && <VotingList voting={voting} target={target} votingCanChange={votingCanChange}
                  actions={actions} onVote={vote} title="Propozycje" breakInfo={votingBreakInfo} />}
              </div>
            </div>
          )}
          {page === 'ulubione' && <Favorites result={favoriteResult} actions={actions} />}
          {(page === 'opcje' || (isMobile && page === 'ustawienia')) && <Options canOpenAdminPanel={canOpenAdminPanel} />}
          {!isMobile && ['ustawienia', 'konto', 'styl'].includes(page) && (
            <Settings onStylePage={page === 'styl'} account={account} themePicker={themePicker} />
          )}
          {isMobile && page === 'konto' && <PreferencePage title="Konto">{account}</PreferencePage>}
          {isMobile && page === 'styl' && <PreferencePage title="Styl">{themePicker}</PreferencePage>}
          {page === 'informacje' && <RadioInformation isMobile={isMobile} />}
          {page === 'statystyki' && <Statistics token={token} isMobile={isMobile} />}
          {page === 'historia' && <Statistics isMobile={isMobile} history />}
          {page === 'prezentacja' && <Presentation session={session} isMobile={isMobile} />}
          {page === adminPage && (
            <div className="admin-page">
              <PageHeading title="Panel administratora" description="Zarządzaj muzyką i pracą radiowęzła." back={isMobile ? '#opcje' : undefined} />
              {canOpenAdminPanel ? <AdminPanel session={session} canResetPasswords={canResetPasswords} /> : <p className="action-notice" role="status">Nie masz dostępu do panelu administratora.</p>}
            </div>
          )}
        </main>
      </div>
      {isMobile && <MobileTabs page={page} />}
      {isSearchDialog && (
        <SearchDialog onClose={closeSearch}>
          <TrackSearch search={search} setSearch={setSearch} token={token} actions={searchActions}>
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
  useButtonPress()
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

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  function changeTheme(value) {
    if (document.startViewTransition && window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      const root = document.documentElement
      root.classList.add('capture-theme')
      document.startViewTransition(() => {
        root.classList.remove('capture-theme')
        flushSync(() => setTheme(value))
      })
    } else {
      setTheme(value)
    }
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

  async function changePassword(currentPassword, newPassword) {
    setBusy(true)
    try {
      const data = await request('/auth/change-password', {
        method: 'POST', token: session.jwtSecurityToken, body: { currentPassword, newPassword },
      })
      setLoginName(session.username)
      setNotice({ message: data?.message || 'Hasło zostało zmienione. Zaloguj się ponownie.' })
      setSession(null)
    } finally {
      setBusy(false)
    }
  }

  return session ? (
    <RadioApp session={session} onLogout={signOut} onChangePassword={changePassword} accountBusy={busy}
      isMobile={isMobile} theme={theme} onThemeChange={changeTheme} highContrast={highContrast} onContrastChange={changeContrast}
      supportsVotingTarget={Boolean(capabilities.data || session.refreshToken)} canResetPasswords={capabilities.data?.adminDefaultPasswordResetEnabled} />
  ) : (
    <div className="login-screen" data-contrast={isMobile && highContrast ? 'high' : undefined}>
      <AuthPoster />
      <main className="auth-main">
        <div className="login-card">
          <p className="eyebrow auth-label">Twoje konto</p>
          <h1>{registering ? 'Utwórz konto' : 'Zaloguj się'}</h1>
          <p className="auth-description">{registering
            ? 'Utwórz konto SchoolMusic bez używania loginu szkolnego.'
            : capabilities.data?.emailLoginEnabled
              ? 'Użyj loginu lub zweryfikowanego adresu e-mail.'
              : 'Użyj loginu szkolnego lub loginu konta SchoolMusic.'}</p>
          <ActionNotice notice={notice} />
          {registering
            ? <Registration busy={busy} onRegister={submitAuth} />
            : <Account busy={busy} onLogin={submitAuth} loginName={loginName} />}
          {(canRegister || registering) && (
            <p className="auth-switch">
              {registering ? 'Masz już konto?' : 'Nie masz konta?'}{' '}
              <button type="button" className="text-button" disabled={busy} onClick={() => {
                setRegistering(!registering)
                setNotice(null)
              }}>
                {registering ? 'Zaloguj się' : 'Utwórz konto'}
              </button>
            </p>
          )}
        </div>
      </main>
    </div>
  )
}

export default App
