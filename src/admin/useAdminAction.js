import { useState } from 'react'
import { request } from '../api.js'

export default function useAdminAction(token) {
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const [notice, setNotice] = useState(null)

  function refresh() {
    setRevision((previous) => previous + 1)
  }

  async function save(path, { method = 'POST', body, message = 'Zapisano zmiany.', failure } = {}) {
    if (busy) return false
    setBusy(true)
    setNotice(null)

    try {
      const data = await request(path, { method, body, token })
      if (data?.success === false) throw new Error(data.message || failure || 'Nie udało się wykonać operacji.')
      setNotice({ message: data?.message || message })
      return true
    } catch (error) {
      setNotice({ message: error.message, error: true })
      return false
    } finally {
      refresh()
      setBusy(false)
    }
  }

  return { busy, revision, notice, refresh, save }
}
