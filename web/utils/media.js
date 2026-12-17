export function mediaKind(name, category = '') {
  if (/\.(zip|rar|7z|tgz|gz)$/i.test(name)) return 'archive'
  if (/\.(mp3|aac|flac|ogg|m4a|wav)$/i.test(name) || /音乐|音樂/.test(category)) return 'audio'
  if (/\bS\d{1,2}(E\d+)?\b/i.test(name) || /剧|劇|綜藝|综艺/.test(category)) return 'series'
  if (/\.(mkv|mp4|avi|m4v|ts|mov|webm|wmv|iso)$/i.test(name) ||
    /\b(1080[pi]|720p|2160p|4k|blu-?ray|web-?dl)\b/i.test(name) || /电影|電影|动画|动漫/.test(category)) return 'video'
  return 'folder'
}
