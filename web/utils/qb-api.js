import { getConfig } from '../config/api-config.js'

function isTorrentUrl(value) {
  if (/[\r\n]/.test(value)) return false
  try {
    const url = new URL(value)
    if (url.protocol === 'magnet:') {
      return url.searchParams.getAll('xt').some(xt =>
        /^urn:(?:btih:(?:[a-f0-9]{40}|[a-z2-7]{32})|btmh:1220[a-f0-9]{64})$/i.test(xt)
      )
    }
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
  } catch {
    return false
  }
}

function feedsFromTree(tree, prefix = '') {
  return Object.entries(tree).flatMap(([key, item]) => {
    const path = prefix + key
    if (typeof item === 'string') return [{ name: path, path, url: item, articles: [] }]
    if (!item || typeof item !== 'object') return []
    if (!item.url && !Array.isArray(item.articles)) return feedsFromTree(item, path + '\\')
    return [{ name: path, path, url: item.url, articles: item.articles || [] }]
  })
}

function matchingArticle(value, feed) {
  if (typeof value !== 'string') return { ...value, feed }
  const fields = Array.from(value.matchAll(/\[([^\]]+)\]/g), match => match[1].trim())
  return {
    title: value.match(/\]\s*(.+?)\s*\[/)?.[1]?.trim() || value,
    description: fields[1] || '',
    size: fields.find(part => /\d+(\.\d+)?\s*[TGMK]i?B/i.test(part)) || '',
    feed
  }
}

const failure = message => ({ success: false, message })

export class QBAPI {
  constructor(request = options => uni.request(options)) {
    this.request = request
    this.baseUrl = getConfig().qb.baseUrl + '/api/v2/'
  }

  async send(endpoint, params = {}, method = 'GET') {
    const encoded = new URLSearchParams(params).toString().replace(/\+/g, '%20')
    const post = method === 'POST'
    try {
      const { statusCode, data } = await this.request({
        url: this.baseUrl + endpoint + (!post && encoded ? '?' + encoded : ''),
        method,
        timeout: 30000,
        ...(post && {
          header: { 'Content-Type': 'application/x-www-form-urlencoded' },
          data: encoded
        })
      })
      if (endpoint === 'torrents/add' && (statusCode === 409 || data?.failure_count > 0)) {
        return failure('未能添加任务，请检查链接或确认任务是否已存在')
      }
      if (statusCode < 200 || statusCode >= 300 || typeof data?.error === 'string') {
        return failure(data?.error || `qBittorrent 请求失败 (${statusCode})`)
      }
      if (typeof data === 'string' && /^fail/i.test(data.trim())) {
        return failure('qBittorrent 拒绝了请求，请检查链接或任务状态')
      }
      const invalidResponse = post
        ? typeof data === 'string' && !/^(ok\.?)?$/i.test(data.trim())
        : !data || typeof data !== 'object'
      if (invalidResponse) {
        return failure('qBittorrent 返回了无效数据，请检查连接设置')
      }
      return { success: true, data }
    } catch {
      return failure('无法连接 qBittorrent，请检查服务和网络')
    }
  }

  async getTorrents({ filter = 'all', sort = 'added_on', reverse = true, limit = 20, offset = 0, category, hashes } = {}) {
    const result = await this.send('torrents/info', {
      filter, sort, reverse, limit, offset, ...(category && { category }), ...(hashes && { hashes })
    })
    if (!result.success) return result
    if (!Array.isArray(result.data)) return failure('qBittorrent 任务列表格式错误')
    return { ...result, pagination: { limit, offset, hasMore: result.data.length === limit } }
  }

  getCategories() {
    return this.send('torrents/categories')
  }

  async addTorrent(value, { category, autoTMM = true, paused = false, rootFolder } = {}) {
    const urls = value.trim()
    if (!isTorrentUrl(urls)) return failure('请输入一条有效的磁力链接或 HTTP(S) 种子地址')
    return this.send('torrents/add', {
      urls, autoTMM, stopped: paused,
      ...(category && { category }),
      ...(rootFolder && { contentLayout: 'Subfolder' })
    }, 'POST')
  }

  async updateTorrent(action, hashes) {
    if (!['stop', 'start', 'delete'].includes(action) || !/^(?:[a-f\d]{40}|[a-f\d]{64})$/i.test(hashes)) {
      return failure('无效的任务或操作')
    }
    return this.send('torrents/' + action, {
      hashes, ...(action === 'delete' && { deleteFiles: false })
    }, 'POST')
  }

  async getRSSItems() {
    const result = await this.send('rss/items', { withData: true })
    return result.success ? { success: true, data: feedsFromTree(result.data) } : result
  }

  async getRSSFeeds() {
    const result = await this.send('rss/items')
    if (!result.success) return result
    const feeds = feedsFromTree(result.data)
    return { success: true, data: Object.fromEntries(feeds.map(feed => [feed.name, feed])) }
  }

  refreshRSSItem(itemPath) {
    return this.send('rss/refreshItem', { itemPath }, 'POST')
  }

  addRSSFeed(url, path) {
    return this.send('rss/addFeed', { url, path }, 'POST')
  }

  removeRSSFeed(path) {
    return this.send('rss/removeItem', { path }, 'POST')
  }

  async editRSSFeed(feed, url, path) {
    const move = (itemPath, destPath) => this.send('rss/moveItem', { itemPath, destPath }, 'POST')
    if (feed.url === url) {
      return feed.path === path ? { success: true } : move(feed.path, path)
    }
    const oldPath = feed.path === path ? path + '-' + Date.now() : feed.path
    if (oldPath !== feed.path) {
      const backup = await move(feed.path, oldPath)
      if (!backup.success) return backup
    }
    const added = await this.addRSSFeed(url, path)
    if (!added.success) {
      if (oldPath !== feed.path && !(await move(oldPath, feed.path)).success) {
        return failure('添加失败，原订阅保留在 ' + oldPath)
      }
      return added
    }
    const removed = await this.removeRSSFeed(oldPath)
    return removed.success ? added : failure('新订阅已添加，无法移除旧订阅 ' + oldPath)
  }

  async getAutoDownloadingRules() {
    const result = await this.send('rss/rules')
    if (!result.success) return result
    const entries = Object.entries(result.data).map(([name, rule]) => {
      const params = rule.torrentParams
      return [name, {
        ...rule,
        assignedCategory: params?.category ?? rule.assignedCategory,
        savePath: params?.save_path ?? rule.savePath,
        tags: params?.tags?.join(', ') ?? rule.tags ?? ''
      }]
    })
    return { success: true, data: Object.fromEntries(entries) }
  }

  setAutoDownloadingRule(ruleName, rule) {
    const torrentParams = {
      ...rule.torrentParams,
      category: rule.assignedCategory,
      save_path: rule.savePath,
      ...(rule.savePath && { use_auto_tmm: false }),
      tags: rule.tags.split(',').map(tag => tag.trim()).filter(Boolean)
    }
    const ruleDef = JSON.stringify({ ...rule, torrentParams })
    return this.send('rss/setRule', { ruleName, ruleDef }, 'POST')
  }

  removeAutoDownloadingRule(ruleName) {
    return this.send('rss/removeRule', { ruleName }, 'POST')
  }

  async getAllArticlesMatchingRule(ruleName) {
    const result = await this.send('rss/matchingArticles', { ruleName })
    if (!result.success) return result
    const data = Object.entries(result.data).flatMap(([feed, items]) =>
      items.map(item => matchingArticle(item, feed))
    )
    return { success: true, data }
  }
}
