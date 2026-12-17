const cacheLifetime = 5 * 60 * 1000
const cacheLimit = 100

function withoutPlaceholder(info) {
  if (!info?.coverUrl) return info
  const uri = new URL(info.coverUrl, 'https://localhost').searchParams.get('uri') || info.coverUrl
  return /\/pics\/subject\/(?:movie|tv)_large\.jpg(?:[?#]|$)/i.test(uri) ? { ...info, coverUrl: '' } : info
}

export function createPosterLoader(api) {
  const cached = new Map()
  const pending = new Map()
  const waiting = []
  let available = 3

  async function fetchInfo(url, method, signals) {
    if (available) available--
    else await new Promise(resolve => waiting.push(resolve))
    try {
      if (signals.every(signal => signal?.aborted)) return null
      const info = withoutPlaceholder(await api[method](url))
      if (info?.coverUrl) {
        cached.set(url, { info, expires: Date.now() + cacheLifetime })
        if (cached.size > cacheLimit) cached.delete(cached.keys().next().value)
      }
      return info ?? null
    } catch {
      return null
    } finally {
      const next = waiting.shift()
      if (next) next()
      else available++
    }
  }

  function lookup(url, method, signal) {
    if (!url || signal?.aborted) return null
    const entry = cached.get(url)
    if (entry?.expires > Date.now()) return entry.info
    if (entry) cached.delete(url)

    const shared = pending.get(url)
    if (shared) {
      shared.signals.push(signal)
      return shared.promise
    }

    const signals = [signal]
    const promise = fetchInfo(url, method, signals).finally(() => pending.delete(url))
    pending.set(url, { signals, promise })
    return promise
  }

  return async function load(item, signal) {
    const douban = await lookup(item.doubanLink, 'getDoubanInfo', signal)
    if (signal?.aborted) return null
    if (douban?.coverUrl || !item.imdbLink) return douban
    const imdb = await lookup(item.imdbLink, 'getImdbInfo', signal)
    if (signal?.aborted) return null
    if (!douban) return imdb
    return imdb?.coverUrl ? { ...douban, coverUrl: imdb.coverUrl } : douban
  }
}
