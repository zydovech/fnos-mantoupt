const HEADERS = { 'X-Mantou-Request': '1' }

export function parseSemver(raw) {
  const cleaned = String(raw || '').trim().replace(/^v/i, '')
  if (!cleaned || /[-+]/.test(cleaned)) return null
  const parts = cleaned.split('.')
  if (parts.length < 2 || parts.length > 3) return null
  const nums = parts.map(p => (/^\d+$/.test(p) ? Number(p) : NaN))
  if (nums.some(n => !Number.isFinite(n))) return null
  return [nums[0] || 0, nums[1] || 0, nums[2] || 0]
}

export function isNewerVersion(candidate, current) {
  const a = parseSemver(candidate)
  const b = parseSemver(current)
  if (!a || !b) return false
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i]
  }
  return false
}

export function hasAvailableUpdate(status) {
  if (!status?.latest?.version || !status?.currentVersion) return false
  return isNewerVersion(status.latest.version, status.currentVersion)
}

async function request(path, options = {}, fetcher = fetch) {
  const res = await fetcher('./api/update/' + path, {
    ...options,
    headers: { ...HEADERS, ...(options.headers || {}) },
    signal: options.signal || AbortSignal.timeout(25000)
  })
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }
  if (!res.ok) {
    throw new Error(data?.error || `请求失败 (${res.status})`)
  }
  if (!data || typeof data !== 'object') {
    throw new Error('服务返回了无效的更新状态')
  }
  return data
}

export function getUpdateStatus(fetcher = fetch) {
  return request('status', { method: 'GET', signal: AbortSignal.timeout(6000) }, fetcher)
}

export function checkUpdate(fetcher = fetch) {
  return request('check', { method: 'POST', signal: AbortSignal.timeout(30000) }, fetcher)
}

export function applyUpdate(fetcher = fetch) {
  return request('apply', { method: 'POST', signal: AbortSignal.timeout(15000) }, fetcher)
}

export function rollbackUpdate(fetcher = fetch) {
  return request('rollback', { method: 'POST', signal: AbortSignal.timeout(15000) }, fetcher)
}

export function saveUpdateSettings(settings, fetcher = fetch) {
  return request('settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
    signal: AbortSignal.timeout(10000)
  }, fetcher)
}
