import { readFile } from 'node:fs/promises'
import { constants, publicEncrypt } from 'node:crypto'

function parseSettings(content) {
  try {
    const { tmdb, pt, username, password } = JSON.parse(content)
    if ([tmdb, pt, username, password].every(value => typeof value === 'string' && value.trim())) {
      return { tmdb, pt, username, password }
    }
  } catch {
    throw new Error('Invalid credentials.json format')
  }
  throw new Error('credentials.json requires non-empty tmdb, pt, username and password strings')
}

export async function importSettings(page, source) {
  const settings = parseSettings(await readFile(source, 'utf8'))
  const path = '/app/mantoupt/api/setup'
  const headers = { 'X-Mantou-Request': '1' }
  const key = await page.fetch(path, { headers })
  if (key.status !== 200 || !key.body.startsWith('-----BEGIN RSA PUBLIC KEY-----')) {
    throw new Error('Service setup unavailable (' + key.status + ')')
  }
  const encrypted = publicEncrypt({
    key: key.body, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256'
  }, Buffer.from(JSON.stringify(settings)))
  return page.evaluate(async ({ path, headers, payload }) => {
    const reply = await fetch(path, { method: 'POST', headers, body: new Uint8Array(payload) })
    return reply.status
  }, { path, headers, payload: Array.from(encrypted) })
}
