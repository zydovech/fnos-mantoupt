<script>
import { TMDBAPI } from '../../utils/api.js'
import { Search, X } from 'lucide-vue-next'
import ListItem from '../../components/list-item.vue'

export default {
	name: 'TMDBSearchPage',
	components: {
        Search, X, ListItem
	},

	data() {
		return {
			searchKeyword: '',      // 搜索关键词
			searchResults: [],      // 搜索结果（所有类型）
			filterType: 'all',      // 筛选类型：all | movie | tv | person
			loading: false,         // 加载状态
			hasSearched: false,     // 是否已执行搜索

			movieCount: 0,
			tvCount: 0,
			personCount: 0,
			totalCount: 0
		}
	},

	computed: {

		filteredResults() {
			if (this.filterType === 'all') {
				return this.searchResults
			}
			return this.searchResults.filter(item => item.media_type === this.filterType)
		}
	},

	onLoad(options) {

		if (options && options.keyword) {
			this.searchKeyword = options.keyword
			this.performSearch()
		}
	},

	methods: {

		async performSearch() {
			if (!this.searchKeyword.trim()) {
				return
			}

			this.loading = true
			this.hasSearched = true

			try {
				var response = await TMDBAPI.searchMulti(this.searchKeyword, 1)

				if (response && response.results) {

					this.searchResults = response.results.map((item, index) => {
						if (item.media_type === 'person') {

							return {
								id: 'person_' + item.id,
								tmdbId: item.id,
								media_type: 'person',
								title: item.name || '未知姓名',
								poster: item.profile_path ?
									'https://image.tmdb.org/t/p/w200' + item.profile_path :
									'/static/person-placeholder.png',
								department: item.known_for_department || '演员',
								knownFor: this.getKnownForText(item.known_for),
								popularity: item.popularity ? item.popularity.toFixed(1) : '0.0'
							}
						} else {

							var isMovie = item.media_type === 'movie'
							var title = isMovie ? item.title : item.name
							var originalTitle = isMovie ? item.original_title : item.original_name
							var releaseDate = isMovie ? item.release_date : item.first_air_date

							return {
								id: item.media_type + '_' + item.id,
								tmdbId: item.id,
								media_type: item.media_type,
								mediaType: item.media_type,
								title: title || '未知标题',
								original_title: originalTitle || '',
								year: releaseDate ? releaseDate.split('-')[0] : '',
								rating: item.vote_average ? item.vote_average.toFixed(1) : '',
								voteCount: item.vote_count || 0,
								popularity: item.popularity ? item.popularity.toFixed(1) : '0.0',
								genreIds: item.genre_ids || [],
								description: item.overview || '暂无简介',
								poster: item.poster_path ?
									'https://image.tmdb.org/t/p/w500' + item.poster_path :
									'/app/mantoupt/static/placeholder.svg',
								contentType: item.media_type
							}
						}
					})

					this.movieCount = this.searchResults.filter(item => item.media_type === 'movie').length
					this.tvCount = this.searchResults.filter(item => item.media_type === 'tv').length
					this.personCount = this.searchResults.filter(item => item.media_type === 'person').length
					this.totalCount = this.searchResults.length

				} else {
					this.searchResults = []
					this.movieCount = 0
					this.tvCount = 0
					this.personCount = 0
					this.totalCount = 0
				}
			} catch (error) {
				console.error('搜索失败:', error)
				uni.showToast({
					title: '搜索失败',
					icon: 'none'
				})
			} finally {
				this.loading = false
			}
		},

		getKnownForText(knownFor) {
			if (!knownFor || !Array.isArray(knownFor) || knownFor.length === 0) {
				return ''
			}

			var titles = knownFor.slice(0, 3).map(function(work) {
				return work.title || work.name || ''
			}).filter(function(title) {
				return title !== ''
			})

			return titles.length > 0 ? '代表作：' + titles.join('、') : ''
		},

		selectFilter(type) {
			this.filterType = type
		},

		clearSearch() {
			this.searchKeyword = ''
			this.searchResults = []
			this.hasSearched = false
			this.filterType = 'all'
			this.movieCount = 0
			this.tvCount = 0
			this.personCount = 0
			this.totalCount = 0
		},

		onItemTap(item) {
			uni.navigateTo({
				url: '/pages/movie-detail/movie-detail?id=' + item.tmdbId + '&type=' + item.mediaType
			})
		},

		onPersonTap(item) {
			uni.navigateTo({
				url: '/pages/person-detail/person-detail?id=' + item.tmdbId + '&name=' + encodeURIComponent(item.title)
			})
		}
	}
}
</script>

<template>
  <section class="library">
    <header class="library-head">
      <h1>影视搜索</h1>
      <div class="library-query">
        <Search :size="16" />
        <input v-model="searchKeyword" placeholder="搜索影视、演员" confirm-type="search" @confirm="performSearch"/>
        <a v-if="searchKeyword" href="#" aria-label="清空搜索" @click.prevent="clearSearch"><X :size="14" /></a>
      </div>
    </header>
    <div v-if="searchResults.length" class="library-tabs">
      <a v-for="[key,label,count] in [['all','全部',totalCount],['movie','电影',movieCount],['tv','剧集',tvCount],['person','人物',personCount]]"
        :key="key" href="#" :class="{active:filterType===key}" @click.prevent="selectFilter(key)">{{ label }} ({{ count }})</a>
    </div>
    <div v-if="loading || !filteredResults.length" class="lib-state">{{ loading ? '正在搜索…' : hasSearched ? '没有找到相关结果' : '请输入影片或演员名称' }}</div>
    <div v-else class="cover-grid">
      <ListItem v-for="item in filteredResults" :key="item.media_type + item.id" :item="item"
        @item-tap="item.media_type === 'person' ? onPersonTap(item) : onItemTap(item)" />
    </div>
  </section>
</template>
