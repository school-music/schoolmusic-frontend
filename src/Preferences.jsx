const roleLabels = {
  user: 'Użytkownik',
  mod: 'Moderator',
  admin: 'Administrator',
  head_admin: 'Główny administrator',
}

export function Account({ session, busy, onLogin, onLogout, loginName, children }) {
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
        <dl className="account-details">
          <dt>Nazwa konta</dt>
          <dd>{session.username}</dd>
          <dt>Ranga</dt>
          <dd>{roleLabels[session.role] ?? 'Nieznana'}</dd>
        </dl>
        <button type="button" disabled={busy} onClick={onLogout}>Wyloguj się</button>
      </>
    )
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <div className="auth-fields">
        <input name="name" aria-label="Login" placeholder="Login" autoComplete="username" defaultValue={loginName} required />
        <input name="password" aria-label="Hasło" placeholder="Hasło" type="password" autoComplete="current-password" required />
      </div>
      {children}
      <button className="auth-submit" disabled={busy}>{busy ? 'Logowanie…' : 'Zaloguj się'}</button>
    </form>
  )
}

export function Registration({ busy, onRegister, children }) {
  function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const { name, password, confirmPassword } = form.elements
    const login = name.value.trim()
    name.setCustomValidity(login.length < 3 ? 'Login musi mieć co najmniej 3 znaki.' : '')
    confirmPassword.setCustomValidity(password.value !== confirmPassword.value ? 'Hasła muszą być takie same.' : '')
    if (form.reportValidity()) onRegister(login, password.value)
  }

  function clearMismatch(event) {
    event.currentTarget.form.elements.confirmPassword.setCustomValidity('')
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <div className="auth-fields">
        <input name="name" aria-label="Login (min. 3 znaki)" placeholder="Login (min. 3 znaki)"
          autoComplete="username" minLength={3} required onChange={(event) => event.target.setCustomValidity('')} />
        <input name="password" aria-label="Hasło (min. 8 znaków)" placeholder="Hasło (min. 8 znaków)"
          type="password" autoComplete="new-password" minLength={8} required onChange={clearMismatch} />
        <input name="confirmPassword" aria-label="Powtórz hasło" placeholder="Powtórz hasło"
          type="password" autoComplete="new-password" required onChange={clearMismatch} />
      </div>
      {children}
      <button className="auth-submit" disabled={busy}>{busy ? 'Rejestracja…' : 'Zarejestruj się'}</button>
    </form>
  )
}

export function ThemePicker({ theme, onChange, isMobile, highContrast, onContrastChange }) {
  if (isMobile) return (
    <label className="mobile-contrast-row">
      <span>Tryb wysokiego kontrastu<small>Rozjaśnia tekst i elementy sterujące.</small></span>
      <input type="checkbox" role="switch" checked={highContrast} onChange={(event) => onContrastChange(event.target.checked)} />
    </label>
  )
  return (
    <>
      <fieldset className="theme-picker">
        <legend className="ui-label">Motyw strony</legend>
        <label><input type="radio" name="theme" value="dark" checked={theme === 'dark'} onChange={(event) => onChange(event.target.value)} /> <span>Ciemny</span></label>{' '}
        <label><input type="radio" name="theme" value="light" checked={theme === 'light'} onChange={(event) => onChange(event.target.value)} /> <span>Jasny</span></label>
      </fieldset>
    </>
  )
}

export function Options({ canOpenAdminPanel }) {
  const items = [
    ['konto', 'Konto', 'account'],
    ['statystyki', 'Statystyki', 'chart'],
    ['styl', 'Style', 'palette'],
    ['informacje', 'Informacje', 'info'],
    ['projektor', 'Projektor', 'cast'],
    ['prezentacja', 'Prezentacja', 'presentation'],
    ...(canOpenAdminPanel ? [['administracja', 'Panel administratora', 'shield']] : []),
  ]
  return (
    <section className="mobile-options">
      <h1 className="mobile-page-heading">Opcje</h1>
      <ul className="mobile-option-list">
        {items.map(([id, label, icon]) => (
          <li key={id}><a href={`#${id}`}><Icon name={icon} /><span>{label}</span><Icon name="next" /></a></li>
        ))}
      </ul>
    </section>
  )
}

export function Settings({ onStylePage, account, themePicker }) {
  return (
    <div className="desktop-settings">
      <h1>Ustawienia</h1>
      <nav aria-label="Sekcje ustawień">
        <ul>
          <li><a href="#konto" aria-current={!onStylePage ? 'page' : undefined}>Konto</a></li>
          <li><a href="#styl" aria-current={onStylePage ? 'page' : undefined}>Styl</a></li>
        </ul>
      </nav>
      <section>
        <h2>{onStylePage ? 'Styl' : 'Konto'}</h2>
        {onStylePage ? themePicker : account}
      </section>
    </div>
  )
}
import Icon from './Icon.jsx'
