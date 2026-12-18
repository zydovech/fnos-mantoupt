import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, privateDecrypt } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { importSettings } from './import.mjs'

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const key = publicKey.export({ type: 'pkcs1', format: 'pem' })
const settings = { password: 'test "pass" \\ quoted', pt: 'test-pt', tmdb: 'test-tmdb', username: 'test-user' }

async function fixture(t, content) {
  const dir = await mkdtemp(join(tmpdir(), 'mantoupt-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = join(dir, 'credentials.json')
  await writeFile(file, content, { mode: 0o600 })
  return file
}

test('setup encrypts only the four named fields and preserves password characters', async t => {
  const file = await fixture(t, JSON.stringify({ ...settings, unrelated: 'omit' }))
  const page = {
    fetch: async () => ({ status: 200, body: key }),
    evaluate: async (_, { payload }) => {
      const plaintext = privateDecrypt({ key: privateKey, oaepHash: 'sha256' }, Buffer.from(payload))
      assert.deepEqual(JSON.parse(plaintext), settings)
      return 204
    }
  }
  assert.equal(await importSettings(page, file), 204)
})

test('empty settings and malformed JSON never reach the device or leak input in errors', async t => {
  for (const content of [JSON.stringify({ ...settings, pt: '  ' }), '{"password":"private-test-value"']) {
    const file = await fixture(t, content)
    await assert.rejects(importSettings({}, file), error =>
      error.message.includes('credentials.json') && !error.message.includes('private-test-value'))
  }
})
