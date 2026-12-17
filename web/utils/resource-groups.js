function identity(item) {
  if (!/^(?:电影|電影|影剧|影劇|电视剧|電視劇|综艺|綜藝|动画|動畫|动漫|動漫|纪录|紀錄)/.test(item.category)) return ''
  const subject = String(item.doubanLink || '').match(/^(?:https?:\/\/(?:movie\.)?douban\.com\/subject\/)?([1-9]\d{3,12})\/?(?:[?#].*)?$/i)
  if (subject) return 'douban/' + subject[1]
  const imdb = String(item.imdbLink || '').match(/^(?:https?:\/\/(?:www\.|m\.)?imdb\.com\/title\/)?(tt\d{6,12})\/?(?:[?#].*)?$/i)
  return imdb ? 'imdb/' + imdb[1].toLowerCase() : ''
}

export function groupResources(items) {
  const groups = new Map()
  for (const item of items) {
    const mediaId = identity(item)
    const key = mediaId || 'file/' + item.id
    if (!groups.has(key)) groups.set(key, { key, mediaId, items: [] })
    groups.get(key).items.push(item)
  }
  return Array.from(groups.values())
}

export function editionLabel(item) {
  const { quality, episode, source, hdr, subtitles } = item.release
  return [quality, episode, hdr !== 'SDR' && hdr, subtitles, source].filter(Boolean).join(' · ')
}

export function groupLabel(items) {
  if (items.length === 1) return editionLabel(items[0])
  const qualities = new Set(items.map(item => item.release.quality).filter(Boolean))
  const episodes = new Set(items.map(item => item.release.episode).filter(Boolean))
  const codes = Array.from(episodes)
  const singles = codes.every(code => /^(?:S\d+)?E\d+$/.test(code))
  const episodeLabel = codes.length === 1 ? codes[0] : singles && codes.length ? codes.length + ' 集' : ''
  return [episodeLabel, ...qualities].filter(Boolean).join(' · ')
}
