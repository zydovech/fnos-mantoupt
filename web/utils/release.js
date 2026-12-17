const resolution = /\b(?:HD)?(4320p|8k|2160p|4k|1440p|1080[pi]|720[pi]|576[pi]|480[pi])\b/i
const video = /\b(?:[hx][. ]?26[45]|HEVC|AVC|AV1|VC-1|MPEG-2|Xvid|VP[89]|AVS)\b\+?/i
const source = /\b(?:(NF|Netflix|AMZN|Amazon|ATVP|DSNP|HMAX|HULU|HBO|MAX|YOUKU|IQ|IQIYI|TX|BILI|MGTV|Hami|TVING|CR)[. ]+)?(WEB[. -]?DL|WEB[. -]?Rip|(?:UHD[. ]+)?Blu[. -]?Ray(?:[. ]+Remux)?|Remux|BDRip|HDTV|DVD(?:Rip)?)\b/i
const series = /\bS(?:eason[. ]+)?(\d{1,2})(?:[. ]?E(\d{1,4})(?:[-~]E?(\d{1,4}))?)?\b/i
const episodeRange = /\bEP(\d{1,4})(?:[-~](?:EP)?(\d{1,4}))?\b/i
const sound = /\b(E[. -]?AC-?3|DDP|DD\+|DD|AC-?3|AAC|TrueHD|DTS[. -]?HD[. -]?MA|DTS|FLAC|LPCM|PCM)(?:[. ]?([12567]\.[01]))?(?![a-z0-9])/i
const videoFile = /\.(?:mkv|mp4|avi|m4v|ts|mov|webm|wmv|iso)$/i
const nonVideo = /音乐|音樂|Music|软[件体]|軟[件體]|游戏|遊戲|漫画|漫畫|电子书|電子書|有声书|有聲書|写真|寫真/i

function field(value) {
  if (typeof value !== 'string') return ''
  const text = value.trim()
  return /^(?:未知|其他|其它|other|unknown|n\/a|none|\d+)$/i.test(text) ? '' : text
}

function chineseTitle(description) {
  const first = description
    .replace(/^(?:豆瓣\s*\d+(?:\.\d+)?分|副标题\s+韩剧\s+[가-힣]+)\s*[/／]\s*/, '')
    .replace(/^(?:【原盘首发】|\[韩剧\]【?|Netflix源\s+|(?:\d{4})?韩[剧综][：:|｜\s]+(?:TVN\s+)?)/i, '')
    .split(/[|｜/／\n]/, 1)[0].trim()
  const title = first
    .replace(/[\s\[（(](?:第\s*[\d一二三四五六七八九十]+\s*季|全\s*\d+\s*集).*$/, '').trim()
    .replace(/[\s（(]*[가-힣]+(?:\s*又名[:：].*|\s*[）)])?$/, '')
    .replace(/\s+(?:19|20)\d{2}年?$/, '').replace(/^《(.+)》$/, '$1').trim()
  if (title.length > 12 && first === description && title === first) return ''
  if (!/[\u3400-\u9fff]/.test(title) || title.length > 32 || /[ぁ-ヿ【】[\]，,。；;：:…★<>]/.test(title)) return ''
  if (/导演|主演|编剧|简介|剧情|讲述|故事发生|^一[位名个]|^这是|本片|本剧|本资源|改编自|豆瓣|评分|字幕|中字|国语|配音|双语|高清|无损|首发|独家|限免|免费|转载|禁止|广告|下载|求种|推荐|欢迎|关注|支持正版|加群|首播|更新至|全\d+集|^第\d+[季集]|HDR|WEB-DL|\d{3,4}p/i.test(title)) return ''
  if (/^(?:中国大陆|中国香港|美国|日本|韩国|喜剧|动作|爱情|悬疑|科幻|恐怖|动画|纪录片|电影|电视剧|简繁|中配|中英双字|中字|简中|繁中|双字|简体|繁体|中英|中文字幕|粤语|国配|原盘)(?:\s|$)/.test(title)) return ''
  return title
}

function episodeText(name, description) {
  const code = name.match(series)
  const range = name.match(episodeRange)
  const season = description.match(/第\s*(\d+)\s*季/)
  const parts = description.match(/(?:全|第)\s*(\d+)(?:\s*[-~至]\s*(\d+))?\s*集/)
  const pad = number => number.padStart(2, '0')
  const seasonNumber = code?.[1] || season?.[1]
  const prefix = seasonNumber ? 'S' + pad(seasonNumber) : ''
  const complete = parts?.[0].startsWith('全')
  const explicit = code?.[2] ? code.slice(2) : range?.slice(1)
  const [start, end] = explicit || (complete ? ['1', parts[1]] : parts?.slice(1) || [])
  if (!start) return prefix
  return prefix + 'E' + pad(start) + (end && end !== start ? '-E' + pad(end) : '')
}

function sourceText(text) {
  const match = text.match(source)
  if (!match) return ''
  const type = match[2].replace(/[. -]/g, '').toLowerCase()
  const label = { webdl: 'WEB-DL', webrip: 'WEBRip', bluray: 'BluRay', uhdbluray: 'UHD BluRay',
    blurayremux: 'BluRay Remux', uhdblurayremux: 'UHD BluRay Remux', remux: 'Remux',
    bdrip: 'BDRip', hdtv: 'HDTV', dvd: 'DVD', dvdrip: 'DVDRip' }[type]
  const platform = match[1]?.toUpperCase()
  return [platform === 'NETFLIX' ? 'NF' : platform, label].filter(Boolean).join(' ')
}

function audioText(text) {
  const match = text.match(sound)
  const codec = match?.[1].toUpperCase().replace(/[. -]/g, '') || ''
  const label = { EAC3: 'DDP', 'DD+': 'DDP', AC3: 'DD', TRUEHD: 'TrueHD', DTSHDMA: 'DTS-HD MA' }[codec] || codec
  const atmos = /\b(?:Atmos|Atoms)\b|全景声/i.test(text)
  return [label, match?.[2], atmos && 'Atmos'].filter(Boolean).join(' ')
}

function hdrText(text) {
  if (/\b(?:DV|DoL?Vi|Dolby[. ]?Vision)\b|杜比视界/i.test(text)) return '杜比视界'
  return text.match(/\b(?:HDR10\b\+?|HDR\b|SDR\b)/i)?.[0].toUpperCase() || ''
}

function subtitleText(text) {
  const positive = text.replace(/(?:无|無|没有|不含|不带|未含)(?:内封|内嵌)?(?:中文|简体|繁体|简繁)?(?:字幕|中字)/g, '')
  return /中字|中文字幕|中英双字|简繁(?:英多国软)?字幕|简体字幕|繁体字幕|\b(?:CHS|CHT)\b/i.test(positive) ? '中字' : ''
}

export function describeRelease(item = {}) {
  const raw = item.name?.trim() || item.title?.trim() || '未命名资源'
  const description = item.smallDescr?.trim() || ''
  const labels = (item.labelsNew || []).map(label => label.text || label).join(' ')
  const subtitles = item.hasChineseSubtitle === true ? '中字' : subtitleText(labels)
  const fallback = { title: raw, original: '', year: '', episode: '', quality: '', source: '', codec: '',
    hdr: '', audio: '', team: '', subtitles }
  if (nonVideo.test(item.category) || /\.(?:flac|mp3|wav|m4a|ape|ogg|aac|pdf|epub|zip|rar|7z|exe|dmg)$/i.test(raw)) {
    return { ...fallback, audio: field(item.audioCodec), source: field(item.source) }
  }

  const name = raw.replace(videoFile, '').replace(/_/g, ' ')
  const boundary = Math.min(...[resolution, series, episodeRange, source, video].map(pattern => name.match(pattern)?.index ?? name.length))
  const hasTechnicalName = boundary < name.length
  const isVideo = hasTechnicalName || /电影|電影|剧|劇|综艺|綜藝|动画|動畫|动漫|動漫|紀錄|纪录|演唱|运动/.test(item.category)
    || field(item.videoCodec) || field(item.standard) || videoFile.test(raw)
  if (!isVideo) return fallback

  const technical = name.slice(boundary)
  const head = name.slice(0, boundary).replace(/[\s._\-(\[]+$/, '')
  const dated = head.match(/^(.+?)[\s.(\[]+((?:19|20)\d{2})[)\]]?(?:[. ]+Complete)?$/i)
  const year = dated?.[2] || technical.match(/\b(?:19|20)\d{2}\b/)?.[0]
    || description.match(/(?:^|[|｜])\s*((?:19|20)\d{2})年?\s*(?:[|｜]|$)/)?.[1] || ''
  const translated = chineseTitle(description)
  const base = (dated?.[1] || head).replace(/^\[([^\]]+)\][. ]+/, (prefix, label) => label === translated ? '' : prefix)
  const original = (base.includes(' ') ? base : base.replace(/\.+/g, ' ')).trim() || raw
  const title = translated || original
  const metadata = [technical, field(item.standard), labels, description].join(' ')
  const size = metadata.replace(/\b4K[. ]Remaster(?:ed)?\b/gi, '').match(resolution)?.[1].toLowerCase()
  const format = (technical + ' ' + field(item.videoCodec)).match(video)?.[0].toUpperCase() || ''
  const releaseTeam = hasTechnicalName && name.match(/[-￡]([a-z][a-z0-9@]{1,24})$/i)?.[1]

  return {
    title, original: original === title ? '' : original, year, episode: episodeText(name, description),
    quality: { '2160p': '4K', '4k': '4K', '4320p': '8K', '8k': '8K' }[size] || size || field(item.standard),
    source: sourceText(technical) || sourceText(field(item.source)) || field(item.source),
    codec: /265|HEVC/.test(format) ? 'H.265' : /264|AVC/.test(format) ? 'H.264' : format || field(item.videoCodec),
    hdr: hdrText(metadata),
    audio: audioText(technical + ' ' + field(item.audioCodec)) || field(item.audioCodec),
    team: releaseTeam && !/^(?:DL|HD|Ray|Rip|MA|Atmos|Remux|x26[45]|HEVC|AVC|DTS|AAC|HDR10?)$/i.test(releaseTeam) ? releaseTeam : field(item.team),
    subtitles: subtitles || subtitleText(metadata)
  }
}
