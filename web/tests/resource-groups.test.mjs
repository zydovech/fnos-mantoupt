import test from 'node:test'
import assert from 'node:assert/strict'
import { groupResources, groupLabel } from '../utils/resource-groups.js'

const file = (id, url, options = {}) => ({ id, category: '电影/HD', name: 'Sample', doubanLink: url, ...options })

test('a film keeps every edition in the requested order, including links with tracking parameters', () => {
  const a = file('2', 'https://movie.douban.com/subject/1234567/')
  const b = file('3', 'https://movie.douban.com/subject/1234568/')
  const c = file('1', 'https://movie.douban.com/subject/1234567/?source=test')
  assert.deepEqual(groupResources([a, b, c]).map(group => group.items), [[a, c], [b]])
})

test('the same name, a malformed link or a non-video category never groups unrelated releases', () => {
  const broken = 'https://unrelated.test/subject/1234567/'
  const items = [file(1), file(2), file(3, broken), file(4, broken), file(5, '1234567', {category:'音乐'}), file(6,'1234567')]
  assert.deepEqual(groupResources(items).map(group => group.items), items.map(item => [item]))
})

test('a known IMDb ID can group episodes without mixing different providers or losing downloads', () => {
  const a = file(1, '', {imdbLink:'https://www.imdb.com/title/tt1234567/', release:{episode:'S01E01', quality:'4K'}})
  const b = file(2, '', {imdbLink:'tt1234567', release:{episode:'S01E02', quality:'1080p'}})
  const c = file(3, '1234567')
  const groups = groupResources([a,b,c])
  assert.deepEqual(groups.map(group => group.items), [[a,b],[c]])
  assert.match(groupLabel(groups[0].items), /4K.*1080p/)
})

test('season packs and overlapping ranges are not counted as separate episodes', () => {
  const episode = code => ({ release:{ episode:code, quality:'4K' } })
  assert.equal(groupLabel([episode('S01E01-E08'), episode('S01E03')]), '4K')
  assert.equal(groupLabel([episode('S01'), episode('S02')]), '4K')
  assert.equal(groupLabel([episode('S01E02'), episode('S01E01'), episode('S01E02')]), '2 集 · 4K')
})
