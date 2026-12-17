import test from 'node:test'
import assert from 'node:assert/strict'
import { QBAPI } from '../utils/qb-api.js'
import { torrentStatus } from '../utils/torrent-display.js'

const hash = 'af'.repeat(20)
const magnet = 'magnet:?xt=urn:btih:' + hash + '&dn=File%20name&tr=https%3A%2F%2Fexample.test%2Fa%2Bb'
const form = request => Object.fromEntries(new URLSearchParams(request.data))
const ok = { statusCode: 200, data: '' }

function capture(...responses) {
  const requests = []
  const api = new QBAPI(async request => {
    requests.push(request)
    return responses[requests.length - 1]
  })
  return { api, requests }
}

test('direct magnet and PT link keep tracker parameters intact in the POST body', async () => {
  const { api, requests } = capture(
    { statusCode: 200, data: 'Ok.' },
    { statusCode: 202, data: { pending_count: 1, failure_count: 0 } }
  )
  const link = 'https://example.test/get?token=abc+123&name=a%20b'
  assert.equal((await api.addTorrent(magnet)).success, true)
  assert.equal((await api.addTorrent(link, { category: '剧集 & TV', rootFolder: true })).success, true)
  for (const request of requests) {
    assert.equal(request.method, 'POST')
    assert.equal(request.url, './api/qb/api/v2/torrents/add')
    assert.equal(request.header['Content-Type'], 'application/x-www-form-urlencoded')
  }
  assert.deepEqual(form(requests[0]), { urls: magnet, autoTMM: 'true', stopped: 'false' })
  assert.deepEqual(form(requests[1]), {
    urls: link, category: '剧集 & TV', contentLayout: 'Subfolder', autoTMM: 'true', stopped: 'false'
  })
})

test('malformed, local and multi-link input cannot create a task', async () => {
  const { api, requests } = capture()
  for (const value of ['file:///a.torrent', 'magnet:?xt=urn:btih:bad', magnet + '\n' + magnet]) {
    assert.equal((await api.addTorrent(value)).success, false)
  }
  assert.equal(requests.length, 0)
})

test('failed submissions, authentication pages and unavailable servers never look like successful adds', async () => {
  const { api } = capture(
    { statusCode: 200, data: 'Fails.' },
    { statusCode: 200, data: { failure_count: 1, success_count: 0, pending_count: 0 } },
    { statusCode: 200, data: '<html>Sign in</html>' },
    { statusCode: 409, data: '' },
    { statusCode: 502, data: { error: 'Server unavailable' } }
  )
  for (let i = 0; i < 4; i++) assert.equal((await api.addTorrent(magnet)).success, false)
  assert.deepEqual(await api.addTorrent(magnet), { success: false, message: 'Server unavailable' })
})

test('only the selected task changes and removal keeps the files', async () => {
  const { api, requests } = capture(ok, ok, ok)
  for (const action of ['stop', 'start', 'delete']) {
    assert.equal((await api.updateTorrent(action, 'all')).success, false)
    assert.equal((await api.updateTorrent(action, hash)).success, true)
  }
  assert.deepEqual(requests.map(request => [request.method, request.url.split('/').pop(), form(request)]), [
    ['POST', 'stop', { hashes: hash }],
    ['POST', 'start', { hashes: hash }],
    ['POST', 'delete', { hashes: hash, deleteFiles: 'false' }]
  ])
  assert.equal(torrentStatus('pausedUP'), torrentStatus('stoppedUP'))
  assert.equal(torrentStatus('pausedDL'), torrentStatus('stoppedDL'))
})

test('category filters and task details pass independent filters and page bounds', async () => {
  const { api, requests } = capture({ statusCode: 200, data: [{ hash }] }, { statusCode: 200, data: [] })
  const category = 'TV + Documentary'
  const result = await api.getTorrents({ category, offset: 3, limit: 1, reverse: false })
  assert.equal(result.pagination.hasMore, true)
  const search = index => new URL(requests[index].url, 'https://example.test').searchParams
  assert.equal(search(0).get('category'), category)
  assert.equal(search(0).get('offset'), '3')
  assert.equal(search(0).get('reverse'), 'false')
  const detail = await api.getTorrents({ hashes: hash })
  assert.equal(detail.pagination.hasMore, false)
  assert.equal(search(1).get('hashes'), hash)
  assert.equal(search(1).has('category'), false)
})

test('nested RSS feeds keep distinct paths, feed URLs and article enclosures', async () => {
  const url = 'https://example.test/feed?a=1&b=2'
  const articles = [{ title: 'Release', torrentURL: magnet }]
  const { api } = capture(
    { statusCode: 200, data: { Library: { Feed: url } } },
    { statusCode: 200, data: { Library: { Feed: { url, articles } } } }
  )
  const path = 'Library\\Feed'
  const feeds = await api.getRSSFeeds()
  assert.equal(feeds.data[path].url, url)
  const items = await api.getRSSItems()
  assert.deepEqual(items.data, [{ name: path, path, url, articles }])
})

test('a failed feed replacement restores its original path without deleting the feed', async () => {
  const { api, requests } = capture(ok, { statusCode: 409, data: '' }, ok)
  const old = { path: 'Feed', url: 'https://example.test/old' }
  const result = await api.editRSSFeed(old, 'https://example.test/new', 'Feed')
  assert.equal(result.success, false)
  assert.deepEqual(requests.map(r => r.url.split('/').pop()), ['moveItem', 'addFeed', 'moveItem'])
  assert.equal(form(requests[0]).itemPath, old.path)
  assert.equal(form(requests[0]).destPath, form(requests[2]).itemPath)
  assert.equal(form(requests[2]).destPath, old.path)
})

test('editing a rule updates both category formats without losing its queue and schedule settings', async () => {
  const stored = {
    ignoreDays: 2,
    torrentParams: { category: 'Audio', tags: ['Podcast'], save_path: '/audio', stopped: true }
  }
  const { api, requests } = capture({ statusCode: 200, data: { News: stored } }, ok)
  const { data } = await api.getAutoDownloadingRules()
  assert.equal(data.News.assignedCategory, 'Audio')
  assert.equal(data.News.tags, 'Podcast')
  const edited = { ...data.News, assignedCategory: 'Series', tags: 'News, HD', savePath: '/shows' }
  await api.setAutoDownloadingRule('News', edited)
  const sent = JSON.parse(form(requests[1]).ruleDef)
  assert.equal(sent.torrentParams.category, sent.assignedCategory)
  assert.equal(sent.torrentParams.save_path, edited.savePath)
  assert.deepEqual(sent.torrentParams.tags, ['News', 'HD'])
  assert.equal(sent.torrentParams.stopped, stored.torrentParams.stopped)
  assert.equal(sent.ignoreDays, stored.ignoreDays)
})
