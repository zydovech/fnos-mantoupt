import assert from 'node:assert/strict'
import test from 'node:test'
import { describeRelease } from '../utils/release.js'

test('uses the first Chinese alias and keeps the detailed movie release metadata', () => {
  const result = describeRelease({
    name: 'Bad Day 2026 2160p NF WEB-DL DV H.265 DDP 5.1 Atmos-FLUX',
    smallDescr: '超级倒霉日 / 鸟日子的小心愿 | 导演：...',
    source: 'Web-DL',
    standard: '4K',
    team: '123',
    audioCodec: 'E-AC3(DDP)'
  })
  assert.deepEqual(result, {
    title: '超级倒霉日', original: 'Bad Day', year: '2026', episode: '', quality: '4K',
    source: 'NF WEB-DL', codec: 'H.265', hdr: '杜比视界', audio: 'DDP 5.1 Atmos',
    team: 'FLUX', subtitles: ''
  })
})

test('uses the episode in the release name and the broadcast year from the description', () => {
  const result = describeRelease({
    name: 'True Love in Disguise S01E04 2160p YOUKU WEB-DL AAC2.0 HFR H.265-MWeb',
    smallDescr: '隐瞒之事 | 2026 | 第1季第4集 | 2160p SDR 60FPS | 中国大陆 | 剧情 爱情'
  })
  assert.equal(result.title, '隐瞒之事')
  assert.equal(result.original, 'True Love in Disguise')
  assert.equal(result.year, '2026')
  assert.equal(result.episode, 'S01E04')
  assert.equal(result.source, 'YOUKU WEB-DL')
  assert.equal(result.audio, 'AAC 2.0')
  assert.equal(result.hdr, 'SDR')
})

test('distinguishes a season, a complete season and an explicit episode range', () => {
  const name = 'Quiztopia S01 1080p NF WEB-DL DDP5.1 H.264-MWeb'
  const smallDescr = '国民Quiz/国民クイズ | 2026 | 第1季全8集 | 1080p SDR | 日本'
  const full = describeRelease({ name, smallDescr })
  assert.equal(full.title, '国民Quiz')
  assert.equal(full.episode, 'S01E01-E08')
  assert.equal(full.audio, 'DDP 5.1')
  assert.equal(describeRelease({ name }).episode, 'S01')
  assert.equal(describeRelease({ name: name.replace('S01', 'S01E03-E05'), smallDescr }).episode, 'S01E03-E05')
})

test('a year as the actual movie title survives dotted filename parsing', () => {
  const movie = describeRelease({ name: '1917.2019.1080p.BluRay.x264.DTS-HD.MA.5.1-CMCTV.mkv' })
  assert.equal(movie.title, '1917')
  assert.equal(movie.original, '')
  assert.equal(movie.year, '2019')
  assert.equal(movie.codec, 'H.264')
  assert.equal(movie.audio, 'DTS-HD MA 5.1')
  assert.equal(movie.team, 'CMCTV')
})

test('descriptions and tags are not mistaken for titles or proof of subtitles', () => {
  const name = 'Example Movie 2025 1080p WEB-DL'
  for (const smallDescr of ['国语配音 | 无中字', '导演：某某', '剧情 爱情', '禁止转载', '一名年轻人在离开家乡多年后回到了故乡。']) {
    const result = describeRelease({ name, smallDescr, labelsNew: [{ text: '中配' }] })
    assert.equal(result.title, 'Example Movie')
    assert.equal(result.subtitles, '')
    assert.equal(result.team, '')
  }
})

test('reads structured PT fields when the name does not contain encoding information', () => {
  const result = describeRelease({
    name: '星河', smallDescr: '星河 | 2024', category: '电影/HD', standard: '1080i',
    videoCodec: 'H.265(x265/HEVC)', audioCodec: 'E-AC3(DDP)', source: 'Web-DL',
    labelsNew: [{ text: '中字' }, { text: 'HDR10' }], team: 'CMCTV'
  })
  assert.deepEqual(result, {
    title: '星河', original: '', year: '2024', episode: '', quality: '1080i',
    source: 'WEB-DL', codec: 'H.265', hdr: 'HDR10', audio: 'DDP', team: 'CMCTV', subtitles: '中字'
  })
})

test('music, software and ambiguous names keep their original punctuation and identifiers', () => {
  for (const item of [
    { name: 'Band - 2026 4K Live [FLAC]', category: 'Music(无损)' },
    { name: 'Studio.S01.2026.1080p', category: '软件' },
    { name: 'My_archive.2024', category: '未知', team: 7 }
  ]) {
    const { title, ...metadata } = describeRelease({ ...item, smallDescr: '音乐现场 | 2025' })
    assert.equal(title, item.name)
    assert.ok(Object.values(metadata).every(value => value === ''))
  }
  assert.ok(describeRelease({}).title.trim())
})

test('an explicit Chinese subtitle flag is sufficient without a text label', () => {
  const item = { name: 'A Film', hasChineseSubtitle: true }
  assert.equal(describeRelease(item).subtitles, '中字')
  assert.equal(describeRelease({ ...item, hasChineseSubtitle: false }).subtitles, '')
})

test('disc promotion labels and season numbers are removed from both titles', () => {
  const item = describeRelease({
    name: 'The Sopranos Season 6 UHD BluRay 2160p HEVC Atmos TrueHD7.1-MTeam',
    smallDescr: '【原盘首发】黑道家族  第六季 / 黑道家族 大结局'
  })
  assert.equal(item.title, '黑道家族')
  assert.equal(item.original, 'The Sopranos')
  assert.equal(item.episode, 'S06')
  assert.equal(item.source, 'UHD BluRay')
  assert.equal(item.audio, 'TrueHD 7.1 Atmos')
})

test('remastering resolution does not replace the encoded video resolution', () => {
  const item = describeRelease({ name: 'Example 1975 4K Remaster BluRay 1080p DD5.1 x264' })
  assert.equal(item.quality, '1080p')
  assert.equal(item.year, '1975')
})

test('a bracketed episode and a spaced season marker do not obscure the Chinese title', () => {
  const episode = describeRelease({
    name: 'Signal 2026 S02E05 1080p AMZN WEB-DL DDP 2.0 H.264-NatDrake',
    smallDescr: '信号 [第二季 第05集] / 解码追凶(港) / 暗号'
  })
  assert.equal(episode.title, '信号')
  assert.equal(episode.episode, 'S02E05')
  assert.equal(episode.team, 'NatDrake')
  const season = describeRelease({
    name: '[信号].Signal.2016.S01.Complete.1080p.NF.WEB-DL.H264.AAC-UBWEB',
    smallDescr: '信号 第 1 季 / 시그널 / Signal 全 16 集 (2016)'
  })
  assert.equal(season.title, episode.title)
  assert.equal(season.original, 'Signal')
  assert.equal(season.episode, 'S01E01-E16')
})

test('genre and source prefixes are skipped without treating arbitrary later fields as titles', () => {
  const tv = { name: 'Heart Signal S05E15 2026 1080p WEB-DL AAC 2.0 H.264-JKCT' }
  assert.equal(describeRelease({ ...tv, smallDescr: '韩综 | 心脏信号5 /하트시그널 시즌5 | 第15集' }).title, '心脏信号5')
  assert.equal(describeRelease({ ...tv, smallDescr: '剧情 | 导演 | 电影名称' }).title, 'Heart Signal')
  const film = { name: 'Signal 2016 Amazon WEB-DL 1080p H.264 DDP-HDCTV' }
  for (const smallDescr of ['韩剧：信号 시그널', 'Netflix源 信号 全16集', '信号 (全16集)', '[韩剧]【信号/Signal】']) {
    const result = describeRelease({ ...film, smallDescr })
    assert.equal(result.title, '信号')
    assert.equal(result.year, '2016')
    assert.equal(result.original, 'Signal')
  }
})

test('standalone episode ranges and HD-prefixed resolutions do not leak into the original name', () => {
  const pack = describeRelease({ name: 'Signal 2016 EP01-16 1080P WEB-DL x264 AAC-HQC' })
  assert.equal(pack.episode, 'E01-E16')
  assert.equal(pack.title, 'Signal')
  assert.equal(pack.year, '2016')
  const hd = describeRelease({ name: 'Signal 2016 HD720P X264 AAC-DYTT', smallDescr: '韩剧：TVN 信号시그널 （全16集） 韩语 简体字幕' })
  assert.equal(hd.title, '信号')
  assert.equal(hd.original, pack.title)
  assert.equal(hd.year, pack.year)
  assert.equal(hd.quality, '720p')
  assert.equal(hd.episode, pack.episode)
})

test('a release group following a fullwidth pound sign remains identifiable', () => {
  const result = describeRelease({ name:'Example.S01.1080p.BluRay.x265.AC3￡Team@Studio' })
  assert.equal(result.team, 'Team@Studio')
})
