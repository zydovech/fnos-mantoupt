import assert from 'node:assert/strict'
import test from 'node:test'
import { createDownloadFlow } from '../utils/download-flow.js'

const item = {
  name: 'Harbour.S02E03.1080p.WEB-DL.mkv',
  formattedSize: '4.2 GiB',
  release: { title: 'Harbour', year: '2024', episode: 'S02E03-E04', quality: '1080p', source: 'WEB-DL' }
}
const movie = { translatedName: '港湾', year: '2025', coverUrl: 'https://images.test/harbour' }

test('choosing a release shows its details without submitting and cancellation invalidates a late confirmation', async t => {
  const flow = createDownloadFlow()
  const send = t.mock.fn(async () => ({ success: true }))
  flow.open(item, 'Series', movie, send)
  flow.open({ name: 'Other.720p.mkv' }, 'Movies', null, send)
  const selected = flow.selection.value
  assert.equal(selected.title, movie.translatedName)
  assert.equal(selected.poster, movie.coverUrl)
  assert.equal(selected.year, movie.year)
  assert.equal(selected.name, item.name)
  assert.equal(selected.category, 'Series')
  assert.equal(selected.size, item.formattedSize)
  assert.deepEqual(selected.release, item.release)
  assert.equal(send.mock.callCount(), 0)

  flow.cancel()
  await flow.confirm()
  assert.equal(send.mock.callCount(), 0)
  assert.equal(flow.selection.value, null)
  assert.equal(flow.added.value, null)
})

test('repeated taps and changing rows cannot replace or submit a pending download twice', async t => {
  const flow = createDownloadFlow()
  const reply = Promise.withResolvers()
  const send = t.mock.fn(() => reply.promise)
  const other = t.mock.fn(async () => ({ success: true }))
  flow.open(item, 'Series', movie, send)
  const first = flow.confirm()
  const duplicate = flow.confirm()
  flow.cancel()
  flow.open({ name: 'Other.720p.mkv' }, 'Movies', null, other)
  assert.equal(flow.pending.value, true)
  assert.equal(flow.selection.value?.name, item.name)
  assert.equal(flow.added.value, null)

  reply.resolve({ success: true })
  await Promise.all([first, duplicate])
  assert.equal(send.mock.callCount(), 1)
  assert.equal(other.mock.callCount(), 0)
  assert.equal(flow.pending.value, false)
  assert.equal(flow.selection.value, null)
  assert.deepEqual(flow.added.value, {
    title: movie.translatedName,
    episode: item.release.episode,
    quality: item.release.quality,
    size: item.formattedSize
  })
})

test('a refused download stays selected and only an explicit retry clears the error and adds it', async t => {
  const flow = createDownloadFlow()
  const failure = { success: false, message: 'No space left' }
  const send = t.mock.fn(async () => ({ success: true }))
  send.mock.mockImplementationOnce(async () => failure)
  flow.open(item, 'Series', { translatedName: '未知', year: '未知' }, send)
  await flow.confirm()
  assert.equal(send.mock.callCount(), 1)
  assert.equal(flow.error.value, failure.message)
  assert.equal(flow.pending.value, false)
  assert.equal(flow.added.value, null)
  assert.equal(flow.selection.value.title, item.release.title)
  assert.equal(flow.selection.value.year, item.release.year)

  await flow.confirm()
  assert.equal(send.mock.callCount(), 2)
  assert.equal(flow.error.value, '')
  assert.equal(flow.added.value.title, item.release.title)
})

test('a lost response leaves the RSS article available for review without reporting a successful download', async () => {
  const flow = createDownloadFlow()
  const article = { name: 'Coast.2025.S03E02.2160p.WEB-DL.mkv', formattedSize: '6 GiB' }
  flow.open(article, '', null, async () => { throw new Error('Offline') })
  await flow.confirm()
  assert.equal(flow.pending.value, false)
  assert.ok(flow.error.value.trim())
  assert.equal(flow.added.value, null)
  assert.equal(flow.selection.value.title, 'Coast')
  assert.equal(flow.selection.value.release.episode, 'S03E02')
  assert.equal(flow.selection.value.release.quality, '4K')

  flow.cancel()
  flow.open(item, 'Series', null, async () => ({ success: true }))
  assert.equal(flow.error.value, '')
  await flow.confirm()
  assert.equal(flow.added.value.title, item.release.title)
})

test('viewing a successful download selects the newest task before the downloads tab opens, only once', async t => {
  const flow = createDownloadFlow()
  const storage = new Map()
  const visits = []
  globalThis.uni = {
    setStorageSync(key, value) { storage.set(key, value) },
    switchTab({ url }) { visits.push({ url, newest: storage.get('showNewestDownload') }) }
  }

  t.after(() => { delete globalThis.uni })
  flow.open(item, 'Series', null, async () => ({ success: true }))
  flow.viewDownloads()
  assert.equal(visits.length, 0)
  assert.equal(storage.has('showNewestDownload'), false)
  await flow.confirm()
  flow.viewDownloads()
  flow.viewDownloads()
  assert.deepEqual(visits, [{ url: '/pages/download/download', newest: true }])
  assert.equal(flow.added.value, null)
})
