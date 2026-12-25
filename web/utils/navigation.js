const mobileSections = {
  search: ['search'],
  download: ['download'],
  ranking: ['ranking', 'anime', 'schedule'],
  'rss-management': ['rss-management', 'auto-download']
}

const detailParents = {
  'rule-edit': 'auto-download',
  'rss-detail': 'rss-management',
  'torrent-detail': 'search',
  'download-detail': 'download'
}

const pageTitles = {
  search: '搜索资源',
  download: '下载任务',
  ranking: '影视排行',
  anime: '番剧',
  schedule: '播放日程',
  'rss-management': 'RSS 订阅',
  'auto-download': '自动下载',
  'tmdb-search': '影视搜索',
  'movie-detail': '影视详情',
  'season-detail': '季度详情',
  'episode-detail': '剧集详情',
  'person-detail': '演员详情',
  'list-detail': '列表详情',
  'video-player': '视频播放',
  'torrent-detail': '种子详情',
  'download-detail': '下载详情',
  'rule-edit': '规则编辑',
  'rss-detail': 'RSS 详情'
}

export function pageTitle(page) {
  return pageTitles[page] || '馒头 PT'
}

export function navigationState(route) {
  const page = route.path.split('/')[2] || 'search'
  const nestedFeed = page === 'rss-management' && route.query?.addFromRule === '1'
  const section = nestedFeed ? 'auto-download' : detailParents[page] || page
  const tab = Object.keys(mobileSections).find(key => mobileSections[key].includes(section)) || 'ranking'
  const detail = !mobileSections[tab].includes(page) || nestedFeed
  return { page, section: detail && section === page ? tab : section, tab, detail }
}
