const config = {
  tmdb: {
    baseUrl: './api/tmdb',
    imageBaseUrl: 'https://image.tmdb.org/t/p',
  },
  pt: {
    baseUrl: './api/pt',
    endpoints: {
      search: '/api/torrent/search',
      detail: '/api/torrent/detail',
      doubanInfo: '/api/media/douban/infoV2',
      imdbInfo: '/api/media/imdb/info',
      collection: '/api/torrent/collection'
    }
  },
  qb: { baseUrl: './api/qb' },
  request: { timeout: 15000, retryCount: 3, cacheDuration: 300000 }
}

export function getConfig() {
  return config
}
