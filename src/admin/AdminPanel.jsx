import { useState } from 'react'
import { AdminConfiguration, AdminUsers } from './AdminManagement.jsx'
import AdminModeration from './AdminModeration.jsx'
import AdminPlayer from './AdminPlayer.jsx'
import AdminSchedule from './AdminSchedule.jsx'

export default function AdminPanel({ session }) {
  const [section, setSection] = useState('moderacja')
  const token = session.jwtSecurityToken
  const isHeadAdmin = session.role === 'head_admin'
  const canManageRadio = isHeadAdmin || session.role === 'admin'
  const sections = [['moderacja', 'Moderacja']]

  if (canManageRadio) {
    sections.push(['odtwarzacz', 'Odtwarzacz'], ['harmonogram', 'Harmonogram'])
  }
  if (isHeadAdmin) {
    sections.push(['uzytkownicy', 'Użytkownicy'], ['konfiguracja', 'Konfiguracja'])
  }

  return (
    <>
      {sections.length > 1 && (
        <nav aria-label="Sekcje panelu administratora">
          {sections.map(([id, label]) => (
            <span key={id}>
              <button type="button" aria-pressed={section === id} onClick={() => setSection(id)}>{label}</button>{' '}
            </span>
          ))}
        </nav>
      )}
      {section === 'moderacja' && <AdminModeration token={token} />}
      {canManageRadio && section === 'odtwarzacz' && <AdminPlayer token={token} />}
      {canManageRadio && section === 'harmonogram' && <AdminSchedule token={token} />}
      {isHeadAdmin && section === 'uzytkownicy' && <AdminUsers token={token} currentUserId={session.userId} />}
      {isHeadAdmin && section === 'konfiguracja' && <AdminConfiguration token={token} />}
    </>
  )
}
