import { useEffect, useState } from 'react'

class ApiError extends Error {
  constructor(message, status) {
    super(`${message} (HTTP ${status})`)
    this.status = status
  }
}

export async function request(path, { token, method = 'GET', body, signal } = {}) {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  const headers = { Accept: 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  if (body && !isFormData) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
      signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error('Nie udało się połączyć z backendem.', { cause: error })
  }

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    let fallback = 'Nie udało się pobrać danych z API. Sprawdź, czy backend działa.'
    if (response.status === 401) fallback = 'Nieprawidłowe dane logowania lub wygasła sesja.'
    if (response.status === 403) fallback = 'Nie masz uprawnień do wykonania tej operacji.'
    const validation = Object.values(data?.errors ?? {}).flat().find((value) => typeof value === 'string' && value)
    throw new ApiError(data?.detail || data?.message || validation || data?.title || fallback, response.status)
  }
  if (response.status !== 204 && data === null) {
    throw new Error('Backend nie zwrócił danych JSON. Sprawdź połączenie z API.')
  }
  return data
}

// Optional polling for views that display shared radio state.
export function useApiData(path, { token, interval, revision } = {}) {
  const [result, setResult] = useState(null)

  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    let timer

    async function load() {
      try {
        const data = await request(path, { token, signal: controller.signal })
        if (!controller.signal.aborted) setResult({ path, token, revision, data })
      } catch (error) {
        if (!controller.signal.aborted) setResult({ path, token, revision, error: error.message, status: error.status })
      } finally {
        if (interval && !controller.signal.aborted) timer = setTimeout(load, interval)
      }
    }

    load()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [path, token, interval, revision])

  if (!path) return {}
  if (result?.path !== path || result.token !== token) return { loading: true }
  return { ...result, refreshing: result.revision !== revision }
}

const trackDetails = new Map()

export function getTrackDetails(id) {
  if (!trackDetails.has(id)) {
    trackDetails.set(id, request(`/tracks/${id}`).catch(() => {
      trackDetails.delete(id)
      return null
    }))
  }
  return trackDetails.get(id)
}
