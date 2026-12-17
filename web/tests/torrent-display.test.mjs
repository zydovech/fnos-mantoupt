import assert from 'node:assert/strict'
import test from 'node:test'
import { releaseDate } from '../utils/torrent-display.js'

test('a tracker date without a zone keeps its local day and minute', () => {
  assert.deepEqual(releaseDate('2026-12-17 23:48:32'), { day:'2026-12-17', time:'23:48' })
  assert.deepEqual(releaseDate('2026-12-17'), { day:'2026-12-17', time:'' })
})

test('seconds, milliseconds and a zoned time agree across day boundaries', () => {
  const date = new Date(2026, 3, 5, 0, 9)
  const expected = { day:'2026-04-05', time:'00:09' }
  for (const value of [date.getTime(), String(date.getTime() / 1000), date.toISOString()]) {
    assert.deepEqual(releaseDate(value), expected)
  }
  for (const missing of [undefined, null, 0, '', 'bad date']) {
    assert.deepEqual(releaseDate(missing), { day:'', time:'' })
  }
})
