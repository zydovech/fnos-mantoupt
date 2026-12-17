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

export function navigationState(route) {
  const page = route.path.split('/')[2] || 'search'
  const nestedFeed = page === 'rss-management' && route.query?.addFromRule === '1'
  const section = nestedFeed ? 'auto-download' : detailParents[page] || page
  const tab = Object.keys(mobileSections).find(key => mobileSections[key].includes(section)) || 'ranking'
  const detail = !mobileSections[tab].includes(page) || nestedFeed
  return { page, section: detail && section === page ? tab : section, tab, detail }
}
