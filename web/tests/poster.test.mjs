import assert from 'node:assert/strict'
import test from 'node:test'
import { createPosterLoader } from '../utils/poster.js'

const film = { doubanLink: 'https://douban.test/1', imdbLink: 'https://imdb.test/1' }
const info = { coverUrl: 'https://images.test/1', translatedName: 'Sample', year: '2025' }

test('multiple releases share a single lookup and reuse its original metadata until expiry', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 123456789 })
  const api = { getDoubanInfo: t.mock.fn(async () => info), getImdbInfo: t.mock.fn() }
  const load = createPosterLoader(api)
  const results = await Promise.all([load(film), load({ doubanLink: film.doubanLink })])
  for (const result of results) assert.equal(result, info)
  assert.equal(await load(film), info)
  assert.equal(api.getDoubanInfo.mock.callCount(), 1)
  t.mock.timers.tick(5 * 60 * 1000)
  assert.equal(await load(film), info)
  assert.equal(api.getDoubanInfo.mock.callCount(), 2)
  assert.equal(api.getImdbInfo.mock.callCount(), 0)
})

test('a missing cover falls back to IMDb and does not replace useful metadata with an error', async t => {
  const metadata = { filmName: 'Sample', coverUrl: '' }
  const api = {
    getDoubanInfo: t.mock.fn(async () => metadata),
    getImdbInfo: t.mock.fn(async () => info)
  }
  api.getImdbInfo.mock.mockImplementationOnce(async () => { throw new Error('Unavailable') })
  const load = createPosterLoader(api)
  assert.equal(await load(film), metadata)
  assert.deepEqual(await load(film), { ...metadata, coverUrl:info.coverUrl })
  assert.equal(await load({ imdbLink: film.imdbLink }), info)
  assert.equal(api.getDoubanInfo.mock.callCount(), 2)
  assert.deepEqual(api.getImdbInfo.mock.calls.map(call => call.arguments), [[film.imdbLink], [film.imdbLink]])
})

test('missing links make no requests and failed requests are retried on the next visit', async t => {
  const getDoubanInfo = t.mock.fn(async () => info)
  getDoubanInfo.mock.mockImplementationOnce(() => { throw new Error('Offline') })
  const load = createPosterLoader({ getDoubanInfo })
  assert.equal(await load({}), null)
  const release = { doubanLink: film.doubanLink }
  assert.equal(await load(release), null)
  assert.equal(await load(release), info)
  assert.equal(getDoubanInfo.mock.callCount(), 2)
})

test('queued offscreen work is skipped while a shared visible release still gets its poster', async () => {
  const requests = []
  const gate = Promise.withResolvers()
  const load = createPosterLoader({
    async getDoubanInfo(url) {
      requests.push(url)
      await gate.promise
      return info
    }
  })
  const controller = new AbortController()
  const active = ['a', 'b', 'c'].map(doubanLink => load({ doubanLink }))
  const skipped = load({ doubanLink: 'd' }, controller.signal)
  const hidden = load({ doubanLink: 'e' }, controller.signal)
  const visible = load({ doubanLink: 'e' })
  controller.abort()
  assert.deepEqual(requests, ['a', 'b', 'c'])
  gate.resolve()
  await Promise.all(active)
  assert.equal(await skipped, null)
  assert.equal(await hidden, null)
  assert.equal(await visible, info)
  assert.deepEqual(requests, ['a', 'b', 'c', 'e'])
})

test('scrolling past the cache limit evicts an older poster without dropping the newest', async t => {
  const getDoubanInfo = t.mock.fn(async () => info)
  const load = createPosterLoader({ getDoubanInfo })
  for (let i = 0; i <= 100; i++) await load({ doubanLink: String(i) })
  await load({ doubanLink: '100' })
  await load({ doubanLink: '0' })
  assert.equal(getDoubanInfo.mock.callCount(), 102)
  assert.deepEqual(getDoubanInfo.mock.calls.at(-1).arguments, ['0'])
})

test('a placeholder in a redirect keeps localised metadata and uses the alternate poster', async () => {
  const placeholder = 'https://images.test/pics/subject/tv_large.jpg'
  const load = createPosterLoader({
    getDoubanInfo: async () => ({ translatedName:'译名', coverUrl:'https://api.test/redirect?uri=' + encodeURIComponent(placeholder) }),
    getImdbInfo: async () => info
  })
  assert.deepEqual(await load(film), { translatedName:'译名', coverUrl:info.coverUrl })
  assert.equal((await load({ doubanLink:film.doubanLink })).coverUrl, '')
})
