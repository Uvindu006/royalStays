// Material-style ripple for every `.btn` and `.tab`, so clicks feel physical.
// One delegated listener covers buttons rendered anywhere in the app.
export function installRipple() {
  if (typeof window === 'undefined') return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

  document.addEventListener('pointerdown', event => {
    const target = event.target.closest?.('.btn, .ripple-host')
    if (!target || target.disabled || target.getAttribute('aria-disabled') === 'true') return

    const rect = target.getBoundingClientRect()
    const size = Math.max(rect.width, rect.height) * 2.2
    const ripple = document.createElement('span')
    ripple.className = 'ripple'
    ripple.style.width = ripple.style.height = `${size}px`
    ripple.style.left = `${event.clientX - rect.left - size / 2}px`
    ripple.style.top = `${event.clientY - rect.top - size / 2}px`
    target.appendChild(ripple)
    ripple.addEventListener('animationend', () => ripple.remove())
  })
}
