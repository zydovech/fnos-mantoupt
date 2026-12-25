import { shallowRef } from 'vue'

const STORAGE_KEY = 'mantou-theme'
const LIGHT_COLOR = '#f3f6fb'
const DARK_COLOR = '#0f1520'

function readStoredTheme() {
  try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
    if (saved === 'light' || saved === 'dark') return saved
  } catch {}
  return 'light'
}

export const theme = shallowRef(readStoredTheme())

export function applyTheme(mode) {
  const next = mode === 'dark' ? 'dark' : 'light'
  theme.value = next
  if (typeof document !== 'undefined') {
    const root = document.documentElement
    root.dataset.theme = next
    root.style.colorScheme = next
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', next === 'dark' ? DARK_COLOR : LIGHT_COLOR)
  }
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, next)
  } catch {}
  return next
}

export function initTheme() {
  return applyTheme(readStoredTheme())
}

export function toggleTheme() {
  return applyTheme(theme.value === 'dark' ? 'light' : 'dark')
}
