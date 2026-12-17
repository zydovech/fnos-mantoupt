import assert from 'node:assert/strict'
import test from 'node:test'
import PTAPI from '../utils/pt-api.js'
import { TMDBAPI } from '../utils/api.js'

test('a PT download sends only the resource ID and mapped category to the NAS', async () => {
  const calls = []
  const api = new PTAPI(async options => {
    calls.push(options)
    return { statusCode: 204, data: '' }
  })
  const result = await api.downloadTorrent({ id: '44882', category: '影剧/综艺/HD' })
  assert.equal(result.success, true)
  assert.equal(calls.length, 1)
  const [add] = calls
  assert.equal(add.method, 'POST')
  assert.equal(add.url, './api/qb/api/v2/torrents/add')
  assert.deepEqual(Object.fromEntries(new URLSearchParams(add.data)), {ptId: '44882', category: '电视剧'})
})

test('an invalid PT resource ID cannot submit a task', async () => {
  const api = new PTAPI(async () => assert.fail('invalid ID was submitted'))
  const result = await api.downloadTorrent({ id: 'abc', category: '电影' })
  assert.equal(result.success, false)
})

test('a refused qBittorrent submission is reported to the caller as a failure', async () => {
  const api = new PTAPI(async ({ url }) => url.startsWith('./api/pt/')
    ? { statusCode: 200, data: { code: '0', data: 'https://tracker.example/download' } }
    : { statusCode: 403, data: { error: 'Session expired' } })
  const result = await api.downloadTorrent({ id: 21, category: '电影/HD' })
  assert.equal(result.success, false)
  assert.equal(result.message, 'Session expired')
})

test('TMDB search and detail links reach only the same-origin gateway without client-side API keys', async t => {
  const requests = []
  globalThis.uni = { request: async options => {
    requests.push(options)
    return { statusCode: 200, data: { results: [] } }
  } }
  t.after(() => { delete globalThis.uni })
  const query = 'A & B 100%'
  await TMDBAPI.searchMulti(query, 3)
  await TMDBAPI.getMovieReleaseDates(21)
  const origin = 'https://nas.example/app/mantoupt/'
  const [search, release] = requests.map(({ url }) => new URL(url, origin))
  assert.equal(search.origin + search.pathname, origin + 'api/tmdb/search/multi')
  assert.equal(search.searchParams.get('query'), query)
  assert.equal(search.searchParams.get('page'), '3')
  assert.equal(search.searchParams.has('api_key'), false)
  assert.equal(release.href, origin + 'api/tmdb/movie/21/release_dates')
})

test('PT filters and category mapping survive a search followed by opening the result', async t => {
  globalThis.uni = { getStorageSync: () => ({ 42: '电影/HD' }) }
  t.after(() => { delete globalThis.uni })
  const calls = []
  const item = { id: '214', name: 'Sample', category: 42 }
  const api = new PTAPI(async request => {
    calls.push(request)
    const data = calls.length === 1 ? { data: [item], pageNumber: 2, totalPages: 3 } : item
    return { statusCode: 200, data: { code: '0', data } }
  })

  const results = await api.searchTorrents('Sample', 'movie', 2, 'SIZE', 'ASC')
  const detail = await api.getTorrentDetail(results.items[0].id)
  const [search, info] = calls

  assert.equal(search.url, './api/pt/api/torrent/search')
  assert.equal(search.data.keyword, 'Sample')
  assert.equal(search.data.pageNumber, results.pageNumber)
  assert.equal(search.data.sortField, 'SIZE')
  assert.equal(search.data.sortDirection, 'ASC')
  assert.equal(info.url, './api/pt/api/torrent/detail?id=' + item.id)
  assert.equal(detail.category, '电影/HD')
  assert.equal(results.items[0].category, detail.category)
})
