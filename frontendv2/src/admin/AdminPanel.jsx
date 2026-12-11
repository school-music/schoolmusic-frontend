import { useState } from 'react'
import { AdminConfiguration, AdminUsers } from './AdminManagement.jsx'
import AdminModeration from './AdminModeration.jsx'
import AdminPlayer from './AdminPlayer.jsx'
import AdminSchedule from './AdminSchedule.jsx'
import Icon from '../Icon.jsx'
import './Admin.css'

export default function AdminPanel({ session, canResetPasswords }) {
  const [section, setSection] = useState('moderacja')
  const token = session.jwtSecurityToken
  const isHeadAdmin = session.role === 'head_admin'
  const canManageRadio = isHeadAdmin || session.role === 'admin'
  const sections = [['moderacja', 'Moderacja', 'shield']]

  if (canManageRadio) {
    sections.push(['odtwarzacz', 'Odtwarzacz', 'play'], ['harmonogram', 'Harmonogram', 'calendar'], ['uzytkownicy', 'Użytkownicy', 'account'])
  }
  if (isHeadAdmin) {
    sections.push(['konfiguracja', 'Konfiguracja', 'settings'])
  }

  return (
    <>
      {sections.length > 1 && (
        <nav className="segmented admin-nav" aria-label="Sekcje panelu administratora">
          {sections.map(([id, label, icon]) => (
            <button key={id} type="button" aria-pressed={section === id} onClick={() => setSection(id)}>
              <Icon name={icon} />{label}
            </button>
          ))}
        </nav>
      )}
      {section === 'moderacja' && <AdminModeration token={token} />}
      {canManageRadio && section === 'odtwarzacz' && <AdminPlayer token={token} />}
      {canManageRadio && section === 'harmonogram' && <AdminSchedule token={token} />}
      {canManageRadio && section === 'uzytkownicy' && (
        <AdminUsers token={token} currentUserId={session.userId} canUpdateRoles={isHeadAdmin} canResetPasswords={canResetPasswords} />
      )}
      {isHeadAdmin && section === 'konfiguracja' && <AdminConfiguration token={token} />}
    </>
  )
}
