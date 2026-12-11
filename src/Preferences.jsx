import { useState } from 'react'
import Icon from './Icon.jsx'
import { ActionNotice, PageHeading, SectionHeading } from './Layout.jsx'

const roleLabels = {
  user: 'Użytkownik',
  mod: 'Moderator',
  admin: 'Administrator',
  head_admin: 'Główny administrator',
}

function clearMismatch(event) {
  event.currentTarget.form.elements.confirmPassword.setCustomValidity('')
}

function PasswordSettings({ session, busy, onChangePassword }) {
  const [notice, setNotice] = useState(null)
  const isSchoolAccount = session.isLdap || session.authProvider === 'ldap'

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const { currentPassword, newPassword, confirmPassword } = form.elements
    confirmPassword.setCustomValidity(newPassword.value !== confirmPassword.value ? 'Hasła muszą być takie same.' : '')
    if (!form.reportValidity()) return

    setNotice(null)
    try {
      await onChangePassword(currentPassword.value, newPassword.value)
    } catch (error) {
      setNotice({ message: error.message, error: true })
    }
  }

  return (
    <section className="password-settings" aria-labelledby="password-settings-title">
      <SectionHeading title="Zmiana hasła" icon="lock" id="password-settings-title"
        description={isSchoolAccount ? 'Hasło do konta szkolnego zmienisz w szkolnym systemie logowania.' : 'Po zmianie hasła zaloguj się ponownie.'} />
      {!isSchoolAccount && (
        <form className="password-form" onSubmit={submit}>
          <ActionNotice notice={notice} />
          <label>
            Obecne hasło
            <input name="currentPassword" type="password" autoComplete="current-password" required disabled={busy} />
          </label>
          <label>
            Nowe hasło
            <input name="newPassword" type="password" autoComplete="new-password" placeholder="Co najmniej 8 znaków"
              minLength={8} required disabled={busy} onChange={clearMismatch} />
          </label>
          <label>
            Powtórz nowe hasło
            <input name="confirmPassword" type="password" autoComplete="new-password"
              required disabled={busy} onChange={clearMismatch} />
          </label>
          <button className="button button-primary" disabled={busy}>Zmień hasło</button>
        </form>
      )}
    </section>
  )
}

export function Account({ session, busy, onLogin, onLogout, loginName, onChangePassword }) {
  function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    onLogin(fields.get('name').trim(), fields.get('password'))
    form.elements.password.value = ''
  }

  if (session) {
    return (
      <>
        <div className="account-summary">
          <div className="account-profile">
            <span className="account-avatar"><Icon name="account" /></span>
            <dl className="account-details">
              <dt className="ui-label">Nazwa konta</dt>
              <dd>{session.username}</dd>
              <dt className="ui-label">Rola</dt>
              <dd>{roleLabels[session.role] ?? 'Nieznana'}</dd>
            </dl>
          </div>
          <button className="button" type="button" disabled={busy} onClick={onLogout}><Icon name="logout" />Wyloguj się</button>
        </div>
        <PasswordSettings session={session} busy={busy} onChangePassword={onChangePassword} />
      </>
    )
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label className="auth-field">
        Login
        <span><Icon name="account" /><input name="name" placeholder="Wpisz login" autoComplete="username" defaultValue={loginName} required /></span>
      </label>
      <label className="auth-field">
        Hasło
        <span><Icon name="lock" /><input name="password" placeholder="Wpisz hasło" type="password" autoComplete="current-password" required /></span>
      </label>
      <button className="button button-primary auth-submit" disabled={busy}>{busy ? 'Logowanie…' : 'Zaloguj się'}<Icon name="arrow" /></button>
    </form>
  )
}

export function Registration({ busy, onRegister }) {
  function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const { name, password, confirmPassword } = form.elements
    const login = name.value.trim()
    name.setCustomValidity(login.length < 3 ? 'Login musi mieć co najmniej 3 znaki.' : '')
    confirmPassword.setCustomValidity(password.value !== confirmPassword.value ? 'Hasła muszą być takie same.' : '')
    if (form.reportValidity()) onRegister(login, password.value)
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label className="auth-field">
        Login
        <span><Icon name="account" /><input name="name" placeholder="Co najmniej 3 znaki"
          autoComplete="username" minLength={3} required onChange={(event) => event.target.setCustomValidity('')} /></span>
      </label>
      <label className="auth-field">
        Hasło
        <span><Icon name="lock" /><input name="password" placeholder="Co najmniej 8 znaków"
          type="password" autoComplete="new-password" minLength={8} required onChange={clearMismatch} /></span>
      </label>
      <label className="auth-field">
        Powtórz hasło
        <span><Icon name="lock" /><input name="confirmPassword" placeholder="Wpisz hasło ponownie"
          type="password" autoComplete="new-password" required onChange={clearMismatch} /></span>
      </label>
      <button className="button button-primary auth-submit" disabled={busy}>{busy ? 'Rejestracja…' : 'Zarejestruj się'}<Icon name="arrow" /></button>
    </form>
  )
}

export function ThemePicker({ theme, onChange, isMobile, highContrast, onContrastChange }) {
  if (isMobile) return (
    <label className="contrast-row">
      <span>Wysoki kontrast<small>Zwiększa kontrast tekstu i elementów sterujących.</small></span>
      <input type="checkbox" role="switch" checked={highContrast} onChange={(event) => onContrastChange(event.target.checked)} />
    </label>
  )
  return (
    <fieldset className="theme-picker">
      <legend className="ui-label">Motyw strony</legend>
      {[['dark', 'Ciemny', 'moon'], ['light', 'Jasny', 'sun']].map(([value, label, icon]) => (
        <label key={value}>
          <span className="theme-preview" data-preview={value} aria-hidden="true"><span /><span /><span /></span>
          <span className="theme-choice"><Icon name={icon} />{label}
            <input type="radio" name="theme" value={value} checked={theme === value} onChange={(event) => onChange(event.target.value)} />
          </span>
        </label>
      ))}
    </fieldset>
  )
}

export function Options({ canOpenAdminPanel }) {
  const items = [
    ['konto', 'Konto', 'account', 'Dane konta, zmiana hasła i wylogowanie'],
    ['styl', 'Styl', 'palette', 'Ustawienia kontrastu'],
    ['informacje', 'Informacje', 'info', 'Harmonogram radia'],
    ['statystyki', 'Statystyki', 'chart', 'Rankingi i historia odtworzeń'],
    ['projektor', 'Projektor', 'cast', 'Widok radia na duży ekran'],
    ['prezentacja', 'Prezentacja', 'presentation', 'Odtwarzacz i pliki MP3'],
    ...(canOpenAdminPanel ? [['administracja', 'Panel administratora', 'shield', 'Zarządzanie radiowęzłem']] : []),
  ]
  return (
    <section className="settings-page">
      <PageHeading title="Opcje" description="Ustawienia i dodatkowe widoki radiowęzła." />
      <ul className="option-list" role="list">
        {items.map(([id, label, icon, description]) => (
          <li key={id}>
            <a href={`#${id}`}>
              <span className="option-icon"><Icon name={icon} /></span>
              <span className="option-copy"><strong>{label}</strong><small>{description}</small></span>
              <Icon name="next" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Settings({ onStylePage, account, themePicker }) {
  return (
    <div className="settings-page">
      <PageHeading title="Ustawienia" description="Zarządzaj kontem i wyglądem aplikacji." />
      <nav className="settings-nav" aria-label="Sekcje ustawień">
        <ul className="segmented settings-tabs">
          <li><a href="#konto" aria-current={!onStylePage ? 'page' : undefined}><Icon name="account" />Konto</a></li>
          <li><a href="#styl" aria-current={onStylePage ? 'page' : undefined}><Icon name="palette" />Styl</a></li>
        </ul>
      </nav>
      <div className="settings-content" key={onStylePage ? 'styl' : 'konto'}>
        <SectionHeading title={onStylePage ? 'Motyw strony' : 'Twoje konto'} icon={onStylePage ? 'palette' : 'account'} />
        {onStylePage ? themePicker : account}
      </div>
    </div>
  )
}
