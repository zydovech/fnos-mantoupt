export function observeViewport() {
  const root = document.documentElement
  const viewport = window.visualViewport
  const sync = () => {
    root.style.setProperty('--viewport-height', (viewport?.height ?? window.innerHeight) + 'px')
    root.style.setProperty('--viewport-top', (viewport?.offsetTop || 0) + 'px')
    root.classList.toggle('is-typing', document.activeElement?.matches('input, textarea') ?? false)
  }
  const afterFocus = () => requestAnimationFrame(sync)
  sync()
  window.addEventListener('resize', sync)
  viewport?.addEventListener('resize', sync)
  viewport?.addEventListener('scroll', sync)
  document.addEventListener('focusin', afterFocus)
  document.addEventListener('focusout', afterFocus)
  return () => {
    window.removeEventListener('resize', sync)
    viewport?.removeEventListener('resize', sync)
    viewport?.removeEventListener('scroll', sync)
    document.removeEventListener('focusin', afterFocus)
    document.removeEventListener('focusout', afterFocus)
  }
}
