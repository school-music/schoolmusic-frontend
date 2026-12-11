import { useEffect, useRef } from 'react'
import { request } from './api.js'

function accessExpiry(session) {
  if (session.expiresAtUtc) {
    const expiry = Date.parse(session.expiresAtUtc)
    if (Number.isFinite(expiry)) return expiry
  }
  try {
    const payload = session.jwtSecurityToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const { exp } = JSON.parse(atob(payload))
    return Number.isFinite(exp) ? exp * 1000 : null
  } catch {
    return null
  }
}

export default function useSessionRefresh(session, setSession, setNotice) {
  const inFlight = useRef(null)
  const signingOut = useRef(false)

  useEffect(() => {
    if (!session) return
    const expiry = accessExpiry(session)
    if (expiry === null) return
    let active = true
    let timer
    const refreshWindow = Math.min(30_000, Math.max(1_000, (expiry - Date.now()) / 4))

    function expire() {
      setSession(null)
      setNotice({ message: 'Sesja wygasła. Zaloguj się ponownie.' })
    }

    async function refresh() {
      if (!active || signingOut.current) return
      if (!session.refreshToken) {
        if (Date.now() >= expiry) expire()
        else schedule(expiry)
        return
      }
      const pending = inFlight.current ?? request('/auth/refresh', {
        method: 'POST', body: { refreshToken: session.refreshToken }, signal: AbortSignal.timeout(10_000),
      })
      inFlight.current = pending
      try {
        const next = await pending
        if (!active || signingOut.current) return
        if (!next?.jwtSecurityToken || !next.refreshToken) expire()
        else setSession(next)
      } catch (error) {
        if (!active || signingOut.current) return
        if ([400, 401, 403, 404].includes(error.status) || Date.now() >= expiry) expire()
        else schedule(Math.min(expiry, Date.now() + 10_000))
      } finally {
        if (inFlight.current === pending) inFlight.current = null
      }
    }

    function schedule(at) {
      clearTimeout(timer)
      timer = setTimeout(refresh, Math.max(0, Math.min(at - Date.now(), 2_147_483_647)))
    }

    function resume() {
      if (document.visibilityState === 'visible' && Date.now() >= expiry - (session.refreshToken ? refreshWindow : 0)) {
        schedule(Date.now())
      }
    }

    schedule(expiry - (session.refreshToken ? refreshWindow : 0))
    document.addEventListener('visibilitychange', resume)
    return () => {
      active = false
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [session, setSession, setNotice])

  async function logout() {
    if (!session || signingOut.current) return
    signingOut.current = true
    setSession(null)
    setNotice({ message: 'Wylogowano.' })
    try {
      // Refresh tokens rotate; revoke the replacement if a refresh just started.
      const current = (await inFlight.current?.catch(() => null)) ?? session
      if (current.refreshToken) {
        await request('/auth/logout', {
          token: current.jwtSecurityToken, method: 'POST', body: { refreshToken: current.refreshToken },
          signal: AbortSignal.timeout(5_000),
        })
      }
    } catch {
      // Local sign-out still works when the server is unavailable.
    } finally {
      signingOut.current = false
    }
  }

  return logout
}
