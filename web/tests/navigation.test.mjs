import test from 'node:test'
import assert from 'node:assert/strict'
import { navigationState } from '../utils/navigation.js'

const state = (page, query = {}) => navigationState({ path: '/pages/' + page + '/' + page, query })

test('opening the main link and the search tab leads to the same screen', () => {
  assert.deepEqual(navigationState({ path: '/' }), state('search'))
  assert.equal(state('search').detail, false)
})

test('opening a task or release hides the tab bar without losing its parent', () => {
  for (const [detail, parent] of [['download-detail', 'download'], ['torrent-detail', 'search'], ['movie-detail', 'ranking']]) {
    assert.equal(state(detail).detail, true)
    assert.equal(state(detail).section, parent)
    assert.equal(state(detail).tab, state(parent).tab)
  }
})

test('secondary libraries keep discovery active and can be opened without a back stack', () => {
  for (const page of ['anime', 'schedule']) {
    assert.equal(state(page).tab, state('ranking').tab)
    assert.equal(state(page).detail, false)
  }
})

test('a feed launched from a rule is a nested view, while independently opened feeds keep tab navigation', () => {
  const nested = state('rss-management', { addFromRule: '1' })
  assert.equal(nested.detail, true)
  assert.equal(nested.section, 'auto-download')
  assert.equal(nested.tab, state('rule-edit').tab)
  assert.equal(state('rss-management').detail, false)
})
