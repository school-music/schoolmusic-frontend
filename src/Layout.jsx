import Icon from './Icon.jsx'

export function Brand() {
  return (
    <span className="brand">
      <img className="brand-mark" src={`${import.meta.env.BASE_URL}logo_schoolmusic.png`} width="205" height="114" alt="" />
      <span>SchoolMusic</span>
    </span>
  )
}

export function PageHeading({ title, description, back, children }) {
  return (
    <header className="page-heading">
      <div className="page-heading-copy">
        {back && <a className="icon-button page-back" href={back} aria-label="Wstecz"><Icon name="back" /></a>}
        <div>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
      </div>
      {children}
    </header>
  )
}

export function SectionHeading({ title, description, icon, id, children }) {
  return (
    <header className="section-heading">
      <div>
        <h2 id={id}>{icon && <Icon name={icon} />}{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {children}
    </header>
  )
}

export function ActionNotice({ notice }) {
  if (!notice) return null
  return <p className="action-notice" role={notice.error ? 'alert' : 'status'}>{notice.message}</p>
}

export function EmptyState({ icon, title, description, children }) {
  return (
    <div className="empty-state">
      {icon && <span className="empty-icon"><Icon name={icon} /></span>}
      <div>
        <strong>{title}</strong>
        {description && <p>{description}</p>}
        {children}
      </div>
    </div>
  )
}
