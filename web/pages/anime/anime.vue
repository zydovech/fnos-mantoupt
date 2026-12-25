<script>
import { TMDBAPI } from '@/utils/api.js'
import LoadingMore from '@/components/loading-more.vue'

import ListItem from '@/components/list-item.vue'
import OptionPicker from '@/components/OptionPicker.vue'
import { commonMixin } from '@/mixins/common-mixin.js'

export default {
	name: 'AnimePage',
	mixins: [commonMixin],
	components: {
		LoadingMore,
		ListItem,
		OptionPicker
	},
	data() {
		return {
            requestNumber: 0,
			currentSeason: null,
			animeData: [],

			seasons: [
				{ key: 'winter', name: '一月番' },
				{ key: 'spring', name: '四月番' },
				{ key: 'summer', name: '七月番' },
				{ key: 'autumn', name: '十月番' }
			]
		}
	},

	onLoad() {
		this.initYears()
		this.initSeason()
		this.loadAnimeData()
	},

	onReachBottom() {
		if (this.hasMore && !this.loading) {
			this.loadMore()
		}
	},

	onPullDownRefresh() {
		this.refreshData()
	},

	methods: {

		copyTitle(title) {

			uni.setClipboardData({
				data: title,
				success: () => {
					uni.showToast({
						title: '标题已复制',
						icon: 'success',
						duration: 1500
					});
				},
				fail: () => {
					uni.showToast({
						title: '复制失败',
						icon: 'none',
						duration: 1500
					});
				}
			});
		},

		initSeason() {
			const currentMonth = new Date().getMonth() + 1 // 1-12月
			let defaultSeason = null

			if (currentMonth >= 1 && currentMonth <= 3) {
				defaultSeason = 'winter' // 一月番
			} else if (currentMonth >= 4 && currentMonth <= 6) {
				defaultSeason = 'spring' // 四月番
			} else if (currentMonth >= 7 && currentMonth <= 9) {
				defaultSeason = 'summer' // 七月番
			} else if (currentMonth >= 10 && currentMonth <= 12) {
				defaultSeason = 'autumn' // 十月番
			}

			this.currentSeason = defaultSeason
		},

		onYearChange(e) {
			this.currentYear = e.year
			this.yearIndex = e.index
			this.resetData()
			this.loadAnimeData()
		},

		selectSeason(seasonKey) {
			if (this.currentSeason !== seasonKey) {
				this.currentSeason = seasonKey
				this.resetData()
				this.loadAnimeData()
			}
		},

		resetData() {
			this.page = 1
			this.hasMore = true
			this.animeData = []
			this.error = ''
		},

		async loadAnimeData() {
			const current = ++this.requestNumber

			this.loading = true
			this.error = ''

			try {
				let response

				if (this.currentSeason) {

					response = await TMDBAPI.getAllJapaneseAnimeBySeason(this.currentYear, this.currentSeason, this.page)
				} else {

					if (this.currentYear === 'all') {
						response = await TMDBAPI.getAllJapaneseAnime(this.page)
					} else {

						response = await TMDBAPI.getAllJapaneseAnime(this.page)
					}
				}

				if (current !== this.requestNumber) return
    if (response && response.results) {
					const transformedData = this.transformApiData(response.results)

					if (this.page === 1) {
						this.animeData = transformedData
					} else {
						this.animeData = [...this.animeData, ...transformedData]
					}

					this.hasMore = this.page < response.total_pages
				} else {
					this.error = '暂无数据'
				}
			} catch (error) {
                if (current !== this.requestNumber) return
				console.error('加载番剧数据失败:', error)
				this.error = '加载失败，请重试'
			} finally {
                if (current === this.requestNumber) this.loading = false
				uni.stopPullDownRefresh()
			}
		},

		async loadMore() {
			if (this.hasMore && !this.loading) {
				this.page++
				await this.loadAnimeData()
			}
		},

		async refreshData() {
			this.resetData()
			await this.loadAnimeData()
		},

		transformApiData(data) {
			return data.map((item, index) => {

				const isMovie = item.media_type === 'movie'

				const title = isMovie ? item.title : item.name
				const originalTitle = isMovie ? item.original_title : item.original_name
				const releaseDate = isMovie ? item.release_date : item.first_air_date
				const year = releaseDate ? new Date(releaseDate).getFullYear() : ''

				return {
					id: `anime_${this.page}_${index}`,
					tmdbId: item.id,
					mediaType: item.media_type || (isMovie ? 'movie' : 'tv'),
					title: title || '未知标题',
					original_title: originalTitle || '',
					year: year || '',
					rating: item.vote_average ? item.vote_average.toFixed(1) : '',
					voteCount: item.vote_count || 0,
					popularity: item.popularity ? item.popularity.toFixed(1) : '0.0',
					genreIds: item.genre_ids || [],
					description: item.overview || '暂无简介',
					poster: item.poster_path ?
						`https://image.tmdb.org/t/p/w500${item.poster_path}` :
						'/app/mantoupt/static/placeholder.svg',
					status: item.status || '',
					contentType: 'anime'
				}
			})
		},

		onItemTap(item) {
			const contentType = item.mediaType === 'movie' ? 'movie' : 'tv'
			uni.navigateTo({
				url: `/pages/movie-detail/movie-detail?id=${item.tmdbId}&type=${contentType}`
			})
		},

	}
}
</script>

<template>
  <section class="library">
    <header class="library-head">
      <h1>番剧</h1>
      <OptionPicker :model-value="currentYear" :options="years.slice(1)" label="选择年份"
        @change="val => onYearChange({ year: Number(val), index: years.slice(1).findIndex(y => y.value === Number(val)) })" />
    </header>
    <div class="library-tabs">
      <a v-for="item in seasons" :key="item.key" href="#" :class="{active:currentSeason===item.key}" @click.prevent="selectSeason(item.key)">{{ item.name }}</a>
    </div>
    <div v-if="error" class="lib-state">{{ error }}<a href="#" class="secondary" @click.prevent="loadAnimeData">重试</a></div>
    <div v-else-if="!animeData.length" class="lib-state">{{ loading ? '正在加载…' : '暂无内容' }}</div>
    <div v-else class="cover-grid">
      <ListItem v-for="item in animeData" :key="item.id" :item="item" @item-tap="onItemTap" @item-longpress="copyTitle" />
    </div>
    <LoadingMore :loading="loading" :has-more="hasMore" :data-length="animeData.length" />
  </section>
</template>
