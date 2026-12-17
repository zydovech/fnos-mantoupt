import { readFile } from 'node:fs/promises'
import { constants, publicEncrypt } from 'node:crypto'

export async function importSettings(page, source) {
  const path = '/app/mantoupt/api/setup'
  const headers = { 'X-Mantou-Request': '1' }
  const key = await page.fetch(path, { headers })
  if (key.status !== 200 || !key.body.startsWith('-----BEGIN RSA PUBLIC KEY-----')) {
    throw new Error('Service setup unavailable (' + key.status + ')')
  }
  const content = await readFile(source, 'utf8')
  const values = [...content.matchAll(/^\s*(apiKey|password|username):\s*['"]([^'"]+)['"]/gm)]
  if (values.map(m => m[1]).join(',') !== 'apiKey,apiKey,username,password') {
    throw new Error('Unexpected source configuration format')
  }
  const [tmdb, pt, username, password] = values.map(m => m[2])
  const encrypted = publicEncrypt({
    key: key.body, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256'
  }, Buffer.from(JSON.stringify({ tmdb, pt, username, password })))
  return page.evaluate(async ({ path, headers, payload }) => {
    const reply = await fetch(path, { method: 'POST', headers, body: new Uint8Array(payload) })
    return reply.status
  }, { path, headers, payload: Array.from(encrypted) })
}
