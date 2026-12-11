import { useEffect } from 'react'

export default function useButtonPress() {
  useEffect(() => {
    const events = new AbortController()
    const options = { capture: true, signal: events.signal }
    let pressed = null
    let pointerId = null
    let releaseAt = 0
    let timer

    function clear() {
      window.clearTimeout(timer)
      pressed?.removeAttribute('data-pressed')
      pressed = null
      pointerId = null
    }

    function press(target) {
      clear()
      const control = target.closest?.('button:enabled, a[href], input[type="file"]:enabled')
      if (!control || control.getAttribute('aria-disabled') === 'true') return
      pressed = control
      control.setAttribute('data-pressed', '')
      // Give even a quick tap a painted down-state without postponing its click.
      releaseAt = performance.now() + 75
    }

    function release() {
      pointerId = null
      if (pressed) timer = window.setTimeout(clear, Math.max(0, releaseAt - performance.now()))
    }

    window.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || event.button !== 0) return
      press(event.target)
      pointerId = event.pointerId
    }, options)
    window.addEventListener('pointerup', (event) => {
      if (event.pointerId === pointerId) release()
    }, options)
    window.addEventListener('pointercancel', (event) => {
      if (event.pointerId === pointerId) clear()
    }, options)
    window.addEventListener('click', (event) => {
      if (event.detail !== 0) return
      press(event.target)
      release()
    }, options)
    window.addEventListener('blur', clear, { signal: events.signal })

    return () => {
      events.abort()
      clear()
    }
  }, [])
}
