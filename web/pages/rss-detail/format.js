const dateFormat = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit'
})

export function formatDate(value) {
  if (!value || value === '0') return '未知时间'
  const date = new Date(typeof value === 'number' ? value * 1000 : value)
  return date.getTime() > 0 ? dateFormat.format(date) : '未知时间'
}

export function articleSize(article) {
  if (article.size) return article.size
  const match = article.title?.match(/(\d+(?:\.\d+)?)\s*([KMGTP]i?B)/i)
  return match ? match[1] + ' ' + match[2] : '未知大小'
}

export function newestFirst(articles) {
  return [...articles].sort((left, right) => new Date(right.date || 0) - new Date(left.date || 0))
}
