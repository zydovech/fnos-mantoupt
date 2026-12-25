import test from 'node:test'
import assert from 'node:assert/strict'
import {
  isNewerVersion,
  hasAvailableUpdate,
  getUpdateStatus,
  saveUpdateSettings
} from '../utils/update-api.js'

test('semver comparison identifies newer stable versions and ignores downgrades or prereleases', () => {
  assert.equal(isNewerVersion('1.6.1', '1.6.0'), true)
  assert.equal(isNewerVersion('v1.10.0', '1.9.9'), true)
  assert.equal(isNewerVersion('1.6.0', '1.6.0'), false)
  assert.equal(isNewerVersion('1.5.9', '1.6.0'), false)
  assert.equal(isNewerVersion('1.7.0-rc.1', '1.6.0'), false)
  assert.equal(hasAvailableUpdate({ currentVersion: '1.6.0', latest: { version: '1.6.2' } }), true)
  assert.equal(hasAvailableUpdate({ currentVersion: '1.6.0', latest: { version: '1.6.0' } }), false)
})

test('update client sends Mantou header and surfaces server error messages', async () => {
  let seen
  const fakeFetch = async (url, init) => {
    seen = { url, init }
    return { ok: true, status: 200, text: async () => JSON.stringify({ currentVersion: '1.6.0', state: 'idle' }) }
  }
  const status = await getUpdateStatus(fakeFetch)
  assert.equal(status.currentVersion, '1.6.0')
  assert.equal(seen.url, './api/update/status')
  assert.equal(seen.init.headers['X-Mantou-Request'], '1')

  let savedBody = ''
  const saveFetch = async (url, init) => {
    savedBody = init.body
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({
        currentVersion: '1.6.0',
        repoUrl: 'https://github.com/my-org/fnos-mantoupt',
        settings: { repo: 'my-org/fnos-mantoupt', autoCheck: true, autoUpgrade: true, checkIntervalHours: 1, proxyUrl: '' }
      })
    }
  }
  const saved = await saveUpdateSettings({ repo: 'my-org/fnos-mantoupt', autoCheck: true, autoUpgrade: true, checkIntervalHours: 1, proxyUrl: '' }, saveFetch)
  assert.equal(saved.settings.repo, 'my-org/fnos-mantoupt')
  assert.equal(JSON.parse(savedBody).repo, 'my-org/fnos-mantoupt')

  const badFetch = async () => ({
    ok: false,
    status: 400,
    text: async () => JSON.stringify({ error: '代理地址需为有效的 HTTPS 地址' })
  })
  await assert.rejects(() => saveUpdateSettings({ proxyUrl: 'http://bad' }, badFetch), /HTTPS/)
})
