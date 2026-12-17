const states = {
  error: '错误',
  missingFiles: '缺少文件',
  uploading: '上传中',
  pausedUP: '上传已暂停',
  stoppedUP: '上传已暂停',
  queuedUP: '上传队列中',
  stalledUP: '上传停滞',
  checkingUP: '检查中',
  forcedUP: '强制上传',
  allocating: '分配空间',
  downloading: '下载中',
  metaDL: '获取元数据',
  forcedMetaDL: '强制获取元数据',
  pausedDL: '下载已暂停',
  stoppedDL: '下载已暂停',
  queuedDL: '下载队列中',
  stalledDL: '下载停滞',
  checkingDL: '检查中',
  forcedDL: '强制下载',
  checkingResumeData: '检查恢复数据',
  moving: '移动中',
  unknown: '未知状态'
}

export function torrentStatus(state) {
  return states[state] || state || '未知'
}

export function formatSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '未知'
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
  const i = Math.min(units.length - 1, Math.floor(Math.log2(Math.max(1, bytes)) / 10))
  return Number((bytes / 1024 ** i).toFixed(2)) + ' ' + units[i]
}

export function formatSpeed(bytes) {
  return formatSize(bytes) + '/s'
}

export function formatTime(timestamp) {
  if (!timestamp || timestamp <= 0) return '未知'
  const date = new Date(timestamp > 1e12 ? timestamp : timestamp * 1000)
  const pad = number => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

export function formatETA(seconds) {
  if (!seconds || seconds < 0 || seconds >= 8640000) return '未知'
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
  const rest = Math.floor(seconds % 60)
  if (hours) return `${hours}时${minutes}分`
  return minutes ? `${minutes}分${rest}秒` : `${rest}秒`
}

export function releaseDate(value) {
  const stamp = String(value ?? '').trim()
  const local = stamp.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2})(?::\d{2})?)?$/)
  if (local) return { day:local[1], time:local[2] || '' }
  const numeric = /^\d{10}(?:\d{3})?$/.test(stamp)
  if (!numeric && !/^\d{4}-\d{2}-\d{2}T/.test(stamp)) return { day:'', time:'' }
  const timestamp = numeric ? Number(stamp) : Date.parse(stamp)
  if (!timestamp || timestamp < 0) return { day:'', time:'' }
  const [day, time] = formatTime(timestamp).split(' ')
  return { day, time:time.slice(0,5) }
}
