import assert from 'node:assert/strict'
import test from 'node:test'
import { mediaKind } from '../utils/media.js'

test('episodes retain their series icon even with a movie file extension', () => {
  assert.equal(mediaKind('Example.S01E03.1080p.WEB-DL.mkv'), 'series')
  assert.equal(mediaKind('Example.mkv', '电视剧'), 'series')
  assert.equal(mediaKind('Example.mkv'), 'video')
})

test('recognizes release folders while preserving explicit archive and audio types', () => {
  assert.equal(mediaKind('Example 2024 2160P'), 'video')
  assert.equal(mediaKind('Example 2024 2160P.ZIP'), 'archive')
  assert.equal(mediaKind('Example 1080p.flac'), 'audio')
  assert.equal(mediaKind('Downloads 2024'), 'folder')
})
